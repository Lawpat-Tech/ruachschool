<?php

namespace App\Mail;

use App\Models\Registration;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class RegistrationConfirmedMail extends Mailable
{
    use Queueable;

    public function __construct(public Registration $registration, public string $matricNo, public ?string $groupName = null) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Welcome to Ruach School of Supernatural Encounters — registration confirmed');
    }

    public function content(): Content
    {
        return new Content(view: 'mail.registration-confirmed');
    }
}
