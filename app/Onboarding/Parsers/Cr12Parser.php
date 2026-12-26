<?php

declare(strict_types=1);

namespace App\Onboarding\Parsers;

/**
 * CR12 official search (addendum §4), table layout (2020-2025) or letter
 * layout (2020). Reads the company, the search date (which drives the
 * six-month check) and the people: name and role(s), merged by name. A CR12
 * prints no ID numbers.
 */
final class Cr12Parser extends Parser
{
    private const ROLE = '/\b(DIRECTOR\s*\/\s*SHAREHOLDER|DIRECTOR|SHAREHOLDER|SECRETARY)\b/';

    public function parse(string $text): ParseResult
    {
        $result = new ParseResult;
        $lines = $this->lines($text);

        if (preg_match('/\b(CPR\/\d{4}\/\d{3,7}|PVT-[A-Z0-9]{6,9})\b/', $text, $m)) {
            $result->set('company_number', $m[1], 0.85);
        }

        $name = null;
        if (preg_match('/^RE:\s*(.+LIMITED)\b/mi', $text, $m)) {
            $name = $m[1]; // letter layout
        } elseif (($i = $this->find($lines, '/^COMPANY(\s+NUMBER)?$/')) !== null) {
            foreach (array_slice($lines, $i, 6) as $line) {
                if (preg_match('/^([A-Z0-9][A-Z0-9 &.,\'()-]*\bLIMITED)$/', $line, $m)) {
                    $name = $m[1];
                    break;
                }
            }
        }
        $result->set('company_name', $this->name($name), 0.8);

        // The search ("as at") date, or the letterhead date.
        $searched = preg_match('/as\s+a[t1]\s+(\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4})/i', $text, $m) ? Dates::parse($m[1]) : null;
        if (! $searched) {
            foreach (array_slice($lines, 0, 12) as $line) {
                if (preg_match('/^(\d{1,2}\s+[A-Za-z]{3}\s+\d{4})$/', $line) && ($searched = Dates::parse($line))) {
                    break;
                }
            }
        }
        $result->set('search_date', $searched?->toDateString(), 0.8);

        if (($i = $this->find($lines, '/DATE\s+OF\s+REGISTRATION/i')) !== null) {
            foreach (array_slice($lines, $i, 6) as $line) {
                if ($date = Dates::parse($line)) {
                    $result->set('registration_date', $date->toDateString(), 0.8);
                    break;
                }
            }
        }

        if (preg_match('/REF\s*NO:?\s*([O0][S5]-[A-Z0-9]{5,})/i', $text, $m)) {
            $result->set('ref_no', 'OS-'.substr(strtoupper($m[1]), 3), 0.7);
        }

        $people = $this->people($lines);
        $result->set('people', $people, 0.7);
        $result->set('directors', array_values(array_map(fn ($p) => $p['name'], array_filter(
            $people, fn ($p) => (bool) preg_grep('/DIRECTOR/', $p['roles']),
        ))), 0.7);

        return $result;
    }

    /** @return list<array{name: string, roles: list<string>}> */
    private function people(array $lines): array
    {
        $people = [];
        foreach ($lines as $i => $line) {
            if (! preg_match(self::ROLE, $line, $m, PREG_OFFSET_CAPTURE) || preg_match('/\bDESCRIPTION\b|of\s+the\s+above/i', $line)) {
                continue;
            }
            $role = preg_replace('/\s+/', '', $m[1][0]);
            $prefix = $this->name(preg_replace('/[=|]/', ' ', substr($line, 0, $m[1][1])));
            $previous = $lines[$i - 1] ?? '';
            $previousName = $this->name(preg_split('/\bP\.?\s*O\.?\s*BOX\b/i', $previous)[0]);

            if ($prefix && str_word_count($prefix) >= 2) {
                $name = $prefix;
            } elseif ($prefix && $previousName && ! preg_match(self::ROLE, $previous)) {
                $name = $previousName.' '.$prefix; // a name wrapped onto the role's line
            } elseif (! $prefix && $previousName && ! preg_match(self::ROLE, $previous)) {
                $name = $previousName;
            } else {
                continue;
            }
            if (! preg_match('/^[A-Z][A-Z\' -]+$/', $name)) {
                continue;
            }
            $people[$name] ??= ['name' => $name, 'roles' => []];
            $people[$name]['roles'][] = $role;
        }

        return array_values(array_map(fn ($p) => [...$p, 'roles' => array_values(array_unique($p['roles']))], $people));
    }
}
