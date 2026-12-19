<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Devotional extends Model
{
    protected $guarded = ['id'];
    protected $casts = ['date' => 'date:Y-m-d'];

    public function entries() { return $this->hasMany(DevotionalEntry::class); }
}
