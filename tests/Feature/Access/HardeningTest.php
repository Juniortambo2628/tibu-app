<?php

declare(strict_types=1);

namespace Tests\Feature\Access;

use App\Models\Invoice;
use App\Models\Setting;
use App\Models\User;
use App\Support\SafeError;
use Database\Seeders\CMSSettingsSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

class HardeningTest extends AccessTestCase
{
    public function test_pages_carry_security_headers_and_scripts_match_the_policy(): void
    {
        $response = $this->get(route('login'))->assertOk()
            ->assertHeader('X-Frame-Options', 'SAMEORIGIN')
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
            ->assertHeaderMissing('Strict-Transport-Security');

        $policy = $response->headers->get('Content-Security-Policy');
        $this->assertMatchesRegularExpression("/script-src 'self' 'nonce-([^']+)'(;|$)/", $policy);
        preg_match("/'nonce-([^']+)'/", $policy, $nonce);
        preg_match_all('/<script\b[^>]*>/', $response->getContent(), $scripts);
        $this->assertNotEmpty($scripts[0]);
        foreach ($scripts[0] as $tag) {
            $this->assertStringContainsString('nonce="'.$nonce[1].'"', $tag);
        }

        $this->get('https://localhost/up')->assertHeader('Strict-Transport-Security', 'max-age=31536000');
    }

    private function token(User $user, array $data = []): string
    {
        $this->actingAs($user)->post(route('admin.api-tokens.store'), ['name' => 'integration', ...$data])->assertSessionHasNoErrors();
        $token = session('new_api_token');
        auth()->forgetGuards();
        $this->flushSession();

        return $token;
    }

    public function test_api_tokens_expire(): void
    {
        $admin = $this->person('admin');
        $token = $this->token($admin, ['days' => 30]);
        $url = route('api.departments.index');

        $this->withToken($token)->getJson($url)->assertOk();

        $this->travel(31)->days();
        auth()->forgetGuards();
        $this->withToken($token)->getJson($url)->assertUnauthorized();
    }

    public function test_tokens_made_before_they_had_a_date_last_a_year(): void
    {
        $token = $this->person('admin')->createToken('old')->plainTextToken;
        $url = route('api.departments.index');

        $this->travel(364)->days();
        $this->withToken($token)->getJson($url)->assertOk();

        $this->travel(2)->days();
        auth()->forgetGuards();
        $this->withToken($token)->getJson($url)->assertUnauthorized();
    }

    public function test_a_token_cannot_be_made_to_last_longer_than_offered(): void
    {
        $this->actingAs($this->person('admin'))
            ->post(route('admin.api-tokens.store'), ['name' => 'x', 'days' => 9999])
            ->assertSessionHasErrors('days');
    }

    public function test_the_api_limits_the_page_size(): void
    {
        $this->actingAs($this->person('admin'));

        $this->getJson(route('api.departments.index', ['per_page' => 100000]))->assertOk()->assertJsonPath('meta.per_page', 100);
        $this->getJson(route('api.departments.index', ['per_page' => 0]))->assertOk()->assertJsonPath('meta.per_page', 1);
    }

    public function test_patients_see_totals_of_their_own_records_only(): void
    {
        $mine = $this->patient();
        $other = $this->patient();
        Invoice::factory()->create(['patient_id' => $this->patientId($mine), 'total_amount' => 100, 'status' => 'pending']);
        Invoice::factory()->create(['patient_id' => $this->patientId($other), 'total_amount' => 5000, 'status' => 'pending']);
        $this->strangersAppointment();

        $this->actingAs($mine)->get(route('invoices.index'))->assertInertia(fn (Assert $page) => $page
            ->where('stats.total', 1)->where('stats.total_amount', fn ($total) => (float) $total === 100.0));
        $this->actingAs($mine)->get(route('appointments.index'))->assertInertia(fn (Assert $page) => $page
            ->where('stats.total', 0)->where('stats.today', 0));

        $this->actingAs($this->person('admin'))->get(route('invoices.index'))
            ->assertInertia(fn (Assert $page) => $page->where('stats.total', 2));
    }

    public function test_website_settings_accept_only_images_and_valid_values(): void
    {
        Storage::fake('public');
        $this->seed(CMSSettingsSeeder::class);
        $this->actingAs($this->person('admin'));
        $save = fn (array $settings) => $this->post(route('cms.update'), ['settings' => $settings]);

        $save(['about_image' => UploadedFile::fake()->createWithContent('page.html', '<script>alert(1)</script>')])->assertSessionHasErrors('settings.about_image');
        $save(['hero_title' => UploadedFile::fake()->image('a.png')])->assertSessionHasErrors('settings.hero_title');
        $save(['linkedin_url' => 'javascript:alert(1)'])->assertSessionHasErrors('settings.linkedin_url');
        $save(['tax_rate' => 'lots'])->assertSessionHasErrors('settings.tax_rate');
        $this->assertSame([], Storage::disk('public')->allFiles());

        // The page sends every setting back, images it didn't change as their path.
        $all = Setting::pluck('value', 'key')->all();
        $save([...$all, 'hero_title' => 'Karibu', 'about_image' => UploadedFile::fake()->image('team.png')])->assertSessionHasNoErrors();

        $this->assertSame('Karibu', Setting::where('key', 'hero_title')->value('value'));
        $image = Setting::where('key', 'about_image')->value('value');
        $this->assertStringStartsWith('cms/', $image);
        Storage::disk('public')->assertExists($image);
        $this->assertSame($all['hero_slide_1'], Setting::where('key', 'hero_slide_1')->value('value'));
    }

    public function test_a_failed_save_does_not_repeat_what_was_typed(): void
    {
        try {
            DB::table('no_such_table')->insert(['diagnosis' => 'Very private finding']);
            $this->fail('The insert should fail.');
        } catch (\Exception $e) {
            $this->assertStringContainsString('Very private finding', $e->getMessage());
            $this->assertStringNotContainsString('Very private finding', SafeError::message($e).json_encode(SafeError::context($e)));
        }
    }
}
