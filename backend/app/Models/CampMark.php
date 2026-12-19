<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** One camp session (day 1–3, morning or evening) for one student. */
class CampMark extends Model
{
    public const STATUSES = ['present', 'late', 'absent'];
    public const SESSIONS = ['morning', 'evening'];
    protected $guarded = ['id'];
    protected $casts = ['reason_at' => 'datetime', 'reminded_at' => 'datetime'];
    public function camp() { return $this->belongsTo(Camp::class); }
    public function user() { return $this->belongsTo(User::class); }

    /** Lateness and absence need the student's reason. */
    public function needsReason(): bool { return in_array($this->status, ['late', 'absent']) && blank($this->reason); }
}
