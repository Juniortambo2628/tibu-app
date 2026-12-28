<?php

namespace Tests\Feature\Access;

use App\Models\Activity;
use App\Models\Appointment;
use App\Models\Consultation;
use App\Models\DoctorBusyTime;
use App\Models\Patient;
use App\Models\PatientQueue;
use App\Models\Payment;
use App\Models\Staff;
use App\Support\StoredTimes;
use Carbon\CarbonImmutable;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia as Assert;

/** Days begin and end at midnight in Nairobi, three hours before UTC's. */
class NairobiTimeTest extends AccessTestCase
{
    private Staff $staff;

    protected function setUp(): void
    {
        parent::setUp();
        // Half past one in the morning of the 5th in Nairobi, still the 4th in UTC.
        Carbon::setTestNow(Carbon::parse('2027-01-04T22:30:00Z')->setTimezone('Africa/Nairobi'));
        $this->staff = Staff::factory()->create(['user_id' => $this->person('doctor')->user_id]);
    }

    private function visit(string $date): Appointment
    {
        return Appointment::factory()->create([
            'patient_id' => $this->patientId($this->patient()), 'doctor_id' => $this->staff->staff_id,
            'appointment_date' => $date, 'appointment_time' => '10:00:00', 'end_time' => null, 'status' => 'confirmed',
        ]);
    }

    public function test_after_midnight_in_nairobi_it_is_the_new_day(): void
    {
        $this->assertSame('2027-01-05', today()->toDateString());
        $this->getJson('/api/appointments/available-slots?date=2027-01-04&doctor_id='.$this->staff->staff_id)->assertUnprocessable();
        $this->getJson('/api/appointments/available-slots?date=2027-01-05&doctor_id='.$this->staff->staff_id)
            ->assertOk()->assertJsonPath('data.0.time', '08:00');

        $this->visit('2027-01-04');
        $this->visit('2027-01-05');
        $this->actingAs($this->person('receptionist'))->get(route('appointments.index'))
            ->assertInertia(fn (Assert $page) => $page->where('stats.today', 1));
    }

    public function test_times_already_gone_today_are_not_offered_or_booked(): void
    {
        Carbon::setTestNow(Carbon::parse('2027-01-05 13:10', 'Africa/Nairobi'));

        $this->getJson('/api/appointments/available-slots?date=2027-01-05&doctor_id='.$this->staff->staff_id)
            ->assertJsonPath('data.0.time', '13:30');
        $this->getJson('/api/appointments/available-slots?date=2027-01-06&doctor_id='.$this->staff->staff_id)
            ->assertJsonPath('data.0.time', '08:00');

        $guest = ['name' => 'Asha Otieno', 'email' => 'asha@example.com', 'phone' => '0712345678', 'date' => '2027-01-05', 'type' => 'in_person', 'reason' => 'Check-up'];
        $this->post(route('appointments.guest.store'), $guest + ['time' => '09:00'])->assertSessionHasErrors('time');
        $this->assertDatabaseMissing('users', ['email' => 'asha@example.com']);
        $this->post(route('appointments.guest.store'), $guest + ['time' => '15:00'])->assertSessionDoesntHaveErrors('time');
    }

    public function test_reminders_go_out_at_eight_for_the_next_day(): void
    {
        $event = collect(app(Schedule::class)->events())->first(fn ($e) => str_contains((string) $e->command, 'send-appointment-reminders'));
        $this->assertSame('2027-01-05T08:00:00+03:00', Carbon::instance($event->nextRunDate(now()))->setTimezone('Africa/Nairobi')->toIso8601String());

        Mail::fake();
        $this->visit('2027-01-05');
        $this->visit('2027-01-06');
        $this->artisan('app:send-appointment-reminders')->expectsOutputToContain('Total: 1');
    }

    public function test_the_queue_starts_its_day_at_eight(): void
    {
        Carbon::setTestNow(Carbon::parse('2027-01-05 07:59', 'Africa/Nairobi'));
        $this->assertSame('2027-01-04', PatientQueue::clinicQueueDate());
        Carbon::setTestNow(Carbon::parse('2027-01-05 08:00', 'Africa/Nairobi'));
        $this->assertSame('2027-01-05', PatientQueue::clinicQueueDate());
    }

    public function test_days_reach_the_browser_as_days(): void
    {
        $patient = Patient::find($this->patientId($this->patient()));
        $patient->update(['date_of_birth' => '1990-03-14']);

        $this->assertSame('1990-03-14', $patient->fresh()->toArray()['date_of_birth']);
        $this->assertSame('1990-03-14', $patient->fresh()->date_of_birth->toDateString());
        $this->assertStringContainsString('1990-03-14', json_encode(Activity::where('subject_type', $patient->getMorphClass())
            ->where('subject_id', $patient->getKey())->latest('id')->first()));

        $this->actingAs($this->person('admin'))->get(route('patients.edit', $patient))
            ->assertInertia(fn (Assert $page) => $page->where('patient.date_of_birth', '1990-03-14'));
        $this->assertSame(['"2027-01-05T00:00:00+03:00"', '"2027-01-05T00:00:00+03:00"'],
            [json_encode(today()), json_encode(CarbonImmutable::today())]);

        // No model may go back to sending a day as a moment in time.
        foreach (glob(app_path('Models/*.php')) as $file) {
            $this->assertDoesNotMatchRegularExpression("/=> '(immutable_)?date'/", file_get_contents($file), basename($file));
        }
    }

    public function test_a_typed_time_comes_back_as_it_was_typed(): void
    {
        $consultation = Consultation::factory()->create(['consultation_date' => '2027-01-04T16:20']);

        $this->assertSame('2027-01-04 16:20:00', $consultation->fresh()->getRawOriginal('consultation_date'));
        $this->assertSame('2027-01-04T13:20:00.000000Z', $consultation->fresh()->toArray()['consultation_date']);
    }

    public function test_saved_times_move_with_the_clock(): void
    {
        $now = ['created_at' => '2026-12-20 09:00:00', 'updated_at' => '2026-12-20 22:15:00'];
        $byTibu = Consultation::factory()->create();
        DB::table('consultations')->where('consultation_id', $byTibu->getKey())->update(['consultation_date' => '2026-12-20 09:00:00'] + $now);
        $typed = Consultation::factory()->create();
        DB::table('consultations')->where('consultation_id', $typed->getKey())->update(['consultation_date' => '2026-12-20 12:00:00'] + $now);
        $payment = Payment::factory()->create();
        DB::table('payments')->where('payment_id', $payment->getKey())->update(['payment_date' => '2026-12-20 08:58:00', 'created_at' => '2026-12-20 09:00:00']);
        $visit = $this->visit('2027-01-05');
        DB::table('appointments')->where('appointment_id', $visit->getKey())->update(['telehealth_payment_expires_at' => null] + $now);
        $busy = DoctorBusyTime::create(['staff_id' => $this->staff->staff_id, 'starts_at' => '2027-01-05 09:00:00', 'ends_at' => '2027-01-05 10:00:00']);

        StoredTimes::shift(3);

        $has = fn (string $table, string $key, $id, array $values) => $this->assertDatabaseHas($table, [$key => $id] + $values);
        $moved = ['created_at' => '2026-12-20 12:00:00', 'updated_at' => '2026-12-21 01:15:00'];
        $has('consultations', 'consultation_id', $byTibu->getKey(), ['consultation_date' => '2026-12-20 12:00:00'] + $moved);
        $has('consultations', 'consultation_id', $typed->getKey(), ['consultation_date' => '2026-12-20 12:00:00'] + $moved);
        $has('payments', 'payment_id', $payment->getKey(), ['payment_date' => '2026-12-20 11:58:00']);
        $has('appointments', 'appointment_id', $visit->getKey(), ['appointment_date' => '2027-01-05', 'appointment_time' => '10:00:00', 'telehealth_payment_expires_at' => null] + $moved);
        $has('doctor_busy_times', 'id', $busy->getKey(), ['starts_at' => '2027-01-05 09:00:00', 'ends_at' => '2027-01-05 10:00:00']);
    }
}
