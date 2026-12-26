<?php

declare(strict_types=1);

namespace App\Mail\Billing;

use App\Billing\Money;
use App\Models\FacilityInvoice;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** A new Tibu subscription invoice, sent to the facility's billing contact. */
class InvoiceIssued extends Mailable
{
    public function __construct(public FacilityInvoice $invoice) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: "Tibu invoice {$this->invoice->number}");
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.billing.invoice-issued', with: [
            'facility' => $this->invoice->tenant?->name ?? $this->invoice->tenant_id,
            'amount' => Money::format($this->invoice->amount_minor, $this->invoice->currency),
            'instructions' => config('tibu.billing.payment_instructions'),
        ]);
    }
}
