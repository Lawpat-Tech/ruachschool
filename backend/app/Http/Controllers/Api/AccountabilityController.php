<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AccountabilityGroup;
use App\Models\StudentGroup;
use App\Models\User;
use App\Services\AccountabilityService;
use Illuminate\Http\Request;

class AccountabilityController extends Controller
{
    public function __construct(private AccountabilityService $service) {}

    private function profile(User $u, bool $withContact = true): array
    {
        return [
            'id' => $u->id, 'name' => $u->name, 'avatar_url' => $u->avatarUrl(), 'occupation' => $u->occupation, 'church' => $u->church,
            'city' => $u->city, 'country' => $u->country, 'bio' => $u->bio, 'matric_no' => $u->matric_no,
            'phone' => $withContact ? $u->phone : null, 'email' => $withContact ? $u->email : null,
            'photos' => $u->photos->map(fn ($p) => ['id' => $p->id, 'url' => $p->url, 'caption' => $p->caption])->values(),
        ];
    }

    private function present(AccountabilityGroup $ag): array
    {
        return [
            'id' => $ag->id, 'number' => $ag->number, 'name' => $ag->name, 'leader_id' => $ag->leader_id,
            'leader_since' => $ag->leader_since?->toDateString(), 'next_rotation' => $ag->next_rotation,
            'group' => $ag->group?->only(['id', 'name', 'number']),
            'members' => $ag->members->sortBy(fn ($m) => [$m->id !== $ag->leader_id, $m->name])->values()->map(fn ($m) => $this->profile($m) + ['is_leader' => $m->id === $ag->leader_id]),
            'history' => $ag->relationLoaded('history') ? $ag->history->take(6)->map(fn ($h) => ['name' => $h->user?->name, 'started_on' => $h->started_on->toDateString(), 'ended_on' => $h->ended_on?->toDateString()]) : [],
        ];
    }

    /** Student: my accountability group, its leader and members' profiles. */
    public function mine(Request $r)
    {
        $u = $r->user();
        if (! $u->accountability_group_id && $u->group_id) $this->service->place($u);
        $ag = $u->fresh()->accountabilityGroup;
        if (! $ag) return response('null', 200, ['Content-Type' => 'application/json']); // json(null) would send {}
        $ag->load('members.photos', 'group:id,name,number', 'history.user:id,name');
        return $this->present($ag);
    }

    private function authorizeGroup(Request $r, StudentGroup $group): void
    {
        $me = $r->user();
        abort_unless($me->can('students.view_all') || in_array($group->id, $me->overseenGroupIds()), 403, 'You do not oversee this group.');
    }

    /** Pastor: every accountability group in one of my groups, with leader and members. */
    public function forGroup(Request $r, StudentGroup $group)
    {
        $this->authorizeGroup($r, $group);
        $groups = AccountabilityGroup::where('student_group_id', $group->id)->with('members.photos', 'group:id,name,number', 'history.user:id,name')->orderBy('number')->get();
        return [
            'group' => $group->only(['id', 'name', 'number']),
            'unplaced' => User::where('group_id', $group->id)->whereNull('accountability_group_id')->count(),
            'accountability_groups' => $groups->map(fn ($ag) => $this->present($ag)),
        ];
    }

    public function form(Request $r, StudentGroup $group)
    {
        $this->authorizeGroup($r, $group);
        return ['placed' => $this->service->form($group)];
    }

    public function setLeader(Request $r, AccountabilityGroup $ag)
    {
        $this->authorizeGroup($r, $ag->group);
        $data = $r->validate(['user_id' => 'required|integer']);
        $this->service->setLeader($ag, User::findOrFail($data['user_id']));
        return ['ok' => true];
    }

    public function rotate(Request $r, AccountabilityGroup $ag)
    {
        $this->authorizeGroup($r, $ag->group);
        return ['leader' => $this->service->rotate($ag)?->only(['id', 'name'])];
    }

    /** Move a student into another accountability group of the same group. */
    public function move(Request $r, AccountabilityGroup $ag)
    {
        $this->authorizeGroup($r, $ag->group);
        $data = $r->validate(['user_id' => 'required|integer']);
        $student = User::where('group_id', $ag->student_group_id)->findOrFail($data['user_id']);
        $old = $student->accountabilityGroup;
        $student->update(['accountability_group_id' => $ag->id]);
        if ($old && $old->leader_id === $student->id) {
            $next = $old->members()->orderBy('name')->first();
            $next ? $this->service->setLeader($old, $next) : $old->update(['leader_id' => null, 'leader_since' => null]);
        }
        if (! $ag->leader_id) $this->service->setLeader($ag, $student);
        return ['ok' => true];
    }
}
