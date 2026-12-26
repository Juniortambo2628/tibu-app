<?php

declare(strict_types=1);

namespace Tests\Unit\Support;

use App\Support\Csv;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class CsvTest extends TestCase
{
    /** @return array<string, array{mixed, mixed}> */
    public static function cells(): array
    {
        return [
            'formula' => ['=HYPERLINK("http://x.example")', '\'=HYPERLINK("http://x.example")'],
            'plus' => ['+cmd|x', "'+cmd|x"],
            'at sign' => ['@SUM(A1)', "'@SUM(A1)"],
            'after a space' => [' =1+A1', "' =1+A1"],
            'phone number' => ['+254 712 345 678', '+254 712 345 678'],
            'negative amount' => ['-1,500.00', '-1,500.00'],
            'name' => ['Wanjiru Kamau', 'Wanjiru Kamau'],
            'number' => [-5, -5],
            'nothing' => [null, null],
        ];
    }

    #[DataProvider('cells')]
    public function test_text_cannot_run_as_a_formula(mixed $value, mixed $expected): void
    {
        $this->assertSame($expected, Csv::cell($value));
    }
}
