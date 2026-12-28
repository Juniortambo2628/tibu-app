<?php

namespace Tests\Feature\Access;

use App\Models\Appointment;
use App\Models\Consultation;
use App\Models\LabTestRequest;
use App\Models\LabTestType;
use App\Models\Staff;
use App\Models\User;
use App\Notifications\SystemNotification;
use App\Services\ActivityLogger;
use App\Services\ConsultationInvoiceService;
use App\Services\StaffAlert;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Notification;

/** Alerts reach the people whose job it is, not whoever has the first account. */
class StaffAlertsTest extends AccessTestCase
{
    private User $first;

    private User $desk;

    private User $doctor;

    private User $lab;

    private Staff $staff;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow(Carbon::parse('2027-01-05 09:00', 'Africa/Nairobi'));
        $this->first = $this->person('nurse');
        $this->desk = $this->person('receptionist');
        $this->doctor = $this->person('doctor');
        $this->lab = $this->person('lab_technician');
        $this->staff = Staff::factory()->create(['user_id' => $this->doctor->user_id]);
    }

    private function assertTold(User $user, string $message, bool $byEmail, ?string $url = null): void
    {
        Notification::assertSentTo($user, SystemNotification::class, function ($alert, $channels) use ($user, $message, $byEmail, $url) {
            $data = $alert->toArray($user);

            return str_contains($data['message'], $message)
                && in_array('mail', $channels, true) === $byEmail
                && ($url === null || str_ends_with($data['url'], $url));
        });
    }

    private function visit(array $attributes = []): Appointment
    {
        return Appointment::factory()->create([
            'patient_id' => $this->patientId($this->patient()), 'doctor_id' => $this->staff->staff_id,
            'appointment_date' => '2027-01-06', 'appointment_time' => '10:00:00', 'end_time' => null, 'status' => 'scheduled', ...$attributes,
        ]);
    }

    public function test_an_online_booking_reaches_reception_and_the_doctor(): void
    {
        $away = $this->person('receptionist', ['is_active' => false]);
        $this->post(route('appointments.guest.store'), ['name' => 'Asha Otieno', 'email' => 'asha@example.com', 'phone' => '0712345678',
            'date' => '2027-01-06', 'time' => '10:00', 'type' => 'in_person', 'reason' => 'Check-up'])->assertSessionHasNoErrors();

        $id = Appointment::latest('appointment_id')->value('appointment_id');
        $this->assertTold($this->desk, 'Guest appointment request', true, "/appointments/{$id}");
        $this->assertTold($this->doctor, 'Guest appointment request', true);
        Notification::assertNotSentTo([$this->first, $this->lab, $away], SystemNotification::class);
    }

    public function test_an_mpesa_code_reaches_reception(): void
    {
        $visit = $this->visit(['appointment_type' => 'telehealth', 'status' => 'pending', 'telehealth_payment_token' => str_repeat('a', 64),
            'telehealth_payment_expires_at' => now()->addMinutes(10)]);

        $this->post(route('telehealth.payment.submit', str_repeat('a', 64)), ['transaction_reference' => 'SAA1BB2CC3'])->assertSessionHas('success');

        $this->assertTold($this->desk, 'M-Pesa code sent', true, "/appointments/{$visit->appointment_id}");
        Notification::assertNotSentTo([$this->first, $this->doctor], SystemNotification::class);
    }

    public function test_the_doctor_hears_of_changes_and_nobody_of_their_own(): void
    {
        $visit = $this->visit();
        $second = $this->visit(['appointment_time' => '11:00:00']);

        $this->actingAs($this->desk)->patch(route('appointments.update', $visit->appointment_id), ['appointment_time' => '12:00'])->assertSessionHasNoErrors();
        $this->assertTold($this->doctor, 'updated', false);
        Notification::assertNotSentTo($this->desk, SystemNotification::class);

        $this->actingAs($this->desk)->post(route('appointments.bulk-action'), ['action' => 'cancel', 'ids' => [$second->appointment_id]]);
        $this->assertSame('cancelled', $second->fresh()->status);
        $this->assertTold($this->doctor, 'Cancelled: appointment', false);
    }

    public function test_the_lab_hears_of_tests_ordered_either_way(): void
    {
        $type = LabTestType::factory()->create(['test_name' => 'Malaria smear']);
        $patient = $this->patientId($this->patient());
        $this->actingAs($this->doctor)->post(route('lab.store'), ['patient_id' => $patient, 'test_type_id' => $type->test_type_id, 'priority' => 'routine'])
            ->assertSessionHasNoErrors();
        $this->assertTold($this->lab, 'Malaria smear', false, '/lab/requests/'.LabTestRequest::latest('request_id')->value('request_id'));
        Notification::assertNotSentTo([$this->first, $this->doctor, $this->desk], SystemNotification::class);

        Notification::fake();
        $consultation = Consultation::factory()->create(['patient_id' => $patient, 'doctor_id' => $this->staff->staff_id]);
        ConsultationInvoiceService::createForConsultation(['patient_id' => $patient, 'doctor_id' => $this->staff->staff_id,
            'requested_lab_tests' => [$type->test_type_id], 'requested_labs' => [$type->test_type_id], 'lab_tests' => [$type->test_type_id]], $consultation->consultation_id);
        $this->assertTold($this->lab, 'Malaria smear', false);
    }

    public function test_a_job_nobody_holds_falls_to_the_administrators(): void
    {
        $this->desk->update(['is_active' => false]);
        $admins = [$this->person('admin'), $this->person('admin')];
        $gone = $this->person('admin', ['is_active' => false]);

        ActivityLogger::log('appointments', 'Something', staff: StaffAlert::to('receptionist'));

        Notification::assertSentTo($admins, SystemNotification::class);
        Notification::assertNotSentTo([$gone, $this->first], SystemNotification::class);
    }

    public function test_patients_are_sent_only_to_pages_they_may_open(): void
    {
        $patient = $this->patient();
        ActivityLogger::log('lab', 'Results', [], $this->lab, LabTestRequest::factory()->create(), [$patient->user_id, $this->doctor->user_id]);
        $this->assertTold($patient, 'Results', true, '/lab-results');

        ActivityLogger::log('radiology', 'Scan', [], $this->lab, null, [$patient->user_id]);
        Notification::assertSentTo($patient, SystemNotification::class, fn ($alert) => $alert->toArray($patient)['message'] === 'Scan' && $alert->toArray($patient)['url'] === null);
    }

    public function test_opening_an_alert_marks_it_read_and_goes_to_its_page(): void
    {
        $alert = fn (User $user, array $data) => $user->notifications()->create(['id' => fake()->uuid(), 'type' => SystemNotification::class, 'data' => $data]);

        $mine = $alert($this->desk, ['message' => 'New', 'url' => '/f/test-facility/appointments/5']);
        $this->actingAs($this->first)->get(route('notifications.open', $mine->id))->assertNotFound();
        $this->assertNull($mine->fresh()->read_at);
        $this->actingAs($this->desk)->get(route('notifications.open', $mine->id))->assertRedirect('/appointments/5');
        $this->assertNotNull($mine->fresh()->read_at);

        foreach ([['message' => 'Old', 'link' => '/pharmacy/prescriptions'], ['url' => '//evil.example'], ['url' => 'https://evil.example'], ['url' => '/\\evil.example']] as $data) {
            $this->get(route('notifications.open', $alert($this->desk, $data)->id))->assertRedirect(route('notifications.index'));
        }
    }

    public function test_no_alert_names_an_account_by_number(): void
    {
        foreach (new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator(app_path())) as $file) {
            if ($file->getExtension() === 'php') {
                preg_match_all('/ActivityLogger::log\(.*?\);/s', file_get_contents($file->getPathname()), $calls);
                foreach ($calls[0] as $call) {
                    $this->assertDoesNotMatchRegularExpression('/[\[,]\s*\d+\s*\]/', $call, $file->getFilename());
                }
            }
        }
    }
}
