<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Onboarding v2, phase 5: the superadmin review. Every change is audited
 * (who, when, old → new); the facility sees requested changes on its checklist.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('onboarding_audits', function (Blueprint $table) {
            $table->id();
            $table->foreignId('facility_request_id')->index();
            $table->foreignId('facility_document_id')->nullable()->index();
            $table->foreignId('central_user_id')->nullable();
            $table->string('action', 40); // field_edited, document_accepted, document_rejected, mfl_verified, changes_requested, approved
            $table->string('field', 60)->nullable();
            $table->text('old_value')->nullable();
            $table->text('new_value')->nullable();
            $table->text('note')->nullable();
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::table('facility_requests', function (Blueprint $table) {
            $table->timestamp('mfl_verified_at')->nullable()->after('mfl_code');
            $table->timestamp('changes_requested_at')->nullable();
            $table->text('changes_note')->nullable();
            $table->timestamp('verified_at')->nullable();
        });

        Schema::table('facility_documents', function (Blueprint $table) {
            $table->foreignId('reviewed_by')->nullable()->after('reject_reason');
            $table->timestamp('reviewed_at')->nullable()->after('reviewed_by');
        });
    }

    public function down(): void
    {
        Schema::table('facility_documents', fn (Blueprint $table) => $table->dropColumn(['reviewed_by', 'reviewed_at']));
        Schema::table('facility_requests', fn (Blueprint $table) => $table->dropColumn(['mfl_verified_at', 'changes_requested_at', 'changes_note', 'verified_at']));
        Schema::dropIfExists('onboarding_audits');
    }
};
