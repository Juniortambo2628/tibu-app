<?php

declare(strict_types=1);

namespace Tests\Feature\Platform;

use App\Models\CentralUser;
use App\Models\FacilityRequest;
use App\Models\OnboardingAudit;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** Get Started requests whose email is never confirmed expire after 24 hours (Onboarding v2, phase 2). */
class ExpireRequestsTest extends TestCase
{
    use RefreshDatabase;

    protected bool $tenancy = false;

    private function request(string $name, array $state = []): FacilityRequest
    {
        $request = FacilityRequest::create([
            'facility_name' => $name, 'contact_name' => 'Amina Otieno',
            'contact_email' => 'amina@'.strtolower($name).'.example', 'contact_phone' => '+254 712 345 678',
        ]);
        $request->forceFill($state)->save();

        return $request;
    }

    public function test_unconfirmed_requests_expire_24_hours_after_the_last_code(): void
    {
        $this->freezeTime();
        $stale = $this->request('Stale', ['email_code_sent_at' => now()->subHours(24), 'email_code_hash' => 'hash']);
        $fresh = $this->request('Fresh', ['email_code_sent_at' => now()->subHours(23)]);
        $confirmed = $this->request('Confirmed', ['email_code_sent_at' => now()->subDays(3), 'email_verified_at' => now()->subDays(3)]);
        $legacy = $this->request('Legacy'); // made before the wizard: no code, left for a superadmin
        $legacy->forceFill(['created_at' => now()->subDays(10)])->save();
        $declined = $this->request('Declined', ['email_code_sent_at' => now()->subDays(3), 'status' => FacilityRequest::DECLINED]);

        $this->artisan('tibu:expire-requests')->expectsOutput('1 unconfirmed request(s) expired.')->assertSuccessful();

        $this->assertSame(FacilityRequest::EXPIRED, $stale->fresh()->status);
        $this->assertNull($stale->fresh()->email_code_hash);
        $this->assertTrue(OnboardingAudit::query()->where('facility_request_id', $stale->id)->where('action', 'expired')->exists());
        $this->assertSame(FacilityRequest::PENDING, $fresh->fresh()->status);
        $this->assertSame(FacilityRequest::PENDING, $confirmed->fresh()->status);
        $this->assertSame(FacilityRequest::PENDING, $legacy->fresh()->status);
        $this->assertSame(FacilityRequest::DECLINED, $declined->fresh()->status);

        // An hour later the other one goes too; running again changes nothing else.
        $this->travel(1)->hours();
        $this->artisan('tibu:expire-requests')->expectsOutput('1 unconfirmed request(s) expired.');
        $this->assertSame(FacilityRequest::EXPIRED, $fresh->fresh()->status);
        $this->assertSame(1, OnboardingAudit::query()->where('facility_request_id', $stale->id)->count());
    }

    public function test_expired_requests_leave_the_queue_and_have_their_own_tab(): void
    {
        $admin = CentralUser::create(['name' => 'Ops', 'email' => 'ops@okjtech.example', 'password' => 'secret-password']);
        $this->request('Stale', ['email_code_sent_at' => now()->subDays(2)]);
        $this->artisan('tibu:expire-requests');

        $this->actingAs($admin, 'central')->get('/control/requests')
            ->assertInertia(fn (Assert $page) => $page->where('counts.pending', 0)->where('counts.expired', 1));
        $this->actingAs($admin, 'central')->get('/control/requests?status=expired')
            ->assertInertia(fn (Assert $page) => $page->where('requests.data.0.facility_name', 'Stale'));
    }

    public function test_it_is_scheduled(): void
    {
        $this->artisan('schedule:list')->expectsOutputToContain('tibu:expire-requests');
    }
}
