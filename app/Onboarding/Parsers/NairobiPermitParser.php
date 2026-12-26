<?php

declare(strict_types=1);

namespace App\Onboarding\Parsers;

/**
 * Nairobi City County business permits, four generations (addendum §5):
 * the 2024 Unified Business Permit (UBP…), the 2023 SBP (SBP-…), and the
 * 2022/2020 SBPs (numeric Business ID). Other counties' permits have no
 * confirmed layout and are typed in by the reviewer.
 */
final class NairobiPermitParser extends Parser
{
    public function parse(string $text): ParseResult
    {
        $result = new ParseResult;
        if (! preg_match('/NAIROBI\s+CITY\s+COUN/i', $text)) {
            $result->manual = true; // another county: manual entry until we have samples

            return $result;
        }
        $lines = $this->lines($text);
        $result->set('county', 'NAIROBI', 0.9);

        // Permit number.
        if (preg_match('/\bUBP\s*([0-9O@]{6})\b/', $text, $m)) {
            $result->set('permit_no', 'UBP'.Repair::toDigits($m[1]), 0.85);
            $result->set('generation', 'unified_2024', 0.9);
        } elseif (preg_match('/\bSBP-([A-Z0-9]{8})\b/', $text, $m)) {
            $result->set('permit_no', 'SBP-'.$m[1], preg_match('/[O0]/', $m[1]) ? 0.6 : 0.85);
            $result->set('generation', 'sbp_2023', 0.9);
        } elseif (($i = $this->find($lines, '/Business\s+ID/i')) !== null) {
            foreach (array_slice($lines, $i, 3) as $line) {
                // The Business ID is the 6-8 digit number that isn't part of the KRA PIN.
                $line = preg_replace('/KRA\s*Pin\s*\S+(\s+\S{1,9}[A-Z])?/i', ' ', $line);
                if (preg_match('/\b(\d{6,8})\b/', $line, $m)) {
                    $result->set('permit_no', $m[1], 0.75);
                    $result->set('generation', 'sbp_numeric', 0.9);
                    break;
                }
            }
        }

        $result->set('business_name', $this->businessName($lines), 0.75);

        if (($i = $this->find($lines, '/KRA\s*P[il1]n/i')) !== null) {
            $after = preg_split('/KRA\s*P[il1]n:?/i', $lines[$i], 2)[1] ?? '';
            $result->set('kra_pin', Repair::kraPin($after.' '.($lines[$i + 1] ?? '')), 0.8);
        }

        $this->dates($text, $lines, $result);

        if (preg_match('/KES[.:]?\s*([\d,]{3,})(?:\.\d{2})?/i', $text, $m)) {
            $result->set('fee_kes', (int) str_replace(',', '', $m[1]), 0.8);
        }
        $result->set('fire_fee_included', preg_match('/\bFIRE\b/', $text) ? true : null, 0.6);

        return $result;
    }

    private function businessName(array $lines): ?string
    {
        foreach ($lines as $i => $line) {
            if (preg_match('/BUSINESS\s+NAME:?\s*(.+)$/i', $line, $m) && ! preg_match('/Commercial/i', $line)) {
                return $this->name(explode(' - ', $m[1])[0]); // printed twice: "X - X"
            }
            if (preg_match('/Commercial\s*Name:?\s*(.*)$/i', $line, $m)) {
                $name = $this->name(preg_replace('/\s*-?\s*Business\s+ID.*$/i', '', $m[1]));
                if ($name) {
                    return $name;
                }
                // 2020: the name is on the next line.
                return $this->name(preg_replace('/\s*Business\s+ID.*$/i', '', $lines[$i + 1] ?? ''));
            }
        }

        return null;
    }

    private function dates(string $text, array $lines, ParseResult $result): void
    {
        $months = preg_match('/Duration:?\s*(\d{1,2})\s*Months/i', $text, $m) ? (int) $m[1] : 12;

        // 2023: two-digit years, day/month order ambiguous; resolve with the duration.
        if (preg_match('/Effective\s+Date:?\s*(\d{1,2}\/\d{1,2}\/\d{2})\b.*?Expiry\s+Date:?\s*(\d{1,2}\/\d{1,2}\/\d{2})\b/is', $text, $m)) {
            $period = Dates::resolvePeriod($m[1], $m[2], $months);
            if ($period) {
                $result->set('effective_date', $period[0]->toDateString(), 0.7);
                $result->set('expiry_date', $period[1]->toDateString(), 0.7);
                $result->expiresOn = $period[1];
            } else {
                $result->set('dates_need_check', "{$m[1]} → {$m[2]}", 0.3);
            }

            return;
        }

        $effective = $this->dateAfter($lines, '/Effect\w*\s+Date/i');
        $expiry = $this->dateAfter($lines, '/Expiry\s+Date/i');

        // When OCR mangles one date, derive it from the other and the duration (lower confidence).
        if ($effective && ! $expiry) {
            $expiry = $effective->addMonths($months);
            $result->set('expiry_estimated', true, 0.4);
        }
        $result->set('effective_date', $effective?->toDateString(), 0.8);
        $result->set('expiry_date', $expiry?->toDateString(), $result->value('expiry_estimated') ? 0.4 : 0.8);
        $result->expiresOn = $expiry;
    }

    /** The date on the label's line, or the first date in the next lines (2022 prints values below the labels). */
    private function dateAfter(array $lines, string $label): ?\Carbon\CarbonImmutable
    {
        $i = $this->find($lines, $label);
        if ($i === null) {
            return null;
        }
        $rest = preg_split($label, $lines[$i], 2)[1] ?? '';
        // A second label on the same line ends this one's value.
        $rest = preg_split('/(Expiry|VALIDITY|Duration)\b/i', $rest)[0];
        if ($date = Dates::parse($rest)) {
            return $date;
        }
        // A value was printed on the label's line but couldn't be read: don't guess.
        if (trim($rest, " :.\t") !== '') {
            return null;
        }
        // 2022 layout: labels stacked, then the values in the same order.
        $isLabel = fn (string $line) => (bool) preg_match('/^[\w\s]*(Date|Duration)\s*:?$/i', $line);
        $start = $i;
        while ($start > 0 && $isLabel($lines[$start - 1])) {
            $start--;
        }
        $end = $i;
        while ($end + 1 < count($lines) && $isLabel($lines[$end + 1])) {
            $end++;
        }
        $values = array_slice($lines, $end + 1, $end - $start + 1);

        return isset($values[$i - $start]) ? Dates::parse($values[$i - $start]) : null;
        return null;
    }
}
