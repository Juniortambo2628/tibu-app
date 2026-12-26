<?php

declare(strict_types=1);

namespace Tests\Unit\Onboarding;

use App\Onboarding\Parsers\Cr12Parser;
use App\Onboarding\Parsers\IncorporationParser;
use App\Onboarding\Parsers\KmpdcLicenceParser;
use App\Onboarding\Parsers\KraPinParser;
use App\Onboarding\Parsers\ManualParser;
use App\Onboarding\Parsers\NairobiPermitParser;
use App\Onboarding\Parsers\OdpcCertificateParser;
use App\Onboarding\Parsers\Parser;
use App\Onboarding\Parsers\ParseResult;
use App\Onboarding\Parsers\Registry;
use PHPUnit\Framework\TestCase;

/**
 * One test per document studied (phase 4 "done when"). The fixtures in
 * tests/Fixtures/ocr are Tesseract 5.3 output after TextExtractor::prepare(),
 * misreads included, with every company, person and number replaced by a
 * made-up one. Where OCR misreads a value on
 * a sample, the test pins the low confidence that sends it to the reviewer.
 */
class ParsersTest extends TestCase
{
    private function read(Parser $parser, string $sample): ParseResult
    {
        return $parser->parse((string) file_get_contents(__DIR__.'/../../Fixtures/ocr/'.$sample.'.txt'));
    }

    private function values(ParseResult $result): array
    {
        return array_map(fn ($f) => $f['value'], $result->fields);
    }

    public function test_kmpdc_facility_licence_2019(): void
    {
        $r = $this->read(new KmpdcLicenceParser, 'kmpdc_facility_licence_2019');

        $this->assertNull($r->wrongDocument);
        $this->assertSame([
            'issue_date' => '2019-07-01',
            'licence_serial' => '39609',
            'ownership_class' => 'PRIVATE',
            'registration_no' => '016577', // leading zero kept
            'facility_type' => 'MEDICAL CENTRE',
            'level' => '3A',
            'county' => 'NAIROBI',
            'expiry' => '2019-12-31',
            'valid_from' => '2019-01-01',
        ], array_intersect_key($this->values($r), array_flip([
            'issue_date', 'licence_serial', 'ownership_class', 'registration_no', 'facility_type', 'level', 'county', 'expiry', 'valid_from',
        ])));
        $this->assertSame('2019-12-31', $r->expiresOn?->toDateString());
        // OCR misreads the postal box (44839 → 44539) and in-patients (0 → 4) on this blurry sample: low confidence.
        $this->assertLessThan(0.7, $r->fields['postal_address']['confidence']);
        $this->assertLessThan(0.7, $r->fields['max_inpatients']['confidence']);
    }

    public function test_kmpdc_payment_confirmation_2019_is_rejected_from_the_licence_slot(): void
    {
        $r = $this->read(new KmpdcLicenceParser, 'kmpdc_payment_confirmation_2019');

        $this->assertSame(KmpdcLicenceParser::PAYMENT_RECEIPT, $r->wrongDocument);
        // Its Registration No. is kept as a supporting value.
        $this->assertSame('016577', $r->value('registration_no'));
    }

    public function test_odpc_certificate_2025(): void
    {
        $r = $this->read(new OdpcCertificateParser, 'odpc_certificate_2025');

        $this->assertSame([
            'serial_no' => '12345',
            'organisation_name' => 'Mfano Consultants (K) Limited',
            'odpc_id' => '123-4567-89E1',
            'role' => 'Data Controller',
            'term_years' => 2,
            'valid_from' => '2025-08-26',
            'valid_to' => '2027-08-26',
            'place_of_issue' => 'Kenya',
        ], $this->values($r));
        $this->assertSame('2027-08-26', $r->expiresOn?->toDateString());
    }

    public function test_incorporation_modern_pvt_2016(): void
    {
        $r = $this->read(new IncorporationParser, 'incorporation_modern_pvt_2016');

        $this->assertSame('SAMPLE WRITERS LIMITED', $r->value('company_name'));
        $this->assertSame('PRIVATE LIMITED COMPANY', $r->value('company_type'));
        $this->assertSame('2016-04-16', $r->value('incorporation_date'));
        $this->assertSame('Companies Act, 2015', $r->value('act'));
        // Printed PVT-AB312OLO; OCR swaps O and 0. No repair (addendum §8): flagged for a look.
        $this->assertSame('PVT-AB3120LO', $r->value('company_number'));
        $this->assertLessThan(0.7, $r->fields['company_number']['confidence']);
    }

    public function test_incorporation_legacy_cap486_1987_is_left_for_manual_entry(): void
    {
        // A 298 px typewritten scan: OCR gets almost nothing, and nothing is guessed.
        $r = $this->read(new IncorporationParser, 'incorporation_legacy_cap486_1987');

        $this->assertSame([], $r->fields);
    }

    public function test_cr12_table_2025(): void
    {
        $r = $this->read(new Cr12Parser, 'cr12_table_2025');

        $this->assertSame('MFANO TRADING LIMITED', $r->value('company_name'));
        $this->assertSame('CPR/2013/123456', $r->value('company_number'));
        $this->assertSame('2025-08-15', $r->value('search_date')); // drives the six-month check
        $this->assertSame('2013-07-29', $r->value('registration_date'));
        $this->assertSame('OS-2ABC3DEF', $r->value('ref_no'));
        $this->assertSame([
            ['name' => 'JANE SAMPLE ROE', 'roles' => ['SHAREHOLDER', 'SECRETARY']], // merged by name
            ['name' => 'PETER SAMPLE POE', 'roles' => ['SHAREHOLDER']], // name wrapped onto two lines
            ['name' => 'JOHN DOE', 'roles' => ['DIRECTOR/SHAREHOLDER']],
            ['name' => 'MARY ANN SAMPLE', 'roles' => ['DIRECTOR/SHAREHOLDER']],
        ], $r->value('people'));
        $this->assertSame(['JOHN DOE', 'MARY ANN SAMPLE'], $r->value('directors'));
    }

    public function test_cr12_letter_2020(): void
    {
        // Low-resolution letter: the company name comes through; dates don't.
        $r = $this->read(new Cr12Parser, 'cr12_letter_2020');

        $this->assertSame('SAMPLE COOLING LIMITED', $r->value('company_name'));
        $this->assertNull($r->value('search_date'));
    }

    public function test_cr12_table_2024_redacted(): void
    {
        // Redacted and blurry: only the letterhead date ("26 MOV 2024") is readable.
        $r = $this->read(new Cr12Parser, 'cr12_table_2024_redacted');

        $this->assertSame('2024-11-26', $r->value('search_date'));
        $this->assertNull($r->value('company_name'));
    }

    public function test_cr12_table_2020_redacted(): void
    {
        $this->assertSame([], $this->read(new Cr12Parser, 'cr12_table_2020_redacted')->fields);
    }

    public function test_permit_nairobi_unified_2024(): void
    {
        $r = $this->read(new NairobiPermitParser, 'permit_nairobi_unified_2024');

        $this->assertSame('UBP012345', $r->value('permit_no')); // "UBP@12345" repaired
        $this->assertSame('SAMPLE BUILDERS LIMITED', $r->value('business_name')); // printed "X - X"
        $this->assertSame('2024-06-07', $r->value('effective_date'));
        $this->assertSame(16500, $r->value('fee_kes'));
        // The expiry year is misread ("2825"): estimated from the annual validity, flagged.
        $this->assertTrue($r->value('expiry_estimated'));
        $this->assertLessThan(0.5, $r->fields['expiry_date']['confidence']);
        // The KRA PIN is too garbled to repair, so it is left out rather than guessed.
        $this->assertNull($r->value('kra_pin'));
    }

    public function test_permit_nairobi_sbp_2023(): void
    {
        $r = $this->read(new NairobiPermitParser, 'permit_nairobi_sbp_2023');

        $this->assertSame('EXAMPLE ENTERPRISES LIMITED', $r->value('business_name'));
        $this->assertSame('P052345678D', $r->value('kra_pin'));
        // 10/01/23 → 10/12/24 with "Duration: 12 Months" is month/day/year.
        $this->assertSame('2023-10-01', $r->value('effective_date'));
        $this->assertSame('2024-10-12', $r->value('expiry_date'));
        $this->assertSame(5000, $r->value('fee_kes'));
        // Printed SBP-2A0123B4; O/0 ambiguity flagged.
        $this->assertSame('SBP-2AO123B4', $r->value('permit_no'));
        $this->assertLessThan(0.7, $r->fields['permit_no']['confidence']);
    }

    public function test_permit_nairobi_sbp_2022(): void
    {
        $r = $this->read(new NairobiPermitParser, 'permit_nairobi_sbp_2022');

        $this->assertSame('1234568', $r->value('permit_no'));
        $this->assertSame('SAMPLE ENTERPRISE', $r->value('business_name'));
        $this->assertSame('A001234567N', $r->value('kra_pin')); // an A… PIN: sole proprietor
        $this->assertSame('2022-01-01', $r->value('effective_date')); // labels stacked above values
        $this->assertSame('2022-12-31', $r->value('expiry_date'));
    }

    public function test_permit_nairobi_sbp_2020(): void
    {
        $r = $this->read(new NairobiPermitParser, 'permit_nairobi_sbp_2020');

        $this->assertSame('1234567', $r->value('permit_no'));
        $this->assertSame('SAMPLE GROUP LIMITED', $r->value('business_name'));
        $this->assertSame('P051234568D', $r->value('kra_pin'));
        $this->assertSame('2021-06-25', $r->value('expiry_date'));
        $this->assertSame(19500, $r->value('fee_kes'));
        // "26th June 20270": not guessed.
        $this->assertNull($r->value('effective_date'));
    }

    public function test_kmpdc_practising_licence_template_is_manual_entry(): void
    {
        // The officer-in-charge licence has no confirmed layout (only a low-res blank template).
        $parser = Registry::for('incharge_licence');
        $this->assertInstanceOf(ManualParser::class, $parser);
        $this->assertTrue($this->read($parser, 'kmpdc_practising_licence_template_lowres')->manual);
    }

    public function test_other_counties_permits_are_manual_entry(): void
    {
        $r = (new NairobiPermitParser)->parse("MOMBASA COUNTY\nSINGLE BUSINESS PERMIT\nBusiness ID 123456");
        $this->assertTrue($r->manual);
        $this->assertSame([], $r->fields);
    }

    public function test_kra_pin_certificate(): void
    {
        // No sample image in the repo: text laid out as addendum §13 describes (synthetic).
        $r = (new KraPinParser)->parse(implode("\n", [
            'PIN Certificate',
            'Certificate Date : 14/03/2019',
            'Personal Identification Number',
            'P05I234S67Q',
            'Taxpayer Information',
            'Taxpayer Name : LAKESIDE HEALTH SERVICES LIMITED',
            'Tax Obligation(s) Registration Details',
            '1 Income Tax - Company 14/03/2019 N.A. Active',
        ]));

        $this->assertSame('P051234567Q', $r->value('pin'));
        $this->assertSame('organisation', $r->value('pin_holder'));
        $this->assertSame('LAKESIDE HEALTH SERVICES LIMITED', $r->value('taxpayer_name'));
        $this->assertSame('2019-03-14', $r->value('certificate_date'));
        $this->assertSame('Active', $r->value('obligation_status'));
        $this->assertNull($r->expiresOn); // a PIN certificate doesn't expire
    }

    public function test_the_mfl_code_is_read_from_any_document(): void
    {
        $r = Registry::for('director_id')->parse("Something\nMFL CODE: 12345\n");
        $this->assertSame('12345', $r->value('mfl_code'));
    }
}
