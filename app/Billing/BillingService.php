<?php

declare(strict_types=1);

namespace App\Billing;

use App\Mail\Billing\InvoiceIssued;
use App\Models\CentralUser;
use App\Models\FacilityInvoice;
use App\Models\FacilityPayment;
use App\Models\FacilitySubscription;
use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use InvalidArgumentException;
use Throwable;

/**
 * Facility billing: issue each subscription's invoices as cycles come due,
 * record payments, and (only where a facility has auto-suspend switched on)
 * suspend after the grace period and reactivate once paid.
 */
class BillingService
{
    /**
     * Issue every invoice that has come due up to $today (catching up missed
     * cycles). Safe to run repeatedly: a cycle is never invoiced twice.
     *
     * @return list<FacilityInvoice>
     */
    public function issueDueInvoices(?CarbonInterface $today = null): array
    {
        $today = Carbon::parse($today ?? today())->startOfDay();
        $issued = [];

        $subscriptions = FacilitySubscription::query()
            ->where('status', 'active')
            ->whereDate('next_invoice_on', '<=', $today->toDateString())
            ->get();

        foreach ($subscriptions as $subscription) {
            while ($subscription->next_invoice_on->lte($today)) {
                $issued[] = $this->issueNextInvoice($subscription);
            }
        }

        return array_values(array_filter($issued));
    }

    /** Invoice the subscription's next cycle now, and advance it. */
    public function issueNextInvoice(FacilitySubscription $subscription): ?FacilityInvoice
    {
        $invoice = DB::connection($subscription->getConnectionName())->transaction(function () use ($subscription) {
            $start = $subscription->next_invoice_on->copy();
            $end = $start->copy()->addMonthsNoOverflow($subscription->cycleMonths())->subDay();

            $subscription->forceFill(['next_invoice_on' => $end->copy()->addDay()])->save();

            if (FacilityInvoice::query()->where('subscription_id', $subscription->id)->whereDate('period_start', $start)->exists()) {
                return null; // already invoiced (e.g. issued by hand)
            }

            $invoice = FacilityInvoice::create([
                'number' => 'pending-'.Str::uuid(),
                'tenant_id' => $subscription->tenant_id,
                'subscription_id' => $subscription->id,
                'description' => 'Tibu subscription, '.$start->format('j M Y').' – '.$end->format('j M Y'),
                'period_start' => $start,
                'period_end' => $end,
                'amount_minor' => $subscription->chargeMinor(),
                'currency' => $subscription->currency,
                'issued_on' => today(),
                'due_on' => today()->addDays((int) config('tibu.billing.payment_terms_days', 14)),
                'status' => FacilityInvoice::OPEN,
            ]);
            $invoice->forceFill(['number' => sprintf('TIBU-%s-%05d', $invoice->issued_on->format('Y'), $invoice->id)])->save();

            return $invoice;
        });

        if ($invoice && $subscription->billing_email) {
            try {
                Mail::to($subscription->billing_email)->send(new InvoiceIssued($invoice));
            } catch (Throwable $e) {
                Log::warning("Invoice email failed for {$invoice->number}: ".$e->getMessage());
            }
        }

        return $invoice;
    }

    public function recordPayment(
        FacilityInvoice $invoice,
        int $amountMinor,
        string $method,
        ?string $reference,
        CarbonInterface|string $paidOn,
        ?CentralUser $recordedBy = null,
        ?string $notes = null,
    ): FacilityPayment {
        if ($invoice->status === FacilityInvoice::VOID) {
            throw new InvalidArgumentException('This invoice is void.');
        }
        if ($amountMinor <= 0) {
            throw new InvalidArgumentException('Enter an amount above zero.');
        }
        if (! array_key_exists($method, FacilityPayment::METHODS)) {
            throw new InvalidArgumentException('Unknown payment method.');
        }

        $payment = $invoice->payments()->create([
            'amount_minor' => $amountMinor,
            'method' => $method,
            'reference' => $reference,
            'paid_on' => Carbon::parse($paidOn),
            'recorded_by' => $recordedBy?->getKey(),
            'notes' => $notes,
        ]);

        if ($invoice->status === FacilityInvoice::OPEN && $invoice->balanceMinor() === 0) {
            $invoice->forceFill(['status' => FacilityInvoice::PAID, 'paid_at' => now()])->save();
        }

        if ($invoice->subscription) {
            $this->reactivateIfSettled($invoice->subscription);
        }

        return $payment;
    }

    public function void(FacilityInvoice $invoice): void
    {
        if ($invoice->status === FacilityInvoice::PAID) {
            throw new InvalidArgumentException('A paid invoice cannot be voided.');
        }
        $invoice->forceFill(['status' => FacilityInvoice::VOID])->save();

        if ($invoice->subscription) {
            $this->reactivateIfSettled($invoice->subscription);
        }
    }

    /**
     * Suspend facilities (with auto-suspend on) whose oldest unpaid invoice is
     * past its due date plus the grace period. Returns the facility ids.
     *
     * @return list<string>
     */
    public function enforce(?CarbonInterface $today = null): array
    {
        $today = Carbon::parse($today ?? today())->startOfDay();
        $suspended = [];

        $subscriptions = FacilitySubscription::query()->with('tenant')->where('auto_suspend', true)->get();

        foreach ($subscriptions as $subscription) {
            $tenant = $subscription->tenant;
            if (! $tenant || $tenant->status !== 'active') {
                continue;
            }

            $cutoff = $today->copy()->subDays($subscription->grace_days)->toDateString();
            $longOverdue = FacilityInvoice::query()
                ->where('subscription_id', $subscription->id)
                ->overdue($cutoff)
                ->exists();

            if ($longOverdue) {
                $tenant->update(['status' => 'suspended']);
                $subscription->forceFill(['suspended_by_billing' => true])->save();
                $suspended[] = (string) $tenant->getTenantKey();
            }
        }

        return $suspended;
    }

    /** Lift a billing suspension once nothing is past due any more. */
    public function reactivateIfSettled(FacilitySubscription $subscription): void
    {
        if (! $subscription->suspended_by_billing) {
            return;
        }

        $stillOverdue = FacilityInvoice::query()->where('subscription_id', $subscription->id)->overdue()->exists();
        if ($stillOverdue) {
            return;
        }

        $subscription->tenant?->update(['status' => 'active']);
        $subscription->forceFill(['suspended_by_billing' => false])->save();
    }
}
