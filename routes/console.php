<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Send appointment reminders daily at 8:00 AM
// Clinical data lives in each facility's database, so run per facility.
Schedule::command('tenants:run app:send-appointment-reminders')->dailyAt('08:00');

// Clear out API tokens that have expired.
Schedule::command('tenants:run sanctum:prune-expired')->dailyAt('03:10')->timezone('Africa/Nairobi');

// Facility billing: issue invoices that have come due, then apply any
// auto-suspensions (central; see App\Billing\BillingService).
Schedule::command('tibu:billing-run')->dailyAt('06:30')->timezone('Africa/Nairobi');

// Onboarding v2 phase 7: remind verified facilities about expiring documents.
Schedule::command('tibu:document-expiry')->dailyAt('07:15')->timezone('Africa/Nairobi');

// Onboarding v2 phase 2: expire Get Started requests whose email was never confirmed.
Schedule::command('tibu:expire-requests')->hourly();
