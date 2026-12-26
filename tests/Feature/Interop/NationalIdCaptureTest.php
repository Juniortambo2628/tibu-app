<?php

declare(strict_types=1);

namespace Tests\Feature\Interop;

use App\Interop\NationalId;
use App\Models\Patient;
use App\Models\PatientIdentity;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\RolePermissionsSeeder;
use Database\Seeders\SyncSpatieRolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class NationalIdCaptureTest extends TestCase
{
    use RefreshDatabase;

    private function user(string $role): User
    {
        foreach (['admin', 'doctor', 'nurse', 'receptionist', 'lab_technician', 'pharmacist', 'patient'] as $name) {
            Role::firstOrCreate(['role_name' => $name]);
        }
        if (! \Spatie\Permission\Models\Role::query()->exists()) {
            $this->seed(SyncSpatieRolesSeeder::class);
            $this->seed(RolePermissionsSeeder::class);
        }

        $user = User::factory()->create(['role_id' => Role::where('role_name', $role)->value('role_id')]);
        $user->assignRole($role);

        return $user;
    }

    private function registration(array $overrides = []): array
    {
        return array_merge([
            'first_name' => 'Amina',
            'last_name' => 'Otieno',
            'phone' => '0712345678',
            'date_of_birth' => '1990-04-12',
            'gender' => 'female',
            'national_id_type' => 'national_id',
            'national_id' => '12 345 678',
        ], $overrides);
    }

    public function test_registering_a_patient_stores_the_id_normalised_and_indexes_only_its_hash(): void
    {
        $this->actingAs($this->user('admin'))->post('/patients', $this->registration())->assertRedirect();

        $patient = Patient::sole();
        $this->assertSame('national_id', $patient->national_id_type);
        $this->assertSame('12345678', $patient->national_id);

        $identity = PatientIdentity::sole();
        $this->assertSame('test-facility', $identity->tenant_id);
        $this->assertSame($patient->patient_id, (int) $identity->patient_id);
        $this->assertSame(NationalId::make('national_id', '12345678')->hash(), $identity->identity_hash);
        $this->assertStringNotContainsString('12345678', json_encode($identity->getAttributes()));
    }

    public function test_the_id_is_validated_and_unique_within_the_facility(): void
    {
        $admin = $this->user('admin');

        $this->actingAs($admin)->from('/patients/create')
            ->post('/patients', $this->registration(['national_id' => '12AB']))
            ->assertSessionHasErrors('national_id');

        $this->actingAs($admin)->post('/patients', $this->registration());
        $this->actingAs($admin)->from('/patients/create')
            ->post('/patients', $this->registration(['first_name' => 'Someone', 'national_id' => '12345678', 'phone' => '0799000000']))
            ->assertSessionHasErrors(['national_id' => 'Another patient at this facility already has this identifier.']);

        $this->assertSame(1, Patient::count());
    }

    public function test_the_id_is_optional_and_clearing_it_removes_the_index_entry(): void
    {
        $admin = $this->user('admin');
        $this->actingAs($admin)->post('/patients', $this->registration(['national_id' => null, 'national_id_type' => null]))->assertRedirect();
        $this->assertSame(0, PatientIdentity::count());

        $patient = Patient::sole();
        $this->actingAs($admin)->put("/patients/{$patient->patient_id}", ['national_id_type' => 'national_id', 'national_id' => '23456789'])->assertRedirect();
        $this->assertSame(1, PatientIdentity::count());

        // Saving the same patient again (unchanged ID) is accepted.
        $this->actingAs($admin)->put("/patients/{$patient->patient_id}", ['national_id_type' => 'national_id', 'national_id' => '23456789'])
            ->assertSessionHasNoErrors();

        $this->actingAs($admin)->put("/patients/{$patient->patient_id}", ['national_id_type' => 'national_id', 'national_id' => ''])->assertRedirect();
        $this->assertNull($patient->fresh()->national_id);
        $this->assertSame(0, PatientIdentity::count());
    }

    public function test_only_clinicians_can_open_records_from_other_facilities(): void
    {
        $patient = Patient::factory()->create(['national_id_type' => 'national_id', 'national_id' => '34567890']);

        $this->actingAs($this->user('receptionist'))
            ->get("/patients/{$patient->patient_id}/shared-records")
            ->assertForbidden();

        $this->actingAs($this->user('doctor'))
            ->get("/patients/{$patient->patient_id}/shared-records")
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Patients/SharedRecords')
                ->where('patient.has_national_id', true)
                ->where('patient.national_id_label', 'National ID •••••890')
                ->where('grant', null));
    }

    public function test_with_no_other_facility_holding_records_no_code_is_sent(): void
    {
        $patient = Patient::factory()->create(['national_id_type' => 'national_id', 'national_id' => '34567890']);

        $this->actingAs($this->user('doctor'))
            ->post("/patients/{$patient->patient_id}/shared-records/request", ['purpose' => 'Referral review'])
            ->assertRedirect()
            ->assertSessionHas('info', 'No other Tibu facility has records for this patient.');

        $this->assertDatabaseCount('record_access_grants', 0);
    }
}
