<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\AudioMessage;
use App\Models\ClassSession;
use App\Models\Devotional;
use App\Models\DevotionalEntry;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function overview(Request $r)
    {
        $u = $r->user();
        $today = Devotional::whereDate('date', today())->first();
        return [
            'next_class' => $this->sessions($u)->whereDate('held_on', '>=', today())->orderBy('held_on')->first(),
            'today_devotional' => $today?->only(['id', 'title', 'scripture', 'date']),
            'devotional_done_today' => $today ? DevotionalEntry::where('devotional_id', $today->id)->where('user_id', $u->id)->exists() : false,
            // Saturdays marked present or late on the register, plus online classes joined on other days
            'classes_attended' => (function () use ($u) {
                $days = \App\Models\AttendanceMark::where('user_id', $u->id)->whereIn('status', ['present', 'late'])
                    ->pluck('date')->map(fn ($d) => substr((string) $d, 0, 10));
                $online = Attendance::where('user_id', $u->id)->with('classSession:id,held_on')->get()
                    ->map(fn ($a) => $a->classSession ? substr((string) $a->classSession->held_on, 0, 10) : null)->filter();
                return $days->merge($online)->unique()->count();
            })(),
            'devotionals_completed' => DevotionalEntry::where('user_id', $u->id)->count(),
            'insights_submitted' => \App\Models\DailyInsight::where('user_id', $u->id)->count(),
            'insight_done_today' => \App\Models\DailyInsight::where('user_id', $u->id)->whereDate('date', today())->exists(),
            'audio_unlocked' => AudioMessage::whereNotNull('published_at')->where('required_level', '<=', $u->level)->count(),
            'audio_total' => AudioMessage::whereNotNull('published_at')->count(),
        ];
    }

    private function sessions($u)
    {
        return ClassSession::with('camp:id,name')->where('is_published', true)
            ->where(fn ($q) => $q->whereNull('cohort_id')->orWhere('cohort_id', $u->cohort_id));
    }

    public function classes(Request $r)
    {
        $u = $r->user();
        $attended = Attendance::where('user_id', $u->id)->pluck('class_session_id')->all();
        return $this->sessions($u)->orderByDesc('held_on')->get()->map(fn ($s) => [
            'id' => $s->id, 'title' => $s->title, 'minister' => $s->minister, 'held_on' => $s->held_on->toDateString(),
            'starts_at' => $s->starts_at, 'ends_at' => $s->ends_at, 'camp' => $s->camp?->name, 'description' => $s->description,
            'is_live_today' => $s->held_on->isToday() && (bool) $s->live_url,
            'has_recording' => (bool) $s->recording_media_id, 'attended' => in_array($s->id, $attended),
        ]);
    }

    /** Online students join the live class here (they are already OTP-verified). */
    public function joinLive(Request $r, ClassSession $session)
    {
        $u = $r->user();
        abort_unless($session->is_published && $session->held_on->isToday() && $session->live_url, 403, 'This class is not live today.');
        abort_if($session->cohort_id && $session->cohort_id !== $u->cohort_id, 403);

        Attendance::firstOrCreate(
            ['class_session_id' => $session->id, 'user_id' => $u->id],
            ['mode' => $u->attendance_mode ?? 'online', 'joined_at' => now()]
        );
        return ['live_url' => $session->live_url];
    }

    public function recording(Request $r, ClassSession $session)
    {
        abort_if($session->cohort_id && $session->cohort_id !== $r->user()->cohort_id && ! $r->user()->can('content.manage'), 403);
        abort_unless($session->recording, 404, 'No recording yet.');
        return ['title' => $session->title, 'held_on' => $session->held_on->toDateString(), 'playback' => $session->recording->playback()];
    }

    public function audio(Request $r)
    {
        $u = $r->user();
        return AudioMessage::with('camp:id,name', 'group:id,name')->whereNotNull('published_at')
            ->where(fn ($q) => $q->whereNull('student_group_id')->orWhere('student_group_id', $u->group_id))
            ->orderBy('required_level')->latest('published_at')->get()
            ->map(fn ($a) => [
                'id' => $a->id, 'title' => $a->title, 'speaker' => $a->speaker, 'description' => $a->description,
                'camp' => $a->camp?->name, 'required_level' => $a->required_level, 'group' => $a->group?->name, 'published_at' => $a->published_at,
                'locked' => ! $a->isUnlockedFor($u),
            ]);
    }

    public function playAudio(Request $r, AudioMessage $audio)
    {
        abort_unless(! $audio->student_group_id || $audio->student_group_id === $r->user()->group_id || $r->user()->isMinister(), 403, 'This audio is for another group.');
        abort_unless($audio->published_at && $audio->isUnlockedFor($r->user()), 403,
            "This message unlocks at level {$audio->required_level}. Keep growing!");
        return ['title' => $audio->title, 'playback' => $audio->media->playback()];
    }

    public function devotionals(Request $r)
    {
        $done = DevotionalEntry::where('user_id', $r->user()->id)->pluck('devotional_id')->all();
        return Devotional::whereDate('date', '<=', today())->latest('date')->limit(60)->get(['id', 'date', 'title', 'scripture'])
            ->map(fn ($d) => $d->toArray() + ['completed' => in_array($d->id, $done)]);
    }

    public function devotional(Request $r, Devotional $devotional)
    {
        abort_if($devotional->date->isFuture(), 404);
        $entry = DevotionalEntry::where('devotional_id', $devotional->id)->where('user_id', $r->user()->id)->first();
        return $devotional->toArray() + ['entry' => $entry];
    }

    public function completeDevotional(Request $r, Devotional $devotional)
    {
        abort_if($devotional->date->isFuture(), 404);
        $data = $r->validate(['journal' => 'nullable|string|max:5000']);
        $entry = DevotionalEntry::updateOrCreate(
            ['devotional_id' => $devotional->id, 'user_id' => $r->user()->id],
            ['journal' => $data['journal'] ?? null, 'completed_at' => now()]
        );
        // A journal written on the day (or yesterday's before noon) is that day's daily insight.
        $date = $devotional->date->toDateString();
        $inWindow = $date === today()->toDateString() || ($date === today()->subDay()->toDateString() && now()->hour < 12);
        $min = (int) \App\Models\Setting::get('insight_min_words');
        if ($inWindow && \App\Http\Controllers\Api\InsightController::words($data['journal'] ?? '') >= max(1, $min)) {
            app(\App\Http\Controllers\Api\InsightController::class)->save($r->user(), $date, $data['journal'], null, $devotional->id, 'online', null);
            $entry->setAttribute('insight_recorded', true);
        }
        return $entry;
    }
}
