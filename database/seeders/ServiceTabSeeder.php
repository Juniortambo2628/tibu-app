<?php

namespace Database\Seeders;

use App\Models\ServiceTab;
use Illuminate\Database\Seeder;

class ServiceTabSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        // Neutral starting services; each facility edits, removes or adds its
        // own in CMS → Services.
        $tabs = [
            [
                'title' => 'Consultations',
                'icon' => 'fa-user-doctor',
                'content_title' => 'Outpatient Consultations',
                'content_lead' => 'See a clinician for new concerns, follow-up visits and ongoing care.',
                'content_body' => "Our clinicians assess, diagnose and treat a wide range of conditions, and refer you on when you need specialist care.\n\n- New and follow-up consultations\n- Chronic condition reviews\n- Health checks and screening\n- Referrals and second opinions",
                'image_path' => '/assets/img/auth/patient-auth-image.jpg',
                'sort_order' => 1,
            ],
            [
                'title' => 'Laboratory',
                'icon' => 'fa-microscope',
                'content_title' => 'Laboratory Services',
                'content_lead' => 'Accurate, timely tests to support diagnosis and treatment.',
                'content_body' => "Our laboratory runs routine and specialised tests, with results shared securely with your clinician.\n\n- Blood and urine tests\n- Rapid diagnostic tests\n- Results reviewed by your clinician\n- Clear turnaround times",
                'image_path' => '/assets/img/gallery/patient.jpg',
                'sort_order' => 2,
            ],
            [
                'title' => 'Pharmacy',
                'icon' => 'fa-pills',
                'content_title' => 'Pharmacy',
                'content_lead' => 'Prescriptions dispensed on site, with advice on taking your medicines safely.',
                'content_body' => "Our pharmacists dispense your prescriptions and explain how and when to take them.\n\n- Prescription dispensing\n- Medication counselling\n- Over-the-counter advice\n- Refill reminders",
                'image_path' => '/assets/img/auth/staff-auth-image.jpg',
                'sort_order' => 3,
            ],
            [
                'title' => 'Maternal & Child Health',
                'icon' => 'fa-baby',
                'content_title' => 'Maternal & Child Health',
                'content_lead' => 'Care for mothers and children, from pregnancy through the early years.',
                'content_body' => "We support families with antenatal and postnatal care, immunisation and child growth monitoring.\n\n- Antenatal and postnatal care\n- Immunisation\n- Growth and development checks\n- Family planning",
                'image_path' => '/assets/img/gallery/admin.jpg',
                'sort_order' => 4,
            ],
        ];

        foreach ($tabs as $tab) {
            ServiceTab::updateOrCreate(['title' => $tab['title']], $tab);
        }
    }
}
