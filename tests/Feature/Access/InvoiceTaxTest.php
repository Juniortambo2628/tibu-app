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

    private function bill(float $price, int $quantity = 1): Invoice
    {
        $this->post(route('invoices.store'), [
            'patient_id' => $this->patient,
            'invoice_date' => today()->toDateString(),
            'due_date' => today()->addWeek()->toDateString(),
            'items' => [['description' => 'Dressing', 'quantity' => $quantity, 'unit_price' => $price]],
        ])->assertSessionHasNoErrors();

        return Invoice::latest('invoice_id')->firstOrFail();
    }

    private function prescribe(string $duration, ?Invoice $invoice = null)
    {
        $medicine = Medication::factory()->create(['price_per_unit' => 10, 'stock_quantity' => 100]);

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

    public function test_a_visit_is_taxed_as_things_are_added_to_it(): void
    {
        MedicalProcedure::factory()->create(['category' => 'consultation', 'standard_fee' => 500]);
        $lab = LabTestType::factory()->create(['price' => 300]);
        $consultation = Consultation::factory()->create(['patient_id' => $this->patient]);
        $data = ['patient_id' => $this->patient];

        $invoice = ConsultationInvoiceService::createForConsultation($data, $consultation->consultation_id);
        $this->assertEquals(580, $invoice->total_amount);

        ConsultationInvoiceService::addNewItemsToExisting($invoice, [...$data, 'requested_labs' => [$lab->test_type_id]], $consultation->consultation_id);
        $this->assertEquals(928, $invoice->refresh()->total_amount);

        $rx = $this->prescribe('10 days', $invoice);
        $this->assertEquals(1044, $invoice->refresh()->total_amount);
        PrescriptionService::void($rx, 'Mistake');
        $this->assertEquals(928, $invoice->refresh()->total_amount);
        $this->assertEquals(128, $invoice->tax);
    }

    public function test_older_invoices_keep_the_total_they_had(): void
    {
        $old = Invoice::factory()->create(['patient_id' => $this->patient, 'total_amount' => 100, 'tax' => 16, 'status' => 'pending']);

        $this->get(route('invoices.show', $old->invoice_id))->assertInertia(fn (Assert $p) => $p
            ->where('invoice.tax', fn ($tax) => (float) $tax === 0.0)
            ->where('invoice.balance_due', fn ($due) => (float) $due === 100.0));

        $this->prescribe('10 days', $old);
        $this->assertEquals(200, $old->refresh()->total_amount);
    }

    public function test_no_tax_is_added_at_zero(): void
    {
        $this->rate('0');

        $this->assertEquals(100, $this->bill(100)->total_amount);
    }
}
