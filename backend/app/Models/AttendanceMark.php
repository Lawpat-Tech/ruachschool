<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AttendanceMark extends Model
{
    public const STATUSES = ['present', 'late', 'absent', 'excused'];
    protected $fillable = ['user_id', 'student_group_id', 'date', 'status', 'arrived_at', 'source', 'note', 'marked_by', 'reason', 'reason_at', 'reason_requested_at'];
    // 'date' is kept as a plain Y-m-d string so the unique (user, date) key always matches.
    public function user() { return $this->belongsTo(User::class); }
    public function marker() { return $this->belongsTo(User::class, 'marked_by'); }

    /** Present or late both count as attended. */
    public static function attended(string $status): bool { return in_array($status, ['present', 'late']); }
}
