<?php

namespace Tests\Feature\Access;

use App\Models\Appointment;
use App\Models\Consultation;
use App\Models\Invoice;
use App\Models\LabTestRequest;
use App\Models\Prescription;
use App\Models\Setting;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia;
use PHPUnit\Framework\Attributes\DataProvider;

/** A patient sees their own records and nobody else's. */
class PatientPrivacyTest extends AccessTestCase
{
    #[DataProvider('staffDashboards')]
    public function test_a_patient_cannot_open_a_staff_dashboard(string $role): void
    {
        $this->actingAs($this->patient())->get("/dashboard/{$role}")->assertRedirect(route('dashboard'));
    }

    public static function staffDashboards(): array
    {
        return [['admin'], ['doctor'], ['nurse'], ['lab_technician'], ['pharmacist'], ['receptionist']];
    }

    public function test_staff_cannot_open_another_roles_dashboard_but_admins_can(): void
    {
        $this->actingAs($this->person('nurse'))->get('/dashboard/admin')->assertRedirect(route('dashboard'));
        $this->get('/dashboard/nurse')->assertOk();

        $this->actingAs($this->person('admin'))->get('/dashboard/nurse')
            ->assertInertia(fn (AssertableInertia $page) => $page->component('Dashboard/Nurse'));
    }

    public function test_the_calendar_shows_a_patient_only_their_own_appointments(): void
    {
        $strangers = $this->strangersAppointment();
        $patient = $this->patient();
        $own = Appointment::factory()->create([
            'patient_id' => $this->patientId($patient),
            'doctor_id' => $strangers->doctor_id,
        ]);

        $this->actingAs($patient)->get('/appointments/calendar')
            ->assertDontSee('Strangername')
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->has('appointments', 1)
                ->where('appointments.0.id', $own->appointment_id));

        $this->actingAs($this->person('receptionist'))->get('/appointments/calendar')
            ->assertInertia(fn (AssertableInertia $page) => $page->has('appointments', 2));
    }

    #[DataProvider('switcherPages')]
    public function test_the_context_switcher_names_nobody_to_a_patient(string $page): void
    {
        $appointment = $this->strangersAppointment();
        Consultation::factory()->create(['patient_id' => $appointment->patient_id]);

        $this->actingAs($this->patient(), 'sanctum')->getJson("/api/context-switching?current_url={$page}")
            ->assertOk()->assertJsonPath('subjects', []);

        $this->assertNotEmpty($this->actingAs($this->person('doctor'), 'sanctum')
            ->getJson("/api/context-switching?current_url={$page}")->assertOk()->json('subjects'));
    }

    public static function switcherPages(): array
    {
        return [['/patients'], ['/consultations'], ['/appointments']];
    }

    #[DataProvider('lists')]
    public function test_a_patient_account_with_no_patient_record_sees_no_records(string $page): void
    {
        $patientId = $this->strangersAppointment()->patient_id;
        $doctor = $this->person('doctor')->user_id;
        Prescription::factory()->create(['patient_id' => $patientId, 'prescribed_by' => $doctor]);
        Invoice::factory()->create(['patient_id' => $patientId]);
        Consultation::factory()->create(['patient_id' => $patientId, 'consultation_status' => 'in_progress']);
        LabTestRequest::factory()->create(['patient_id' => $patientId, 'status' => 'completed']);

        // The page does list the stranger for staff, so an empty one means something.
        $this->actingAs($this->person('admin'))->get($page)->assertOk()->assertSee('Strangername');

        // Lab results refuse such an account; the lists come back empty.
        $response = $this->actingAs($this->person('patient'))->get($page);
        $response->assertStatus($page === '/lab-results' ? 403 : 200)->assertDontSee('Strangername');
    }

    public static function lists(): array
    {
        return [['/prescriptions'], ['/invoices'], ['/consultations'], ['/appointments'], ['/appointments/calendar'], ['/lab-results']];
    }

    public function test_a_patient_still_sees_their_own_prescriptions(): void
    {
        $strangers = $this->strangersAppointment();
        $patient = $this->patient(['first_name' => 'Ownname']);
        $doctor = $this->person('doctor')->user_id;
        foreach ([$strangers->patient_id, $this->patientId($patient)] as $id) {
            Prescription::factory()->create(['patient_id' => $id, 'prescribed_by' => $doctor]);
        }

        $this->actingAs($patient)->get('/prescriptions')->assertOk()
            ->assertSee('Ownname')->assertDontSee('Strangername');
    }

    public function test_the_sign_in_pages_send_only_the_contact_email(): void
    {
        Setting::updateOrCreate(['key' => 'internal_note'], ['value' => 'INTERNALVALUE', 'group' => 'x', 'type' => 'text', 'label' => 'x']);
        Setting::updateOrCreate(['key' => 'contact_email'], ['value' => 'desk@clinic.test', 'group' => 'x', 'type' => 'text', 'label' => 'x']);

        foreach (['/login', '/login/patient', '/login/staff'] as $page) {
            $this->get($page)->assertOk()->assertDontSee('INTERNALVALUE')
                ->assertInertia(fn (AssertableInertia $p) => $p->where('cms', ['contact_email' => 'desk@clinic.test']));
        }
    }

    public function test_a_patient_opens_only_their_own_photo_and_staff_photos(): void
    {
        $disk = Storage::fake('public');
        foreach (['mine', 'stranger', 'doctor'] as $name) {
            $disk->put("profile-images/{$name}.jpg", 'x');
        }
        $disk->put('attachments/scan.pdf', 'x');
        $disk->put('blogs/public.jpg', 'x');

        $this->patient(['profile_image' => 'profile-images/stranger.jpg']);
        $doctor = $this->person('doctor', ['profile_image' => 'profile-images/doctor.jpg']);
        $patient = $this->patient(['profile_image' => 'profile-images/mine.jpg']);
        $open = fn (string $path) => $this->get(route('tenant.files', ['path' => $path]));

        $this->actingAs($patient);
        $open('profile-images/mine.jpg')->assertOk();
        $open('profile-images/doctor.jpg')->assertOk();
        $open('blogs/public.jpg')->assertOk();
        $open('profile-images/stranger.jpg')->assertNotFound();
        $open('attachments/scan.pdf')->assertNotFound();

        $this->actingAs($doctor);
        $open('profile-images/stranger.jpg')->assertOk();
        $open('attachments/scan.pdf')->assertOk();
    }
}
