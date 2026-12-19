<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Media;
use Illuminate\Support\Facades\Storage;

/** Streams a file from the private local disk. Only reachable through a signed, expiring URL. */
class MediaStreamController extends Controller
{
    public function __invoke(Media $media)
    {
        abort_unless($media->disk === 'local' && $media->path, 404);
        return Storage::disk('local')->response($media->path, null, ['Cache-Control' => 'private, max-age=600']);
    }
}
