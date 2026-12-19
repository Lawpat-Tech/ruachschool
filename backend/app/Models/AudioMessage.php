<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AudioMessage extends Model
{
    protected $guarded = ['id'];
    protected $casts = ['published_at' => 'datetime'];

    public function media() { return $this->belongsTo(Media::class); }
    public function camp() { return $this->belongsTo(Camp::class); }
    public function group() { return $this->belongsTo(StudentGroup::class, 'student_group_id'); }
    public function uploader() { return $this->belongsTo(User::class, 'uploaded_by'); }

    public function isUnlockedFor(User $user): bool
    {
        return $user->can('content.manage') || $user->level >= $this->required_level;
    }
}
