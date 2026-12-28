<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Models\Activity;
use App\Models\Appointment;
use App\Models\Consultation;
use App\Models\FollowUp;
use App\Models\Invoice;
use App\Models\LabSample;
use App\Models\LabTestRequest;
use App\Models\Patient;
use App\Models\Payment;
use App\Models\Prescription;
use App\Models\RadiologyRequest;
use App\Models\TelehealthConsent;
use App\Models\User;
use App\Models\Vital;
use Closure;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

/**
 * Notes in the audit log who opened, printed or exported a patient's record.
 * People opening their own record are not noted, nor are lists and searches.
 *
 * A new page about one record belongs in RECORDS (or in the "not a patient's
 * record" list of AuditLogTest, which fails until it is in one of them).
 */
class RecordAccess
{
    /** Route name => [the record in its address, what was opened]. */
    public const RECORDS = [
        'patients.show' => [Patient::class, 'Patient record'],
        'patients.edit' => [Patient::class, 'Patient profile'],
        'patients.shared-records' => [Patient::class, 'Records from other facilities'],
        'patients.latest-vitals' => [Patient::class, 'Latest vitals'],
        'appointments.show' => [Appointment::class, 'Appointment'],
        'appointments.telehealth-receipt' => [Appointment::class, 'Telehealth payment receipt'],
        'consultations.show' => [Consultation::class, 'Consultation'],
        'consultations.print' => [Consultation::class, 'Consultation (print)'],
        'consultations.edit' => [Consultation::class, 'Consultation (edit)'],
        'vitals.edit' => [Vital::class, 'Vitals'],
        'prescriptions.show' => [Prescription::class, 'Prescription'],
        'prescriptions.print' => [Prescription::class, 'Prescription (print)'],
        'prescriptions.edit' => [Prescription::class, 'Prescription (edit)'],
        'lab.show' => [LabTestRequest::class, 'Lab request'],
        'lab.print' => [LabTestRequest::class, 'Lab request (print)'],
        'lab.results.show' => [LabTestRequest::class, 'Lab result'],
        'lab.results.download' => [LabTestRequest::class, 'Lab result (download)'],
        'lab.samples.show' => [LabSample::class, 'Lab sample'],
        'radiology.show' => [RadiologyRequest::class, 'Radiology request'],
        'radiology.edit' => [RadiologyRequest::class, 'Radiology request (edit)'],
        'invoices.show' => [Invoice::class, 'Invoice'],
        'invoices.print' => [Invoice::class, 'Invoice (print)'],
        'invoices.pdf' => [Invoice::class, 'Invoice (PDF)'],
        'payments.show' => [Payment::class, 'Payment'],
        'payments.print' => [Payment::class, 'Payment (print)'],
        'api.payments.show' => [Payment::class, 'Payment (API)'],
        'follow-ups.show' => [FollowUp::class, 'Follow-up'],
        'follow-ups.edit' => [FollowUp::class, 'Follow-up (edit)'],
        'api.follow-ups.show' => [FollowUp::class, 'Follow-up (API)'],
        'telehealth.admin.show' => [TelehealthConsent::class, 'Telehealth consent'],
        'users.show' => [User::class, 'User account'],
        'users.edit' => [User::class, 'User account (edit)'],
    ];

    /** Forms that open filled in from a record named in the query string. */
    public const PREFILLED = [
        'consultations.create' => 'New consultation, with history',
        'invoices.create' => 'New invoice, from a consultation',
        'follow-ups.create' => 'New follow-up, from a consultation',
        'payments.create' => 'New payment, from an invoice',
    ];

    private const QUERY = [
        'appointment_id' => Appointment::class,
        'consultation_id' => Consultation::class,
        'invoice_id' => Invoice::class,
        'patient_id' => Patient::class,
    ];

    /** Files that take many records out of the system at once. */
    public const EXPORTS = [
        'patients.export' => 'Patient list',
        'patients.print-cards' => 'Patient cards',
        'invoices.export.csv' => 'Invoices',
        'payments.export.csv' => 'Payments',
        'reports.export' => 'Report',
    ];

    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        if ($request->isMethod('GET') && $response->getStatusCode() === 200 && $request->user() instanceof User) {
            try {
                $this->record($request, $request->user());
            } catch (Throwable $e) {
                // Someone treating a patient must not be stopped by the log.
                report($e);
            }
        }

        return $response;
    }

    private function record(Request $request, User $user): void
    {
        $name = (string) $request->route()?->getName();

        if (isset(self::EXPORTS[$name])) {
            $filters = array_filter($request->query(), fn ($value) => is_scalar($value) && $value !== '');
            activity()->causedBy($user)->event(Activity::EXPORTED)->withProperties(['filters' => $filters])
                ->log(self::EXPORTS[$name].' exported');

            return;
        }

        [$record, $what] = $this->opened($request, $name);
        if ($record === null) {
            return;
        }

        $patientId = Activity::patientOf($record);
        if ($patientId === null || Patient::whereKey($patientId)->where('user_id', $user->user_id)->exists()) {
            return;
        }

        activity()->causedBy($user)->performedOn($record)->event(Activity::VIEWED)
            ->log("{$what} #{$record->getKey()} opened");
    }

    /** @return array{0: Model|null, 1: string} */
    private function opened(Request $request, string $name): array
    {
        if (isset(self::RECORDS[$name])) {
            [$model, $what] = self::RECORDS[$name];
            // The facility is the first part of every address.
            $key = collect($request->route()->parameters())->except('tenant')->first();

            return [$key instanceof $model ? $key : $model::query()->withoutGlobalScopes()->find($key), $what];
        }

        if (isset(self::PREFILLED[$name])) {
            foreach (self::QUERY as $parameter => $model) {
                if ($request->filled($parameter)) {
                    return [$model::query()->withoutGlobalScopes()->find((int) $request->query($parameter)), self::PREFILLED[$name]];
                }
            }
        }

        return [null, ''];
    }
}
