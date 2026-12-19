<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DevotionalEntry extends Model
{
    public $timestamps = false;
    protected $guarded = ['id'];
    protected $casts = ['completed_at' => 'datetime'];

    public function devotional() { return $this->belongsTo(Devotional::class); }
}
