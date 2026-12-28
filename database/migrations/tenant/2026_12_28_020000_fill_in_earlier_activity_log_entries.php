<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/** Earlier entries get their patient and person, where those still exist. */
return new class extends Migration
{
    /** Records that were logged before: model => [table with patient_id, key]. */
    private const RECORDS = [
        'Appointment' => ['appointments', 'appointment_id'],
        'Consultation' => ['consultations', 'consultation_id'],
        'Invoice' => ['invoices', 'invoice_id'],
        'LabTestRequest' => ['lab_test_requests', 'request_id'],
        'Patient' => ['patients', 'patient_id'],
        'Prescription' => ['prescriptions', 'prescription_id'],
        'RadiologyRequest' => ['radiology_requests', 'request_id'],
        'TelehealthConsent' => ['telehealth_consents', 'id'],
        'User' => ['patients', 'user_id'],
        'Vital' => ['vital_signs', 'vital_id'],
    ];

    /** Fields entries leave out. */
    private const LEFT_OUT = ['password', 'last_login', 'telehealth_payment_token'];

    public function up(): void
    {
        DB::table('activity_log')->join('users', 'users.user_id', '=', 'activity_log.causer_id')
            ->where('causer_type', 'App\Models\User')
            ->update(['causer_name' => DB::raw("TRIM(CONCAT(COALESCE(first_name, ''), ' ', COALESCE(last_name, '')))")]);

        foreach (self::RECORDS as $model => [$table, $key]) {
            DB::table('activity_log')->join($table, "{$table}.{$key}", '=', 'activity_log.subject_id')
                ->where('subject_type', "App\\Models\\{$model}")
                ->update(['activity_log.patient_id' => DB::raw("`{$table}`.`patient_id`")]);
        }

        DB::table('activity_log')->whereIn('subject_type', ['App\Models\User', 'App\Models\Appointment'])
            ->select('id', 'properties')->orderBy('id')
            ->chunkById(200, function ($rows) {
                foreach ($rows as $row) {
                    $before = json_decode((string) $row->properties, true);
                    $after = $before;
                    foreach (self::LEFT_OUT as $field) {
                        unset($after['attributes'][$field], $after['old'][$field]);
                    }
                    if ($after !== $before) {
                        DB::table('activity_log')->where('id', $row->id)->update(['properties' => json_encode($after)]);
                    }
                }
            });
    }
};
