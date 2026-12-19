<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class QuizAttempt extends Model
{
    protected $fillable = ['quiz_id', 'user_id', 'accountability_group_id', 'answers', 'score', 'total', 'recorded_by'];
    protected function casts(): array { return ['answers' => 'array']; }
    public function user() { return $this->belongsTo(User::class); }
    public function quiz() { return $this->belongsTo(Quiz::class); }
    public function accountabilityGroup() { return $this->belongsTo(AccountabilityGroup::class); }
}
