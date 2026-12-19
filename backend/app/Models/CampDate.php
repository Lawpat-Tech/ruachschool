<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CampDate extends Model
{
    protected $guarded = ['id'];
    protected $casts = ['starts_on' => 'date:Y-m-d'];
}
