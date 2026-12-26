<?php

declare(strict_types=1);

namespace App\Mail\Onboarding;

use App\Models\FacilityRequest;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** Tells the facility it is verified and everything is open (phase 5). */
class FacilityVerified extends Mailable
{
    public function __construct(public FacilityRequest $request, public string $url) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: $this->request->facility_name.' is verified on Tibu');
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.onboarding.facility-verified');
    }
}
