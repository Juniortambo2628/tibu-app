<?php

declare(strict_types=1);

namespace App\Mail;

use App\Support\FacilityBranding;
use Spatie\MailTemplates\TemplateMailable;

/**
 * Base class for the facility's editable (database) email templates.
 *
 * Every template can use {{ clinic_name }} — the current facility's name — so
 * emails are signed by the facility that sent them, never a hardcoded clinic.
 */
abstract class FacilityTemplateMailable extends TemplateMailable
{
    public function buildViewData(): array
    {
        $data = parent::buildViewData();

        if (empty($data['clinic_name'])) {
            $data['clinic_name'] = FacilityBranding::name();
        }

        return $data;
    }
}
