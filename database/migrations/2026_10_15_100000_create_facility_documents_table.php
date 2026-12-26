<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Onboarding v2, phase 3: the official documents a facility uploads for
 * verification. Central, so the control plane can review them; the files sit
 * on the private "onboarding" disk, never under public/.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('facility_documents', function (Blueprint $table) {
            $table->id();
            $table->string('tenant_id')->index();
            $table->string('type', 40); // App\Onboarding\DocumentTypes code
            $table->string('path');
            $table->string('original_name');
            $table->string('mime', 64);
            $table->unsignedInteger('size');
            $table->char('sha256', 64);
            $table->string('uploaded_by')->nullable(); // name and email of the facility user
            $table->string('status', 16)->default('uploaded'); // uploaded|processing|extracted|accepted|rejected
            $table->string('reject_reason')->nullable();
            $table->date('expires_on')->nullable();
            $table->timestamps();

            $table->unique(['tenant_id', 'type']); // one current file per slot; a new upload replaces it
        });

        Schema::table('facility_requests', function (Blueprint $table) {
            // How the facility is registered (decides e.g. whether a CR12 is needed).
            $table->string('legal_form', 24)->nullable()->after('ownership');
        });
    }

    public function down(): void
    {
        Schema::table('facility_requests', fn (Blueprint $table) => $table->dropColumn('legal_form'));
        Schema::dropIfExists('facility_documents');
    }
};
