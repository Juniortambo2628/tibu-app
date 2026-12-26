<?php

declare(strict_types=1);

namespace Tests\Feature\Platform;

use App\Mail\Onboarding\EmailCode;
use App\Models\FacilityRequest;
use App\Support\TibuBrand;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Symfony\Component\Finder\Finder;
use Tests\TestCase;

/** The official Tibu logo comes from one place (App\Support\TibuBrand) and is used everywhere. */
class BrandTest extends TestCase
{
    use RefreshDatabase;

    protected bool $tenancy = false;

    public function test_the_logo_files_exist(): void
    {
        // The lockups (mark + wordmark) are the website's logo (resources/js/Site/PlatformSite.jsx).
        foreach ([TibuBrand::MARK, TibuBrand::EMBLEM, TibuBrand::MARK_PNG, '/assets/img/logo/tibu-logo-dark.svg', '/assets/img/logo/tibu-logo-light.svg'] as $path) {
            $this->assertFileExists(public_path($path));
        }
    }

    public function test_the_website_and_control_plane_show_the_official_logo(): void
    {
        // The website is React (the OKJT kit); its favicon is the mark, its logo the lockup.
        $this->get('/')->assertOk()
            ->assertSee('href="'.TibuBrand::MARK.'"', false)
            ->assertInertia(fn ($page) => $page->component('Central/Home')->where('brand.mark', TibuBrand::MARK));

        // The control plane is React: the logo comes from the shared `brand` prop.
        $this->get('/control/login')->assertOk()
            ->assertSee('href="'.TibuBrand::MARK.'"', false)
            ->assertInertia(fn ($page) => $page->component('Control/Login')->where('brand.mark', TibuBrand::MARK));
    }

    public function test_emails_carry_the_logo_as_an_image_mail_apps_can_show(): void
    {
        $request = FacilityRequest::create([
            'facility_name' => 'Lakeside Health Centre',
            'contact_name' => 'Amina Otieno',
            'contact_email' => 'amina@lakeside.example',
            'contact_phone' => '+254712345678',
        ]);

        $this->assertStringContainsString(url(TibuBrand::MARK_PNG), (new EmailCode($request, '123456'))->render());
    }

    public function test_the_logo_paths_are_written_down_only_once(): void
    {
        $files = Finder::create()->files()->in([app_path(), resource_path('views'), resource_path('js'), resource_path('css')])
            ->name(['*.php', '*.jsx', '*.js', '*.css']);

        $offenders = [];
        foreach ($files as $file) {
            if ($file->getRealPath() === app_path('Support/TibuBrand.php')) {
                continue;
            }
            if (preg_match('#tibu-(logo|mark|emblem)[\w-]*\.(svg|png)#', $file->getContents())) {
                $offenders[] = $file->getRelativePathname();
            }
        }

        $this->assertSame([], $offenders, 'Use TibuBrand / <x-tibu-logo> / useBrand() instead of the file path.');
    }
}
