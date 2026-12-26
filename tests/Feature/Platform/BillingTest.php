<?php

declare(strict_types=1);

namespace Tests\Feature\Platform;

use App\Billing\BillingService;
use App\Billing\Money;
use App\Mail\Billing\InvoiceIssued;
use App\Models\BillingPlan;
use App\Models\CentralUser;
use App\Models\FacilityInvoice;
use App\Models\FacilitySubscription;
use App\Models\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia as Assert;
use InvalidArgumentException;
use Tests\TestCase;

class BillingTest extends TestCase
{
    use RefreshDatabase;

    protected bool $tenancy = false;

    private CentralUser $admin;

    private Tenant $facility;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        $this->travelTo('2026-10-12 09:00:00');

        $this->admin = CentralUser::create(['name' => 'Ops', 'email' => 'ops@okjtech.example', 'password' => 'secret-password']);
        $this->facility = Tenant::withoutEvents(fn () => Tenant::create(['id' => 'lakeside', 'name' => 'Lakeside Clinic', 'status' => 'active']));
    }

    private function subscription(array $overrides = []): FacilitySubscription
    {
        return FacilitySubscription::create(array_merge([
            'tenant_id' => 'lakeside',
            'amount_minor' => 500000,
            'currency' => 'KES',
            'interval' => 'monthly',
            'discount_percent' => 0,
            'billing_email' => 'accounts@lakeside.example',
            'starts_on' => '2026-10-01',
            'next_invoice_on' => '2026-10-01',
            'status' => 'active',
            'grace_days' => 14,
            'auto_suspend' => false,
        ], $overrides));
    }

    public function test_money_is_parsed_and_shown_in_minor_units(): void
    {
        $this->assertSame(1250050, Money::toMinor('12,500.50'));
        $this->assertSame(500000, Money::toMinor('5000'));
        $this->assertSame(10, Money::toMinor('0.1'));
        $this->assertSame('KES 12,500.50', Money::format(1250050, 'KES'));

        $this->expectException(InvalidArgumentException::class);
        Money::toMinor('12.505');
    }

    public function test_each_facility_has_its_own_price_from_a_plan_template(): void
    {
        $plan = BillingPlan::create(['name' => 'Community clinic', 'amount_minor' => 500000, 'currency' => 'KES', 'interval' => 'monthly']);

        $this->actingAs($this->admin, 'central')
            ->put('/control/facilities/lakeside/billing', [
                'plan_id' => $plan->id,
                'amount' => '4,500',
                'currency' => 'KES',
                'interval' => 'quarterly',
                'discount_percent' => '10',
                'billing_email' => 'accounts@lakeside.example',
                'starts_on' => '2026-11-01',
                'status' => 'active',
                'grace_days' => 7,
                'auto_suspend' => '1',
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $s = FacilitySubscription::sole();
        $this->assertSame(450000, $s->amount_minor);
        $this->assertSame('quarterly', $s->interval);
        $this->assertSame(405000, $s->chargeMinor()); // 10% off
        $this->assertSame('2026-11-01', $s->next_invoice_on->toDateString());
        $this->assertTrue($s->auto_suspend);
        $this->assertSame('KES 4,050.00 / quarterly', $s->price());
    }

    public function test_invoices_are_issued_each_cycle_and_never_twice(): void
    {
        $this->subscription(['starts_on' => '2026-08-01', 'next_invoice_on' => '2026-08-01', 'discount_percent' => 20]);
        $billing = app(BillingService::class);

        $issued = $billing->issueDueInvoices();

        // Catches up August, September and October.
        $this->assertCount(3, $issued);
        $this->assertSame(['2026-08-01', '2026-09-01', '2026-10-01'], array_map(fn ($i) => $i->period_start->toDateString(), $issued));
        $this->assertSame('2026-10-31', $issued[2]->period_end->toDateString());
        $this->assertSame(400000, $issued[2]->amount_minor);
        $this->assertSame('2026-10-26', $issued[2]->due_on->toDateString());
        $this->assertMatchesRegularExpression('/^TIBU-2026-\d{5}$/', $issued[2]->number);
        $this->assertSame('2026-11-01', FacilitySubscription::sole()->next_invoice_on->toDateString());

        $this->assertSame([], $billing->issueDueInvoices());
        $this->assertSame(3, FacilityInvoice::count());
        Mail::assertSent(InvoiceIssued::class, 3);
    }

    public function test_annual_and_paused_subscriptions(): void
    {
        $annual = $this->subscription(['interval' => 'annual', 'next_invoice_on' => '2026-01-31', 'starts_on' => '2026-01-31']);
        app(BillingService::class)->issueDueInvoices();
        $this->assertSame('2027-01-30', FacilityInvoice::sole()->period_end->toDateString());

        $annual->update(['status' => 'paused', 'next_invoice_on' => '2026-10-01']);
        $this->assertSame([], app(BillingService::class)->issueDueInvoices());
    }

    public function test_payments_settle_invoices_partially_then_fully(): void
    {
        $this->subscription();
        $invoice = app(BillingService::class)->issueDueInvoices()[0];

        $this->actingAs($this->admin, 'central')
            ->post("/control/invoices/{$invoice->id}/payments", ['amount' => '2000', 'method' => 'mpesa', 'reference' => 'SKL3X9', 'paid_on' => '2026-10-12'])
            ->assertSessionHasNoErrors();
        $this->assertSame(FacilityInvoice::OPEN, $invoice->fresh()->status);
        $this->assertSame(300000, $invoice->fresh()->balanceMinor());

        $this->actingAs($this->admin, 'central')
            ->post("/control/invoices/{$invoice->id}/payments", ['amount' => '3000', 'method' => 'bank', 'paid_on' => '2026-10-12']);
        $this->assertSame(FacilityInvoice::PAID, $invoice->fresh()->status);
        $this->assertSame($this->admin->id, $invoice->payments()->first()->recorded_by);
    }

    public function test_auto_suspend_after_grace_and_reactivation_once_paid(): void
    {
        $this->subscription(['auto_suspend' => true, 'grace_days' => 7]);
        $billing = app(BillingService::class);
        $invoice = $billing->issueDueInvoices()[0]; // due 26 Oct

        $this->travelTo('2026-11-01');
        $this->assertSame([], $billing->enforce()); // overdue, but within grace
        $this->assertSame('active', $this->facility->fresh()->status);

        $this->travelTo('2026-11-03');
        $this->assertSame(['lakeside'], $billing->enforce());
        $this->assertSame('suspended', $this->facility->fresh()->status);

        $billing->recordPayment($invoice->fresh(), 500000, 'mpesa', 'QWE123', '2026-11-03', $this->admin);
        $this->assertSame('active', $this->facility->fresh()->status);
        $this->assertFalse(FacilitySubscription::sole()->suspended_by_billing);
    }

    public function test_without_auto_suspend_an_overdue_facility_stays_open(): void
    {
        $this->subscription(['auto_suspend' => false]);
        app(BillingService::class)->issueDueInvoices();

        $this->travelTo('2027-01-01');
        $this->assertSame([], app(BillingService::class)->enforce());
        $this->assertSame('active', $this->facility->fresh()->status);
    }

    public function test_billing_pages_are_for_superadmins_and_show_overdue_invoices(): void
    {
        $this->get('/control/billing')->assertRedirect('/control/login');

        $this->subscription();
        $invoice = app(BillingService::class)->issueDueInvoices()[0];
        $this->travelTo('2026-11-15');

        $this->actingAs($this->admin, 'central')->get('/control/billing')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Control/Billing/Index')
                ->has('overdue', 1)
                ->where('overdue.0.number', $invoice->number)
                ->where('overdue.0.balance', 'KES 5,000.00')
                ->where('outstanding', ['KES 5,000.00']));

        $this->actingAs($this->admin, 'central')->get('/control/facilities/lakeside/billing')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Control/Billing/Facility')
                ->where('subscription.price', 'KES 5,000.00 / monthly')
                ->where('invoices.0.status', 'overdue')
                ->where('form.amount', '5,000.00'));
    }

    public function test_bill_now_and_void(): void
    {
        $this->subscription(['next_invoice_on' => '2026-12-01']);

        $this->actingAs($this->admin, 'central')->post('/control/facilities/lakeside/billing/bill-now')->assertSessionHasNoErrors();
        $invoice = FacilityInvoice::sole();
        $this->assertSame('2026-12-01', $invoice->period_start->toDateString());

        $this->actingAs($this->admin, 'central')->post("/control/invoices/{$invoice->id}/void");
        $this->assertSame(FacilityInvoice::VOID, $invoice->fresh()->status);

        $this->actingAs($this->admin, 'central')
            ->post("/control/invoices/{$invoice->id}/payments", ['amount' => '10', 'method' => 'cash', 'paid_on' => '2026-10-12'])
            ->assertSessionHasErrors();
    }

    public function test_the_daily_command_issues_and_enforces(): void
    {
        $this->subscription();

        $this->artisan('tibu:billing-run')->expectsOutputToContain('1 invoice(s) issued.')->assertSuccessful();
        $this->assertSame(1, FacilityInvoice::count());
    }
}
