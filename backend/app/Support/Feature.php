<?php

namespace App\Support;

use App\Models\Setting;

/**
 * Optional parts of Ruach School that the Super Admin can switch on or off (Admin → Settings → Features).
 * Stored together in the "features" setting; anything not saved yet uses its default.
 */
class Feature
{
    /** key => [label, section, default, description] */
    public const ALL = [
        // Notifications & channels
        'notifications_inapp' => ['In-app notifications (bell)', 'Notifications & channels', true, 'Likes, comments, mentions and messages under the bell.'],
        'channel_email' => ['Email', 'Notifications & channels', true, 'Send Ruach messages and notices by email.'],
        'channel_sms' => ['SMS text messages', 'Notifications & channels', false, 'Needs an SMS provider below.'],
        'channel_whatsapp' => ['WhatsApp messages', 'Notifications & channels', false, 'Needs a WhatsApp provider below.'],
        // Messages
        'pastor_messages' => ['Group pastors can send messages', 'Messages', true, 'Announcements, prayer intentions and flyers to their group.'],
        'office_messages' => ['Office can send messages to all students', 'Messages', true, 'Announcements, prayer intentions, flyers and form links.'],
        // Community
        'community' => ['Community', 'Community', true, 'Intake communities and the social feed.'],
        'fellows_community' => ['Ruach Fellows community', 'Community', true, 'Community for graduates and Ruach ministers.'],
        'mentions' => ['@mentions', 'Community', true, 'Mention people in posts and comments.'],
        'birthdays' => ['Upcoming birthdays', 'Community', true, 'Show upcoming birthdays in communities and groups.'],
        'birthday_posts' => ['Saturday birthday celebration posts', 'Community', true, 'Each Saturday, post the week\'s celebrants with their pictures.'],
        // Groups & programme
        'group_auto_assign' => ['Place new students in groups automatically', 'Groups & programme', true, 'On registration, into the least-full group.'],
        'accountability' => ['Accountability groups', 'Groups & programme', true, 'Groups of about 5 with an accountability leader.'],
        'accountability_rotation' => ['Change accountability leaders every 4 weeks', 'Groups & programme', true, 'Automatic rotation.'],
        'pastor_audio' => ['Group pastors can upload audio (MP3)', 'Groups & programme', true, 'Visible to their group members.'],
        'quizzes' => ['Quizzes', 'Groups & programme', true, 'Student quizzes and accountability group quizzes.'],
        'pastor_quizzes' => ['Group pastors can create quizzes', 'Groups & programme', true, 'For their own group.'],
        // Attendance, collectibles & giving
        'attendance_register' => ['Attendance register', 'Attendance & giving', true, 'Group pastors mark present, late or absent each meeting day.'],
        'collectibles' => ['Collectibles (ID card, file, jotter)', 'Attendance & giving', true, 'Group pastors tick what each student has collected.'],
        'covenant_poll' => ['Daily Covenant time poll', 'Attendance & giving', true, 'Each day students say whether they observed their Covenant time the day before.'],
        'monthly_seed' => ['Monthly seed', 'Attendance & giving', true, 'Students give their monthly seed online or by transfer.'],
        'prophet_offering' => ['Prophet offering', 'Attendance & giving', false, 'Admins can also switch this on and off.'],
        // Get involved
        'seraph' => ['Ruach Seraph applications', 'Get involved', true, 'Music ministry.'],
        'volunteer' => ['Ruach Volunteer applications', 'Get involved', true, 'The Ruach workforce.'],
        'baptism' => ['Baptism requests', 'Get involved', true, 'After Alpha Camp.'],
        'minister_applications' => ['Ruach minister applications', 'Get involved', true, 'Students apply to become Ruach ministers.'],
        'minister_must_be_student' => ['Ruach ministers must have been students', 'Get involved', true, 'New pastor accounts must be existing student accounts.'],
        // Registration & profile
        'junior_registration' => ['Ruach Junior registration', 'Registration & profile', true, 'Children aged 9–20.'],
        'registration_open' => ['Online registration', 'Registration & profile', true, 'The public application form.'],
        'profile_photos' => ['Profile photos', 'Registration & profile', true, 'Up to 4 photos on each profile.'],
        'testimonies' => ['Testimonies', 'Registration & profile', true, 'Students submit testimonies.'],
    ];

    public static function all(): array
    {
        $saved = (array) (Setting::get('features') ?? []);
        $out = [];
        foreach (self::ALL as $k => [, , $default]) $out[$k] = array_key_exists($k, $saved) ? (bool) $saved[$k] : $default;
        return $out;
    }

    public static function on(string $key): bool
    {
        return self::all()[$key] ?? false;
    }

    public static function set(array $values): array
    {
        $current = self::all();
        foreach ($values as $k => $v) if (array_key_exists($k, self::ALL)) $current[$k] = (bool) $v;
        Setting::put('features', $current);
        return $current;
    }

    public static function describe(): array
    {
        $vals = self::all();
        return collect(self::ALL)->map(fn ($d, $k) => ['key' => $k, 'label' => $d[0], 'section' => $d[1], 'description' => $d[3], 'enabled' => $vals[$k]])->values()->all();
    }
}
