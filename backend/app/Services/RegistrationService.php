<?php

namespace App\Services;

use App\Mail\JuniorRegistrationConfirmedMail;
use App\Mail\RegistrationConfirmedMail;
use App\Models\Camp;
use App\Models\Community;
use App\Models\JuniorStudent;
use App\Models\Registration;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

class RegistrationService
{
    public function __construct(private GroupAssigner $groups) {}

    /**
     * Marks a registration paid and enrols: an adult student account (placed in a group),
     * or, for Ruach Junior, one junior record per child. Idempotent.
     *
     * @return array{matric_no: string|null, matric_nos: string[], user_id: int|null}
     */
    public function markPaid(Registration $reg, ?string $paystackRef = null, ?int $confirmedBy = null): array
    {
        return $reg->programme === 'junior'
            ? $this->enrolJunior($reg, $paystackRef, $confirmedBy)
            : $this->enrolAdult($reg, $paystackRef, $confirmedBy);
    }

    private function paid(Registration $reg, ?string $paystackRef, ?int $confirmedBy, ?int $userId): void
    {
        if ($reg->status !== 'paid') {
            $reg->update([
                'status' => 'paid', 'paid_at' => now(), 'user_id' => $userId,
                'paystack_reference' => $paystackRef ?? $reg->paystack_reference, 'confirmed_by' => $confirmedBy,
            ]);
        }
    }

    private function enrolAdult(Registration $reg, ?string $paystackRef, ?int $confirmedBy): array
    {
        $user = DB::transaction(function () use ($reg, $paystackRef, $confirmedBy) {
            $reg = Registration::lockForUpdate()->find($reg->id);
            $firstCamp = Camp::orderBy('position')->first();

            $user = User::firstOrNew(['email' => $reg->email]);
            if (! $user->exists) $user->password = Hash::make(Str::random(32)); // students sign in with OTP
            $user->fill([
                'name' => $reg->full_name,
                'phone' => $reg->phone,
                'whatsapp' => $reg->whatsapp ?: $user->whatsapp,
                'country' => $reg->country,
                'city' => $reg->city,
                'gender' => $reg->gender,
                'date_of_birth' => $reg->date_of_birth,
                'attendance_mode' => $reg->attendance_mode,
                'cohort_id' => $reg->cohort_id,
                'camp_id' => $user->camp_id ?? $firstCamp?->id,
                'level' => max($user->level ?? 0, $firstCamp?->level ?? 1),
                'status' => $user->status === 'fellow' ? 'fellow' : 'active',
                'is_returning' => $reg->is_returning || $user->is_returning,
                'first_attended_year' => $user->first_attended_year ?? $reg->first_attended_year,
                'occupation' => $reg->occupation ?? $user->occupation,
                'church' => $reg->church ?? $user->church,
            ]);
            if (! $user->referred_by_id && $reg->referred_by_id && $reg->referred_by_id !== $user->id) $user->referred_by_id = $reg->referred_by_id;
            $user->save();
            if (! $user->matric_no) $user->update(['matric_no' => sprintf('RS/%s/%05d', now()->format('y'), $user->id)]);
            if (! $user->hasRole('student')) $user->assignRole('student');

            if ($reg->cohort_id) {
                if (\App\Support\Feature::on('group_auto_assign')) $this->groups->assign($user->fresh());
                Community::where('cohort_id', $reg->cohort_id)->get()
                    ->each(fn ($c) => $c->members()->syncWithoutDetaching([$user->id]));
            }
            // Children registered earlier with this email are linked to the new account.
            JuniorStudent::where('guardian_email', $user->email)->whereNull('guardian_user_id')->update(['guardian_user_id' => $user->id]);

            $this->paid($reg, $paystackRef, $confirmedBy, $user->id);
            return $user->fresh();
        });

        try {
            Mail::to($user->email)->send(new RegistrationConfirmedMail($reg->fresh(), $user->matric_no, $user->group?->name));
        } catch (\Throwable $e) {
            Log::warning('Confirmation email failed: '.$e->getMessage());
        }
        return ['matric_no' => $user->matric_no, 'matric_nos' => [$user->matric_no], 'user_id' => $user->id];
    }

    private function enrolJunior(Registration $reg, ?string $paystackRef, ?int $confirmedBy): array
    {
        $children = DB::transaction(function () use ($reg, $paystackRef, $confirmedBy) {
            $reg = Registration::lockForUpdate()->find($reg->id);
            $existing = JuniorStudent::where('registration_id', $reg->id)->get();
            if ($existing->isNotEmpty()) return $existing; // already enrolled

            $g = $reg->junior['guardian'] ?? [];
            $guardianUser = User::where('email', $reg->email)->first();
            $children = collect($reg->junior['children'] ?? [])->map(function ($c) use ($reg, $g, $guardianUser) {
                $j = JuniorStudent::create([
                    'registration_id' => $reg->id, 'cohort_id' => $reg->cohort_id, 'guardian_user_id' => $guardianUser?->id,
                    'first_name' => $c['first_name'], 'last_name' => $c['last_name'], 'date_of_birth' => $c['date_of_birth'],
                    'gender' => $c['gender'] ?? null, 'school_class' => $c['school_class'] ?? null, 'medical_notes' => $c['medical_notes'] ?? null,
                    'age_group' => JuniorStudent::ageGroupFor($c['date_of_birth']),
                    'guardian_name' => $reg->full_name, 'guardian_email' => $reg->email, 'guardian_phone' => $reg->phone,
                    'guardian_relationship' => $g['relationship'] ?? null, 'attendance_mode' => $reg->attendance_mode,
                ]);
                $j->update(['matric_no' => sprintf('RJ/%s/%05d', now()->format('y'), $j->id)]);
                return $j;
            });
            $this->paid($reg, $paystackRef, $confirmedBy, $guardianUser?->id);
            return $children;
        });

        try {
            Mail::to($reg->email)->send(new JuniorRegistrationConfirmedMail($reg->fresh(), $children));
        } catch (\Throwable $e) {
            Log::warning('Junior confirmation email failed: '.$e->getMessage());
        }
        $nos = $children->pluck('matric_no')->all();
        return ['matric_no' => implode(', ', $nos), 'matric_nos' => $nos, 'user_id' => null];
    }
}
