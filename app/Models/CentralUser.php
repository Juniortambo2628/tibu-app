<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

/**
 * A superadmin of the Tibu control plane.
 *
 * Authenticated via the `central` guard. This model always reads from the
 * central (landlord) database — the control plane runs on the central domain
 * where tenancy is never initialized, so the default connection is central.
 */
class CentralUser extends Authenticatable
{
    use Notifiable;

    protected $table = 'central_users';

    protected $fillable = [
        'name',
        'email',
        'password',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }
}
