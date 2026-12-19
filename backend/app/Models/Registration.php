<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Registration extends Model
{
    protected $guarded = ['id'];
    protected $casts = ['date_of_birth' => 'date', 'paid_at' => 'datetime', 'junior' => 'array', 'is_returning' => 'bool'];
    protected $hidden = ['proof_path'];

    public function user() { return $this->belongsTo(User::class); }
    public function cohort() { return $this->belongsTo(Cohort::class); }

    public function getFullNameAttribute(): string
    {
        return trim("{$this->first_name} {$this->last_name}");
    }
}
