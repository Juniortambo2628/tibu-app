<?php

declare(strict_types=1);

namespace Tests\Feature\Platform;

use App\Mail\Onboarding\FacilityReady;
use App\Models\CentralUser;
use App\Models\FacilityRequest;
use App\Models\Tenant;
use App\Services\FacilityProvisioner;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia as Assert;
use Mockery\MockInterface;
use RuntimeException;
use Tests\TestCase;

/**
 * The control-plane onboarding queue. Provisioning itself is faked here; real
 * provisioning from an approved request is covered in
 * tests/Feature/Tenancy/FacilityIsolationTest.
 */
class FacilityRequestQueueTest extends TestCase
{
    use RefreshDatabase;

    protected bool $tenancy = false;

    private CentralUser $admin;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = CentralUser::create(['name' => 'Ops', 'email' => 'ops@okjtech.example', 'password' => 'secret-password']);
    }

    private function pendingRequest(array $overrides = []): FacilityRequest
    {
        return FacilityRequest::create(array_merge([
            'facility_name' => 'Lakeside Health Centre',
            'tier' => 3,
            'county' => 'Kisumu',
            'contact_name' => 'Amina Otieno',
            'contact_email' => 'amina@lakeside.example',
            'contact_phone' => '+254 712 345 678',
        ], $overrides));
    }

    public function test_the_queue_is_for_signed_in_superadmins_only(): void
    {
        $request = $this->pendingRequest();

        $this->get('/control/requests')->assertRedirect('/control/login');
        $this->get("/control/requests/{$request->id}")->assertRedirect('/control/login');
        $this->post("/control/requests/{$request->id}/approve", ['facility_name' => 'X'])->assertRedirect('/control/login');
        $this->assertSame(FacilityRequest::PENDING, $request->fresh()->status);
    }

    public function test_waiting_requests_are_listed_and_counted_in_the_header(): void
    {
        $this->pendingRequest();
        $this->pendingRequest(['facility_name' => 'Hilltop Clinic', 'contact_email' => 'hq@hilltop.example']);
        $this->pendingRequest(['facility_name' => 'Old Request'])->forceFill(['status' => FacilityRequest::DECLINED])->save();

        $this->actingAs($this->admin, 'central')
            ->get('/control/requests')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Control/Requests/Index')
                ->where('status', 'pending')
                ->has('requests.data', 2)
                ->where('requests.data.0.facility_name', 'Lakeside Health Centre')
                ->where('requests.data.1.facility_name', 'Hilltop Clinic')
                ->where('counts.pending', 2)
                // The menu badge.
                ->where('control.pending_requests', 2));

        $this->actingAs($this->admin, 'central')
            ->get('/control/requests?status=declined')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('requests.data', 1)
                ->where('requests.data.0.facility_name', 'Old Request'));
    }

    public function test_approving_provisions_the_facility_with_the_applicant_as_admin(): void
    {
        Mail::fake();
        $request = $this->pendingRequest();
        $tenant = Tenant::withoutEvents(fn () => Tenant::create(['id' => 'lakeside-clinic', 'name' => 'Lakeside Clinic', 'tier' => 2]));

        $this->mock(FacilityProvisioner::class, function (MockInterface $mock) use ($tenant) {
            $mock->shouldReceive('provision')->once()
                ->with('Lakeside Clinic', 2, null, true, 'amina@lakeside.example')
                ->andReturn(['tenant' => $tenant, 'admin_password' => 'generated-once']);
        });

        $this->actingAs($this->admin, 'central')
            ->post("/control/requests/{$request->id}/approve", ['facility_name' => 'Lakeside Clinic', 'tier' => 2])
            ->assertRedirect('/control')
            ->assertSessionHas('provisioned', fn ($p) => $p['id'] === 'lakeside-clinic'
                && $p['admin_password'] === 'generated-once'
                && $p['admin_login'] === 'amina@lakeside.example');

        $request->refresh();
        $this->assertSame(FacilityRequest::APPROVED, $request->status);
        $this->assertSame('lakeside-clinic', $request->tenant_id);
        $this->assertSame($this->admin->id, $request->reviewed_by);
        $this->assertNotNull($request->reviewed_at);

        // The applicant gets the sign-in link, never the password.
        Mail::assertSent(FacilityReady::class, function (FacilityReady $mail) {
            $html = $mail->render();

            return $mail->hasTo('amina@lakeside.example')
                && str_contains($html, '/f/lakeside-clinic/login')
                && ! str_contains($html, 'generated-once');
        });
    }

    public function test_a_request_is_never_handled_twice(): void
    {
        $request = $this->pendingRequest();
        $request->forceFill(['status' => FacilityRequest::APPROVED, 'tenant_id' => 'lakeside'])->save();

        $this->mock(FacilityProvisioner::class, fn (MockInterface $mock) => $mock->shouldNotReceive('provision'));

        $this->actingAs($this->admin, 'central')
            ->post("/control/requests/{$request->id}/approve", ['facility_name' => 'Lakeside'])
            ->assertRedirect("/control/requests/{$request->id}")
            ->assertSessionHasErrors('request');

        $this->actingAs($this->admin, 'central')
            ->post("/control/requests/{$request->id}/decline", ['review_note' => 'Changed my mind'])
            ->assertSessionHasErrors('request');

        $this->assertSame(FacilityRequest::APPROVED, $request->fresh()->status);
    }

    public function test_a_failed_provisioning_returns_the_request_to_the_queue(): void
    {
        Mail::fake();
        $request = $this->pendingRequest();

        $this->mock(FacilityProvisioner::class, fn (MockInterface $mock) => $mock->shouldReceive('provision')
            ->andThrow(new RuntimeException('Tenant database pool is exhausted.')));

        $this->actingAs($this->admin, 'central')
            ->post("/control/requests/{$request->id}/approve", ['facility_name' => 'Lakeside Health Centre'])
            ->assertRedirect("/control/requests/{$request->id}")
            ->assertSessionHasErrors(['request' => 'Tenant database pool is exhausted.']);

        $request->refresh();
        $this->assertSame(FacilityRequest::PENDING, $request->status);
        $this->assertNull($request->reviewed_by);
        Mail::assertNothingSent();
    }

    public function test_declining_needs_a_reason_and_keeps_it_on_record(): void
    {
        $request = $this->pendingRequest();

        $this->actingAs($this->admin, 'central')
            ->post("/control/requests/{$request->id}/decline", ['review_note' => ''])
            ->assertSessionHasErrors('review_note');
        $this->assertSame(FacilityRequest::PENDING, $request->fresh()->status);

        $this->actingAs($this->admin, 'central')
            ->post("/control/requests/{$request->id}/decline", ['review_note' => 'Duplicate of an existing facility.'])
            ->assertRedirect('/control/requests');

        $request->refresh();
        $this->assertSame(FacilityRequest::DECLINED, $request->status);
        $this->assertSame('Duplicate of an existing facility.', $request->review_note);

        $this->actingAs($this->admin, 'central')
            ->get("/control/requests/{$request->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Control/Requests/Show')
                ->where('request.review_note', 'Duplicate of an existing facility.')
                // No approve/decline forms once handled.
                ->where('request.pending', false));
    }
}
