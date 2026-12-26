<?php

namespace Tests\Feature\Lab;

use App\Models\Consultation;
use App\Models\LabTestRequest;
use App\Models\LabTestType;
use App\Models\Patient;
use App\Models\Role;
use App\Models\Staff;
use App\Models\User;
use Database\Seeders\SyncSpatieRolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * A lab request records its ordering doctor, so the lab list shows the doctor
 * instead of "Dr. System".
 */
class LabRequestOrderingDoctorTest extends TestCase
{
    use RefreshDatabase;

    protected Patient $patient;

    protected LabTestType $testType;

    protected function setUp(): void
    {
        parent::setUp();
        foreach (['admin', 'doctor', 'nurse', 'lab_technician'] as $name) {
            Role::firstOrCreate(['role_name' => $name]);
        }
        $this->seed(SyncSpatieRolesSeeder::class);
        $this->patient = Patient::factory()->create();
        $this->testType = LabTestType::factory()->create(['is_active' => true]);
    }

    private function userWithRole(string $role, array $attrs = []): User
    {
        $user = User::factory()->create(['role_id' => Role::where('role_name', $role)->first()->role_id, 'is_active' => true] + $attrs);
        $user->assignRole($role);

        return $user;
    }

    private function order(User $user, ?int $consultationId = null): LabTestRequest
    {
        $this->actingAs($user)->post(route('lab.store'), array_filter([
            'patient_id' => $this->patient->patient_id,
            'test_type_id' => $this->testType->test_type_id,
            'consultation_id' => $consultationId,
            'priority' => 'urgent',
        ]))->assertRedirect();

        return LabTestRequest::latest('request_id')->firstOrFail();
    }

    public function test_a_doctor_ordering_is_recorded_as_the_ordering_doctor(): void
    {
        $doctor = $this->userWithRole('doctor', ['last_name' => 'Mwangi']);
        $staff = Staff::factory()->create(['user_id' => $doctor->user_id]);

        $lab = $this->order($doctor);

        $this->assertSame($staff->staff_id, $lab->doctor_id);
        $this->assertSame($doctor->user_id, $lab->requested_by);

        $this->actingAs($doctor)->get(route('lab.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('requests.data.0.doctor.user.last_name', 'Mwangi'));
    }

    public function test_an_order_from_a_consultation_takes_the_consultations_doctor(): void
    {
        $doctor = $this->userWithRole('doctor');
        $staff = Staff::factory()->create(['user_id' => $doctor->user_id]);
        $consultation = Consultation::factory()->create(['patient_id' => $this->patient->patient_id, 'doctor_id' => $staff->staff_id]);

        $lab = $this->order($this->userWithRole('nurse'), $consultation->consultation_id);

        $this->assertSame($staff->staff_id, $lab->doctor_id);
    }

    public function test_a_nurse_ordering_without_a_consultation_has_no_ordering_doctor(): void
    {
        $nurse = $this->userWithRole('nurse', ['first_name' => 'Mary', 'last_name' => 'Wanjiku']);
        Staff::factory()->create(['user_id' => $nurse->user_id]);

        $lab = $this->order($nurse);

        $this->assertNull($lab->doctor_id);

        // The list then shows who placed it (the page falls back to requestedBy).
        $admin = $this->userWithRole('admin');
        $this->actingAs($admin)->get(route('lab.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('requests.data.0.requestedBy.last_name', 'Wanjiku'));
    }
}
