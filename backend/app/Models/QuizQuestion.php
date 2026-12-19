<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class QuizQuestion extends Model
{
    public $timestamps = false;
    protected $fillable = ['quiz_id', 'question', 'options', 'answer', 'position'];
    protected $hidden = ['answer'];
    protected function casts(): array { return ['options' => 'array']; }
}
