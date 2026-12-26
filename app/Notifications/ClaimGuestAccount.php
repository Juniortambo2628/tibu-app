<?php

declare(strict_types=1);

namespace App\Notifications;

use App\Support\FacilityBranding;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent when someone registers with the address of a guest booking: the link
 * that lets the address's owner, and nobody else, take over that account.
 */
class ClaimGuestAccount extends Notification
{
    public function __construct(private readonly string $token) {}

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $clinic = FacilityBranding::name();
        $minutes = (int) config('auth.passwords.'.config('auth.defaults.passwords').'.expire');

        return (new MailMessage)
            ->subject("Finish setting up your {$clinic} account")
            ->line("You have booked with {$clinic} before, so you already have an account. Choose a password to start using it.")
            ->action('Choose a password', route('password.reset', [
                'token' => $this->token,
                'email' => $notifiable->getEmailForPasswordReset(),
            ]))
            ->line("The link works for {$minutes} minutes.")
            ->line('If you didn\'t ask for this, ignore this email. Nothing has changed.');
    }
}
