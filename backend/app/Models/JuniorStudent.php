<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/** A child (9–20) in Ruach Junior, which runs at the same time as the adult classes. */
class JuniorStudent extends Model
{
    public const MIN_AGE = 9;
    public const MAX_AGE = 20;
    public const AGE_GROUPS = ['9-12', '13-16', '17-20'];

    protected $guarded = ['id'];
    protected $casts = ['date_of_birth' => 'date:Y-m-d'];
    protected $appends = ['name', 'age'];

    public function minister() { return $this->belongsTo(User::class, 'minister_id'); }
    public function guardian() { return $this->belongsTo(User::class, 'guardian_user_id'); }
    public function cohort() { return $this->belongsTo(Cohort::class); }

    public function getNameAttribute(): string { return trim("{$this->first_name} {$this->last_name}"); }
    public function getAgeAttribute(): ?int { return $this->date_of_birth?->age; }

    public static function ageGroupFor(Carbon|string $dob): string
    {
        $age = Carbon::parse($dob)->age;
        return $age <= 12 ? '9-12' : ($age <= 16 ? '13-16' : '17-20');
    }
}
