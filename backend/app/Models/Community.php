<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Community extends Model
{
    protected $guarded = ['id'];
    protected $casts = ['alumni_only' => 'bool'];

    public function members() { return $this->belongsToMany(User::class, 'community_members')->withPivot('role')->withTimestamps(); }
    public function posts() { return $this->hasMany(CommunityPost::class); }

    public function canJoin(User $user): bool
    {
        if ($user->can('community.moderate')) return true;
        // The Fellows community is for graduates (Fellows) and Ruach ministers.
        if ($this->alumni_only) return $user->isFellow() || $user->isMinister();
        if ($this->cohort_id) return $user->cohort_id === $this->cohort_id;
        return true;
    }
}
