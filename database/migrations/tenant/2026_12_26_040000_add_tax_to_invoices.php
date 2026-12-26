<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Tax is added only for what a facility marks as taxable, at the rate the
 * invoice was made at. Medical services and most medicines are VAT-exempt in
 * Kenya, so nothing starts out marked and no existing total changes.
 */
return new class extends Migration
{
    private const PRICED = ['medications', 'lab_test_types', 'medical_procedures', 'invoice_items'];

    public function up(): void
    {
        foreach (self::PRICED as $name) {
            if (! Schema::hasColumn($name, 'taxable')) {
                Schema::table($name, fn (Blueprint $table) => $table->boolean('taxable')->default(false));
            }
        }

        if (! Schema::hasColumn('invoices', 'tax_rate')) {
            Schema::table('invoices', function (Blueprint $table) {
                $table->decimal('tax_rate', 5, 2)->nullable()->after('tax');
            });
        }

        DB::table('settings')->where('key', 'tax_rate')->update(['label' => 'Tax Rate for Taxable Items (%)']);
    }

    public function down(): void
    {
        foreach (self::PRICED as $name) {
            Schema::table($name, fn (Blueprint $table) => $table->dropColumn('taxable'));
        }
        Schema::table('invoices', fn (Blueprint $table) => $table->dropColumn('tax_rate'));
    }
};
