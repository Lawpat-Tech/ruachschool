<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DailyInsight extends Model
{
    protected $guarded = ['id'];
    protected $casts = ['date' => 'date:Y-m-d'];
    protected $appends = ['has_photo'];
    protected $hidden = ['photo_path'];

    public function user() { return $this->belongsTo(User::class); }
    public function devotional() { return $this->belongsTo(Devotional::class); }
    public function recorder() { return $this->belongsTo(User::class, 'recorded_by'); }
    public function getHasPhotoAttribute(): bool { return (bool) $this->photo_path; }
}
