<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Http\Middleware\EnsureFacilityVerified;
use App\Models\Role;
use App\Models\Tenant;
use App\Models\User;
use Database\Seeders\RolePermissionsSeeder;
use Database\Seeders\SyncSpatieRolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * Setup mode (Onboarding v2): a facility made from the Get Started wizard can
 * brand itself and add co-admins, but clinical features wait for verification.
 */
class SetupModeAccessTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Tenant::query()->whereKey(self::TEST_TENANT)->update(['verification_status' => Tenant::SETUP]);
        tenant()->verification_status = Tenant::SETUP;
    }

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

    public function test_the_admin_lands_on_the_setup_checklist(): void
    {
        $admin = $this->admin();
        $this->actingAs($admin)->get('/dashboard')->assertRedirect('/setup');

        $this->actingAs($admin)->get('/setup')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Setup/Index')
                ->where('inSetup', true)
                ->where('facility.setup', true)
                ->where('steps.0.key', 'email')
                ->where('steps.0.done', true)
                // One admin so far: inviting a co-admin is still to do.
                ->where('steps.4.key', 'co_admin')
                ->where('steps.4.done', false));
    }

    public function test_staff_can_sign_in(): void
    {
        $admin = $this->admin();

        $this->post('/login', ['email' => $admin->email, 'password' => 'password'])
            ->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($admin);
    }

    public function test_clinical_pages_are_locked_with_a_message(): void
    {
        $admin = $this->admin();

        foreach (['/patients', '/appointments', '/invoices', '/lab/requests'] as $url) {
            $this->actingAs($admin)->get($url)
                ->assertRedirect('/setup')
                ->assertSessionHas('info', EnsureFacilityVerified::MESSAGE);
        }

        $this->actingAs($admin)->getJson('/patients')->assertForbidden();
    }

    public function test_setup_tasks_stay_open(): void
    {
        $admin = $this->admin();

        foreach (['/profile', '/admin/settings', '/admin/cms', '/users', '/users/create'] as $url) {
            $this->actingAs($admin)->get($url)->assertOk();
        }
    }

    public function test_public_pages_are_a_staff_only_preview_and_take_no_bookings(): void
    {
        $this->get('/login')->assertOk();
        $this->get('/')->assertForbidden();
        $this->post('/contact', ['name' => 'Jane', 'email' => 'jane@example.com', 'message' => 'Hi'])->assertForbidden();

        $this->actingAs($this->admin())->get('/')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Website/Home')->where('facility.setup', true));
    }

    public function test_a_verified_facility_is_not_affected(): void
    {
        Tenant::query()->whereKey(self::TEST_TENANT)->update(['verification_status' => Tenant::VERIFIED]);
        tenant()->verification_status = Tenant::VERIFIED;

        $admin = $this->admin();
        $this->actingAs($admin)->get('/patients')->assertOk();
        $this->actingAs($admin)->get('/setup')
            ->assertInertia(fn (Assert $page) => $page->where('inSetup', false)->where('facility.setup', false));
    }
}
