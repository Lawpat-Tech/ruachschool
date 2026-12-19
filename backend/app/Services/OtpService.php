<?php

namespace App\Services;

use App\Mail\OtpMail;
use App\Models\OtpCode;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;

class OtpService
{
    public const TTL_MINUTES = 10;
    public const MAX_ATTEMPTS = 5;

    public function send(string $email, string $name, string $purpose = 'login'): void
    {
        OtpCode::where('email', $email)->where('purpose', $purpose)->whereNull('consumed_at')->delete();

        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        OtpCode::create([
            'email' => $email,
            'purpose' => $purpose,
            'code_hash' => Hash::make($code),
            'expires_at' => now()->addMinutes(self::TTL_MINUTES),
        ]);

        Mail::to($email)->send(new OtpMail($name, $code, self::TTL_MINUTES));
    }

    public function verify(string $email, string $code, string $purpose = 'login'): bool
    {
        $otp = OtpCode::where('email', $email)->where('purpose', $purpose)
            ->whereNull('consumed_at')->where('expires_at', '>', now())->latest()->first();

        if (! $otp || $otp->attempts >= self::MAX_ATTEMPTS) return false;

        if (! Hash::check($code, $otp->code_hash)) {
            $otp->increment('attempts');
            return false;
        }

        $otp->update(['consumed_at' => now()]);
        return true;
    }
}
