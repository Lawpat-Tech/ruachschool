<?php

namespace App\Services;

use App\Models\AttendanceMark;
use App\Models\CampMark;
use App\Models\CovenantPoll;
use App\Models\CovenantPollResponse;
use App\Models\DailyInsight;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\Setting;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/**
 * Engagement during the Ruach session, the basis for ranking and for qualifying for the certificate.
 *
 * Each activity gives a rate (0–100%) measured from the day the student joined (or the intake started):
 *   attendance  meetings attended (present or late) out of the days their group's register was taken
 *   covenant    days they observed their Covenant time, out of the daily polls
 *   insight     days they submitted a daily insight, out of the days so far
 *   camps       camp sessions attended (morning and evening of each camp day), out of those held for their intake
 *   quizzes     average quiz score; a closed quiz they never took counts as 0
 * The score is the weighted average of the activities that have started (weights in Settings).
 */
class EngagementService
{
    public const LABELS = ['attendance' => 'Attendance', 'covenant' => 'Covenant time', 'insight' => 'Daily insight', 'camps' => 'Camp attendance', 'quizzes' => 'Quiz scores'];

    public function weights(): array
    {
        $w = (array) Setting::get('engagement_weights');
        return array_map('intval', array_intersect_key($w + Setting::DEFAULTS['engagement_weights'], self::LABELS));
    }

    public function threshold(): int { return (int) Setting::get('certificate_threshold'); }

    /** The first day that counts for a student, and the last (today, or the end of the intake). */
    public function window(User $u, ?string $firstRecord = null): array
    {
        $today = CarbonImmutable::today();
        $start = CarbonImmutable::parse($u->created_at ?? $today)->startOfDay();
        // Records entered for days before the account existed (e.g. a paper insight added by the pastor) count too.
        if ($firstRecord && $firstRecord < $start->toDateString()) $start = CarbonImmutable::parse($firstRecord);
        if ($u->cohort?->starts_on && $u->cohort->starts_on->gt($start)) $start = CarbonImmutable::parse($u->cohort->starts_on);
        $end = $today;
        if ($u->cohort?->ends_on && $u->cohort->ends_on->lt($end)) $end = CarbonImmutable::parse($u->cohort->ends_on);
        return [$start, $end];
    }

    /** @param Collection<int, User> $users  @return array<int, array> keyed by user id */
    public function forUsers(Collection $users): array
    {
        if ($users->isEmpty()) return [];
        $users = new \Illuminate\Database\Eloquent\Collection($users->all());
        $users->loadMissing('cohort');
        $ids = $users->pluck('id')->all();
        $today = CarbonImmutable::today();
        $earliest = $users->map(fn ($u) => $u->cohort?->starts_on ? CarbonImmutable::parse($u->cohort->starts_on) : CarbonImmutable::parse('2000-01-01'))->min()->toDateString();

        // Attendance: register days per group, and each student's marks.
        $groupIds = $users->pluck('group_id')->filter()->unique()->all();
        $groupDays = AttendanceMark::whereIn('student_group_id', $groupIds)->where('date', '>=', $earliest)
            ->distinct()->get(['student_group_id', 'date'])->groupBy('student_group_id')
            ->map(fn ($g) => $g->pluck('date')->map(fn ($d) => substr((string) $d, 0, 10))->unique()->values());
        $marks = AttendanceMark::whereIn('user_id', $ids)->where('date', '>=', $earliest)->get(['user_id', 'date', 'status'])->groupBy('user_id');

        // Covenant time
        $polls = CovenantPoll::where('date', '>=', $earliest)->where('date', '<=', $today->toDateString())->get(['id', 'date']);
        $answers = CovenantPollResponse::whereIn('user_id', $ids)->whereIn('covenant_poll_id', $polls->pluck('id'))->get(['user_id', 'covenant_poll_id', 'observed'])->groupBy('user_id');

        // Daily insight
        $insights = DailyInsight::whereIn('user_id', $ids)->where('date', '>=', $earliest)->get(['user_id', 'date'])->groupBy('user_id');

        // Camps: those marked for anyone in the same intake count as held.
        $cohortIds = $users->pluck('cohort_id')->filter()->unique()->all();
        // Each camp session (day + morning/evening) marked for anyone in the intake counts as held.
        $campsHeld = CampMark::join('users', 'users.id', '=', 'camp_marks.user_id')
            ->whereIn('users.cohort_id', $cohortIds)->distinct()->get(['users.cohort_id', 'camp_marks.camp_id', 'camp_marks.day', 'camp_marks.session'])
            ->groupBy('cohort_id')->map(fn ($g) => $g->map(fn ($m) => "{$m->camp_id}-{$m->day}-{$m->session}")->unique()->values());
        $campsAttended = CampMark::whereIn('user_id', $ids)->whereIn('status', ['present', 'late'])->get(['user_id', 'camp_id', 'day', 'session'])->groupBy('user_id');

        // Quizzes
        $quizzes = Quiz::where('is_published', true)->where(fn ($w) => $w->whereNull('opens_at')->orWhere('opens_at', '<=', now()))->get(['id', 'student_group_id', 'audience', 'closes_at']);
        $attempts = QuizAttempt::whereIn('quiz_id', $quizzes->pluck('id'))
            ->where(fn ($w) => $w->whereIn('user_id', $ids)->orWhereIn('accountability_group_id', $users->pluck('accountability_group_id')->filter()->all()))
            ->get(['quiz_id', 'user_id', 'accountability_group_id', 'score', 'total']);

        $weights = $this->weights();
        $out = [];
        foreach ($users as $u) {
            $first = collect([($marks[$u->id] ?? collect())->min('date'), ($insights[$u->id] ?? collect())->min('date')])->filter()->map(fn ($d) => substr((string) $d, 0, 10))->min();
            [$start, $end] = $this->window($u, $first);
            $s = $start->toDateString(); $e = $end->toDateString();
            $c = [];

            // attendance
            $days = ($groupDays[$u->group_id] ?? collect())->filter(fn ($d) => $d >= $s && $d <= $e);
            $um = ($marks[$u->id] ?? collect())->filter(fn ($m) => ($d = substr((string) $m->date, 0, 10)) >= $s && $d <= $e);
            $excused = $um->where('status', 'excused')->count();
            $attended = $um->whereIn('status', ['present', 'late'])->count();
            $total = max(0, max($days->count(), $um->count()) - $excused);
            $c['attendance'] = ['done' => $attended, 'of' => $total, 'late' => $um->where('status', 'late')->count()];

            // covenant: today's poll counts only once answered
            $ua = ($answers[$u->id] ?? collect())->keyBy('covenant_poll_id');
            $countable = $polls->filter(fn ($p) => ($d = substr((string) $p->date, 0, 10)) > $s && $d <= $e && ($d < $today->toDateString() || isset($ua[$p->id])));
            $c['covenant'] = ['done' => $countable->filter(fn ($p) => ($ua[$p->id]->observed ?? false))->count(), 'of' => $countable->count()];

            // insight: today counts only once submitted
            $ui = ($insights[$u->id] ?? collect())->map(fn ($i) => substr((string) $i->date, 0, 10))->filter(fn ($d) => $d >= $s && $d <= $e)->unique();
            $daysSoFar = $start->gt($end) ? 0 : (int) $start->diffInDays($end) + ($end->lt($today) ? 1 : 0);
            $doneToday = $ui->contains($today->toDateString()) ? 1 : 0;
            $c['insight'] = ['done' => $ui->count(), 'of' => max($ui->count(), $daysSoFar + $doneToday)];

            // camps
            $held = $u->cohort_id ? ($campsHeld[$u->cohort_id] ?? collect()) : collect();
            $went = ($campsAttended[$u->id] ?? collect())->map(fn ($m) => "{$m->camp_id}-{$m->day}-{$m->session}")->unique();
            $c['camps'] = ['done' => $went->intersect($held)->count(), 'of' => $held->count()];

            // quizzes: average %, closed-and-missed = 0, open-and-not-taken not counted yet
            $mine = $quizzes->filter(fn ($q) => ! $q->student_group_id || $q->student_group_id === $u->group_id);
            $pcts = [];
            foreach ($mine as $q) {
                $a = $q->audience === 'accountability'
                    ? $attempts->first(fn ($x) => $x->quiz_id === $q->id && $u->accountability_group_id && $x->accountability_group_id === $u->accountability_group_id)
                    : $attempts->first(fn ($x) => $x->quiz_id === $q->id && $x->user_id === $u->id);
                if ($a) $pcts[] = $a->total ? $a->score / $a->total * 100 : 0;
                elseif ($q->closes_at && $q->closes_at->isPast() && $q->closes_at->gte($start)) $pcts[] = 0;
            }
            $c['quizzes'] = ['done' => count($pcts), 'of' => count($pcts), 'average' => $pcts ? (int) round(array_sum($pcts) / count($pcts)) : null];

            // rates and weighted score
            $sumW = 0; $sum = 0;
            foreach ($c as $k => &$v) {
                $v['label'] = self::LABELS[$k];
                $v['weight'] = $weights[$k] ?? 0;
                $v['rate'] = $k === 'quizzes' ? $v['average'] : ($v['of'] ? (int) round($v['done'] / $v['of'] * 100) : null);
                if ($v['rate'] !== null && $v['weight'] > 0) { $sumW += $v['weight']; $sum += $v['weight'] * $v['rate']; }
            }
            unset($v);
            $score = $sumW ? (int) round($sum / $sumW) : null;
            $out[$u->id] = [
                'user_id' => $u->id, 'score' => $score, 'components' => $c,
                'qualifies' => $score !== null && $score >= $this->threshold(),
                'since' => $s,
            ];
        }
        return $out;
    }

    /** Scores for a list of students, ranked (1 = highest). Ties share a rank. */
    public function ranked(Collection $users): Collection
    {
        $scores = $this->forUsers($users);
        $rows = $users->map(fn ($u) => $scores[$u->id] + [
            'name' => $u->name, 'matric_no' => $u->matric_no, 'group' => $u->group?->name, 'group_id' => $u->group_id,
            'managed_by_pastor' => (bool) $u->managed_by_pastor,
        ])->sortByDesc(fn ($r) => $r['score'] ?? -1)->values();
        $rank = 0; $prev = null;
        return $rows->map(function ($r, $i) use (&$rank, &$prev) {
            if ($r['score'] !== $prev) { $rank = $i + 1; $prev = $r['score']; }
            return $r + ['rank' => $r['score'] === null ? null : $rank];
        });
    }

    /** One student's engagement with their rank in their group and in their intake. */
    public function forStudent(User $u): array
    {
        $mine = $this->forUsers(new \Illuminate\Database\Eloquent\Collection([$u]))[$u->id];
        $peers = fn ($q) => $q->role('student')->whereNull('withdrawn_at')->where('status', 'active');
        $group = $u->group_id ? $this->ranked($peers(User::where('group_id', $u->group_id))->with('group:id,name', 'cohort')->get()) : collect();
        $cohort = $u->cohort_id ? $this->ranked($peers(User::where('cohort_id', $u->cohort_id))->with('group:id,name', 'cohort')->get()) : collect();
        $pos = fn ($list) => $list->firstWhere('user_id', $u->id)['rank'] ?? null;
        return $mine + [
            'threshold' => $this->threshold(),
            'rank_in_group' => $pos($group), 'group_size' => $group->count(),
            'rank_in_intake' => $pos($cohort), 'intake_size' => $cohort->count(),
        ];
    }
}
