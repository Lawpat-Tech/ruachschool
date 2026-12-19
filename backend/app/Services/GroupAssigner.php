<?php

namespace App\Services;

use App\Models\Setting;
use App\Models\StudentGroup;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * Puts a newly enrolled student into a numbered group of their intake.
 *
 * - Among the intake's groups that still have room, the one with the fewest students is chosen
 *   (so groups the office has already created fill evenly).
 * - When every group is full, the next numbered group is created ("Group N"), up to the maximum (15).
 * - When the maximum is reached and all are full, the student joins the least-filled group anyway.
 * The group pastor becomes the student's pastor.
 */
class GroupAssigner
{
    public function assign(User $student): ?StudentGroup
    {
        if ($student->group_id && $student->group?->cohort_id === $student->cohort_id) {
            app(AccountabilityService::class)->place($student);
            return $student->group;
        }

        return DB::transaction(function () use ($student) {
            $capacity = (int) Setting::get('group_capacity', 100);
            $max = (int) Setting::get('max_groups', 15);

            $groups = StudentGroup::where('cohort_id', $student->cohort_id)->withCount('students')->orderBy('number')->lockForUpdate()->get();
            $open = $groups->filter(fn ($g) => $g->students_count < ($g->capacity ?: $capacity));

            $group = $open->sortBy([['students_count', 'asc'], ['number', 'asc']])->first();
            if (! $group && $groups->count() < $max) {
                $n = ((int) $groups->max('number')) + 1;
                $group = StudentGroup::create(['cohort_id' => $student->cohort_id, 'number' => $n, 'name' => "Group $n", 'capacity' => $capacity]);
            }
            $group ??= $groups->sortBy('students_count')->first();
            if (! $group) return null;

            $student->update(['group_id' => $group->id, 'pastor_id' => $group->pastor_id, 'accountability_group_id' => null]);
            app(AccountabilityService::class)->place($student->fresh());
            return $group;
        });
    }
}
