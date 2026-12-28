<?php

namespace App\Services;

use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\Medication;
use App\Models\Prescription;
use App\Models\PrescriptionItem;
use DomainException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

/**
 * A prescription is billed when it is written and leaves the stock when it is
 * dispensed. Its lines on the invoice follow every later change to it.
 *
 * A change that can't be made throws a DomainException worded for the person
 * at the screen, and nothing is saved.
 */
class PrescriptionService
{
    /** How the notes of an invoice made for one prescription start; its number follows. */
    public const INVOICE_NOTE = 'Auto-generated from prescription ';

    /** @param  Invoice|null  $invoice  The visit's invoice; without one the prescription gets its own. */
    public static function create(array $data, ?Invoice $invoice = null): Prescription
    {
        return DB::transaction(function () use ($data, $invoice) {
            $prescription = Prescription::create([
                'patient_id' => $data['patient_id'],
                'consultation_id' => $data['consultation_id'] ?? null,
                'prescribed_by' => Auth::id(),
                'prescription_date' => $data['prescription_date'],
                'status' => 'pending',
                'notes' => $data['notes'] ?? null,
                'prescription_number' => 'RX-'.strtoupper(uniqid()),
                'invoice_id' => $invoice?->invoice_id,
            ]);

            self::addItems($prescription, $data['items']);
            self::syncInvoice($prescription);
            self::log($prescription, 'New prescription created for '.($prescription->patient->user->full_name ?? 'Patient'));

            return $prescription;
        });
    }

    public static function update(Prescription $prescription, array $data): Prescription
    {
        return DB::transaction(function () use ($prescription, $data) {
            $prescription = self::lockPending($prescription);
            $prescription->update([
                'prescription_date' => $data['prescription_date'],
                'notes' => $data['notes'] ?? null,
            ]);

            self::returnStock($prescription);
            $prescription->items()->get()->each->delete();
            self::addItems($prescription, $data['items']);
            self::syncInvoice($prescription);
            self::log($prescription, "Prescription {$prescription->prescription_number} updated");

            return $prescription->load('items');
        });
    }

    /**
     * Take the medicines out of the stock and mark the prescription dispensed.
     *
     * @param  bool  $partly  When stock is short, give out what there is and bill only that.
     */
    public static function dispense(Prescription $prescription, bool $partly = false): Prescription
    {
        return DB::transaction(function () use ($prescription, $partly) {
            $prescription = self::lockPending($prescription);
            $items = $prescription->items()->orderBy('item_id')->get();
            $medicines = Medication::whereKey($items->pluck('medication_id')->filter()->unique())
                ->orderBy('medication_id')->lockForUpdate()->get()->keyBy('medication_id');

            $short = self::shortages($items, $medicines);
            if ($short !== [] && ! $partly) {
                throw new DomainException('Not enough in stock: '.self::describe($short).'.');
            }

            foreach ($items as $item) {
                $medicine = $medicines->get($item->medication_id);
                if (! $medicine) {
                    continue;
                }

                $take = min(max(0, $item->quantity - $item->stock_taken), max(0, $medicine->stock_quantity));
                if ($take > 0) {
                    $medicine->decrement('stock_quantity', $take);
                }
                $given = $item->stock_taken + $take;
                // Nothing is billed that wasn't given out.
                $item->update(['quantity' => min($item->quantity, $given), 'stock_taken' => $given]);
            }

            if ($short !== []) {
                if ($items->sum('quantity') === 0) {
                    throw new DomainException('None of these medicines are in stock.');
                }
                self::syncInvoice($prescription);
            }

            $prescription->update([
                'status' => 'dispensed',
                'dispensed_by' => Auth::id(),
                'dispensed_at' => now(),
            ]);

            $label = $prescription->prescription_number
                ?? ('RX-'.str_pad((string) $prescription->prescription_id, 6, '0', STR_PAD_LEFT));
            self::log($prescription, "Prescription {$label} dispensed".($short !== [] ? ' in part: '.self::describe($short) : ''));

            return $prescription;
        });
    }

    /** Take a prescription back before it is dispensed: off the invoice, and its stock back on the shelf. */
    public static function void(Prescription $prescription, string $reason): Prescription
    {
        return DB::transaction(function () use ($prescription, $reason) {
            $prescription = self::lockPending($prescription);

            self::returnStock($prescription);
            self::syncInvoice($prescription, remove: true);
            $prescription->void($reason);
            self::log($prescription, "Prescription {$prescription->prescription_number} voided: {$reason}");

            return $prescription;
        });
    }

    /**
     * What the stock can't cover today, for the prescription's page.
     *
     * @return list<array{name: string, needed: int, available: int}>
     */
    public static function shortagesFor(Prescription $prescription): array
    {
        if ($prescription->status !== 'pending') {
            return [];
        }
        $items = $prescription->items()->orderBy('item_id')->get();

        return self::shortages($items, Medication::whereKey($items->pluck('medication_id')->filter()->unique())->get()->keyBy('medication_id'));
    }

    /** @param  list<array{name: string, needed: int, available: int}>  $shortages */
    public static function describe(array $shortages): string
    {
        return implode(', ', array_map(
            fn (array $short) => "{$short['name']} ({$short['available']} of {$short['needed']})",
            $shortages
        ));
    }

    /**
     * @param  Collection<int, PrescriptionItem>  $items
     * @param  Collection<int, Medication>  $medicines  By medication_id
     * @return list<array{name: string, needed: int, available: int}>
     */
    private static function shortages(Collection $items, Collection $medicines): array
    {
        return $items
            ->filter(fn ($item) => $medicines->has($item->medication_id))
            ->groupBy('medication_id')
            ->map(fn (Collection $same, $id) => [
                'name' => $medicines[$id]->medication_name,
                'needed' => (int) $same->sum(fn ($item) => max(0, $item->quantity - $item->stock_taken)),
                'available' => max(0, (int) $medicines[$id]->stock_quantity),
            ])
            ->filter(fn (array $medicine) => $medicine['available'] < $medicine['needed'])
            ->values()
            ->all();
    }

    private static function lockPending(Prescription $prescription): Prescription
    {
        $locked = Prescription::lockForUpdate()->find($prescription->getKey());

        if (! $locked || $locked->status !== 'pending') {
            throw new DomainException('Prescription is already dispensed or cancelled.');
        }

        return $locked;
    }

    private static function addItems(Prescription $prescription, array $items): void
    {
        foreach ($items as $item) {
            $prescription->items()->create([
                'medication_id' => ($item['medication_id'] ?? null) ?: null,
                'dosage' => $item['dosage'] ?? '',
                'frequency' => $item['frequency'] ?? '',
                'duration' => $item['duration'] ?? '',
                'instructions' => $item['instructions'] ?? null,
                'quantity' => self::quantityFor($item['frequency'] ?? '', $item['duration'] ?? ''),
            ]);
        }
    }

    private static function returnStock(Prescription $prescription): void
    {
        $taken = $prescription->items()->where('stock_taken', '>', 0)->whereNotNull('medication_id')->orderBy('medication_id')->get();

        foreach ($taken as $item) {
            Medication::find($item->medication_id)?->increment('stock_quantity', $item->stock_taken);
            $item->update(['stock_taken' => 0]);
        }
    }

    /**
     * Make the prescription's lines on its invoice match its medicines.
     *
     * An invoice of its own is voided once nothing is left on it. One that
     * staff voided or cancelled stays as they left it.
     */
    private static function syncInvoice(Prescription $prescription, bool $remove = false): void
    {
        // Older ones written in a consultation have no number, and their lines
        // on the visit's invoice can't be told apart: those stay as billed.
        if ($prescription->prescription_number === null) {
            return;
        }

        $invoice = $prescription->invoice_id
            ? Invoice::withVoided()->lockForUpdate()->find($prescription->invoice_id)
            : null;

        if ($invoice && ($invoice->is_voided || $invoice->status === 'cancelled')) {
            return;
        }

        $old = $invoice
            ? InvoiceItem::where('invoice_id', $invoice->invoice_id)->where('prescription_id', $prescription->prescription_id)->get()
            : collect();
        // A medicine already on the invoice keeps the price it was billed at.
        $prices = $old->pluck('unit_price', 'item_id_ref');

        $lines = $remove ? collect() : $prescription->items()->with('medication')->orderBy('item_id')->get()
            ->filter(fn ($item) => $item->medication && $item->quantity > 0)
            ->map(function ($item) use ($prices) {
                $medicine = $item->medication;
                $price = (float) ($prices[$medicine->medication_id] ?? $medicine->price_per_unit);
                $detail = trim("{$medicine->strength} {$medicine->unit}");

                return [
                    'item_type' => 'medication',
                    'item_id_ref' => $medicine->medication_id,
                    'description' => $medicine->medication_name.($detail !== '' ? " ({$detail})" : ''),
                    'quantity' => $item->quantity,
                    'unit_price' => $price,
                    'total_price' => round($item->quantity * $price, 2),
                    'taxable' => $medicine->taxable,
                ];
            });

        if (! $invoice) {
            if ($lines->isEmpty()) {
                return;
            }
            $invoice = Invoice::create([
                'patient_id' => $prescription->patient_id,
                'consultation_id' => $prescription->consultation_id,
                'invoice_number' => 'INV-'.strtoupper(uniqid()),
                'invoice_date' => now()->toDateString(),
                'due_date' => now()->addDays(30)->toDateString(),
                'total_amount' => 0,
                'tax_rate' => Invoice::currentTaxRate(),
                'status' => 'pending',
                'created_by' => Auth::id(),
                'notes' => self::INVOICE_NOTE.$prescription->prescription_number,
            ]);
            $prescription->update(['invoice_id' => $invoice->invoice_id]);
        }

        InvoiceItem::whereKey($old->pluck('item_id'))->get()->each->delete();
        foreach ($lines as $line) {
            InvoiceItem::create([...$line, 'invoice_id' => $invoice->invoice_id, 'prescription_id' => $prescription->prescription_id]);
        }
        $invoice->recalculate((float) $lines->sum('total_price') - (float) $old->sum('total_price'));

        $paid = PaymentService::committedTotalForInvoice($invoice->invoice_id);
        if ($paid > (float) $invoice->total_amount) {
            throw new DomainException(
                'The patient has already paid Ksh '.number_format($paid, 2)." on invoice {$invoice->invoice_number}, more than it would come to after this change."
            );
        }

        if ($invoice->items()->doesntExist()) {
            $invoice->void("Nothing left to bill from prescription {$prescription->prescription_number}");
            $prescription->update(['invoice_id' => null]);

            return;
        }

        PaymentService::syncAfterChange($invoice);
    }

    private static function log(Prescription $prescription, string $what): void
    {
        ActivityLogger::log(
            'pharmacy',
            $what,
            ['prescription_id' => $prescription->prescription_id],
            Auth::user(),
            $prescription,
            [$prescription->patient->user_id],
            StaffAlert::to('pharmacist')
        );
    }

    /** Units to give out: doses a day for as many days. */
    public static function quantityFor(string $frequency, string $duration): int
    {
        return max(1, self::parseFrequencyToDaily($frequency) * self::parseDurationToDays($duration));
    }

    public static function parseDurationToDays(string $duration): int
    {
        if (! preg_match('/(\d+)\s*([a-z]*)/i', $duration, $m)) {
            return 1;
        }

        return max(1, (int) $m[1]) * match (true) {
            str_starts_with(strtolower($m[2]), 'w') => 7,
            str_starts_with(strtolower($m[2]), 'mo') => 30,
            default => 1,
        };
    }

    public static function parseFrequencyToDaily(string $frequency): int
    {
        $frequency = strtolower(trim($frequency));

        $map = [
            'once daily' => 1, 'once a day' => 1, 'daily' => 1, 'qd' => 1, 'od' => 1,
            'twice daily' => 2, 'twice a day' => 2, 'bid' => 2, 'bd' => 2,
            'three times daily' => 3, 'three times a day' => 3, 'tid' => 3, 'tds' => 3,
            'four times daily' => 4, 'four times a day' => 4, 'qid' => 4, 'qds' => 4,
            'every 4 hours' => 6, 'every 6 hours' => 4, 'every 8 hours' => 3, 'every 12 hours' => 2,
            'at bedtime' => 1, 'hs' => 1, 'prn' => 1,
        ];

        if (isset($map[$frequency])) {
            return $map[$frequency];
        }

        if (preg_match('/(\d+)\s*times?\s*(?:a\s*)?day/i', $frequency, $m)) {
            return (int) $m[1];
        }

        if (preg_match('/every\s+(\d+)\s*hours?/i', $frequency, $m)) {
            $hours = (int) $m[1];

            return $hours > 0 ? (int) ceil(24 / $hours) : 1;
        }

        return 1;
    }
}
