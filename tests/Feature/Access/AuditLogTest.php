<?php

declare(strict_types=1);

namespace Tests\Feature\Access;

use App\Http\Middleware\RecordAccess;
use App\Models\Activity;
use App\Models\Appointment;
use App\Models\Consultation;
use App\Models\Invoice;
use App\Models\Medication;
use App\Models\Patient;
use App\Models\Payment;
use App\Models\PharmacyPurchaseOrder;
use App\Models\Setting;
use App\Models\Staff;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Route;
use Inertia\Testing\AssertableInertia as Assert;

/** Who opened, changed or exported what is on record. */
class AuditLogTest extends AccessTestCase
{
    /** Pages about one thing that is not a patient's record. */
    private const NOT_RECORDS = [
        'dashboard.role', 'blogs.public.show', 'telehealth.payment', 'telehealth.meeting', 'calendar.feed', 'tenant.files',
        'departments.show', 'departments.edit', 'lab-tests.show', 'lab-tests.edit', 'insurances.edit', 'blog.edit',
        'mail-templates.edit', 'admin.messages.show', 'setup.documents.show', 'api.departments.show',
        'password.reset', 'verification.verify', 'invitation.show', 'notifications.open',
    ];

    private User $admin;

    private User $patient;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = $this->person('admin', ['first_name' => 'Asha', 'last_name' => 'Mwangi']);
        $this->patient = $this->patient(['first_name' => 'Jane', 'last_name' => 'Wanjiru']);
    }

    /** @return list<string> */
    private function log(string $event): array
    {
        return Activity::where('event', $event)->orderBy('id')->pluck('description')->all();
    }

    public function test_opening_a_record_notes_who_whose_and_from_where(): void
    {
        $nurse = $this->person('nurse', ['first_name' => 'Ann', 'last_name' => 'Otieno']);
        $id = $this->patientId($this->patient);

        $this->actingAs($nurse)->get(route('patients.show', $id))->assertOk();

        $entry = Activity::where('event', Activity::VIEWED)->sole();
        $this->assertSame("Patient record #{$id} opened", $entry->description);
        $this->assertSame([$id, 'Ann Otieno', '127.0.0.1'], [$entry->patient_id, $entry->causer_name, $entry->ip_address]);

        $nurse->delete();
        $this->assertSame('Ann Otieno', $entry->fresh()->causer_name);
    }

    public function test_visits_money_and_new_consultations_count_as_the_patients_record(): void
    {
        $id = $this->patientId($this->patient);
        $doctor = Staff::factory()->create(['user_id' => $this->person('doctor')->user_id]);
        $visit = Consultation::factory()->create(['patient_id' => $id, 'doctor_id' => $doctor->staff_id]);
        $invoice = Invoice::factory()->create(['patient_id' => $id]);
        $payment = Payment::factory()->create(['invoice_id' => $invoice->invoice_id]);

        $this->actingAs($this->admin);
        $this->get(route('consultations.show', $visit))->assertOk();
        $this->get(route('invoices.pdf', $invoice->invoice_id))->assertOk();
        $this->get(route('payments.show', $payment->payment_id))->assertOk();
        $visit->update(['consultation_status' => 'completed']);
        $this->get(route('consultations.create', ['patient_id' => $id]))->assertOk();

        $entries = Activity::where('event', Activity::VIEWED)->get();
        $this->assertCount(4, $entries);
        $this->assertSame([$id], $entries->pluck('patient_id')->unique()->values()->all());
    }

    public function test_own_records_refusals_and_missing_records_are_not_noted(): void
    {
        $stranger = $this->patient();
        $invoice = Invoice::factory()->create(['patient_id' => $this->patientId($this->patient)]);

        $this->actingAs($this->patient)->get(route('invoices.show', $invoice->invoice_id))->assertOk();
        $this->actingAs($stranger)->get(route('invoices.show', $invoice->invoice_id))->assertForbidden();
        $this->actingAs($this->admin)->get(route('patients.show', 999999))->assertNotFound();

        $this->assertSame([], $this->log(Activity::VIEWED));
    }

    public function test_exports_and_sign_ins_are_noted(): void
    {
        $this->patient->update(['password' => Hash::make('Str0ng!Pass')]);
        $this->post(route('login'), ['email' => $this->patient->email, 'password' => 'Str0ng!Pass']);
        $this->assertAuthenticated();
        $this->assertSame(['Signed in'], $this->log(Activity::SIGNED_IN));

        $this->actingAs($this->admin)->get(route('patients.export'))->assertOk();
        $this->assertSame(['Patient list exported'], $this->log(Activity::EXPORTED));
    }

    public function test_changes_to_money_stock_staff_and_settings_keep_the_old_and_new_values(): void
    {
        $this->actingAs($this->admin);
        $medicine = Medication::factory()->create(['stock_quantity' => 10, 'price_per_unit' => 50]);
        $order = PharmacyPurchaseOrder::create(['order_number' => 'PO-1', 'medication_id' => $medicine->medication_id, 'medication_name' => 'X', 'quantity' => 5, 'status' => 'pending']);
        $payment = Payment::factory()->create(['invoice_id' => Invoice::factory()->create(['patient_id' => $this->patientId($this->patient)])->invoice_id, 'amount' => 100]);
        $setting = Setting::updateOrCreate(['key' => 'tax_rate'], ['value' => '16', 'label' => 'Tax']);
        $staff = Staff::factory()->create(['user_id' => $this->person('doctor')->user_id, 'specialization' => 'Dental']);

        $this->put(route('pharmacy.po.update-status', $order->id), ['status' => 'received'])->assertSessionHasNoErrors();
        $payment->update(['amount' => 200]);
        $setting->update(['value' => '8']);
        $staff->update(['specialization' => 'Cardiology']);

        $changed = fn ($model, string $field) => Activity::forSubject($model)->where('event', 'updated')->get()
            ->map(fn (Activity $a) => [(string) $a->properties['old'][$field], (string) $a->properties['attributes'][$field]])->last();
        $this->assertEquals(['10', '15'], $changed($medicine, 'stock_quantity'));
        $this->assertEquals(['100.00', '200.00'], $changed($payment, 'amount'));
        $this->assertSame(['16', '8'], $changed($setting, 'value'));
        $this->assertSame(['Dental', 'Cardiology'], $changed($staff, 'specialization'));
        $this->assertSame($this->patientId($this->patient), Activity::forSubject($payment)->first()->patient_id);
        $this->assertSame('Asha Mwangi', Activity::forSubject($setting)->latest('id')->first()->causer_name);
    }

    public function test_bulk_actions_are_noted_one_by_one(): void
    {
        $this->actingAs($this->admin);
        $doctor = Staff::factory()->create(['user_id' => $this->person('doctor')->user_id]);
        $visits = Appointment::factory()->count(2)->create(['patient_id' => $this->patientId($this->patient), 'doctor_id' => $doctor->staff_id, 'status' => 'pending']);
        $people = [$this->person('nurse'), $this->person('nurse')];
        $ids = array_map(fn (User $u) => $u->user_id, $people);

        foreach (['confirm' => 'confirmed', 'cancel' => 'cancelled'] as $action => $status) {
            $this->post(route('appointments.bulk-action'), ['action' => $action, 'ids' => $visits->modelKeys()]);
            $this->assertSame([$status], Appointment::whereKey($visits->modelKeys())->pluck('status')->unique()->all());
        }
        $this->post(route('users.bulk-action'), ['action' => 'deactivate', 'ids' => $ids]);
        $this->post(route('users.bulk-action'), ['action' => 'delete', 'ids' => $ids]);

        $this->assertSame(2, Activity::forSubject($visits[0])->where('event', 'updated')->count());
        $this->assertSame(1, Activity::forSubject($people[1])->where('event', 'updated')->count());
        $this->assertSame(1, Activity::forSubject($people[1])->where('event', 'deleted')->count());
        $this->assertSame(0, User::whereKey($ids)->count());
    }

    public function test_a_password_change_is_noted_without_the_password(): void
    {
        $this->actingAs($this->admin);
        $person = $this->person('nurse');
        $person->update(['password' => Hash::make('An0ther!Pass')]);

        $this->assertSame(["Password of user #{$person->user_id} changed"], $this->log(Activity::PASSWORD_CHANGED));
        $this->assertSame(0, DB::table('activity_log')->where('properties', 'like', '%password%')->count());
    }

    public function test_earlier_entries_are_filled_in_and_cleaned(): void
    {
        DB::table('activity_log')->delete();
        DB::table('activity_log')->insert([
            'log_name' => 'default', 'description' => 'User updated', 'event' => 'updated',
            'subject_type' => User::class, 'subject_id' => $this->patient->user_id,
            'causer_type' => User::class, 'causer_id' => $this->admin->user_id,
            'properties' => json_encode(['attributes' => ['phone' => '1', 'password' => 'x'], 'old' => ['phone' => '2', 'password' => 'y']]),
        ]);

        (require database_path('migrations/tenant/2026_12_28_020000_fill_in_earlier_activity_log_entries.php'))->up();

        $entry = Activity::sole();
        $this->assertSame([$this->patientId($this->patient), 'Asha Mwangi'], [$entry->patient_id, $entry->causer_name]);
        $this->assertSame(['attributes' => ['phone' => '1'], 'old' => ['phone' => '2']], $entry->properties->toArray());
    }

    public function test_a_failing_log_does_not_stop_care(): void
    {
        Activity::creating(fn () => throw new \RuntimeException('log is down'));

        $this->actingAs($this->admin)->get(route('patients.show', $this->patientId($this->patient)))->assertOk();
    }

    public function test_only_administrators_see_the_log(): void
    {
        foreach (['doctor', 'nurse', 'receptionist', 'patient'] as $role) {
            $this->actingAs($this->person($role))->get(route('admin.audit-log.index'))->assertForbidden();
        }
    }

    public function test_the_log_can_be_narrowed_down(): void
    {
        $id = $this->patientId($this->patient);
        $nurse = $this->person('nurse', ['first_name' => 'Ann', 'last_name' => 'Otieno']);
        $this->actingAs($nurse)->get(route('patients.show', $id))->assertOk();
        $this->actingAs($this->admin)->get(route('patients.edit', $id))->assertOk();
        Patient::findOrFail($id)->update(['allergies' => 'Penicillin']);

        $see = fn (array $query) => $this->get(route('admin.audit-log.index', $query))->assertOk();
        $see(['kind' => 'viewed', 'patient_id' => $id])->assertInertia(fn (Assert $page) => $page
            ->component('Admin/AuditLog/Index')->has('entries.data', 2)
            ->where('patient', 'Jane Wanjiru')->where('entries.data.0.who', 'Asha Mwangi'));
        $see(['kind' => 'viewed', 'person' => 'otieno'])->assertInertia(fn (Assert $page) => $page
            ->has('entries.data', 1)->where('entries.data.0.role', 'nurse')->where('entries.data.0.patient', 'Jane Wanjiru'));
        $see(['kind' => 'changed', 'patient_id' => $id, 'person' => 'Asha'])->assertInertia(fn (Assert $page) => $page
            ->has('entries.data', 1)->where('entries.data.0.changes.0.field', 'Allergies')
            ->where('entries.data.0.changes.0.new', 'Penicillin'));
        $see(['to' => now('Africa/Nairobi')->subDay()->toDateString()])->assertInertia(fn (Assert $page) => $page->has('entries.data', 0));
        $see(['from' => now('Africa/Nairobi')->toDateString(), 'kind' => 'viewed'])->assertInertia(fn (Assert $page) => $page->has('entries.data', 2));

        $this->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
            ->where('recentActivity', fn ($feed) => collect($feed)->doesntContain(fn ($item) => str_contains($item['title'], 'opened'))));
    }

    public function test_every_page_about_one_record_is_logged_or_listed_as_not_a_record(): void
    {
        $undecided = collect(Route::getRoutes()->getRoutes())
            ->filter(fn ($route) => in_array('GET', $route->methods(), true) && str_starts_with($route->uri(), 'f/{tenant}/'))
            ->filter(fn ($route) => array_diff($route->parameterNames(), ['tenant']) !== [])
            ->map(fn ($route) => $route->getName())
            ->reject(fn ($name) => isset(RecordAccess::RECORDS[$name]) || in_array($name, self::NOT_RECORDS, true))
            ->values()->all();

        $this->assertSame([], $undecided, 'Add these to RecordAccess::RECORDS, or to NOT_RECORDS here.');
        foreach ([...array_keys(RecordAccess::RECORDS), ...array_keys(RecordAccess::PREFILLED), ...array_keys(RecordAccess::EXPORTS)] as $name) {
            $this->assertTrue(Route::has($name), $name);
        }
    }
}
