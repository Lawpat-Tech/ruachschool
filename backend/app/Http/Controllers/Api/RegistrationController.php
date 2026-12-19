<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Cohort;
use App\Models\Registration;
use App\Models\Setting;
use App\Services\PaystackService;
use App\Services\RegistrationService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class RegistrationController extends Controller
{
    public function store(Request $r, PaystackService $paystack)
    {
        abort_unless(\App\Support\Feature::on('registration_open'), 403, 'Registration is closed at the moment.');
        $data = $r->validate([
            'first_name' => 'required|string|max:80',
            'last_name' => 'required|string|max:80',
            'email' => 'required|email|max:160',
            'phone' => 'required|string|max:30',
            'whatsapp' => 'nullable|string|max:30',
            'gender' => 'nullable|in:male,female',
            'date_of_birth' => 'nullable|date|before:today',
            'country' => 'required|string|max:80',
            'city' => 'nullable|string|max:80',
            'attendance_mode' => 'required|in:onsite,online',
            'church' => 'nullable|string|max:160',
            'occupation' => 'nullable|string|max:120',
            'how_heard' => 'nullable|string|max:160',
            'expectations' => 'nullable|string|max:2000',
            'payment_method' => 'required|in:paystack,transfer,sponsor',
            'ref' => 'nullable|string|max:12',
            'is_returning' => 'boolean',
            'first_attended_year' => 'required_if_accepted:is_returning|nullable|integer|min:2000|max:'.now()->year,
            'agree' => 'accepted',
        ]);
        unset($data['agree']);
        // Referral link: ?ref=CODE. "My referrer will pay for me" needs a valid referrer.
        $referrer = ! empty($data['ref']) ? \App\Models\User::where('referral_code', strtoupper($data['ref']))->first() : null;
        unset($data['ref']);
        if ($data['payment_method'] === 'sponsor') {
            abort_unless($referrer, 422, 'Asking your referrer to pay needs a referral link.');
            $data['payment_method'] = 'paystack';
            $data['sponsor_requested'] = true;
        }
        $data['referred_by_id'] = $referrer?->id;
        $data['is_returning'] = (bool) ($data['is_returning'] ?? false);
        if (! $data['is_returning']) $data['first_attended_year'] = null;
        $data['email'] = strtolower($data['email']);

        $reg = Registration::create($data + [
            'reference' => 'RUACH-'.now()->format('ymd').'-'.strtoupper(Str::random(8)),
            'cohort_id' => Cohort::where('registration_open', true)->latest('starts_on')->value('id'),
            'amount' => (int) Setting::get('registration_fee'),
            'currency' => Setting::get('currency'),
            'status' => 'pending',
        ]);
        if ($referrer) {
            $referrer->notify(new \App\Notifications\GroupActivity('referral', $reg->sponsor_requested
                ? "{$reg->full_name} registered with your referral link and is asking you to help pay their registration."
                : "{$reg->full_name} registered with your referral link.", null, $reg->id));
        }

        return response()->json([
            'reference' => $reg->reference,
            'sponsor_requested' => (bool) $reg->sponsor_requested,
            'referrer' => $referrer?->name,
            'amount' => $reg->amount,
            'currency' => $reg->currency,
            'email' => $reg->email,
            'payment_method' => $reg->payment_method,
            'paystack_public_key' => $paystack->publicKey(),
            'bank' => [
                'bank_name' => Setting::get('bank_name'),
                'account_name' => Setting::get('bank_account_name'),
                'account_number' => Setting::get('bank_account_number'),
            ],
        ], 201);
    }

    /**
     * Ruach Junior: a parent or guardian registers one or more children (9–20).
     * One registration and one payment cover all the children (junior fee × children).
     */
    public function storeJunior(Request $r, PaystackService $paystack)
    {
        abort_unless(\App\Support\Feature::on('junior_registration'), 403, 'Ruach Junior registration is closed at the moment.');
        $min = now()->subYears(\App\Models\JuniorStudent::MAX_AGE + 1)->addDay()->toDateString(); // not yet 21
        $max = now()->subYears(\App\Models\JuniorStudent::MIN_AGE)->toDateString();               // at least 9
        $data = $r->validate([
            'guardian_first_name' => 'required|string|max:80',
            'guardian_last_name' => 'required|string|max:80',
            'guardian_email' => 'required|email|max:160',
            'guardian_phone' => 'required|string|max:30',
            'guardian_relationship' => 'required|string|max:40',
            'country' => 'required|string|max:80',
            'city' => 'nullable|string|max:80',
            'attendance_mode' => 'required|in:onsite,online',
            'payment_method' => 'required|in:paystack,transfer',
            'children' => 'required|array|min:1|max:6',
            'children.*.first_name' => 'required|string|max:80',
            'children.*.last_name' => 'required|string|max:80',
            'children.*.date_of_birth' => "required|date|after_or_equal:$min|before_or_equal:$max",
            'children.*.gender' => 'nullable|in:male,female',
            'children.*.school_class' => 'nullable|string|max:120',
            'children.*.medical_notes' => 'nullable|string|max:1000',
            'agree' => 'accepted',
        ], [
            'children.*.date_of_birth.after_or_equal' => 'Ruach Junior is for ages 9 to 20. This child is over 20.',
            'children.*.date_of_birth.before_or_equal' => 'Ruach Junior is for ages 9 to 20. This child is under 9.',
        ]);

        $children = array_map(fn ($c) => array_intersect_key($c, array_flip(['first_name', 'last_name', 'date_of_birth', 'gender', 'school_class', 'medical_notes'])), $data['children']);
        $reg = Registration::create([
            'programme' => 'junior',
            'first_name' => $data['guardian_first_name'], 'last_name' => $data['guardian_last_name'],
            'email' => strtolower($data['guardian_email']), 'phone' => $data['guardian_phone'],
            'country' => $data['country'], 'city' => $data['city'] ?? null,
            'attendance_mode' => $data['attendance_mode'], 'payment_method' => $data['payment_method'],
            'junior' => ['guardian' => ['relationship' => $data['guardian_relationship']], 'children' => $children],
            'reference' => 'RUACHJR-'.now()->format('ymd').'-'.strtoupper(Str::random(8)),
            'cohort_id' => Cohort::where('registration_open', true)->latest('starts_on')->value('id'),
            'amount' => (int) Setting::get('junior_fee') * count($children),
            'currency' => Setting::get('currency'),
            'status' => 'pending',
        ]);

        return response()->json([
            'reference' => $reg->reference, 'amount' => $reg->amount, 'currency' => $reg->currency, 'email' => $reg->email,
            'payment_method' => $reg->payment_method, 'paystack_public_key' => $paystack->publicKey(),
        ], 201);
    }

    /** Public: whose referral link this is (first name only). */
    public function referrer(string $code)
    {
        $u = \App\Models\User::where('referral_code', strtoupper($code))->firstOrFail();
        return ['name' => $u->name, 'code' => $u->referral_code];
    }

    /** Called by the frontend after the Paystack popup reports success. Verified server-side. */
    public function verify(string $reference, PaystackService $paystack, RegistrationService $service)
    {
        $reg = Registration::where('reference', $reference)->firstOrFail();
        if ($reg->status === 'paid') return ['status' => 'paid', 'matric_no' => $reg->programme === 'junior'
            ? \App\Models\JuniorStudent::where('registration_id', $reg->id)->pluck('matric_no')->implode(', ') : $reg->user?->matric_no];

        $tx = $paystack->verify($reference);
        if (! $tx || (int) $tx['amount'] < $reg->amount) {
            return response()->json(['status' => $reg->status, 'message' => 'Payment not confirmed yet.'], 422);
        }
        $done = $service->markPaid($reg, $reference);
        return ['status' => 'paid', 'matric_no' => $done['matric_no']];
    }

    /** Offline transfer: upload proof of payment for admin confirmation. */
    public function uploadProof(Request $r, string $reference)
    {
        $reg = Registration::where('reference', $reference)->where('payment_method', 'transfer')->firstOrFail();
        if ($reg->status === 'paid') return ['status' => 'paid'];

        $r->validate(['proof' => 'required|file|mimes:jpg,jpeg,png,pdf|max:5120']);
        $path = $r->file('proof')->store('payment-proofs', 'local');
        $reg->update(['proof_path' => $path, 'status' => 'awaiting_confirmation']);
        return ['status' => 'awaiting_confirmation', 'message' => 'Proof received. The office will confirm your payment shortly.'];
    }

    public function status(string $reference)
    {
        $reg = Registration::where('reference', $reference)->firstOrFail();
        return ['reference' => $reg->reference, 'status' => $reg->status, 'payment_method' => $reg->payment_method,
            'programme' => $reg->programme, 'amount' => $reg->amount, 'currency' => $reg->currency,
            'children' => $reg->programme === 'junior' ? count($reg->junior['children'] ?? []) : null];
    }

    /** Paystack webhook: https://YOUR-API/api/paystack/webhook */
    public function webhook(Request $r, PaystackService $paystack, RegistrationService $service)
    {
        if (! $paystack->validWebhookSignature($r->getContent(), $r->header('x-paystack-signature'))) {
            return response()->json(['ok' => false], 401);
        }
        if ($r->input('event') === 'charge.success') {
            $ref = $r->input('data.reference');
            // Monthly seed / Prophet offering
            if ($gift = \App\Models\Gift::where('reference', $ref)->first()) {
                if ($gift->status !== 'paid' && (int) $r->input('data.amount') >= $gift->amount) {
                    $gift->update(['status' => 'paid', 'paid_at' => now(), 'method' => 'paystack']);
                }
                return ['ok' => true];
            }
            $reg = Registration::where('reference', $ref)->first();
            if ($reg && $reg->status !== 'paid' && (int) $r->input('data.amount') >= $reg->amount) {
                $service->markPaid($reg, $ref);
                Log::info("Paystack webhook confirmed $ref");
            }
        }
        return ['ok' => true];
    }
}
