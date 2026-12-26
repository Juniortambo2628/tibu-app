<?php

declare(strict_types=1);

namespace Tests\Feature\Platform;

use App\Mail\Onboarding\NewRequestForReview;
use App\Mail\Onboarding\EmailCode;
use App\Models\CentralUser;
use App\Models\FacilityRequest;
use App\Onboarding\WizardOptions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * The stepped Get Started wizard (Onboarding v2, phase 1): each step is
 * validated on its own and kept in the session; the last step creates the
 * request.
 */
class GetStartedTest extends TestCase
{
    use RefreshDatabase;

    protected bool $tenancy = false;

    /** Valid answers for every step, keyed by step. */
    public static function steps(array $overrides = []): array
    {
        $steps = [
            'facility' => [
                'facility_name' => 'Lakeside Health Centre',
                'facility_type' => 'basic_health_centre',
                'ownership' => 'private',
                'level_digit' => '3',
                'level_suffix' => 'A',
                'county' => 'Kisumu',
                'mfl_code' => '12345',
            ],
            'services' => ['services' => ['outpatient', 'laboratory', 'pharmacy']],
            'size' => ['staff_band' => '6-20', 'beds_band' => 'none', 'daily_patients_band' => '20-50', 'branches_band' => '1'],
            'today' => ['current_records' => 'paper', 'payers' => ['sha', 'cash'], 'go_live' => '1_month'],
            'you' => [
                'contact_name' => 'Amina Otieno',
                'contact_role' => 'medical_superintendent',
                'contact_email' => 'amina@lakeside.example',
                'contact_phone' => '+254 712 345 678',
                'consent' => '1',
            ],
        ];

        foreach ($overrides as $step => $values) {
            $steps[$step] = array_merge($steps[$step], $values);
        }

        return $steps;
    }

    /** All answers in one submission (what the last step sends when nothing is in the session). */
    public static function answers(array $overrides = []): array
    {
        return array_merge(...array_values(self::steps($overrides)));
    }

    private function completeSteps(array $steps, array $upTo = ['facility', 'services', 'size', 'today']): void
    {
        foreach ($upTo as $step) {
            $this->post("/get-started/{$step}", $steps[$step])->assertSessionHasNoErrors()->assertRedirect();
        }
    }

    public function test_the_wizard_is_public_and_starts_at_the_facility_step(): void
    {
        $this->get('/')->assertOk()->assertInertia(fn (Assert $page) => $page->component('Central/Home'));

        // The page (resources/js/Pages/Central/GetStarted.jsx) gets the choices as [value, label] pairs.
        $this->get('/get-started')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Central/GetStarted')
                ->where('step', 'facility')
                ->where('index', 0)
                ->where('seo.index', true)
                ->where('options.facility_types', fn ($groups) => collect($groups)->pluck(1)->flatten(1)
                    ->contains(fn ($pair) => $pair === ['comprehensive_health_centre', 'Comprehensive health centre']))   // Form XIII type
                ->where('options.ownership', fn ($pairs) => collect($pairs)->contains(['faith_based', 'Faith-based organization']))   // Form XIII ownership
                ->where('options.levels.0.0', '2')
                ->where('options.counties', fn ($pairs) => collect($pairs)->contains(['Kisumu', 'Kisumu'])))
            ->assertDontSee('Anything we should know?');
    }

    public function test_each_step_moves_to_the_next_and_keeps_the_answers(): void
    {
        $steps = self::steps();

        $this->post('/get-started/facility', $steps['facility'])->assertRedirect('/get-started/services');
        $this->post('/get-started/services', $steps['services'])->assertRedirect('/get-started/size');
        $this->post('/get-started/size', $steps['size'])->assertRedirect('/get-started/today');
        $this->post('/get-started/today', $steps['today'])->assertRedirect('/get-started/you');

        // Going back shows what was chosen.
        $this->get('/get-started/facility')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('answers.facility_name', 'Lakeside Health Centre')
                ->where('answers.facility_type', 'basic_health_centre')
                ->where('seo.index', false));
        $this->get('/get-started/you')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('step', 'you')->where('index', 4));
    }

    public function test_steps_cannot_be_skipped(): void
    {
        $this->get('/get-started/size')->assertRedirect('/get-started/facility');

        $this->post('/get-started/facility', self::steps()['facility']);
        $this->get('/get-started/today')->assertRedirect('/get-started/services');
    }

    public function test_the_facility_step_is_validated(): void
    {
        $this->from('/get-started/facility')
            ->post('/get-started/facility', [
                'facility_name' => '',
                'facility_type' => 'spaceport',
                'ownership' => 'aliens',
                'level_digit' => '7',
                'level_suffix' => 'Z',
                'county' => 'Atlantis',
                'mfl_code' => '12AB',
            ])
            ->assertRedirect('/get-started/facility')
            ->assertSessionHasErrors([
                'facility_name', 'facility_type', 'ownership', 'level_digit', 'level_suffix', 'county', 'mfl_code',
            ]);
    }

    public function test_the_mfl_code_is_optional_and_i_dont_know_clears_it(): void
    {
        $steps = self::steps(['facility' => ['mfl_code' => '']]);
        $this->post('/get-started/facility', $steps['facility'])->assertSessionHasNoErrors();

        $steps = self::steps(['facility' => ['mfl_code' => '12AB', 'mfl_unknown' => '1']]);
        $this->post('/get-started/facility', $steps['facility'])->assertSessionHasNoErrors();

        foreach (['1234', '1234567', 'ABCDE'] as $bad) {
            $this->post('/get-started/facility', self::steps(['facility' => ['mfl_code' => $bad]])['facility'])
                ->assertSessionHasErrors('mfl_code');
        }
        $this->post('/get-started/facility', self::steps(['facility' => ['mfl_code' => '123456']])['facility'])
            ->assertSessionHasNoErrors();
    }

    public function test_a_typed_facility_name_is_matched_to_a_form_xiii_type(): void
    {
        $facility = self::steps()['facility'];
        unset($facility['facility_type']);

        $this->post('/get-started/facility', [...$facility, 'type_hint' => 'Medical Centre', 'match_type' => '1'])
            ->assertRedirect('/get-started/facility')
            ->assertSessionHas('type_matched', 'Medical Centre')
            ->assertSessionHasInput('facility_type', 'basic_health_centre');

        $this->post('/get-started/facility', [...$facility, 'type_hint' => 'Space station', 'match_type' => '1'])
            ->assertSessionHas('type_unmatched', 'Space station');
    }

    public function test_the_synonym_map(): void
    {
        $this->assertSame('basic_health_centre', WizardOptions::matchType('MEDICAL CENTRE'));
        $this->assertSame('dispensary', WizardOptions::matchType('Private clinic'));
        $this->assertSame('county_referral_hospital', WizardOptions::matchType('Kisumu County Referral Hospital'));
        $this->assertSame('primary_care_hospital', WizardOptions::matchType('St. Mary\'s Mission Hospital'));
        $this->assertSame('maternity_home', WizardOptions::matchType('Maternity'));
        $this->assertNull(WizardOptions::matchType('Space station'));
        $this->assertNull(WizardOptions::matchType(''));
    }

    public function test_the_services_size_and_today_steps_are_validated(): void
    {
        $this->post('/get-started/facility', self::steps()['facility']);

        $this->post('/get-started/services', ['services' => []])->assertSessionHasErrors('services');
        $this->post('/get-started/services', ['services' => ['teleportation']])->assertSessionHasErrors('services.0');
        $this->post('/get-started/services', self::steps()['services'])->assertSessionHasNoErrors();

        $this->post('/get-started/size', ['staff_band' => '9000'])
            ->assertSessionHasErrors(['staff_band', 'beds_band', 'daily_patients_band', 'branches_band']);
        $this->post('/get-started/size', self::steps()['size'])->assertSessionHasNoErrors();

        $this->post('/get-started/today', ['current_records' => 'other_system', 'payers' => []])
            ->assertSessionHasErrors(['current_system_name', 'payers', 'go_live']);
        $this->post('/get-started/today', ['current_records' => 'other_system', 'current_system_name' => 'AfyaRecords',
            'payers' => ['sha'], 'go_live' => 'now'])->assertSessionHasNoErrors();
    }

    public function test_the_last_step_creates_the_request_and_everyone_is_told(): void
    {
        Mail::fake();
        config(['tibu.onboarding_notify' => ['sales@okjtech.example']]);
        CentralUser::create(['name' => 'Ops', 'email' => 'ops@okjtech.example', 'password' => 'secret-password']);

        $steps = self::steps();
        $this->completeSteps($steps);
        $this->post('/get-started', $steps['you'])->assertRedirect('/get-started/verify');

        $request = FacilityRequest::sole();
        $this->assertSame('Lakeside Health Centre', $request->facility_name);
        $this->assertSame('basic_health_centre', $request->facility_type);
        $this->assertSame('private', $request->ownership);
        $this->assertSame('3A', $request->level);
        $this->assertSame(3, $request->tier);
        $this->assertSame('Kisumu', $request->county);
        $this->assertSame('12345', $request->mfl_code);
        $this->assertSame(['outpatient', 'laboratory', 'pharmacy'], $request->services);
        $this->assertSame('6-20', $request->staff_band);
        $this->assertSame('none', $request->beds_band);
        $this->assertSame('paper', $request->current_records);
        $this->assertNull($request->current_system_name);
        $this->assertSame(['sha', 'cash'], $request->payers);
        $this->assertSame('1_month', $request->go_live);
        $this->assertSame('Medical superintendent', $request->contact_role);
        $this->assertNotNull($request->consented_at);
        $this->assertNull($request->message);
        $this->assertSame(FacilityRequest::PENDING, $request->status);
        $this->assertNotNull($request->source_ip);

        // The applicant gets a code to confirm their email (SetupModeTest covers the rest).
        Mail::assertSent(EmailCode::class, fn ($mail) => $mail->hasTo('amina@lakeside.example'));
        Mail::assertSent(NewRequestForReview::class, fn ($mail) => $mail->hasTo('ops@okjtech.example')
            && $mail->hasTo('sales@okjtech.example'));

        // The wizard starts over afterwards.
        $this->get('/get-started/services')->assertRedirect('/get-started/facility');
        $this->get('/get-started/verify')->assertOk()->assertSee('amina@lakeside.example');
    }

    public function test_the_you_step_is_validated_and_consent_is_required(): void
    {
        $this->completeSteps(self::steps());

        $this->from('/get-started/you')
            ->post('/get-started', [
                'contact_name' => '',
                'contact_role' => 'astronaut',
                'contact_email' => 'not-an-email',
                'contact_phone' => 'call me',
            ])
            ->assertRedirect('/get-started/you')
            ->assertSessionHasErrors(['contact_name', 'contact_role', 'contact_email', 'contact_phone', 'consent']);

        $this->assertDatabaseCount('facility_requests', 0);
    }

    public function test_a_final_submission_with_a_bad_earlier_step_goes_back_to_that_step(): void
    {
        $this->post('/get-started', self::answers(['size' => ['beds_band' => 'loads']]))
            ->assertRedirect('/get-started/size')
            ->assertSessionHasErrors('beds_band');

        $this->assertDatabaseCount('facility_requests', 0);
    }

    public function test_the_honeypot_quietly_drops_bot_submissions(): void
    {
        Mail::fake();

        $this->post('/get-started', self::answers(['you' => ['website' => 'http://spam.example']]))
            ->assertRedirect('/get-started/thanks');

        $this->assertDatabaseCount('facility_requests', 0);
        Mail::assertNothingSent();
        $this->get('/get-started/thanks')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Central/GetStartedNotice')->where('notice', 'thanks'));
    }

    public function test_resubmitting_while_waiting_does_not_duplicate_the_request(): void
    {
        Mail::fake();

        $this->post('/get-started', self::answers())->assertRedirect('/get-started/verify');
        $this->post('/get-started', self::answers(['facility' => ['facility_name' => 'LAKESIDE health centre']]))
            ->assertRedirect('/get-started/verify');

        $this->assertDatabaseCount('facility_requests', 1);
        // Each submission sends a fresh code for the same request.
        Mail::assertSent(EmailCode::class, 2);
    }

    public function test_submissions_are_rate_limited_per_visitor(): void
    {
        Mail::fake();

        foreach (range(1, 5) as $i) {
            $this->post('/get-started', self::answers(['facility' => ['facility_name' => "Clinic {$i}"]]))->assertRedirect();
        }

        $this->post('/get-started', self::answers(['facility' => ['facility_name' => 'Clinic 6']]))->assertStatus(429);
        $this->assertDatabaseCount('facility_requests', 5);
    }

    public function test_the_control_plane_shows_the_wizard_answers(): void
    {
        Mail::fake();
        $this->post('/get-started', self::answers());
        $superadmin = CentralUser::create(['name' => 'Ops', 'email' => 'ops@okjtech.example', 'password' => 'secret-password']);

        $this->actingAs($superadmin, 'central')
            ->get('/control/requests/'.FacilityRequest::sole()->id)
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Control/Requests/Show')
                ->where('request.facility_type', 'Basic health centre')
                ->where('request.ownership', 'Privately owned')
                ->where('request.level', 'Level 3A')
                ->where('request.mfl_code', '12345')
                ->where('request.services', 'Outpatient, Laboratory, Pharmacy')
                ->where('request.payers', 'SHA, Cash / M-Pesa')
                ->has('kmhflUrl'));
    }
}
