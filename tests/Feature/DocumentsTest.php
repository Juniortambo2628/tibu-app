<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Mail\Onboarding\DocumentsSubmitted;
use App\Models\FacilityDocument;
use App\Models\FacilityRequest;
use App\Models\OnboardingAudit;
use App\Models\Role;
use App\Models\Tenant;
use App\Models\User;
use App\Onboarding\DocumentTypes;
use Database\Seeders\RolePermissionsSeeder;
use Database\Seeders\SyncSpatieRolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** Verification documents (Onboarding v2, phase 3): the checklist and uploads. */
class DocumentsTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        foreach (['admin', 'doctor', 'nurse', 'receptionist', 'lab_technician', 'pharmacist', 'patient'] as $name) {
            Role::firstOrCreate(['role_name' => $name]);
        }
        $this->seed(SyncSpatieRolesSeeder::class);
        $this->seed(RolePermissionsSeeder::class);

        $user = User::factory()->create(['role_id' => Role::where('role_name', 'admin')->value('role_id')]);
        $user->assignRole('admin');

        return $user;
    }

    private function facilityRequest(array $overrides = []): FacilityRequest
    {
        $request = FacilityRequest::create(array_merge([
            'facility_name' => 'Test Facility', 'contact_name' => 'Amina Otieno',
            'contact_email' => 'amina@lakeside.example', 'contact_phone' => '+254 712 345 678',
            'ownership' => 'private', 'services' => ['outpatient'], 'contact_role' => 'Medical superintendent',
        ], $overrides));
        $request->forceFill(['tenant_id' => self::TEST_TENANT, 'status' => FacilityRequest::APPROVED])->save();

        return $request;
    }

    /** @return array<string, string> type => need */
    private function needs(FacilityRequest $request): array
    {
        return collect(DocumentTypes::checklist($request))->pluck('need', 'type')->all();
    }

    private function pdf(string $name = 'licence.pdf', int $kb = 200): UploadedFile
    {
        return UploadedFile::fake()->create($name, $kb, 'application/pdf');
    }

    public function test_the_checklist_follows_the_wizard_answers(): void
    {
        $basic = $this->needs($this->facilityRequest());
        $this->assertSame('required', $basic['kmpdc_licence']);
        $this->assertSame('required', $basic['odpc_cert']);
        $this->assertSame('optional', $basic['cr12']); // legal form not given yet
        $this->assertSame('conditional', $basic['authorisation_letter']); // not the owner
        foreach (['pharmacy_licence', 'lab_licence', 'imaging_licence', 'ambulance_registration'] as $type) {
            $this->assertArrayNotHasKey($type, $basic);
        }

        $full = $this->needs(new FacilityRequest([
            'ownership' => 'private', 'legal_form' => 'company', 'contact_role' => 'Director / owner',
            'services' => ['pharmacy', 'laboratory', 'imaging', 'emergency'],
        ]));
        $this->assertSame('conditional', $full['cr12']);
        $this->assertArrayNotHasKey('authorisation_letter', $full);
        foreach (['pharmacy_licence', 'lab_licence', 'imaging_licence', 'ambulance_registration'] as $type) {
            $this->assertSame('conditional', $full[$type]);
        }

        $soleTrader = $this->needs(new FacilityRequest(['ownership' => 'private', 'legal_form' => 'business_name']));
        $this->assertArrayNotHasKey('cr12', $soleTrader);

        $county = $this->needs(new FacilityRequest(['ownership' => 'county_government', 'services' => ['ambulance']]));
        $this->assertArrayNotHasKey('cr12', $county);
        $this->assertArrayNotHasKey('county_permit', $county);
        $this->assertSame('optional', $county['business_reg']);
        $this->assertSame('conditional', $county['ambulance_registration']);
    }

    public function test_the_page_lists_the_slots_and_asks_how_the_facility_is_registered(): void
    {
        $this->facilityRequest(['services' => ['pharmacy']]);
        $admin = $this->admin();

        $this->actingAs($admin)->get('/setup/documents')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Setup/Documents')
                ->where('askLegalForm', true)
                ->where('progress.done', 0)
                ->where('slots.0.type', 'kmpdc_licence')
                ->where('slots', fn ($slots) => collect($slots)->contains('type', 'pharmacy_licence')));

        $this->actingAs($admin)->post('/setup/documents/legal-form', ['legal_form' => 'company'])->assertSessionHas('success');
        $this->assertSame('company', FacilityRequest::sole()->legal_form);
        $this->actingAs($admin)->get('/setup/documents')
            ->assertInertia(fn (Assert $page) => $page->where('slots', fn ($slots) => collect($slots)->firstWhere('type', 'cr12')['need'] === 'conditional'));
    }

    public function test_upload_replace_view_and_delete(): void
    {
        Storage::fake(FacilityDocument::DISK);
        $this->facilityRequest();
        $admin = $this->admin();

        $this->actingAs($admin)->post('/setup/documents/upload/kmpdc_licence', ['file' => $this->pdf()])
            ->assertSessionHasNoErrors()->assertSessionHas('success');

        $doc = FacilityDocument::sole();
        $this->assertSame(self::TEST_TENANT, $doc->tenant_id);
        $this->assertSame('uploaded', $doc->status);
        $this->assertSame('application/pdf', $doc->mime);
        $this->assertSame(64, strlen($doc->sha256));
        $this->assertStringContainsString($admin->email, $doc->uploaded_by);
        $this->assertStringStartsWith(self::TEST_TENANT.'/kmpdc_licence/', $doc->path);
        Storage::disk(FacilityDocument::DISK)->assertExists($doc->path);

        // View: private, inline, never sniffed.
        $this->actingAs($admin)->get("/setup/documents/{$doc->id}")
            ->assertOk()
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('Content-Type', 'application/pdf');

        // Replace: one current file per slot, the old file is gone.
        $this->actingAs($admin)->post('/setup/documents/upload/kmpdc_licence', ['file' => $this->pdf('licence-2026.pdf')]);
        $new = FacilityDocument::sole();
        $this->assertSame('licence-2026.pdf', $new->original_name);
        Storage::disk(FacilityDocument::DISK)->assertMissing($doc->path);

        $this->actingAs($admin)->delete("/setup/documents/{$new->id}")->assertSessionHas('success');
        $this->assertSame(0, FacilityDocument::count());
        Storage::disk(FacilityDocument::DISK)->assertMissing($new->path);
    }

    public function test_bad_files_and_unknown_types_are_refused(): void
    {
        Storage::fake(FacilityDocument::DISK);
        $admin = $this->admin();

        $this->actingAs($admin)->post('/setup/documents/upload/kmpdc_licence', [
            'file' => UploadedFile::fake()->create('logo.svg', 4, 'image/svg+xml'),
        ])->assertSessionHasErrors('file');

        $this->actingAs($admin)->post('/setup/documents/upload/kmpdc_licence', [
            'file' => $this->pdf('huge.pdf', DocumentTypes::MAX_KB + 1),
        ])->assertSessionHasErrors('file');

        $this->actingAs($admin)->post('/setup/documents/upload/not_a_type', ['file' => $this->pdf()])->assertNotFound();
        $this->assertSame(0, FacilityDocument::count());
    }

    public function test_another_facilitys_documents_are_out_of_reach(): void
    {
        Storage::fake(FacilityDocument::DISK);
        Storage::disk(FacilityDocument::DISK)->put('other/kmpdc_licence/x.pdf', '%PDF-1.4');
        $other = FacilityDocument::create([
            'tenant_id' => 'other-facility', 'type' => 'kmpdc_licence', 'path' => 'other/kmpdc_licence/x.pdf',
            'original_name' => 'x.pdf', 'mime' => 'application/pdf', 'size' => 8, 'sha256' => str_repeat('a', 64),
        ]);
        $admin = $this->admin();

        $this->actingAs($admin)->get("/setup/documents/{$other->id}")->assertNotFound();
        $this->actingAs($admin)->delete("/setup/documents/{$other->id}")->assertNotFound();
        $this->assertSame(1, FacilityDocument::count());
    }

    public function test_the_setup_checklist_step_is_done_once_documents_are_submitted(): void
    {
        Storage::fake(FacilityDocument::DISK);
        Mail::fake();
        $this->inSetup();
        $request = $this->facilityRequest(['contact_role' => 'Director / owner', 'legal_form' => 'business_name']);
        $admin = $this->admin();

        $this->actingAs($admin)->get('/setup')
            ->assertInertia(fn (Assert $page) => $page->where('steps.6.key', 'documents')->where('steps.6.done', false));

        $this->uploadRequired($admin, $request);
        $this->actingAs($admin)->get('/setup')
            ->assertInertia(fn (Assert $page) => $page->where('steps.6.done', false)->where('inReview', false));

        $this->actingAs($admin)->post('/setup/documents/submit')->assertSessionHasNoErrors();
        $this->actingAs($admin)->get('/setup')
            ->assertInertia(fn (Assert $page) => $page->where('steps.6.done', true)->where('inReview', true)->where('inSetup', true));
    }

    public function test_submitting_needs_every_required_document_and_none_rejected(): void
    {
        Storage::fake(FacilityDocument::DISK);
        Mail::fake();
        config(['tibu.onboarding_notify' => ['review@okjtech.example']]);
        $this->inSetup();
        $request = $this->facilityRequest(['contact_role' => 'Director / owner', 'legal_form' => 'business_name']);
        $admin = $this->admin();

        $this->actingAs($admin)->post('/setup/documents/submit')->assertSessionHasErrors('submit');
        $this->assertSame(Tenant::SETUP, $this->verificationStatus());

        $this->uploadRequired($admin, $request);
        FacilityDocument::query()->where('type', 'kmpdc_licence')->update(['status' => FacilityDocument::REJECTED]);
        $this->actingAs($admin)->get('/setup/documents')
            ->assertInertia(fn (Assert $page) => $page->where('review.status', Tenant::SETUP)->has('review.missing', 1));
        $this->actingAs($admin)->post('/setup/documents/submit')->assertSessionHasErrors('submit');

        // Replacing the rejected one clears the way.
        $this->actingAs($admin)->post('/setup/documents/upload/kmpdc_licence', ['file' => $this->pdf()])->assertSessionHasNoErrors();
        $this->actingAs($admin)->post('/setup/documents/submit')->assertSessionHasNoErrors();

        $this->assertSame(Tenant::IN_REVIEW, $this->verificationStatus());
        $this->assertNotNull($request->fresh()->submitted_at);
        $this->assertTrue(OnboardingAudit::query()->where('facility_request_id', $request->id)->where('action', 'submitted')->exists());
        Mail::assertSent(DocumentsSubmitted::class);

        // A second submit is a no-op: no second email.
        $this->actingAs($admin)->post('/setup/documents/submit')->assertNotFound();
        Mail::assertSent(DocumentsSubmitted::class, 1);
    }

    public function test_documents_are_locked_while_in_review_and_clinical_pages_stay_closed(): void
    {
        Storage::fake(FacilityDocument::DISK);
        Mail::fake();
        $this->inSetup();
        $request = $this->facilityRequest(['contact_role' => 'Director / owner', 'legal_form' => 'business_name']);
        $admin = $this->admin();
        $this->uploadRequired($admin, $request);
        $this->actingAs($admin)->post('/setup/documents/submit')->assertSessionHasNoErrors();

        $doc = FacilityDocument::query()->where('type', 'kmpdc_licence')->firstOrFail();
        $this->actingAs($admin)->post('/setup/documents/upload/kmpdc_licence', ['file' => $this->pdf('new.pdf')])
            ->assertRedirect()->assertSessionHas('info');
        $this->actingAs($admin)->delete("/setup/documents/{$doc->id}")->assertRedirect()->assertSessionHas('info');
        $this->assertSame('licence.pdf', $doc->fresh()->original_name);

        // Still unverified: clinical routes redirect to the checklist.
        $this->actingAs($admin)->get('/patients')->assertRedirect(route('setup.index'));
        $this->actingAs($admin)->get('/setup/documents')->assertOk();
    }

    private function inSetup(): void
    {
        Tenant::query()->whereKey(self::TEST_TENANT)->update(['verification_status' => Tenant::SETUP]);
        tenant()->verification_status = Tenant::SETUP;
    }

    private function verificationStatus(): string
    {
        return Tenant::query()->whereKey(self::TEST_TENANT)->value('verification_status');
    }

    private function uploadRequired(User $admin, FacilityRequest $request): void
    {
        foreach (DocumentTypes::requiredTypes($request) as $type) {
            $this->actingAs($admin)->post("/setup/documents/upload/{$type}", ['file' => $this->pdf()])->assertSessionHasNoErrors();
        }
    }
}
