<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Pastor\ManageController;
use App\Models\Camp;
use App\Models\CampDate;
use App\Models\CampMark;
use App\Models\CampResponse;
use App\Models\StudentGroup;
use App\Models\User;
use App\Services\ReasonService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Camps: attendance morning and evening on each camp day, students saying whether they are coming
 * (a genuine reason when not), and reasons for lateness and absence.
 */
class CampController extends ManageController
{
    private function reasons(): ReasonService { return app(ReasonService::class); }

    /** Camps with their days for an intake, and whether each is still open for replies. */
    private function campList(?int $cohortId): \Illuminate\Support\Collection
    {
        $dates = $cohortId ? CampDate::where('cohort_id', $cohortId)->pluck('starts_on', 'camp_id') : collect();
        return Camp::orderBy('position')->get()->map(function (Camp $c) use ($cohortId, $dates) {
            $schedule = $c->schedule($cohortId);
            $start = $dates[$c->id] ?? null;
            $end = $start ? \Carbon\Carbon::parse($start)->addDays(max(1, $c->days) - 1)->toDateString() : null;
            return ['id' => $c->id, 'name' => $c->name, 'position' => $c->position, 'days' => $c->days, 'first_day' => $c->first_day,
                'month' => $c->month, 'starts_on' => $start ? \Carbon\Carbon::parse($start)->toDateString() : null, 'ends_on' => $end,
                'schedule' => $schedule, 'past' => $end !== null && $end < today()->toDateString()];
        });
    }

    // ------------------------------------------------------------------ Student

    /** My camps: days, my reply, and my marks. */
    public function mine(Request $r)
    {
        $u = $r->user();
        $responses = CampResponse::where('user_id', $u->id)->get()->keyBy('camp_id');
        $marks = CampMark::where('user_id', $u->id)->get()->groupBy('camp_id');
        $camps = $this->campList($u->cohort_id)->map(function ($c) use ($responses, $marks) {
            $resp = $responses[$c['id']] ?? null;
            $mine = ($marks[$c['id']] ?? collect())->map(fn ($m) => $m->only(['id', 'day', 'session', 'status', 'reason']))->values();
            return $c + ['response' => $resp?->only(['coming', 'reason', 'updated_at']), 'marks' => $mine,
                'attended' => $mine->whereIn('status', ['present', 'late'])->count(), 'sessions' => $mine->count()];
        });
        // The next camp to reply to: the first that is not over and has no marks yet.
        $next = $camps->first(fn ($c) => ! $c['past'] && $c['marks']->isEmpty() && ($c['starts_on'] || $camps->where('starts_on', '!=', null)->isEmpty()));
        return ['camps' => $camps, 'next_id' => $next['id'] ?? null];
    }

    public function respond(Request $r, Camp $camp)
    {
        $data = $r->validate([
            'coming' => 'required|boolean',
            'reason' => ['nullable', 'string', 'max:1000', Rule::requiredIf(! $r->boolean('coming')), 'min:15'],
        ], ['reason.required' => 'Please give a genuine reason for not coming.', 'reason.min' => 'Please explain your reason a little more (at least 15 characters).']);
        $resp = CampResponse::updateOrCreate(['camp_id' => $camp->id, 'user_id' => $r->user()->id],
            ['coming' => $data['coming'], 'reason' => $data['coming'] ? null : trim($data['reason'])]);
        return $resp->only(['coming', 'reason', 'updated_at']);
    }

    /** Lateness and camp absences I must (or did) explain. */
    public function myReasons(Request $r)
    {
        $items = $this->reasons()->items($r->user());
        return ['missing' => $items->filter(fn ($i) => blank($i['reason']))->values(), 'given' => $items->filter(fn ($i) => filled($i['reason']))->take(30)->values(),
            'min_length' => ReasonService::MIN_LENGTH];
    }

    public function giveReason(Request $r)
    {
        $data = $r->validate(['type' => 'required|in:class,camp', 'id' => 'required|integer',
            'reason' => 'required|string|min:'.ReasonService::MIN_LENGTH.'|max:1000'], ['reason.min' => 'Please explain a little more.']);
        $this->reasons()->give($r->user(), $data['type'], $data['id'], $data['reason']);
        return ['ok' => true];
    }

    // ------------------------------------------------------------------ Pastor / office

    /** Camp sheet: one camp, one group, one session — plus each student's reply. */
    public function sheet(Request $r)
    {
        $ids = $this->groupIds($r);
        $groups = StudentGroup::when($ids !== null, fn ($q) => $q->whereIn('id', $ids))->orderBy('cohort_id')->orderBy('number')->get(['id', 'name', 'cohort_id']);
        $gid = $r->integer('group_id') ?: $groups->first()?->id;
        abort_if($gid && $ids !== null && ! in_array($gid, $ids), 403);
        $group = $groups->firstWhere('id', $gid);
        $camps = $this->campList($group?->cohort_id);
        $campId = $r->integer('camp_id') ?: ($camps->first(fn ($c) => ! $c['past'])['id'] ?? $camps->first()['id'] ?? null);
        $camp = $camps->firstWhere('id', $campId);
        abort_unless($camp, 404);
        $day = min(max(1, $r->integer('day') ?: 1), max(1, $camp['days']));
        $session = in_array($r->input('session'), CampMark::SESSIONS) ? $r->input('session') : 'morning';

        $students = $gid ? User::role('student')->where('group_id', $gid)->whereNull('withdrawn_at')->orderBy('name')->get(['id', 'name', 'matric_no', 'phone', 'managed_by_pastor']) : collect();
        $sids = $students->pluck('id');
        $marks = CampMark::where('camp_id', $campId)->whereIn('user_id', $sids)->get()->groupBy('user_id');
        $resp = CampResponse::where('camp_id', $campId)->whereIn('user_id', $sids)->get()->keyBy('user_id');
        $rows = $students->map(function ($s) use ($marks, $resp, $day, $session) {
            $mine = $marks[$s->id] ?? collect();
            $m = $mine->first(fn ($x) => $x->day === $day && $x->session === $session);
            return $s->only(['id', 'name', 'matric_no', 'phone', 'managed_by_pastor']) + [
                'mark_id' => $m?->id, 'status' => $m?->status, 'reason' => $m?->reason, 'reminded_at' => $m?->reminded_at,
                'attended_sessions' => $mine->whereIn('status', ['present', 'late'])->count(), 'marked_sessions' => $mine->count(),
                'response' => isset($resp[$s->id]) ? $resp[$s->id]->only(['coming', 'reason']) : null,
            ];
        });
        return ['camps' => $camps, 'groups' => $groups->map->only(['id', 'name']), 'camp_id' => $campId, 'group_id' => $gid, 'day' => $day, 'session' => $session,
            'replies' => ['coming' => $resp->where('coming', true)->count(), 'not_coming' => $resp->where('coming', false)->count(), 'no_reply' => $students->count() - $resp->count()],
            'students' => $rows];
    }

    public function mark(Request $r, Camp $camp)
    {
        $data = $r->validate(['user_id' => 'required|integer', 'day' => 'required|integer|min:1|max:'.max(1, $camp->days),
            'session' => ['required', Rule::in(CampMark::SESSIONS)], 'status' => ['nullable', Rule::in(CampMark::STATUSES)]]);
        $s = $this->student($r, $data['user_id']);
        $key = ['camp_id' => $camp->id, 'user_id' => $s->id, 'day' => $data['day'], 'session' => $data['session']];
        if (empty($data['status'])) { CampMark::where($key)->delete(); return ['ok' => true]; }
        $m = CampMark::updateOrCreate($key, ['status' => $data['status'], 'marked_by' => $r->user()->id]);
        $this->reasons()->campMarked($m->fresh(), $r->user());
        return ['ok' => true, 'mark_id' => $m->id, 'reason' => $m->fresh()->reason];
    }

    /** Everyone in the group not yet marked for this session is marked absent. */
    public function markRest(Request $r, Camp $camp)
    {
        $data = $r->validate(['group_id' => 'required|integer', 'day' => 'required|integer|min:1|max:'.max(1, $camp->days), 'session' => ['required', Rule::in(CampMark::SESSIONS)]]);
        $ids = $this->groupIds($r);
        abort_if($ids !== null && ! in_array($data['group_id'], $ids), 403);
        $sids = User::role('student')->where('group_id', $data['group_id'])->whereNull('withdrawn_at')->pluck('id');
        $done = CampMark::where('camp_id', $camp->id)->where('day', $data['day'])->where('session', $data['session'])->whereIn('user_id', $sids)->pluck('user_id');
        $n = 0;
        foreach ($sids->diff($done) as $uid) {
            $m = CampMark::create(['camp_id' => $camp->id, 'user_id' => $uid, 'day' => $data['day'], 'session' => $data['session'], 'status' => 'absent', 'marked_by' => $r->user()->id]);
            $this->reasons()->campMarked($m, $r->user());
            $n++;
        }
        return ['marked' => $n];
    }

    /** Lateness and camp absences of my students, with or without reasons. */
    public function reasonsList(Request $r)
    {
        $items = $this->reasonItems($r, $r->integer('group_id') ?: null, $r->boolean('missing'));
        return ['missing' => $items->filter(fn ($i) => blank($i['reason']))->count(), 'items' => $items->take(300)->values()];
    }

    private function reasonItems(Request $r, ?int $gid, bool $missing): \Illuminate\Support\Collection
    {
        $ids = $this->groupIds($r);
        abort_if($gid && $ids !== null && ! in_array($gid, $ids), 403);
        $students = User::role('student')->whereNull('withdrawn_at')
            ->when($gid, fn ($q) => $q->where('group_id', $gid), fn ($q) => $q->when($ids !== null, fn ($w) => $w->whereIn('group_id', $ids)))
            ->with('group:id,name')->get(['id', 'name', 'matric_no', 'phone', 'group_id']);
        $byId = $students->keyBy('id');
        return $this->reasons()->forUsers($students->pluck('id')->all(), $missing)
            ->map(fn ($i) => $i + ['student' => ['id' => $i['user_id'], 'name' => $byId[$i['user_id']]->name, 'matric_no' => $byId[$i['user_id']]->matric_no,
                'phone' => $byId[$i['user_id']]->phone, 'group' => $byId[$i['user_id']]->group?->name]]);
    }

    /** Ask one student (type + id) or everyone with a missing reason (all) to give it. */
    public function requestReasons(Request $r)
    {
        $data = $r->validate(['type' => 'nullable|in:class,camp', 'id' => 'nullable|integer', 'all' => 'boolean', 'group_id' => 'nullable|integer']);
        $items = collect();
        if (! empty($data['all'])) {
            $items = $this->reasonItems($r, $data['group_id'] ?? null, true);
        } else {
            abort_unless(! empty($data['type']) && ! empty($data['id']), 422, 'Choose what to ask about.');
            $model = $data['type'] === 'class' ? \App\Models\AttendanceMark::findOrFail($data['id']) : CampMark::findOrFail($data['id']);
            $this->student($r, $model->user_id);
            $items = collect([['type' => $data['type'], 'id' => $data['id']]]);
        }
        $sent = $items->filter(fn ($i) => $this->reasons()->request($i['type'], $i['id'], $r->user()))->count();
        return ['sent' => $sent];
    }

    /** Office: when each camp holds for an intake. */
    public function setDate(Request $r, Camp $camp)
    {
        $data = $r->validate(['cohort_id' => 'required|exists:cohorts,id', 'starts_on' => 'nullable|date']);
        if (empty($data['starts_on'])) CampDate::where('camp_id', $camp->id)->where('cohort_id', $data['cohort_id'])->delete();
        else CampDate::updateOrCreate(['camp_id' => $camp->id, 'cohort_id' => $data['cohort_id']], ['starts_on' => $data['starts_on']]);
        return $this->campList((int) $data['cohort_id'])->firstWhere('id', $camp->id);
    }

    public function datesFor(Request $r) { return $this->campList($r->integer('cohort_id') ?: null); }
}
