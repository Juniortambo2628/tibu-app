<?php

declare(strict_types=1);

namespace App\Mail\Onboarding;

use App\Models\FacilityRequest;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** Sent to the control-plane superadmins: a facility has submitted its documents for review. */
class DocumentsSubmitted extends Mailable
{
    public function __construct(public FacilityRequest $request) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Documents ready for review: '.$this->request->facility_name);
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.onboarding.documents-submitted', with: [
            'reviewUrl' => route('control.requests.show', $this->request),
        ]);
    }
}
