<?php

namespace App\Notifications;

use App\Models\User;
use Illuminate\Notifications\Notification;

/** In-app notice about new group audio or a new quiz. */
class GroupActivity extends Notification
{
    public function __construct(public string $kind, public string $text, public ?User $actor = null, public ?int $refId = null) {}

    public function via(object $notifiable): array { return \App\Support\Feature::on('notifications_inapp') ? ['database'] : []; }

    public function toArray(object $notifiable): array
    {
        return ['kind' => $this->kind, 'text' => $this->text, 'actor' => $this->actor ? ['id' => $this->actor->id, 'name' => $this->actor->name] : null, 'ref_id' => $this->refId];
    }
}
