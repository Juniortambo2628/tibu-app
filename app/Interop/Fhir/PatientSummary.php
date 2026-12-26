<?php

declare(strict_types=1);

namespace App\Interop\Fhir;

use App\Models\Consultation;
use App\Models\LabTestRequest;
use App\Models\Patient;
use App\Models\Prescription;
use App\Models\Vital;
use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;

/**
 * A patient's clinical summary at one facility, as a FHIR R4 Bundle
 * (type "collection"): Patient, Organization, AllergyIntolerance, Condition,
 * Encounter, MedicationRequest and Observation (laboratory, vital-signs).
 *
 * Deliberately a SUMMARY: consultation notes, histories, examinations and
 * attachments never leave the facility. Must run inside the source facility's
 * tenancy context.
 */
class PatientSummary
{
    private const LOINC = 'http://loinc.org';

    /** vital_signs column → [LOINC code, display, UCUM unit]. */
    private const VITALS = [
        'heart_rate' => ['8867-4', 'Heart rate', '/min'],
        'respiratory_rate' => ['9279-1', 'Respiratory rate', '/min'],
        'temperature' => ['8310-5', 'Body temperature', 'Cel'],
        'oxygen_saturation' => ['59408-5', 'Oxygen saturation', '%'],
        'weight' => ['29463-7', 'Body weight', 'kg'],
        'height' => ['8302-2', 'Body height', 'cm'],
        'bmi' => ['39156-5', 'Body mass index', 'kg/m2'],
    ];

    private string $orgRef;

    private string $patientRef;

    /** @var list<array> */
    private array $entries = [];

    public function __construct(private readonly string $facilityId, private readonly string $facilityName)
    {
        $this->orgRef = 'Organization/'.$facilityId;
    }

    public function build(Patient $patient, int $months = 24): array
    {
        $since = now()->subMonths($months);
        $this->patientRef = 'Patient/'.$this->id('patient', $patient->getKey());

        $this->add([
            'resourceType' => 'Organization',
            'id' => $this->facilityId,
            'name' => $this->facilityName,
        ]);
        $this->addPatient($patient);
        $this->addAllergies($patient);
        $this->addChronicConditions($patient);
        $this->addConsultations($patient, $since);
        $this->addMedications($patient, now()->subMonths(6));
        $this->addLabResults($patient, $since);
        $this->addVitals($patient);

        return [
            'resourceType' => 'Bundle',
            'type' => 'collection',
            'timestamp' => now()->toIso8601String(),
            'meta' => ['source' => $this->facilityId],
            'entry' => array_map(fn (array $r) => [
                'fullUrl' => 'urn:tibu:'.$r['resourceType'].'/'.$r['id'],
                'resource' => $r,
            ], $this->entries),
        ];
    }

    private function addPatient(Patient $patient): void
    {
        $user = $patient->user;
        $gender = strtolower((string) ($patient->gender ?? $user?->gender));

        $this->add(array_filter([
            'resourceType' => 'Patient',
            'id' => $this->id('patient', $patient->getKey()),
            'name' => [array_filter(['family' => $user?->last_name, 'given' => array_filter([$user?->first_name])])],
            'gender' => in_array($gender, ['male', 'female', 'other'], true) ? $gender : 'unknown',
            'birthDate' => $this->date($patient->date_of_birth ?? $user?->date_of_birth),
            'managingOrganization' => ['reference' => $this->orgRef],
        ]));
    }

    private function addAllergies(Patient $patient): void
    {
        foreach ($this->splitList($patient->allergies) as $i => $allergy) {
            $this->add([
                'resourceType' => 'AllergyIntolerance',
                'id' => $this->id('allergy', $patient->getKey().'-'.$i),
                'clinicalStatus' => $this->concept('http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical', 'active'),
                'code' => ['text' => $allergy],
                'patient' => ['reference' => $this->patientRef],
            ]);
        }
    }

    private function addChronicConditions(Patient $patient): void
    {
        foreach ($this->splitList($patient->chronic_diseases) as $i => $condition) {
            $this->add([
                'resourceType' => 'Condition',
                'id' => $this->id('condition', 'chronic-'.$patient->getKey().'-'.$i),
                'clinicalStatus' => $this->concept('http://terminology.hl7.org/CodeSystem/condition-clinical', 'active'),
                'category' => [$this->concept('http://terminology.hl7.org/CodeSystem/condition-category', 'problem-list-item')],
                'code' => ['text' => $condition],
                'subject' => ['reference' => $this->patientRef],
            ]);
        }
    }

    private function addConsultations(Patient $patient, CarbonInterface $since): void
    {
        $consultations = Consultation::query()
            ->where('patient_id', $patient->getKey())
            ->where('consultation_date', '>=', $since)
            ->orderByDesc('consultation_date')
            ->limit(20)
            ->get(['consultation_id', 'consultation_date', 'consultation_status', 'chief_complaint', 'diagnosis']);

        foreach ($consultations as $c) {
            $encounterId = $this->id('encounter', $c->consultation_id);

            $this->add(array_filter([
                'resourceType' => 'Encounter',
                'id' => $encounterId,
                'status' => $c->consultation_status === 'completed' ? 'finished' : 'in-progress',
                'class' => ['system' => 'http://terminology.hl7.org/CodeSystem/v3-ActCode', 'code' => 'AMB', 'display' => 'ambulatory'],
                'subject' => ['reference' => $this->patientRef],
                'period' => ['start' => $this->dateTime($c->consultation_date)],
                'reasonCode' => filled($c->chief_complaint) ? [['text' => $this->clip($c->chief_complaint)]] : null,
                'serviceProvider' => ['reference' => $this->orgRef],
            ]));

            if (filled($c->diagnosis)) {
                $this->add([
                    'resourceType' => 'Condition',
                    'id' => $this->id('condition', 'dx-'.$c->consultation_id),
                    'category' => [$this->concept('http://terminology.hl7.org/CodeSystem/condition-category', 'encounter-diagnosis')],
                    'code' => ['text' => $this->clip($c->diagnosis)],
                    'subject' => ['reference' => $this->patientRef],
                    'encounter' => ['reference' => 'Encounter/'.$encounterId],
                    'recordedDate' => $this->dateTime($c->consultation_date),
                ]);
            }
        }
    }

    private function addMedications(Patient $patient, CarbonInterface $since): void
    {
        $prescriptions = Prescription::query()
            ->with('items.medication')
            ->where('patient_id', $patient->getKey())
            ->where(fn ($q) => $q->where('is_voided', false)->orWhereNull('is_voided'))
            ->where('prescription_date', '>=', $since->toDateString())
            ->orderByDesc('prescription_date')
            ->limit(20)
            ->get();

        foreach ($prescriptions as $p) {
            foreach ($p->items as $item) {
                $name = trim(($item->medication?->medication_name ?? '').' '.($item->medication?->strength ?? ''));
                if ($name === '') {
                    continue;
                }

                $dosage = implode(', ', array_filter([$item->dosage, $item->frequency, $item->duration ? 'for '.$item->duration : null]));

                $this->add(array_filter([
                    'resourceType' => 'MedicationRequest',
                    'id' => $this->id('medreq', $item->item_id),
                    'status' => in_array($p->status, ['cancelled', 'voided'], true) ? 'cancelled' : 'active',
                    'intent' => 'order',
                    'medicationCodeableConcept' => ['text' => $name],
                    'subject' => ['reference' => $this->patientRef],
                    'authoredOn' => $this->date($p->prescription_date),
                    'dosageInstruction' => $dosage !== '' ? [['text' => $dosage]] : null,
                ]));
            }
        }
    }

    private function addLabResults(Patient $patient, CarbonInterface $since): void
    {
        $requests = LabTestRequest::query()
            ->with('testType')
            ->where('patient_id', $patient->getKey())
            ->whereIn('status', ['verified', 'completed'])
            ->where(fn ($q) => $q->where('completed_at', '>=', $since)->orWhere(fn ($q) => $q->whereNull('completed_at')->where('request_date', '>=', $since)))
            ->orderByDesc('completed_at')
            ->limit(20)
            ->get();

        foreach ($requests as $r) {
            $value = $this->formatLabResults($r->results);

            $this->add(array_filter([
                'resourceType' => 'Observation',
                'id' => $this->id('lab', $r->request_id),
                'status' => $r->status === 'verified' ? 'final' : 'preliminary',
                'category' => [$this->concept('http://terminology.hl7.org/CodeSystem/observation-category', 'laboratory')],
                'code' => ['text' => $r->testType?->test_name ?? 'Laboratory test'],
                'subject' => ['reference' => $this->patientRef],
                'effectiveDateTime' => $this->dateTime($r->completed_at ?? $r->request_date),
                'valueString' => $value !== '' ? $value : null,
                'referenceRange' => filled($r->testType?->normal_range) ? [['text' => $r->testType->normal_range]] : null,
            ]));
        }
    }

    private function addVitals(Patient $patient): void
    {
        $vitals = Vital::query()
            ->where('patient_id', $patient->getKey())
            ->where(fn ($q) => $q->where('is_voided', false)->orWhereNull('is_voided'))
            ->orderByDesc('measured_at')
            ->limit(5)
            ->get();

        foreach ($vitals as $v) {
            $components = [];

            if (preg_match('/^\s*(\d{2,3})\s*\/\s*(\d{2,3})\s*$/', (string) $v->blood_pressure, $bp)) {
                $components[] = $this->component('8480-6', 'Systolic blood pressure', (float) $bp[1], 'mm[Hg]');
                $components[] = $this->component('8462-4', 'Diastolic blood pressure', (float) $bp[2], 'mm[Hg]');
            }

            foreach (self::VITALS as $column => [$code, $display, $unit]) {
                if ($v->{$column} !== null && $v->{$column} !== '') {
                    $components[] = $this->component($code, $display, (float) $v->{$column}, $unit);
                }
            }

            if ($components === []) {
                continue;
            }

            $this->add([
                'resourceType' => 'Observation',
                'id' => $this->id('vitals', $v->vital_id),
                'status' => 'final',
                'category' => [$this->concept('http://terminology.hl7.org/CodeSystem/observation-category', 'vital-signs')],
                'code' => ['coding' => [['system' => self::LOINC, 'code' => '85353-1', 'display' => 'Vital signs panel']], 'text' => 'Vital signs'],
                'subject' => ['reference' => $this->patientRef],
                'effectiveDateTime' => $this->dateTime($v->measured_at),
                'component' => $components,
            ]);
        }
    }

    /** Lab results JSON ({lab_results, observations, conclusions} or flat) → one line. */
    private function formatLabResults(mixed $results): string
    {
        if (is_string($results)) {
            return $this->clip($results);
        }
        if (! is_array($results)) {
            return '';
        }

        $parts = [];
        $values = $results['lab_results'] ?? (isset($results['observations']) || isset($results['conclusions']) || isset($results['general']) ? null : $results);

        if (is_array($values)) {
            foreach ($values as $label => $value) {
                if (is_scalar($value) && $value !== '') {
                    $parts[] = (is_string($label) ? str_replace('_', ' ', $label).': ' : '').$value;
                }
            }
        } elseif (is_string($values) && $values !== '') {
            $parts[] = $values;
        }

        foreach (['conclusions' => 'Conclusion', 'general' => null] as $key => $prefix) {
            if (is_string($results[$key] ?? null) && $results[$key] !== '') {
                $parts[] = ($prefix ? $prefix.': ' : '').$results[$key];
            }
        }

        return $this->clip(implode('; ', $parts));
    }

    private function component(string $code, string $display, float $value, string $unit): array
    {
        return [
            'code' => ['coding' => [['system' => self::LOINC, 'code' => $code, 'display' => $display]], 'text' => $display],
            'valueQuantity' => ['value' => $value, 'unit' => $unit, 'system' => 'http://unitsofmeasure.org', 'code' => $unit],
        ];
    }

    private function concept(string $system, string $code): array
    {
        return ['coding' => [['system' => $system, 'code' => $code]]];
    }

    private function add(array $resource): void
    {
        $this->entries[] = $resource;
    }

    private function id(string $kind, int|string $localId): string
    {
        return $this->facilityId.'-'.$kind.'-'.$localId;
    }

    /** @return list<string> */
    private function splitList(?string $text): array
    {
        return array_values(array_filter(array_map(
            fn ($s) => $this->clip(trim($s)),
            preg_split('/[,;\n]+/', (string) $text) ?: []
        )));
    }

    private function clip(string $text, int $max = 500): string
    {
        $text = trim(preg_replace('/\s+/', ' ', strip_tags($text)) ?? '');

        return mb_strlen($text) > $max ? mb_substr($text, 0, $max - 1).'…' : $text;
    }

    private function date(mixed $value): ?string
    {
        return $value ? Carbon::parse($value)->toDateString() : null;
    }

    private function dateTime(mixed $value): ?string
    {
        return $value ? Carbon::parse($value)->toIso8601String() : null;
    }
}
