<?php

namespace App\Http\Controllers;

use App\Http\Requests\StorePrescriptionRequest;
use App\Http\Requests\VoidRequest;
use App\Http\Resources\PrescriptionResource;
use App\Models\Patient;
use App\Models\Prescription;
use App\Models\Setting;
use App\Services\PrescriptionService;
use App\Support\PatientId;
use App\Support\Permissions;
use App\Support\SafeError;
use App\Traits\HasBulkActions;
use DomainException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;

class PrescriptionController extends Controller
{
    use HasBulkActions;

    public function index(Request $request)
    {
        $user = Auth::user();
        $query = Prescription::with(['patient.user', 'doctor', 'items.medication']);

        if ($user && $user->role === 'patient') {
            Patient::limitToOwn($query, $user);
        } elseif ($user && $user->role === 'doctor') {
            $query->where('prescribed_by', $user->user_id);
        }

        if ($request->has('consultation_id')) {
            $query->where('consultation_id', $request->consultation_id);
        }

        if ($request->has('quick_filter') && $request->quick_filter) {
            switch ($request->quick_filter) {
                case 'today':
                    $query->whereDate('prescription_date', today());
                    break;
                case 'pending':
                    $query->where('status', 'pending');
                    break;
                case 'dispensed':
                    $query->where('status', 'dispensed');
                    break;
            }
        }

        $prescriptions = $query
            ->searchByPatientName($request->search)
            ->status($request->status)
            ->latest()
            ->paginate(15)
            ->withQueryString();

        // Patients see totals of their own records, staff the facility's.
        $totals = fn () => Prescription::query()->when($user?->role === 'patient', fn ($q) => Patient::limitToOwn($q, $user));
        $stats = [
            'total' => $totals()->count(),
            'pending' => $totals()->where('status', 'pending')->count(),
            'dispensed' => $totals()->where('status', 'dispensed')->count(),
            'today' => $totals()->whereDate('prescription_date', today())->count(),
        ];

        return Inertia::render('Prescriptions/Index', [
            'prescriptions' => PrescriptionResource::collection($prescriptions),
            'filters' => $request->only(['search', 'status', 'quick_filter']),
            'stats' => $stats,
        ]);
    }

    public function create(Request $request)
    {
        $patientId = $request->query('patient_id');
        $consultationId = $request->query('consultation_id');
        $patient = $patientId ? Patient::with('user')->find($patientId) : null;

        return Inertia::render('Prescriptions/Create', [
            'preselected_patient_id' => $patientId,
            'preselected_patient_label' => PatientId::fromPatient($patient) ?: null,
            'consultation_id' => $consultationId,
        ]);
    }

    public function store(StorePrescriptionRequest $request)
    {
        try {
            $prescription = PrescriptionService::create($request->validated());
            $short = PrescriptionService::shortagesFor($prescription);

            return redirect()->route('prescriptions.index')
                ->with('success', 'Prescription created successfully.')
                ->with('info', $short === [] ? null : 'Not enough in stock yet: '.PrescriptionService::describe($short).'.');
        } catch (\Exception $e) {
            return back()->withErrors(['error' => 'Failed to process prescription: '.SafeError::message($e)]);
        }
    }

    public function show($id)
    {
        $prescription = Prescription::with(['patient.user', 'items.medication', 'doctor'])->findOrFail($id);

        $this->requireStaffOrOwnPatient(
            $prescription->patient_id,
            Permissions::MANAGE_PRESCRIPTIONS,
            Permissions::MANAGE_PHARMACY
        );

        return Inertia::render('Prescriptions/Show', [
            'prescription' => PrescriptionResource::make($prescription),
            'shortages' => Auth::user()->role === 'patient' ? [] : PrescriptionService::shortagesFor($prescription),
        ]);
    }

    public function print($id)
    {
        $prescription = Prescription::with(['patient.user', 'items.medication', 'doctor'])->findOrFail($id);

        $this->requireStaffOrOwnPatient(
            $prescription->patient_id,
            Permissions::MANAGE_PRESCRIPTIONS,
            Permissions::MANAGE_PHARMACY
        );

        $settings = Setting::clinicContactSettings();

        return Inertia::render('Prescriptions/Print', [
            'prescription' => PrescriptionResource::make($prescription),
            'clinic_settings' => $settings,
        ]);
    }

    public function dispense(Request $request, $id)
    {
        $prescription = Prescription::findOrFail($id);

        if ($prescription->status !== 'pending') {
            return back()->withErrors(['error' => 'Prescription is already dispensed or cancelled.']);
        }

        try {
            PrescriptionService::dispense($prescription, $request->boolean('partly'));
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage())->withErrors(['error' => $e->getMessage()]);
        }

        return back()->with('success', 'Prescription marked as dispensed.');
    }

    public function edit($id)
    {
        $prescription = Prescription::with(['patient.user', 'items.medication', 'doctor'])->findOrFail($id);

        if ($prescription->status !== 'pending') {
            return back()->with('error', 'Only pending prescriptions can be edited.');
        }

        return Inertia::render('Prescriptions/Edit', [
            'prescription' => PrescriptionResource::make($prescription),
            'preselected_patient_id' => $prescription->patient_id,
            'preselected_patient_label' => PatientId::fromPatient($prescription->patient) ?: null,
        ]);
    }

    public function update(Request $request, $id)
    {
        $prescription = Prescription::findOrFail($id);

        if ($prescription->status !== 'pending') {
            return back()->with('error', 'Only pending prescriptions can be updated.');
        }

        $validated = $request->validate([
            'prescription_date' => 'required|date',
            'notes' => 'nullable|string',
            'items' => 'required|array|min:1',
            'items.*.medication_id' => 'nullable|exists:medications,medication_id',
            'items.*.dosage' => 'required|string',
            'items.*.frequency' => 'required|string',
            'items.*.duration' => 'required|string',
        ]);

        try {
            PrescriptionService::update($prescription, $validated);

            return redirect()->route('prescriptions.show', $prescription->prescription_id)
                ->with('success', 'Prescription updated successfully.');
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage())->withErrors(['error' => $e->getMessage()]);
        } catch (\Exception $e) {
            return back()->withErrors(['error' => 'Failed to update prescription: '.SafeError::message($e)]);
        }
    }

    public function destroy(VoidRequest $request, $id)
    {
        $validated = $request->validated();

        try {
            PrescriptionService::void(Prescription::findOrFail($id), $validated['void_reason']);
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return redirect()->route('prescriptions.index')->with('success', 'Prescription has been voided.');
    }

    /**
     * Handle bulk actions on prescriptions.
     */
    protected function bulkActionMap(): array
    {
        return [
            'dispense' => fn (array $ids) => $this->each($ids, 'dispensed', fn ($item) => PrescriptionService::dispense($item)),
            'void' => fn (array $ids) => $this->each($ids, 'voided', fn ($item) => PrescriptionService::void($item, 'Bulk voided via toolbar')),
        ];
    }

    /** One by one, each on its own: those that can't change are kept, with the reason. */
    private function each(array $ids, string $done, callable $change): RedirectResponse
    {
        $changed = 0;
        $kept = [];

        foreach (Prescription::whereKey($ids)->orderBy('prescription_id')->get() as $prescription) {
            try {
                $change($prescription);
                $changed++;
            } catch (DomainException $e) {
                $kept[] = 'RX-'.str_pad((string) $prescription->prescription_id, 5, '0', STR_PAD_LEFT).': '.$e->getMessage();
            }
        }

        return back()
            ->with('success', $changed > 0 ? "{$changed} prescription(s) {$done}." : null)
            ->with('error', $kept === [] ? null : count($kept).' kept. '.implode(' ', $kept));
    }
}
