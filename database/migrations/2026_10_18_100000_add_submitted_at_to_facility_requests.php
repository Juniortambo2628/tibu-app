<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Onboarding v2: when the facility submitted its documents for review (the
 * tenant moves to verification_status "in_review"). Cleared when changes are
 * requested, so the next submission sets it again.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('facility_requests', function (Blueprint $table) {
            $table->timestamp('submitted_at')->nullable()->after('changes_note');
        });
    }

    public function down(): void
    {
        Schema::table('facility_requests', fn (Blueprint $table) => $table->dropColumn('submitted_at'));
    }
};
