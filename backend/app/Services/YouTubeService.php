<?php

namespace App\Services;

use App\Models\Setting;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Minimal YouTube Data API v3 client: refresh-token auth + resumable upload.
 * Videos are uploaded as UNLISTED and embedded only for logged-in students.
 */
class YouTubeService
{
    public function accessToken(): string
    {
        $res = Http::asForm()->post('https://oauth2.googleapis.com/token', [
            'client_id' => Setting::get('youtube_client_id'),
            'client_secret' => Setting::get('youtube_client_secret'),
            'refresh_token' => Setting::get('youtube_refresh_token'),
            'grant_type' => 'refresh_token',
        ]);
        if (! $res->ok()) throw new RuntimeException('YouTube auth failed: '.$res->body());
        return $res->json('access_token');
    }

    /** @param resource $stream */
    public function upload($stream, int $size, string $mime, string $title, string $description = ''): string
    {
        $token = $this->accessToken();

        $init = Http::withToken($token)
            ->withHeaders(['X-Upload-Content-Length' => $size, 'X-Upload-Content-Type' => $mime])
            ->post('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', [
                'snippet' => ['title' => mb_substr($title, 0, 100), 'description' => $description, 'categoryId' => '29'],
                'status' => ['privacyStatus' => 'unlisted', 'embeddable' => true, 'selfDeclaredMadeForKids' => false],
            ]);
        if (! $init->successful()) throw new RuntimeException('YouTube upload init failed: '.$init->body());

        $res = Http::withToken($token)->timeout(0)
            ->withHeaders(['Content-Type' => $mime, 'Content-Length' => $size])
            ->withBody($stream, $mime)
            ->put($init->header('Location'));
        if (! $res->successful()) throw new RuntimeException('YouTube upload failed: '.$res->body());

        return $res->json('id');
    }
}
