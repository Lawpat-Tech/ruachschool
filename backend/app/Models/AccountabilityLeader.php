<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AccountabilityLeader extends Model
{
    public $timestamps = false;
    protected $guarded = ['id'];
    protected $casts = ['started_on' => 'date:Y-m-d', 'ended_on' => 'date:Y-m-d'];

    public function user() { return $this->belongsTo(User::class); }
}
