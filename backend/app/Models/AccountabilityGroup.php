<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** About 5 students within a group; the accountability leader changes every 4 weeks. */
class AccountabilityGroup extends Model
{
    public const ROTATION_DAYS = 28;

    protected $guarded = ['id'];
    protected $casts = ['leader_since' => 'date:Y-m-d'];
    protected $appends = ['name', 'next_rotation'];

    public function group() { return $this->belongsTo(StudentGroup::class, 'student_group_id'); }
    public function leader() { return $this->belongsTo(User::class, 'leader_id'); }
    public function members() { return $this->hasMany(User::class, 'accountability_group_id'); }
    public function history() { return $this->hasMany(AccountabilityLeader::class)->latest('started_on'); }

    public function getNameAttribute(): string { return "Accountability group {$this->number}"; }
    public function getNextRotationAttribute(): ?string { return $this->leader_since?->copy()->addDays(self::ROTATION_DAYS)->toDateString(); }
}
