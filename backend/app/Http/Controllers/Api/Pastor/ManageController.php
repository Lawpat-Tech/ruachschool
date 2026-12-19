<?php

namespace App\Http\Controllers\Api\Pastor;

use App\Http\Controllers\Api\InsightController;
use App\Http\Controllers\Controller;
use App\Models\Camp;
use App\Models\CampAttendance;
use App\Models\CovenantPoll;
use App\Models\CovenantPollResponse;
use App\Models\DailyInsight;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\StudentGroup;
use App\Models\User;
use App\Services\EngagementService;
use App\Services\StudentService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * What a group pastor (or assistant) does for the students of their groups: add students by hand, run the
 * portal of students without a smartphone (paper insights, Covenant time, quiz scores), camp attendance,
 * withdraw or restore students, absence alerts and engagement rankings.
 */
class ManageController extends Controller
{
    public function __construct(private StudentService $students, private EngagementService $engagement) {}

    /** Group ids this person may manage (all groups for the office). */
    private function groupIds(Request $r): ?array
    {
        return $r->user()->can('students.view_all') ? null : $r->user()->overseenGroupIds();
    }

    /** A student of one of my groups (including one withdrawn from it). */
    private function student(Request $r, int $id): User
    {
        $s = User::role('student')->findOrFail($id);
        $ids = $this->groupIds($r);
        abort_unless($ids === null || in_array($s->group_id ?? $s->withdrawn_from_group_id, $ids) || $s->pastor_id === $r->user()->id, 403, 'This student is not in your group.');
        return $s;
    }

    public static function enrolRules(): array
    {
        return [
            'name' => 'required|string|max:120',
            'phone' => 'required|string|max:30',
            'email' => 'nullable|email|max:190|unique:users,email',
            'whatsapp' => 'nullable|string|max:30',
            'gender' => 'nullable|in:male,female',
            'date_of_birth' => 'nullable|date|before:today',
            'city' => 'nullable|string|max:80',
            'country' => 'nullable|string|max:80',
            'church' => 'nullable|string|max:120',
            'occupation' => 'nullable|string|max:120',
            'attendance_mode' => 'nullable|in:onsite,online',
            'managed_by_pastor' => 'boolean',
            'password' => 'nullable|string|min:8|max:100',
            'group_id' => 'nullable|exists:student_groups,id',
        ];
    }

    /** Add a student by hand (e.g. registered at the venue, or no smartphone). */
    public function store(Request $r)
    {
        $data = $r->validate(self::enrolRules());
        $ids = $this->groupIds($r);
        if ($ids !== null) {
            $data['group_id'] ??= $ids[0] ?? null;
            abort_unless($data['group_id'] && in_array((int) $data['group_id'], $ids), 403, 'Choose one of your groups.');
        }
        if (empty($data['email']) && empty($data['managed_by_pastor'])) {
            throw ValidationException::withMessages(['email' => 'Add an email address so the student can sign in, or tick "No smartphone: I will manage this student\'s portal".']);
        }
        return response()->json($this->students->enrol($data, $r->user()), 201);
    }

    public function setManaged(Request $r, int $id)
    {
        $s = $this->student($r, $id);
        $s->update($r->validate(['managed_by_pastor' => 'required|boolean']));
        return $s->only(['id', 'managed_by_pastor']);
    }

    public function withdraw(Request $r, int $id)
    {
        $s = $this->student($r, $id);
        $data = $r->validate(['reason' => 'required|string|max:255']);
        abort_if($s->withdrawn_at, 422, 'This student has already been withdrawn.');
        return $this->students->withdraw($s, $data['reason'], $r->user())->only(['id', 'status', 'withdrawn_at', 'withdrawn_reason']);
    }

    public function restore(Request $r, int $id)
    {
        $s = $this->student($r, $id);
        abort_unless($s->withdrawn_at, 422, 'This student is not withdrawn.');
        return $this->students->restore($s)->only(['id', 'status', 'group_id']);
    }

    /* ----------------------------------------------------------- the managed portal */

    public function insights(Request $r, int $id) { return app(InsightController::class)->record($this->student($r, $id), 120); }

    public function storeInsight(Request $r, int $id) { return app(InsightController::class)->storeFor($r, $this->student($r, $id)); }

    public function destroyInsight(Request $r, int $id, DailyInsight $insight) { return app(InsightController::class)->destroyFor($r, $this->student($r, $id), $insight); }

    /** Record whether a student observed their Covenant time on a day (from paper or a phone call). */
    public function covenant(Request $r, int $id)
    {
        $s = $this->student($r, $id);
        $data = $r->validate(['date' => 'required|date_format:Y-m-d|before:today', 'observed' => 'nullable|boolean']);
        $poll = CovenantPoll::whereDate('about_date', $data['date'])->first();
        abort_unless($poll, 422, 'There was no Covenant time poll for that day.');
        $observed = $r->input('observed');
        if ($observed === null) {
            CovenantPollResponse::where('covenant_poll_id', $poll->id)->where('user_id', $s->id)->delete();
            return ['ok' => true];
        }
        CovenantPollResponse::updateOrCreate(['covenant_poll_id' => $poll->id, 'user_id' => $s->id], ['observed' => filter_var($observed, FILTER_VALIDATE_BOOLEAN), 'recorded_by' => $r->user()->id]);
        return ['ok' => true];
    }

    /** The last 30 days of Covenant time for a student, for the pastor to fill in. */
    public function covenantDays(Request $r, int $id)
    {
        $s = $this->student($r, $id);
        $polls = CovenantPoll::where('date', '<=', today()->toDateString())->orderByDesc('date')->limit(30)->get(['id', 'date', 'about_date']);
        $resp = CovenantPollResponse::where('user_id', $s->id)->whereIn('covenant_poll_id', $polls->pluck('id'))->get()->keyBy('covenant_poll_id');
        return $polls->map(fn ($p) => ['about' => substr((string) $p->about_date, 0, 10), 'observed' => $resp[$p->id]->observed ?? null,
            'by_pastor' => (bool) ($resp[$p->id]->recorded_by ?? false)])->values();
    }

    /** Quizzes this student can have, with their score; the pastor can enter a paper score. */
    public function quizzes(Request $r, int $id)
    {
        $s = $this->student($r, $id);
        return Quiz::for($s)->withCount('questions')->latest()->get(['id', 'title', 'audience', 'closes_at'])->map(function ($q) use ($s) {
            $a = $q->attemptFor($s);
            return ['id' => $q->id, 'title' => $q->title, 'audience' => $q->audience, 'questions' => $q->questions_count,
                'score' => $a?->score, 'total' => $a?->total, 'by_pastor' => (bool) $a?->recorded_by];
        });
    }

    public function quizScore(Request $r, int $id)
    {
        $s = $this->student($r, $id);
        $data = $r->validate(['quiz_id' => 'required|exists:quizzes,id', 'score' => 'required|integer|min:0', 'total' => 'required|integer|min:1|gte:score']);
        $quiz = Quiz::for($s)->findOrFail($data['quiz_id']);
        abort_if($quiz->audience === 'accountability', 422, 'Accountability group quizzes are taken together by the group.');
        QuizAttempt::updateOrCreate(['quiz_id' => $quiz->id, 'user_id' => $s->id], [
            'answers' => [], 'score' => $data['score'], 'total' => $data['total'], 'recorded_by' => $r->user()->id,
        ]);
        return ['ok' => true];
    }

    public function engagement(Request $r, int $id) { return $this->engagement->forStudent($this->student($r, $id)); }

    /* ----------------------------------------------------------- group-wide */

    /** Engagement ranking for my groups (or one of them). */
    public function ranking(Request $r)
    {
        $ids = $this->groupIds($r);
        $gid = $r->integer('group_id') ?: null;
        abort_if($gid && $ids !== null && ! in_array($gid, $ids), 403);
        $users = User::role('student')->whereNull('withdrawn_at')->with('group:id,name', 'cohort')
            ->when($gid, fn ($q) => $q->where('group_id', $gid), fn ($q) => $ids === null ? $q->whereNotNull('group_id') : $q->whereIn('group_id', $ids))
            ->get();
        return ['threshold' => $this->engagement->threshold(), 'weights' => $this->engagement->weights(), 'labels' => EngagementService::LABELS,
            'students' => $this->engagement->ranked($users)];
    }

    /** Students who missed the last N meetings in a row. */
    public function alerts(Request $r)
    {
        $ids = $this->groupIds($r) ?? StudentGroup::pluck('id')->all();
        $names = StudentGroup::whereIn('id', $ids)->pluck('name', 'id');
        return ['weeks' => (int) \App\Models\Setting::get('absence_alert_weeks'),
            'students' => $this->students->absentees($ids)->map(fn ($a) => $a + ['group' => $names[$a['group_id']] ?? null])];
    }

    /** Camp attendance sheet for one camp and one group. */
    public function camps(Request $r)
    {
        $camps = Camp::orderBy('position')->get(['id', 'name', 'position']);
        $ids = $this->groupIds($r);
        $groups = StudentGroup::when($ids !== null, fn ($q) => $q->whereIn('id', $ids))->orderBy('number')->get(['id', 'name']);
        $campId = $r->integer('camp_id') ?: $camps->first()?->id;
        $gid = $r->integer('group_id') ?: $groups->first()?->id;
        abort_if($gid && $ids !== null && ! in_array($gid, $ids), 403);
        $students = $gid ? User::role('student')->where('group_id', $gid)->whereNull('withdrawn_at')->orderBy('name')->get(['id', 'name', 'matric_no', 'managed_by_pastor']) : collect();
        $marks = CampAttendance::where('camp_id', $campId)->whereIn('user_id', $students->pluck('id'))->pluck('attended', 'user_id');
        return ['camps' => $camps, 'groups' => $groups, 'camp_id' => $campId, 'group_id' => $gid,
            'students' => $students->map(fn ($s) => $s->only(['id', 'name', 'matric_no', 'managed_by_pastor']) + ['attended' => $marks[$s->id] ?? null])];
    }

    public function markCamp(Request $r, Camp $camp)
    {
        $data = $r->validate(['user_id' => 'required|integer', 'attended' => 'nullable|boolean']);
        $s = $this->student($r, $data['user_id']);
        if (! array_key_exists('attended', $data) || $data['attended'] === null) {
            CampAttendance::where('camp_id', $camp->id)->where('user_id', $s->id)->delete();
        } else {
            CampAttendance::updateOrCreate(['camp_id' => $camp->id, 'user_id' => $s->id], ['attended' => $data['attended'], 'marked_by' => $r->user()->id]);
        }
        return ['ok' => true];
    }
}
