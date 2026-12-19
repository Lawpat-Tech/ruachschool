<?php

namespace App\Services;

use App\Jobs\PushVideoToYouTube;
use App\Models\Media;
use App\Models\Setting;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Stores audio/video on Cloudflare R2 (S3-compatible). Falls back to the private
 * local disk when R2 credentials are not set, so development works offline.
 * When YouTube storage is enabled, videos are pushed to YouTube as *unlisted*.
 */
class MediaService
{
    public function disk(): string
    {
        return config('filesystems.disks.r2.key') ? 'r2' : 'local';
    }

    public function store(UploadedFile $file, string $type, ?int $userId, string $folder): Media
    {
        $disk = $this->disk();
        $name = Str::uuid().'.'.strtolower($file->getClientOriginalExtension() ?: $file->extension());
        $path = Storage::disk($disk)->putFileAs("$folder/".now()->format('Y/m'), $file, $name);

        $media = Media::create([
            'type' => $type,
            'disk' => $disk,
            'path' => $path,
            'original_name' => $file->getClientOriginalName(),
            'mime' => $file->getMimeType(),
            'size' => $file->getSize(),
            'uploaded_by' => $userId,
            'status' => 'ready',
        ]);

        if ($type === 'video' && Setting::get('youtube_enabled')) {
            $media->update(['status' => 'processing']);
            PushVideoToYouTube::dispatch($media->id);
        }

        return $media;
    }

    /** Signed, short-lived playback info. Never returns a permanent public link. */
    public function playback(Media $media): array
    {
        if ($media->disk === 'youtube' && $media->youtube_id) {
            return [
                'kind' => 'youtube',
                'embed_url' => 'https://www.youtube-nocookie.com/embed/'.$media->youtube_id.'?rel=0&modestbranding=1',
            ];
        }

        if ($media->status !== 'ready' || ! $media->path) {
            return ['kind' => 'pending'];
        }

        $url = $media->disk === 'r2'
            ? Storage::disk('r2')->temporaryUrl($media->path, now()->addMinutes(60))
            : \Illuminate\Support\Facades\URL::temporarySignedRoute('media.stream', now()->addMinutes(60), ['media' => $media->id]);

        return ['kind' => 'file', 'url' => $url, 'mime' => $media->mime];
    }

    public function delete(Media $media): void
    {
        if ($media->path && $media->disk !== 'youtube') {
            Storage::disk($media->disk)->delete($media->path);
        }
        $media->delete();
    }
}
