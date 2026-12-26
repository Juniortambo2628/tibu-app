<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Per-facility branding and billing settings (see App\Support\FacilityBranding).
 * Inserted only if missing, so re-running never overwrites a facility's values.
 * When run while provisioning a facility, the facility name is pre-filled.
 */
return new class extends Migration
{
    private const KEYS = ['clinic_name', 'clinic_logo', 'telehealth_fee', 'mpesa_till_number'];

    public function up(): void
    {
        if (! Schema::hasTable('settings')) {
            return;
        }

        $rows = [
            ['key' => 'clinic_name', 'value' => tenancy()->initialized ? (string) tenant('name') : '', 'type' => 'text', 'group' => 'branding', 'label' => 'Facility Name'],
            ['key' => 'clinic_logo', 'value' => '', 'type' => 'image', 'group' => 'branding', 'label' => 'Facility Logo'],
            ['key' => 'telehealth_fee', 'value' => '', 'type' => 'text', 'group' => 'billing', 'label' => 'Telehealth Consultation Fee (KES)'],
            ['key' => 'mpesa_till_number', 'value' => '', 'type' => 'text', 'group' => 'billing', 'label' => 'M-Pesa Till Number'],
        ];

        foreach ($rows as $row) {
            if (! DB::table('settings')->where('key', $row['key'])->exists()) {
                DB::table('settings')->insert($row + ['created_at' => now(), 'updated_at' => now()]);
            }
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('settings')) {
            DB::table('settings')->whereIn('key', self::KEYS)->delete();
        }
    }
};
