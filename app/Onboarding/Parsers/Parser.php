<?php

declare(strict_types=1);

namespace App\Onboarding\Parsers;

/**
 * Reads the fields of one document type from its text (addendum §8):
 * anchor on the printed label first, then validate the value with a regex,
 * never pattern-match the whole page.
 */
abstract class Parser
{
    abstract public function parse(string $text): ParseResult;

    /** @return list<string> non-empty, trimmed lines */
    protected function lines(string $text): array
    {
        return array_values(array_filter(array_map('trim', preg_split('/\R/', $text)), fn ($l) => $l !== ''));
    }

    /** Index of the first line matching the label regex, or null. */
    protected function find(array $lines, string $label, int $from = 0): ?int
    {
        for ($i = $from, $n = count($lines); $i < $n; $i++) {
            if (preg_match($label, $lines[$i])) {
                return $i;
            }
        }

        return null;
    }

    /** The first match of $value on the label's line (after the label) or the next $within lines. */
    protected function near(array $lines, string $label, string $value, int $within = 2): ?string
    {
        $i = $this->find($lines, $label);
        if ($i === null) {
            return null;
        }
        $first = preg_split($label, $lines[$i], 2)[1] ?? '';
        foreach ([$first, ...array_slice($lines, $i + 1, $within)] as $candidate) {
            if (preg_match($value, $candidate, $m)) {
                return $m[1] ?? $m[0];
            }
        }

        return null;
    }

    /** MFL code, on any document that prints one. */
    protected function mfl(string $text): ?string
    {
        return preg_match('/(?:MFL(?:\s*CODE)?|FACILITY\s+CODE)[:. -]*(\d{5,6})\b/i', $text, $m) ? $m[1] : null;
    }

    /** Clean a name read by OCR: stray punctuation and spaces. */
    protected function name(?string $value): ?string
    {
        $value = trim((string) preg_replace('/\s+/', ' ', preg_replace('/[|“”"‘’`_]+/u', ' ', (string) $value)), " .,:;-'");

        return $value === '' ? null : $value;
    }
}
