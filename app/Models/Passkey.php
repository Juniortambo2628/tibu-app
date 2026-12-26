<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A passkey a staff member registered (App\Security\WebAuthn). Facility database. */
class Passkey extends Model
{
    protected $fillable = ['user_id', 'name', 'credential_id', 'public_key', 'algorithm', 'sign_count', 'last_used_at'];

    protected $hidden = ['public_key'];

    protected function casts(): array
    {
        return ['algorithm' => 'integer', 'sign_count' => 'integer', 'last_used_at' => 'datetime'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id', 'user_id');
    }
}
