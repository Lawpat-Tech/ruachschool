<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AudioMessage;
use App\Models\Camp;
use App\Models\ClassSession;
use App\Models\Cohort;
use App\Models\Community;
use App\Models\Devotional;
use App\Models\Testimony;
use App\Services\MediaService;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class ContentController extends Controller
{
    // ---- Cohorts & camps -------------------------------------------------
    public function cohorts() { return Cohort::latest('starts_on')->get(); }

    public function saveCohort(Request $r, ?Cohort $cohort = null)
    {
        $data = $r->validate(['name' => 'required|string|max:120', 'starts_on' => 'required|date', 'ends_on' => 'required|date|after:starts_on',
            'is_active' => 'boolean', 'registration_open' => 'boolean']);
        $cohort = $cohort?->exists ? tap($cohort)->update($data) : Cohort::create($data);
        if ($cohort->wasRecentlyCreated) {
            Community::create(['name' => "{$cohort->name} Community", 'slug' => Str::slug($cohort->name).'-'.$cohort->id, 'cohort_id' => $cohort->id,
                'description' => "Fellowship for students of {$cohort->name}."]);
        }
        return $cohort;
    }

    public function camps() { return Camp::orderBy('position')->get(); }

    public function updateCamp(Request $r, Camp $camp)
    {
        $camp->update($r->validate(['name' => 'required|string|max:80', 'description' => 'nullable|string', 'level' => 'integer|min:0|max:20', 'month' => 'nullable|integer|min:1|max:6',
            'days' => 'integer|min:1|max:7', 'first_day' => 'in:'.implode(',', Camp::WEEKDAYS)]));
        return $camp;
    }

    // ---- Class sessions ----------------------------------------------------
    public function sessions() { return ClassSession::with('camp:id,name', 'cohort:id,name', 'recording:id,status,disk')->latest('held_on')->paginate(30); }

    public function saveSession(Request $r, ?ClassSession $session = null)
    {
        $data = $r->validate([
            'title' => 'required|string|max:160', 'minister' => 'nullable|string|max:120', 'held_on' => 'required|date',
            'starts_at' => 'nullable|date_format:H:i', 'ends_at' => 'nullable|date_format:H:i',
            'live_url' => 'nullable|url', 'description' => 'nullable|string', 'camp_id' => 'nullable|exists:camps,id',
            'cohort_id' => 'nullable|exists:cohorts,id', 'is_published' => 'boolean',
        ]);
        $data = array_filter($data, fn ($v) => $v !== null) + ['live_url' => $data['live_url'] ?? null];
        return $session?->exists ? tap($session)->update($data) : ClassSession::create($data);
    }

    public function uploadRecording(Request $r, ClassSession $session, MediaService $media)
    {
        $max = config('ruach.uploads.max_video_mb') * 1024;
        $r->validate(['file' => "required|file|mimetypes:video/mp4,video/quicktime,video/webm,audio/mpeg|max:$max"]);
        $type = str_starts_with($r->file('file')->getMimeType(), 'audio') ? 'audio' : 'video';
        $m = $media->store($r->file('file'), $type, $r->user()->id, 'recordings');
        $session->update(['recording_media_id' => $m->id]);
        return $session->load('recording');
    }

    public function deleteSession(ClassSession $session) { $session->delete(); return response()->noContent(); }

    // ---- Audio messages ----------------------------------------------------
    public function audio() { return AudioMessage::with('camp:id,name', 'media:id,size,status', 'group:id,name', 'uploader:id,name')->latest()->paginate(30); }

    public function storeAudio(Request $r, MediaService $media)
    {
        $max = config('ruach.uploads.max_audio_mb') * 1024;
        $data = $r->validate([
            'title' => 'required|string|max:160', 'speaker' => 'nullable|string|max:120', 'description' => 'nullable|string',
            'camp_id' => 'nullable|exists:camps,id', 'required_level' => 'required|integer|min:0|max:20', 'publish' => 'boolean',
            'student_group_id' => 'nullable|exists:student_groups,id', // empty = every group
            'file' => "required|file|mimes:mp3,m4a|max:$max",
        ]);
        $m = $media->store($r->file('file'), 'audio', $r->user()->id, 'audio');
        return response()->json(AudioMessage::create([
            'title' => $data['title'], 'speaker' => $data['speaker'] ?? 'Fr. Patrick-Grace Henry',
            'description' => $data['description'] ?? null, 'camp_id' => $data['camp_id'] ?? null,
            'student_group_id' => $data['student_group_id'] ?? null, 'uploaded_by' => $r->user()->id,
            'required_level' => $data['required_level'], 'media_id' => $m->id,
            'published_at' => ($data['publish'] ?? true) ? now() : null,
        ]), 201);
    }

    public function updateAudio(Request $r, AudioMessage $audio)
    {
        $data = $r->validate(['title' => 'sometimes|string|max:160', 'description' => 'nullable|string',
            'required_level' => 'sometimes|integer|min:0|max:20', 'camp_id' => 'nullable|exists:camps,id', 'publish' => 'boolean']);
        if (array_key_exists('publish', $data)) { $data['published_at'] = $data['publish'] ? ($audio->published_at ?? now()) : null; unset($data['publish']); }
        $audio->update($data);
        return $audio;
    }

    public function deleteAudio(AudioMessage $audio, MediaService $media) { $media->delete($audio->media); return response()->noContent(); }

    // ---- Devotionals ---------------------------------------------------------
    public function devotionals() { return Devotional::latest('date')->paginate(60); }

    public function saveDevotional(Request $r, ?Devotional $devotional = null)
    {
        $data = $r->validate([
            'date' => 'required|date|unique:devotionals,date'.($devotional?->exists ? ",{$devotional->id}" : ''),
            'title' => 'required|string|max:160', 'scripture' => 'required|string|max:255', 'body' => 'required|string',
            'prayer' => 'nullable|string', 'confession' => 'nullable|string', 'camp_id' => 'nullable|exists:camps,id',
        ]);
        return $devotional?->exists ? tap($devotional)->update($data) : Devotional::create($data);
    }

    public function deleteDevotional(Devotional $devotional) { $devotional->delete(); return response()->noContent(); }

    // ---- Testimonies ---------------------------------------------------------
    public function testimonies(Request $r)
    {
        return Testimony::with('user:id,name,matric_no', 'media:id,status')
            ->when($r->input('status'), fn ($q, $s) => $q->where('status', $s))->latest()->paginate(30);
    }

    public function showTestimony(Testimony $testimony)
    {
        return $testimony->toArray() + ['video' => $testimony->media?->playback()];
    }

    /** Admins can also post testimonies directly (article or video). */
    public function storeTestimony(Request $r, MediaService $media)
    {
        $max = config('ruach.uploads.max_video_mb') * 1024;
        $data = $r->validate(['name' => 'required|string|max:120', 'location' => 'nullable|string|max:120',
            'type' => 'required|in:article,video', 'title' => 'required|string|max:160', 'body' => 'nullable|string',
            'video' => "required_if:type,video|nullable|file|mimetypes:video/mp4,video/quicktime,video/webm|max:$max", 'is_featured' => 'boolean']);
        $mediaId = $r->hasFile('video') ? $media->store($r->file('video'), 'video', $r->user()->id, 'testimonies')->id : null;
        unset($data['video']);
        return response()->json(Testimony::create($data + ['media_id' => $mediaId, 'status' => 'approved', 'reviewed_by' => $r->user()->id]), 201);
    }

    public function reviewTestimony(Request $r, Testimony $testimony)
    {
        $data = $r->validate(['status' => 'required|in:approved,rejected,pending', 'is_featured' => 'boolean']);
        $testimony->update($data + ['reviewed_by' => $r->user()->id]);
        return $testimony;
    }

    public function deleteTestimony(Testimony $testimony, MediaService $media)
    {
        if ($testimony->media) $media->delete($testimony->media);
        $testimony->delete();
        return response()->noContent();
    }

    // ---- Communities ---------------------------------------------------------
    public function saveCommunity(Request $r, ?Community $community = null)
    {
        $data = $r->validate(['name' => 'required|string|max:120', 'description' => 'nullable|string',
            'alumni_only' => 'boolean', 'cohort_id' => 'nullable|exists:cohorts,id']);
        if (! $community?->exists) $data['slug'] = Str::slug($data['name']).'-'.Str::lower(Str::random(4));
        return $community?->exists ? tap($community)->update($data) : Community::create($data);
    }
}
