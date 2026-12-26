<?php

namespace App\Services;

use App\Models\Invoice;
use App\Models\Payment;
use Illuminate\Validation\ValidationException;

class PaymentService
{
    public static function completedTotalForInvoice(int $invoiceId): float
    {
        return (float) Payment::query()
            ->where('invoice_id', $invoiceId)
            ->completed()
            ->sum('amount');
    }

    /** Received, or recorded and waiting to be confirmed. */
    public static function committedTotalForInvoice(int $invoiceId): float
    {
        return (float) Payment::query()
            ->where('invoice_id', $invoiceId)
            ->whereIn('payment_status', ['pending', 'completed'])
            ->lockForUpdate()
            ->sum('amount');
    }

    /** After an invoice's lines change: a paid one with more on it is partly paid again. */
    public static function syncAfterChange(Invoice $invoice): void
    {
        if (self::completedTotalForInvoice($invoice->invoice_id) > 0) {
            self::syncInvoiceStatus($invoice);
        }
    }

    /**
     * Hold the invoice until the payment is saved, so that two payments at
     * once can't add up to more than is owed. Call inside a transaction.
     *
     * @throws ValidationException
     */
    public static function lockForPayment(int $invoiceId, float $amount): Invoice
    {
        $invoice = Invoice::lockForUpdate()->find($invoiceId);

        if (! $invoice || $invoice->status === 'cancelled') {
            throw ValidationException::withMessages(['invoice_id' => 'This invoice was voided or cancelled, so it can\'t be paid.']);
        }

        $remaining = self::remainingBalance($invoice);
        if (round($amount, 2) > $remaining) {
            throw ValidationException::withMessages([
                'amount' => 'Payment amount exceeds remaining balance (Ksh '.number_format($remaining, 2).').',
            ]);
        }

        return $invoice;
    }

    public static function remainingBalance(Invoice $invoice): float
    {
        $paid = self::completedTotalForInvoice($invoice->invoice_id);

        return max(0, round((float) $invoice->total_amount - $paid, 2));
    }

    public static function syncInvoiceStatus(Invoice $invoice): void
    {
        $paid = self::completedTotalForInvoice($invoice->invoice_id);
        $total = (float) $invoice->total_amount;

        if ($paid >= $total && $total > 0) {
            $status = 'paid';
        } elseif ($paid > 0) {
            $status = 'partially_paid';
        } else {
            $status = 'pending';
        }

        $lastPayment = Payment::query()
            ->where('invoice_id', $invoice->invoice_id)
            ->completed()
            ->latest('payment_date')
            ->first();

        $invoice->update([
            'status' => $status,
            'payment_method' => $lastPayment?->payment_method ?? $invoice->payment_method,
        ]);
    }
}
