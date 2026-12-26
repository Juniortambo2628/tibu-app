<?php

declare(strict_types=1);

namespace Tests\Unit\Onboarding;

use App\Onboarding\Ocr\QrReader;
use App\Onboarding\Parsers\KmpdcLicenceParser;
use App\Onboarding\Parsers\QrFields;
use PHPUnit\Framework\TestCase;

/** QR payloads (addendum §1, §2, §6), as zbarimg decoded them from each sample. */
class QrFieldsTest extends TestCase
{
    private const LICENCE = 'http://osp.medicalboard.co.ke/auth?type=facility_licence&id=c20ad4d76fe97759aa27a0c99bff6710';

    private const RECEIPT = 'http://osp.medicalboard.co.ke/auth?type=facility_receipt&id=c20ad4d76fe97759aa27a0c99bff6710';

    private const ODPC = 'Name - MFANO CONSULTANTS (K) LIMITED, Expiry Date - Thursday, August 26, 2027, Issue No - AppNo12345, Category - Data Controller';

    /** @return array<string, mixed> field => value */
    private function values(string $type, array $payloads): array
    {
        return array_map(fn ($f) => $f['value'], QrFields::read($type, $payloads)->fields);
    }

    public function test_the_kmpdc_licence_link(): void
    {
        $result = QrFields::read('kmpdc_licence', [self::LICENCE]);

        $this->assertSame(['qr_payload' => self::LICENCE, 'qr_host' => 'osp.medicalboard.co.ke', 'qr_type' => 'facility_licence'],
            array_map(fn ($f) => $f['value'], $result->fields));
        $this->assertSame(1.0, $result->fields['qr_type']['confidence']);
        $this->assertNull($result->wrongDocument);
    }

    public function test_a_payment_receipt_is_recognised_by_its_qr(): void
    {
        $result = QrFields::read('kmpdc_licence', [self::RECEIPT]);

        $this->assertSame('facility_receipt', $result->value('qr_type'));
        $this->assertSame(KmpdcLicenceParser::PAYMENT_RECEIPT, $result->wrongDocument);
    }

    public function test_the_odpc_certificate_repeats_name_expiry_and_category(): void
    {
        $this->assertSame([
            'qr_payload' => self::ODPC,
            'qr_name' => 'MFANO CONSULTANTS (K) LIMITED',
            'qr_expiry' => '2027-08-26',
            'qr_issue_no' => 'AppNo12345',
            'qr_category' => 'Data Controller',
        ], $this->values('odpc_cert', [self::ODPC]));
    }

    public function test_every_generation_of_the_nairobi_permit(): void
    {
        $this->assertSame('UBP012345', $this->values('county_permit', ['https://nairobiservices.go.ke/everify/UBP012345'])['qr_number']);
        $this->assertSame('SBP-2A0123B4', $this->values('county_permit', [
            "Permit Number: SBP-2A0123B4\n\n    Date Generated: 10/25/22\n\n    Validity: 1 year\n\n    Service: Single Business Permit",
        ])['qr_number']);
        $this->assertSame('1734568', $this->values('county_permit', ['1734568'])['qr_number']);
    }

    public function test_the_relevant_code_is_picked_and_unknown_payloads_are_only_kept(): void
    {
        $this->assertSame('facility_licence', $this->values('kmpdc_licence', ['https://example.com/other', self::LICENCE])['qr_type']);
        $this->assertSame(['qr_payload' => 'hello'], $this->values('cr12', ['hello']));
        $this->assertSame(['qr_payload' => 'https://example.com/x'], $this->values('kmpdc_licence', ['https://example.com/x']));
        $this->assertSame([], $this->values('kmpdc_licence', []));
    }

    public function test_zbarimg_xml_is_parsed_with_multi_line_and_binary_payloads(): void
    {
        $xml = <<<'XML'
<barcodes xmlns='http://zbar.sourceforge.net/2008/barcode'>
<source href='x.png'>
<index num='0'>
<symbol type='QR-Code' quality='1' orientation='UP'><polygon points='+1,+2'/><data><![CDATA[
    Permit Number: SBP-2A0123B4

    Validity: 1 year
    ]]></data></symbol>
<symbol type='QR-Code' quality='1'><data format='base64'><![CDATA[aGVsbG8=]]></data></symbol>
<symbol type='QR-Code' quality='1'><data><![CDATA[hello]]></data></symbol>
</index>
</source>
</barcodes>
XML;

        $this->assertSame(["Permit Number: SBP-2A0123B4\n\n    Validity: 1 year", 'hello'], QrReader::parseXml($xml));
        $this->assertSame([], QrReader::parseXml("<barcodes><source href='x.png'></source></barcodes>"));
    }
}
