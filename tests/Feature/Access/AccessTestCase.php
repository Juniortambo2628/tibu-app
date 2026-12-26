<?php

namespace Tests\Feature\Access;

use App\Models\Appointment;
use App\Models\Patient;
use App\Models\Role;
use App\Models\Staff;
use App\Models\User;
use Database\Seeders\RolePermissionsSeeder;
use Database\Seeders\SyncSpatieRolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

/** People and records for the tests of who may see and do what. */
abstract class AccessTestCase extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Mail::fake();
        Notification::fake();

        foreach (['admin', 'doctor', 'nurse', 'receptionist', 'lab_technician', 'pharmacist', 'patient'] as $role) {
            Role::firstOrCreate(['role_name' => $role]);
        }
        $this->seed(SyncSpatieRolesSeeder::class);
        $this->seed(RolePermissionsSeeder::class);
    }

    protected function person(string $role, array $attributes = []): User
    {
        return User::factory()->create([
            'role_id' => Role::where('role_name', $role)->value('role_id'),
            ...$attributes,
        ]);
    }

    protected function patient(array $attributes = []): User
    {
        $user = $this->person('patient', $attributes);
        Patient::factory()->create(['user_id' => $user->user_id]);

        return $user;
    }

    protected function patientId(User $user): int
    {
        return Patient::where('user_id', $user->user_id)->value('patient_id');
    }

    /** Someone else's appointment today; their name must not reach other patients. */
    protected function strangersAppointment(): Appointment
    {
        $stranger = $this->patient(['first_name' => 'Strangername', 'last_name' => 'Private']);
        $doctor = Staff::factory()->create(['user_id' => $this->person('doctor')->user_id]);

        return Appointment::factory()->create([
            'patient_id' => $this->patientId($stranger),
            'doctor_id' => $doctor->staff_id,
            'status' => 'scheduled',
            'appointment_date' => today()->toDateString(),
        ]);
    }
}
