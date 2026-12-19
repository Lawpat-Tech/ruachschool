<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Attendance extends Model
{
    public $timestamps = false;
    protected $guarded = ['id'];
    protected $casts = ['joined_at' => 'datetime'];

    public function user() { return $this->belongsTo(User::class); }
    public function classSession() { return $this->belongsTo(ClassSession::class); }
}
