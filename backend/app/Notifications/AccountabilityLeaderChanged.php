<?php

namespace App\Notifications;

use App\Models\AccountabilityGroup;
use Illuminate\Notifications\Notification;

class AccountabilityLeaderChanged extends Notification
{
    public function __construct(public AccountabilityGroup $ag, public bool $youLead) {}

    public function via(object $notifiable): array { return \App\Support\Feature::on('notifications_inapp') ? ['database'] : []; }

    public function toArray(object $notifiable): array
    {
        $leader = $this->ag->leader?->name ?? 'a new leader';
        return [
            'kind' => 'accountability',
            'text' => $this->youLead
                ? "You are now the accountability leader of {$this->ag->name} for the next 4 weeks. Reach out, connect and pray together."
                : "$leader is now the leader of your {$this->ag->name}",
            'excerpt' => null,
        ];
    }
}
