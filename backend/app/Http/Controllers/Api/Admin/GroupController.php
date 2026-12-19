<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\StudentGroup;
use App\Models\User;
use App\Services\GroupAssigner;
use Illuminate\Http\Request;

/**
 * Numbered groups (1–15 per intake) of 50–100 students, each overseen by a group pastor
 * (a Ruach minister) and usually two assistants.
 */
class GroupController extends Controller
{
    public function index(Request $r)
    {
        return StudentGroup::with('pastor:id,name,email', 'assistants:id,name,email', 'cohort:id,name')->withCount('students')
            ->when($r->input('cohort_id'), fn ($q, $c) => $q->where('cohort_id', $c))
            ->orderBy('cohort_id')->orderBy('number')->get();
    }

    public function save(Request $r, ?StudentGroup $group = null)
    {
        $data = $r->validate([
            'number' => 'nullable|integer|min:1|max:50',
            'name' => 'nullable|string|max:80',
            'cohort_id' => 'nullable|exists:cohorts,id',
            'pastor_id' => 'nullable|exists:users,id',
            'assistant_ids' => 'nullable|array|max:4',
            'assistant_ids.*' => 'integer|exists:users,id',
            'capacity' => 'nullable|integer|min:10|max:500',
            'description' => 'nullable|string|max:500',
        ]);
        $ministers = array_filter([...($data['assistant_ids'] ?? []), $data['pastor_id'] ?? null]);
        foreach ($ministers as $id) {
            abort_unless(User::find($id)->hasRole('pastor'), 422, 'Group pastors and assistants must be Ruach ministers with the Pastor role.');
        }
        abort_if(in_array($data['pastor_id'] ?? null, $data['assistant_ids'] ?? []), 422, 'The group pastor cannot also be an assistant.');

        $isNew = ! $group?->exists;
        if ($isNew && empty($data['number'])) {
            $data['number'] = (int) StudentGroup::where('cohort_id', $data['cohort_id'] ?? null)->max('number') + 1;
        }
        if (empty($data['name']) && ! empty($data['number'])) $data['name'] = "Group {$data['number']}";
        $data['capacity'] ??= $group?->capacity ?? 100;

        $assistants = $data['assistant_ids'] ?? null;
        unset($data['assistant_ids']);
        $group = $isNew ? StudentGroup::create($data) : tap($group)->update($data);
        if ($assistants !== null) $group->assistants()->sync($assistants);

        // Keep every member's pastor in step with the group pastor.
        User::where('group_id', $group->id)->update(['pastor_id' => $group->pastor_id]);
        return $group->load('pastor:id,name,email', 'assistants:id,name,email', 'cohort:id,name')->loadCount('students');
    }

    public function assign(Request $r, StudentGroup $group)
    {
        $data = $r->validate(['student_ids' => 'required|array|min:1', 'student_ids.*' => 'integer']);
        $students = User::role('student')->whereIn('id', $data['student_ids'])->get();
        foreach ($students as $s) {
            $s->update(['group_id' => $group->id, 'pastor_id' => $group->pastor_id, 'accountability_group_id' => null]);
            app(\App\Services\AccountabilityService::class)->place($s->fresh());
        }
        return ['updated' => $students->count()];
    }

    /** Place every enrolled student of an intake who has no group yet. */
    public function autoAssign(Request $r, GroupAssigner $assigner)
    {
        $data = $r->validate(['cohort_id' => 'required|exists:cohorts,id']);
        $n = 0;
        User::role('student')->where('status', 'active')->where('cohort_id', $data['cohort_id'])->whereNull('group_id')
            ->orderBy('id')->each(function ($u) use ($assigner, &$n) { if ($assigner->assign($u)) $n++; });
        return ['assigned' => $n];
    }

    public function destroy(StudentGroup $group)
    {
        User::where('group_id', $group->id)->update(['group_id' => null, 'pastor_id' => null]);
        $group->delete();
        return response()->noContent();
    }
}
