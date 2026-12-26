<?php

declare(strict_types=1);

namespace App\Mail\Onboarding;

use App\Models\FacilityRequest;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** Tells the facility what to fix before it can be verified (phase 5). */
class ChangesRequested extends Mailable
{
    /** @param list<array{label: string, reason: string}> $rejected */
    public function __construct(public FacilityRequest $request, public array $rejected, public string $url) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Action needed to verify '.$this->request->facility_name.' on Tibu');
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.onboarding.changes-requested');
    }
}
