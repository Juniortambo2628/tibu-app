<?php

namespace Tests\Feature\Pharmacy;

use App\Models\Medication;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\SyncSpatieRolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * The prescription form searches the formulary as you type. Doctors and nurses
 * write prescriptions, so they must be able to search it, not only the pharmacy.
 */
class MedicationSearchAccessTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        foreach (['admin', 'doctor', 'nurse', 'pharmacist', 'lab_technician', 'receptionist', 'patient'] as $name) {
            Role::firstOrCreate(['role_name' => $name]);
        }
        $this->seed(SyncSpatieRolesSeeder::class);
        Medication::factory()->create(['medication_name' => 'Amoxicillin', 'strength' => '500mg', 'unit' => 'capsules']);
    }

    private function userWithRole(string $role): User
    {
        $user = User::factory()->create([
            'role_id' => Role::where('role_name', $role)->first()->role_id,
            'is_active' => true,
        ]);
        $user->assignRole($role);

        return $user;
    }

    public static function prescribers(): array
    {
        return [['doctor'], ['nurse'], ['pharmacist']];
    }

    /** @dataProvider prescribers */
    public function test_prescribers_can_search_the_formulary(string $role): void
    {
        $this->actingAs($this->userWithRole($role))
            ->getJson('/medications/search?q=amox')
            ->assertOk()
            ->assertJsonFragment(['label' => 'Amoxicillin (500mg capsules)']);
    }

    public static function others(): array
    {
        return [['lab_technician'], ['receptionist'], ['patient']];
    }

    /** @dataProvider others */
    public function test_others_cannot_search_the_formulary(string $role): void
    {
        $this->actingAs($this->userWithRole($role))
            ->getJson('/medications/search?q=amox')
            ->assertForbidden();
    }
}
