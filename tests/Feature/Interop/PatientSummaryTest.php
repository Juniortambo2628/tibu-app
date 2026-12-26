<?php

declare(strict_types=1);

namespace Tests\Feature\Interop;

use App\Interop\Fhir\PatientSummary;
use App\Models\Consultation;
use App\Models\LabTestRequest;
use App\Models\LabTestType;
use App\Models\Medication;
use App\Models\Patient;
use App\Models\Prescription;
use App\Models\PrescriptionItem;
use App\Models\User;
use App\Models\Vital;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PatientSummaryTest extends TestCase
{
    use RefreshDatabase;

    private function resources(array $bundle, string $type): array
    {
        return array_values(array_filter(array_map(fn ($e) => $e['resource'], $bundle['entry']), fn ($r) => $r['resourceType'] === $type));
    }

    public function test_the_summary_is_a_fhir_bundle_of_the_clinical_essentials_only(): void
    {
        $user = User::factory()->create(['first_name' => 'Amina', 'last_name' => 'Otieno']);
        $patient = Patient::factory()->create([
            'user_id' => $user->user_id,
            'gender' => 'female',
            'date_of_birth' => '1990-04-12',
            'allergies' => 'Penicillin, Sulfa drugs',
            'chronic_diseases' => 'Hypertension',
        ]);

        $consultation = Consultation::factory()->create([
            'patient_id' => $patient->patient_id,
            'consultation_date' => now()->subMonth(),
            'consultation_status' => 'completed',
            'chief_complaint' => 'Headache for 3 days',
            'diagnosis' => 'Tension headache',
            'notes' => 'PRIVATE CLINICAL NOTE',
            'sexual_history' => 'PRIVATE HISTORY',
        ]);

        $medication = Medication::factory()->create(['medication_name' => 'Amlodipine', 'strength' => '5mg']);
        $prescription = Prescription::factory()->create([
            'patient_id' => $patient->patient_id,
            'prescription_date' => now()->subWeeks(2)->toDateString(),
            'is_voided' => false,
            'status' => 'dispensed',
        ]);
        PrescriptionItem::factory()->create([
            'prescription_id' => $prescription->prescription_id,
            'medication_id' => $medication->medication_id,
            'dosage' => '1 tablet',
            'frequency' => 'once daily',
            'duration' => '30 days',
        ]);

        $testType = LabTestType::factory()->create(['test_name' => 'Haemoglobin', 'normal_range' => '12-16 g/dL']);
        LabTestRequest::factory()->create([
            'patient_id' => $patient->patient_id,
            'test_type_id' => $testType->test_type_id,
            'status' => 'verified',
            'completed_at' => now()->subWeek(),
            'results' => ['lab_results' => ['hb' => '13.2 g/dL'], 'conclusions' => 'Normal', 'attachments' => ['secret.pdf']],
        ]);

        Vital::factory()->create([
            'patient_id' => $patient->patient_id,
            'blood_pressure' => '128/84',
            'heart_rate' => 76,
            'temperature' => 36.8,
            'is_voided' => false,
            'measured_at' => now()->subDays(3),
        ]);

        $bundle = (new PatientSummary('lakeside', 'Lakeside Health Centre'))->build($patient->fresh());

        $this->assertSame('Bundle', $bundle['resourceType']);
        $this->assertSame('collection', $bundle['type']);

        $fhirPatient = $this->resources($bundle, 'Patient')[0];
        $this->assertSame('female', $fhirPatient['gender']);
        $this->assertSame('1990-04-12', $fhirPatient['birthDate']);
        $this->assertSame('Otieno', $fhirPatient['name'][0]['family']);
        $this->assertSame('Lakeside Health Centre', $this->resources($bundle, 'Organization')[0]['name']);

        $this->assertSame(['Penicillin', 'Sulfa drugs'], array_map(fn ($a) => $a['code']['text'], $this->resources($bundle, 'AllergyIntolerance')));
        $conditions = array_map(fn ($c) => $c['code']['text'], $this->resources($bundle, 'Condition'));
        $this->assertContains('Hypertension', $conditions);
        $this->assertContains('Tension headache', $conditions);

        $encounter = $this->resources($bundle, 'Encounter')[0];
        $this->assertSame('finished', $encounter['status']);
        $this->assertSame('Headache for 3 days', $encounter['reasonCode'][0]['text']);

        $med = $this->resources($bundle, 'MedicationRequest')[0];
        $this->assertSame('Amlodipine 5mg', $med['medicationCodeableConcept']['text']);
        $this->assertSame('1 tablet, once daily, for 30 days', $med['dosageInstruction'][0]['text']);

        $observations = $this->resources($bundle, 'Observation');
        $lab = collect($observations)->firstWhere('code.text', 'Haemoglobin');
        $this->assertSame('final', $lab['status']);
        $this->assertStringContainsString('hb: 13.2 g/dL', $lab['valueString']);
        $this->assertSame('12-16 g/dL', $lab['referenceRange'][0]['text']);

        $vitals = collect($observations)->firstWhere('code.text', 'Vital signs');
        $codes = collect($vitals['component'])->pluck('code.coding.0.code')->all();
        $this->assertContains('8480-6', $codes); // systolic
        $this->assertContains('8462-4', $codes); // diastolic
        $this->assertContains('8867-4', $codes); // heart rate

        // Notes, histories and attachments never leave the facility.
        $json = json_encode($bundle);
        $this->assertStringNotContainsString('PRIVATE', $json);
        $this->assertStringNotContainsString('secret.pdf', $json);
    }

    public function test_voided_and_old_records_are_left_out(): void
    {
        $patient = Patient::factory()->create(['allergies' => null, 'chronic_diseases' => null]);
        Vital::factory()->create(['patient_id' => $patient->patient_id, 'heart_rate' => 80, 'is_voided' => true]);
        Consultation::factory()->create([
            'patient_id' => $patient->patient_id,
            'consultation_date' => now()->subYears(3),
            'diagnosis' => 'Old diagnosis',
        ]);

        $bundle = (new PatientSummary('lakeside', 'Lakeside'))->build($patient, 24);
        $types = array_map(fn ($e) => $e['resource']['resourceType'], $bundle['entry']);

        $this->assertSame(['Organization', 'Patient'], $types);
    }
}
