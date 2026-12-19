<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** A student's answer to "Are you coming to this camp?" — a reason is required when not. */
class CampResponse extends Model
{
    protected $guarded = ['id'];
    protected $casts = ['coming' => 'boolean'];
    public function camp() { return $this->belongsTo(Camp::class); }
    public function user() { return $this->belongsTo(User::class); }
}
