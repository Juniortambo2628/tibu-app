<?php

declare(strict_types=1);

namespace App\Onboarding\Parsers;

use Carbon\CarbonImmutable;

/**
 * What a parser read from one document: each field with its confidence (0-1),
 * plus the expiry date, and a reason when the file is the wrong document.
 */
final class ParseResult
{
    /** @var array<string, array{value: mixed, confidence: float}> */
    public array $fields = [];

    public ?CarbonImmutable $expiresOn = null;

    /** Set when the upload is clearly not this document (e.g. a payment receipt). */
    public ?string $wrongDocument = null;

    /** True for types without a confirmed parser: the reviewer types the values. */
    public bool $manual = false;

    public function set(string $field, mixed $value, float $confidence = 0.9): self
    {
        if ($value !== null && $value !== '' && $value !== []) {
            $this->fields[$field] = ['value' => $value, 'confidence' => round($confidence, 2)];
        }

        return $this;
    }

    public function value(string $field): mixed
    {
        return $this->fields[$field]['value'] ?? null;
    }

    public function toArray(): array
    {
        return [
            'fields' => $this->fields,
            'expires_on' => $this->expiresOn?->toDateString(),
            'wrong_document' => $this->wrongDocument,
            'manual' => $this->manual,
        ];
    }
}
