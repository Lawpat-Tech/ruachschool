<?php

namespace App\Jobs;

use App\Mail\RuachMessageMail;
use App\Models\Message;
use App\Models\MessageRecipient;
use App\Notifications\NewRuachMessage;
use App\Services\Channels\SmsSender;
use App\Services\Channels\WhatsAppSender;
use App\Support\Feature;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

/** Sends one Ruach message to every recipient on its channels: bell notification, email, SMS, WhatsApp. */
class DeliverMessage implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable;

    public int $timeout = 3600;
    public int $tries = 1;

    public function __construct(public int $messageId) {}

    public function handle(SmsSender $sms, WhatsAppSender $wa): void
    {
        $m = Message::with('sender:id,name')->find($this->messageId);
        if (! $m) return;
        // Respect switches as they are now, at sending time.
        $channels = array_intersect($m->channels ?? [], \App\Services\MessageService::allowedChannels($m->channels ?? []));
        $inapp = Feature::on('notifications_inapp');
        $counts = array_fill_keys(['inapp', 'email', 'sms', 'whatsapp'], ['sent' => 0, 'failed' => 0, 'skipped' => 0]);
        $link = $m->link();
        $smsText = mb_strimwidth("Ruach School: {$m->kind_label} — {$m->title}. ", 0, 110, '… ')."Open: $link";

        MessageRecipient::where('message_id', $m->id)->whereNull('status')->with('user')->chunkById(200, function ($rows) use ($m, $channels, $inapp, &$counts, $sms, $wa, $link, $smsText) {
            foreach ($rows as $r) {
                $u = $r->user; $st = [];
                if (! $u) continue;
                if ($inapp) { $u->notify(new NewRuachMessage($m)); $st['inapp'] = 'sent'; $counts['inapp']['sent']++; }
                foreach (['email', 'sms', 'whatsapp'] as $ch) {
                    if (! in_array($ch, $channels)) continue;
                    $to = match ($ch) { 'email' => $u->email, 'sms' => $u->phone, 'whatsapp' => $u->whatsapp ?: $u->phone };
                    if (! $to) { $st[$ch] = 'skipped'; $counts[$ch]['skipped']++; continue; }
                    try {
                        $ok = match ($ch) {
                            'email' => (bool) Mail::to($to)->send(new RuachMessageMail($m, $u)) || true,
                            'sms' => $sms->send($to, $smsText),
                            'whatsapp' => $wa->send($to, $m->title, (string) $m->body, $link, $m->flyer_url),
                        };
                    } catch (\Throwable $e) {
                        Log::warning("Message {$m->id} $ch to user {$u->id} failed: ".$e->getMessage());
                        $ok = false;
                    }
                    $st[$ch] = $ok ? 'sent' : 'failed';
                    $counts[$ch][$ok ? 'sent' : 'failed']++;
                }
                $r->update(['status' => $st]);
            }
        });
        $m->update(['delivery' => $counts, 'status' => 'sent']);
    }
}
