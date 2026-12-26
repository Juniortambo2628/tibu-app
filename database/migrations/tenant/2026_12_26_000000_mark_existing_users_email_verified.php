<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Email verification is now enforced (User implements MustVerifyEmail). People
 * already using their account were never asked to verify, so they count as
 * verified. Guest bookings' accounts don't: their owner proves the address by
 * signing in with the emailed password or through the emailed link.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::table('users')
            ->whereNull('email_verified_at')
            ->where('status', '!=', 'provisional')
            ->update(['email_verified_at' => now()]);
    }

    public function down(): void
    {
        // Which rows were unverified before isn't recorded.
    }
};
