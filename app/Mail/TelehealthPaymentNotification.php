<?php

namespace App\Mail;

use App\Support\FacilityBranding;

class TelehealthPaymentNotification extends FacilityTemplateMailable
{
    public $patient_name;

    public $appointment_date;

    public $appointment_time;

    public $doctor_name;

    public $payment_amount;

    public $till_number;

    public $consent_form_url;

    /** Where the patient sends their M-Pesa code. */
    public $payment_url;

    public $appointment_id;

    public function __construct(array $data)
    {
        $this->patient_name = $data['patient_name'] ?? '';
        $this->appointment_date = $data['appointment_date'] ?? '';
        $this->appointment_time = $data['appointment_time'] ?? '';
        $this->doctor_name = $data['doctor_name'] ?? '';
        $this->payment_amount = $data['payment_amount'] ?? number_format(FacilityBranding::telehealthFee());
        $this->till_number = $data['till_number'] ?? (FacilityBranding::tillNumber() ?? 'provided by the clinic');
        $this->consent_form_url = $data['consent_form_url'] ?? '';
        $this->payment_url = $data['payment_url'] ?? '';
        $this->appointment_id = $data['appointment_id'] ?? '';
    }
}
