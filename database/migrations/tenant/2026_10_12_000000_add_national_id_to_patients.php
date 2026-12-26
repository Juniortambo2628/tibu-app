<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The patient's national identifier (national ID, birth certificate, passport
 * or alien ID), stored normalised. It lets Tibu recognise the same patient at
 * another facility, with the patient's consent.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('patients', function (Blueprint $table) {
            $table->string('national_id_type', 20)->nullable()->after('patient_number');
            $table->string('national_id', 32)->nullable()->after('national_id_type');
            $table->unique(['national_id_type', 'national_id'], 'patients_national_id_unique');
        });
    }

    public function down(): void
    {
        Schema::table('patients', function (Blueprint $table) {
            $table->dropUnique('patients_national_id_unique');
            $table->dropColumn(['national_id_type', 'national_id']);
        });
    }
};
