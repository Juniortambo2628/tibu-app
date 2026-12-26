<?php

declare(strict_types=1);

namespace App\Interop\Sms;

use Illuminate\Support\Facades\Http;
use Throwable;

/**
 * Africa's Talking bulk SMS (https://developers.africastalking.com).
 * Username "sandbox" uses their test API, which delivers to the simulator.
 */
class AfricasTalkingSmsSender implements SmsSender
{
    public function __construct(
        private readonly string $username,
        private readonly string $apiKey,
        private readonly ?string $from = null,
    ) {}

    public function send(string $to, string $message): void
    {
        $url = $this->username === 'sandbox'
            ? 'https://api.sandbox.africastalking.com/version1/messaging'
            : 'https://api.africastalking.com/version1/messaging';

        try {
            $response = Http::asForm()
                ->acceptJson()
                ->withHeaders(['apiKey' => $this->apiKey])
                ->timeout(15)
                ->post($url, array_filter([
                    'username' => $this->username,
                    'to' => $to,
                    'message' => $message,
                    'from' => $this->from,
                ]));
        } catch (Throwable $e) {
            throw new SmsFailed('SMS provider unreachable: '.$e->getMessage(), previous: $e);
        }

        $recipient = $response->json('SMSMessageData.Recipients.0');

        if (! $response->successful() || ! in_array($recipient['status'] ?? null, ['Success', 'Sent', 'Queued'], true)) {
            throw new SmsFailed('SMS not accepted: '.($recipient['status'] ?? $response->status()));
        }
    }
}
