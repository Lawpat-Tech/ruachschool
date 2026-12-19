<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Accountability leaders change every 4 weeks.
Artisan::command('ruach:rotate-accountability', function (\App\Services\AccountabilityService $s) {
    $this->info($s->rotateDue().' accountability group(s) rotated.');
})->purpose('Pass accountability leadership on after 4 weeks');
\Illuminate\Support\Facades\Schedule::command('ruach:rotate-accountability')->dailyAt('05:00');

// Scheduled Ruach messages (e.g. a week of camp prayer intentions loaded ahead).
Artisan::command('ruach:send-scheduled', function () {
    $this->info(app(\App\Services\MessageService::class)->sendDue().' message(s) sent.');
})->purpose('Send scheduled messages whose time has come');
Schedule::command('ruach:send-scheduled')->everyMinute()->withoutOverlapping();

// Saturday birthday celebration posts in each community.
Artisan::command('ruach:birthdays', function () {
    if (! \App\Support\Feature::on('birthdays') || ! \App\Support\Feature::on('birthday_posts')) return $this->info('Birthday posts are turned off.');
    $this->info(app(\App\Services\BirthdayService::class)->postAll().' celebration post(s).');
})->purpose('Post this week\'s birthday celebrants in each community');
Schedule::command('ruach:birthdays')->saturdays()->at('06:00');

// Email, SMS and WhatsApp go out from the queue. On hosting without a long-running worker this drains it each minute.
Schedule::command('queue:work --stop-when-empty --max-time=55')->everyMinute()->withoutOverlapping();

// Daily Covenant time poll, opened at the time set in Settings (6 AM by default).
Artisan::command('ruach:covenant-poll', function () {
    $p = app(\App\Services\CovenantPollService::class)->open();
    $this->info($p ? "Poll {$p->date} open." : 'The Covenant time poll is turned off.');
})->purpose('Open today\'s Covenant time poll and notify students');
Schedule::command('ruach:covenant-poll')->everyMinute()
    ->when(fn () => now()->format('H:i') >= (string) (\App\Models\Setting::get('covenant_poll_time') ?: '06:00')
        && ! \App\Models\CovenantPoll::where('date', today()->toDateString())->exists());

// Tells the web fallback (App\Http\Middleware\WebTick) that a real cron job is running the scheduler.
Schedule::call(fn () => \Illuminate\Support\Facades\Cache::put('ruach:cron-seen', true, 300))->everyMinute()->name('ruach:cron-heartbeat');

// Tell group pastors about students who missed the last 4 meetings in a row (number in Settings).
Artisan::command('ruach:absence-alerts', function () {
    $this->info(app(\App\Services\StudentService::class)->sendAbsenceAlerts().' alert(s) sent.');
})->purpose('Alert group pastors about students missing meetings in a row');
Schedule::command('ruach:absence-alerts')->dailyAt('15:00');

Artisan::command('ruach:reason-reminders', function () {
    $n = app(\App\Services\ReasonService::class)->sendCampReminders();
    $this->info("Reminded {$n} student(s) to give reasons for camp absence or lateness.");
})->purpose('Remind students to explain camp absences and lateness');
Schedule::command('ruach:reason-reminders')->dailyAt('16:00');
