<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Answers from the stepped Get Started wizard (Onboarding v2, phase 1).
 * Central table; every column is nullable so earlier requests stay valid.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('facility_requests', function (Blueprint $table) {
            $table->string('facility_type', 48)->nullable()->after('facility_name');
            $table->string('ownership', 32)->nullable()->after('facility_type');
            // As printed on KMPDC licences: "2"–"6" with an optional sub-letter, e.g. "3A".
            $table->string('level', 4)->nullable()->after('ownership');
            $table->string('mfl_code', 6)->nullable()->after('county');
            $table->json('services')->nullable()->after('mfl_code');
            $table->string('staff_band', 16)->nullable()->after('services');
            $table->string('beds_band', 16)->nullable()->after('staff_band');
            $table->string('daily_patients_band', 16)->nullable()->after('beds_band');
            $table->string('branches_band', 16)->nullable()->after('daily_patients_band');
            $table->string('current_records', 24)->nullable()->after('branches_band');
            $table->string('current_system_name', 120)->nullable()->after('current_records');
            $table->json('payers')->nullable()->after('current_system_name');
            $table->string('go_live', 16)->nullable()->after('payers');
            $table->timestamp('consented_at')->nullable()->after('message');
        });
    }

    public function down(): void
    {
        Schema::table('facility_requests', function (Blueprint $table) {
            $table->dropColumn([
                'facility_type', 'ownership', 'level', 'mfl_code', 'services', 'staff_band', 'beds_band',
                'daily_patients_band', 'branches_band', 'current_records', 'current_system_name', 'payers',
                'go_live', 'consented_at',
            ]);
        });
    }
};
