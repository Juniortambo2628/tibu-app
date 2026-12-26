<?php

namespace Tests\Feature\Workflows;

use App\Mail\TelehealthPaymentNotification;
use App\Models\Appointment;
use App\Models\Consultation;
use App\Models\DoctorBlockOut;
use App\Models\Invoice;
use App\Models\LabTestRequest;
use App\Models\Medication;
use App\Models\Payment;
use App\Models\PharmacyPurchaseOrder;
use App\Models\Prescription;
use App\Models\RadiologyRequest;
use App\Models\Staff;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\InvalidStateException;
use Laravel\Socialite\Two\User as GoogleUser;
use Tests\Feature\Access\AccessTestCase;

/** Money, stock and medical records stay on record; bookings wait for staff. */
class RecordKeepingTest extends AccessTestCase
{
    private function hold(array $with = []): Appointment
    {
        return Appointment::factory()->create([
            'patient_id' => $this->patientId($this->patient()),
            'doctor_id' => Staff::factory()->create()->staff_id,
            'appointment_type' => 'telehealth',
            'status' => 'pending',
            'telehealth_payment_amount' => 4000,
            'telehealth_payment_token' => str()->random(64),
            'telehealth_payment_expires_at' => now()->addMinutes(15),
            ...$with,
        ]);
    }

    private function bulk(string $route, string $action, array $ids)
    {
        return $this->post(route($route), ['action' => $action, 'ids' => $ids]);
    }

    // Telehealth payments -----------------------------------------------------

    public function test_a_submitted_payment_keeps_the_booking_and_an_unpaid_one_expires(): void
    {
        $paid = $this->hold();
        $unpaid = $this->hold();
        $this->post(route('telehealth.payment.submit', $paid->telehealth_payment_token), ['transaction_reference' => 'QWE123'])
            ->assertSessionHasNoErrors();

        $this->travel(20)->minutes();

        // The late one is refused on the very request that finds it late.
        $this->post(route('telehealth.payment.submit', $unpaid->telehealth_payment_token), ['transaction_reference' => 'LATE99'])
            ->assertStatus(410);

        $this->assertSame('pending', $paid->refresh()->status);
        $this->assertSame('cancelled', $unpaid->refresh()->status);
        $this->assertNull($unpaid->telehealth_payment_reference);
    }

    public function test_staff_can_open_the_receipt_and_patients_cannot(): void
    {
        $hold = $this->hold();
        $this->post(route('telehealth.payment.submit', $hold->telehealth_payment_token), [
            'transaction_reference' => 'QWE123',
            'receipt' => UploadedFile::fake()->image('receipt.png'),
        ])->assertSessionHasNoErrors();
        $path = $hold->refresh()->telehealth_payment_receipt_path;

        // A corrected code keeps the picture.
        $this->post(route('telehealth.payment.submit', $hold->telehealth_payment_token), ['transaction_reference' => 'QWE124']);
        $this->assertSame($path, $hold->refresh()->telehealth_payment_receipt_path);

        $url = route('appointments.telehealth-receipt', $hold->appointment_id);
        $this->get($url)->assertRedirect();
        $this->actingAs($this->person('receptionist'))->get($url)->assertOk()->assertHeader('content-type', 'image/png');
        $this->actingAs($this->patient())->get($url)->assertForbidden();

        Storage::disk('private')->delete($path);
    }

    public function test_the_payment_email_links_to_where_the_code_goes(): void
    {
        $html = (new TelehealthPaymentNotification(['payment_url' => 'https://example.com/pay/abc']))->render();
        $this->assertStringContainsString('https://example.com/pay/abc', $html);

        $patient = $this->patient();
        $this->actingAs($this->person('receptionist'))->post(route('appointments.store'), [
            'patient_id' => $this->patientId($patient),
            'doctor_id' => Staff::factory()->create()->staff_id,
            'appointment_date' => now()->addDay()->format('Y-m-d'),
            'appointment_time' => '10:00',
            'appointment_type' => 'telehealth',
            'reason' => 'Online consultation',
        ])->assertSessionHasNoErrors();

        Mail::assertSent(TelehealthPaymentNotification::class, fn ($mail) => $mail->payment_url
            === route('telehealth.payment', Appointment::sole()->telehealth_payment_token));
    }

    public function test_the_payment_link_is_added_to_a_facilitys_own_wording(): void
    {
        $row = fn () => DB::table('mail_templates')->where('mailable', TelehealthPaymentNotification::class);
        $row()->update(['html_template' => '<p>Our own words.</p>', 'text_template' => null]);
        $migration = require database_path('migrations/tenant/2026_12_26_010000_add_payment_link_to_telehealth_email.php');

        $migration->up();
        $migration->up();

        $html = $row()->value('html_template');
        $this->assertStringStartsWith('<p>Our own words.</p>', $html);
        $this->assertSame(1, substr_count($html, 'payment_url'));
    }

    // Lab results -------------------------------------------------------------

    public function test_a_patient_can_download_their_own_result_only(): void
    {
        $owner = $this->patient();
        $result = LabTestRequest::factory()->verified()->create(['patient_id' => $this->patientId($owner)]);
        $pending = LabTestRequest::factory()->pending()->create(['patient_id' => $this->patientId($owner)]);

        $this->actingAs($owner)->get(route('lab.results.download', $result->request_id))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page->component('Lab/Print')->where('request.request_id', $result->request_id));
        $this->get(route('lab.results.download', $pending->request_id))->assertForbidden();

        $this->actingAs($this->patient())->get(route('lab.results.download', $result->request_id))->assertForbidden();
    }

    // Invoices ----------------------------------------------------------------

    public function test_an_invoice_with_payments_cannot_be_voided_deleted_or_restated(): void
    {
        $invoice = Invoice::factory()->create(['status' => 'partially_paid', 'total_amount' => 1000]);
        Payment::factory()->create(['invoice_id' => $invoice->invoice_id, 'amount' => 400, 'payment_status' => 'completed']);
        $this->actingAs($this->person('admin'));

        $this->bulk('invoices.bulk-action', 'delete', [$invoice->invoice_id])->assertSessionHasErrors('action');
        $this->bulk('invoices.bulk-action', 'void', [$invoice->invoice_id])->assertSessionHas('error');
        $this->delete(route('invoices.destroy', $invoice->invoice_id), ['void_reason' => 'Mistake'])->assertSessionHas('error');
        $this->put(route('invoices.update', $invoice->invoice_id), ['status' => 'pending'])->assertSessionHasErrors('status');

        $kept = Invoice::findOrFail($invoice->invoice_id);
        $this->assertSame('partially_paid', $kept->status);
        $this->assertFalse($kept->isVoided());
    }

    public function test_an_unpaid_invoice_can_still_be_voided_in_bulk(): void
    {
        $invoice = Invoice::factory()->create(['status' => 'pending', 'is_voided' => false]);

        $this->actingAs($this->person('admin'));
        $this->bulk('invoices.bulk-action', 'void', [$invoice->invoice_id])->assertSessionHas('success');

        $this->assertTrue(Invoice::withVoided()->findOrFail($invoice->invoice_id)->isVoided());
    }

    // Medical records ---------------------------------------------------------

    public function test_only_an_unfinished_consultation_with_nothing_attached_can_be_deleted(): void
    {
        $patient = $this->patientId($this->patient());
        [$empty, $used] = Consultation::factory()->inProgress()->count(2)->create(['patient_id' => $patient])->all();
        $finished = Consultation::factory()->completed()->create(['patient_id' => $patient]);
        // Voided still counts: the record points at the consultation.
        Prescription::factory()->create(['patient_id' => $patient, 'consultation_id' => $used->consultation_id, 'is_voided' => true]);
        $this->actingAs($this->person('nurse'));

        $this->bulk('consultations.bulk-action', 'delete', [$empty->consultation_id, $used->consultation_id, $finished->consultation_id])
            ->assertSessionHas('success');
        $this->delete(route('consultations.destroy', $finished->consultation_id))->assertSessionHas('error');

        $this->assertModelMissing($empty);
        $this->assertModelExists($used);
        $this->assertModelExists($finished);
        $this->assertDatabaseHas('activity_log', [
            'subject_type' => $empty->getMorphClass(), 'subject_id' => $empty->consultation_id, 'event' => 'deleted',
        ]);
    }

    public function test_consultations_can_be_marked_complete_in_bulk(): void
    {
        $draft = Consultation::factory()->inProgress()->create();

        // The page's own request: its button used to send a name the server refused.
        $page = file_get_contents(resource_path('js/Pages/Consultations/Index.jsx'));
        preg_match("/label: 'Mark complete'.*?handleBulkAction\('(\w+)'\)/", $page, $button);

        $this->actingAs($this->person('doctor'));
        $this->bulk('consultations.bulk-action', $button[1], [$draft->consultation_id])->assertSessionHasNoErrors();
        $this->assertSame('completed', $draft->refresh()->consultation_status);
    }

    public function test_an_appointment_with_a_visit_or_payment_cannot_be_deleted(): void
    {
        $plain = $this->strangersAppointment();
        $visited = $this->strangersAppointment();
        Consultation::factory()->create(['patient_id' => $visited->patient_id, 'appointment_id' => $visited->appointment_id]);
        $paid = $this->hold(['telehealth_payment_submitted_at' => now()]);
        $this->actingAs($this->person('receptionist'));

        $this->bulk('appointments.bulk-action', 'delete', [$plain->appointment_id, $visited->appointment_id, $paid->appointment_id])
            ->assertSessionHas('success');
        $this->delete(route('appointments.destroy', $paid->appointment_id))->assertSessionHas('error');

        $this->assertModelMissing($plain);
        $this->assertModelExists($visited);
        $this->assertModelExists($paid);
    }

    public function test_requests_with_results_and_prescriptions_survive_bulk_delete(): void
    {
        $lab = LabTestRequest::factory()->verified()->create();
        $scan = RadiologyRequest::factory()->create(['status' => 'verified']);
        $prescription = Prescription::factory()->create(['status' => 'pending', 'is_voided' => false]);
        $this->actingAs($this->person('admin'));

        $this->bulk('lab.bulk-action', 'delete', [$lab->request_id])->assertSessionHas('error');
        $this->bulk('radiology.bulk-action', 'delete', [$scan->request_id])->assertSessionHas('error');
        $this->bulk('prescriptions.bulk-action', 'delete', [$prescription->prescription_id])->assertSessionHasErrors('action');

        $this->assertModelExists($lab);
        $this->assertModelExists($scan);
        $this->assertModelExists($prescription);
    }

    public function test_doctor_block_outs_can_be_deleted_in_bulk(): void
    {
        $block = DoctorBlockOut::factory()->create();

        $this->actingAs($this->person('admin'))
            ->post(route('doctor-block-outs.bulk-delete'), ['ids' => [$block->id]])
            ->assertRedirect();

        $this->assertModelMissing($block);
    }

    // Stock -------------------------------------------------------------------

    public function test_receiving_an_order_twice_adds_the_stock_once(): void
    {
        $medicine = Medication::factory()->create(['stock_quantity' => 10]);
        $order = PharmacyPurchaseOrder::factory()->create([
            'medication_id' => $medicine->medication_id, 'quantity' => 50, 'status' => 'ordered',
        ]);
        $url = route('pharmacy.po.update-status', $order->id);
        $this->actingAs($this->person('pharmacist'));

        $this->put($url, ['status' => 'received'])->assertSessionHas('success');
        $this->put($url, ['status' => 'received'])->assertSessionHas('error');
        // Nor by reopening it first.
        $this->put($url, ['status' => 'pending'])->assertSessionHas('error');

        $this->assertSame(60, (int) $medicine->refresh()->stock_quantity);
        $this->assertSame('received', $order->refresh()->status);
    }

    // Google sign-in ----------------------------------------------------------

    public function test_google_sign_in_links_the_account_and_keeps_no_tokens(): void
    {
        $user = $this->patient(['email' => 'old@example.com']);
        $google = function (string $email): GoogleUser {
            $account = (new GoogleUser)->setRaw(['email_verified' => true])->map(['id' => 'g-1', 'email' => $email]);
            $account->token = 'secret-token';

            return $account;
        };
        Socialite::shouldReceive('driver->redirectUrl->user')->andReturn($google('old@example.com'), $google('new@example.com'));

        $this->get('/auth/google/callback');
        $this->assertAuthenticatedAs($user);
        $this->assertSame('g-1', $user->refresh()->google_id);
        $this->assertNull($user->google_token);
        $this->assertArrayNotHasKey('google_id', $user->toArray());

        // The same Google account still opens it after its address changes.
        $this->post('/logout');
        $this->get('/auth/google/callback');
        $this->assertAuthenticatedAs($user);
        $this->assertSame(1, User::where('google_id', 'g-1')->count());
    }

    public function test_a_google_reply_this_browser_did_not_ask_for_is_refused(): void
    {
        config(['services.google' => ['client_id' => 'id', 'client_secret' => 'secret', 'redirect' => 'http://localhost/callback']]);

        $target = $this->get('/auth/google')->assertRedirect()->headers->get('Location');
        parse_str(parse_url($target, PHP_URL_QUERY), $query);
        $this->assertNotEmpty($query['state'] ?? null);

        Log::spy();
        $this->get('/auth/google/callback?code=abc&state=forged')->assertRedirect(route('login.patient'));
        $this->assertGuest();
        // Refused for its state, before anything was asked of Google.
        Log::shouldHaveReceived('error')->withArgs(fn ($message, $context) => $context['exception'] instanceof InvalidStateException);
    }
}
