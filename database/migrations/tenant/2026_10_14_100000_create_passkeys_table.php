<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Passkeys (WebAuthn) for facility staff (Onboarding v2, phase 2c). Only the
 * public key is stored; the private key never leaves the person's device.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('passkeys', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('user_id')->index();
            $table->string('name', 80);
            $table->string('credential_id', 512)->unique(); // base64url
            $table->text('public_key'); // PEM (SubjectPublicKeyInfo)
            $table->integer('algorithm'); // COSE: -7 ES256, -257 RS256
            $table->unsignedBigInteger('sign_count')->default(0);
            $table->timestamp('last_used_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('passkeys');
    }
};
