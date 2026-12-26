<?php

declare(strict_types=1);

namespace App\Mail\Onboarding;

use App\Models\FacilityDocument;
use App\Models\FacilityRequest;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** A document is about to expire, or has (phase 7). */
class DocumentExpiring extends Mailable
{
    public function __construct(
        public FacilityRequest $request,
        public FacilityDocument $document,
        public string $label,
        public bool $expired,
        public string $url,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: $this->expired
            ? "{$this->label} has expired: please upload the renewed one"
            : "{$this->label} expires on {$this->document->expires_on->format('j M Y')}");
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.onboarding.document-expiring');
    }
}
