<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Controller;
use App\Models\AttendanceMark;
use App\Models\Collectible;
use App\Models\CovenantPoll;
use App\Services\AnalyticsService;
use App\Services\AttendanceService;
use App\Services\CovenantPollService;
use App\Support\Feature;
use Illuminate\Http\Request;

/** A student's own attendance, collectibles and Covenant time poll; analytics for pastors and the office. */
class RecordController extends Controller
{
    public function attendance(Request $r, AttendanceService $att)
    {
        $u = $r->user();
        $marks = AttendanceMark::where('user_id', $u->id)->orderByDesc('date')->limit(60)->get(['id', 'date', 'status', 'arrived_at', 'note', 'reason']);
        $got = Collectible::where('user_id', $u->id)->pluck('collected_at', 'item');
        return [
            'enabled' => ['attendance' => Feature::on('attendance_register'), 'collectibles' => Feature::on('collectibles')],
            'starts_at' => $att->startsAt(), 'late_after' => $att->cutoff(),
            'stats' => $att->statsFor($u),
            'marks' => $marks->map(fn ($m) => ['date' => $m->date, 'status' => $m->status, 'arrived_at' => $m->arrived_at ? substr($m->arrived_at, 0, 5) : null, 'note' => $m->note, 'id' => $m->id, 'reason' => $m->reason]),
            'collectibles' => collect(Collectible::items())->map(fn ($label, $k) => ['item' => $k, 'label' => $label, 'collected_at' => $got[$k] ?? null])->values(),
        ];
    }

    public function covenant(Request $r, CovenantPollService $svc)
    {
        abort_unless(Feature::on('covenant_poll'), 403, 'The Covenant time poll is turned off.');
        $p = $svc->current();
        $mine = $p ? $p->responses()->where('user_id', $r->user()->id)->first() : null;
        return [
            'poll' => $p ? ['id' => $p->id, 'date' => $p->date, 'about_date' => $p->about_date, 'options' => $svc->options($p),
                'is_today' => $p->date === today()->toDateString(), 'my_answer' => $mine?->observed,
                'counts' => ['yes' => $p->responses()->where('observed', true)->count(), 'no' => $p->responses()->where('observed', false)->count()]] : null,
            'record' => $svc->recordFor($r->user()),
        ];
    }

    public function answerCovenant(Request $r, CovenantPoll $poll, CovenantPollService $svc)
    {
        abort_unless(Feature::on('covenant_poll'), 403, 'The Covenant time poll is turned off.');
        abort_if($poll->date < today()->subDays(2)->toDateString(), 422, 'This poll has closed.');
        $data = $r->validate(['observed' => 'required|boolean']);
        $svc->answer($poll, $r->user(), $data['observed']);
        return $this->covenant($r, $svc);
    }

    public function pastorAnalytics(Request $r, AnalyticsService $a)
    {
        $office = $r->user()->can('students.view_all');
        $ids = $office ? null : $r->user()->overseenGroupIds();
        if ($r->filled('group_id')) {
            abort_if($ids !== null && ! in_array((int) $r->group_id, $ids), 403);
            $ids = [(int) $r->group_id];
        }
        return $a->summary($ids ?? [], false);
    }

    public function officeAnalytics(Request $r, AnalyticsService $a)
    {
        $gid = $r->filled('group_id') ? [(int) $r->group_id] : null;
        return $a->summary($gid, true, $r->filled('cohort_id') ? (int) $r->cohort_id : null);
    }

    /** Who answered the Covenant time poll, for pastors (their groups) and the office. */
    public function covenantResponses(Request $r, CovenantPollService $svc)
    {
        $poll = $r->filled('poll_id') ? CovenantPoll::findOrFail($r->poll_id) : $svc->current();
        if (! $poll) return ['poll' => null, 'students' => []];
        $ids = $r->user()->can('students.view_all') ? null : $r->user()->overseenGroupIds();
        $students = \App\Models\User::role('student')->where('status', 'active')
            ->when($ids !== null, fn ($q) => $q->whereIn('group_id', $ids))->when($r->filled('group_id'), fn ($q) => $q->where('group_id', $r->group_id))
            ->with('group:id,name')->orderBy('name')->get(['id', 'name', 'group_id', 'phone', 'avatar_path', 'updated_at']);
        $resp = $poll->responses()->whereIn('user_id', $students->pluck('id'))->pluck('observed', 'user_id');
        return ['poll' => ['id' => $poll->id, 'about_date' => $poll->about_date, 'options' => $svc->options($poll)],
            'polls' => CovenantPoll::orderByDesc('date')->limit(30)->get(['id', 'about_date']),
            'students' => $students->map(fn ($s) => ['id' => $s->id, 'name' => $s->name, 'group' => $s->group?->name, 'phone' => $s->phone, 'avatar_url' => $s->avatarUrl(),
                'observed' => $resp[$s->id] ?? null])->values()];
    }
}
