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
        return $q->where(fn ($w) => $w->where('pastor_id', $me->id)->orWhereIn('group_id', $groupIds));
    }

    public function index(Request $r)
    {
        return $this->scope($r)
            ->when($r->input('q'), fn ($q, $s) => $q->where(fn ($w) => $w->where('name', 'like', "%$s%")->orWhere('email', 'like', "%$s%")->orWhere('matric_no', 'like', "%$s%")))
            ->withCount(['attendances', 'devotionalEntries'])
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
