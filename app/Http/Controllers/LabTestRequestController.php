<?php

namespace App\Http\Controllers;

use App\Models\Consultation;
use App\Models\LabTestRequest;
use App\Models\LabTestType;
use App\Models\Patient;
use App\Models\Staff;
use App\Services\ActivityLogger;
use App\Services\StaffAlert;
use App\Support\PatientId;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;

class LabTestRequestController extends Controller
{
    public function create(Request $request)
    {
        $patientId = $request->query('patient_id');
        $consultationId = $request->query('consultation_id');

        $patient = $patientId ? Patient::with('user')->find($patientId) : null;

        return Inertia::render('Lab/Create', [
            'testTypes' => LabTestType::labTests()->active()->get(),
            'preselected_patient_id' => $patientId,
            'preselected_patient_label' => PatientId::fromPatient($patient) ?: null,
            'consultation_id' => $consultationId,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'patient_id' => 'required|exists:patients,patient_id',
            'consultation_id' => 'nullable|exists:consultations,consultation_id',
            'test_type_id' => 'required|exists:lab_test_types,test_type_id',
            'priority' => 'required|string',
            'notes' => 'nullable|string',
        ]);

        $labRequest = LabTestRequest::create([
            'patient_id' => $validated['patient_id'],
            'consultation_id' => $validated['consultation_id'] ?? null,
            'test_type_id' => $validated['test_type_id'],
            'doctor_id' => $this->orderingDoctorId($validated['consultation_id'] ?? null),
            'requested_by' => Auth::id(),
            'request_date' => now(),
            'status' => 'pending',
            'priority' => $validated['priority'],
            'notes' => $validated['notes'] ?? null,
        ]);

        ActivityLogger::log(
            'lab',
            'New lab test requested: '.($labRequest->testType->test_name ?? 'Test'),
            ['request_id' => $labRequest->request_id],
            Auth::user(),
            $labRequest,
            staff: StaffAlert::to('lab_technician')
        );

        return redirect()->route('lab.index')->with('success', 'Lab test request created successfully.');
    }

    public function destroy($id)
    {
        $labRequest = LabTestRequest::findOrFail($id);

        if ($labRequest->status !== 'pending') {
            return back()->with('error', 'Only pending lab requests can be removed.');
        }

        $labRequest->delete();

        ActivityLogger::log(
            'lab',
            'Lab test request removed: '.($labRequest->testType->test_name ?? 'Test'),
            ['request_id' => $labRequest->request_id],
            Auth::user(),
            null,
            staff: StaffAlert::to('lab_technician')
        );

        return back()->with('success', 'Lab test request removed successfully.');
    }

    /**
     * The ordering doctor (a staff_id): the consultation's doctor when the test
     * comes from a consultation, otherwise the doctor placing the order. Null when
     * someone else (a nurse, an admin) orders without a consultation.
     */
    private function orderingDoctorId(?int $consultationId): ?int
    {
        if ($consultationId && ($doctorId = Consultation::whereKey($consultationId)->value('doctor_id'))) {
            return (int) $doctorId;
        }

        $user = Auth::user();

        return $user?->role === 'doctor'
            ? Staff::where('user_id', $user->user_id)->value('staff_id')
            : null;
    }
}
