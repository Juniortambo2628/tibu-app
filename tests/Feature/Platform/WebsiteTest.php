<?php

declare(strict_types=1);

namespace Tests\Feature\Platform;

use App\Models\FacilityRequest;
use App\Models\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** The public website: home, Get Started and the thanks page. */
class WebsiteTest extends TestCase
{
    use RefreshDatabase;

    protected bool $tenancy = false;

    public function test_home_shows_every_facility_type_and_the_staff_sign_in(): void
    {
        // The website is drawn by the OKJT kit (resources/js/Pages/Central/Home.jsx).
        $this->get('/')->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Central/Home')
                ->where('tiers', fn ($tiers) => collect($tiers)->values()->all() === array_values(FacilityRequest::TIERS))
                ->has('interop.code_ttl_minutes')
                ->has('interop.access_hours'));
    }

    public function test_the_website_has_its_own_stylesheet_and_title_without_bootstrap(): void
    {
        $html = $this->get('/')->assertOk()
            // Server-rendered for search engines and link previews.
            ->assertSee('<title inertia>Hospital management for every facility · Tibu</title>', false)
            ->assertSee('<meta name="description" content="Patient records', false)
            ->getContent();

        $this->assertStringNotContainsString('app.jsx', $html);
        $this->assertStringNotContainsString('build/assets/app-', $html);
    }

    public function test_a_visit_between_the_website_and_a_dashboard_is_a_full_page_load(): void
    {
        // Inertia answers 409 when the asset version differs: the browser then
        // loads the page in full, with the other stylesheet.
        $site = $this->get('/')->viewData('page')['version'];
        $this->assertStringEndsWith(':site', (string) $site);

        $this->get('/control/login', ['X-Inertia' => 'true', 'X-Inertia-Version' => $site])
            ->assertStatus(409);
    }

    public function test_staff_are_sent_to_their_facility_sign_in(): void
    {
        Tenant::withoutEvents(fn () => Tenant::create(['id' => 'lakeside', 'name' => 'Lakeside Clinic', 'status' => 'active']));

        $this->get('/go?facility=lakeside')->assertRedirect('/f/lakeside/login');
    }

    public function test_an_unknown_facility_returns_to_the_sign_in_card_with_an_error(): void
    {
        $this->get('/go?facility=nowhere')
            ->assertRedirect(route('central.home').'#sign-in')
            ->assertSessionHasErrors('facility');
    }

    public function test_invalid_fields_are_marked_and_keep_what_was_typed(): void
    {
        $this->from('/get-started/facility')->followingRedirects()
            ->post('/get-started/facility', ['facility_name' => 'Lakeside', 'mfl_code' => '12AB'])
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Central/GetStarted')
                ->where('step', 'facility')
                ->where('answers.facility_name', 'Lakeside')
                ->has('errors.mfl_code')
                ->has('errors.facility_type'));
    }
}
