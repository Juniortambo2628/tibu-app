<?php

declare(strict_types=1);

namespace App\Onboarding\Parsers;

/** Types without a confirmed layout: nothing is read; the reviewer types the values in. */
final class ManualParser extends Parser
{
    public function parse(string $text): ParseResult
    {
        $result = new ParseResult;
        $result->manual = true;
        $result->set('mfl_code', $this->mfl($text), 0.7);

        return $result;
    }
}
