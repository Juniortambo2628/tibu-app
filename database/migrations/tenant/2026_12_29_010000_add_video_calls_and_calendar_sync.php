<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('appointments', function (Blueprint $table) {
            $table->string('meeting_id', 40)->nullable()->unique();
            $table->string('meeting_url')->nullable();
        });

        Schema::create('doctor_calendars', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('staff_id')->unique();
            $table->string('meet_url')->nullable();
            // Both are secrets (App\Models\DoctorCalendar encrypts them).
            $table->text('feed_token')->nullable();
            $table->text('busy_url')->nullable();
            $table->timestamp('busy_checked_at')->nullable();
            $table->string('busy_error')->nullable();
            $table->timestamps();
        });

        // When a doctor is busy elsewhere, in Nairobi time like appointments.
        Schema::create('doctor_busy_times', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('staff_id');
            $table->dateTime('starts_at');
            $table->dateTime('ends_at');
            $table->index(['staff_id', 'starts_at', 'ends_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('doctor_busy_times');
        Schema::dropIfExists('doctor_calendars');
        Schema::table('appointments', function (Blueprint $table) {
            $table->dropUnique(['meeting_id']);
            $table->dropColumn(['meeting_id', 'meeting_url']);
        });
    }
};
