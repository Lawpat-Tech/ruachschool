<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Cohort extends Model
{
    protected $guarded = ['id'];

    protected $casts = ['starts_on' => 'date:Y-m-d', 'ends_on' => 'date:Y-m-d', 'is_active' => 'bool', 'registration_open' => 'bool'];

    public static function current(): ?self
    {
        return static::where('is_active', true)->latest('starts_on')->first();
    }

    public function students() { return $this->hasMany(User::class); }
    public function classSessions() { return $this->hasMany(ClassSession::class); }
}
