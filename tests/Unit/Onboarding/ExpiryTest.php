<?php

declare(strict_types=1);

namespace Tests\Unit\Onboarding;

use App\Onboarding\Expiry;
use Carbon\CarbonImmutable;
use PHPUnit\Framework\TestCase;

/** Expiry reminder thresholds (Onboarding v2, phase 7). */
class ExpiryTest extends TestCase
{
    private function due(string $type, string $expires, string $today): ?string
    {
        return Expiry::due($type, CarbonImmutable::parse($expires), CarbonImmutable::parse($today));
    }

    public function test_the_kmpdc_licence_is_reminded_on_1_november_and_1_december(): void
    {
        $this->assertNull($this->due('kmpdc_licence', '2026-12-31', '2026-10-31'));
        $this->assertSame('60', $this->due('kmpdc_licence', '2026-12-31', '2026-11-01'));
        $this->assertSame('60', $this->due('kmpdc_licence', '2026-12-31', '2026-11-20'));
        $this->assertSame('30', $this->due('kmpdc_licence', '2026-12-31', '2026-12-01'));
        $this->assertSame(Expiry::EXPIRED, $this->due('kmpdc_licence', '2026-12-31', '2026-12-31'));
        $this->assertSame(Expiry::EXPIRED, $this->due('kmpdc_licence', '2026-12-31', '2027-01-05'));
    }

    public function test_the_odpc_certificate_gets_60_and_30_days(): void
    {
        $this->assertNull($this->due('odpc_cert', '2027-03-01', '2026-12-30'));
        $this->assertSame('60', $this->due('odpc_cert', '2027-03-01', '2027-01-01'));
        $this->assertSame('30', $this->due('odpc_cert', '2027-03-01', '2027-01-30'));
    }

    public function test_the_county_permit_and_other_types_get_30_and_7_days(): void
    {
        $this->assertNull($this->due('county_permit', '2027-03-01', '2027-01-29'));
        $this->assertSame('30', $this->due('county_permit', '2027-03-01', '2027-01-30'));
        $this->assertSame('7', $this->due('county_permit', '2027-03-01', '2027-02-22'));
        $this->assertSame('7', $this->due('pharmacy_licence', '2027-03-01', '2027-02-28'));
    }

    public function test_cr12_and_kra_pin_are_never_reminded(): void
    {
        $this->assertNull($this->due('cr12', '2026-01-01', '2027-01-01'));
        $this->assertNull($this->due('kra_pin', '2026-01-01', '2027-01-01'));
    }
}
