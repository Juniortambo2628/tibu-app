<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The tax rate an invoice was made at. Invoices from before this have none:
 * no tax was added to what they ask for, and that stays so.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('invoices', 'tax_rate')) {
            Schema::table('invoices', function (Blueprint $table) {
                $table->decimal('tax_rate', 5, 2)->nullable()->after('tax');
            });
        }
    }

    public function down(): void
    {
        Schema::table('invoices', fn (Blueprint $table) => $table->dropColumn('tax_rate'));
    }
};
