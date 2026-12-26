<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Jobs\ExtractDocument;
use App\Models\FacilityDocument;
use App\Onboarding\Ocr\TextExtractor;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * Reading documents end to end (Onboarding v2, phase 4): real OCR on the
 * samples. CI installs tesseract-ocr and poppler-utils, as the server does.
 */
class ExtractDocumentTest extends TestCase
{
    use RefreshDatabase;

    protected bool $tenancy = false;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake(FacilityDocument::DISK);
    }

    private function requireTesseract(): void
    {
        if (trim((string) shell_exec('command -v tesseract')) === '') {
            $this->markTestSkipped('tesseract is not installed (apt install tesseract-ocr).');
        }
    }

    private function document(string $type, string $sample, string $mime = 'image/png'): FacilityDocument
    {
        $path = "lakeside/{$type}/".basename($sample);
        Storage::disk(FacilityDocument::DISK)->put($path, file_get_contents(base_path('docs/projects/onboarding-v2/samples/'.$sample)));

        return FacilityDocument::create([
            'tenant_id' => 'lakeside', 'type' => $type, 'path' => $path, 'original_name' => $sample,
            'mime' => $mime, 'size' => 1, 'sha256' => str_repeat('a', 64), 'status' => FacilityDocument::UPLOADED,
        ]);
    }

    public function test_a_photographed_licence_is_read_and_its_expiry_stored(): void
    {
        $this->requireTesseract();
        $doc = $this->document('kmpdc_licence', 'kmpdc_facility_licence_2019.png');

        ExtractDocument::dispatchSync($doc->id);

        $doc->refresh();
        $this->assertSame(FacilityDocument::EXTRACTED, $doc->status);
        $this->assertSame('016577', $doc->fields['registration_no']['value']);
        $this->assertSame('ocr', $doc->fields['registration_no']['source']);
        $this->assertSame('3A', $doc->fields['level']['value']);
        $this->assertSame('2019-12-31', $doc->expires_on->toDateString());
        $this->assertSame('tesseract', $doc->extraction['engine']);
        $this->assertGreaterThan(0, $doc->extraction['ms']);
        $this->assertStringContainsString('MEDICAL CENTRE', $doc->text);
    }

    public function test_a_payment_receipt_in_the_licence_slot_is_rejected_with_a_reason(): void
    {
        $this->requireTesseract();
        $doc = $this->document('kmpdc_licence', 'kmpdc_payment_confirmation_2019.png');

        ExtractDocument::dispatchSync($doc->id);

        $doc->refresh();
        $this->assertSame(FacilityDocument::REJECTED, $doc->status);
        $this->assertStringContainsString('payment receipt', $doc->reject_reason);
    }

    private function requireZbar(): void
    {
        if (trim((string) shell_exec('command -v zbarimg')) === '') {
            $this->markTestSkipped('zbarimg is not installed (apt install zbar-tools).');
        }
    }

    public function test_the_licence_qr_is_decoded_beside_the_printed_fields(): void
    {
        $this->requireTesseract();
        $this->requireZbar();
        $doc = $this->document('kmpdc_licence', 'kmpdc_facility_licence_2019.png');

        ExtractDocument::dispatchSync($doc->id);

        $doc->refresh();
        $this->assertSame(FacilityDocument::EXTRACTED, $doc->status);
        $this->assertSame('facility_licence', $doc->fields['qr_type']['value']);
        $this->assertSame('qr', $doc->fields['qr_type']['source']);
        $this->assertEquals(1.0, $doc->fields['qr_type']['confidence']); // JSON stores 1.0 as 1
        $this->assertSame('osp.medicalboard.co.ke', $doc->fields['qr_host']['value']);
        $this->assertSame('ocr', $doc->fields['registration_no']['source']);
        $this->assertSame(1, $doc->extraction['qr']);
    }

    public function test_qr_codes_on_the_permit_and_odpc_samples(): void
    {
        $this->requireTesseract();
        $this->requireZbar();
        $permit = $this->document('county_permit', 'permit_nairobi_sbp_2023.png');
        $odpc = $this->document('odpc_cert', 'odpc_certificate_2025.png');

        ExtractDocument::dispatchSync($permit->id);
        ExtractDocument::dispatchSync($odpc->id);

        $this->assertSame('SBP-2A0123B4', $permit->fresh()->fields['qr_number']['value']);
        $odpcFields = $odpc->fresh()->fields;
        $this->assertSame('2027-08-26', $odpcFields['qr_expiry']['value']);
        $this->assertSame('Data Controller', $odpcFields['qr_category']['value']);
    }

    public function test_a_qr_is_read_from_a_pdf_with_a_text_layer(): void
    {
        $this->requireTesseract();
        $this->requireZbar();
        // A searchable PDF (text layer over the image), as a scanner app makes one.
        $base = sys_get_temp_dir().'/tibu-permit-'.uniqid();
        exec('tesseract '.escapeshellarg(base_path('docs/projects/onboarding-v2/samples/permit_nairobi_unified_2024.png')).' '.escapeshellarg($base).' pdf 2>/dev/null');
        $this->assertFileExists("{$base}.pdf");
        Storage::disk(FacilityDocument::DISK)->put('lakeside/county_permit/permit.pdf', file_get_contents("{$base}.pdf"));
        @unlink("{$base}.pdf");
        $doc = FacilityDocument::create([
            'tenant_id' => 'lakeside', 'type' => 'county_permit', 'path' => 'lakeside/county_permit/permit.pdf', 'original_name' => 'permit.pdf',
            'mime' => 'application/pdf', 'size' => 1, 'sha256' => str_repeat('a', 64), 'status' => FacilityDocument::UPLOADED,
        ]);

        ExtractDocument::dispatchSync($doc->id);

        $doc->refresh();
        $this->assertSame('pdf_text', $doc->extraction['source']);
        $this->assertSame('UBP012345', $doc->fields['qr_number']['value']);
    }

    public function test_reading_carries_on_without_zbarimg(): void
    {
        $this->requireTesseract();
        config(['onboarding.ocr.zbarimg' => '/nonexistent/zbarimg']);
        $doc = $this->document('kmpdc_licence', 'kmpdc_facility_licence_2019.png');

        ExtractDocument::dispatchSync($doc->id);

        $doc->refresh();
        $this->assertSame(FacilityDocument::EXTRACTED, $doc->status);
        $this->assertSame('016577', $doc->fields['registration_no']['value']);
        $this->assertArrayNotHasKey('qr_type', $doc->fields);
        $this->assertSame(0, $doc->extraction['qr']);
    }

    public function test_an_unreadable_file_stays_uploaded_for_review_by_eye(): void
    {
        $doc = $this->document('kmpdc_licence', 'kmpdc_facility_licence_2019.png', 'image/heic');

        ExtractDocument::dispatchSync($doc->id);

        $doc->refresh();
        $this->assertSame(FacilityDocument::UPLOADED, $doc->status);
        $this->assertStringContainsString('HEIC', $doc->extraction['error']);
        $this->assertNull($doc->fields);
    }

    public function test_reviewed_or_removed_documents_are_left_alone(): void
    {
        $doc = $this->document('kmpdc_licence', 'kmpdc_facility_licence_2019.png');
        $doc->update(['status' => FacilityDocument::ACCEPTED]);

        ExtractDocument::dispatchSync($doc->id);
        ExtractDocument::dispatchSync(999999);

        $this->assertSame(FacilityDocument::ACCEPTED, $doc->fresh()->status);
        $this->assertNull($doc->fresh()->extraction);
    }

    public function test_the_engine_is_switchable_by_config(): void
    {
        // Any command that prints text works as the "paddle" engine; echo stands in for it here.
        config(['onboarding.ocr.engine' => 'paddle', 'onboarding.ocr.paddle.command' => 'echo "PADDLE READ {input}"']);
        Storage::disk(FacilityDocument::DISK)->put('x.png', file_get_contents(base_path('docs/projects/onboarding-v2/samples/odpc_certificate_2025.png')));

        $read = app(TextExtractor::class)->extract(Storage::disk(FacilityDocument::DISK)->path('x.png'), 'image/png');

        $this->assertSame('paddle', $read['engine']);
        $this->assertSame('ocr', $read['source']);
        $this->assertStringContainsString('PADDLE READ', $read['text']);
    }
}
