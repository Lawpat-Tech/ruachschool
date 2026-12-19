<?php

namespace App\Jobs;

use App\Models\Media;
use App\Services\YouTubeService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Storage;

class PushVideoToYouTube implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;
    public int $timeout = 3600;

    public function __construct(public int $mediaId) {}

    public function handle(YouTubeService $youtube): void
    {
        $media = Media::findOrFail($this->mediaId);
        if ($media->disk === 'youtube') return;

        $disk = Storage::disk($media->disk);
        $stream = $disk->readStream($media->path);
        try {
            $id = $youtube->upload($stream, $media->size, $media->mime ?: 'video/mp4', $media->original_name ?: 'Ruach School video');
        } finally {
            if (is_resource($stream)) fclose($stream);
        }

        // Keep the R2 copy as an archive unless configured otherwise.
        if (! config('ruach.youtube.keep_source')) $disk->delete($media->path);

        $media->update([
            'disk' => 'youtube',
            'youtube_id' => $id,
            'path' => config('ruach.youtube.keep_source') ? $media->path : null,
            'status' => 'ready',
            'error' => null,
        ]);
    }

    public function failed(\Throwable $e): void
    {
        // The file is still on R2, so students can keep watching from there.
        Media::whereKey($this->mediaId)->update(['status' => 'ready', 'error' => 'YouTube: '.$e->getMessage()]);
    }
}
