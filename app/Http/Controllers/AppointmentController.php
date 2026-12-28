<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreAppointmentRequest;
use App\Http\Requests\StoreGuestAppointmentRequest;
use App\Http\Requests\UpdateAppointmentRequest;
use App\Http\Resources\AppointmentResource;
use App\Models\Appointment;
use App\Models\Consultation;
use App\Models\DoctorBusyTime;
use App\Models\DoctorCalendar;
use App\Models\Patient;
use App\Models\PatientQueue;
use App\Models\Role;
use App\Models\Staff;
use App\Models\User;
use App\Rules\MeetLink;
use App\Services\ActivityLogger;
use App\Services\AppointmentQueryService;
use App\Services\StaffAlert;
use App\Services\TelehealthNotificationService;
use App\Support\FacilityBranding;
use App\Support\PatientId;
use App\Support\Permissions;
use App\Traits\HasBulkActions;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;

class AppointmentController extends Controller
{
    use HasBulkActions;

    private const KEPT = 'An appointment with a visit, payment or consent on record can only be cancelled.';

    /**
     * Search doctors via AJAX.
     */
    public function searchDoctorsAjax(Request $request)
    {
        $search = $request->query('q');

        $doctors = Staff::whereHas('user', function ($q) use ($search) {
            $q->whereHas('roleRelation', function ($r) {
                $r->where('role_name', 'doctor');
            });

            if ($search) {
                $q->where(function ($sq) use ($search) {
                    $sq->where('first_name', 'like', "%{$search}%")
                        ->orWhere('last_name', 'like', "%{$search}%")
                        ->orWhere('username', 'like', "%{$search}%");
                });
            }
        })
            ->with('user')
            ->limit(20)
            ->get()
            ->map(function ($doctor) {
                return [
                    'value' => $doctor->staff_id,
                    'label' => "Dr. {$doctor->user->first_name} {$doctor->user->last_name} ({$doctor->specialization})",
                ];
            });

        return response()->json($doctors);
    }

    /**
     * Store a guest appointment.
     */
    public function storeGuest(StoreGuestAppointmentRequest $request)
    {
        $validated = $request->validated();
        Appointment::releaseExpiredTelehealthHolds();

        // Assign to the first doctor for now.
        $doctor = Staff::whereHas('user', function ($q) {
            $q->whereHas('roleRelation', function ($r) {
                $r->where('role_name', 'doctor');
            });
        })->first();
        $appointment_type = ($validated['type'] ?? '') === 'telehealth' ? 'telehealth' : 'consultation';

        // Before an account is made for someone whose booking can't be taken.
        $start = Carbon::parse("{$validated['date']} {$validated['time']}");
        if ($start->isPast()) {
            return back()->withErrors(['time' => 'That time has already passed. Please choose a later time.']);
        }
        if ($doctor && (Appointment::slotTaken($doctor->staff_id, $validated['date'], $validated['time'])
            || DoctorBusyTime::overlaps($doctor->staff_id, $start, $start->copy()->addMinutes(30)))) {
            return back()->withErrors(['time' => 'That time is no longer available. Please choose another time.']);
        }

        // 1. Check if user exists
        $user = User::where('email', $validated['email'])->first();

        // 2. If not, create user
        if (! $user) {
            $password = Str::random(10); // Generate random password
            $username = 'guest_'.time().'_'.Str::random(4);

            $user = User::create([
                'first_name' => explode(' ', $validated['name'])[0],
                'last_name' => explode(' ', $validated['name'], 2)[1] ?? '',
                'email' => $validated['email'],
                'phone' => $validated['phone'],
                'username' => $username,
                'password' => Hash::make($password),
                'role' => 'patient', // Assuming 'patient' role exists
                'role_id' => Role::idFromName('patient'),
                'is_active' => true,
                'status' => User::STATUS_PROVISIONAL,
            ]);

            // Create Patient record
            Patient::create([
                'user_id' => $user->user_id,
                'patient_number' => Patient::generateNumber($user->user_id),
            ]);

            // Send guest credentials email
            TelehealthNotificationService::sendGuestCredentials($user->email, $validated['name'], $password);

            // Assign Spatie patient role
            $user->assignRole('patient');
        }

        // 3. Get Patient ID
        $patient = Patient::where('user_id', $user->user_id)->first();

        if (! $patient) {
            $patient = Patient::create([
                'user_id' => $user->user_id,
                'patient_number' => Patient::generateNumber($user->user_id),
            ]);
        }

        // 4. Create Appointment
        $appointment = DB::transaction(function () use ($validated, $patient, $doctor, $user, $appointment_type) {
            Appointment::claimSlot($doctor?->staff_id, $validated['date'], $validated['time'], 'time');

            return Appointment::create([
                'patient_id' => $patient->patient_id,
                'doctor_id' => $doctor ? $doctor->staff_id : 1, // Fallback to 1 if no doctor found (risky but needed)
                'appointment_date' => $validated['date'],
                'appointment_time' => $validated['time'],
                'appointment_type' => $appointment_type,
                'reason' => $validated['reason'],
                'status' => 'pending', // Guest appointments start as pending
                'created_by' => $user->user_id, // Self-created
                'telehealth_payment_amount' => $appointment_type === 'telehealth' ? FacilityBranding::telehealthFee() : null,
                'telehealth_payment_expires_at' => $appointment_type === 'telehealth' ? now()->addMinutes(15) : null,
                'telehealth_payment_token' => $appointment_type === 'telehealth' ? Str::random(64) : null,
            ]);
        });

        // Send payment notification for telehealth guest appointments
        if ($appointment_type === 'telehealth' && $user->email) {
            TelehealthNotificationService::sendPaymentNotification($appointment, $user->email);
        }

        ActivityLogger::log(
            'appointments',
            "Guest appointment request from {$validated['name']} ({$validated['phone']})",
            ['appointment_id' => $appointment->appointment_id],
            $user,
            $appointment,
            staff: StaffAlert::urgent('receptionist', $doctor?->user_id)
        );

        return redirect()->route('guest-appointments.confirmation')
            ->with('guest_appointment_id', $appointment->appointment_id)
            ->with('guest_contact', [
                'name' => $validated['name'],
                'email' => $validated['email'],
                'phone' => $validated['phone'],
            ]);
    }

    public function guestConfirmation()
    {
        $appointmentId = session('guest_appointment_id');

        if (! $appointmentId) {
            return redirect()->route('welcome');
        }

        $appointment = Appointment::findOrFail($appointmentId);

        // Only what the visitor typed: the email may belong to someone else's
        // account, whose name and phone they must not see.
        $contact = session('guest_contact', []);

        return Inertia::render('Website/AppointmentRequested', [
            'appointment' => [
                'appointment_id' => $appointment->appointment_id,
                'appointment_date' => $appointment->appointment_date,
                'appointment_time' => $appointment->appointment_time,
                'appointment_type' => $appointment->appointment_type,
                'reason' => $appointment->reason,
                'status' => $appointment->status,
                'patient_name' => $contact['name'] ?? '',
                'patient_email' => $contact['email'] ?? null,
                'patient_phone' => $contact['phone'] ?? null,
                'telehealth_payment_amount' => $appointment->telehealth_payment_amount,
                'telehealth_payment_expires_at' => $appointment->telehealth_payment_expires_at?->toIso8601String(),
                'telehealth_payment_url' => $appointment->telehealth_payment_token
                    ? route('telehealth.payment', $appointment->telehealth_payment_token)
                    : null,
            ],
        ]);
    }

    public function telehealthPayment(string $token)
    {
        $appointment = $this->telehealthHold($token);

        return Inertia::render('Website/TelehealthPayment', [
            // The link's holder isn't signed in: only what the page draws.
            'appointment' => AppointmentResource::make($appointment)->only([
                'appointment_id',
                'appointment_date',
                'appointment_time',
                'telehealth_payment_amount',
                'telehealth_payment_submitted_at',
            ]),
            'payment_token' => $token,
        ]);
    }

    /** The booking a payment link is for, once unpaid holds past their time are released. */
    private function telehealthHold(string $token): Appointment
    {
        Appointment::releaseExpiredTelehealthHolds();
        $appointment = Appointment::where('telehealth_payment_token', $token)->firstOrFail();
        abort_if($appointment->status === 'cancelled', 410, 'This payment hold has expired.');

        return $appointment;
    }

    /** The receipt a patient sent, for the staff who confirm the payment. */
    public function telehealthReceipt($id)
    {
        $path = Appointment::findOrFail($id)->telehealth_payment_receipt_path;
        abort_unless($path && Storage::disk('private')->exists($path), 404);

        return Storage::disk('private')->response($path, null, [
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function submitTelehealthPayment(Request $request, string $token)
    {
        $appointment = $this->telehealthHold($token);

        if ($appointment->telehealth_payment_approved_at) {
            return back()->with('error', 'The clinic has already confirmed this payment.');
        }

        $validated = $request->validate([
            'transaction_reference' => 'required|string|max:100',
            'receipt' => 'nullable|image|mimes:jpg,jpeg,png|max:5120',
        ]);
        $path = $request->file('receipt')?->store('telehealth-receipts', 'private');
        $appointment->update([
            'telehealth_payment_reference' => $validated['transaction_reference'],
            // A corrected code without a new picture keeps the first one.
            'telehealth_payment_receipt_path' => $path ?? $appointment->telehealth_payment_receipt_path,
            'telehealth_payment_submitted_at' => now(),
        ]);

        ActivityLogger::log(
            'appointments',
            "M-Pesa code sent for appointment #{$appointment->appointment_id}. Check it and confirm the payment.",
            ['appointment_id' => $appointment->appointment_id],
            $appointment->patient?->user,
            $appointment,
            staff: StaffAlert::urgent('receptionist')
        );

        return back()->with('success', 'Payment proof submitted. The clinic will confirm your appointment after review.');
    }

    /**
     * Display a listing of appointments.
     */
    public function index(Request $request)
    {
        $user = Auth::user();
        $query = AppointmentQueryService::scopedFor($user, [
            'patient.user',
            'doctor.user',
            'consultations',
            'prescriptions',
            'labTestRequests.testType',
        ]);
        AppointmentQueryService::applyFilters($query, $request);

        $appointments = $query->orderBy('appointment_date', 'desc')
            ->paginate(15)
            ->withQueryString();

        // Patients see totals of their own records, staff the facility's.
        $totals = fn () => Appointment::query()->when($user?->role === 'patient', fn ($q) => Patient::limitToOwn($q, $user));
        $stats = [
            'total' => $totals()->count(),
            'pending' => $totals()->where('status', 'pending')->count(),
            'scheduled' => $totals()->where('status', 'scheduled')->count(),
            'completed' => $totals()->where('status', 'completed')->count(),
            'today' => $totals()->whereDate('appointment_date', today())->count(),
        ];

        return Inertia::render('Appointments/Index', [
            'appointments' => AppointmentResource::collection($appointments),
            'filters' => $request->only(['status', 'date', 'doctor_id', 'patient_id', 'quick_filter', 'search']),
            'stats' => $stats,
        ]);
    }

    /**
     * Show the form for creating a new appointment.
     */
    public function create(Request $request)
    {
        $patientId = $request->query('patient_id');
        $doctorId = $request->query('doctor_id');
        $appointmentType = $request->query('type');

        $patient = $patientId ? Patient::with('user')->find($patientId) : null;
        $doctor = $doctorId ? Staff::with('user')->find($doctorId) : null;

        return Inertia::render('Appointments/Create', [
            'preselected_patient_id' => $patientId,
            'preselected_patient_label' => PatientId::fromPatient($patient) ?: null,
            'preselected_doctor_id' => $doctorId,
            'preselected_doctor_label' => $doctor ? ('Dr. '.$doctor->user->first_name.' '.$doctor->user->last_name) : null,
            'preselected_type' => $appointmentType,
        ]);
    }

    /**
     * Store a newly created appointment.
     */
    public function store(StoreAppointmentRequest $request)
    {
        $validated = $request->validated();
        $validated['status'] = 'scheduled';
        $validated['created_by'] = Auth::id();

        if (($validated['appointment_type'] ?? '') === Appointment::TYPE_TELEHEALTH) {
            $validated['status'] = 'pending';
            $validated['telehealth_payment_amount'] = FacilityBranding::telehealthFee();
            $validated['telehealth_payment_expires_at'] = now()->addMinutes(15);
            $validated['telehealth_payment_token'] = Str::random(64);
        }

        Appointment::releaseExpiredTelehealthHolds();
        $appointment = DB::transaction(function () use ($validated) {
            Appointment::claimSlot((int) $validated['doctor_id'], $validated['appointment_date'], $validated['appointment_time']);

            return Appointment::create($validated);
        });

        // Send payment notification for telehealth appointments
        if (($validated['appointment_type'] ?? '') === Appointment::TYPE_TELEHEALTH) {
            $patientEmail = $appointment->patient->user->email ?? null;
            if ($patientEmail) {
                TelehealthNotificationService::sendPaymentNotification($appointment, $patientEmail);
            }
        }

        ActivityLogger::log(
            'appointments',
            'New appointment scheduled for '.($appointment->patient->user->full_name ?? 'Patient'),
            ['appointment_id' => $appointment->appointment_id],
            Auth::user(),
            $appointment,
            staff: StaffAlert::to('receptionist', $appointment->doctor?->user_id)
        );

        return redirect()->route('appointments.index')
            ->with('success', 'Appointment scheduled successfully.');
    }

    /**
     * Display the specified appointment.
     */
    public function show($id)
    {
        $appointment = Appointment::with([
            'patient.user',
            'doctor.user',
            'doctor.departmentRelation',
            'prescriptions.items.medication',
            'labTestRequests.testType',
            'consultations.doctor.user',
        ])->findOrFail($id);

        // Patients may only view their own appointments
        $this->requireStaffOrOwnPatient(
            $appointment->patient_id,
            Permissions::MANAGE_APPOINTMENTS
        );

        return Inertia::render('Appointments/Show', [
            'appointment' => AppointmentResource::make($appointment),
            'call' => $this->callFor($appointment, Auth::user()),
        ]);
    }

    /** What the page shows about a video call, or null when there is none. */
    private function callFor(Appointment $appointment, User $user): ?array
    {
        if ($appointment->appointment_type !== Appointment::TYPE_TELEHEALTH
            || in_array($appointment->status, ['completed', ...Appointment::FREES_SLOT], true)) {
            return null;
        }
        $canEdit = $user->role !== 'patient' && $user->can(Permissions::MANAGE_APPOINTMENTS);

        return [
            'join_url' => $appointment->meeting_id && $appointment->mayJoinCall($user)
                ? route('telehealth.meeting', $appointment->meeting_id) : null,
            'can_edit' => $canEdit,
            'meeting_url' => $canEdit ? $appointment->meeting_url : null,
            'doctor_has_link' => $canEdit && DoctorCalendar::where('staff_id', $appointment->doctor_id)->whereNotNull('meet_url')->exists(),
        ];
    }

    /** The Google Meet link of one visit; empty goes back to the doctor's own. */
    public function updateMeetingLink(Request $request, $id)
    {
        $request->validate(['meeting_url' => ['nullable', 'string', 'max:255', new MeetLink]]);
        $appointment = Appointment::where('appointment_type', Appointment::TYPE_TELEHEALTH)->findOrFail($id);
        $appointment->update(['meeting_url' => MeetLink::clean($request->input('meeting_url'))]);

        return redirect()->back()->with('success', 'Video call link saved.');
    }

    /**
     * Update the specified appointment.
     */
    public function update(UpdateAppointmentRequest $request, $id)
    {
        $appointment = Appointment::findOrFail($id);
        $validated = $request->validated();

        DB::transaction(function () use ($appointment, $validated) {
            $moved = array_intersect_key($validated, array_flip(['appointment_date', 'appointment_time'])) !== [];
            $reopened = in_array($appointment->status, Appointment::FREES_SLOT, true);
            $holdsSlot = ! in_array($validated['status'] ?? $appointment->status, Appointment::FREES_SLOT, true);

            if ($holdsSlot && ($moved || $reopened)) {
                Appointment::claimSlot(
                    $appointment->doctor_id,
                    $validated['appointment_date'] ?? $appointment->appointment_date,
                    $validated['appointment_time'] ?? $appointment->appointment_time,
                    except: $appointment->appointment_id,
                );
            }
            $appointment->update($validated);
        });

        ActivityLogger::log(
            'appointments',
            "Appointment #{$appointment->appointment_id} updated",
            ['changes' => $validated],
            Auth::user(),
            $appointment,
            staff: StaffAlert::to('receptionist', $appointment->doctor?->user_id)
        );

        return redirect()->back()->with('success', 'Appointment updated successfully.');
    }

    /**
     * Remove the specified appointment.
     */
    public function destroy($id)
    {
        $appointment = Appointment::findOrFail($id);

        if (! $appointment->mayBeRemoved()) {
            return back()->with('error', self::KEPT);
        }

        $appointment->delete();

        ActivityLogger::log(
            'appointments',
            "Appointment on {$appointment->appointment_date} at {$appointment->appointment_time} for ".($appointment->patient->user->full_name ?? 'Patient').' removed',
            ['appointment_id' => $appointment->appointment_id],
            Auth::user(),
            null,
            staff: StaffAlert::to([], $appointment->doctor?->user_id)
        );

        return redirect()->route('appointments.index')
            ->with('success', 'Appointment deleted successfully.');
    }

    /**
     * Check in a patient and auto-create consultation.
     */
    public function checkIn($id)
    {
        $appointment = Appointment::with(['patient.user', 'doctor.user'])->findOrFail($id);

        if (in_array($appointment->status, Appointment::FREES_SLOT, true)) {
            return back()->with('error', 'This appointment was cancelled or missed. Reschedule it first.');
        }

        $consultation = DB::transaction(function () use ($appointment) {
            // Locked, so two clicks can't open two consultations.
            Appointment::whereKey($appointment->appointment_id)->lockForUpdate()->first();
            $existing = Consultation::where('appointment_id', $appointment->appointment_id)->oldest('consultation_id')->lockForUpdate()->first();
            if ($existing) {
                return $existing;
            }

            $appointment->update(['status' => 'arrived']);
            PatientQueue::enqueue($appointment->patient_id, $appointment->appointment_id, Auth::id());

            return Consultation::create([
                'patient_id' => $appointment->patient_id,
                'doctor_id' => $appointment->doctor_id,
                'appointment_id' => $appointment->appointment_id,
                'consultation_date' => now(),
                'consultation_status' => 'in_progress',
                'diagnosis' => null,
                'complaint' => $appointment->reason_for_visit ?? null,
                'created_by' => Auth::id(),
            ]);
        });

        if (! $consultation->wasRecentlyCreated) {
            return redirect()
                ->route($consultation->consultation_status === 'in_progress' ? 'consultations.edit' : 'consultations.show', $consultation->consultation_id)
                ->with('info', 'This patient was already checked in. This is their consultation.');
        }

        ActivityLogger::log(
            'consultations',
            'Consultation auto-created for '.($appointment->patient->user->full_name ?? 'Patient').' (check-in)',
            ['consultation_id' => $consultation->consultation_id, 'appointment_id' => $appointment->appointment_id],
            Auth::user(),
            $consultation,
            [$appointment->doctor?->user_id]
        );

        return redirect()->route('consultations.edit', $consultation->consultation_id)
            ->with('success', 'Patient checked in and consultation started. Please complete the consultation details.');
    }

    /**
     * Display calendar view.
     */
    public function calendar(Request $request)
    {
        $appointments = AppointmentQueryService::scopedFor(Auth::user())->get()->map(function ($apt) {
            return [
                'id' => $apt->appointment_id,
                'title' => $apt->patient->user->first_name.' '.$apt->patient->user->last_name,
                'start' => $apt->appointment_date.' '.$apt->appointment_time,
                'status' => $apt->status,
            ];
        });

        return Inertia::render('Appointments/Calendar', [
            'appointments' => $appointments,
        ]);
    }

    /**
     * Confirm telehealth payment and generate meeting link.
     */
    public function confirmTelehealthPayment(Request $request, $id)
    {
        $appointment = Appointment::with(['patient.user', 'doctor.user'])->findOrFail($id);

        if ($appointment->appointment_type !== 'telehealth') {
            return redirect()->back()->with('error', 'This appointment is not a telehealth consultation.');
        }

        if ($appointment->status === 'cancelled') {
            return redirect()->back()->with('error', 'This appointment has been cancelled.');
        }

        if ($appointment->telehealth_payment_token && ! $appointment->telehealth_payment_reference) {
            return redirect()->back()->with('error', 'The patient has not submitted an M-Pesa transaction code yet.');
        }

        $link = TelehealthNotificationService::confirmPaymentAndSendInvite($appointment);
        $appointment->update(['telehealth_payment_approved_at' => now()]);

        ActivityLogger::log(
            'appointments',
            "Telehealth payment confirmed for appointment #{$appointment->appointment_id}. Meeting link sent.",
            ['appointment_id' => $appointment->appointment_id, 'meeting_link' => $link],
            Auth::user(),
            $appointment,
            staff: StaffAlert::to([], $appointment->doctor?->user_id)
        );

        return redirect()->back()->with('success', $appointment->callUrl()
            ? 'Payment confirmed. The call link has been sent to the patient.'
            : 'Payment confirmed and the patient has been told. Now add a Google Meet link to this appointment so the call can open.');
    }

    /**
     * Handle bulk actions on appointments.
     */
    protected function bulkActionMap(): array
    {
        return [
            'confirm' => function (array $ids, int $count) {
                // A cancelled booking's time may be someone else's by now.
                $confirmed = DB::transaction(fn () => Appointment::whereIn('appointment_id', $ids)
                    ->whereNotIn('status', Appointment::FREES_SLOT)->lockForUpdate()->get()
                    ->each(fn (Appointment $item) => $item->update(['status' => 'confirmed']))->count());
                $kept = $count - $confirmed;

                return redirect()->back()->with(
                    $confirmed > 0 ? 'success' : 'error',
                    "{$confirmed} appointment(s) confirmed.".($kept > 0 ? " {$kept} cancelled or missed one(s) kept: reschedule those instead." : '')
                );
            },
            'cancel' => function (array $ids, int $count) {
                $cancelled = $this->bulkProcessWithLog(
                    Appointment::class, 'appointment_id', $ids,
                    fn ($item) => $item->status !== 'cancelled',
                    fn ($item) => ['status' => 'cancelled'],
                    'appointments', 'Cancelled: appointment',
                    staff: fn ($item) => StaffAlert::to([], $item->doctor?->user_id)
                );

                return redirect()->back()->with('success', "{$cancelled} appointment(s) cancelled.");
            },
            'delete' => fn (array $ids) => $this->bulkRemove(
                Appointment::class, $ids, fn (Appointment $item) => $item->mayBeRemoved(), 'appointment', self::KEPT
            ),
        ];
    }
}
