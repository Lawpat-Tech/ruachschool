<?php

namespace App\Services;

use App\Models\AttendanceMark;
use App\Models\Camp;
use App\Models\CampMark;
use App\Models\CampResponse;
use App\Models\User;
use App\Notifications\GroupActivity;
use Carbon\Carbon;
use Illuminate\Support\Collection;

/**
 * Reasons students give for lateness (Saturday class or camp) and for missing a camp session.
 * - A camp absence or lateness notifies the student at once, then reminds them every 2 days (3 reminders at most).
 * - Pastors and the office can ask for any missing reason with one tap ("request"), class lateness included.
 */
class ReasonService
{
    public const WINDOW_DAYS = 120;
    public const MIN_LENGTH = 10;

    /** Everything this student has to (or did) explain, newest first. */
    public function items(User $u, bool $missingOnly = false): Collection
    {
        return $this->classItems([$u->id], $missingOnly)->concat($this->campItems([$u->id], $missingOnly))
            ->sortByDesc(fn ($i) => ($i['date'] ?? '').$i['type'].$i['id'])->values();
    }

    /** Same, for many students (pastor view). */
    public function forUsers(array $userIds, bool $missingOnly = false): Collection
    {
        return $this->classItems($userIds, $missingOnly)->concat($this->campItems($userIds, $missingOnly))
            ->sortByDesc(fn ($i) => ($i['date'] ?? '').$i['type'].$i['id'])->values();
    }

    private function classItems(array $ids, bool $missingOnly): Collection
    {
        return AttendanceMark::whereIn('user_id', $ids)->where('status', 'late')
            ->where('date', '>=', today()->subDays(self::WINDOW_DAYS)->toDateString())
            ->when($missingOnly, fn ($q) => $q->where(fn ($w) => $w->whereNull('reason')->orWhere('reason', '')))
            ->orderByDesc('date')->get()
            ->map(fn ($m) => [
                'type' => 'class', 'id' => $m->id, 'user_id' => $m->user_id, 'status' => 'late',
                'date' => substr((string) $m->date, 0, 10),
                'label' => 'Saturday class, '.Carbon::parse($m->date)->format('D j M').($m->arrived_at ? ' (arrived '.substr($m->arrived_at, 0, 5).')' : ''),
                'reason' => $m->reason, 'reason_at' => $m->reason_at, 'requested_at' => $m->reason_requested_at,
            ]);
    }

    private function campItems(array $ids, bool $missingOnly): Collection
    {
        $marks = CampMark::with('camp', 'user:id,cohort_id')->whereIn('user_id', $ids)->whereIn('status', ['late', 'absent'])
            ->where('created_at', '>=', now()->subDays(self::WINDOW_DAYS))
            ->when($missingOnly, fn ($q) => $q->where(fn ($w) => $w->whereNull('reason')->orWhere('reason', '')))
            ->get();
        return $marks->map(function (CampMark $m) {
            $cohort = $m->user?->cohort_id;
            $day = $m->camp->schedule($cohort)[$m->day - 1] ?? null;
            return [
                'type' => 'camp', 'id' => $m->id, 'user_id' => $m->user_id, 'status' => $m->status,
                'date' => $day['date'] ?? $m->created_at->toDateString(),
                'label' => $m->camp->name.', '.$m->camp->sessionLabel($m->day, $m->session, $cohort),
                'reason' => $m->reason, 'reason_at' => $m->reason_at, 'requested_at' => $m->reminded_at,
            ];
        });
    }

    /** The student gives (or corrects) a reason. */
    public function give(User $u, string $type, int $id, string $reason): void
    {
        $mark = $type === 'class'
            ? AttendanceMark::where('user_id', $u->id)->where('status', 'late')->findOrFail($id)
            : CampMark::where('user_id', $u->id)->whereIn('status', ['late', 'absent'])->findOrFail($id);
        $mark->update(['reason' => trim($reason), 'reason_at' => now()]);
    }

    /** Ask a student for a missing reason. Returns false when it was already given or asked for in the last 12 hours. */
    public function request(string $type, int $id, ?User $by = null): bool
    {
        if ($type === 'class') {
            $m = AttendanceMark::with('user')->findOrFail($id);
            if ($m->status !== 'late' || filled($m->reason)) return false;
            if ($m->reason_requested_at && Carbon::parse($m->reason_requested_at)->gt(now()->subHours(12))) return false;
            $m->update(['reason_requested_at' => now()]);
            $m->user?->notify(new GroupActivity('reason_request',
                'You were late on '.Carbon::parse($m->date)->format('l j M').'. Please give the reason in your dashboard.', $by));
            return true;
        }
        $m = CampMark::with('camp', 'user')->findOrFail($id);
        if (! $m->needsReason()) return false;
        if ($m->reminded_at && $m->reminded_at->gt(now()->subHours(12))) return false;
        $this->notifyCamp($m, $by);
        return true;
    }

    /** First notice for a camp absence or lateness; uses the reason the student gave for not coming, if any. */
    public function campMarked(CampMark $m, ?User $by = null): void
    {
        if (! $m->needsReason()) return;
        if ($m->status === 'absent') {
            $said = CampResponse::where('camp_id', $m->camp_id)->where('user_id', $m->user_id)->where('coming', false)->value('reason');
            if (filled($said)) { $m->update(['reason' => $said, 'reason_at' => now()]); return; }
        }
        if ($m->reminders === 0) $this->notifyCamp($m, $by);
    }

    private function notifyCamp(CampMark $m, ?User $by): void
    {
        $m->loadMissing('camp', 'user');
        $what = $m->status === 'late' ? 'late for' : 'marked absent at';
        $m->user?->notify(new GroupActivity('reason_request',
            "You were {$what} {$m->camp->name} (".$m->camp->sessionLabel($m->day, $m->session, $m->user->cohort_id).'). Please give the reason in your dashboard.', $by));
        $m->update(['reminded_at' => now(), 'reminders' => $m->reminders + 1]);
    }

    /** Daily: remind students who still have not explained a camp absence or lateness (every 2 days, 3 reminders at most). */
    public function sendCampReminders(): int
    {
        $due = CampMark::with('camp', 'user')->whereIn('status', ['late', 'absent'])
            ->where(fn ($w) => $w->whereNull('reason')->orWhere('reason', ''))
            ->where('reminders', '<', 3)
            ->where(fn ($q) => $q->whereNull('reminded_at')->orWhere('reminded_at', '<=', now()->subDays(2)))
            ->where('created_at', '>=', now()->subDays(60))
            ->get()->groupBy('user_id');
        foreach ($due as $marks) {
            $u = $marks->first()->user;
            if (! $u) continue;
            $n = $marks->count();
            $u->notify(new GroupActivity('reason_request', "Reminder: please give the reason for {$n} camp session".($n === 1 ? '' : 's')
                .' you missed or came late to ('.$marks->first()->camp->name.'). Open your dashboard to write it.'));
            foreach ($marks as $m) $m->update(['reminded_at' => now(), 'reminders' => $m->reminders + 1]);
        }
        return $due->count();
    }
}
