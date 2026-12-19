<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AccountabilityLeader extends Model
{
    public $timestamps = false;
    protected $guarded = ['id'];
    protected $casts = ['started_on' => 'date', 'ended_on' => 'date'];

    public function user() { return $this->belongsTo(User::class); }
}
