<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Onboarding v2, phase 4: what was read from each document. `fields` holds
 * each value with its confidence and source; `extraction` the engine, timing
 * and peak memory; `text` the raw text, for the reviewer and for re-parsing.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('facility_documents', function (Blueprint $table) {
            $table->json('fields')->nullable()->after('expires_on');
            $table->json('extraction')->nullable()->after('fields');
            $table->longText('text')->nullable()->after('extraction');
        });
    }

    public function down(): void
    {
        Schema::table('facility_documents', fn (Blueprint $table) => $table->dropColumn(['fields', 'extraction', 'text']));
    }
};
