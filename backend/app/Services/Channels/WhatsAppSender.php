<?php

namespace App\Services\Channels;

use App\Models\Setting;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Sends a WhatsApp message. Drivers: log (development), meta (WhatsApp Business Cloud API), twilio.
 *
 * WhatsApp only lets a business start a conversation with an approved template. Create a template in
 * Meta Business Manager (default name "ruach_message") with:
 *   header: IMAGE (optional, used for flyers)   body: "{{1}}\n\n{{2}}\n\nOpen: {{3}}"
 * {{1}} = title, {{2}} = short text, {{3}} = link to the message on the student's dashboard.
 */
class WhatsAppSender
{
    public function send(string $to, string $title, string $text, string $link, ?string $imageUrl = null): bool
    {
        $to = PhoneNumber::normalize($to);
        if (! $to) return false;
        $text = mb_strimwidth(trim(preg_replace('/\s+/', ' ', $text)), 0, 900, '…');

        switch (Setting::get('whatsapp_driver', 'log')) {
            case 'meta':
                $components = [['type' => 'body', 'parameters' => [
                    ['type' => 'text', 'text' => $title], ['type' => 'text', 'text' => $text ?: ' '], ['type' => 'text', 'text' => $link],
                ]]];
                if ($imageUrl) array_unshift($components, ['type' => 'header', 'parameters' => [['type' => 'image', 'image' => ['link' => $imageUrl]]]]);
                return Http::timeout(20)->withToken((string) Setting::get('meta_whatsapp_token'))
                    ->post('https://graph.facebook.com/v21.0/'.Setting::get('meta_whatsapp_phone_id').'/messages', [
                        'messaging_product' => 'whatsapp', 'to' => ltrim($to, '+'), 'type' => 'template',
                        'template' => ['name' => Setting::get('meta_whatsapp_template') ?: 'ruach_message',
                            'language' => ['code' => Setting::get('meta_whatsapp_language') ?: 'en'], 'components' => $components],
                    ])->successful();
            case 'twilio':
                $payload = ['To' => "whatsapp:$to", 'From' => 'whatsapp:'.Setting::get('twilio_whatsapp_from'), 'Body' => "*$title*\n\n$text\n\n$link"];
                if ($imageUrl) $payload['MediaUrl'] = $imageUrl;
                return Http::timeout(20)->asForm()->withBasicAuth((string) Setting::get('twilio_sid'), (string) Setting::get('twilio_token'))
                    ->post('https://api.twilio.com/2010-04-01/Accounts/'.Setting::get('twilio_sid').'/Messages.json', $payload)->successful();
            default:
                Log::info("[WhatsApp to $to] $title — $text — $link".($imageUrl ? " (image $imageUrl)" : ''));
                return true;
        }
    }
}
