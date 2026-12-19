<?php

namespace App\Notifications;

use App\Models\InvolvementRequest;
use Illuminate\Notifications\Notification;

class InvolvementUpdated extends Notification
{
    public function __construct(public InvolvementRequest $request) {}

    public function via(object $notifiable): array { return \App\Support\Feature::on('notifications_inapp') ? ['database'] : []; }

    public function toArray(object $notifiable): array
    {
        $label = InvolvementRequest::LABELS[$this->request->type] ?? $this->request->type;
        $text = match ($this->request->status) {
            'accepted' => $this->request->type === 'baptism' ? 'Your baptism request has been accepted' : "Welcome to $label! Your application was accepted",
            'completed' => $this->request->type === 'baptism' ? 'Your baptism has been recorded. Glory to God!' : "Your $label application was completed",
            'declined' => "Your $label request was not taken forward this time",
            default => "Your $label request was updated",
        };
        return ['kind' => 'involvement', 'text' => $text, 'type' => $this->request->type, 'status' => $this->request->status, 'excerpt' => $this->request->admin_note];
    }
}
