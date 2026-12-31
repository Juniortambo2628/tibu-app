<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Role;
use App\Models\Setting;
use App\Models\User;
use App\Support\Colour;
use App\Support\FacilityBranding;
use Database\Seeders\RolePermissionsSeeder;
use Database\Seeders\SyncSpatieRolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** Branding (Onboarding v2, phase 2b): name, logo, colour, favicon and contacts. */
class BrandingTest extends TestCase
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

    private function valid(array $overrides = []): array
    {
        return array_merge([
            'clinic_name' => 'Lakeside Health Centre',
            'contact_email' => 'hello@lakeside.example',
            'contact_phone' => '+254 712 345 678',
            'contact_address' => 'Oginga Odinga St, Kisumu',
            'contact_hours' => 'Mon–Sat 8am–6pm',
            'brand_color' => '#1F4FA8',
        ], $overrides);
    }

    public function test_the_colour_helpers_follow_wcag(): void
    {
        $this->assertSame(21.0, Colour::contrastWithWhite('#000000'));
        $this->assertSame(3.83, Colour::contrastWithWhite('#ff0c64'));
        $this->assertSame('#ffffff', Colour::mix('#1f4fa8', 1));
        $this->assertFalse(Colour::isHex('red'));
        $this->assertFalse(Colour::isHex('#12345'));
    }

    public function test_the_page_shows_the_current_branding(): void
    {
        $this->actingAs($this->admin())->get('/setup/branding')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Setup/Branding')
                ->where('values.clinic_name', 'Test Facility')
                ->where('values.brand_color', '')
                ->where('hasLogo', false)
                ->where('contrast.min', fn ($min) => (float) $min === Colour::MIN_CONTRAST));
    }

    public function test_saving_branding_applies_it_everywhere(): void
    {
        Storage::fake('public');
        $admin = $this->admin();

        $this->actingAs($admin)
            ->post('/setup/branding', $this->valid([
                'logo' => UploadedFile::fake()->image('logo.png', 200, 200),
                'favicon' => UploadedFile::fake()->image('icon.png', 32, 32),
            ]))
            ->assertSessionHasNoErrors()
            ->assertSessionHas('success');

        $settings = FacilityBranding::settings();
        $this->assertSame('Lakeside Health Centre', FacilityBranding::name($settings));
        $this->assertSame('#1f4fa8', FacilityBranding::brandColor($settings));
        $this->assertSame('Mon–Sat 8am–6pm', $settings['contact_hours']);
        Storage::disk('public')->assertExists($settings['clinic_logo']);
        Storage::disk('public')->assertExists($settings['clinic_favicon']);

        // The colour re-points the theme's accent on every app page, with the favicon.
        $this->actingAs($admin)->get('/profile')
            ->assertSee('--color-accent-soft:#1f4fa8;', false)
            ->assertSee(FacilityBranding::faviconUrl(), false)
            ->assertInertia(fn (Assert $page) => $page->where('facility.brand_color', '#1f4fa8'));
    }

    public function test_the_dark_side_panel_takes_the_facility_colour_light_enough_to_read(): void
    {
        foreach (['#1f4fa8', '#0b3d1e', '#7a1fa2'] as $colour) {
            preg_match('/\.okjt-contrast\{--color-accent:(#[0-9a-f]{6});/', (string) FacilityBranding::brandCss(['brand_color' => $colour]), $found);

            $this->assertNotEmpty($found, $colour);
            $this->assertGreaterThanOrEqual(4.5, Colour::contrast($found[1], '#1c1b1b'), $colour);
        }
    }

    public function test_the_logo_is_public_so_public_pages_and_emails_can_show_it(): void
    {
        Storage::fake('public');
        Storage::disk('public')->put('branding/logo.png', 'png');
        Storage::disk('public')->put('avatars/someone.png', 'png');

        // Signed out: the logo shows, other uploads stay private.
        $this->get('/files/branding/logo.png')->assertOk();
        $this->get('/files/avatars/someone.png')->assertNotFound();
    }

    public function test_hard_to_read_colours_and_bad_files_are_refused(): void
    {
        Storage::fake('public');

        $this->actingAs($this->admin())
            ->post('/setup/branding', $this->valid([
                'brand_color' => '#ffe066',
                'favicon' => UploadedFile::fake()->create('icon.svg', 4, 'image/svg+xml'),
                'contact_phone' => 'call me',
            ]))
            ->assertSessionHasErrors(['brand_color', 'favicon', 'contact_phone']);

        $this->assertNull(FacilityBranding::brandColor());
    }

    public function test_an_upload_can_be_removed_and_the_colour_reset(): void
    {
        Storage::fake('public');
        $admin = $this->admin();

        $this->actingAs($admin)->post('/setup/branding', $this->valid(['logo' => UploadedFile::fake()->image('logo.png')]));
        $old = Setting::query()->where('key', 'clinic_logo')->value('value');

        $this->actingAs($admin)->post('/setup/branding', $this->valid(['brand_color' => '', 'remove_logo' => '1']))
            ->assertSessionHasNoErrors();

        Storage::disk('public')->assertMissing($old);
        $this->assertSame(FacilityBranding::DEFAULT_LOGO, FacilityBranding::logoUrl());
        $this->assertNull(FacilityBranding::brandCss());
    }

    public function test_branding_needs_the_settings_permission(): void
    {
        $this->admin(); // seeds the roles and permissions
        $this->get('/setup/branding')->assertRedirect('/login');

        $patientRole = Role::firstOrCreate(['role_name' => 'patient']);
        $patient = User::factory()->create(['role_id' => $patientRole->role_id]);
        $this->actingAs($patient)->post('/setup/branding', $this->valid())->assertForbidden();
    }
}
