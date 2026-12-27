<?php

declare(strict_types=1);

namespace App\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** Backups have failed or stopped: sent daily to superadmins until fixed. */
class BackupsNeedAttention extends Mailable
{
    /** @param list<string> $failures */
    public function __construct(public array $failures) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Tibu backups need attention');
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.backups-need-attention');
    }
}
