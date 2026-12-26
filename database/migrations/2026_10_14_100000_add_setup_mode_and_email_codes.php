<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Onboarding v2, phase 2: a facility made from the Get Started wizard starts
 * in "setup" mode (clinical features locked) until OKJTech verifies it, and
 * the applicant confirms their email with a 6-digit code first.
 *
 * Central tables. Existing facilities are "verified", so nothing changes for them.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tenants', function (Blueprint $table) {
            $table->string('verification_status', 16)->default('verified')->after('status'); // setup | verified
        });

        Schema::table('facility_requests', function (Blueprint $table) {
            $table->string('email_code_hash')->nullable()->after('consented_at');
            $table->timestamp('email_code_sent_at')->nullable()->after('email_code_hash');
            $table->unsignedTinyInteger('email_code_attempts')->default(0)->after('email_code_sent_at');
            $table->timestamp('email_verified_at')->nullable()->after('email_code_attempts');
        });
    }

    public function down(): void
    {
        Schema::table('facility_requests', function (Blueprint $table) {
            $table->dropColumn(['email_code_hash', 'email_code_sent_at', 'email_code_attempts', 'email_verified_at']);
        });

        Schema::table('tenants', function (Blueprint $table) {
            $table->dropColumn('verification_status');
        });
    }
};
