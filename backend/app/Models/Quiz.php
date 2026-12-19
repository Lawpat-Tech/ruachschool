<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** audience "students": every student answers. audience "accountability": one answer per accountability group. */
class Quiz extends Model
{
    protected $fillable = ['title', 'description', 'audience', 'student_group_id', 'created_by', 'opens_at', 'closes_at', 'is_published', 'show_answers'];
    protected function casts(): array
    {
        return ['opens_at' => 'datetime', 'closes_at' => 'datetime', 'is_published' => 'boolean', 'show_answers' => 'boolean'];
    }

    public function questions() { return $this->hasMany(QuizQuestion::class)->orderBy('position'); }
    public function attempts() { return $this->hasMany(QuizAttempt::class); }
    public function group() { return $this->belongsTo(StudentGroup::class, 'student_group_id'); }
    public function creator() { return $this->belongsTo(User::class, 'created_by'); }

    public function isOpen(): bool
    {
        return $this->is_published && (! $this->opens_at || $this->opens_at->isPast()) && (! $this->closes_at || $this->closes_at->isFuture());
    }

    /** Quizzes a student can see. */
    public function scopeFor($q, User $u)
    {
        return $q->where('is_published', true)
            ->where(fn ($w) => $w->whereNull('student_group_id')->orWhere('student_group_id', $u->group_id))
            ->where(fn ($w) => $w->whereNull('opens_at')->orWhere('opens_at', '<=', now()));
    }

    /** The attempt that counts for this student (their own, or their accountability group's). */
    public function attemptFor(User $u): ?QuizAttempt
    {
        return $this->audience === 'accountability'
            ? ($u->accountability_group_id ? $this->attempts()->where('accountability_group_id', $u->accountability_group_id)->with('user:id,name')->first() : null)
            : $this->attempts()->where('user_id', $u->id)->first();
    }
}
