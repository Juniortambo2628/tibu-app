<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Billing\BillingService;
use Illuminate\Console\Command;

/** Daily: issue invoices that have come due, then apply auto-suspension. */
class BillingRun extends Command
{
    protected $signature = 'tibu:billing-run';

    protected $description = 'Issue due facility invoices and suspend facilities (with auto-suspend on) that are past their grace period.';

    public function handle(BillingService $billing): int
    {
        $invoices = $billing->issueDueInvoices();
        $suspended = $billing->enforce();

        $this->info(count($invoices).' invoice(s) issued.');
        if ($suspended) {
            $this->warn('Suspended for non-payment: '.implode(', ', $suspended));
        }

        return self::SUCCESS;
    }
}
