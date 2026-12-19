<?php

namespace App\Services;

use App\Jobs\DeliverMessage;
use App\Models\Message;
use App\Models\MessageRecipient;
use App\Support\Feature;

class MessageService
{
    /** Channels allowed right now: what the sender picked, minus what the Super Admin has switched off. */
    public static function allowedChannels(array $picked): array
    {
        $on = ['inapp' => true, 'email' => Feature::on('channel_email'), 'sms' => Feature::on('channel_sms'), 'whatsapp' => Feature::on('channel_whatsapp')];
        return array_values(array_filter(array_unique(array_merge(['inapp'], $picked)), fn ($c) => $on[$c] ?? false));
    }

    /** Build the recipient list and queue delivery. The inbox copy always exists; other channels go out from the queue. */
    public function send(Message $m): Message
    {
        $ids = $m->audienceQuery()->pluck('users.id');
        $now = now();
        foreach ($ids->chunk(500) as $chunk) {
            MessageRecipient::insertOrIgnore($chunk->map(fn ($id) => ['message_id' => $m->id, 'user_id' => $id])->all());
        }
        $m->update(['recipients_count' => $ids->count(), 'status' => 'sending', 'sent_at' => $now]);
        DeliverMessage::dispatch($m->id);
        return $m->fresh();
    }

    /** Messages whose scheduled time has come (run every minute by the scheduler). */
    public function sendDue(): int
    {
        $due = Message::where('status', 'scheduled')->where('scheduled_for', '<=', now())->get();
        foreach ($due as $m) $this->send($m);
        return $due->count();
    }
}
