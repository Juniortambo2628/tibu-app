<?php

declare(strict_types=1);

namespace App\Tenancy;

use App\Support\FacilityBranding;
use Stancl\Tenancy\Contracts\TenancyBootstrapper;
use Stancl\Tenancy\Contracts\Tenant;

/**
 * While a facility is active, Laravel's own branding — config('app.name') and
 * the mail "From" name — is the facility's name. That covers framework emails
 * and notifications ("Regards, …"), queued mail and scheduled commands, not
 * just the pages we render. Runs after DatabaseTenancyBootstrapper, so the
 * facility's settings are readable.
 */
class FacilityBrandingBootstrapper implements TenancyBootstrapper
{
    private ?string $originalAppName = null;

    private ?string $originalFromName = null;

    public function bootstrap(Tenant $tenant): void
    {
        $this->originalAppName = config('app.name');
        $this->originalFromName = config('mail.from.name');

        $name = FacilityBranding::name();

        config(['app.name' => $name, 'mail.from.name' => $name]);
    }

    public function revert(): void
    {
        if ($this->originalAppName !== null) {
            config(['app.name' => $this->originalAppName, 'mail.from.name' => $this->originalFromName]);
        }
    }
}
