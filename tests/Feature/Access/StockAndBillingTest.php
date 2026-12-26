<?php

declare(strict_types=1);

namespace Tests\Feature\Access;

use App\Models\Appointment;
use App\Models\Consultation;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\LabTestRequest;
use App\Models\LabTestType;
use App\Models\MedicalProcedure;
use App\Models\Medication;
use App\Models\Payment;
use App\Models\Prescription;
use App\Models\Staff;
use App\Models\User;
use App\Services\PrescriptionService;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

class StockAndBillingTest extends AccessTestCase
{
    private User $admin;

    private Medication $medicine;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = $this->person('admin');
        $this->medicine = Medication::factory()->create(['medication_name' => 'Amoxicillin', 'stock_quantity' => 100, 'price_per_unit' => 10]);
        $this->actingAs($this->admin);
    }

    /** @param  list<array{0: Medication, 1: string}>  $items  Medicine and duration, twice daily */
    private function prescribe(array $items, array $data = []): Prescription
    {
        $this->post(route('prescriptions.store'), [
            'patient_id' => $this->patientId($this->patient()),
            'prescription_date' => today()->toDateString(),
            'items' => $this->items($items),
            ...$data,
        ])->assertSessionHasNoErrors();

        return Prescription::latest('prescription_id')->firstOrFail();
    }

    private function items(array $items): array
    {
        return array_map(fn (array $item) => [
            'medication_id' => $item[0]->medication_id,
            'medicine_name' => $item[0]->medication_name,
            'dosage' => '500mg',
            'frequency' => 'twice daily',
            'duration' => $item[1],
        ], $items);
    }

    private function edit(Prescription $rx, array $items)
    {
        return $this->put(route('prescriptions.update', $rx->prescription_id), [
            'prescription_date' => today()->toDateString(),
            'items' => $this->items($items),
        ]);
    }

    private function pay(Invoice $invoice, float $amount, string $status = 'completed')
    {
        return $this->post(route('payments.store'), [
            'invoice_id' => $invoice->invoice_id,
            'amount' => $amount,
            'payment_method' => 'cash',
            'payment_date' => now()->toDateTimeString(),
            'payment_status' => $status,
        ]);
    }

    private function stock(): int
    {
        return (int) $this->medicine->refresh()->stock_quantity;
    }

    public function test_medicines_leave_the_stock_when_dispensed_and_only_once(): void
    {
        $rx = $this->prescribe([[$this->medicine, '7 days']]);
        $this->assertSame(100, $this->stock());
        $this->assertEquals(140, $rx->invoice->total_amount);

        $this->post(route('prescriptions.dispense', $rx->prescription_id))->assertSessionHasNoErrors();
        $this->post(route('prescriptions.dispense', $rx->prescription_id))->assertSessionHasErrors('error');

        $this->assertSame(86, $this->stock());
    }

    public function test_short_stock_is_said_and_only_what_was_given_is_billed(): void
    {
        $this->medicine->update(['stock_quantity' => 5]);
        $rx = $this->prescribe([[$this->medicine, '1 week']]);
        $this->assertStringContainsString('Amoxicillin (5 of 14)', session('info'));

        $this->get(route('prescriptions.show', $rx->prescription_id))
            ->assertInertia(fn (Assert $page) => $page->where('shortages.0.available', 5)->where('shortages.0.needed', 14));

        $this->post(route('prescriptions.dispense', $rx->prescription_id))->assertSessionHasErrors('error');
        $this->assertSame('pending', $rx->refresh()->status);
        $this->assertSame(5, $this->stock());

        $this->post(route('prescriptions.dispense', $rx->prescription_id), ['partly' => true])->assertSessionHasNoErrors();
        $this->assertSame('dispensed', $rx->refresh()->status);
        $this->assertSame(0, $this->stock());
        $this->assertEquals(50, $rx->invoice->total_amount);
        $this->assertSame(5, (int) $rx->invoice->items()->sole()->quantity);
    }

    public function test_nothing_in_stock_cannot_be_dispensed_in_part(): void
    {
        $this->medicine->update(['stock_quantity' => 0]);
        $rx = $this->prescribe([[$this->medicine, '7 days']]);

        $this->post(route('prescriptions.dispense', $rx->prescription_id), ['partly' => true])->assertSessionHasErrors('error');
        $this->assertSame('pending', $rx->refresh()->status);
        $this->assertEquals(140, $rx->invoice->total_amount);
    }

    public function test_the_same_medicine_twice_counts_together(): void
    {
        $this->medicine->update(['stock_quantity' => 20]);
        $rx = $this->prescribe([[$this->medicine, '7 days'], [$this->medicine, '7 days']]);

        $this->post(route('prescriptions.dispense', $rx->prescription_id))->assertSessionHasErrors('error');
        $this->post(route('prescriptions.dispense', $rx->prescription_id), ['partly' => true])->assertSessionHasNoErrors();

        $this->assertSame(0, $this->stock());
        $this->assertEquals(200, $rx->refresh()->invoice->total_amount);
    }

    public function test_editing_a_prescription_changes_its_invoice_at_the_price_first_billed(): void
    {
        $rx = $this->prescribe([[$this->medicine, '7 days']]);
        $invoice = $rx->invoice;
        $this->medicine->update(['price_per_unit' => 99]);
        $other = Medication::factory()->create(['price_per_unit' => 3, 'stock_quantity' => 50]);

        $this->edit($rx, [[$this->medicine, '3 days'], [$other, '5 days']])->assertSessionHasNoErrors();

        $this->assertEquals(60 + 30, $invoice->refresh()->total_amount);
        $this->assertSame(2, $invoice->items()->count());
        $this->assertSame(1, Invoice::count());
    }

    public function test_a_paid_prescription_can_grow_but_not_shrink(): void
    {
        $rx = $this->prescribe([[$this->medicine, '7 days']]);
        $this->pay($rx->invoice, 140)->assertSessionHasNoErrors();

        $this->edit($rx, [[$this->medicine, '3 days']])->assertSessionHasErrors('error');
        $this->delete(route('prescriptions.destroy', $rx->prescription_id), ['void_reason' => 'Entered by mistake'])->assertSessionHas('error');
        $this->assertSame(14, $rx->refresh()->items()->sole()->quantity);
        $this->assertEquals(140, $rx->invoice->total_amount);

        $this->edit($rx, [[$this->medicine, '10 days']])->assertSessionHasNoErrors();
        $this->assertEquals(200, $rx->invoice->refresh()->total_amount);
        $this->assertSame('partially_paid', $rx->invoice->status);
    }

    public function test_voiding_takes_the_medicines_off_the_bill(): void
    {
        $rx = $this->prescribe([[$this->medicine, '7 days']]);
        $invoiceId = $rx->invoice_id;

        $this->delete(route('prescriptions.destroy', $rx->prescription_id), ['void_reason' => 'Entered by mistake'])->assertSessionHas('success');

        $this->assertTrue((bool) Prescription::withVoided()->find($rx->prescription_id)->is_voided);
        $this->assertTrue((bool) Invoice::withVoided()->find($invoiceId)->is_voided);
        $this->assertSame(100, $this->stock());
    }

    public function test_dispensed_medicines_cannot_be_voided(): void
    {
        $rx = $this->prescribe([[$this->medicine, '7 days']]);
        PrescriptionService::dispense($rx);

        $this->delete(route('prescriptions.destroy', $rx->prescription_id), ['void_reason' => 'Entered by mistake'])->assertSessionHas('error');

        $this->assertFalse((bool) $rx->refresh()->is_voided);
        $this->assertSame(86, $this->stock());
    }

    public function test_bulk_dispensing_goes_through_the_stock(): void
    {
        $this->medicine->update(['stock_quantity' => 20]);
        $ids = [
            $this->prescribe([[$this->medicine, '7 days']])->prescription_id,
            $this->prescribe([[$this->medicine, '7 days']])->prescription_id,
        ];

        $this->post(route('prescriptions.bulk-action'), ['action' => 'dispense', 'ids' => $ids])
            ->assertSessionHas('success', '1 prescription(s) dispensed.')
            ->assertSessionHas('error');

        $this->assertSame(6, $this->stock());
        $this->assertSame('pending', Prescription::find($ids[1])->status);
    }

    public function test_an_invoice_staff_voided_is_not_billed_again(): void
    {
        $rx = $this->prescribe([[$this->medicine, '7 days']]);
        $rx->invoice->void('Waived');

        $this->edit($rx, [[$this->medicine, '3 days']])->assertSessionHasNoErrors();

        $this->assertSame(0, Invoice::count());
    }

    public function test_durations_are_read_in_days(): void
    {
        $this->assertSame(14, PrescriptionService::quantityFor('once daily', '2 weeks'));
        $this->assertSame(60, PrescriptionService::quantityFor('twice daily', '1 month'));
        $this->assertSame(21, PrescriptionService::quantityFor('three times daily', '7'));
        $this->assertSame(1, PrescriptionService::quantityFor('once', 'as needed'));
    }

    public function test_an_invoice_cannot_be_overpaid_or_paid_once_void(): void
    {
        $invoice = Invoice::factory()->create(['total_amount' => 100, 'status' => 'pending', 'patient_id' => $this->patientId($this->patient())]);

        $this->pay($invoice, 60, 'pending')->assertSessionHasNoErrors();
        $this->pay($invoice, 60)->assertSessionHasNoErrors();
        $this->post(route('payments.complete', Payment::where('payment_status', 'pending')->value('payment_id')))->assertSessionHas('error');
        $this->pay($invoice, 41)->assertSessionHasErrors('amount');
        $this->assertEquals(60, $invoice->refresh()->amount_paid);

        $void = Invoice::factory()->create(['total_amount' => 100, 'patient_id' => $invoice->patient_id]);
        $void->void('Mistake');
        $this->pay($void, 10)->assertSessionHasErrors('invoice_id');
    }

    public function test_partly_paid_invoices_count_as_unpaid(): void
    {
        $patient = $this->patientId($this->patient());
        $invoice = Invoice::factory()->create(['total_amount' => 100, 'status' => 'pending', 'patient_id' => $patient, 'due_date' => today()->subDay()]);
        Invoice::factory()->create(['total_amount' => 50, 'status' => 'paid', 'patient_id' => $patient]);
        $this->pay($invoice, 60);

        foreach (['unpaid', 'overdue'] as $filter) {
            $this->get(route('invoices.index', ['quick_filter' => $filter]))->assertInertia(fn (Assert $page) => $page
                ->where('stats.unpaid', 1)->has('invoices.data', 1));
        }
        $this->get(route('reports.index'))->assertInertia(fn (Assert $page) => $page
            ->where('stats.pending_invoices', 1)
            ->where('stats.pending_amount', fn ($amount) => (float) $amount === 40.0));
    }

    private function booking(Staff $doctor, array $data = []): array
    {
        return [
            'patient_id' => $this->patientId($this->patient()),
            'doctor_id' => $doctor->staff_id,
            'appointment_date' => today()->addDay()->toDateString(),
            'appointment_time' => '10:00',
            'appointment_type' => 'general',
            ...$data,
        ];
    }

    public function test_a_doctor_is_not_booked_twice_for_one_time(): void
    {
        $doctor = Staff::factory()->create(['user_id' => $this->person('doctor')->user_id]);
        $colleague = Staff::factory()->create(['user_id' => $this->person('doctor')->user_id]);
        $store = fn (array $data) => $this->post(route('appointments.store'), $data);

        $store($this->booking($doctor))->assertSessionHasNoErrors();
        $store($this->booking($doctor, ['appointment_time' => '10:00:00']))->assertSessionHasErrors('appointment_time');
        $store($this->booking($colleague))->assertSessionHasNoErrors();
        $store($this->booking($doctor, ['appointment_time' => '10:30']))->assertSessionHasNoErrors();

        [$first, , $later] = Appointment::orderBy('appointment_id')->get()->all();
        $update = fn (Appointment $apt, array $data) => $this->patch(route('appointments.update', $apt->appointment_id), $data);

        $update($later, ['appointment_time' => '10:00'])->assertSessionHasErrors('appointment_time');
        $update($first, ['appointment_time' => '10:00', 'notes' => 'Same time'])->assertSessionHasNoErrors();

        // Cancelling frees the time; the cancelled one can't take it back.
        $update($first, ['status' => 'cancelled'])->assertSessionHasNoErrors();
        $update($later, ['appointment_time' => '10:00'])->assertSessionHasNoErrors();
        $update($first, ['status' => 'scheduled'])->assertSessionHasErrors('appointment_time');
        $this->post(route('appointments.bulk-action'), ['action' => 'confirm', 'ids' => [$first->appointment_id]])->assertSessionHas('error');
        $this->assertSame('cancelled', $first->refresh()->status);
    }

    public function test_a_guest_cannot_take_a_booked_time_and_gets_no_account(): void
    {
        $doctor = Staff::factory()->create(['user_id' => $this->person('doctor')->user_id]);
        $this->post(route('appointments.store'), $this->booking($doctor))->assertSessionHasNoErrors();
        auth()->logout();

        $guest = ['name' => 'Asha Guest', 'email' => 'asha@example.com', 'phone' => '0712345678', 'date' => today()->addDay()->toDateString(), 'time' => '10:00', 'reason' => 'Fever'];
        $this->post(route('appointments.guest.store'), $guest)->assertSessionHasErrors('time');
        $this->assertDatabaseMissing('users', ['email' => 'asha@example.com']);

        $this->post(route('appointments.guest.store'), [...$guest, 'time' => '11:00'])->assertSessionHasNoErrors();
        $this->assertDatabaseHas('users', ['email' => 'asha@example.com']);
    }

    public function test_check_in_opens_one_consultation_and_saving_it_bills_the_visit(): void
    {
        MedicalProcedure::factory()->create(['category' => 'consultation', 'standard_fee' => 500]);
        $lab = LabTestType::factory()->create(['price' => 300]);
        $appointment = $this->strangersAppointment();
        $checkIn = fn () => $this->post(route('appointments.check-in', $appointment->appointment_id));

        $checkIn()->assertSessionHas('success');
        $checkIn()->assertSessionHas('info');
        $consultation = Consultation::sole();

        $save = fn (array $extra = []) => $this->put(route('consultations.update', $consultation->consultation_id), [
            ...$consultation->refresh()->only(['patient_id', 'doctor_id', 'appointment_id']),
            'consultation_date' => now()->toDateTimeString(),
            'chief_complaint' => 'Fever',
            'status' => 'in_progress',
            ...$extra,
        ])->assertSessionHasNoErrors();

        $save(['requested_labs' => [$lab->test_type_id], 'requested_prescriptions' => $this->items([[$this->medicine, '7 days']])]);
        $save();

        $invoice = Invoice::sole();
        $this->assertEquals(500 + 300 + 140, $invoice->total_amount);
        $this->assertSame(1, LabTestRequest::count());
        $rx = Prescription::sole();
        $this->assertSame($invoice->invoice_id, $rx->invoice_id);

        // Voiding the prescription leaves the rest of the visit on the bill.
        PrescriptionService::void($rx, 'Changed treatment');
        $this->assertEquals(800, $invoice->refresh()->total_amount);

        $this->post(route('consultations.store'), [
            ...$consultation->only(['patient_id', 'doctor_id', 'appointment_id']),
            'consultation_date' => now()->toDateTimeString(),
            'chief_complaint' => 'Again',
            'status' => 'in_progress',
        ])->assertSessionHasErrors('appointment_id');
        $this->assertSame(1, Consultation::count());
    }

    public function test_adding_to_a_paid_visit_reopens_its_invoice(): void
    {
        $appointment = $this->strangersAppointment();
        $consultation = Consultation::factory()->create(['patient_id' => $appointment->patient_id, 'appointment_id' => $appointment->appointment_id, 'consultation_status' => 'in_progress']);
        $invoice = Invoice::factory()->create(['patient_id' => $appointment->patient_id, 'consultation_id' => $consultation->consultation_id, 'total_amount' => 100, 'status' => 'pending']);
        $this->pay($invoice, 100);

        PrescriptionService::create([
            'patient_id' => $appointment->patient_id,
            'consultation_id' => $consultation->consultation_id,
            'prescription_date' => today(),
            'items' => $this->items([[$this->medicine, '7 days']]),
        ], $invoice);

        $this->assertEquals(240, $invoice->refresh()->total_amount);
        $this->assertSame('partially_paid', $invoice->status);
    }

    public function test_waiting_prescriptions_from_before_do_not_take_their_stock_again(): void
    {
        $rx = $this->prescribe([[$this->medicine, '7 days']]);
        // As it was: taken when written, and nothing said so.
        $this->medicine->update(['stock_quantity' => 86]);
        DB::table('prescriptions')->update(['invoice_id' => null]);
        DB::table('prescription_items')->update(['quantity' => 1, 'stock_taken' => 0]);
        DB::table('invoice_items')->update(['prescription_id' => null]);

        (require database_path('migrations/tenant/2026_12_26_030000_link_prescriptions_to_stock_and_invoices.php'))->up();

        $rx->refresh();
        $this->assertNotNull($rx->invoice_id);
        $this->assertSame(14, $rx->items()->sole()->stock_taken);
        $this->assertSame(1, InvoiceItem::where('prescription_id', $rx->prescription_id)->count());

        $copy = $this->prescribe([[$this->medicine, '1 day']]);
        PrescriptionService::dispense($rx);
        $this->assertSame(86, $this->stock());

        // One voided instead gives its stock back.
        $copy->items()->update(['stock_taken' => 2]);
        PrescriptionService::void($copy, 'Mistake');
        $this->assertSame(88, $this->stock());
    }
}
