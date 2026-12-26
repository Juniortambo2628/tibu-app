<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Medicines leave the stock when they are dispensed, and a prescription's
 * lines on an invoice follow the prescription. For that, a prescription knows
 * its invoice and each item how many units have left the stock.
 *
 * Waiting prescriptions written before this took their stock when they were
 * written: their items are marked so, and dispensing them takes nothing more.
 * No stock level or amount changes here.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('prescriptions', 'invoice_id')) {
            Schema::table('prescriptions', function (Blueprint $table) {
                $table->unsignedBigInteger('invoice_id')->nullable()->index()->after('consultation_id');
            });
        }
        if (! Schema::hasColumn('prescription_items', 'stock_taken')) {
            Schema::table('prescription_items', function (Blueprint $table) {
                $table->integer('stock_taken')->default(0)->after('quantity');
            });
        }
        if (! Schema::hasColumn('invoice_items', 'prescription_id')) {
            Schema::table('invoice_items', function (Blueprint $table) {
                $table->unsignedBigInteger('prescription_id')->nullable()->index()->after('item_id_ref');
            });
        }

        DB::table('prescriptions')
            ->whereNotNull('prescription_number')
            ->whereNull('invoice_id')
            ->select(['prescription_id', 'prescription_number', 'status', 'is_voided'])
            ->chunkById(200, function ($prescriptions) {
                foreach ($prescriptions as $prescription) {
                    $this->link($prescription);
                }
            }, 'prescription_id');
    }

    private function link(object $prescription): void
    {
        $invoiceId = DB::table('invoices')
            ->where('notes', "Auto-generated from prescription {$prescription->prescription_number}")
            ->value('invoice_id');

        if (! $invoiceId) {
            return;
        }

        DB::table('prescriptions')->where('prescription_id', $prescription->prescription_id)->update(['invoice_id' => $invoiceId]);

        $lines = DB::table('invoice_items')->where('invoice_id', $invoiceId)->where('item_type', 'medication');
        (clone $lines)->update(['prescription_id' => $prescription->prescription_id]);

        if ($prescription->status !== 'pending' || $prescription->is_voided) {
            return;
        }

        $billed = $lines->orderBy('item_id')->get(['item_id_ref', 'quantity'])->groupBy('item_id_ref');
        $items = DB::table('prescription_items')
            ->where('prescription_id', $prescription->prescription_id)
            ->whereNotNull('medication_id')
            ->orderBy('item_id')
            ->get(['item_id', 'medication_id']);

        foreach ($items as $item) {
            if ($line = $billed->get($item->medication_id)?->shift()) {
                DB::table('prescription_items')->where('item_id', $item->item_id)
                    ->update(['quantity' => $line->quantity, 'stock_taken' => $line->quantity]);
            }
        }
    }

    public function down(): void
    {
        Schema::table('prescriptions', fn (Blueprint $table) => $table->dropColumn('invoice_id'));
        Schema::table('prescription_items', fn (Blueprint $table) => $table->dropColumn('stock_taken'));
        Schema::table('invoice_items', fn (Blueprint $table) => $table->dropColumn('prescription_id'));
    }
};
