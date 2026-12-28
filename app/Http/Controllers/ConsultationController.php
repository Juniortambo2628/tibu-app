<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreConsultationRequest;
use App\Http\Requests\UpdateConsultationRequest;
use App\Http\Resources\ConsultationResource;
use App\Models\Appointment;
use App\Models\Consultation;
use App\Models\Invoice;
use App\Models\LabTestType;
use App\Models\MedicalProcedure;
use App\Models\Medication;
use App\Models\Patient;
use App\Models\Prescription;
use App\Models\Setting;
use App\Models\Staff;
use App\Models\User;
use App\Models\Vital;
use App\Services\ActivityLogger;
use App\Services\ConsultationInvoiceService;
use App\Services\PaymentService;
use App\Services\PrescriptionService;
use App\Support\ParityValue;
use App\Support\PatientId;
use App\Support\Permissions;
use App\Support\SafeError;
use App\Traits\HasBulkActions;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class ConsultationController extends Controller
{
    use HasBulkActions;

    private const KEPT = 'Only an unfinished consultation with nothing recorded against it can be deleted.';

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        $user = Auth::user();
        $query = Consultation::with([
            'patient.user',
            'doctor.user',
            'prescriptions',
            'labTestRequests.testType',
        ]);

        if ($user && $user->role === 'patient') {
            Patient::limitToOwn($query, $user);
        } elseif ($user && $user->hasPermissionTo(Permissions::MANAGE_CONSULTATIONS)) {
            // Staff with consultation-management privileges can review in-progress work across doctors.
            // Patients remain scoped to their own records; doctors/nurses/admins should not be limited to
            // only the staff member they are assigned to when resuming or handover work.
        }

        if ($request->has('quick_filter') && $request->quick_filter) {
            switch ($request->quick_filter) {
                case 'in_progress':
                    $query->where('consultation_status', 'in_progress');
                    break;
                case 'completed':
                    $query->where('consultation_status', 'completed');
                    break;
                case 'walk_in':
                    $query->where('is_walk_in', true);
                    break;
            }
        }

        $consultations = $query
            ->searchByPatientOrDiagnosis($request->search)
            ->forDoctor($request->doctor_id)
            ->when($request->patient_id, fn ($q) => $q->where('patient_id', $request->patient_id))
            ->orderBy('consultation_date', 'desc')
            ->paginate(15)
            ->withQueryString();

        // Patients see totals of their own records, staff the facility's.
        $totals = fn () => Consultation::query()->when($user?->role === 'patient', fn ($q) => Patient::limitToOwn($q, $user));
        $stats = [
            'total' => $totals()->count(),
            'in_progress' => $totals()->where('consultation_status', 'in_progress')->count(),
            'completed' => $totals()->where('consultation_status', 'completed')->count(),
            'today' => $totals()->whereDate('consultation_date', today())->count(),
        ];

        return Inertia::render('Consultations/Index', [
            'consultations' => ConsultationResource::collection($consultations),
            'drafts' => ConsultationResource::collection($this->getActiveDrafts()),
            'filters' => $request->only(['search', 'doctor_id', 'patient_id', 'quick_filter']),
            'stats' => $stats,
        ]);
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create(Request $request)
    {
        $appointmentId = $request->query('appointment_id');
        $patientId = $request->query('patient_id');

        // Auto-redirect if an active draft already exists for this patient/appointment to prevent duplication
        if ($appointmentId || $patientId) {
            $existingDraft = Consultation::where('consultation_status', 'in_progress')
                ->when($appointmentId, function ($q) use ($appointmentId) {
                    return $q->where('appointment_id', $appointmentId);
                })
                ->when($patientId && ! $appointmentId, function ($q) use ($patientId) {
                    return $q->where('patient_id', $patientId);
                })
                ->first();

            if ($existingDraft) {
                return redirect()->route('consultations.edit', $existingDraft->consultation_id)
                    ->with('info', 'Redirected to resume active assessment draft.');
            }
        }

        $appointment = null;
        $patient = null;
        $doctorId = null;

        if ($appointmentId) {
            $appointment = Appointment::with('patient.user')->find($appointmentId);
            if ($appointment) {
                $patient = $appointment->patient;
                $patientId = $appointment->patient_id;
                $doctorId = $appointment->doctor_id;
            }
        } elseif ($patientId) {
            $patient = Patient::with('user')->find($patientId);
        }

        // If no doctor from appointment, and current user is a doctor, prefill with current user
        if (! $doctorId && Auth::user()->role === 'doctor') {
            $staff = Staff::where('user_id', Auth::id())->first();
            if ($staff) {
                $doctorId = $staff->staff_id;
            }
        }

        $latestVitals = null;
        $latestHeight = null;
        $historyPrefill = null;
        $patientClinical = null;

        if ($patientId) {
            $latestVitals = Vital::where('patient_id', $patientId)
                ->where('measured_at', '>=', now()->subHours(24))
                ->latest('measured_at')
                ->first();

            // For returning patients, get height from the most recent record ever
            $latestHeight = Vital::where('patient_id', $patientId)
                ->whereNotNull('height')
                ->latest('measured_at')
                ->value('height');

            $previousConsultation = Consultation::latestHistoryForPatient((int) $patientId);
            if ($previousConsultation) {
                $historyPrefill = $previousConsultation->toHistoryPrefill();
                $historyPrefill['source_consultation_id'] = $previousConsultation->consultation_id;
                $historyPrefill['source_consultation_date'] = $previousConsultation->consultation_date?->format('Y-m-d');
            }

            if ($patient) {
                $patientClinical = [
                    'allergies' => $patient->allergies,
                    'chronic_diseases' => $patient->chronic_diseases,
                ];
            }
        }

        return Inertia::render('Consultations/Create', [
            'appointment_id' => $appointmentId,
            'preselected_patient_id' => $patientId,
            'preselected_patient_label' => PatientId::fromPatient($patient) ?: null,
            'preselected_patient_gender' => $patient ? $patient->user->gender : null,
            'preselected_doctor_id' => $doctorId,
            'latest_height' => $latestHeight,
            'priority' => $request->query('priority', 'normal'),
            // Link doctors to users for the dropdown
            'doctors' => Staff::whereHas('user.roleRelation', function ($query) {
                $query->where('role_name', 'doctor');
            })->with('user')->get()->map(function ($s) {
                return [
                    'value' => $s->staff_id,
                    'label' => 'Dr. '.($s->user->last_name ?? 'Unknown'),
                ];
            }),
            'drafts' => ConsultationResource::collection($this->getActiveDrafts()),
            'appointment' => $appointment,
            'medical_procedures' => MedicalProcedure::where('is_active', true)->orderBy('name')->get(),
            'lab_test_types' => LabTestType::labTests()->active()->orderBy('category')->orderBy('test_name')->get(),
            'procedure_services' => LabTestType::services()->active()->orderBy('category')->orderBy('test_name')->get(),
            'latest_vitals' => $latestVitals,
            'history_prefill' => $historyPrefill,
            'patient_clinical' => $patientClinical,
        ]);
    }

    /**
     * A new consultation, or the empty one that check-in opened for the same
     * appointment. An appointment has one consultation.
     *
     * @throws ValidationException
     */
    private function openConsultation(array $data): Consultation
    {
        if (! empty($data['appointment_id'])) {
            Appointment::whereKey($data['appointment_id'])->lockForUpdate()->first();
            $existing = Consultation::where('appointment_id', $data['appointment_id'])->oldest('consultation_id')->lockForUpdate()->first();

            // Saving a consultation always fills in the diagnosis, if only with ''.
            if ($existing && ($existing->diagnosis !== null || $existing->invoices()->withVoided()->exists())) {
                throw ValidationException::withMessages([
                    'appointment_id' => 'This appointment already has a consultation. Open that one to add to it.',
                ]);
            }
            if ($existing) {
                $existing->update($data);

                return $existing;
            }
        }

        return Consultation::create($data);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(StoreConsultationRequest $request)
    {
        DB::beginTransaction();
        try {
            $data = $request->validated();

            // Ensure non-null values for text fields that might be NOT NULL in DB
            $data['diagnosis'] = $data['diagnosis'] ?? '';
            $data['treatment_plan'] = $data['treatment_plan'] ?? '';
            $data['follow_up_instructions'] = $data['follow_up_instructions'] ?? '';
            $data['notes'] = $data['notes'] ?? '';

            // Normalise `parity` to whatever the live column can hold.
            // Production (2026-08-01) had `parity` as int; doctors paste
            // notes like "Para 0+0", "G1P0", "1+0" — none of which fit a
            // numeric column, causing error 1366 and a rolled-back
            // transaction. `ParityValue::normaliseForColumn` inspects the
            // schema and returns an integer (parsed from the leading digits
            // of the free-form value) when the column is numeric, or a
            // trimmed string when it is text. Returns null only when the
            // input is empty or the column is missing.
            $data['parity'] = ParityValue::normaliseForColumn($data['parity'] ?? null);

            // Map 'status' to 'consultation_status' if specific name used in legacy
            $data['consultation_status'] = $data['status'];
            $data['created_by'] = Auth::id();

            // Handle walk-in logic
            $data['is_walk_in'] = $request->boolean('is_walk_in');
            if ($data['is_walk_in']) {
                $data['appointment_id'] = null;
            }

            $consultation = $this->openConsultation($data);

            ConsultationInvoiceService::createForConsultation($data, $consultation->consultation_id);

            // Update appointment status if linked
            if (! empty($data['appointment_id'])) {
                Appointment::where('appointment_id', $data['appointment_id'])
                    ->update(['status' => 'completed']);
            }

            DB::commit();

        } catch (ValidationException $e) {
            DB::rollBack();

            throw $e;
        } catch (\Exception $e) {
            DB::rollBack();

            Log::error('Consultation store failed', [
                'user_id' => Auth::id(),
                ...SafeError::context($e),
            ]);

            return back()->withErrors(['error' => 'Failed to create consultation: '.SafeError::message($e)]);
        }

        ActivityLogger::log(
            'consultations',
            'Consultation '.($data['consultation_status'] === 'in_progress' ? 'started' : 'concluded').' for '.($consultation->patient->user->full_name ?? 'Patient'),
            ['consultation_id' => $consultation->consultation_id, 'status' => $data['consultation_status']],
            Auth::user(),
            $consultation,
            [$consultation->patient->user_id, 1]
        );

        if ($data['consultation_status'] === 'in_progress') {
            return redirect()->route('consultations.edit', $consultation->consultation_id)
                ->with('success', 'Consultation saved progressively. Labs requested and invoice generated.');
        }

        return redirect()->route('dashboard')->with('success', 'Consultation completed successfully.');
    }

    /**
     * Display the specified resource.
     */
    public function show($id)
    {
        $consultation = Consultation::with([
            'patient.user',
            'doctor.user',
            'appointment',
            'prescriptions.items.medication',
            'labTestRequests.testType',
            'labTestRequests.assignedTo',
            'invoices.items',
            'invoices.payments',
            'followUps',
        ])->findOrFail($id);

        $this->requireStaffOrOwnPatient(
            $consultation->patient_id,
            Permissions::MANAGE_CONSULTATIONS
        );

        return Inertia::render('Consultations/View', [
            'consultation' => ConsultationResource::make($consultation),
        ]);
    }

    public function print($id)
    {
        $consultation = Consultation::with(['patient.user', 'doctor.user'])
            ->findOrFail($id);

        $this->requireStaffOrOwnPatient(
            $consultation->patient_id,
            Permissions::MANAGE_CONSULTATIONS
        );

        $settings = Setting::clinicContactSettings();

        return Inertia::render('Consultations/Print', [
            'consultation' => ConsultationResource::make($consultation),
            'clinic_settings' => $settings,
        ]);
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit($id)
    {
        $user = Auth::user();
        if ($user && in_array($user->role, ['receptionist', 'lab_technician', 'patient'])) {
            abort(403, 'Unauthorized editing of consultation records.');
        }

        $consultation = Consultation::with([
            'patient.user',
            'labTestRequests.testType',
            'labTestRequests.assignedTo',
            'prescriptions.items.medication',
            'invoices.items',
        ])->findOrFail($id);

        return Inertia::render('Consultations/Edit', [
            'consultation' => ConsultationResource::make($consultation),
            'patients' => Patient::with('user')->get()->map(function ($p) {
                return [
                    'value' => $p->patient_id,
                    'label' => $p->user->first_name.' '.$p->user->last_name,
                ];
            }),
            'doctors' => Staff::whereHas('user.roleRelation', function ($query) {
                $query->where('role_name', 'doctor');
            })->with('user')->get()->map(function ($s) {
                return [
                    'value' => $s->staff_id,
                    'label' => 'Dr. '.($s->user->last_name ?? 'Unknown'),
                ];
            }),
            'drafts' => ConsultationResource::collection($this->getActiveDrafts()),
            'medical_procedures' => MedicalProcedure::where('is_active', true)->orderBy('name')->get(),
            'medications' => Medication::orderBy('medication_name')->get(),
            'lab_test_types' => LabTestType::labTests()->active()->orderBy('category')->orderBy('test_name')->get(),
            'procedure_services' => LabTestType::services()->active()->orderBy('category')->orderBy('test_name')->get(),
        ]);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(UpdateConsultationRequest $request, $id)
    {
        $user = Auth::user();
        if ($user && in_array($user->role, ['receptionist', 'lab_technician', 'patient'])) {
            abort(403, 'Unauthorized editing of consultation records.');
        }

        $consultation = Consultation::findOrFail($id);
        $data = $request->validated();

        // Ensure non-null values for text fields that might be NOT NULL in DB
        $data['diagnosis'] = $data['diagnosis'] ?? '';
        $data['treatment_plan'] = $data['treatment_plan'] ?? '';
        $data['follow_up_instructions'] = $data['follow_up_instructions'] ?? '';
        $data['notes'] = $data['notes'] ?? '';

        $data['parity'] = ParityValue::normaliseForColumn($data['parity'] ?? null);

        // Map status to consultation_status
        if (isset($data['status'])) {
            $data['consultation_status'] = $data['status'];
        }

        DB::beginTransaction();
        try {
            // Locked, so saving twice at once can't bill the visit twice.
            $consultation = Consultation::lockForUpdate()->findOrFail($id);
            $wasOpen = $consultation->consultation_status === 'in_progress';
            $consultation->update($data);

            // The visit's own invoice, not one a prescription made for itself.
            $invoices = Invoice::withVoided()
                ->where('consultation_id', $consultation->consultation_id)
                ->where(fn ($q) => $q->whereNull('notes')->orWhere('notes', 'not like', PrescriptionService::INVOICE_NOTE.'%'))
                ->orderBy('invoice_id')
                ->get();
            $invoice = $invoices->firstWhere('is_voided', false);
            $items = [...$data, 'patient_id' => $consultation->patient_id];

            if ($invoice) {
                // Process any NEW items added during this edit session
                ConsultationInvoiceService::addNewItemsToExisting($invoice, $items, $consultation->consultation_id);
                PaymentService::syncAfterChange($invoice->refresh());
            } elseif ($wasOpen && $invoices->isEmpty()) {
                // A visit opened at check-in is billed the first time it is saved.
                $invoice = ConsultationInvoiceService::createForConsultation($items, $consultation->consultation_id);
            }

            $short = [];
            if (! empty($data['requested_prescriptions'])) {
                $short = PrescriptionService::shortagesFor(PrescriptionService::create([
                    'consultation_id' => $consultation->consultation_id,
                    'patient_id' => $consultation->patient_id,
                    'prescription_date' => now(),
                    'notes' => 'Prescribed during consultation edit',
                    'items' => $data['requested_prescriptions'],
                ], $invoice));
            }
            $stockNote = $short === [] ? null : 'Not enough in stock yet: '.PrescriptionService::describe($short).'.';

            $status = $data['consultation_status'] ?? $consultation->consultation_status;

            $patientUser = $consultation->patient->user ?? null;
            $patientUserId = $patientUser->user_id ?? null;
            ActivityLogger::log(
                'consultations',
                'Consultation '.($status === 'in_progress' ? 'updated' : 'concluded').' for '.($patientUser->full_name ?? 'Patient'),
                ['consultation_id' => $consultation->consultation_id, 'status' => $status],
                Auth::user(),
                $consultation,
                [$patientUserId, 1]
            );

            DB::commit();

            if ($status === 'in_progress') {
                return redirect()->back()->with('success', 'Progress saved successfully.')->with('info', $stockNote);
            }

            return redirect()->route('dashboard')->with('success', 'Consultation concluded successfully.')->with('info', $stockNote);
        } catch (\Exception $e) {
            DB::rollBack();

            Log::error('Consultation update failed', [
                'consultation_id' => $id,
                'user_id' => Auth::id(),
                ...SafeError::context($e),
            ]);

            return back()->withErrors(['error' => 'Failed to update consultation: '.SafeError::message($e)]);
        }
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy($id)
    {
        $consultation = Consultation::findOrFail($id);

        if (! $consultation->mayBeRemoved()) {
            return back()->with('error', self::KEPT);
        }

        $consultation->delete();

        return redirect()->route('consultations.index')->with('success', 'Consultation deleted successfully.');
    }

    /**
     * Get active in-progress drafts for the current user context.
     */
    private function getActiveDrafts()
    {
        $user = Auth::user();

        return Consultation::with(['patient.user', 'doctor.user'])
            ->where('consultation_status', 'in_progress')
            ->when($user && $user->role === 'patient', function ($q) use ($user) {
                return Patient::limitToOwn($q, $user);
            })
            ->when($user && $user->role !== 'patient' && ! $user->hasPermissionTo(Permissions::MANAGE_CONSULTATIONS), function ($q) use ($user) {
                return $q->where(function ($scope) use ($user) {
                    $scope->where('created_by', $user->user_id)
                        ->orWhereHas('doctor', function ($doctorQuery) use ($user) {
                            $staff = Staff::where('user_id', $user->user_id)->first();
                            $doctorQuery->where('staff_id', $staff?->staff_id);
                        });
                });
            })
            ->latest()
            ->get();
    }

    /**
     * Handle bulk actions on consultations.
     */
    protected function bulkActionMap(): array
    {
        return [
            'mark_complete' => function (array $ids, int $count) {
                $this->bulkUpdate(Consultation::class, 'consultation_id', ['consultation_status' => 'completed'], $ids);

                return redirect()->back()->with('success', "{$count} consultation(s) marked as complete.");
            },
            'delete' => fn (array $ids) => $this->bulkRemove(
                Consultation::class, $ids, fn (Consultation $item) => $item->mayBeRemoved(), 'consultation', self::KEPT
            ),
            'export' => function (array $ids, int $count) {
                return redirect()->back()->with('success', "{$count} records flagged for export.");
            },
        ];
    }
}
