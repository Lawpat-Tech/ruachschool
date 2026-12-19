<?php

namespace App\Services;

use App\Models\AccountabilityGroup;
use App\Models\AttendanceMark;
use App\Models\Collectible;
use App\Models\CommunityPost;
use App\Models\CovenantPoll;
use App\Models\CovenantPollResponse;
use App\Models\DevotionalEntry;
use App\Models\Gift;
use App\Models\InvolvementRequest;
use App\Models\MessageRecipient;
use App\Models\QuizAttempt;
use App\Models\Registration;
use App\Models\StudentGroup;
use App\Models\User;
use Carbon\CarbonImmutable;

/** Figures for the group pastor (their groups) and the office (everything, or one intake / group). */
class AnalyticsService
{
    public function __construct(private AttendanceService $att) {}

    /** @param array<int>|null $groupIds null = every group */
    public function summary(?array $groupIds, bool $office, ?int $cohortId = null): array
    {
        $groups = StudentGroup::query()->when($groupIds !== null, fn ($q) => $q->whereIn('id', $groupIds))
            ->when($cohortId, fn ($q) => $q->where('cohort_id', $cohortId))->orderBy('number')->get(['id', 'name', 'number', 'pastor_id', 'capacity']);
        $gids = $groups->pluck('id')->all();
        $students = User::role('student')->whereIn('status', ['active', 'fellow'])
            ->when($groupIds !== null || $cohortId, fn ($q) => $q->whereIn('group_id', $gids))
            ->when($office && ! $cohortId && $groupIds === null, fn ($q) => $q)->get(['id', 'name', 'group_id', 'attendance_mode', 'date_of_birth', 'accountability_group_id']);
        $sids = $students->pluck('id')->all();

        // ---- Attendance (register) ----
        $marks = AttendanceMark::whereIn('user_id', $sids)->get(['user_id', 'student_group_id', 'date', 'status']);
        $days = $marks->pluck('date')->unique()->sortDesc()->values();
        $trend = $marks->groupBy('date')->map(fn ($m, $d) => ['date' => $d, 'present' => $m->where('status', 'present')->count(),
            'late' => $m->where('status', 'late')->count(), 'absent' => $m->where('status', 'absent')->count(), 'excused' => $m->where('status', 'excused')->count()])
            ->sortBy('date')->values()->take(-12)->values();
        $overall = $this->att->rates($marks->countBy('status')->all(), 0);
        $markedTotal = $marks->whereIn('status', ['present', 'late', 'absent'])->count();
        $overall['attendance_rate'] = $markedTotal ? (int) round(($overall['present'] + $overall['late']) / $markedTotal * 100) : null;
        $lastDay = $days->first();
        $last = $lastDay ? $marks->where('date', $lastDay)->countBy('status') : collect();

        $byUser = $marks->groupBy('user_id');
        $followUp = $students->map(function ($s) use ($byUser) {
            $c = ($byUser[$s->id] ?? collect())->countBy('status');
            return ['id' => $s->id, 'name' => $s->name, 'group_id' => $s->group_id, 'absent' => $c['absent'] ?? 0, 'late' => $c['late'] ?? 0];
        })->filter(fn ($x) => $x['absent'] + $x['late'] > 0)->sortByDesc(fn ($x) => $x['absent'] * 10 + $x['late'])->take(10)->values();

        // ---- Covenant time poll ----
        $polls = CovenantPoll::orderByDesc('date')->limit(14)->get(['id', 'date', 'about_date']);
        $resp = CovenantPollResponse::whereIn('covenant_poll_id', $polls->pluck('id'))->whereIn('user_id', $sids)->get(['covenant_poll_id', 'user_id', 'observed']);
        $covenant = $polls->sortBy('date')->map(function ($p) use ($resp, $students) {
            $r = $resp->where('covenant_poll_id', $p->id);
            return ['date' => $p->about_date, 'observed' => $r->where('observed', true)->count(), 'not_observed' => $r->where('observed', false)->count(),
                'no_answer' => max(0, $students->count() - $r->count())];
        })->values();
        $latestPoll = $polls->first();
        $latestResp = $latestPoll ? $resp->where('covenant_poll_id', $latestPoll->id) : collect();

        // ---- Collectibles ----
        $items = \App\Models\Collectible::items();
        $got = Collectible::whereIn('user_id', $sids)->get(['user_id', 'item']);
        $collectibles = collect($items)->map(fn ($label, $k) => ['item' => $k, 'label' => $label, 'collected' => $got->where('item', $k)->count(), 'total' => count($sids)])->values();

        // ---- Per group ----
        $perGroup = $groups->map(function ($g) use ($students, $marks, $got, $resp, $latestPoll) {
            $ids = $students->where('group_id', $g->id)->pluck('id');
            $m = $marks->whereIn('user_id', $ids);
            $marked = $m->whereIn('status', ['present', 'late', 'absent'])->count();
            $att = $m->whereIn('status', ['present', 'late'])->count();
            return ['id' => $g->id, 'name' => $g->name, 'students' => $ids->count(), 'capacity' => $g->capacity,
                'attendance_rate' => $marked ? (int) round($att / $marked * 100) : null,
                'late_rate' => $att ? (int) round($m->where('status', 'late')->count() / $att * 100) : null,
                'id_cards' => $got->whereIn('user_id', $ids)->where('item', 'id_card')->count(),
                'covenant_rate' => $latestPoll && $ids->count() ? (int) round($resp->where('covenant_poll_id', $latestPoll->id)->whereIn('user_id', $ids)->where('observed', true)->count() / $ids->count() * 100) : null,
                'accountability_groups' => AccountabilityGroup::where('student_group_id', $g->id)->count()];
        })->values();

        // ---- Engagement ----
        $week = now()->subDays(7);
        $engagement = [
            'devotionals_7d' => DevotionalEntry::whereIn('user_id', $sids)->where('completed_at', '>=', $week)->count(),
            'devotional_students_7d' => DevotionalEntry::whereIn('user_id', $sids)->where('completed_at', '>=', $week)->distinct('user_id')->count('user_id'),
            'posts_30d' => CommunityPost::whereIn('user_id', $sids)->where('created_at', '>=', now()->subDays(30))->count(),
            'quiz_attempts_30d' => QuizAttempt::whereIn('user_id', $sids)->where('created_at', '>=', now()->subDays(30))->count(),
            'messages_sent' => MessageRecipient::whereIn('user_id', $sids)->count(),
            'messages_opened' => MessageRecipient::whereIn('user_id', $sids)->whereNotNull('read_at')->count(),
        ];

        $out = [
            'scope' => ['groups' => $groups->count(), 'students' => count($sids), 'online' => $students->where('attendance_mode', 'online')->count(),
                'onsite' => $students->where('attendance_mode', 'onsite')->count(), 'accountability_groups' => AccountabilityGroup::whereIn('student_group_id', $gids)->count(),
                'birthdays_this_week' => app(BirthdayService::class)->upcoming(User::whereIn('id', $sids), 6)->count()],
            'attendance' => ['days' => $days->count(), 'late_after' => $this->att->cutoff(), 'overall' => $overall, 'trend' => $trend,
                'last_day' => $lastDay ? ['date' => $lastDay] + $last->all() : null, 'follow_up' => $followUp],
            'covenant' => ['trend' => $covenant, 'latest' => $latestPoll ? ['about' => $latestPoll->about_date, 'observed' => $latestResp->where('observed', true)->count(),
                'not_observed' => $latestResp->where('observed', false)->count(), 'no_answer' => max(0, count($sids) - $latestResp->count())] : null],
            'collectibles' => $collectibles,
            'groups' => $perGroup,
            'engagement' => $engagement,
            // Pastors see how many gave, never amounts.
            'giving' => $this->giving($sids, $office),
        ];
        if ($office) $out['office'] = $this->office($cohortId);
        return $out;
    }

    private function giving(array $sids, bool $office): array
    {
        $month = now()->format('Y-m');
        $paid = Gift::whereIn('user_id', $sids)->where('status', 'paid');
        $out = ['seed_givers_this_month' => (clone $paid)->where('kind', 'seed')->where('month', $month)->distinct('user_id')->count('user_id')];
        if (! $office) return $out;
        $months = collect(range(5, 0))->map(fn ($i) => now()->startOfMonth()->subMonths($i));
        return $out + [
            'by_month' => $months->map(fn ($m) => ['month' => $m->format('Y-m'), 'label' => $m->format('M'),
                'seed' => (int) Gift::where('status', 'paid')->where('kind', 'seed')->whereBetween('paid_at', [$m, $m->copy()->endOfMonth()])->sum('amount'),
                'prophet_offering' => (int) Gift::where('status', 'paid')->where('kind', 'prophet_offering')->whereBetween('paid_at', [$m, $m->copy()->endOfMonth()])->sum('amount')])->values(),
            'awaiting_confirmation' => Gift::where('status', 'awaiting_confirmation')->count(),
            'total_this_month' => (int) Gift::where('status', 'paid')->where('paid_at', '>=', now()->startOfMonth())->sum('amount'),
        ];
    }

    private function office(?int $cohortId): array
    {
        $regs = Registration::query()->when($cohortId, fn ($q) => $q->where('cohort_id', $cohortId));
        $months = collect(range(5, 0))->map(fn ($i) => now()->startOfMonth()->subMonths($i));
        return [
            'registrations' => ['paid' => (clone $regs)->where('status', 'paid')->count(), 'awaiting' => (clone $regs)->where('status', 'awaiting_confirmation')->count(),
                'pending' => (clone $regs)->where('status', 'pending')->count(), 'junior' => (clone $regs)->where('programme', 'junior')->where('status', 'paid')->count(),
                'revenue' => (int) (clone $regs)->where('status', 'paid')->sum('amount'),
                'by_month' => $months->map(fn ($m) => ['label' => $m->format('M'), 'count' => (clone $regs)->where('status', 'paid')->whereBetween('paid_at', [$m, $m->copy()->endOfMonth()])->count()])->values()],
            'involvement_pending' => InvolvementRequest::where('status', 'pending')->get(['type'])->countBy('type'),
            'fellows' => User::where('status', 'fellow')->count(),
            'ministers' => User::role(['pastor', 'junior_minister'])->count(),
            'juniors' => \App\Models\JuniorStudent::count(),
        ];
    }
}
