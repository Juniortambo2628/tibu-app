<?php

namespace App\Mail;

class DynamicMailable extends FacilityTemplateMailable
{
    public $data;

    public function __construct(array $data)
    {
        $this->data = $data;
    }
}
