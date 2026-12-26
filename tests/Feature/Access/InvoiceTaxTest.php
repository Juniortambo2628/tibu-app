<?php

declare(strict_types=1);

namespace Tests\Feature\Access;

use App\Models\Consultation;
use App\Models\Invoice;
use App\Models\LabTestType;
use App\Models\MedicalProcedure;
use App\Models\Medication;
use App\Models\Setting;
use App\Services\ConsultationInvoiceService;
use App\Services\PrescriptionService;
use Inertia\Testing\AssertableInertia as Assert;

class InvoiceTaxTest extends AccessTestCase
{
    private int $patient;

    protected function setUp(): void
    {
        parent::setUp();

        $this->patient = $this->patientId($this->patient());
        $this->actingAs($this->person('admin'));
        $this->rate('16');
    }

    private function rate(string $percent): void
    {
        Setting::updateOrCreate(['key' => 'tax_rate'], ['value' => $percent]);
    }

    private function bill(float $price, int $quantity = 1, bool $taxable = true): Invoice
    {
        $this->post(route('invoices.store'), [
            'patient_id' => $this->patient,
            'invoice_date' => today()->toDateString(),
            'due_date' => today()->addWeek()->toDateString(),
            'items' => [['description' => 'Dressing', 'quantity' => $quantity, 'unit_price' => $price, 'taxable' => $taxable]],
        ])->assertSessionHasNoErrors();

        return Invoice::latest('invoice_id')->firstOrFail();
    }

    private function prescribe(string $duration, ?Invoice $invoice = null, bool $taxable = true)
    {
        $medicine = Medication::factory()->create(['price_per_unit' => 10, 'stock_quantity' => 100, 'taxable' => $taxable]);

        return PrescriptionService::create([
            'patient_id' => $this->patient,
            'prescription_date' => today(),
            'items' => [['medication_id' => $medicine->medication_id, 'dosage' => '1', 'frequency' => 'once daily', 'duration' => $duration]],
        ], $invoice);
    }

    private function pay(Invoice $invoice, float $amount)
    {
        return $this->post(route('payments.store'), [
            'invoice_id' => $invoice->invoice_id,
            'amount' => $amount,
            'payment_method' => 'cash',
            'payment_date' => now()->toDateTimeString(),
            'payment_status' => 'completed',
        ]);
    }

    public function test_tax_is_part_of_what_is_owed_shown_and_paid(): void
    {
        $invoice = $this->bill(33.33, 3);
        $this->assertEquals(16.00, $invoice->tax);
        $this->assertEquals(115.99, $invoice->total_amount);

        foreach (['invoices.show', 'invoices.print'] as $page) {
            $this->get(route($page, $invoice->invoice_id))->assertInertia(fn (Assert $p) => $p
                ->where('invoice.balance_due', 115.99)
                ->where('invoice.tax_rate', fn ($rate) => (float) $rate === 16.0));
        }
        $this->get(route('invoices.pdf', $invoice->invoice_id))->assertOk();

        $this->pay($invoice, 99.99)->assertSessionHasNoErrors();
        $this->assertSame('partially_paid', $invoice->refresh()->status);
        $this->pay($invoice, 16)->assertSessionHasNoErrors();
        $this->assertSame('paid', $invoice->refresh()->status);
    }

    public function test_an_invoice_keeps_the_rate_it_was_made_at(): void
    {
        $rx = $this->prescribe('10 days');
        $this->assertEquals(116, $rx->invoice->total_amount);
        $this->rate('20');

        $item = $rx->items()->sole();
        PrescriptionService::update($rx, [
            'prescription_date' => today(),
            'items' => [['medication_id' => $item->medication_id, 'dosage' => '1', 'frequency' => 'once daily', 'duration' => '5 days']],
        ]);
        $this->assertEquals(58, $rx->invoice->refresh()->total_amount);
        $this->assertEquals(8, $rx->invoice->tax);

        $this->assertEquals(120, $this->bill(100)->total_amount);
    }

    public function test_only_the_marked_things_in_a_visit_are_taxed(): void
    {
        MedicalProcedure::factory()->create(['category' => 'consultation', 'standard_fee' => 500]);
        $lab = LabTestType::factory()->create(['price' => 300, 'taxable' => true]);
        $consultation = Consultation::factory()->create(['patient_id' => $this->patient]);
        $data = ['patient_id' => $this->patient];

        $invoice = ConsultationInvoiceService::createForConsultation($data, $consultation->consultation_id);
        $this->assertEquals(500, $invoice->total_amount);

        ConsultationInvoiceService::addNewItemsToExisting($invoice, [...$data, 'requested_labs' => [$lab->test_type_id]], $consultation->consultation_id);
        $this->assertEquals(848, $invoice->refresh()->total_amount);

        $rx = $this->prescribe('10 days', $invoice);
        $this->assertEquals(964, $invoice->refresh()->total_amount);
        PrescriptionService::void($rx, 'Mistake');
        $this->assertEquals(848, $invoice->refresh()->total_amount);
        $this->assertEquals(48, $invoice->tax);
    }

    public function test_older_invoices_keep_the_total_they_had(): void
    {
        $old = Invoice::factory()->create(['patient_id' => $this->patient, 'total_amount' => 100, 'tax' => 16, 'status' => 'pending']);

        $this->get(route('invoices.show', $old->invoice_id))->assertInertia(fn (Assert $p) => $p
            ->where('invoice.tax', fn ($tax) => (float) $tax === 0.0)
            ->where('invoice.balance_due', fn ($due) => (float) $due === 100.0));

        $this->prescribe('10 days', $old, taxable: false);
        $this->assertEquals(200, $old->refresh()->total_amount);
        $this->prescribe('10 days', $old);
        $this->assertEquals(316, $old->refresh()->total_amount);
    }

    public function test_nothing_is_taxed_unless_marked(): void
    {
        $this->assertEquals(100, $this->bill(100, taxable: false)->total_amount);
        $this->assertFalse(Medication::factory()->create()->refresh()->taxable);
        $this->assertFalse(LabTestType::factory()->create()->refresh()->taxable);
        $this->assertFalse(MedicalProcedure::factory()->create()->refresh()->taxable);
    }

    public function test_medicines_tests_and_procedures_can_be_marked(): void
    {
        $this->post(route('pharmacy.medicines.store'), ['medication_name' => 'Sun cream', 'medication_type' => 'Cream', 'strength' => 'SPF 50', 'unit' => 'tube', 'price_per_unit' => 900, 'taxable' => true])->assertSessionHasNoErrors();
        $medicine = Medication::where('medication_name', 'Sun cream')->sole();
        $this->assertTrue($medicine->taxable);
        $this->put(route('pharmacy.medicines.update', $medicine->medication_id), [...$medicine->only(['medication_name', 'medication_type', 'strength', 'unit', 'price_per_unit']), 'taxable' => false])->assertSessionHasNoErrors();
        $this->assertFalse($medicine->refresh()->taxable);

        $test = LabTestType::factory()->create();
        $this->put(route('lab-tests.update', $test->test_type_id), ['test_name' => 'Work medical', 'category' => 'Laboratory', 'price' => 10, 'is_active' => true, 'taxable' => true])->assertSessionHasNoErrors();
        $this->assertTrue($test->refresh()->taxable);

        $procedure = MedicalProcedure::factory()->create();
        $this->put(route('medical-procedures.update', $procedure->procedure_id), ['name' => 'Report', 'category' => 'other', 'standard_fee' => 10, 'taxable' => true])->assertSessionHasNoErrors();
        $this->assertTrue($procedure->refresh()->taxable);
    }

    public function test_no_tax_is_added_at_zero(): void
    {
        $this->rate('0');

        $this->assertEquals(100, $this->bill(100)->total_amount);
    }
}
