<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use Illuminate\Http\Request;

class SettingsController extends Controller
{
    public function show()
    {
        $all = Setting::allResolved();
        foreach (Setting::SECRET_KEYS as $k) $all[$k] = $all[$k] ? '••••••'.substr((string) $all[$k], -4) : null;
        $all['r2_configured'] = (bool) config('filesystems.disks.r2.key');
        $all['features'] = \App\Support\Feature::describe();
        return $all;
    }

    /** Super Admin: switch optional features on or off. */
    public function features(Request $r)
    {
        $data = $r->validate(['features' => 'required|array']);
        \App\Support\Feature::set($data['features']);
        return ['features' => \App\Support\Feature::describe()];
    }

    public function update(Request $r)
    {
        $data = $r->validate([
            'registration_fee' => 'integer|min:0', 'junior_fee' => 'integer|min:0',
            'group_capacity' => 'integer|min:10|max:500', 'max_groups' => 'integer|min:1|max:50', 'accountability_size' => 'integer|min:2|max:12', 'currency' => 'string|size:3',
            'bank_name' => 'nullable|string|max:120', 'bank_account_name' => 'nullable|string|max:120', 'bank_account_number' => 'nullable|string|max:30',
            'paystack_public_key' => 'nullable|string|max:200', 'paystack_secret_key' => 'nullable|string|max:200',
            'youtube_enabled' => 'boolean', 'youtube_client_id' => 'nullable|string|max:300',
            'youtube_client_secret' => 'nullable|string|max:300', 'youtube_refresh_token' => 'nullable|string|max:600',
            'class_day' => 'nullable|string|max:30', 'class_time' => 'nullable|string|max:60',
            'contact_email' => 'nullable|email', 'contact_phone' => 'nullable|string|max:80', 'contact_address' => 'nullable|string|max:255',
            'covenant_poll_time' => 'date_format:H:i', 'class_starts_at' => 'date_format:H:i', 'late_after' => 'date_format:H:i',
            'collectible_items' => 'array', 'collectible_items.*' => 'string|max:40',
            'engagement_weights' => 'array', 'engagement_weights.attendance' => 'integer|min:0|max:100', 'engagement_weights.covenant' => 'integer|min:0|max:100',
            'engagement_weights.insight' => 'integer|min:0|max:100', 'engagement_weights.camps' => 'integer|min:0|max:100', 'engagement_weights.quizzes' => 'integer|min:0|max:100',
            'certificate_threshold' => 'integer|min:0|max:100', 'insight_min_words' => 'integer|min:0|max:300', 'absence_alert_weeks' => 'integer|min:2|max:12',
            'seed_suggested_amount' => 'integer|min:0', 'prophet_offering_note' => 'nullable|string|max:300',
            'sms_driver' => 'in:log,termii,twilio', 'sms_sender_id' => 'nullable|string|max:11',
            'termii_api_key' => 'nullable|string|max:200', 'twilio_sid' => 'nullable|string|max:100', 'twilio_token' => 'nullable|string|max:200',
            'twilio_sms_from' => 'nullable|string|max:30', 'twilio_whatsapp_from' => 'nullable|string|max:30',
            'whatsapp_driver' => 'in:log,meta,twilio', 'meta_whatsapp_token' => 'nullable|string|max:600', 'meta_whatsapp_phone_id' => 'nullable|string|max:60',
            'meta_whatsapp_template' => 'nullable|string|max:120', 'meta_whatsapp_language' => 'nullable|string|max:10',
        ]);
        foreach ($data as $k => $v) {
            // Masked secrets sent back unchanged are ignored.
            if (in_array($k, Setting::SECRET_KEYS) && is_string($v) && str_starts_with($v, '••')) continue;
            Setting::put($k, $v);
        }
        if (($data['youtube_enabled'] ?? false) && ! (Setting::get('youtube_client_id') && Setting::get('youtube_refresh_token'))) {
            Setting::put('youtube_enabled', false);
            return response()->json(['message' => 'Add the YouTube client ID, secret and refresh token before enabling YouTube storage.'] + $this->show(), 422);
        }
        return $this->show();
    }
}
