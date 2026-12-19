<?php

namespace App\Http\Controllers\Api\Pastor;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\DevotionalEntry;
use App\Models\User;
use Illuminate\Http\Request;

/** Ruach pastors see only the students assigned to them (unless they may view all). */
class StudentController extends Controller
{
    private function scope(Request $r)
    {
        $me = $r->user();
        $q = User::role('student')->with('cohort:id,name', 'camp:id,name', 'pastor:id,name', 'group:id,name')
            ->when($r->input('group_id'), fn ($w, $g) => $w->where('group_id', $g));
        if ($me->can('students.view_all') && $r->boolean('all')) return $q;
        $groupIds = $me->overseenGroupIds(); // as group pastor or assistant
        return $q->where(fn ($w) => $w->where('pastor_id', $me->id)->orWhereIn('group_id', $groupIds)->orWhereIn('withdrawn_from_group_id', $groupIds));
    }

    public function index(Request $r)
    {
        return $this->scope($r)
            ->when($r->boolean('withdrawn'), fn ($q) => $q->whereNotNull('withdrawn_at'), fn ($q) => $q->whereNull('withdrawn_at'))
            ->when($r->boolean('managed'), fn ($q) => $q->where('managed_by_pastor', true))
            ->when($r->input('q'), fn ($q, $s) => $q->where(fn ($w) => $w->where('name', 'like', "%$s%")->orWhere('email', 'like', "%$s%")->orWhere('matric_no', 'like', "%$s%")))
            ->withCount(['attendances', 'devotionalEntries', 'insights', 'attendanceMarks as meetings_attended' => fn ($q) => $q->whereIn('status', ['present', 'late'])])
            ->orderBy('name')->paginate(25);
    }

    public function groups(Request $r)
    {
        $me = $r->user();
        return \App\Models\StudentGroup::whereIn('id', $me->overseenGroupIds())
            ->with('cohort:id,name', 'pastor:id,name,phone', 'assistants:id,name,phone')->withCount('students')->orderBy('number')->get()
            ->map(fn ($g) => $g->toArray() + ['my_role' => $g->pastor_id === $me->id ? 'Group pastor' : 'Assistant']);
    }

    public function show(Request $r, int $id)
    {
        $s = $this->scope($r)->with('involvements', 'photos')->findOrFail($id);
        return $s->toArray() + ['avatar_url' => $s->avatarUrl(),
            'attendance' => Attendance::with('classSession:id,title,held_on')->where('user_id', $s->id)->latest('joined_at')->get(),
            'devotionals' => DevotionalEntry::with('devotional:id,title,date')->where('user_id', $s->id)->latest('completed_at')->limit(30)->get(),
            'attendance_stats' => app(\App\Services\AttendanceService::class)->statsFor($s),
            'marks' => \App\Models\AttendanceMark::where('user_id', $s->id)->orderByDesc('date')->limit(26)->get(['id', 'date', 'status', 'arrived_at', 'reason', 'reason_requested_at']),
            'accountability' => $s->accountabilityGroup ? [
                'id' => $s->accountabilityGroup->id, 'name' => $s->accountabilityGroup->name, 'number' => $s->accountabilityGroup->number,
                'leader_id' => $s->accountabilityGroup->leader_id,
                'members' => $s->accountabilityGroup->members()->orderBy('name')->get(['id', 'name', 'phone']),
            ] : null,
            'withdrawn_from_group' => $s->withdrawn_from_group_id ? \App\Models\StudentGroup::find($s->withdrawn_from_group_id)?->only(['id', 'name']) : null,
        ];
    }

    public function promote(Request $r, int $id)
    {
        abort_unless($r->user()->can('students.promote'), 403);
        $s = $this->scope($r)->findOrFail($id);
        $data = $r->validate(['level' => 'required|integer|min:0|max:20', 'camp_id' => 'nullable|exists:camps,id']);
        $s->update(array_filter($data, fn ($v) => $v !== null));
        return $s->fresh('camp:id,name');
    }
}
