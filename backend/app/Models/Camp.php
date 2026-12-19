<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Camp extends Model
{
    protected $guarded = ['id'];

    public function classSessions() { return $this->hasMany(ClassSession::class); }
}
