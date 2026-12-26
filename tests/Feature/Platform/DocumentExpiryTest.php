<?php

declare(strict_types=1);

namespace Tests\Feature\Platform;

use App\Mail\Onboarding\DocumentExpiring;
use App\Models\FacilityDocument;
use App\Models\FacilityRequest;
use App\Models\OnboardingAudit;
use App\Models\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/** Expiry reminders for verified facilities, on a fake clock (Onboarding v2, phase 7). */
class DocumentExpiryTest extends TestCase
{
    use RefreshDatabase;

    protected bool $tenancy = false;

    protected function setUp(): void
    {
        parent::setUp();
        Tenant::withoutEvents(fn () => Tenant::create([
            'id' => 'lakeside', 'name' => 'Lakeside Health Centre', 'verification_status' => Tenant::VERIFIED,
        ]));
        $request = FacilityRequest::create([
            'facility_name' => 'Lakeside Health Centre', 'contact_name' => 'Amina Otieno',
            'contact_email' => 'amina@lakeside.example', 'contact_phone' => '+254 712 345 678',
            'ownership' => 'private', 'legal_form' => 'business_name', 'contact_role' => 'Director / owner',
            'services' => ['outpatient'], 'mfl_code' => '12345',
        ]);
        $request->forceFill(['status' => FacilityRequest::APPROVED, 'tenant_id' => 'lakeside'])->save();
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function doc(string $type, string $expires, string $status = FacilityDocument::ACCEPTED): FacilityDocument
    {
        return FacilityDocument::create([
            'tenant_id' => 'lakeside', 'type' => $type, 'path' => "lakeside/{$type}/x.pdf", 'original_name' => "{$type}.pdf",
            'mime' => 'application/pdf', 'size' => 10, 'sha256' => str_repeat('a', 64), 'status' => $status,
            'expires_on' => $expires,
        ]);
    }

    private function runOn(string $date): void
    {
        Carbon::setTestNow(Carbon::parse("{$date} 07:15", 'Africa/Nairobi'));
        $this->artisan('tibu:document-expiry')->assertSuccessful();
    }

    public function test_each_reminder_goes_once_at_its_threshold(): void
    {
        Mail::fake();
        $this->doc('kmpdc_licence', '2026-12-31');

        $this->runOn('2026-10-31');
        Mail::assertNothingSent();

        $this->runOn('2026-11-01');
        $this->runOn('2026-11-02');
        Mail::assertSent(DocumentExpiring::class, 1);
        Mail::assertSent(DocumentExpiring::class, fn ($m) => $m->hasTo('amina@lakeside.example') && ! $m->expired
            && str_contains($m->url, '/f/lakeside/setup/documents'));

        $this->runOn('2026-12-01');
        $this->runOn('2027-01-01');
        Mail::assertSent(DocumentExpiring::class, 3);
        Mail::assertSent(DocumentExpiring::class, fn ($m) => $m->expired);
        $this->assertSame(3, OnboardingAudit::query()->where('action', 'expiry_reminder')->count());
    }

    public function test_a_missed_day_still_sends_the_reminder_late(): void
    {
        Mail::fake();
        $this->doc('county_permit', '2027-03-01');

        $this->runOn('2027-02-25'); // the 30- and 7-day marks both passed unseen: only the nearer one goes
        Mail::assertSent(DocumentExpiring::class, 1);
        $this->assertSame('7:2027-03-01', OnboardingAudit::query()->where('action', 'expiry_reminder')->value('new_value'));
    }

    public function test_a_renewal_with_a_new_date_starts_afresh(): void
    {
        Mail::fake();
        $old = $this->doc('county_permit', '2027-03-01');
        $this->runOn('2027-02-22');
        Mail::assertSent(DocumentExpiring::class, 1);

        $old->delete();
        $this->doc('county_permit', '2028-03-01');
        $this->runOn('2027-02-23');
        Mail::assertSent(DocumentExpiring::class, 1);
        $this->runOn('2028-01-31');
        Mail::assertSent(DocumentExpiring::class, 2);
    }

    public function test_unaccepted_documents_and_facilities_in_setup_are_skipped(): void
    {
        Mail::fake();
        $this->doc('odpc_cert', '2026-12-01', FacilityDocument::EXTRACTED);
        $this->runOn('2026-11-15');
        Mail::assertNothingSent();

        Tenant::query()->whereKey('lakeside')->update(['verification_status' => Tenant::SETUP]);
        FacilityDocument::query()->update(['status' => FacilityDocument::ACCEPTED]);
        $this->runOn('2026-11-15');
        Mail::assertNothingSent();
    }
}
