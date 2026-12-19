<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** A numbered group (1–15 per intake) overseen by a group pastor and, usually, two assistants. */
class StudentGroup extends Model
{
    protected $guarded = ['id'];

    public function pastor() { return $this->belongsTo(User::class, 'pastor_id'); }
    public function assistants() { return $this->belongsToMany(User::class, 'group_assistants'); }
    public function cohort() { return $this->belongsTo(Cohort::class); }
    public function students() { return $this->hasMany(User::class, 'group_id'); }
}
