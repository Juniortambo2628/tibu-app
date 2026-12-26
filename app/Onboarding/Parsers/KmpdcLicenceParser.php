<?php

declare(strict_types=1);

namespace App\Onboarding\Parsers;

/**
 * KMPDC annual health institution licence, 2019 layout (addendum §1). Also
 * spots a KMPDC *payment confirmation* uploaded into the licence slot.
 */
final class KmpdcLicenceParser extends Parser
{
    public const PAYMENT_RECEIPT = 'This is a KMPDC payment receipt, not the licence. Upload the licence itself (it says "Licence to operate").';

    public function parse(string $text): ParseResult
    {
        $result = new ParseResult;
        $lines = $this->lines($text);

        if (preg_match('/Payment\s+Confirm/i', $text) && preg_match('/not\s+serve\s+as\s+a\b/i', $text)) {
            $result->wrongDocument = self::PAYMENT_RECEIPT;
            // Its Registration No. still helps the cross-checks.
            if (preg_match('/\b(\d{5,7})\b/', implode("\n", array_slice($lines, (int) $this->find($lines, '/Registration\s+No/i'))), $m)) {
                $result->set('registration_no', $m[1], 0.6);
            }

            return $result;
        }

        $issue = Dates::parse($this->near($lines, '/Issue\s+Date/i', '/(\d{1,2}[-\/]\d{1,2}[-\/]\d{4})/', 0));
        $result->set('issue_date', $issue?->toDateString(), 0.9);

        // "No. 39609" sits on the same line as the issue date, top right.
        if (preg_match('/Issue\s+Date\S*\s+\S+\s+\D{0,4}(\d{4,6})\b/i', $text, $m)) {
            $result->set('licence_serial', $m[1], 0.8);
        }

        if (preg_match('/LICEN[CS]E\s+TO\s+OPERATE\s+AS\s+A\s+([A-Z]+)\s+MEDICAL/i', $text, $m)) {
            $result->set('ownership_class', strtoupper($m[1]), 0.9);
        }

        // The name and RegNo are printed above their captions ("Institution Name", "RegNo").
        $caption = $this->find($lines, '/Institution\s+\S*ame|Reg\s*No|Regio/i');
        if ($caption !== null && $caption > 0) {
            // OCR sometimes puts a line of noise between the values and their captions.
            foreach (array_reverse(array_slice($lines, max(0, $caption - 2), min(2, $caption))) as $above) {
                if (preg_match('/^(.*?)\s*\b(\d{5,7})\b\s*$/', $above, $m)) {
                    $result->set('registration_no', $m[2], 0.8);
                    $result->set('institution_name', $this->name($m[1]), 0.5);
                    break;
                }
            }
            // The postal address is the next line starting with P.O.
            for ($i = $caption + 1; $i < min($caption + 3, count($lines)); $i++) {
                if (preg_match('/^P\.?\s*O[.,]?\s*BOX/i', $lines[$i])) {
                    $result->set('postal_address', $this->name($lines[$i]), 0.6);
                    break;
                }
            }
        }

        $result->set('facility_type', $this->name($this->near($lines, '/To\s+Operate\s+As\s+a:?\s*$/i', '/^([A-Z][A-Z \/&-]{3,})$/', 1)), 0.8);

        if (preg_match('/\bLEVEL\s*([2-6])\s*([AB])?\b/i', implode("\n", $lines), $m)) {
            $result->set('level', $m[1].strtoupper($m[2] ?? ''), 0.85);
        }

        $result->set('county', $this->name($this->near($lines, '/Authorised\s+County/i', '/^([A-Z][A-Z \'-]{2,})$/', 1)), 0.85);

        if (preg_match('/Maxim\w*\s+number\s+of\s+In-?\s*patients\s*(\d{1,4})/i', $text, $m)) {
            $result->set('max_inpatients', (int) $m[1], 0.6);
        }

        $expiry = Dates::endOfMonth($this->near($lines, '/Expire\s+on\s+the\s+Last\s+Day\s+of/i', '/([A-Za-z]+\s+\d{4})/', 0));
        $result->expiresOn = $expiry;
        $result->set('expiry', $expiry?->toDateString(), 0.9);

        $from = Dates::parse($this->near($lines, '/Dated\s+This/i', '/Dated\s+This\s+(.*)$/i', 0) ?? '');
        if (! $from && preg_match('/Dated\s+This\s+(.*)$/mi', $text, $m)) {
            $from = Dates::parse($m[1]);
        }
        $result->set('valid_from', $from?->toDateString(), 0.8);
        $result->set('mfl_code', $this->mfl($text), 0.8);

        return $result;
    }
}
