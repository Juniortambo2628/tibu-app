<?php

declare(strict_types=1);

namespace App\Interop\Sms;

interface SmsSender
{
    /**
     * Send a text message to an E.164 phone number (e.g. +254712345678).
     *
     * @throws SmsFailed when the provider rejects or cannot be reached
     */
    public function send(string $to, string $message): void;
}
