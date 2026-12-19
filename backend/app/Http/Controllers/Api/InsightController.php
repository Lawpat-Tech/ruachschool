<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\DailyInsight;
use App\Models\Devotional;
use App\Models\Setting;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

/**
 * Daily insight: after reading the day's devotional, each student writes what they understood, in their own words.
 * Students submit for today (or yesterday, until midday). Pastors record paper insights for any past day.
 */
class InsightController extends Controller
{
    public static function words(?string $text): int
    {
        return count(preg_split('/\s+/u', trim((string) $text), -1, PREG_SPLIT_NO_EMPTY));
    }

    private function present(DailyInsight $i): array
    {
        return $i->only(['id', 'date', 'body', 'source', 'has_photo', 'created_at', 'updated_at']) + [
            'date' => $i->date->toDateString(),
            'words' => self::words($i->body),
            'devotional' => $i->devotional?->only(['id', 'title', 'scripture']),
            'recorded_by' => $i->recorder?->name,
            'photo_url' => $i->photo_path ? '/insights/'.$i->id.'/photo' : null,
        ];
    }

    /** A student's record: today's status, streak and recent insights. */
    public function record(User $u, int $limit = 60): array
    {
        $items = DailyInsight::with('devotional:id,title,scripture', 'recorder:id,name')->where('user_id', $u->id)->latest('date')->limit($limit)->get();
        $dates = $items->map(fn ($i) => $i->date->toDateString())->flip();
        $streak = 0; $d = CarbonImmutable::today();
        if (! isset($dates[$d->toDateString()])) $d = $d->subDay(); // today not done yet doesn't break the streak
        while (isset($dates[$d->toDateString()])) { $streak++; $d = $d->subDay(); }
        $today = Devotional::whereDate('date', today())->first(['id', 'title', 'scripture', 'date']);
        return [
            'today' => today()->toDateString(),
            'done_today' => isset($dates[today()->toDateString()]),
            'can_still_do_yesterday' => now()->hour < 12 && ! isset($dates[today()->subDay()->toDateString()]),
            'today_devotional' => $today?->only(['id', 'title', 'scripture']),
            'min_words' => (int) Setting::get('insight_min_words'),
            'streak' => $streak,
            'total' => DailyInsight::where('user_id', $u->id)->count(),
            'items' => $items->map(fn ($i) => $this->present($i))->values(),
        ];
    }

    public function mine(Request $r) { return $this->record($r->user()); }

    /** Student submits (or edits) today's insight, or yesterday's before midday. */
    public function store(Request $r)
    {
        $data = $r->validate([
            'body' => 'required|string|max:8000',
            'date' => 'nullable|date_format:Y-m-d',
            'devotional_id' => 'nullable|exists:devotionals,id',
        ]);
        $date = $data['date'] ?? today()->toDateString();
        $allowed = [today()->toDateString()];
        if (now()->hour < 12) $allowed[] = today()->subDay()->toDateString();
        if (! in_array($date, $allowed)) throw ValidationException::withMessages(['date' => 'You can submit today\'s insight (or yesterday\'s until 12 noon).']);
        $this->checkLength($data['body']);
        $insight = $this->save($r->user(), $date, $data['body'], null, $data['devotional_id'] ?? null, 'online', null);
        return response()->json($this->present($insight), 201);
    }

    private function checkLength(?string $body): void
    {
        $min = (int) Setting::get('insight_min_words');
        if ($body !== null && trim($body) !== '' && self::words($body) < $min) {
            throw ValidationException::withMessages(['body' => "Please write at least $min words: what you understood and what you have come to see, in your own words."]);
        }
    }

    public function save(User $u, string $date, ?string $body, ?string $photoPath, ?int $devotionalId, string $source, ?User $by): DailyInsight
    {
        $devotionalId ??= Devotional::whereDate('date', $date)->value('id');
        $existing = DailyInsight::where('user_id', $u->id)->whereDate('date', $date)->first();
        if ($photoPath && $existing?->photo_path) Storage::disk('local')->delete($existing->photo_path);
        $values = ['devotional_id' => $devotionalId, 'source' => $source, 'recorded_by' => $by?->id];
        if ($body !== null) $values['body'] = $body;
        if ($photoPath) $values['photo_path'] = $photoPath;
        $insight = $existing ? tap($existing)->update($values) : DailyInsight::create(['user_id' => $u->id, 'date' => $date] + $values);
        return $insight->fresh(['devotional:id,title,scripture', 'recorder:id,name']);
    }

    /** Pastor: record a paper insight for a student (typed, a photo of the page, or both). */
    public function storeFor(Request $r, User $student)
    {
        $data = $r->validate([
            'date' => 'required|date_format:Y-m-d|before_or_equal:today',
            'body' => 'nullable|string|max:8000',
            'photo' => 'nullable|image|max:12288',
        ]);
        if (empty($data['body']) && ! $r->hasFile('photo')) throw ValidationException::withMessages(['body' => 'Type the insight or upload a photo of the paper.']);
        $path = $r->hasFile('photo') ? $r->file('photo')->store('insights', 'local') : null;
        $insight = $this->save($student, $data['date'], $data['body'] ?? null, $path, null, 'paper', $r->user());
        return response()->json($this->present($insight), 201);
    }

    public function destroyFor(Request $r, User $student, DailyInsight $insight)
    {
        abort_unless($insight->user_id === $student->id, 404);
        if ($insight->photo_path) Storage::disk('local')->delete($insight->photo_path);
        $insight->delete();
        return ['ok' => true];
    }

    /** The photo of a paper insight: the student, their pastors and the office may see it. */
    public function photo(Request $r, DailyInsight $insight)
    {
        $me = $r->user();
        $student = $insight->user;
        $allowed = $me->id === $student->id || $me->can('students.view_all')
            || in_array($student->group_id ?? $student->withdrawn_from_group_id, $me->overseenGroupIds()) || $student->pastor_id === $me->id;
        abort_unless($allowed && $insight->photo_path && Storage::disk('local')->exists($insight->photo_path), 404);
        return Storage::disk('local')->response($insight->photo_path);
    }
}
