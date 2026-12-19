<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

class Setting extends Model
{
    protected $primaryKey = 'key';
    public $incrementing = false;
    protected $keyType = 'string';
    protected $guarded = [];
    protected $casts = ['value' => 'array'];

    /** Keys whose values are secrets: never sent to the browser in full. */
    public const SECRET_KEYS = ['paystack_secret_key', 'youtube_client_secret', 'youtube_refresh_token', 'termii_api_key', 'twilio_token', 'meta_whatsapp_token'];

    public const DEFAULTS = [
        'registration_fee' => 1000000, // kobo = ₦10,000
        'junior_fee' => 1000000,        // kobo, per child (Ruach Junior)
        'group_capacity' => 100,
        'max_groups' => 15,
        'accountability_size' => 5,
        // Attendance: students arrive by 6:30; marked late after this time (still counted as attended)
        'class_starts_at' => '06:30',
        'late_after' => '07:10',
        'covenant_poll_time' => '06:00',
        'collectible_items' => ['id_card' => 'ID card', 'file' => 'File', 'jotter' => 'Jotter'],
        // Engagement score for certification: how much each activity counts (any numbers; they are scaled to 100%)
        'engagement_weights' => ['attendance' => 30, 'covenant' => 20, 'insight' => 25, 'camps' => 10, 'quizzes' => 15],
        'certificate_threshold' => 70,   // % engagement needed to qualify for the certificate
        'insight_min_words' => 30,       // shortest daily insight accepted
        'absence_alert_weeks' => 4,      // alert the group pastor after this many meetings missed in a row
        // Giving (kobo)
        'seed_suggested_amount' => 500000,
        'prophet_offering_note' => 'Honour the man of God, Fr. Patrick-Grace Henry, with your offering.',
        // SMS: log (development: written to the log) | termii | twilio
        'sms_driver' => 'log',
        'sms_sender_id' => 'RuachSchl',
        'termii_api_key' => null,
        'twilio_sid' => null,
        'twilio_token' => null,
        'twilio_sms_from' => null,
        'twilio_whatsapp_from' => null,
        // WhatsApp: log | meta (WhatsApp Business Cloud API, approved template) | twilio
        'whatsapp_driver' => 'log',
        'meta_whatsapp_token' => null,
        'meta_whatsapp_phone_id' => null,
        'meta_whatsapp_template' => 'ruach_message',
        'meta_whatsapp_language' => 'en',
        'currency' => 'NGN',
        'bank_name' => 'Your Bank',
        'bank_account_name' => 'Ruach School',
        'bank_account_number' => '0000000000',
        'paystack_public_key' => null,
        'paystack_secret_key' => null,
        'youtube_enabled' => false,
        'youtube_client_id' => null,
        'youtube_client_secret' => null,
        'youtube_refresh_token' => null,
        'class_day' => 'Saturday',
        'class_time' => '6:30 AM – 12:00 PM',
        'contact_email' => 'info@ruachschool.org',
        'contact_phone' => '+234 703 235 7745, +234 818 043 3225',
        'contact_address' => 'Goshen, Kilometer 14 Nwaniba Road (Ekamba Nsukara), Uyo, Akwa Ibom State, Nigeria',
    ];

    public static function get(string $key, mixed $default = null): mixed
    {
        $all = Cache::rememberForever('settings.all', fn () => static::pluck('value', 'key')->all());
        if (array_key_exists($key, $all)) {
            return is_array($all[$key]) && array_key_exists('v', $all[$key]) ? $all[$key]['v'] : $all[$key];
        }
        return $default ?? (self::DEFAULTS[$key] ?? null);
    }

    public static function put(string $key, mixed $value): void
    {
        static::updateOrCreate(['key' => $key], ['value' => ['v' => $value]]);
        Cache::forget('settings.all');
    }

    public static function allResolved(): array
    {
        $out = [];
        foreach (array_keys(self::DEFAULTS) as $k) $out[$k] = static::get($k);
        return $out;
    }
}
