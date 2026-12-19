<?php

namespace App\Http\Controllers\Api\Pastor;

use App\Http\Controllers\Controller;
use App\Models\AttendanceMark;
use App\Models\Collectible;
use App\Models\StudentGroup;
use App\Models\User;
use App\Services\AttendanceService;
use App\Support\Feature;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Attendance register and collectibles, for group pastors (their groups) and the office (all groups). */
class RegisterController extends Controller
{
    public function __construct(private AttendanceService $att) {}

    public function show(Request $r)
    {
        abort_unless(Feature::on('attendance_register'), 403, 'The attendance register is turned off.');
        $group = $this->group($r);
        $date = $this->date($r);
        $students = $this->students($group);
        $marks = AttendanceMark::where('student_group_id', $group->id)->where('date', $date)->get()->keyBy('user_id');
        $online = $this->att->onlineJoins($students->pluck('id')->all(), $date);
        $rows = $students->map(fn (User $s) => [
            'id' => $s->id, 'name' => $s->name, 'avatar_url' => $s->avatarUrl(), 'matric_no' => $s->matric_no, 'attendance_mode' => $s->attendance_mode,
            'phone' => $s->phone, 'status' => $marks[$s->id]->status ?? null, 'arrived_at' => isset($marks[$s->id]) ? substr((string) $marks[$s->id]->arrived_at, 0, 5) ?: null : null,
            'note' => $marks[$s->id]->note ?? null, 'mark_id' => $marks[$s->id]->id ?? null, 'reason' => $marks[$s->id]->reason ?? null, 'reason_requested_at' => $marks[$s->id]->reason_requested_at ?? null, 'joined_online_at' => $online[$s->id] ?? null,
        ])->values();
        return [
            'group' => $group->only(['id', 'name', 'number']), 'date' => $date, 'starts_at' => $this->att->startsAt(), 'late_after' => $this->att->cutoff(),
            'is_saturday' => CarbonImmutable::parse($date)->isSaturday(),
            'students' => $rows, 'counts' => $rows->countBy(fn ($x) => $x['status'] ?? 'unmarked'),
            'recent_days' => $this->att->registerDays([$group->id])->take(12)->values(),
        ];
    }

    public function save(Request $r)
    {
        abort_unless(Feature::on('attendance_register'), 403, 'The attendance register is turned off.');
        $group = $this->group($r);
        $data = $r->validate([
            'date' => 'required|date|before_or_equal:today',
            'marks' => 'required|array|min:1',
            'marks.*.user_id' => 'required|integer',
            'marks.*.status' => ['nullable', Rule::in(AttendanceMark::STATUSES)],
            'marks.*.arrived_at' => 'nullable|date_format:H:i',
            'marks.*.note' => 'nullable|string|max:255',
        ]);
        $date = CarbonImmutable::parse($data['date'])->toDateString();
        $students = $this->students($group)->keyBy('id');
        $saved = [];
        foreach ($data['marks'] as $m) {
            $s = $students[$m['user_id']] ?? null;
            abort_unless($s, 422, 'That student is not in this group.');
            $mark = $this->att->mark($s, $date, $m['status'] ?? null, $m['arrived_at'] ?? null, $m['note'] ?? null, $r->user());
            $saved[] = ['user_id' => $s->id, 'status' => $mark?->status, 'arrived_at' => $mark?->arrived_at ? substr($mark->arrived_at, 0, 5) : null];
        }
        return ['saved' => $saved, 'counts' => AttendanceMark::where('student_group_id', $group->id)->where('date', $date)->get()->countBy('status')];
    }

    /** Every student's totals across the register days, plus the per-day summary. */
    public function summary(Request $r)
    {
        $group = $this->group($r);
        $days = $this->att->registerDays([$group->id]);
        $marks = AttendanceMark::where('student_group_id', $group->id)->get(['user_id', 'date', 'status']);
        $byUser = $marks->groupBy('user_id');
        $students = $this->students($group)->map(fn (User $s) => ['id' => $s->id, 'name' => $s->name, 'avatar_url' => $s->avatarUrl(), 'phone' => $s->phone]
            + $this->att->rates(($byUser[$s->id] ?? collect())->countBy('status')->all(), $days->count()))
            ->sortBy([['attendance_rate', 'asc'], ['name', 'asc']])->values();
        $perDay = $marks->groupBy('date')->map(fn ($m, $d) => ['date' => $d] + $m->countBy('status')->all())->sortByDesc('date')->values();
        return ['group' => $group->only(['id', 'name']), 'days' => $days->count(), 'late_after' => $this->att->cutoff(), 'students' => $students, 'per_day' => $perDay];
    }

    /** CSV of the register, one row per student per day. */
    public function export(Request $r)
    {
        $group = $this->group($r);
        $rows = AttendanceMark::with('user:id,name,matric_no')->where('student_group_id', $group->id)->orderBy('date')->get();
        $csv = "Date,Name,Matric no,Status,Arrived,Note\n".$rows->map(fn ($m) => implode(',', array_map(fn ($v) => '"'.str_replace('"', '""', (string) $v).'"',
            [$m->date, $m->user?->name, $m->user?->matric_no, $m->status, substr((string) $m->arrived_at, 0, 5), $m->note])))->join("\n");
        return response($csv, 200, ['Content-Type' => 'text/csv', 'Content-Disposition' => 'attachment; filename="'.str($group->name)->slug().'-attendance.csv"']);
    }

    // ---- Collectibles ------------------------------------------------------------
    public function collectibles(Request $r)
    {
        abort_unless(Feature::on('collectibles'), 403, 'Collectibles are turned off.');
        $group = $this->group($r);
        $students = $this->students($group);
        $got = Collectible::whereIn('user_id', $students->pluck('id'))->get()->groupBy('user_id');
        $items = Collectible::items();
        return [
            'group' => $group->only(['id', 'name']), 'items' => $items,
            'students' => $students->map(fn (User $s) => ['id' => $s->id, 'name' => $s->name, 'avatar_url' => $s->avatarUrl(), 'matric_no' => $s->matric_no,
                'collected' => ($got[$s->id] ?? collect())->mapWithKeys(fn ($c) => [$c->item => $c->collected_at])])->values(),
            'totals' => collect($items)->map(fn ($l, $k) => $got->flatten()->where('item', $k)->count()),
        ];
    }

    public function toggleCollectible(Request $r)
    {
        abort_unless(Feature::on('collectibles'), 403, 'Collectibles are turned off.');
        $group = $this->group($r);
        $data = $r->validate(['user_id' => 'required|integer', 'item' => ['required', Rule::in(array_keys(Collectible::items()))], 'collected' => 'required|boolean']);
        abort_unless($this->students($group)->contains('id', $data['user_id']), 422, 'That student is not in this group.');
        if ($data['collected']) {
            $c = Collectible::firstOrCreate(['user_id' => $data['user_id'], 'item' => $data['item']], ['collected_at' => now(), 'given_by' => $r->user()->id]);
            return ['collected_at' => $c->collected_at];
        }
        Collectible::where('user_id', $data['user_id'])->where('item', $data['item'])->delete();
        return ['collected_at' => null];
    }

    // ---- helpers -------------------------------------------------------------------
    private function group(Request $r): StudentGroup
    {
        $ids = $r->user()->can('students.view_all') ? null : $r->user()->overseenGroupIds();
        $id = (int) $r->input('group_id') ?: ($ids[0] ?? 0);
        abort_unless($id, 422, 'You do not oversee a group yet.');
        abort_if($ids !== null && ! in_array($id, $ids), 403, 'You can only take the register for groups you oversee.');
        return StudentGroup::findOrFail($id);
    }

    private function date(Request $r): string
    {
        if ($r->filled('date')) return CarbonImmutable::parse($r->input('date'))->toDateString();
        $today = CarbonImmutable::today();
        // Today when there is a meeting today (a Saturday class, or a camp day with a class), otherwise last Saturday.
        if ($today->isSaturday() || \App\Models\ClassSession::whereDate('held_on', $today)->exists()) return $today->toDateString();
        return $today->previous(CarbonImmutable::SATURDAY)->toDateString();
    }

    private function students(StudentGroup $g)
    {
        return User::where('group_id', $g->id)->whereIn('status', ['active', 'fellow'])->role('student')->orderBy('name')->get();
    }
}
