<?php

namespace App\Mail;

use App\Models\Message;
use App\Models\User;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class RuachMessageMail extends Mailable
{
    public function __construct(public Message $m, public User $user) {}

    public function envelope(): Envelope
    {
        $prefix = match ($this->m->kind) { 'prayer' => '🙏 Prayer intention', 'flyer' => 'New flyer', 'form' => 'Please fill', default => 'Announcement' };
        return new Envelope(subject: "$prefix: {$this->m->title}");
    }

    public function content(): Content
    {
        return new Content(view: 'mail.ruach-message', with: ['m' => $this->m, 'user' => $this->user, 'link' => $this->m->link()]);
    }
}
