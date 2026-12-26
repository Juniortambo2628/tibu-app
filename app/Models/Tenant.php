<?php

declare(strict_types=1);

namespace App\Models;

use Stancl\Tenancy\Contracts\TenantWithDatabase;
use Stancl\Tenancy\Database\Concerns\HasDatabase;
use Stancl\Tenancy\Database\Concerns\HasDomains;
use Stancl\Tenancy\Database\Models\Tenant as BaseTenant;

/**
 * A Tenant is one healthcare facility on the Tibu network.
 *
 * Each facility gets its own isolated database (database-per-tenant); the
 * columns below live on the central (landlord) `tenants` table so the
 * superadmin control plane can list and manage facilities without touching
 * any facility's clinical data. Everything else is stored in the `data` JSON
 * column by the base model.
 */
class Tenant extends BaseTenant implements TenantWithDatabase
{
    use HasDatabase;
    use HasDomains;

    /**
     * Columns that are real columns on the `tenants` table rather than keys
     * inside the `data` JSON blob.
     */
    /** Made from the Get Started wizard and not yet verified: clinical features stay locked. */
    public const SETUP = 'setup';

    /** Documents submitted and waiting for OKJTech's review: still locked, uploads paused. */
    public const IN_REVIEW = 'in_review';

    public const VERIFIED = 'verified';

    /** Statuses in which clinical features stay locked. */
    public const UNVERIFIED = [self::SETUP, self::IN_REVIEW];

    /** Not verified yet: in setup, or submitted and in review. */
    public function inSetup(): bool
    {
        return in_array($this->verification_status, self::UNVERIFIED, true);
    }

    public function inReview(): bool
    {
        return $this->verification_status === self::IN_REVIEW;
    }

    public static function getCustomColumns(): array
    {
        return [
            'id',
            'name',
            'tier',
            'status',
            'verification_status',
            'database_name',
        ];
    }
}
