<?php

namespace App\Notifications;

use App\Support\FacilityBranding;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class SystemNotification extends Notification implements ShouldQueue
{
    use Queueable;

    protected $data;

    protected $module;

    // Not a constructor property: alerts already queued don't have it.
    protected bool $byEmail = true;

    /**
     * Create a new notification instance.
     */
    public function __construct($module, $data, bool $byEmail = true)
    {
        $this->byEmail = $byEmail;
        $this->module = $module;
        $this->data = $data;
    }

    /**
     * Get the notification's delivery channels.
     *
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        $channels = ['database'];

        if ($this->byEmail && $notifiable->email) {
            $channels[] = 'mail';
        }

        return $channels;
    }

    /**
     * Get the mail representation of the notification.
     */
    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject($this->data['subject'] ?? FacilityBranding::name().' notification')
            ->line($this->data['message'] ?? 'You have a new activity in '.$this->module)
            ->action('Open in '.FacilityBranding::name(), isset($this->data['url']) ? url($this->data['url']) : route('dashboard'))
            ->line('Thank you for using our application!');
    }

    /**
     * Get the array representation of the notification.
     *
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        return array_merge($this->data, [
            'module' => $this->module,
        ]);
    }
}
