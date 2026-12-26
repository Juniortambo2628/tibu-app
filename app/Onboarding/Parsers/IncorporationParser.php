<?php

declare(strict_types=1);

namespace App\Onboarding\Parsers;

/**
 * Business registration (addendum §3): the BRS certificate of incorporation,
 * modern (Companies Act 2015, "PVT-…") or legacy (Cap. 486, "C.12345").
 * Business name and trust/NGO certificates have no confirmed layout yet and
 * come back nearly empty, for manual entry.
 */
final class IncorporationParser extends Parser
{
    public function parse(string $text): ParseResult
    {
        $result = new ParseResult;
        $lines = $this->lines($text);

        if (preg_match('/\bPVT-([A-Z0-9]{6,9})\b/', $text, $m)) {
            // No O/0 repair (addendum §8): both occur in these numbers, so a
            // number containing either is flagged for a look.
            $result->set('company_number', 'PVT-'.$m[1], preg_match('/[O0]/', $m[1]) ? 0.6 : 0.85);
            $result->set('act', 'Companies Act, 2015', 0.8);
        } elseif (preg_match('/\bC\.\s?(\d{4,6})\b/', $text, $m)) {
            $result->set('company_number', 'C.'.$m[1], 0.8);
            $result->set('act', 'Companies Act (Cap. 486)', 0.8);
        }

        if (preg_match('/\b(PRIVATE|PUBLIC)\s+LIMITED\s+COMPANY\b/i', $text, $m)) {
            $result->set('company_type', strtoupper($m[1]).' LIMITED COMPANY', 0.85);
        }

        // The name is the line after "I hereby CERTIFY that," (or before the company type).
        $i = $this->find($lines, '/hereby\s+CERTIFY/i');
        $name = $i !== null ? ($lines[$i + 1] ?? null) : null;
        if ($name && preg_match('/LIMITED\s+COMPANY|is\s+on\s+this\s+date/i', $name)) {
            $name = null;
        }
        $result->set('company_name', $this->name($name), 0.8);

        $date = preg_match('/on\s+this\s+date\s+(.{6,24}?\d{4})/i', $text, $m) ? Dates::parse($m[1]) : Dates::words($text);
        $result->set('incorporation_date', $date?->toDateString(), 0.85);

        return $result;
    }
}
