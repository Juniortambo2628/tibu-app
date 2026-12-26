<?php

declare(strict_types=1);

namespace App\Onboarding\Parsers;

/**
 * KRA PIN certificate (addendum §13). No expiry. Organisations' PINs start
 * with P; individuals' and sole proprietors' with A.
 */
final class KraPinParser extends Parser
{
    public function parse(string $text): ParseResult
    {
        $result = new ParseResult;
        $lines = $this->lines($text);

        if (($i = $this->find($lines, '/Personal\s+Identification\s+Number/i')) !== null) {
            $after = (preg_split('/Number:?/i', $lines[$i], 2)[1] ?? '').' '.($lines[$i + 1] ?? '');
            $pin = Repair::kraPin($after);
            $result->set('pin', $pin, 0.85);
            $result->set('pin_holder', $pin ? ($pin[0] === 'P' ? 'organisation' : 'individual') : null, 0.85);
        }

        $result->set('taxpayer_name', $this->name($this->near($lines, '/Taxpayer\s+Name/i', '/:?\s*(\S.*)$/', 1)), 0.8);
        $result->set('certificate_date', Dates::parse($this->near($lines, '/Certificate\s+Date/i', '/(\d{1,2}[\/-]\d{1,2}[\/-]\d{4})/', 1))?->toDateString(), 0.85);

        if (preg_match('/\b(Active|Dormant|Cancelled)\b/i', implode("\n", array_slice($lines, (int) $this->find($lines, '/Tax\s+Obligation/i'))), $m)) {
            $result->set('obligation_status', ucfirst(strtolower($m[1])), 0.7);
        }

        return $result;
    }
}
