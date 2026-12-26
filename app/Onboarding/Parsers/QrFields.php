<?php

declare(strict_types=1);

namespace App\Onboarding\Parsers;

use Carbon\CarbonImmutable;
use Throwable;

/**
 * Fields from a document's QR codes (Onboarding v2, phase 4 step 2; payloads
 * per addendum §1, §2 and §6). They are stored beside the printed values as
 * qr_*, never in their place: the phase 6 cross-checks compare the two.
 *
 * A decoded QR is exact, so its fields have confidence 1. Payloads are
 * lookup links or plain text, not signatures; they show the code was made
 * for this document, not that the document is genuine.
 */
final class QrFields
{
    /** The KMPDC portal the licence QR links to. */
    public const KMPDC_HOSTS = ['osp.medicalboard.co.ke', 'kmpdc.go.ke'];

    /** @param  list<string>  $payloads */
    public static function read(string $type, array $payloads): ParseResult
    {
        $result = new ParseResult;
        if ($payloads === []) {
            return $result;
        }

        $payload = match ($type) {
            'kmpdc_licence' => self::first($payloads, fn ($p) => self::kmpdcLink($p) !== null),
            'odpc_cert' => self::first($payloads, fn ($p) => str_contains($p, 'Expiry Date')),
            'county_permit' => self::first($payloads, fn ($p) => self::permitNumber($p) !== null),
            default => null,
        } ?? $payloads[0];

        $result->set('qr_payload', $payload, 1.0);

        match ($type) {
            'kmpdc_licence' => self::kmpdc($result, $payload),
            'odpc_cert' => self::odpc($result, $payload),
            'county_permit' => $result->set('qr_number', self::permitNumber($payload), 1.0),
            default => null,
        };

        return $result;
    }

    /** http://osp.medicalboard.co.ke/auth?type=facility_licence&id=<32 hex> */
    private static function kmpdc(ParseResult $result, string $payload): void
    {
        $link = self::kmpdcLink($payload);
        if (! $link) {
            return;
        }
        $result->set('qr_host', $link['host'], 1.0);
        $result->set('qr_type', $link['type'], 1.0);
        // The payment receipt carries the same link with type=facility_receipt.
        if ($link['type'] === 'facility_receipt') {
            $result->wrongDocument = KmpdcLicenceParser::PAYMENT_RECEIPT;
        }
    }

    /** @return array{host: string, type: ?string}|null */
    private static function kmpdcLink(string $payload): ?array
    {
        $parts = parse_url(trim($payload));
        $host = strtolower($parts['host'] ?? '');
        if ($host === '' || ! str_contains($host, 'medicalboard') && ! str_contains($host, 'kmpdc')) {
            return null;
        }
        parse_str($parts['query'] ?? '', $query);

        return ['host' => $host, 'type' => is_string($query['type'] ?? null) ? $query['type'] : null];
    }

    /** Name - X, Expiry Date - Thursday, August 26, 2027, Issue No - AppNo12345, Category - Data Controller */
    private static function odpc(ParseResult $result, string $payload): void
    {
        if (preg_match('/Name\s*-\s*(.+?),\s*Expiry Date\s*-\s*(.+?),\s*Issue No\s*-\s*(.+?),\s*Category\s*-\s*(.+)$/is', trim($payload), $m)) {
            $result->set('qr_name', trim($m[1]), 1.0);
            $result->set('qr_expiry', self::date($m[2]), 1.0);
            $result->set('qr_issue_no', trim($m[3]), 1.0);
            $result->set('qr_category', trim($m[4]), 1.0);
        }
    }

    /**
     * The Nairobi permit's QR, in each generation: an e-verify link
     * (…/everify/UBP012345), a text block ("Permit Number: SBP-2A0123B4"), or
     * the bare business number.
     */
    private static function permitNumber(string $payload): ?string
    {
        $payload = trim($payload);
        if (preg_match('#/everify/([A-Z0-9-]+)#i', $payload, $m)
            || preg_match('/Permit Number:\s*([A-Z0-9-]+)/i', $payload, $m)
            || preg_match('/^([A-Z0-9-]{5,20})$/i', $payload, $m)) {
            return strtoupper($m[1]);
        }

        return null;
    }

    private static function date(string $text): ?string
    {
        try {
            return CarbonImmutable::parse(trim($text))->toDateString();
        } catch (Throwable) {
            return null;
        }
    }

    /** @param  list<string>  $payloads */
    private static function first(array $payloads, callable $match): ?string
    {
        foreach ($payloads as $payload) {
            if ($match($payload)) {
                return $payload;
            }
        }

        return null;
    }
}
