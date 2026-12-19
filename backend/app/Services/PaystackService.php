<?php

namespace App\Services;

use App\Models\Setting;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class PaystackService
{
    private function secret(): string
    {
        $key = Setting::get('paystack_secret_key') ?: config('services.paystack.secret');
        if (! $key) throw new RuntimeException('Paystack secret key is not configured.');
        return $key;
    }

    public function publicKey(): ?string
    {
        return Setting::get('paystack_public_key') ?: config('services.paystack.public');
    }

    /** Returns Paystack's transaction data when the payment succeeded, null otherwise. */
    public function verify(string $reference): ?array
    {
        $res = Http::withToken($this->secret())->acceptJson()->timeout(20)
            ->get('https://api.paystack.co/transaction/verify/'.rawurlencode($reference));

        if (! $res->ok() || ! $res->json('status')) return null;
        $data = $res->json('data');
        return ($data['status'] ?? null) === 'success' ? $data : null;
    }

    public function validWebhookSignature(string $payload, ?string $signature): bool
    {
        if (! $signature) return false;
        return hash_equals(hash_hmac('sha512', $payload, $this->secret()), $signature);
    }
}
