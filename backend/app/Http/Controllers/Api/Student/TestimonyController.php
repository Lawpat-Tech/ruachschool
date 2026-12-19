<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Controller;
use App\Models\StudentUpload;
use App\Models\Testimony;
use App\Services\MediaService;
use Illuminate\Http\Request;

class TestimonyController extends Controller
{
    public function index(Request $r)
    {
        return Testimony::where('user_id', $r->user()->id)->latest()->get(['id', 'type', 'title', 'status', 'created_at']);
    }

    public function store(Request $r, MediaService $media)
    {
        $max = config('ruach.uploads.max_video_mb') * 1024;
        $data = $r->validate([
            'type' => 'required|in:article,video',
            'title' => 'required|string|max:160',
            'body' => 'required_if:type,article|nullable|string|max:20000',
            'video' => "required_if:type,video|nullable|file|mimetypes:video/mp4,video/quicktime,video/webm|max:$max",
        ]);
        $u = $r->user();
        $mediaId = isset($data['video']) ? $media->store($r->file('video'), 'video', $u->id, 'testimonies')->id : null;

        return response()->json(Testimony::create([
            'user_id' => $u->id, 'name' => $u->name, 'location' => $u->country,
            'type' => $data['type'], 'title' => $data['title'], 'body' => $data['body'] ?? null,
            'media_id' => $mediaId, 'status' => 'pending',
        ]), 201);
    }

    public function uploads(Request $r)
    {
        return StudentUpload::with('media:id,status,type')->where('user_id', $r->user()->id)->latest()->get();
    }

    public function storeUpload(Request $r, MediaService $media)
    {
        $max = config('ruach.uploads.max_video_mb') * 1024;
        $data = $r->validate([
            'title' => 'required|string|max:160',
            'description' => 'nullable|string|max:2000',
            'video' => "required|file|mimetypes:video/mp4,video/quicktime,video/webm|max:$max",
        ]);
        $m = $media->store($r->file('video'), 'video', $r->user()->id, 'student-uploads');
        return response()->json(StudentUpload::create([
            'user_id' => $r->user()->id, 'media_id' => $m->id,
            'title' => $data['title'], 'description' => $data['description'] ?? null,
        ]), 201);
    }
}
