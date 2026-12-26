<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Mail\GuestCredentialsEmail;
use App\Mail\TelehealthPaymentNotification;
use App\Models\Setting;
use App\Support\FacilityBranding;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FacilityBrandingTest extends TestCase
{
    use RefreshDatabase;

    private function set(string $key, ?string $value): void
    {
        Setting::updateOrCreate(['key' => $key], ['value' => $value]);
    }

    public function test_facility_name_comes_from_its_settings(): void
    {
        $this->set('clinic_name', 'Kisumu Community Health Centre');

        $this->assertSame('Kisumu Community Health Centre', FacilityBranding::name());
    }

    public function test_blank_settings_fall_back_to_neutral_defaults(): void
    {
        $this->set('clinic_name', '');
        $this->set('clinic_logo', '');
        $this->set('telehealth_fee', '');
        $this->set('mpesa_till_number', '');

        $this->assertSame(tenant('name') ?: config('app.name'), FacilityBranding::name());
        $this->assertSame(FacilityBranding::DEFAULT_LOGO, FacilityBranding::logoUrl());
        $this->assertSame(4000.0, FacilityBranding::telehealthFee());
        $this->assertNull(FacilityBranding::tillNumber());
    }

    public function test_uploaded_logo_is_served_from_the_facility(): void
    {
        $this->set('clinic_logo', 'cms/logo.png');

        $this->assertStringEndsWith('/f/test-facility/files/cms/logo.png', FacilityBranding::logoUrl());
    }

    public function test_pages_receive_the_facility_branding(): void
    {
        $this->set('clinic_name', 'Demo Health Centre');
        $this->set('telehealth_fee', '2500');

        $this->get('/login')->assertInertia(fn ($page) => $page
            ->where('facility.name', 'Demo Health Centre')
            ->where('facility.telehealth_fee', 2500)
        );
    }

    public function test_template_emails_are_signed_by_the_facility(): void
    {
        $this->set('clinic_name', 'Demo Health Centre');

        $html = (new GuestCredentialsEmail([
            'patient_name' => 'Jane Doe',
            'email' => 'jane@example.com',
            'password' => 'secret',
            'login_url' => 'https://example.com/login',
        ]))->render();

        $this->assertStringContainsString('Demo Health Centre', $html);
        $this->assertStringNotContainsString('Nyalife', $html);
    }

    public function test_telehealth_payment_uses_the_facility_fee_and_till(): void
    {
        $this->set('telehealth_fee', '2500');
        $this->set('mpesa_till_number', '123456');

        $mail = new TelehealthPaymentNotification(['patient_name' => 'Jane Doe']);

        $this->assertSame('2,500', $mail->payment_amount);
        $this->assertSame('123456', $mail->till_number);
    }
}
