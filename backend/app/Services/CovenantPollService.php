<?php

namespace App\Services;

use App\Models\CovenantPoll;
use App\Models\CovenantPollResponse;
use App\Models\User;
use App\Notifications\GroupActivity;
use App\Support\Feature;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Notification;

/** The daily Covenant time poll: opens each morning (6 AM by default) and asks about the day before. */
class CovenantPollService
{
    public function options(CovenantPoll $p): array
    {
        $day = CarbonImmutable::parse($p->about_date)->format('l');
        return ['yes' => "I observed my Covenant time yesterday $day", 'no' => 'I did not observe my Covenant time yesterday'];
    }

    /** Open today's poll (once) and notify every active student. */
    public function open(?CarbonImmutable $day = null, bool $notify = true): ?CovenantPoll
    {
        if (! Feature::on('covenant_poll')) return null;
        $day ??= CarbonImmutable::today();
        $existing = CovenantPoll::where('date', $day->toDateString())->first();
        if ($existing) return $existing;
        $poll = CovenantPoll::create(['date' => $day->toDateString(), 'about_date' => $day->subDay()->toDateString(), 'question' => 'Covenant time poll']);
        if ($notify) {
            $n = new GroupActivity('covenant_poll', 'Covenant time poll: did you observe your Covenant time yesterday ('.$day->subDay()->format('l').')?', null, $poll->id);
            User::role('student')->where('status', 'active')->chunkById(300, fn ($users) => Notification::send($users, $n));
        }
        return $poll;
    }

    /** The poll a student should answer now: today's if open, else the latest. */
    public function current(): ?CovenantPoll
    {
        return CovenantPoll::where('date', '<=', today()->toDateString())->orderByDesc('date')->first();
    }

    public function answer(CovenantPoll $p, User $u, bool $observed): CovenantPollResponse
    {
        return CovenantPollResponse::updateOrCreate(['covenant_poll_id' => $p->id, 'user_id' => $u->id], ['observed' => $observed]);
    }

    /** A student's record over the last N polls. */
    public function recordFor(User $u, int $last = 30): array
    {
        $polls = CovenantPoll::orderByDesc('date')->limit($last)->get(['id', 'date', 'about_date']);
        $resp = CovenantPollResponse::where('user_id', $u->id)->whereIn('covenant_poll_id', $polls->pluck('id'))->pluck('observed', 'covenant_poll_id');
        $yes = $resp->filter()->count();
        return [
            'polls' => $polls->count(), 'answered' => $resp->count(), 'observed' => $yes, 'not_observed' => $resp->count() - $yes,
            'observance_rate' => $polls->count() ? (int) round($yes / $polls->count() * 100) : null,
            'streak' => $polls->takeWhile(fn ($p) => ($resp[$p->id] ?? null) === true)->count(),
            'days' => $polls->map(fn ($p) => ['about' => $p->about_date, 'observed' => $resp[$p->id] ?? null])->values(),
        ];
    }
}
