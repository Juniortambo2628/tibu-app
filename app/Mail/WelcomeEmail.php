<?php

namespace App\Mail;

use App\Support\FacilityBranding;

class WelcomeEmail extends FacilityTemplateMailable
{
    public $user_name;

    public $clinic_name;

    public function __construct(array $data)
    {
        $this->user_name = $data['user_name'] ?? '';
        $this->clinic_name = $data['clinic_name'] ?? FacilityBranding::name();
    }
}
