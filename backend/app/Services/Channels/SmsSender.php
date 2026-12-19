<?php

namespace App\Services\Channels;

use App\Models\Setting;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/** Sends a plain SMS. Drivers: log (development), termii, twilio. */
class SmsSender
{
    public function send(string $to, string $text): bool
    {
        $to = PhoneNumber::normalize($to);
        if (! $to) return false;
        return match (Setting::get('sms_driver', 'log')) {
            'termii' => Http::timeout(20)->post('https://api.ng.termii.com/api/sms/send', [
                'api_key' => Setting::get('termii_api_key'), 'to' => ltrim($to, '+'), 'from' => Setting::get('sms_sender_id') ?: 'RuachSchl',
                'sms' => $text, 'type' => 'plain', 'channel' => 'generic',
            ])->successful(),
            'twilio' => Http::timeout(20)->asForm()->withBasicAuth((string) Setting::get('twilio_sid'), (string) Setting::get('twilio_token'))
                ->post('https://api.twilio.com/2010-04-01/Accounts/'.Setting::get('twilio_sid').'/Messages.json', [
                    'To' => $to, 'From' => Setting::get('twilio_sms_from'), 'Body' => $text,
                ])->successful(),
            default => (bool) Log::info("[SMS to $to] $text") || true,
        };
    }
}
