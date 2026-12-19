<?php

namespace App\Services;

use App\Models\Attendance;
use App\Models\AttendanceMark;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Support\Collection;

/**
 * The group pastor's attendance register. Students are expected by 6:30 AM; anyone arriving after the
 * "late after" time (7:10 AM by default, in Settings) is marked late. Late still counts as attended,
 * but is shown and counted separately.
 */
class AttendanceService
{
    public function cutoff(): string { return (string) (Setting::get('late_after') ?: '07:10'); }
    public function startsAt(): string { return (string) (Setting::get('class_starts_at') ?: '06:30'); }

    /** present or late, from an arrival time like "07:25". */
    public function statusForArrival(string $time): string
    {
        return substr($time, 0, 5) > $this->cutoff() ? 'late' : 'present';
    }

    /** Save one mark (or clear it with status null). Returns the mark. */
    public function mark(User $student, string $date, ?string $status, ?string $arrivedAt, ?string $note, User $by): ?AttendanceMark
    {
        if (! $status) {
            AttendanceMark::where('user_id', $student->id)->where('date', $date)->delete();
            return null;
        }
        if ($arrivedAt && in_array($status, ['present', 'late'])) $status = $this->statusForArrival($arrivedAt);
        return AttendanceMark::updateOrCreate(['user_id' => $student->id, 'date' => $date], [
            'student_group_id' => $student->group_id, 'status' => $status,
            'arrived_at' => in_array($status, ['present', 'late']) ? $arrivedAt : null,
            'note' => $note, 'marked_by' => $by->id, 'source' => 'register',
        ]);
    }

    /** Online students who joined the live class that day, with the time they joined. */
    public function onlineJoins(array $userIds, string $date): Collection
    {
        return Attendance::whereIn('user_id', $userIds)->whereHas('classSession', fn ($q) => $q->whereDate('held_on', $date))
            ->get(['user_id', 'joined_at'])->keyBy('user_id')->map(fn ($a) => $a->joined_at?->format('H:i'));
    }

    /** Days the register has been taken for these groups (most recent first). */
    public function registerDays(array $groupIds): Collection
    {
        return AttendanceMark::whereIn('student_group_id', $groupIds)->distinct()->orderByDesc('date')->pluck('date');
    }

    /** Counts and rates for one student, measured against the days their group's register was taken. */
    public function statsFor(User $u): array
    {
        $marks = AttendanceMark::where('user_id', $u->id)->get(['date', 'status']);
        $days = $u->group_id ? $this->registerDays([$u->group_id])->count() : $marks->count();
        return $this->rates($marks->countBy('status')->all(), max($days, $marks->count()));
    }

    /** present, late, absent, excused, unmarked, attended, attendance_rate (%), punctuality (%). */
    public function rates(array $c, int $days): array
    {
        $p = $c['present'] ?? 0; $l = $c['late'] ?? 0; $a = $c['absent'] ?? 0; $e = $c['excused'] ?? 0;
        $counted = max(0, $days - $e);
        return ['days' => $days, 'present' => $p, 'late' => $l, 'absent' => $a, 'excused' => $e,
            'unmarked' => max(0, $days - $p - $l - $a - $e), 'attended' => $p + $l,
            'attendance_rate' => $counted ? (int) round(($p + $l) / $counted * 100) : null,
            'punctuality' => ($p + $l) ? (int) round($p / ($p + $l) * 100) : null];
    }
}
