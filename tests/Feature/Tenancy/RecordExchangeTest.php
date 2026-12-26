<?php

declare(strict_types=1);

namespace Tests\Feature\Tenancy;

use App\Interop\Sms\SmsSender;
use App\Models\Consultation;
use App\Models\Patient;
use App\Models\RecordAccessGrant;
use App\Models\RecordAccessLog;
use App\Models\Role;
use App\Models\Tenant;
use App\Models\User;
use Database\Seeders\RolePermissionsSeeder;
use Database\Seeders\SyncSpatieRolesSeeder;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\File;
use Tests\TestCase;

/**
 * Cross-facility record exchange between two REAL facilities, each with its
 * own database: consent by SMS code, then a read-only clinical summary.
 */
class RecordExchangeTest extends TestCase
{
    use DatabaseMigrations;

    protected bool $tenancy = false;

    /** @var list<Tenant> */
    private array $facilities = [];

    /** @var list<array{to: string, message: string}> */
    private array $sms = [];

    private Tenant $requesting;

    private Tenant $source;

    private User $doctor;

    private Patient $patientHere;

    protected function setUp(): void
    {
        parent::setUp();

        $outbox = &$this->sms;
        $this->app->instance(SmsSender::class, new class($outbox) implements SmsSender
        {
            public function __construct(private array &$outbox) {}

            public function send(string $to, string $message): void
            {
                $this->outbox[] = compact('to', 'message');
            }
        });

        $this->requesting = $this->facility('kisumu', 'Kisumu Community Clinic');
        $this->source = $this->facility('lakeside', 'Lakeside Health Centre');

        // The patient's record at the SOURCE facility, with their real phone.
        $this->source->run(function () {
            $user = User::factory()->create(['first_name' => 'Amina', 'last_name' => 'Otieno', 'phone' => '0712 345 678']);
            $patient = Patient::factory()->create([
                'user_id' => $user->user_id,
                'date_of_birth' => '1990-04-12',
                'national_id_type' => 'national_id',
                'national_id' => '12345678',
                'allergies' => 'Penicillin',
                'chronic_diseases' => 'Hypertension',
            ]);
            Consultation::factory()->create([
                'patient_id' => $patient->patient_id,
                'consultation_date' => now()->subMonth(),
                'diagnosis' => 'Pre-eclampsia (resolved)',
                'notes' => 'PRIVATE NOTE AT LAKESIDE',
            ]);
        });

        // The same person registering at the requesting facility, giving a
        // different phone number there.
        [$this->doctor, $this->patientHere] = $this->requesting->run(function () {
            $doctor = $this->clinician('doctor');
            $user = User::factory()->create(['first_name' => 'Amina', 'last_name' => 'Otieno', 'phone' => '0799 000 111']);
            $patient = Patient::factory()->create([
                'user_id' => $user->user_id,
                'date_of_birth' => '1990-04-12',
                'national_id_type' => 'national_id',
                'national_id' => '12 345 678',
            ]);

            return [$doctor, $patient];
        });
    }

    protected function tearDown(): void
    {
        if (tenancy()->initialized) {
            tenancy()->end();
        }

        foreach ($this->facilities as $facility) {
            File::deleteDirectory(storage_path('tenant'.$facility->getTenantKey()));
            $facility->delete();
        }

        parent::tearDown();
    }

    private function facility(string $id, string $name): Tenant
    {
        return $this->facilities[] = Tenant::create(['id' => $id, 'name' => $name]);
    }

    private function clinician(string $role): User
    {
        foreach (['admin', 'doctor', 'nurse', 'receptionist', 'lab_technician', 'pharmacist', 'patient'] as $name) {
            Role::firstOrCreate(['role_name' => $name]);
        }
        Artisan::call('db:seed', ['--class' => SyncSpatieRolesSeeder::class, '--force' => true]);
        Artisan::call('db:seed', ['--class' => RolePermissionsSeeder::class, '--force' => true]);

        $user = User::factory()->create(['role_id' => Role::where('role_name', $role)->value('role_id')]);
        $user->assignRole($role);

        return $user;
    }

    private function url(string $suffix = ''): string
    {
        return "/f/kisumu/patients/{$this->patientHere->patient_id}/shared-records{$suffix}";
    }

    private function codeFromSms(): string
    {
        preg_match('/code: (\d{6})/', end($this->sms)['message'], $m);

        return $m[1];
    }

    public function test_consent_by_sms_code_unlocks_the_summary_from_the_other_facility(): void
    {
        $this->actingAs($this->doctor)
            ->post($this->url('/request'), ['purpose' => 'Continuing antenatal care'])
            ->assertRedirect()
            ->assertSessionHas('consent_phones', ['+2547•• ••• 678']);

        // The code goes to the phone the SOURCE facility holds, not the one
        // given at the requesting facility.
        $this->assertCount(1, $this->sms);
        $this->assertSame('+254712345678', $this->sms[0]['to']);
        $this->assertStringContainsString('Kisumu Community Clinic is asking to see your health records', $this->sms[0]['message']);

        $grant = RecordAccessGrant::sole();
        $this->assertSame(RecordAccessGrant::PENDING, $grant->status);
        $this->assertStringNotContainsString($this->codeFromSms(), json_encode($grant->getAttributes()));

        // Nothing is visible before consent.
        $this->actingAs($this->doctor)->get($this->url())
            ->assertInertia(fn ($page) => $page->where('grant.status', 'awaiting_code')->where('summaries', []));

        $this->actingAs($this->doctor)->post($this->url('/verify'), ['code' => '000000'])
            ->assertSessionHasErrors('code');

        $this->actingAs($this->doctor)->post($this->url('/verify'), ['code' => $this->codeFromSms()])
            ->assertSessionHasNoErrors();
        $this->assertSame(RecordAccessGrant::ACTIVE, $grant->fresh()->status);

        $page = $this->actingAs($this->doctor)->get($this->url())->assertOk();
        $page->assertInertia(fn ($p) => $p
            ->where('grant.status', 'active')
            ->has('summaries', 1)
            ->where('summaries.0.facility', 'Lakeside Health Centre'));

        $json = json_encode($page->viewData('page')['props']['summaries']);
        $this->assertStringContainsString('Penicillin', $json);
        $this->assertStringContainsString('Pre-eclampsia (resolved)', $json);
        $this->assertStringNotContainsString('PRIVATE NOTE', $json);

        $log = RecordAccessLog::sole();
        $this->assertSame('lakeside', $log->source_tenant_id);
        $this->assertSame('kisumu', $log->requesting_tenant_id);
        $this->assertSame(1, $log->resource_counts['AllergyIntolerance']);
    }

    public function test_a_different_date_of_birth_means_no_match_and_no_sms(): void
    {
        $this->requesting->run(fn () => $this->patientHere->update(['date_of_birth' => '1991-01-01']));

        $this->actingAs($this->doctor)
            ->post($this->url('/request'), ['purpose' => 'Referral'])
            ->assertSessionHas('info', 'No other Tibu facility has records for this patient.');

        $this->assertSame([], $this->sms);
        $this->assertSame(0, RecordAccessGrant::count());
    }

    public function test_too_many_wrong_codes_end_the_request(): void
    {
        $this->actingAs($this->doctor)->post($this->url('/request'), ['purpose' => 'Referral']);

        foreach (range(1, 5) as $i) {
            $this->actingAs($this->doctor)->post($this->url('/verify'), ['code' => '00000'.$i]);
        }

        $this->assertSame(RecordAccessGrant::FAILED, RecordAccessGrant::sole()->status);
        $this->actingAs($this->doctor)->post($this->url('/verify'), ['code' => $this->codeFromSms()])
            ->assertSessionHasErrors('code');
    }

    public function test_access_ends_when_revoked_or_when_the_window_passes(): void
    {
        $this->actingAs($this->doctor)->post($this->url('/request'), ['purpose' => 'Referral']);
        $this->actingAs($this->doctor)->post($this->url('/verify'), ['code' => $this->codeFromSms()]);

        $this->travel(25)->hours();
        $this->actingAs($this->doctor)->get($this->url())
            ->assertInertia(fn ($page) => $page->where('grant', null)->where('summaries', []));
        $this->travelBack();

        $this->actingAs($this->doctor)->post($this->url('/revoke'))->assertRedirect();
        $this->assertSame(RecordAccessGrant::REVOKED, RecordAccessGrant::sole()->status);
        $this->actingAs($this->doctor)->get($this->url())
            ->assertInertia(fn ($page) => $page->where('grant', null));
    }

    public function test_a_suspended_source_facility_shares_nothing(): void
    {
        $this->source->update(['status' => 'suspended']);

        $this->actingAs($this->doctor)
            ->post($this->url('/request'), ['purpose' => 'Referral'])
            ->assertSessionHas('info', 'No other Tibu facility has records for this patient.');

        $this->assertSame([], $this->sms);
    }
}
