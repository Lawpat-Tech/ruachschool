<?php

namespace App\Mail;

use App\Models\Registration;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Support\Collection;

class JuniorRegistrationConfirmedMail extends Mailable
{
    use Queueable;

    public function __construct(public Registration $registration, public Collection $children) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Ruach Junior — registration confirmed');
    }

    public function content(): Content
    {
        return new Content(view: 'mail.junior-registration-confirmed');
    }
}
