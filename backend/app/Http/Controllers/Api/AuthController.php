<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\OtpService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    /** Password login (staff, or students who set a password). */
    public function login(Request $r)
    {
        $data = $r->validate(['email' => 'required|email', 'password' => 'required|string']);
        $user = User::where('email', strtolower($data['email']))->first();
        if (! $user || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages(['email' => 'Invalid email or password.']);
        }
        return $this->issue($user);
    }

    /** Step 1 of OTP login: email a 6-digit code. Always answers the same, to avoid leaking who is registered. */
    public function requestOtp(Request $r, OtpService $otp)
    {
        $email = strtolower($r->validate(['email' => 'required|email'])['email']);
        $key = 'otp:'.$email.'|'.$r->ip();
        if (RateLimiter::tooManyAttempts($key, 5)) {
            throw ValidationException::withMessages(['email' => 'Too many requests. Try again in a few minutes.']);
        }
        RateLimiter::hit($key, 600);

        $user = User::where('email', $email)->first();
        if ($user && in_array($user->status, ['active', 'fellow'])) {
            $otp->send($email, $user->name);
        }
        return ['message' => 'If this email belongs to an active student, a code has been sent.'];
    }

    /** Step 2 of OTP login. */
    public function verifyOtp(Request $r, OtpService $otp)
    {
        $data = $r->validate(['email' => 'required|email', 'code' => 'required|digits:6']);
        $email = strtolower($data['email']);
        $user = User::where('email', $email)->first();
        if (! $user || ! $otp->verify($email, $data['code'])) {
            throw ValidationException::withMessages(['code' => 'The code is invalid or has expired.']);
        }
        return $this->issue($user);
    }

    public function me(Request $r)
    {
        return $this->profile($r->user());
    }

    public function logout(Request $r)
    {
        $r->user()->currentAccessToken()?->delete();
        return ['message' => 'Signed out.'];
    }

    public function updateProfile(Request $r)
    {
        $data = $r->validate(['occupation' => 'nullable|string|max:120', 'church' => 'nullable|string|max:160', 'bio' => 'nullable|string|max:600', 'phone' => 'nullable|string|max:30', 'city' => 'nullable|string|max:80',
            'whatsapp' => 'nullable|string|max:30', 'date_of_birth' => 'nullable|date|before:today']);
        $r->user()->update($data);
        return $this->profile($r->user()->fresh());
    }

    public function updatePassword(Request $r)
    {
        $data = $r->validate(['password' => 'required|string|min:8|confirmed']);
        $r->user()->update(['password' => Hash::make($data['password'])]);
        return ['message' => 'Password updated.'];
    }

    private function issue(User $user): array
    {
        if ($user->status === 'suspended') {
            throw ValidationException::withMessages(['email' => 'This account is suspended. Contact the school office.']);
        }
        $user->update(['last_login_at' => now()]);
        return ['token' => $user->createToken('web')->plainTextToken, 'user' => $this->profile($user)];
    }

    private function profile(User $user): array
    {
        $user->load('pastor:id,name,email,phone', 'cohort:id,name', 'camp:id,name', 'group.pastor:id,name,email,phone');
        return $user->only(['id', 'name', 'email', 'phone', 'country', 'city', 'attendance_mode', 'status', 'matric_no', 'level',
                'is_returning', 'first_attended_year', 'graduated_year', 'bio', 'occupation', 'church', 'whatsapp', 'date_of_birth'])
            + [
                // The group pastor is the student's pastor when they are in a group.
                'pastor' => $user->group?->pastor ?? $user->pastor, 'cohort' => $user->cohort, 'camp' => $user->camp,
                'group' => $user->group?->only(['id', 'name', 'number']),
                'avatar_url' => $user->avatarUrl(),
                'features' => \App\Support\Feature::all(),
                'photos' => $user->photos()->get(['id', 'caption', 'user_id'])->map(fn ($p) => ['id' => $p->id, 'url' => $p->url, 'caption' => $p->caption]),
                'teams' => $user->teams()->pluck('type'),
                'group_assistants' => $user->group ? $user->group->assistants()->get(['users.id', 'name', 'phone']) : [],
                'roles' => $user->getRoleNames(),
                'permissions' => $user->hasRole('super_admin') ? ['*'] : $user->getAllPermissions()->pluck('name'),
            ];
    }
}
