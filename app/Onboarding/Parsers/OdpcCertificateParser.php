<?php

declare(strict_types=1);

namespace App\Onboarding\Parsers;

/** ODPC certificate of registration as a data controller or processor (addendum §2). */
final class OdpcCertificateParser extends Parser
{
    public function parse(string $text): ParseResult
    {
        $result = new ParseResult;
        $lines = $this->lines($text);

        // "Serial N0.:" is printed with a zero, read as O or 0.
        if (preg_match('/Serial\s+N[O0o]\.?:?\s*(\d{3,7})\b/', $text, $m)) {
            $result->set('serial_no', $m[1], 0.85);
        }

        $start = $this->find($lines, '/awarded\s+to/i');
        $stop = $this->find($lines, '/^Identification/i', (int) $start);
        if ($start !== null && $stop !== null && $stop > $start) {
            $result->set('organisation_name', $this->name(implode(' ', array_slice($lines, $start + 1, $stop - $start - 1))), 0.85);
        }

        $id = $this->near($lines, '/^Identification/i', '/\b([0-9A-Z]{3}-[0-9A-Z]{4}-[0-9A-Z]{4})\b/', 2);
        $result->set('odpc_id', $id, 0.85);

        if (preg_match('/Data\s+(Controller|Processor)/i', $text, $m)) {
            $result->set('role', 'Data '.ucfirst(strtolower($m[1])), 0.9);
        }
        if (preg_match('/period\s+of\s+\w+\s*\((\d+)\)\s*years/i', $text, $m)) {
            $result->set('term_years', (int) $m[1], 0.9);
        }
        if (preg_match('/Valid\s+from\s+(\S+)\s+to\s+(\S+)/i', $text, $m)) {
            $from = Dates::parse($m[1]);
            $to = Dates::parse($m[2]);
            $result->set('valid_from', $from?->toDateString(), 0.9);
            $result->set('valid_to', $to?->toDateString(), 0.9);
            $result->expiresOn = $to;
        }
        if (preg_match('/Place\s+of\s+Issuance:?\s*([A-Za-z ]+)/i', $text, $m)) {
            $result->set('place_of_issue', $this->name($m[1]), 0.8);
        }

        return $result;
    }
}
