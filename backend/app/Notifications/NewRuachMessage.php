<?php

namespace App\Notifications;

use App\Models\Message;
use Illuminate\Notifications\Notification;

class NewRuachMessage extends Notification
{
    public function __construct(public Message $message) {}

    public function via(object $notifiable): array { return \App\Support\Feature::on('notifications_inapp') ? ['database'] : []; }

    public function toArray(object $notifiable): array
    {
        $m = $this->message;
        return ['kind' => 'message', 'message_id' => $m->id, 'message_kind' => $m->kind,
            'actor' => $m->sender ? ['id' => $m->sender->id, 'name' => $m->sender->name] : null,
            'text' => "New {$m->kind_label}: {$m->title}", 'excerpt' => mb_strimwidth((string) $m->body, 0, 120, '…')];
    }
}
