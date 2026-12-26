<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Facility billing (CENTRAL tables). Prices are set per facility — plans are
 * only templates. Money is stored in minor units (cents) to avoid rounding.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('billing_plans', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->text('description')->nullable();
            $table->unsignedBigInteger('amount_minor');
            $table->char('currency', 3)->default('KES');
            $table->string('interval', 16)->default('monthly'); // monthly | quarterly | annual
            $table->boolean('active')->default(true);
            $table->timestamps();
        });

        Schema::create('facility_subscriptions', function (Blueprint $table) {
            $table->id();
            $table->string('tenant_id')->unique();
            $table->foreignId('plan_id')->nullable()->constrained('billing_plans')->nullOnDelete();
            $table->unsignedBigInteger('amount_minor');
            $table->char('currency', 3)->default('KES');
            $table->string('interval', 16)->default('monthly');
            $table->decimal('discount_percent', 5, 2)->default(0);
            $table->string('billing_email')->nullable();
            $table->date('starts_on');
            $table->date('next_invoice_on');
            $table->string('status', 16)->default('active'); // active | paused | cancelled
            $table->unsignedSmallInteger('grace_days')->default(14);
            $table->boolean('auto_suspend')->default(false);
            $table->boolean('suspended_by_billing')->default(false);
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('facility_invoices', function (Blueprint $table) {
            $table->id();
            $table->string('number')->unique();
            $table->string('tenant_id')->index();
            $table->foreignId('subscription_id')->nullable()->constrained('facility_subscriptions')->nullOnDelete();
            $table->string('description');
            $table->date('period_start')->nullable();
            $table->date('period_end')->nullable();
            $table->unsignedBigInteger('amount_minor');
            $table->char('currency', 3);
            $table->date('issued_on');
            $table->date('due_on');
            $table->string('status', 16)->default('open'); // open | paid | void
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();

            $table->unique(['subscription_id', 'period_start']);
            $table->index(['status', 'due_on']);
        });

        Schema::create('facility_payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('invoice_id')->constrained('facility_invoices')->cascadeOnDelete();
            $table->unsignedBigInteger('amount_minor');
            $table->string('method', 16); // mpesa | bank | cash | card | other
            $table->string('reference')->nullable();
            $table->date('paid_on');
            $table->foreignId('recorded_by')->nullable()->constrained('central_users')->nullOnDelete();
            $table->text('notes')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('facility_payments');
        Schema::dropIfExists('facility_invoices');
        Schema::dropIfExists('facility_subscriptions');
        Schema::dropIfExists('billing_plans');
    }
};
