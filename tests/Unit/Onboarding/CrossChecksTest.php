<?php

declare(strict_types=1);

namespace Tests\Unit\Onboarding;

use App\Onboarding\Checks\CrossChecks;
use App\Onboarding\Checks\Names;
use Carbon\CarbonImmutable;
use PHPUnit\Framework\TestCase;

/**
 * Pre-verification cross-checks (phase 6). Each rule has a pass, warn and/or
 * fail case, using values from the samples (MFANO TRADING LIMITED's CR12, the 2019
 * KMPDC licence, the Mfano ODPC certificate, the Nairobi permits).
 */
class CrossChecksTest extends TestCase
{
    private const REQUEST = [
        'facility_name' => 'Lakeside Medical Centre', 'county' => 'Nairobi', 'level' => '3A',
        'ownership' => 'private', 'facility_type' => 'basic_health_centre', 'beds_band' => 'none',
        'contact_name' => 'John Doe',
    ];

    private function check(array $docs, array $request = [], array $missing = [], array $duplicates = [], string $today = '2019-08-01'): array
    {
        return CrossChecks::run([...self::REQUEST, ...$request], $docs, $missing, $duplicates, CarbonImmutable::parse($today));
    }

    /** @return array<string, string> check => status (last row wins) */
    private function statuses(array $result): array
    {
        return array_column($result['rows'], 'status', 'check');
    }

    private function licence(array $fields = [], string $expires = '2019-12-31'): array
    {
        return ['kmpdc_licence' => ['fields' => [...[
            'institution_name' => 'LAKESIDE MEDICAL CENTRE', 'county' => 'NAIROBI', 'level' => '3A',
            'ownership_class' => 'PRIVATE', 'max_inpatients' => 0, 'facility_type' => 'MEDICAL CENTRE',
        ], ...$fields], 'expires_on' => $expires]];
    }

    public function test_names_are_compared_after_normalising(): void
    {
        $this->assertSame(1.0, Names::similarity('MFANO TRADING LTD', 'Mfano Trading Limited'));
        $this->assertSame(1.0, Names::similarity('Mfano Consultants (K) Limited', 'MFANO CONSULTANTS KENYA LTD'));
        $this->assertSame(1.0, Names::similarity('SAMPLE WRITERS LIMITED', 'Writers Sample Ltd')); // word order
        $this->assertSame(0.95, Names::similarity('JOHN DOE', 'John K. Doe')); // initials
        $this->assertLessThan(0.5, Names::similarity('Lakeside Health Centre', 'Hilltop Clinic'));
    }

    public function test_a_matching_licence_passes_every_check(): void
    {
        $result = $this->check($this->licence());

        $this->assertSame('ready', $result['overall']);
        $this->assertSame([
            'licence_name' => 'pass', 'licence_county' => 'pass', 'licence_level' => 'pass', 'licence_ownership' => 'pass',
            'licence_inpatients' => 'pass', 'licence_year' => 'pass', 'licence_type' => 'pass',
        ], $this->statuses($result));
    }

    public function test_licence_mismatches_fail_or_warn(): void
    {
        $s = $this->statuses($this->check($this->licence([
            'institution_name' => 'HILLTOP CLINIC', 'county' => 'KIAMBU', 'level' => '4',
            'ownership_class' => 'NGO', 'max_inpatients' => 12, 'facility_type' => 'NURSING HOME',
        ], '2018-12-31')));

        $this->assertSame('fail', $s['licence_name']);
        $this->assertSame('fail', $s['licence_county']);
        $this->assertSame('fail', $s['licence_level']); // leading digit compared: 3A vs 4
        $this->assertSame('fail', $s['licence_ownership']);
        $this->assertSame('warn', $s['licence_inpatients']); // 12 in-patients, "no beds"
        $this->assertSame('fail', $s['licence_year']); // a 2018 licence in 2019
        $this->assertSame('warn', $s['licence_type']); // type mismatch is a warning
    }

    public function test_a_close_name_is_a_warning_not_a_failure(): void
    {
        $s = $this->statuses($this->check($this->licence(['institution_name' => 'LAKESYDE MEDIKAL CENTA'])));
        $this->assertSame('warn', $s['licence_name']);
    }

    public function test_the_same_entity_across_documents(): void
    {
        $docs = [
            'business_reg' => ['fields' => ['company_name' => 'MFANO TRADING LIMITED', 'company_number' => 'CPR/2013/123456'], 'expires_on' => null],
            'cr12' => ['fields' => ['company_name' => 'MFANO TRADING LTD', 'company_number' => 'CPR/2013/123456'], 'expires_on' => null],
            'kra_pin' => ['fields' => ['taxpayer_name' => 'Mfano Trading Limited', 'pin' => 'P051234567Q'], 'expires_on' => null],
            'county_permit' => ['fields' => ['business_name' => 'MFANO TRADING LIMITED', 'kra_pin' => 'P051234567Q'], 'expires_on' => '2026-06-01'],
        ];
        $result = $this->check($docs, today: '2025-09-01');
        $this->assertSame('ready', $result['overall']);
        $this->assertSame(['pass', 'pass', 'pass'], array_values(array_column(
            array_filter($result['rows'], fn ($r) => $r['check'] === 'entity_name'), 'status')));

        $docs['county_permit']['fields'] = ['business_name' => 'SAMPLE GROUP LIMITED', 'kra_pin' => 'P051234568D'];
        $docs['cr12']['fields']['company_number'] = 'PVT-3AB8CD7';
        $s = $this->statuses($this->check($docs, today: '2025-09-01'));
        $this->assertSame('fail', $s['entity_name']);
        $this->assertSame('fail', $s['company_number']);
        $this->assertSame('fail', $s['kra_pin']);

        // A legacy C. number against a CPR/ number on the CR12: different eras, a warning.
        $docs['business_reg']['fields']['company_number'] = 'C.12345';
        $docs['cr12']['fields']['company_number'] = 'CPR/2013/123456';
        $this->assertSame('warn', $this->statuses($this->check($docs, today: '2025-09-01'))['company_number']);
    }

    public function test_the_applicant_must_be_a_cr12_director_or_authorised_by_letter(): void
    {
        $cr12 = ['cr12' => ['fields' => ['directors' => ['JOHN DOE', 'MARY ANN SAMPLE'], 'search_date' => '2025-08-15'], 'expires_on' => null]];

        $this->assertSame('pass', $this->statuses($this->check($cr12, today: '2025-09-01'))['applicant_director']);

        $other = ['contact_name' => 'Jane Sample Roe']; // a secretary, not a director
        $this->assertSame('fail', $this->statuses($this->check($cr12, $other, today: '2025-09-01'))['applicant_director']);

        $withLetter = [...$cr12, 'authorisation_letter' => ['fields' => [], 'expires_on' => null]];
        $this->assertSame('warn', $this->statuses($this->check($withLetter, $other, today: '2025-09-01'))['applicant_director']);
    }

    public function test_id_number_format(): void
    {
        $id = fn ($n) => ['director_id' => ['fields' => ['full_name' => 'John Doe', 'id_number' => $n], 'expires_on' => null]];
        $this->assertSame('pass', $this->statuses($this->check($id('12345678')))['id_format']);
        $this->assertSame('pass', $this->statuses($this->check($id('AK1234567')))['id_format']);
        $this->assertSame('warn', $this->statuses($this->check($id('12-34')))['id_format']);
    }

    public function test_the_cr12_must_be_under_six_months_old(): void
    {
        $cr12 = ['cr12' => ['fields' => ['search_date' => '2025-08-15'], 'expires_on' => null]];
        $this->assertSame('pass', $this->statuses($this->check($cr12, today: '2025-09-01'))['cr12_fresh']);
        $this->assertSame('fail', $this->statuses($this->check($cr12, today: '2026-03-01'))['cr12_fresh']);
    }

    public function test_expiry_dates(): void
    {
        $odpc = fn ($until) => ['odpc_cert' => ['label' => 'ODPC certificate', 'fields' => [], 'expires_on' => $until]];

        $this->assertSame('pass', $this->statuses($this->check($odpc('2027-08-26'), today: '2025-09-01'))['expiry_odpc_cert']);
        $this->assertSame('warn', $this->statuses($this->check($odpc('2025-09-20'), today: '2025-09-01'))['expiry_odpc_cert']);
        $result = $this->check($odpc('2025-08-01'), today: '2025-09-01');
        $this->assertSame('fail', $this->statuses($result)['expiry_odpc_cert']);
        $this->assertSame('failed', $result['overall']);
    }

    public function test_services_need_their_licences_and_duplicates_fail(): void
    {
        $result = $this->check([], missing: ['Pharmacy premises licence'], duplicates: ['KRA PIN P051234567Q' => 'facility hilltop']);

        $this->assertSame(['service_licence' => 'fail', 'duplicate' => 'fail'], $this->statuses($result));
        $this->assertStringContainsString('facility hilltop', $result['rows'][1]['message']);
    }

    public function test_qr_codes_match_the_printed_values(): void
    {
        $result = $this->check([
            'kmpdc_licence' => ['fields' => ['qr_host' => 'osp.medicalboard.co.ke', 'qr_type' => 'facility_licence'], 'expires_on' => null],
            'odpc_cert' => ['fields' => [
                'organisation_name' => 'MFANO CONSULTANTS (K) LIMITED', 'valid_to' => '2027-08-26', 'role' => 'Data Controller',
                'qr_name' => 'MFANO CONSULTANTS (K) LIMITED', 'qr_expiry' => '2027-08-26', 'qr_category' => 'Data Controller',
            ], 'expires_on' => null],
            // OCR read the printed number with O for 0; the QR has it right.
            'county_permit' => ['fields' => ['permit_no' => 'SBP-2AO123B4', 'qr_number' => 'SBP-2A0123B4'], 'expires_on' => null],
        ]);

        $this->assertSame('ready', $result['overall']);
        $this->assertSame([
            'qr_kmpdc' => 'pass', 'qr_odpc_name' => 'pass', 'qr_odpc_expiry' => 'pass', 'qr_odpc_category' => 'pass', 'qr_permit' => 'pass',
        ], $this->statuses($result));
    }

    public function test_a_qr_that_disagrees_is_a_warning_not_a_failure(): void
    {
        $result = $this->check([
            'kmpdc_licence' => ['fields' => ['qr_host' => 'example.com', 'qr_type' => 'facility_licence'], 'expires_on' => null],
            'odpc_cert' => ['fields' => [
                'organisation_name' => 'MFANO CONSULTANTS (K) LIMITED', 'valid_to' => '2026-08-26', 'role' => 'Data Processor',
                'qr_name' => 'HILLTOP TRADERS LIMITED', 'qr_expiry' => '2027-08-26', 'qr_category' => 'Data Controller',
            ], 'expires_on' => null],
            // The 2022 SBP: the QR's number differs from the printed Business ID.
            'county_permit' => ['fields' => ['permit_no' => '1234568', 'qr_number' => '1734568'], 'expires_on' => null],
        ]);

        $this->assertSame('attention', $result['overall']);
        $this->assertSame([
            'qr_kmpdc' => 'warn', 'qr_odpc_name' => 'warn', 'qr_odpc_expiry' => 'warn', 'qr_odpc_category' => 'warn', 'qr_permit' => 'warn',
        ], $this->statuses($result));
        $this->assertStringContainsString('1734568', $result['rows'][4]['message']);
    }

    public function test_a_qr_without_a_printed_value_to_compare_adds_nothing(): void
    {
        $result = $this->check([
            'county_permit' => ['fields' => ['qr_number' => '1734568'], 'expires_on' => null],
            'odpc_cert' => ['fields' => ['qr_name' => 'MFANO CONSULTANTS (K) LIMITED'], 'expires_on' => null],
        ]);

        $this->assertSame([], $result['rows']);
    }

    public function test_nothing_to_compare_is_not_a_failure(): void
    {
        $this->assertSame(['overall' => 'ready', 'rows' => []], $this->check([]));
    }
}
