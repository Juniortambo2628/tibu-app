<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Whose record, who (by name, for when the account is gone) and from where. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('activity_log', function (Blueprint $table) {
            $table->unsignedBigInteger('patient_id')->nullable()->index();
            $table->string('causer_name', 191)->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->index('created_at');
            $table->index('event');
        });
    }

    public function down(): void
    {
        Schema::table('activity_log', function (Blueprint $table) {
            $table->dropIndex(['patient_id']);
            $table->dropIndex(['created_at']);
            $table->dropIndex(['event']);
            $table->dropColumn(['patient_id', 'causer_name', 'ip_address']);
        });
    }
};
