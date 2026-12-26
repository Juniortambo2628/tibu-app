<?php

declare(strict_types=1);

namespace Tests\Feature\Platform;

use App\Mail\Onboarding\ChangesRequested;
use App\Mail\Onboarding\FacilityVerified;
use App\Models\CentralUser;
use App\Models\FacilityDocument;
use App\Models\FacilityRequest;
use App\Models\OnboardingAudit;
use App\Models\Tenant;
use App\Onboarding\DocumentTypes;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** The superadmin verification review (Onboarding v2, phase 5). */
class DocumentReviewTest extends TestCase
{
    use RefreshDatabase;

    protected bool $tenancy = false;

    private CentralUser $admin;

    private Tenant $tenant;

    private FacilityRequest $request;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = CentralUser::create(['name' => 'Ops', 'email' => 'ops@okjtech.example', 'password' => 'secret-password']);
        $this->tenant = Tenant::withoutEvents(fn () => Tenant::create([
            'id' => 'lakeside', 'name' => 'Lakeside Health Centre', 'verification_status' => Tenant::SETUP,
        ]));
        $this->request = FacilityRequest::create([
            'facility_name' => 'Lakeside Health Centre', 'contact_name' => 'Amina Otieno',
            'contact_email' => 'amina@lakeside.example', 'contact_phone' => '+254 712 345 678',
            'ownership' => 'private', 'legal_form' => 'business_name', 'contact_role' => 'Director / owner',
            'services' => ['outpatient'], 'mfl_code' => '12345',
        ]);
        $this->request->forceFill(['status' => FacilityRequest::APPROVED, 'tenant_id' => 'lakeside'])->save();
    }

    private function doc(string $type, array $overrides = []): FacilityDocument
    {
        return FacilityDocument::create(array_merge([
            'tenant_id' => 'lakeside', 'type' => $type, 'path' => "lakeside/{$type}/x.pdf", 'original_name' => "{$type}.pdf",
            'mime' => 'application/pdf', 'size' => 10, 'sha256' => str_repeat('a', 64), 'status' => FacilityDocument::EXTRACTED,
        ], $overrides));
    }

    private function url(FacilityDocument $doc, string $suffix = ''): string
    {
        return "/control/requests/{$this->request->id}/documents/{$doc->id}{$suffix}";
    }

    public function test_review_is_for_superadmins_only(): void
    {
        $doc = $this->doc('kmpdc_licence');

        $this->get($this->url($doc))->assertRedirect('/control/login');
        $this->put($this->url($doc), ['fields' => ['level' => '4']])->assertRedirect('/control/login');
        $this->post($this->url($doc, '/accept'))->assertRedirect('/control/login');
        $this->post("/control/requests/{$this->request->id}/verify")->assertRedirect('/control/login');
        $this->assertSame(FacilityDocument::EXTRACTED, $doc->fresh()->status);
    }

    public function test_the_page_shows_ocr_values_beside_the_file_and_empty_inputs_for_manual_types(): void
    {
        $licence = $this->doc('kmpdc_licence', ['fields' => [
            'level' => ['value' => '3A', 'confidence' => 0.85, 'source' => 'ocr'],
        ], 'extraction' => ['source' => 'ocr', 'engine' => 'tesseract', 'manual' => false]]);
        $id = $this->doc('director_id', ['extraction' => ['manual' => true]]);

        $this->actingAs($this->admin, 'central')->get($this->url($licence))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Control/Requests/Document')
                ->where('document.url', route('control.documents.show', $licence))
                ->where('fields', fn ($fields) => collect($fields)->firstWhere('name', 'level')['value'] === '3A'
                    && collect($fields)->firstWhere('name', 'level')['confidence'] == 0.85
                    && collect($fields)->firstWhere('name', 'registration_no')['value'] === ''));

        $this->actingAs($this->admin, 'central')->get($this->url($id))
            ->assertInertia(fn (Assert $page) => $page
                ->where('document.manual', true)
                ->where('fields.0.name', 'full_name')
                ->where('fields.0.value', ''));
    }

    public function test_a_document_of_another_facility_is_not_reachable_through_this_request(): void
    {
        $other = $this->doc('kmpdc_licence', ['tenant_id' => 'elsewhere']);

        $this->actingAs($this->admin, 'central')->get($this->url($other))->assertNotFound();
        $this->actingAs($this->admin, 'central')->post($this->url($other, '/accept'))->assertNotFound();
    }

    public function test_corrections_are_saved_as_manual_and_audited_old_to_new(): void
    {
        $doc = $this->doc('kmpdc_licence', ['fields' => [
            'level' => ['value' => '3A', 'confidence' => 0.85, 'source' => 'ocr'],
            'max_inpatients' => ['value' => 4, 'confidence' => 0.6, 'source' => 'ocr'],
        ]]);

        $this->actingAs($this->admin, 'central')->put($this->url($doc), [
            'fields' => ['level' => '3A', 'max_inpatients' => '0', 'registration_no' => '016577'],
            'expires_on' => '2019-12-31',
        ])->assertSessionHas('success');

        $doc->refresh();
        $this->assertSame('3A', $doc->fields['level']['value']);
        $this->assertSame('ocr', $doc->fields['level']['source']); // unchanged stays as read
        $this->assertSame(['0', 'manual'], [$doc->fields['max_inpatients']['value'], $doc->fields['max_inpatients']['source']]);
        $this->assertEquals(1, $doc->fields['max_inpatients']['confidence']); // JSON stores 1.0 as 1
        $this->assertSame('016577', $doc->fields['registration_no']['value']);
        $this->assertSame('2019-12-31', $doc->expires_on->toDateString());

        $audit = OnboardingAudit::query()->where('facility_document_id', $doc->id)->get();
        $this->assertCount(3, $audit);
        $edit = $audit->firstWhere('field', 'max_inpatients');
        $this->assertSame(['4', '0', $this->admin->id], [$edit->old_value, $edit->new_value, $edit->central_user_id]);
    }

    public function test_accept_and_reject_with_a_reason_the_facility_sees(): void
    {
        $doc = $this->doc('odpc_cert');

        $this->actingAs($this->admin, 'central')->post($this->url($doc, '/reject'), ['reason' => 'other'])
            ->assertSessionHasErrors('note');
        $this->actingAs($this->admin, 'central')->post($this->url($doc, '/reject'), ['reason' => 'expired', 'note' => 'It ended in August.'])
            ->assertSessionHas('success');

        $doc->refresh();
        $this->assertSame(FacilityDocument::REJECTED, $doc->status);
        $this->assertSame(DocumentTypes::REJECT_REASONS['expired'].' It ended in August.', $doc->reject_reason);
        $this->assertSame($this->admin->id, $doc->reviewed_by);

        $this->actingAs($this->admin, 'central')->post($this->url($doc, '/accept'))->assertSessionHas('success');
        $this->assertSame(FacilityDocument::ACCEPTED, $doc->fresh()->status);
        $this->assertNull($doc->fresh()->reject_reason);
        $this->assertSame(['document_rejected', 'document_accepted'],
            OnboardingAudit::query()->orderBy('id')->pluck('action')->all());
    }

    public function test_verifying_needs_every_required_document_accepted_then_unlocks_and_emails(): void
    {
        Mail::fake();
        $required = DocumentTypes::requiredTypes($this->request);
        foreach ($required as $type) {
            $this->doc($type, ['status' => FacilityDocument::ACCEPTED]);
        }
        FacilityDocument::query()->where('type', 'odpc_cert')->update(['status' => FacilityDocument::EXTRACTED]);

        $this->actingAs($this->admin, 'central')->post("/control/requests/{$this->request->id}/verify")
            ->assertSessionHasErrors(['request' => 'Accept every required document first. Still open: ODPC registration certificate.']);
        $this->assertTrue($this->tenant->fresh()->inSetup());

        FacilityDocument::query()->where('type', 'odpc_cert')->update(['status' => FacilityDocument::ACCEPTED]);
        $this->actingAs($this->admin, 'central')->post("/control/requests/{$this->request->id}/verify")->assertSessionHas('success');

        $this->assertFalse($this->tenant->fresh()->inSetup());
        $this->assertNotNull($this->request->fresh()->verified_at);
        Mail::assertSent(FacilityVerified::class, fn ($mail) => $mail->hasTo('amina@lakeside.example')
            && str_contains($mail->url, '/f/lakeside/login'));
        $this->assertTrue(OnboardingAudit::query()->where('action', 'approved')->exists());
    }

    public function test_requesting_changes_tells_the_facility_what_to_fix(): void
    {
        Mail::fake();
        $this->doc('kmpdc_licence', ['status' => FacilityDocument::REJECTED, 'reject_reason' => 'This is a payment receipt.']);

        $this->actingAs($this->admin, 'central')->post("/control/requests/{$this->request->id}/request-changes", ['note' => ''])
            ->assertSessionHasErrors('note');
        $this->actingAs($this->admin, 'central')->post("/control/requests/{$this->request->id}/request-changes", [
            'note' => 'Please upload this year\'s licence.',
        ])->assertSessionHas('success');

        $request = $this->request->fresh();
        $this->assertNotNull($request->changes_requested_at);
        $this->assertSame('Please upload this year\'s licence.', $request->changes_note);
        Mail::assertSent(ChangesRequested::class, fn (ChangesRequested $mail) => $mail->hasTo('amina@lakeside.example')
            && $mail->rejected === [['label' => DocumentTypes::TYPES['kmpdc_licence']['label'], 'reason' => 'This is a payment receipt.']]
            && str_contains($mail->render(), 'payment receipt'));

        $this->actingAs($this->admin, 'central')->get("/control/requests/{$this->request->id}")
            ->assertInertia(fn (Assert $page) => $page
                ->where('request.changes_note', 'Please upload this year\'s licence.')
                ->where('audit.0.action', 'changes_requested')
                ->where('documents.0.review_url', fn ($url) => str_contains($url, "/control/requests/{$this->request->id}/documents/")));
    }

    public function test_submitted_facilities_have_their_own_tab_and_changes_send_them_back_to_setup(): void
    {
        Mail::fake();
        $this->tenant->update(['verification_status' => Tenant::IN_REVIEW]);
        $this->request->forceFill(['submitted_at' => now()])->save();

        $this->actingAs($this->admin, 'central')->get('/control/requests?status=in_review')
            ->assertInertia(fn (Assert $page) => $page
                ->where('status', 'in_review')
                ->where('counts.in_review', 1)
                ->where('requests.data.0.id', $this->request->id));
        $this->actingAs($this->admin, 'central')->get("/control/requests/{$this->request->id}")
            ->assertInertia(fn (Assert $page) => $page->where('request.in_review', true)->where('request.tenant_setup', true));

        $this->actingAs($this->admin, 'central')->post("/control/requests/{$this->request->id}/request-changes", [
            'note' => 'The licence is last year\'s.',
        ])->assertSessionHas('success');

        $this->assertSame(Tenant::SETUP, $this->tenant->fresh()->verification_status);
        $this->assertNull($this->request->fresh()->submitted_at);
        $this->actingAs($this->admin, 'central')->get('/control/requests?status=in_review')
            ->assertInertia(fn (Assert $page) => $page->where('counts.in_review', 0)->has('requests.data', 0));
    }

    public function test_a_facility_in_review_can_be_verified(): void
    {
        Mail::fake();
        $this->tenant->update(['verification_status' => Tenant::IN_REVIEW]);
        foreach (DocumentTypes::requiredTypes($this->request) as $type) {
            $this->doc($type, ['status' => FacilityDocument::ACCEPTED]);
        }

        $this->actingAs($this->admin, 'central')->post("/control/requests/{$this->request->id}/verify")->assertSessionHas('success');

        $this->assertSame(Tenant::VERIFIED, $this->tenant->fresh()->verification_status);
    }

    public function test_asking_a_verified_facility_for_changes_keeps_it_verified(): void
    {
        Mail::fake();
        $this->tenant->update(['verification_status' => Tenant::VERIFIED]);

        $this->actingAs($this->admin, 'central')->post("/control/requests/{$this->request->id}/request-changes", [
            'note' => 'Please upload the renewed licence.',
        ])->assertSessionHas('success');

        $this->assertSame(Tenant::VERIFIED, $this->tenant->fresh()->verification_status);
    }

    public function test_the_mfl_code_can_be_ticked_as_verified_on_kmhfl(): void
    {
        $this->actingAs($this->admin, 'central')->post("/control/requests/{$this->request->id}/mfl-verified", ['verified' => true]);
        $this->assertNotNull($this->request->fresh()->mfl_verified_at);

        $this->actingAs($this->admin, 'central')->post("/control/requests/{$this->request->id}/mfl-verified", ['verified' => false]);
        $this->assertNull($this->request->fresh()->mfl_verified_at);
        $this->assertSame(['yes', 'no'], OnboardingAudit::query()->where('action', 'mfl_verified')->orderBy('id')->pluck('new_value')->all());
    }
}
