<?php

namespace Database\Seeders;

use App\Models\Setting;
use Illuminate\Database\Seeder;

class CMSSettingsSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $settings = [
            // Hero Section
            [
                'key' => 'hero_title',
                'value' => '',
                'type' => 'text',
                'group' => 'hero',
                'label' => 'Hero Main Title (blank shows the facility name)',
            ],
            [
                'key' => 'hero_subtitle',
                'value' => 'Quality, compassionate care for you and your family',
                'type' => 'text',
                'group' => 'hero',
                'label' => 'Hero Subtitle',
            ],
            [
                'key' => 'hero_slide_1',
                'value' => '/assets/img/gallery/patient.jpg',
                'type' => 'image',
                'group' => 'hero',
                'label' => 'Hero Slide 1 (Background)',
            ],
            [
                'key' => 'hero_slide_2',
                'value' => '/assets/img/auth/staff-auth-image.jpg',
                'type' => 'image',
                'group' => 'hero',
                'label' => 'Hero Slide 2 (Background)',
            ],
            [
                'key' => 'hero_slide_3',
                'value' => '/assets/img/auth/patient-auth-image.jpg',
                'type' => 'image',
                'group' => 'hero',
                'label' => 'Hero Slide 3 (Background)',
            ],
            [
                'key' => 'hero_slide_4',
                'value' => '',
                'type' => 'image',
                'group' => 'hero',
                'label' => 'Hero Slide 4 (Background)',
            ],

            // About Section
            [
                'key' => 'about_title',
                'value' => '',
                'type' => 'text',
                'group' => 'about',
                'label' => 'About Section Title (blank shows "About <facility name>")',
            ],
            [
                'key' => 'about_description',
                'value' => 'We are a healthcare facility dedicated to providing accessible, high-quality care, with experienced clinicians and modern diagnostics under one roof.',
                'type' => 'textarea',
                'group' => 'about',
                'label' => 'Detailed About Description',
            ],
            [
                'key' => 'about_image',
                'value' => '/assets/img/gallery/patient.jpg',
                'type' => 'image',
                'group' => 'about',
                'label' => 'About Featured Image',
            ],

            // Contact Info
            [
                'key' => 'contact_phone',
                'value' => '',
                'type' => 'text',
                'group' => 'contact',
                'label' => 'Contact Phone Number',
            ],
            [
                'key' => 'contact_email',
                'value' => '',
                'type' => 'text',
                'group' => 'contact',
                'label' => 'Contact Email Address',
            ],
            [
                'key' => 'contact_address',
                'value' => '',
                'type' => 'textarea',
                'group' => 'contact',
                'label' => 'Clinic Physical Address',
            ],
            [
                'key' => 'contact_hours',
                'value' => 'Mon – Sat: 8:00 AM – 6:00 PM',
                'type' => 'text',
                'group' => 'contact',
                'label' => 'Clinic Hours',
            ],
            [
                'key' => 'contact_maps_url',
                'value' => '',
                'type' => 'text',
                'group' => 'contact',
                'label' => 'Google Maps Directions URL',
            ],
            [
                'key' => 'instagram_url',
                'value' => '',
                'type' => 'text',
                'group' => 'contact',
                'label' => 'Instagram Profile URL',
            ],
            [
                'key' => 'linkedin_url',
                'value' => '',
                'type' => 'text',
                'group' => 'contact',
                'label' => 'LinkedIn Profile URL',
            ],
            [
                'key' => 'contact_bg_image',
                'value' => '/assets/img/IMG-08.jpg',
                'type' => 'image',
                'group' => 'contact',
                'label' => 'Contact Section Background',
            ],
            [
                'key' => 'contact_overlay_opacity',
                'value' => '0.85',
                'type' => 'text',
                'group' => 'contact',
                'label' => 'Contact Overlay Opacity (0.0 to 1.0)',
            ],
            [
                'key' => 'landing_page_order',
                'value' => 'hero,appointment,about,services,blog,contact',
                'type' => 'text',
                'group' => 'general',
                'label' => 'Landing Page Section Order',
            ],
            [
                'key' => 'tax_rate',
                'value' => '16',
                'type' => 'text',
                'group' => 'general',
                'label' => 'Tax Rate for Taxable Items (%)',
            ],
        ];

        // Baseline for a new facility: never overwrite values a facility has
        // already set (re-running the seeder must not wipe its contact details).
        foreach ($settings as $setting) {
            Setting::firstOrCreate(['key' => $setting['key']], $setting);
        }
    }
}
