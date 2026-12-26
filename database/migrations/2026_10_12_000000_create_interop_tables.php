<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Cross-facility record exchange (CENTRAL tables). None of them holds clinical
 * data or a raw national ID number:
 *
 * - patient_identities: which facility holds a record for a (hashed) national
 *   identifier, so a facility can find others with the patient's consent.
 * - record_access_grants: a facility's consent request and, once the patient
 *   reads out the SMS code, its time-limited read access.
 * - record_access_logs: every time shared records were viewed.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('patient_identities', function (Blueprint $table) {
            $table->id();
            $table->char('identity_hash', 64)->index();
            $table->string('tenant_id');
            $table->unsignedBigInteger('patient_id');
            $table->timestamps();

            $table->unique(['tenant_id', 'patient_id']);
        });

        Schema::create('record_access_grants', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->char('identity_hash', 64)->index();
            $table->string('requesting_tenant_id')->index();
            $table->unsignedBigInteger('requesting_patient_id');
            $table->unsignedBigInteger('requested_by_user_id');
            $table->string('requested_by_name');
            $table->string('purpose');
            $table->string('code_hash');
            $table->timestamp('code_expires_at');
            $table->unsignedTinyInteger('attempts')->default(0);
            // pending → active → (expires) | revoked; pending → failed (too many wrong codes)
            $table->string('status', 16)->default('pending');
            $table->timestamp('granted_at')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamps();

            $table->index(['requesting_tenant_id', 'requesting_patient_id', 'status'], 'grants_lookup_index');
        });

        Schema::create('record_access_logs', function (Blueprint $table) {
            $table->id();
            $table->uuid('grant_id')->index();
            $table->string('requesting_tenant_id');
            $table->string('source_tenant_id')->index();
            $table->string('accessed_by_name');
            $table->json('resource_counts');
            $table->timestamp('accessed_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('record_access_logs');
        Schema::dropIfExists('record_access_grants');
        Schema::dropIfExists('patient_identities');
    }
};
