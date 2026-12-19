<?php

namespace App\Services;

use App\Models\Community;
use App\Models\CommunityPost;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

/** Upcoming birthdays (day and month only, never the year) and the Saturday celebration posts. */
class BirthdayService
{
    /** Users from $query whose birthday falls between $from and $from + $days. */
    public function upcoming(Builder $query, int $days = 30, ?CarbonImmutable $from = null): Collection
    {
        $from = ($from ?? CarbonImmutable::today())->startOfDay();
        $to = $from->addDays($days);
        return $query->whereNotNull('date_of_birth')->get(['id', 'name', 'date_of_birth', 'avatar_path', 'group_id', 'occupation', 'updated_at'])
            ->map(function (User $u) use ($from) {
                $dob = CarbonImmutable::parse($u->date_of_birth);
                $next = $this->nextOccurrence($dob, $from);
                return ['id' => $u->id, 'name' => $u->name, 'avatar_url' => $u->avatarUrl(), 'occupation' => $u->occupation,
                    'date' => $next->toDateString(), 'day' => $next->format('j M'), 'weekday' => $next->format('l'),
                    'days_away' => (int) $from->diffInDays($next), 'is_today' => $next->isSameDay($from)];
            })
            ->filter(fn ($b) => $b['days_away'] <= $days)
            ->sortBy('days_away')->values();
    }

    private function nextOccurrence(CarbonImmutable $dob, CarbonImmutable $from): CarbonImmutable
    {
        $year = $from->year;
        $make = fn ($y) => $dob->month === 2 && $dob->day === 29 && ! CarbonImmutable::create($y)->isLeapYear()
            ? CarbonImmutable::create($y, 2, 28) : CarbonImmutable::create($y, $dob->month, $dob->day);
        $d = $make($year);
        return $d->lt($from) ? $make($year + 1) : $d;
    }

    /** The week a Saturday celebrates: the Saturday itself and the six days after it, up to the next class. */
    public function celebrantsForSaturday(Community $c, CarbonImmutable $saturday): Collection
    {
        return $this->upcoming($this->communityPeople($c), 6, $saturday);
    }

    /** Who a community's birthdays cover: its intake, the Fellows (and ministers), or its members. */
    public function communityPeople(Community $c): Builder
    {
        if ($c->cohort_id) return User::where('cohort_id', $c->cohort_id)->whereIn('status', ['active', 'fellow']);
        if ($c->alumni_only) return User::where(fn ($q) => $q->where('status', 'fellow')->orWhereIn('id', $c->members()->pluck('users.id')));
        return User::whereIn('id', $c->members()->pluck('users.id'));
    }

    /** Post the week's celebrants in a community (skips if already posted for this Saturday). */
    public function postCelebration(Community $c, CarbonImmutable $saturday, ?User $author = null): ?CommunityPost
    {
        $people = $this->celebrantsForSaturday($c, $saturday);
        if ($people->isEmpty()) return null;
        $exists = CommunityPost::where('community_id', $c->id)->where('category', 'birthday')->whereDate('created_at', $saturday->toDateString())->exists();
        if ($exists) return null;
        $author ??= User::role('super_admin')->orderBy('id')->first();
        if (! $author) return null;
        $names = $people->pluck('name')->map(fn ($n) => '@'.$n)->join(', ', ' and ');
        return CommunityPost::create([
            'community_id' => $c->id, 'user_id' => $author->id, 'category' => 'birthday',
            'body' => "🎉 Happy birthday to $names! This Saturday we celebrate you. May this new year be full of the Spirit's power, fresh encounters and joy. Leave them a birthday blessing below. 🎂",
            'celebrants' => $people->map(fn ($p) => ['id' => $p['id'], 'name' => $p['name'], 'day' => $p['day']])->all(),
            'mentions' => $people->pluck('id')->all(),
        ]);
    }

    /** Saturday job: one celebration post in each community that has celebrants this week. */
    public function postAll(?CarbonImmutable $saturday = null): int
    {
        $saturday ??= CarbonImmutable::today();
        $n = 0;
        foreach (Community::all() as $c) if ($this->postCelebration($c, $saturday)) $n++;
        return $n;
    }
}
