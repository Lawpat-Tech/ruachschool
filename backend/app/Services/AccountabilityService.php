<?php

namespace App\Services;

use App\Models\AccountabilityGroup;
use App\Models\AccountabilityLeader;
use App\Models\Setting;
use App\Models\StudentGroup;
use App\Models\User;
use App\Notifications\AccountabilityLeaderChanged;
use Illuminate\Support\Facades\DB;

/**
 * Accountability groups: each group is divided into groups of about 5 students.
 * One member leads for 4 weeks, then leadership passes to the next member in turn.
 */
class AccountabilityService
{
    private function size(): int { return max(2, (int) Setting::get('accountability_size', 5)); }

    /** Put one student into an accountability group of their group with room, or start a new one. */
    public function place(User $student): ?AccountabilityGroup
    {
        if (! $student->group_id || ! \App\Support\Feature::on('accountability')) return null;
        if ($student->accountability_group_id && AccountabilityGroup::whereKey($student->accountability_group_id)->where('student_group_id', $student->group_id)->exists()) {
            return $student->accountabilityGroup;
        }
        return DB::transaction(function () use ($student) {
            $ag = AccountabilityGroup::where('student_group_id', $student->group_id)->withCount('members')->orderBy('number')->lockForUpdate()->get()
                ->first(fn ($g) => $g->members_count < $this->size());
            $ag ??= AccountabilityGroup::create([
                'student_group_id' => $student->group_id,
                'number' => (int) AccountabilityGroup::where('student_group_id', $student->group_id)->max('number') + 1,
            ]);
            $student->update(['accountability_group_id' => $ag->id]);
            if (! $ag->leader_id) $this->setLeader($ag, $student, notify: false);
            return $ag;
        });
    }

    /** Place every student of a group who has no accountability group yet. */
    public function form(StudentGroup $group): int
    {
        $n = 0;
        User::where('group_id', $group->id)->where(fn ($q) => $q->whereNull('accountability_group_id')
            ->orWhereNotIn('accountability_group_id', AccountabilityGroup::where('student_group_id', $group->id)->select('id')))
            ->orderBy('name')->each(function ($u) use (&$n) { $this->place($u); $n++; });
        return $n;
    }

    public function setLeader(AccountabilityGroup $ag, User $leader, bool $notify = true): AccountabilityGroup
    {
        abort_unless($leader->accountability_group_id === $ag->id, 422, 'The leader must be a member of this accountability group.');
        DB::transaction(function () use ($ag, $leader) {
            AccountabilityLeader::where('accountability_group_id', $ag->id)->whereNull('ended_on')->update(['ended_on' => today()]);
            AccountabilityLeader::create(['accountability_group_id' => $ag->id, 'user_id' => $leader->id, 'started_on' => today()]);
            $ag->update(['leader_id' => $leader->id, 'leader_since' => today()]);
        });
        if ($notify) {
            $ag->load('leader');
            foreach ($ag->members()->get() as $m) $m->notify(new AccountabilityLeaderChanged($ag, $m->id === $leader->id));
        }
        return $ag;
    }

    /** Pass leadership to the next member (in name order), preferring those who have not led recently. */
    public function rotate(AccountabilityGroup $ag): ?User
    {
        $members = $ag->members()->orderBy('name')->get();
        if ($members->isEmpty()) return null;
        $recent = AccountabilityLeader::where('accountability_group_id', $ag->id)->latest('started_on')->latest('id')
            ->limit(max(1, $members->count() - 1))->pluck('user_id')->all();
        $idx = $members->search(fn ($m) => $m->id === $ag->leader_id);
        $ordered = $idx === false ? $members : $members->slice($idx + 1)->concat($members->slice(0, $idx + 1));
        $next = $ordered->first(fn ($m) => ! in_array($m->id, $recent)) ?? $ordered->first();
        if ($next->id === $ag->leader_id && $members->count() > 1) $next = $ordered->first(fn ($m) => $m->id !== $ag->leader_id);
        $this->setLeader($ag, $next);
        return $next;
    }

    /** Rotate every accountability group whose leader has served 4 weeks or more. Runs daily. */
    public function rotateDue(): int
    {
        if (! \App\Support\Feature::on('accountability') || ! \App\Support\Feature::on('accountability_rotation')) return 0;
        $n = 0;
        AccountabilityGroup::where(fn ($q) => $q->whereNull('leader_since')->orWhereDate('leader_since', '<=', today()->subDays(AccountabilityGroup::ROTATION_DAYS)))
            ->each(function ($ag) use (&$n) { if ($this->rotate($ag)) $n++; });
        return $n;
    }
}
