<?php

declare(strict_types=1);

namespace Tests\Feature\Platform;

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\CentralUser;
use App\Models\FacilityRequest;
use App\Models\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** The control plane is React (Inertia): each page renders its component with the data it needs. */
class ControlPlanePagesTest extends TestCase
{
    use RefreshDatabase;

    protected bool $tenancy = false;

    private CentralUser $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = CentralUser::create(['name' => 'Ops', 'email' => 'ops@okjtech.example', 'password' => 'secret-password']);
    }

    public function test_sign_in_page_and_sign_in(): void
    {
        $this->get('/control')->assertRedirect('/control/login');
        $this->get('/control/login')->assertOk()->assertInertia(fn (Assert $page) => $page->component('Control/Login'));

        $this->post('/control/login', ['email' => 'ops@okjtech.example', 'password' => 'wrong'])
            ->assertSessionHasErrors('email');

        $this->post('/control/login', ['email' => 'ops@okjtech.example', 'password' => 'secret-password'])
            ->assertRedirect('/control');
    }

    public function test_facilities_list_shows_each_facility_and_the_one_time_password(): void
    {
        Tenant::withoutEvents(fn () => Tenant::create(['id' => 'lakeside', 'name' => 'Lakeside Clinic', 'status' => 'active', 'tier' => 3]));

        $this->actingAs($this->admin, 'central')
            ->withSession(['provisioned' => ['name' => 'Lakeside Clinic', 'id' => 'lakeside', 'database' => null, 'admin_password' => 's3cret']])
            ->get('/control')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Control/Facilities/Index')
                ->where('facilities.0.id', 'lakeside')
                ->where('facilities.0.tier', FacilityRequest::TIERS[3])
                ->where('stats.active', 1)
                ->where('provisioned.admin_password', 's3cret')
                ->where('control.user.email', 'ops@okjtech.example'));
    }

    public function test_the_provisioning_form_offers_the_facility_types(): void
    {
        $this->actingAs($this->admin, 'central')
            ->get('/control/facilities/create')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Control/Facilities/Create')
                ->where('tiers', FacilityRequest::TIERS));
    }

    public function test_the_control_prop_is_only_shared_on_control_pages(): void
    {
        $this->actingAs($this->admin, 'central')
            ->get('/control/login')
            ->assertRedirect('/control');

        $this->assertNull(app(HandleInertiaRequests::class)
            ->share(request()->create('/'))['control']());
    }
}
