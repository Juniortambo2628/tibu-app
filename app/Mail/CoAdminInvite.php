<?php

declare(strict_types=1);

namespace App\Mail;

use App\Models\User;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** Invites a co-administrator to a facility; the link lets them choose a password. */
class CoAdminInvite extends Mailable
{
    public function __construct(
        public User $invitee,
        public User $inviter,
        public string $facilityName,
        public string $url,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: "You're invited to manage {$this->facilityName} on Tibu");
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.co-admin-invite', with: [
            'minutes' => config('auth.passwords.'.config('auth.defaults.passwords').'.expire', 60),
        ]);
    }
}
