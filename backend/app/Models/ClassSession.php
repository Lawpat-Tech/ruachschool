<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ClassSession extends Model
{
    protected $guarded = ['id'];
    protected $casts = ['held_on' => 'date:Y-m-d', 'is_published' => 'bool'];
    protected $hidden = ['live_url'];

    public function camp() { return $this->belongsTo(Camp::class); }
    public function cohort() { return $this->belongsTo(Cohort::class); }
    public function recording() { return $this->belongsTo(Media::class, 'recording_media_id'); }
    public function attendances() { return $this->hasMany(Attendance::class); }
}
