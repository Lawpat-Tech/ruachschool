<?php

namespace App\Services;

use App\Models\AccountabilityGroup;
use App\Models\AttendanceMark;
use App\Models\Cohort;
use App\Models\Setting;
use App\Models\StudentGroup;
use App\Models\User;
use App\Notifications\GroupActivity;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/** Adding students by hand, withdrawing and restoring them, and absence alerts. */
class StudentService
{
    public function __construct(private AccountabilityService $accountability, private GroupAssigner $groups) {}

    /**
     * Enrol a student without online registration (e.g. paid at the venue, or has no smartphone).
     * Managed students have their portal run by their group pastor or assistant.
     */
    public function enrol(array $d, User $by): User
    {
        return DB::transaction(function () use ($d, $by) {
            $group = ! empty($d['group_id']) ? StudentGroup::findOrFail($d['group_id']) : null;
            $cohortId = $group?->cohort_id ?? ($d['cohort_id'] ?? Cohort::current()?->id);
            $u = User::create([
                'name' => $d['name'],
                'email' => ! empty($d['email']) ? strtolower($d['email']) : null,
                'phone' => $d['phone'] ?? null,
                'whatsapp' => $d['whatsapp'] ?? null,
                'gender' => $d['gender'] ?? null,
                'date_of_birth' => $d['date_of_birth'] ?? null,
                'city' => $d['city'] ?? null,
                'country' => $d['country'] ?? 'Nigeria',
                'church' => $d['church'] ?? null,
                'occupation' => $d['occupation'] ?? null,
                'attendance_mode' => $d['attendance_mode'] ?? 'onsite',
                'managed_by_pastor' => (bool) ($d['managed_by_pastor'] ?? false),
                'password' => Hash::make($d['password'] ?? Str::random(32)),
                'status' => 'active',
                'level' => 1,
                'cohort_id' => $cohortId,
                'group_id' => $group?->id,
                'pastor_id' => $group?->pastor_id,
            ]);
            $u->update(['matric_no' => sprintf('RS/%s/%05d', now()->format('y'), $u->id)]);
            $u->assignRole('student');
            if ($group) $this->accountability->place($u->fresh());
            elseif ($cohortId) $this->groups->assign($u->fresh());
            return $u->fresh(['group:id,name', 'roles:id,name']);
        });
    }

    /** Stop a student who has left or is not keeping up. Their records are kept; they can be restored. */
    public function withdraw(User $u, string $reason, User $by): User
    {
        DB::transaction(function () use ($u, $reason) {
            $ag = $u->accountabilityGroup;
            $u->update([
                'status' => 'suspended', 'withdrawn_at' => now(), 'withdrawn_reason' => $reason,
                'withdrawn_from_group_id' => $u->group_id, 'group_id' => null, 'accountability_group_id' => null,
            ]);
            if ($ag && $ag->leader_id === $u->id) {
                $next = $ag->members()->orderBy('name')->first();
                $next ? $this->accountability->setLeader($ag, $next) : $ag->update(['leader_id' => null, 'leader_since' => null]);
            }
            $u->tokens()->delete(); // signs them out
        });
        return $u->fresh();
    }

    public function restore(User $u): User
    {
        $group = $u->withdrawn_from_group_id ? StudentGroup::find($u->withdrawn_from_group_id) : null;
        $u->update(['status' => 'active', 'withdrawn_at' => null, 'withdrawn_reason' => null, 'withdrawn_from_group_id' => null,
            'group_id' => $group?->id, 'pastor_id' => $group?->pastor_id ?? $u->pastor_id, 'absence_alerted_at' => null]);
        if ($group) $this->accountability->place($u->fresh());
        return $u->fresh();
    }

    /**
     * Students in these groups who missed the last N meetings in a row (absent or not marked, excused does not
     * break the run), with how many meetings in a row they have missed.
     */
    public function absentees(array $groupIds, ?int $weeks = null): Collection
    {
        $weeks ??= (int) Setting::get('absence_alert_weeks');
        $out = collect();
        foreach ($groupIds as $gid) {
            $days = AttendanceMark::where('student_group_id', $gid)->distinct()->orderByDesc('date')->limit(26)->pluck('date')
                ->map(fn ($d) => substr((string) $d, 0, 10))->unique()->values();
            if ($days->count() < $weeks) continue;
            $students = User::role('student')->where('group_id', $gid)->whereNull('withdrawn_at')->get(['id', 'name', 'matric_no', 'phone', 'group_id', 'created_at', 'managed_by_pastor', 'absence_alerted_at']);
            $marks = AttendanceMark::whereIn('user_id', $students->pluck('id'))->whereIn('date', $days->all())->get(['user_id', 'date', 'status'])
                ->groupBy('user_id')->map(fn ($m) => $m->mapWithKeys(fn ($x) => [substr((string) $x->date, 0, 10) => $x->status]));
            foreach ($students as $s) {
                $run = 0; $last = null;
                foreach ($days as $d) {
                    if ($d < $s->created_at->toDateString()) break;      // before they joined
                    $st = $marks[$s->id][$d] ?? null;
                    if (in_array($st, ['present', 'late'])) { $last = $d; break; }
                    if ($st === 'excused') continue;
                    $run++;
                }
                if ($run >= $weeks) {
                    $out->push(['id' => $s->id, 'name' => $s->name, 'matric_no' => $s->matric_no, 'phone' => $s->phone, 'group_id' => $gid,
                        'missed_in_a_row' => $run, 'last_attended' => $last ?? AttendanceMark::where('user_id', $s->id)->whereIn('status', ['present', 'late'])->max('date'),
                        'managed_by_pastor' => (bool) $s->managed_by_pastor]);
                }
            }
        }
        return $out->sortByDesc('missed_in_a_row')->values();
    }

    /** Notify group pastors and assistants once per run of absences (runs daily). */
    public function sendAbsenceAlerts(): int
    {
        $sent = 0;
        foreach (StudentGroup::with('pastor', 'assistants')->get() as $g) {
            foreach ($this->absentees([$g->id]) as $a) {
                $s = User::find($a['id']);
                if ($s->absence_alerted_at && $s->absence_alerted_at->gt(now()->subDays(6))) continue;
                $to = collect([$g->pastor])->merge($g->assistants)->filter();
                foreach ($to as $p) {
                    $p->notify(new GroupActivity('absence_alert', "{$s->name} ({$g->name}) has missed {$a['missed_in_a_row']} meetings in a row.", null, $s->id));
                }
                $s->update(['absence_alerted_at' => now()]);
                $sent++;
            }
        }
        // A student who came back starts a fresh count.
        User::whereNotNull('absence_alerted_at')->whereHas('attendanceMarks', fn ($q) => $q->whereIn('status', ['present', 'late'])
            ->whereColumn('attendance_marks.updated_at', '>', 'users.absence_alerted_at'))->update(['absence_alerted_at' => null]);
        return $sent;
    }
}
