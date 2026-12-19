<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CovenantPoll extends Model
{
    protected $fillable = ['date', 'about_date', 'question'];
    public function responses() { return $this->hasMany(CovenantPollResponse::class); }
}
