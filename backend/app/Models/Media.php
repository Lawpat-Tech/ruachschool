<?php

namespace App\Models;

use App\Services\MediaService;
use Illuminate\Database\Eloquent\Model;

class Media extends Model
{
    protected $table = 'media';
    protected $guarded = ['id'];
    protected $hidden = ['path'];

    /** Short-lived playback info; only call after authorising the viewer. */
    public function playback(): array
    {
        return app(MediaService::class)->playback($this);
    }
}
