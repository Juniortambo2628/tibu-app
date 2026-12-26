<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Billing\BillingService;
use App\Billing\Money;
use App\Http\Controllers\Controller;
use App\Models\BillingPlan;
use App\Models\FacilityInvoice;
use App\Models\FacilityPayment;
use App\Models\FacilityRequest;
use App\Models\FacilitySubscription;
use App\Models\Tenant;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use InvalidArgumentException;

/**
 * Control-plane billing: plan templates, each facility's own price, its
 * invoices and recorded payments, and what is overdue across the network.
 */
class BillingController extends Controller
{
    public function __construct(private readonly BillingService $billing) {}

    public function index(): Response
    {
        $subscriptions = FacilitySubscription::query()->with('tenant')->where('status', 'active')->get();

        // Monthly recurring revenue per currency (annual/quarterly spread per month).
        $mrr = $subscriptions->groupBy('currency')
            ->map(fn ($subs) => (int) round($subs->sum(fn ($s) => $s->chargeMinor() / $s->cycleMonths())));

        $open = FacilityInvoice::query()->with(['tenant', 'payments'])->where('status', FacilityInvoice::OPEN)->orderBy('due_on')->get();
        $outstanding = $open->groupBy('currency')->map(fn ($invoices) => $invoices->sum(fn ($i) => $i->balanceMinor()));
        $overdue = $open->filter->isOverdue()->values();

        return Inertia::render('Control/Billing/Index', [
            'activeCount' => $subscriptions->count(),
            'mrr' => $mrr->map(fn ($minor, $currency) => Money::format($minor, $currency))->values(),
            'outstanding' => $outstanding->map(fn ($minor, $currency) => Money::format($minor, $currency))->values(),
            'overdue' => $overdue->map(fn (FacilityInvoice $i) => $this->invoiceRow($i))->values(),
            'unbilled' => Tenant::query()->whereNotIn('id', FacilitySubscription::query()->select('tenant_id'))
                ->orderBy('name')->get(['id', 'name']),
            'plans' => BillingPlan::query()->orderByDesc('active')->orderBy('name')->get()
                ->map(fn (BillingPlan $plan) => $this->planRow($plan)),
            'recent' => FacilityInvoice::query()->with(['tenant', 'payments'])->latest('id')->limit(15)->get()
                ->map(fn (FacilityInvoice $i) => $this->invoiceRow($i)),
            ...$this->options(),
        ]);
    }

    public function storePlan(Request $request): RedirectResponse
    {
        BillingPlan::create($this->planData($request));

        return back()->with('success', 'Plan saved.');
    }

    public function updatePlan(Request $request, BillingPlan $plan): RedirectResponse
    {
        $plan->update($this->planData($request) + ['active' => $request->boolean('active')]);

        return back()->with('success', "Plan '{$plan->name}' updated.");
    }

    public function facility(Tenant $tenant): Response
    {
        $subscription = FacilitySubscription::query()->where('tenant_id', $tenant->id)->first();
        $invoices = FacilityInvoice::query()->with('payments')->where('tenant_id', $tenant->id)->latest('id')->get();

        $s = $subscription;

        return Inertia::render('Control/Billing/Facility', [
            'tenant' => ['id' => $tenant->id, 'name' => $tenant->name],
            'subscription' => $s ? [
                'price' => $s->price(),
                'discounted' => (float) $s->discount_percent > 0,
                'next_invoice_on' => $s->next_invoice_on?->format('j M Y'),
                'status' => $s->status,
                'suspended_by_billing' => (bool) $s->suspended_by_billing,
            ] : null,
            // The price form, pre-filled from the subscription (or sensible defaults).
            'form' => [
                'plan_id' => $s?->plan_id,
                'amount' => $s ? Money::plain($s->amount_minor) : '',
                'currency' => $s?->currency ?? 'KES',
                'interval' => $s?->interval ?? 'monthly',
                'discount_percent' => $s ? rtrim(rtrim((string) $s->discount_percent, '0'), '.') : '0',
                'billing_email' => $s?->billing_email ?? FacilityRequest::query()->where('tenant_id', $tenant->id)->value('contact_email'),
                'starts_on' => ($s?->starts_on ?? today())->toDateString(),
                'status' => $s?->status ?? 'active',
                'grace_days' => $s?->grace_days ?? 14,
                'auto_suspend' => (bool) $s?->auto_suspend,
                'notes' => $s?->notes ?? '',
            ],
            'invoices' => $invoices->map(fn (FacilityInvoice $i) => $this->invoiceRow($i)),
            'plans' => BillingPlan::query()->where('active', true)->orderBy('name')->get()
                ->map(fn (BillingPlan $plan) => $this->planRow($plan)),
            'today' => today()->toDateString(),
            ...$this->options(),
        ]);
    }

    public function saveSubscription(Request $request, Tenant $tenant): RedirectResponse
    {
        $data = $request->validate([
            'plan_id' => ['nullable', 'integer', Rule::exists(BillingPlan::class, 'id')],
            'amount' => ['required', 'string', 'max:20'],
            'currency' => ['required', Rule::in(Money::CURRENCIES)],
            'interval' => ['required', Rule::in(array_keys(BillingPlan::INTERVALS))],
            'discount_percent' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'billing_email' => ['nullable', 'email', 'max:255'],
            'starts_on' => ['required', 'date'],
            'status' => ['required', Rule::in(array_keys(FacilitySubscription::STATUSES))],
            'grace_days' => ['required', 'integer', 'min:0', 'max:365'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        try {
            $amountMinor = Money::toMinor($data['amount']);
        } catch (InvalidArgumentException $e) {
            return back()->withInput()->withErrors(['amount' => $e->getMessage()]);
        }

        $subscription = FacilitySubscription::query()->firstOrNew(['tenant_id' => $tenant->id]);
        $startsOn = Carbon::parse($data['starts_on'])->startOfDay();

        $subscription->fill([
            'plan_id' => $data['plan_id'] ?? null,
            'amount_minor' => $amountMinor,
            'currency' => $data['currency'],
            'interval' => $data['interval'],
            'discount_percent' => $data['discount_percent'] ?? 0,
            'billing_email' => $data['billing_email'] ?? null,
            'starts_on' => $startsOn,
            'status' => $data['status'],
            'grace_days' => $data['grace_days'],
            'auto_suspend' => $request->boolean('auto_suspend'),
            'notes' => $data['notes'] ?? null,
        ]);

        // A new subscription (or a later start date) bills from its start date.
        if (! $subscription->exists || $subscription->next_invoice_on === null || $startsOn->gt($subscription->next_invoice_on)) {
            $subscription->next_invoice_on = $startsOn;
        }

        $subscription->save();
        $this->billing->reactivateIfSettled($subscription);

        return back()->with('success', "Billing for {$tenant->name} saved: ".$subscription->price().'.');
    }

    public function billNow(Tenant $tenant): RedirectResponse
    {
        $subscription = FacilitySubscription::query()->where('tenant_id', $tenant->id)->firstOrFail();

        if ($subscription->status !== 'active') {
            return back()->withErrors(['billing' => 'Only an active subscription can be billed.']);
        }

        $invoice = $this->billing->issueNextInvoice($subscription);

        return back()->with('success', $invoice ? "Invoice {$invoice->number} issued." : 'That period was already invoiced.');
    }

    public function recordPayment(Request $request, FacilityInvoice $invoice): RedirectResponse
    {
        $data = $request->validate([
            'amount' => ['required', 'string', 'max:20'],
            'method' => ['required', Rule::in(array_keys(FacilityPayment::METHODS))],
            'reference' => ['nullable', 'string', 'max:255'],
            'paid_on' => ['required', 'date', 'before_or_equal:today'],
        ]);

        try {
            $this->billing->recordPayment(
                $invoice,
                Money::toMinor($data['amount']),
                $data['method'],
                $data['reference'] ?? null,
                $data['paid_on'],
                $request->user('central'),
            );
        } catch (InvalidArgumentException $e) {
            return back()->withErrors(['payment_'.$invoice->id => $e->getMessage()]);
        }

        return back()->with('success', "Payment recorded against {$invoice->number}.");
    }

    public function void(FacilityInvoice $invoice): RedirectResponse
    {
        try {
            $this->billing->void($invoice);
        } catch (InvalidArgumentException $e) {
            return back()->withErrors(['billing' => $e->getMessage()]);
        }

        return back()->with('success', "Invoice {$invoice->number} voided.");
    }

    /** One invoice as the billing pages show it. */
    private function invoiceRow(FacilityInvoice $invoice): array
    {
        $overdue = $invoice->isOverdue();

        return [
            'id' => $invoice->id,
            'number' => $invoice->number,
            'tenant_id' => $invoice->tenant_id,
            'facility' => $invoice->tenant?->name ?? $invoice->tenant_id,
            'period' => $invoice->period_start?->format('j M').' – '.$invoice->period_end?->format('j M Y'),
            'issued_on' => $invoice->issued_on?->format('j M Y'),
            'due_on' => $invoice->due_on?->format('j M Y'),
            'due_in' => $invoice->due_on?->diffForHumans(),
            'total' => $invoice->total(),
            'balance' => Money::format($invoice->balanceMinor(), $invoice->currency),
            'balance_plain' => Money::plain($invoice->balanceMinor()),
            'status' => $overdue ? 'overdue' : $invoice->status,
            'open' => $invoice->status === FacilityInvoice::OPEN,
            'overdue' => $overdue,
            'payments' => $invoice->relationLoaded('payments') ? $invoice->payments->map(fn (FacilityPayment $p) => [
                'amount' => Money::format($p->amount_minor, $invoice->currency),
                'method' => FacilityPayment::METHODS[$p->method] ?? $p->method,
                'reference' => $p->reference,
                'paid_on' => $p->paid_on->format('j M Y'),
            ])->values() : [],
        ];
    }

    /** One plan template as the billing pages show it. */
    private function planRow(BillingPlan $plan): array
    {
        return [
            'id' => $plan->id,
            'name' => $plan->name,
            'description' => $plan->description,
            'price' => $plan->price(),
            'amount' => Money::plain($plan->amount_minor),
            'currency' => $plan->currency,
            'interval' => $plan->interval,
            'active' => (bool) $plan->active,
        ];
    }

    /** Choices for the billing forms, from the models that define them. */
    private function options(): array
    {
        return [
            'currencies' => Money::CURRENCIES,
            'intervals' => BillingPlan::INTERVALS,
            'statuses' => FacilitySubscription::STATUSES,
            'methods' => FacilityPayment::METHODS,
        ];
    }

    private function planData(Request $request): array
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:1000'],
            'amount' => ['required', 'string', 'max:20'],
            'currency' => ['required', Rule::in(Money::CURRENCIES)],
            'interval' => ['required', Rule::in(array_keys(BillingPlan::INTERVALS))],
        ]);

        try {
            $data['amount_minor'] = Money::toMinor($data['amount']);
        } catch (InvalidArgumentException $e) {
            abort(back()->withInput()->withErrors(['amount' => $e->getMessage()]));
        }

        unset($data['amount']);

        return $data;
    }
}
