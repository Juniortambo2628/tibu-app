<?php

namespace Tests\Feature\Access;

use App\Models\Consultation;
use App\Models\Staff;
use App\Support\Permissions;
use Illuminate\Support\Facades\Route;
use Inertia\Testing\AssertableInertia;
use Spatie\Permission\Models\Role;

class RolesAndEditorTest extends AccessTestCase
{
    public function test_adding_a_person_leaves_their_roles_permissions_alone(): void
    {
        $this->person('nurse');
        $nurses = Role::findByName('nurse', 'web');
        $nurses->revokePermissionTo(Permissions::MANAGE_PRESCRIPTIONS);
        $nurses->givePermissionTo(Permissions::MANAGE_INSURANCE);

        $new = $this->person('nurse');

        $this->assertTrue($new->hasRole('nurse'));
        $this->assertFalse($new->hasPermissionTo(Permissions::MANAGE_PRESCRIPTIONS));
        $this->assertTrue($new->hasPermissionTo(Permissions::MANAGE_INSURANCE));
    }

    public function test_the_first_person_in_a_role_gets_its_default_permissions(): void
    {
        Role::where('name', 'pharmacist')->delete();

        $this->assertTrue($this->person('pharmacist')->hasPermissionTo(Permissions::MANAGE_PHARMACY));
    }

    public function test_the_update_adds_missing_defaults_and_takes_nothing_away(): void
    {
        $this->person('nurse');
        $nurses = Role::findByName('nurse', 'web');
        $nurses->revokePermissionTo(Permissions::MANAGE_QUEUE);
        $nurses->givePermissionTo(Permissions::MANAGE_INSURANCE);

        (require database_path('migrations/tenant/2026_12_31_010000_give_roles_their_default_permissions.php'))->up();

        $held = Role::findByName('nurse', 'web')->permissions->pluck('name')->all();
        $this->assertEqualsCanonicalizing([...Permissions::roleMap()['nurse'], Permissions::MANAGE_INSURANCE], $held);
    }

    public function test_the_consultation_editor_names_only_its_own_patient(): void
    {
        $doctor = $this->person('doctor');
        $staff = Staff::factory()->create(['user_id' => $doctor->user_id]);
        $own = $this->patient();
        $other = $this->patient();
        $other->update(['first_name' => 'Zubeida', 'last_name' => 'Elsewhere']);
        $consultation = Consultation::factory()->create(['patient_id' => $this->patientId($own), 'doctor_id' => $staff->staff_id]);

        $this->actingAs($doctor)->get(route('consultations.edit', $consultation->consultation_id))
            ->assertOk()
            ->assertDontSee('Zubeida')
            ->assertInertia(fn (AssertableInertia $page) => $page->component('Consultations/Edit')
                ->has('consultation')->has('doctors')->missing('patients'));
    }

    public function test_there_is_no_live_update_sign_in(): void
    {
        $this->assertFalse(Route::has('broadcasting.auth'));
        $this->actingAs($this->person('nurse'))->post('/broadcasting/auth')->assertNotFound();
    }

    public function test_one_forms_limit_does_not_use_up_anothers(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->post(route('newsletter.subscribe'), []);
        }

        $this->post(route('newsletter.subscribe'), [])->assertTooManyRequests();
        $this->post(route('appointments.guest.store'), [])->assertSessionHasErrors();
    }
}
