<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Camp extends Model
{
    protected $guarded = ['id'];

    public const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

    public function classSessions() { return $this->hasMany(ClassSession::class); }
    public function dates() { return $this->hasMany(CampDate::class); }

    /** First day of this camp for an intake, if the office has set it. */
    public function startsOn(?int $cohortId): ?\Carbon\CarbonImmutable
    {
        if (! $cohortId) return null;
        $d = CampDate::where('camp_id', $this->id)->where('cohort_id', $cohortId)->value('starts_on');
        return $d ? \Carbon\CarbonImmutable::parse($d) : null;
    }

    /**
     * The camp's days, each with a weekday name and (when the date is set) its date:
     * [['day' => 1, 'name' => 'Thursday', 'date' => '2027-03-11'], ...]
     */
    public function schedule(?int $cohortId = null): array
    {
        $start = $this->startsOn($cohortId);
        $first = array_search($this->first_day, self::WEEKDAYS);
        $first = $first === false ? 4 : $first;
        $out = [];
        for ($i = 0; $i < max(1, (int) $this->days); $i++) {
            $date = $start?->addDays($i);
            $out[] = ['day' => $i + 1, 'name' => $date ? $date->format('l') : ucfirst(self::WEEKDAYS[($first + $i) % 7]), 'date' => $date?->toDateString()];
        }
        return $out;
    }

    /** "Day 2 (Friday) evening" */
    public function sessionLabel(int $day, string $session, ?int $cohortId = null): string
    {
        $d = $this->schedule($cohortId)[$day - 1] ?? ['name' => "Day $day", 'date' => null];
        return $d['name'].($d['date'] ? ' '.\Carbon\Carbon::parse($d['date'])->format('j M') : '')." $session";
    }
}
