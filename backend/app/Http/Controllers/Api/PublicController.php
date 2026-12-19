<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Camp;
use App\Models\Cohort;
use App\Models\Setting;
use App\Models\Testimony;
use App\Services\PaystackService;

class PublicController extends Controller
{
    public function info(PaystackService $paystack)
    {
        $cohort = Cohort::where('registration_open', true)->latest('starts_on')->first();
        return [
            'name' => 'Ruach School of Supernatural Encounters',
            'pillars' => ['Supernatural Encounters', 'Divine Transformation', 'Power Impartation', 'Manifest Dominion'],
            'tagline' => 'Encounter Christ. Submit to transformation. Receive the mantle and power to dominate.',
            'minister' => "God's Servant Fr. Patrick-Grace Henry",
            'duration_months' => 6,
            'class_day' => Setting::get('class_day'),
            'class_time' => Setting::get('class_time'),
            'registration_fee' => (int) Setting::get('registration_fee'),
            'junior_fee' => (int) Setting::get('junior_fee'),
            'currency' => Setting::get('currency'),
            'bank' => [
                'bank_name' => Setting::get('bank_name'),
                'account_name' => Setting::get('bank_account_name'),
                'account_number' => Setting::get('bank_account_number'),
            ],
            'paystack_public_key' => $paystack->publicKey(),
            'contact_email' => Setting::get('contact_email'),
            'contact_phone' => Setting::get('contact_phone'),
            'contact_address' => Setting::get('contact_address'),
            'cohort' => $cohort?->only(['id', 'name', 'starts_on', 'ends_on']),
            'features' => \App\Support\Feature::all(),
            'camps' => Camp::orderBy('position')->get(['id', 'name', 'slug', 'position', 'month', 'description']),
        ];
    }

    public function testimonies()
    {
        $page = Testimony::with('media')->where('status', 'approved')
            ->when(request('type'), fn ($q, $t) => $q->where('type', $t))
            ->orderByDesc('is_featured')->latest()->paginate(12);

        // Public video testimonies are approved for public viewing, so include playback.
        $page->getCollection()->transform(fn ($t) => [
            'id' => $t->id, 'name' => $t->name, 'location' => $t->location, 'type' => $t->type,
            'title' => $t->title, 'body' => $t->body, 'is_featured' => $t->is_featured,
            'created_at' => $t->created_at, 'video' => $t->media?->playback(),
        ]);
        return $page;
    }
}
