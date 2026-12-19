<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CommunityPost extends Model
{
    protected $guarded = ['id'];
    protected $casts = ['is_pinned' => 'bool', 'mentions' => 'array', 'celebrants' => 'array'];
    protected $hidden = ['image_path'];

    public const CATEGORIES = ['general', 'testimony', 'walk', 'encouragement', 'meet'];

    public function community() { return $this->belongsTo(Community::class); }
    public function user() { return $this->belongsTo(User::class); }
    public function comments() { return $this->hasMany(CommunityComment::class); }
    public function likes() { return $this->hasMany(PostLike::class); }
}
