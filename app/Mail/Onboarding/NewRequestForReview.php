<?php

declare(strict_types=1);

namespace App\Mail\Onboarding;

use App\Models\FacilityRequest;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** Sent to the control-plane superadmins: a new request is waiting for review. */
class NewRequestForReview extends Mailable
{
    public function __construct(public FacilityRequest $request) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'New facility request: '.$this->request->facility_name);
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.onboarding.new-request-for-review', with: [
            'reviewUrl' => route('control.requests.show', $this->request),
        ]);
    }
}
