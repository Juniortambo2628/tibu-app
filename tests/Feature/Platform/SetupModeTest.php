<?php

declare(strict_types=1);

namespace Tests\Feature\Platform;

use App\Mail\Onboarding\EmailCode;
use App\Mail\Onboarding\FacilityReady;
use App\Models\CentralUser;
use App\Models\FacilityDocument;
use App\Models\FacilityRequest;
use App\Models\Tenant;
use App\Onboarding\EmailCodes;
use App\Onboarding\PublicSiteDefaults;
use App\Services\FacilityProvisioner;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Mockery\MockInterface;
use RuntimeException;
use Tests\TestCase;

/**
 * After the wizard (Onboarding v2, phase 2): confirm the email with a code,
 * choose a password, and the facility is created in setup mode. Provisioning
 * is faked here; tests/Feature/Tenancy/FacilityIsolationTest does it for real.
 */
class SetupModeTest extends TestCase
{
    use RefreshDatabase;

    protected bool $tenancy = false;

    private const PASSWORD = 'Lakeside-2026!';

    /** Submit the wizard and return the code that was emailed. */
    private function submitWizard(): string
    {
        $this->post('/get-started', GetStartedTest::answers())->assertRedirect('/get-started/verify');

        return $this->lastCode();
    }

    private function lastCode(): string
    {
        $code = null;
        Mail::assertSent(EmailCode::class, function (EmailCode $mail) use (&$code) {
            $code = $mail->code;

            return true;
        });

        return $code;
    }

    private function fakeTenant(): Tenant
    {
        return Tenant::withoutEvents(fn () => Tenant::create([
            'id' => 'lakeside-health-centre', 'name' => 'Lakeside Health Centre', 'tier' => 3,
            'verification_status' => Tenant::SETUP,
        ]));
    }

    public function test_the_code_is_six_digits_hashed_and_shown_on_the_verify_page(): void
    {
        Mail::fake();
        $code = $this->submitWizard();

        $this->assertMatchesRegularExpression('/^\d{6}$/', $code);
        $request = FacilityRequest::sole();
        $this->assertNotSame($code, $request->email_code_hash);
        $this->assertNull($request->email_verified_at);

        $this->get('/get-started/verify')->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Central/GetStartedNotice')
                ->where('notice', 'verify')
                ->where('facilityRequest.contact_email', 'amina@lakeside.example')
                ->missing('facilityRequest.email_code_hash'));
        // Can't skip ahead to the password before confirming.
        $this->get('/get-started/password')->assertRedirect('/get-started/verify');
        $this->post('/get-started/password', ['password' => self::PASSWORD, 'password_confirmation' => self::PASSWORD])
            ->assertRedirect('/get-started/verify');
    }

    public function test_the_verify_page_needs_a_request_in_this_browser(): void
    {
        $this->get('/get-started/verify')->assertRedirect('/get-started');
        $this->get('/get-started/password')->assertRedirect('/get-started');
        $this->get('/get-started/ready')->assertRedirect('/get-started');
    }

    public function test_a_wrong_code_is_refused_and_five_wrong_codes_need_a_new_one(): void
    {
        Mail::fake();
        $code = $this->submitWizard();
        $wrong = $code === '000000' ? '111111' : '000000';

        $this->from('/get-started/verify')->post('/get-started/verify', ['code' => $wrong])
            ->assertRedirect('/get-started/verify')
            ->assertSessionHasErrors(['code' => 'That code isn\'t right. Check the email and try again.']);

        foreach (range(2, EmailCodes::MAX_ATTEMPTS) as $i) {
            $this->post('/get-started/verify', ['code' => $wrong]);
        }

        // Even the right code is refused now.
        $this->post('/get-started/verify', ['code' => $code])
            ->assertSessionHasErrors(['code' => 'Too many wrong codes. Send a new one below.']);
        $this->assertNull(FacilityRequest::sole()->email_verified_at);
    }

    public function test_codes_expire(): void
    {
        Mail::fake();
        $code = $this->submitWizard();

        $this->travel(EmailCodes::TTL_MINUTES + 1)->minutes();

        $this->post('/get-started/verify', ['code' => $code])
            ->assertSessionHasErrors(['code' => 'That code has expired. Send a new one below.']);
    }

    public function test_a_new_code_can_be_sent_after_a_minute_and_replaces_the_old_one(): void
    {
        Mail::fake();
        $first = $this->submitWizard();

        // Too soon: nothing new is sent.
        $this->post('/get-started/verify/resend')->assertRedirect('/get-started/verify');
        Mail::assertSent(EmailCode::class, 1);

        $this->travel(EmailCodes::RESEND_AFTER + 1)->seconds();
        $this->post('/get-started/verify/resend')->assertRedirect('/get-started/verify')->assertSessionHas('code_sent');
        Mail::assertSent(EmailCode::class, 2);

        $second = $this->lastCode();
        if ($first !== $second) {
            $this->post('/get-started/verify', ['code' => $first])->assertSessionHasErrors('code');
        }
        $this->post('/get-started/verify', ['code' => substr($second, 0, 3).' '.substr($second, 3)])
            ->assertRedirect('/get-started/password');
    }

    public function test_confirming_and_choosing_a_password_creates_the_facility_in_setup_mode(): void
    {
        Mail::fake();
        $tenant = $this->fakeTenant();

        $this->mock(FacilityProvisioner::class, function (MockInterface $mock) use ($tenant) {
            $mock->shouldReceive('provision')->once()
                ->withArgs(fn (...$args) => $args === ['Lakeside Health Centre', 3, null, true, 'amina@lakeside.example', self::PASSWORD, Tenant::SETUP])
                ->andReturn(['tenant' => $tenant, 'admin_password' => self::PASSWORD]);
        });
        $this->mock(PublicSiteDefaults::class, fn (MockInterface $mock) => $mock->shouldReceive('applyTo')->once()
            ->withArgs(fn ($t, $r) => $t->is($tenant) && $r->facility_name === 'Lakeside Health Centre'));

        $code = $this->submitWizard();
        $this->post('/get-started/verify', ['code' => $code])->assertRedirect('/get-started/password');
        $this->get('/get-started/password')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('notice', 'password'));

        // The password is checked first.
        $this->post('/get-started/password', ['password' => 'short', 'password_confirmation' => 'short'])
            ->assertSessionHasErrors('password');

        $this->post('/get-started/password', ['password' => self::PASSWORD, 'password_confirmation' => self::PASSWORD])
            ->assertRedirect('/get-started/ready');

        $request = FacilityRequest::sole();
        $this->assertSame(FacilityRequest::APPROVED, $request->status);
        $this->assertSame('lakeside-health-centre', $request->tenant_id);
        $this->assertNotNull($request->email_verified_at);
        $this->assertNull($request->reviewed_by);

        $this->get('/get-started/ready')->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('notice', 'ready')
                ->where('tenant.name', 'Lakeside Health Centre')
                ->where('loginUrl', url('/f/lakeside-health-centre/login')));

        Mail::assertSent(FacilityReady::class, fn (FacilityReady $mail) => $mail->hasTo('amina@lakeside.example')
            && ! str_contains($mail->render(), self::PASSWORD));

        // Done: the verify and password pages are closed to this browser now.
        $this->get('/get-started/verify')->assertRedirect('/get-started');
    }

    public function test_a_failed_provisioning_keeps_the_request_for_the_team(): void
    {
        Mail::fake();
        $this->mock(FacilityProvisioner::class, fn (MockInterface $mock) => $mock->shouldReceive('provision')
            ->andThrow(new RuntimeException('Tenant database pool is exhausted.')));

        $this->post('/get-started/verify', ['code' => $this->submitWizard()]);
        $this->from('/get-started/password')
            ->post('/get-started/password', ['password' => self::PASSWORD, 'password_confirmation' => self::PASSWORD])
            ->assertRedirect('/get-started/password')
            ->assertSessionHasErrors('password');

        $this->assertSame(FacilityRequest::PENDING, FacilityRequest::sole()->status);
        Mail::assertNotSent(FacilityReady::class);
    }

    public function test_a_superadmin_sees_setup_mode_and_can_activate_the_facility(): void
    {
        $tenant = $this->fakeTenant();
        $request = FacilityRequest::create([
            'facility_name' => 'Lakeside Health Centre', 'contact_name' => 'Amina Otieno',
            'contact_email' => 'amina@lakeside.example', 'contact_phone' => '+254 712 345 678',
        ]);
        $request->forceFill([
            'status' => FacilityRequest::APPROVED, 'reviewed_at' => now(),
            'tenant_id' => $tenant->id, 'email_verified_at' => now(),
        ])->save();
        $admin = CentralUser::create(['name' => 'Ops', 'email' => 'ops@okjtech.example', 'password' => 'secret-password']);

        $this->post("/control/facilities/{$tenant->id}/verify")->assertRedirect('/control/login');
        $this->assertTrue($tenant->fresh()->inSetup());

        $this->actingAs($admin, 'central')
            ->get("/control/requests/{$request->id}")
            ->assertInertia(fn (Assert $page) => $page
                ->where('request.tenant_setup', true)
                ->where('request.self_serve', true)
                ->where('request.email_verified', true));

        $this->actingAs($admin, 'central')
            ->get('/control')
            ->assertInertia(fn (Assert $page) => $page->where('facilities.0.setup', true));

        $this->actingAs($admin, 'central')
            ->from("/control/requests/{$request->id}")
            ->post("/control/facilities/{$tenant->id}/verify")
            ->assertRedirect("/control/requests/{$request->id}")
            ->assertSessionHas('success');

        $this->assertFalse($tenant->fresh()->inSetup());
    }

    public function test_superadmins_see_and_open_the_uploaded_documents(): void
    {
        Storage::fake(FacilityDocument::DISK);
        $tenant = $this->fakeTenant();
        $request = FacilityRequest::create([
            'facility_name' => 'Lakeside Health Centre', 'contact_name' => 'Amina Otieno',
            'contact_email' => 'amina@lakeside.example', 'contact_phone' => '+254 712 345 678', 'ownership' => 'private',
        ]);
        $request->forceFill(['status' => FacilityRequest::APPROVED, 'tenant_id' => $tenant->id])->save();
        Storage::disk(FacilityDocument::DISK)->put("{$tenant->id}/kmpdc_licence/a.pdf", '%PDF-1.4');
        $doc = FacilityDocument::create([
            'tenant_id' => $tenant->id, 'type' => 'kmpdc_licence', 'path' => "{$tenant->id}/kmpdc_licence/a.pdf",
            'original_name' => 'licence.pdf', 'mime' => 'application/pdf', 'size' => 8, 'sha256' => str_repeat('a', 64),
        ]);

        $this->get("/control/documents/{$doc->id}")->assertRedirect('/control/login');

        $admin = CentralUser::create(['name' => 'Ops', 'email' => 'ops@okjtech.example', 'password' => 'secret-password']);
        $this->actingAs($admin, 'central')->get("/control/requests/{$request->id}")
            ->assertInertia(fn (Assert $page) => $page
                ->where('documents.0.type', 'kmpdc_licence')
                ->where('documents.0.name', 'licence.pdf')
                ->where('documents.1.name', null));

        $this->actingAs($admin, 'central')->get("/control/documents/{$doc->id}")
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');
    }
}
