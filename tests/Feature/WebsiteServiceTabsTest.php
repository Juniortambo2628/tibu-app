<?php

namespace Tests\Feature;

use App\Models\ServiceTab;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class WebsiteServiceTabsTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_new_facility_starts_without_specialty_services(): void
    {
        $this->get(route('welcome'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page->where('serviceTabs', []))
            ->assertDontSee('Ultrasound Services')
            ->assertDontSee('Pediatric Clinic');
    }

    public function test_the_homepage_shows_the_facilitys_own_services(): void
    {
        ServiceTab::create([
            'title' => 'Dental Care',
            'icon' => 'fa-tooth',
            'content_title' => 'Dental Care',
            'content_lead' => 'Check-ups, fillings and extractions.',
            'content_body' => 'Routine dental care for the whole family.',
            'sort_order' => 1,
        ]);

        $this->get(route('welcome'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('serviceTabs', 1)
                ->where('serviceTabs.0.title', 'Dental Care')
                ->where('serviceTabs.0.icon', 'fa-tooth'));
    }
}
