<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Onboarding requests from the public "Get Started" funnel. A CENTRAL
 * (landlord) table: requests wait here for a superadmin to approve (which
 * provisions the facility) or decline. It holds contact details only, never
 * patient data.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('facility_requests', function (Blueprint $table) {
            $table->id();
            $table->string('facility_name');
            $table->unsignedTinyInteger('tier')->nullable();
            $table->string('county')->nullable();
            $table->string('contact_name');
            $table->string('contact_role')->nullable();
            $table->string('contact_email');
            $table->string('contact_phone', 32);
            $table->text('message')->nullable();
            // pending → approved (facility provisioned) | declined
            $table->string('status', 16)->default('pending')->index();
            $table->string('tenant_id')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('central_users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->text('review_note')->nullable();
            $table->string('source_ip', 45)->nullable();
            $table->timestamps();

            $table->index(['contact_email', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('facility_requests');
    }
};
