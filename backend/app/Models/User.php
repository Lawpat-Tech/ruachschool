<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
use Spatie\Permission\Traits\HasRoles;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, HasRoles, Notifiable;

    protected $fillable = [
        'name', 'email', 'password', 'phone', 'country', 'city', 'gender', 'date_of_birth', 'attendance_mode',
        'status', 'matric_no', 'level', 'pastor_id', 'cohort_id', 'camp_id', 'avatar_path', 'last_login_at',
        'group_id', 'is_returning', 'first_attended_year', 'graduated_year', 'bio', 'accountability_group_id', 'occupation', 'church', 'whatsapp',
        'managed_by_pastor', 'withdrawn_at', 'withdrawn_reason', 'withdrawn_from_group_id', 'absence_alerted_at',
    ];

    protected $hidden = ['password', 'remember_token'];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'last_login_at' => 'datetime',
            'date_of_birth' => 'date',
            'password' => 'hashed',
            'level' => 'integer',
            'is_returning' => 'boolean',
            'managed_by_pastor' => 'boolean',
            'withdrawn_at' => 'datetime',
            'absence_alerted_at' => 'datetime',
        ];
    }

    public function pastor() { return $this->belongsTo(User::class, 'pastor_id'); }
    public function students() { return $this->hasMany(User::class, 'pastor_id'); }
    public function cohort() { return $this->belongsTo(Cohort::class); }
    public function group() { return $this->belongsTo(StudentGroup::class, 'group_id'); }
    public function accountabilityGroup() { return $this->belongsTo(AccountabilityGroup::class); }
    public function pastoredGroups() { return $this->hasMany(StudentGroup::class, 'pastor_id'); }
    public function assistedGroups() { return $this->belongsToMany(StudentGroup::class, 'group_assistants'); }
    public function photos() { return $this->hasMany(UserPhoto::class)->oldest(); }
    public function juniorStudents() { return $this->hasMany(JuniorStudent::class, 'minister_id'); }
    public function involvements() { return $this->hasMany(InvolvementRequest::class); }
    public function teams() { return $this->hasMany(InvolvementRequest::class)->whereIn('type', ['seraph', 'volunteer'])->where('status', 'accepted'); }

    /** Ids of every group this minister oversees, as group pastor or assistant. */
    public function overseenGroupIds(): array
    {
        return $this->pastoredGroups()->pluck('id')->merge($this->assistedGroups()->pluck('student_groups.id'))->unique()->values()->all();
    }

    /** Stable signed link to the profile picture; changes when the picture changes. */
    public function avatarUrl(): ?string
    {
        return $this->avatar_path
            ? \Illuminate\Support\Facades\URL::signedRoute('users.avatar', ['user' => $this->id, 'v' => substr(md5($this->avatar_path), 0, 8)])
            : null;
    }

    public function isFellow(): bool { return $this->status === 'fellow'; }

    /** Ruach ministers: everyone with a role other than student. */
    public function isMinister(): bool { return $this->roles->pluck('name')->diff(['student'])->isNotEmpty(); }
    public function camp() { return $this->belongsTo(Camp::class); }
    public function attendances() { return $this->hasMany(Attendance::class); }
    public function devotionalEntries() { return $this->hasMany(DevotionalEntry::class); }
    public function insights() { return $this->hasMany(DailyInsight::class); }
    public function attendanceMarks() { return $this->hasMany(AttendanceMark::class); }
    public function testimonies() { return $this->hasMany(Testimony::class); }
    public function communities() { return $this->belongsToMany(Community::class, 'community_members')->withTimestamps(); }
}
