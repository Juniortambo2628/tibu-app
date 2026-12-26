<?php

declare(strict_types=1);

namespace Tests\Unit\Onboarding;

use App\Onboarding\Parsers\Dates;
use App\Onboarding\Parsers\Repair;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/** Date and OCR-repair helpers for the document parsers (addendum §8, §9.10). */
class DatesTest extends TestCase
{
    public static function printedDates(): array
    {
        return [
            'dd-mm-yyyy' => ['Issue Date: 01-07-2019', '2019-07-01'],
            'dd/mm/yyyy' => ['Valid from 26/08/2025', '2025-08-26'],
            'dd MON, yyyy' => ['EFFECTIVE DATE 07 JUN, 2024', '2024-06-07'],
            'OCR @ for 0' => ['EFFECTIVE DATE: @7 JUN, 2024', '2024-06-07'],
            'ordinal upper' => ['29TH JUL, 2013', '2013-07-29'],
            'ordinal words' => ['1st January 2022', '2022-01-01'],
            'OCR I for 1' => ['Ist January 2022', '2022-01-01'],
            'iso' => ['Date of Issue 2011-05-16', '2011-05-16'],
            'day month, year' => ['is on this date 16 April, 2016', '2016-04-16'],
            'day of month' => ['Dated This 1st day of January 2019', '2019-01-01'],
            'NOV read as MOV' => ['26 MOV 2024', '2024-11-26'],
            'in words' => ['this ELEVENTH Day of MAY in the year Nineteen Hundred and EIGHTY SEVEN', '1987-05-11'],
            'in words, compound' => ['the TWENTY FIRST day of June two thousand and twelve', '2012-06-21'],
        ];
    }

    #[DataProvider('printedDates')]
    public function test_printed_dates(string $text, string $expected): void
    {
        $this->assertSame($expected, Dates::parse($text)?->toDateString());
    }

    public function test_unreadable_dates_are_null_rather_than_guessed(): void
    {
        $this->assertNull(Dates::parse('26th June 20270'));
        $this->assertNull(Dates::parse('31/02/2024'));
        $this->assertNull(Dates::parse(''));
        // Two-digit years are ambiguous on their own.
        $this->assertNull(Dates::parse('10/01/23'));
    }

    public function test_licences_expire_on_the_last_day_of_the_month(): void
    {
        $this->assertSame('2019-12-31', Dates::endOfMonth('Last Day of December 2019')?->toDateString());
        $this->assertSame('2024-02-29', Dates::endOfMonth('February 2024')?->toDateString());
    }

    public function test_ambiguous_dates_are_resolved_by_the_printed_duration(): void
    {
        // 2023 Nairobi SBP: only month/day/year gives 12 months.
        [$from, $to] = Dates::resolvePeriod('10/01/23', '10/12/24', 12);
        $this->assertSame('2023-10-01', $from->toDateString());
        $this->assertSame('2024-10-12', $to->toDateString());

        // Both readings fit: manual entry.
        $this->assertNull(Dates::resolvePeriod('01/02/23', '01/02/24', 12));
        // Neither fits.
        $this->assertNull(Dates::resolvePeriod('10/01/23', '10/01/23', 12));
    }

    public function test_kra_pins_repair_digit_positions_only(): void
    {
        $this->assertSame('P051234567Q', Repair::kraPin('P05I234S67Q'));
        $this->assertSame('A001234567N', Repair::kraPin('KRA Pin A001234567N'));
        $this->assertSame('P051234568D', Repair::kraPin('POS 1234568D'));
        $this->assertNull(Repair::kraPin('PA5S12345678'));
    }
}
