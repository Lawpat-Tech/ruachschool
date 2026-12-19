<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\URL;

class UserPhoto extends Model
{
    public const MAX = 4;
    protected $guarded = ['id'];
    protected $hidden = ['path'];
    protected $appends = ['url'];

    public function user() { return $this->belongsTo(User::class); }

    public function getUrlAttribute(): string
    {
        return URL::signedRoute('photos.show', ['photo' => $this->id]);
    }
}
