<?php

namespace Tests\Feature\Tenancy;

use App\Mail\Onboarding\EmailCode;
use App\Models\CentralUser;
use App\Models\FacilityRequest;
use App\Models\Role;
use App\Models\ServiceTab;
use App\Models\Tenant;
use App\Models\User;
use App\Notifications\SystemNotification;
use App\Services\FacilityProvisioner;
use App\Support\FacilityBranding;
use App\Support\Permissions;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Routing\Exceptions\UrlGenerationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Spatie\Permission\Models\Role as SpatieRole;
use Tests\Feature\Platform\GetStartedTest;
use Tests\TestCase;

/**
 * End-to-end facility isolation with REAL per-facility databases.
 *
 * Unlike the rest of the suite (which runs inside one test facility without
 * switching databases), these tests provision separate facilities, each with
 * its own MySQL database, and check the guarantees Tibu's multi-tenancy makes.
 *
 * DatabaseMigrations (not RefreshDatabase): creating a facility issues
 * CREATE DATABASE, which would implicitly commit a wrapping transaction.
 */
class FacilityIsolationTest extends TestCase
{
    use DatabaseMigrations;

    protected bool $tenancy = false;

    /** @var list<Tenant> */
    private array $facilities = [];

    protected function tearDown(): void
    {
        if (tenancy()->initialized) {
            tenancy()->end();
        }

        foreach ($this->facilities as $facility) {
            File::deleteDirectory(storage_path('tenant'.$facility->getTenantKey()));
            $facility->delete(); // drops the facility database (no pool in tests)
        }

        parent::tearDown();
    }

    private function facility(string $id): Tenant
    {
        return $this->facilities[] = Tenant::create(['id' => $id, 'name' => ucfirst($id).' Clinic']);
    }

    public function test_each_facility_reads_only_its_own_database(): void
    {
        $a = $this->facility('isoa');
        $b = $this->facility('isob');

        $a->run(fn () => User::factory()->count(3)->create());
        $b->run(fn () => User::factory()->create());

        $this->getJson('/f/isoa/whoami')
            ->assertOk()
            ->assertJson(['tenant_id' => 'isoa', 'users_in_this_facility' => 3]);

        $this->getJson('/f/isob/whoami')
            ->assertOk()
            ->assertJson(['tenant_id' => 'isob', 'users_in_this_facility' => 1]);

        $this->assertNotSame(
            $this->getJson('/f/isoa/whoami')->json('active_database'),
            $this->getJson('/f/isob/whoami')->json('active_database'),
        );
    }

    public function test_a_provisioned_facility_is_branded_as_itself_with_its_own_admin(): void
    {
        $result = app(FacilityProvisioner::class)->provision(
            name: 'Lakeside Health Centre',
            seed: true,
            adminEmail: 'admin@lakeside.example',
        );
        $this->facilities[] = $facility = $result['tenant'];

        $this->assertSame('lakeside-health-centre', $facility->id);

        $facility->run(function () use ($result) {
            $admin = User::query()->where('username', 'admin')->firstOrFail();
            $this->assertSame('admin@lakeside.example', $admin->email);
            $this->assertTrue(Hash::check($result['admin_password'], $admin->password));

            // Identity comes from the facility itself, never a hardcoded clinic.
            $this->assertSame('Lakeside Health Centre', FacilityBranding::name());
            $this->assertSame('Lakeside Health Centre', config('app.name'));
            $this->assertSame('', (string) FacilityBranding::toArray()['contact_phone']);
        });

        $this->assertNotSame('Lakeside Health Centre', config('app.name'));
    }

    public function test_a_new_facility_can_add_staff_and_register_patients(): void
    {
        $facility = app(FacilityProvisioner::class)->provision(name: 'Roles Clinic', id: 'isoa', seed: true)['tenant'];
        $this->facilities[] = $facility;

        $admin = $facility->run(function () {
            $this->assertEqualsCanonicalizing(array_keys(Permissions::roleMap()), Role::pluck('role_name')->all());

            return User::where('username', 'admin')->firstOrFail();
        });

        $this->actingAs($admin)->post('/f/isoa/users', [
            'first_name' => 'Dora', 'last_name' => 'Doctor', 'email' => 'dora@example.com', 'role' => 'doctor',
        ])->assertSessionHasNoErrors()->assertRedirect();
        $this->post('/f/isoa/logout');

        $this->post('/f/isoa/register', [
            'first_name' => 'Pat', 'last_name' => 'Patient', 'username' => 'patpatient',
            'email' => 'pat@example.com', 'phone' => '0700000000',
            'password' => 'Str0ng!Passw0rd', 'password_confirmation' => 'Str0ng!Passw0rd',
        ])->assertSessionHasNoErrors()->assertRedirect();

        $facility->run(function () {
            $doctor = User::where('email', 'dora@example.com')->firstOrFail();
            $this->assertSame('doctor', $doctor->role);
            $this->assertTrue($doctor->can(Permissions::MANAGE_CONSULTATIONS));
            $this->assertFalse($doctor->can(Permissions::MANAGE_USERS));

            $patient = User::where('email', 'pat@example.com')->firstOrFail();
            $this->assertSame('patient', $patient->role);
            $this->assertTrue($patient->can(Permissions::VIEW_OWN_RECORDS));
        });
    }

    public function test_an_existing_facility_gets_only_the_roles_it_lacks(): void
    {
        $facility = $this->facility('isoa');

        $facility->run(function () {
            Role::where('role_name', 'pharmacist')->delete();
            // The facility's own choice of permissions stays.
            SpatieRole::findByName('nurse')->syncPermissions([Permissions::SEND_MESSAGES]);

            (require database_path('migrations/tenant/2026_12_26_020000_add_missing_roles.php'))->up();

            $this->assertTrue(Role::where('role_name', 'pharmacist')->exists());
            $this->assertSame([Permissions::SEND_MESSAGES], SpatieRole::findByName('nurse')->permissions->pluck('name')->all());
        });
    }

    public function test_an_approved_onboarding_request_becomes_a_live_facility(): void
    {
        Mail::fake();

        $this->post('/get-started', GetStartedTest::answers([
            'facility' => ['facility_name' => 'Hilltop Clinic'],
            'you' => ['contact_name' => 'Peter Mwangi', 'contact_email' => 'peter@hilltop.example', 'contact_phone' => '0712 000 111'],
        ]))->assertRedirect('/get-started/verify');

        $request = FacilityRequest::sole();
        $superadmin = CentralUser::create(['name' => 'Ops', 'email' => 'ops@okjtech.example', 'password' => 'secret-password']);

        $this->actingAs($superadmin, 'central')
            ->post("/control/requests/{$request->id}/approve", ['facility_name' => 'Hilltop Clinic', 'tier' => 3])
            ->assertRedirect('/control');

        $facility = Tenant::findOrFail('hilltop-clinic');
        $this->facilities[] = $facility;
        $this->assertSame('hilltop-clinic', $request->fresh()->tenant_id);
        $this->assertSame(FacilityRequest::APPROVED, $request->fresh()->status);

        $facility->run(function () {
            $admin = User::query()->where('username', 'admin')->firstOrFail();
            $this->assertSame('peter@hilltop.example', $admin->email);
            $this->assertSame('Hilltop Clinic', FacilityBranding::name());
        });
    }

    public function test_a_confirmed_applicant_gets_a_facility_in_setup_mode_with_their_own_password(): void
    {
        Mail::fake();

        $this->post('/get-started', GetStartedTest::answers([
            'facility' => ['facility_name' => 'Riverbank Clinic'],
            'you' => ['contact_email' => 'wanjiru@riverbank.example'],
        ]))->assertRedirect('/get-started/verify');

        $code = null;
        Mail::assertSent(EmailCode::class, function (EmailCode $mail) use (&$code) {
            $code = $mail->code;

            return true;
        });

        $this->post('/get-started/verify', ['code' => $code])->assertRedirect('/get-started/password');
        $this->post('/get-started/password', ['password' => 'Riverbank-2026!', 'password_confirmation' => 'Riverbank-2026!'])
            ->assertRedirect('/get-started/ready');

        $facility = Tenant::findOrFail('riverbank-clinic');
        $this->facilities[] = $facility;
        $this->assertTrue($facility->inSetup());

        $facility->run(function () {
            $admin = User::query()->where('username', 'admin')->firstOrFail();
            $this->assertSame('wanjiru@riverbank.example', $admin->email);
            $this->assertTrue(Hash::check('Riverbank-2026!', $admin->password));
            // The public pages start from the wizard answers.
            $this->assertSame(['Outpatient', 'Laboratory', 'Pharmacy'], ServiceTab::query()->orderBy('sort_order')->pluck('title')->all());
            $this->assertSame('Riverbank Clinic', FacilityBranding::name());
        });

        // Sign-in is open; public forms wait for verification
        // (SetupModeAccessTest covers what a signed-in admin sees).
        $contact = ['name' => 'Jane', 'email' => 'jane@example.com', 'message' => 'Hello'];
        $this->get('/f/riverbank-clinic/login')->assertOk();
        $this->post('/f/riverbank-clinic/contact', $contact)->assertForbidden();

        $facility->update(['verification_status' => Tenant::VERIFIED]);
        $this->assertNotSame(403, $this->post('/f/riverbank-clinic/contact', $contact)->status());
    }

    public function test_jobs_queued_inside_a_facility_go_to_the_central_queue(): void
    {
        config(['queue.default' => 'database']);
        $facility = $this->facility('queuea');

        $facility->run(function () {
            // Fresh queue manager, so its connection is resolved inside the facility.
            app()->forgetInstance('queue');
            Queue::clearResolvedInstance('queue');
            $user = User::factory()->create();
            $user->notify(new SystemNotification('general', ['title' => 'Hello', 'message' => 'Queued']));
        });

        // The job is in the central jobs table (where the worker looks), tagged
        // with its facility so it runs there.
        $jobs = DB::connection(config('tenancy.database.central_connection'))->table('jobs')->get();
        $this->assertNotEmpty($jobs);
        foreach ($jobs as $job) {
            $this->assertStringContainsString('queuea', $job->payload);
        }
    }

    public function test_unknown_facility_is_not_found(): void
    {
        $this->get('/f/no-such-facility/login')->assertNotFound();
    }

    public function test_suspended_facility_is_blocked_and_reactivation_restores_access(): void
    {
        $a = $this->facility('isoa');

        $this->get('/f/isoa/login')->assertOk();

        $a->update(['status' => 'suspended']);
        $this->get('/f/isoa/login')->assertStatus(503);

        $a->update(['status' => 'active']);
        $this->get('/f/isoa/login')->assertOk();
    }

    public function test_urls_resolve_inside_the_current_facility_only(): void
    {
        $a = $this->facility('isoa');

        tenancy()->initialize($a);
        $this->assertSame(url('/f/isoa/patients'), route('patients.index'));
        tenancy()->end();

        // Outside a facility, facility URLs can't be generated by accident.
        $this->expectException(UrlGenerationException::class);
        route('patients.index');
    }

    public function test_each_facility_gets_its_own_session_cookie_scoped_to_its_path(): void
    {
        $a = $this->facility('isoa');
        $b = $this->facility('isob');
        $central = config('session.cookie');

        tenancy()->initialize($a);
        [$cookieA, $pathA] = [config('session.cookie'), config('session.path')];
        tenancy()->initialize($b);
        [$cookieB, $pathB] = [config('session.cookie'), config('session.path')];
        tenancy()->end();

        $this->assertSame('/f/isoa', $pathA);
        $this->assertSame('/f/isob', $pathB);
        $this->assertNotSame($cookieA, $cookieB);
        $this->assertSame($central, config('session.cookie'), 'ending tenancy restores the central cookie');
    }

    public function test_payment_receipts_stay_in_their_own_facility(): void
    {
        $a = $this->facility('isoa');
        $b = $this->facility('isob');

        $a->run(fn () => Storage::disk('private')->put('telehealth-receipts/r.txt', 'receipt'));

        $this->assertTrue($a->run(fn () => Storage::disk('private')->exists('telehealth-receipts/r.txt')));
        $this->assertFalse($b->run(fn () => Storage::disk('private')->exists('telehealth-receipts/r.txt')));
        $this->assertFalse(Storage::disk('private')->exists('telehealth-receipts/r.txt'));
    }

    public function test_uploads_are_isolated_per_facility_and_private_files_need_a_signed_in_user(): void
    {
        $a = $this->facility('isoa');
        $this->facility('isob');

        $user = $a->run(function () {
            Storage::disk('public')->put('cms/logo.txt', 'public website asset');
            Storage::disk('public')->put('profile-images/avatar.txt', 'private avatar');

            return User::factory()->create(['profile_image' => 'profile-images/avatar.txt']);
        });
        $other = $a->run(fn () => User::factory()->create());

        // Public website imagery is served to anyone, from the right facility only.
        $this->get('/f/isoa/files/cms/logo.txt')->assertOk();
        $this->get('/f/isob/files/cms/logo.txt')->assertNotFound();

        // Private uploads are hidden from anonymous visitors...
        $this->get('/f/isoa/files/profile-images/avatar.txt')->assertNotFound();

        // ...and from other patients, but open to the person they belong to.
        $this->actingAs($other)->get('/f/isoa/files/profile-images/avatar.txt')->assertNotFound();
        $this->actingAs($user)->get('/f/isoa/files/profile-images/avatar.txt')->assertOk();

        // Path traversal is refused.
        $this->get('/f/isoa/files/cms/../../../../.env')->assertNotFound();
    }
}
