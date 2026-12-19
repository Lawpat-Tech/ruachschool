<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CommunityComment extends Model
{
    protected $guarded = ['id'];
    protected $casts = ['mentions' => 'array'];

    public function user() { return $this->belongsTo(User::class); }
    public function post() { return $this->belongsTo(CommunityPost::class, 'community_post_id'); }
}
