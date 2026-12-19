<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

/**
 * Timed jobs for hosting without a cron job (WEB_TICK=true, set by the setup page).
 *
 * At most once a minute, after a visitor's page has been sent, it runs the same work the scheduler
 * would: scheduled messages, the Covenant time poll, queued emails/SMS/WhatsApp, and catches up on
 * the daily accountability rotation and the Saturday birthday post. As soon as a real cron job runs
 * `schedule:run`, this stands aside.
 */
class WebTick
{
    public function handle(Request $request, Closure $next): Response
    {
        return $next($request);
    }

    public function terminate(Request $request, Response $response): void
    {
        if (! config('ruach.web_tick') || app()->runningInConsole()) return;
        if (Cache::get('ruach:cron-seen')) return;            // a real cron job is running the scheduler
        if (! Cache::add('ruach:web-tick', 1, 55)) return;    // someone else ran it in the last minute

        try {
            @set_time_limit(90);
            $now = now();
            $once = function (string $key, bool $due, string $command) use ($now) {
                if ($due && Cache::add("ruach:ran:$key:".$now->toDateString(), 1, 86400 * 2)) Artisan::call($command);
            };
            $once('rotate', $now->format('H:i') >= '05:00', 'ruach:rotate-accountability');
            $once('absence', $now->format('H:i') >= '15:00', 'ruach:absence-alerts');
            $once('reasons', $now->format('H:i') >= '16:00', 'ruach:reason-reminders');
            $once('birthdays', $now->isSaturday() && $now->format('H:i') >= '06:00', 'ruach:birthdays');
            Artisan::call('ruach:send-scheduled');
            Artisan::call('ruach:covenant-poll');
            Artisan::call('queue:work', ['--stop-when-empty' => true, '--max-time' => 25, '--tries' => 3]);
        } catch (Throwable $e) {
            report($e);
        }
    }
}
