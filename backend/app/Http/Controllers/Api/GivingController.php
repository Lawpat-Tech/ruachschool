<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Gift;
use App\Models\Setting;
use App\Models\User;
use App\Services\PaystackService;
use App\Support\Feature;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/** Monthly seed and Prophet offering: students give online (Paystack) or offline (proof of transfer); the office confirms. */
class GivingController extends Controller
{
    // ---- Students -------------------------------------------------------------
    public function mine(Request $r, PaystackService $paystack)
    {
        $u = $r->user();
        $gifts = Gift::where('user_id', $u->id)->latest()->limit(60)->get();
        $month = now()->format('Y-m');
        return [
            'enabled' => ['seed' => Feature::on('monthly_seed'), 'prophet_offering' => Feature::on('prophet_offering')],
            'currency' => Setting::get('currency', 'NGN'), 'suggested_seed' => (int) Setting::get('seed_suggested_amount'),
            'prophet_offering_note' => Setting::get('prophet_offering_note'),
            'paystack_public_key' => $paystack->publicKey(), 'email' => $u->email,
            'bank' => ['bank_name' => Setting::get('bank_name'), 'account_name' => Setting::get('bank_account_name'), 'account_number' => Setting::get('bank_account_number')],
            'this_month' => $month,
            'seed_this_month' => $gifts->where('kind', 'seed')->where('month', $month)->whereIn('status', ['paid', 'awaiting_confirmation'])->values(),
            'months_given' => $gifts->where('kind', 'seed')->where('status', 'paid')->pluck('month')->unique()->values(),
            'total_given' => $gifts->where('status', 'paid')->sum('amount'),
            'gifts' => $gifts,
        ];
    }

    public function store(Request $r)
    {
        $data = $r->validate([
            'kind' => ['required', Rule::in(array_keys(Gift::KINDS))],
            'amount' => 'required|integer|min:10000|max:100000000', // ₦100 – ₦1,000,000, in kobo
            'month' => 'nullable|date_format:Y-m',
            'method' => 'required|in:paystack,transfer',
            'note' => 'nullable|string|max:255',
        ], ['amount.min' => 'The smallest gift is ₦100.']);
        abort_unless(Feature::on($data['kind'] === 'seed' ? 'monthly_seed' : 'prophet_offering'), 403,
            $data['kind'] === 'seed' ? 'Monthly seed giving is turned off.' : 'Prophet offering is not open at the moment.');
        $gift = Gift::create([
            'user_id' => $r->user()->id, 'kind' => $data['kind'], 'amount' => $data['amount'], 'currency' => Setting::get('currency', 'NGN'),
            'month' => $data['kind'] === 'seed' ? ($data['month'] ?? now()->format('Y-m')) : null,
            'method' => $data['method'], 'note' => $data['note'] ?? null, 'status' => 'pending',
            'reference' => ($data['kind'] === 'seed' ? 'RUACHSEED-' : 'RUACHPO-').strtoupper(Str::random(10)),
        ]);
        return response()->json($gift, 201);
    }

    public function verify(Request $r, string $reference, PaystackService $paystack)
    {
        $gift = Gift::where('reference', $reference)->where('user_id', $r->user()->id)->firstOrFail();
        if ($gift->status === 'paid') return $gift;
        $tx = $paystack->verify($reference);
        abort_unless($tx && (int) $tx['amount'] >= $gift->amount, 422, 'Payment not confirmed yet.');
        $gift->update(['status' => 'paid', 'paid_at' => now(), 'method' => 'paystack']);
        return $gift;
    }

    public function proof(Request $r, string $reference)
    {
        $gift = Gift::where('reference', $reference)->where('user_id', $r->user()->id)->firstOrFail();
        abort_if($gift->status === 'paid', 422, 'This gift is already confirmed.');
        $r->validate(['proof' => 'required|file|mimes:jpg,jpeg,png,pdf|max:5120']);
        $gift->update(['proof_path' => $r->file('proof')->store('gift-proofs', 'local'), 'status' => 'awaiting_confirmation', 'method' => 'transfer']);
        return $gift;
    }

    public function cancel(Request $r, string $reference)
    {
        Gift::where('reference', $reference)->where('user_id', $r->user()->id)->where('status', 'pending')->delete();
        return response()->noContent();
    }

    // ---- Office ---------------------------------------------------------------
    public function index(Request $r)
    {
        $q = Gift::with('user:id,name,email,matric_no,group_id', 'user.group:id,name', 'confirmer:id,name')
            ->when($r->kind, fn ($w) => $w->where('kind', $r->kind))
            ->when($r->status, fn ($w) => $w->where('status', $r->status), fn ($w) => $w->where('status', '!=', 'pending'))
            ->when($r->month, fn ($w) => $w->where(fn ($x) => $x->where('month', $r->month)->orWhere('created_at', 'like', $r->month.'%')))
            ->when($r->q, fn ($w) => $w->whereHas('user', fn ($u) => $u->where('name', 'like', "%{$r->q}%")));
        $paid = Gift::where('status', 'paid');
        return [
            'data' => $q->latest()->paginate(40),
            'totals' => [
                'this_month' => (clone $paid)->where('paid_at', '>=', now()->startOfMonth())->selectRaw('kind, sum(amount) as total, count(*) as n')->groupBy('kind')->get()->keyBy('kind'),
                'all_time' => (clone $paid)->selectRaw('kind, sum(amount) as total, count(*) as n')->groupBy('kind')->get()->keyBy('kind'),
                'awaiting' => Gift::where('status', 'awaiting_confirmation')->count(),
            ],
            'switches' => ['monthly_seed' => Feature::on('monthly_seed'), 'prophet_offering' => Feature::on('prophet_offering')],
        ];
    }

    public function confirm(Request $r, Gift $gift)
    {
        $gift->update(['status' => 'paid', 'paid_at' => $gift->paid_at ?? now(), 'confirmed_by' => $r->user()->id]);
        return $gift;
    }

    public function reject(Request $r, Gift $gift)
    {
        $gift->update(['status' => 'rejected', 'note' => $r->input('note', $gift->note), 'confirmed_by' => $r->user()->id]);
        return $gift;
    }

    public function showProof(Gift $gift)
    {
        abort_unless($gift->proof_path && Storage::disk('local')->exists($gift->proof_path), 404);
        return Storage::disk('local')->response($gift->proof_path);
    }

    /** Office records cash or a transfer received outside the app. */
    public function record(Request $r)
    {
        $data = $r->validate(['user_id' => 'required|exists:users,id', 'kind' => ['required', Rule::in(array_keys(Gift::KINDS))],
            'amount' => 'required|integer|min:100', 'month' => 'nullable|date_format:Y-m', 'method' => 'required|in:cash,transfer', 'note' => 'nullable|string|max:255']);
        $data['month'] = $data['kind'] === 'seed' ? ($data['month'] ?? now()->format('Y-m')) : null;
        return response()->json(Gift::create($data + ['reference' => 'RUACHOFF-'.strtoupper(Str::random(10)), 'currency' => Setting::get('currency', 'NGN'),
            'status' => 'paid', 'paid_at' => now(), 'confirmed_by' => $r->user()->id]), 201);
    }

    /** Admins and the Super Admin switch Prophet offering (and monthly seed) on or off. */
    public function switches(Request $r)
    {
        $data = $r->validate(['prophet_offering' => 'sometimes|boolean', 'monthly_seed' => 'sometimes|boolean']);
        Feature::set($data);
        return ['monthly_seed' => Feature::on('monthly_seed'), 'prophet_offering' => Feature::on('prophet_offering')];
    }
}
