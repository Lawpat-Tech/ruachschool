<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CampAttendance extends Model
{
    protected $guarded = ['id'];
    protected $casts = ['attended' => 'boolean'];
    public function camp() { return $this->belongsTo(Camp::class); }
    public function user() { return $this->belongsTo(User::class); }
}
