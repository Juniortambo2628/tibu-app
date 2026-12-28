<?php

namespace App\Models;

use App\Calendar\BusyTimes;
use App\Traits\DescribesActivity;
use App\Traits\HasStatusScope;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;
use Spatie\Activitylog\LogOptions;
use Spatie\Activitylog\Traits\LogsActivity;

class Appointment extends Model
{
    use DescribesActivity, HasFactory, HasStatusScope, LogsActivity;

    public const TYPE_GENERAL = 'general';

    public const TYPE_CONSULTATION = 'consultation';

    public const TYPE_FOLLOW_UP = 'follow_up';

    public const TYPE_TELEHEALTH = 'telehealth';

    public const TYPE_EMERGENCY = 'emergency';

    public const TYPE_ROUTINE_CHECKUP = 'routine_checkup';

    public const TYPE_VACCINATION = 'vaccination';

    public const TYPE_LAB_TEST = 'lab_test';

    public const APPOINTMENT_TYPES = [
        self::TYPE_GENERAL,
        self::TYPE_CONSULTATION,
        self::TYPE_FOLLOW_UP,
        self::TYPE_TELEHEALTH,
        self::TYPE_EMERGENCY,
        self::TYPE_ROUTINE_CHECKUP,
        self::TYPE_VACCINATION,
        self::TYPE_LAB_TEST,
    ];

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()
            ->logFillable()
            ->logExcept(['telehealth_payment_token'])
            ->logOnlyDirty()
            ->dontSubmitEmptyLogs();
    }

    public function getActivityLabel(): string
    {
        return 'Appointment';
    }

    protected $primaryKey = 'appointment_id';

    protected $fillable = [
        'patient_id',
        'doctor_id',
        'appointment_date',
        'appointment_time',
        'end_time',
        'appointment_type',
        'status', // scheduled, confirmed, completed, cancelled, no_show, pending
        'reason',
        'notes',
        'created_by',
        'telehealth_payment_amount',
        'telehealth_payment_reference',
        'telehealth_payment_receipt_path',
        'telehealth_payment_submitted_at',
        'telehealth_payment_expires_at',
        'telehealth_payment_approved_at',
        'telehealth_payment_token',
        'meeting_id',
        'meeting_url',
    ];

    protected $casts = [
        'telehealth_payment_amount' => 'decimal:2',
        'telehealth_payment_submitted_at' => 'datetime',
        'telehealth_payment_expires_at' => 'datetime',
        'telehealth_payment_approved_at' => 'datetime',
    ];

    public function patient()
    {
        return $this->belongsTo(Patient::class, 'patient_id', 'patient_id');
    }

    // Determine if doctor_id refers to Staff or User. Legacy hints it might be staff_id or user_id depending on context.
    // Legacy AppointmentModel: JOIN staff s ON a.doctor_id = s.staff_id
    public function doctor()
    {
        return $this->belongsTo(Staff::class, 'doctor_id', 'staff_id');
    }

    public function prescriptions()
    {
        return $this->hasMany(Prescription::class, 'appointment_id', 'appointment_id');
    }

    public function labTestRequests()
    {
        return $this->hasMany(LabTestRequest::class, 'appointment_id', 'appointment_id');
    }

    public function consultations()
    {
        return $this->hasMany(Consultation::class, 'appointment_id', 'appointment_id');
    }

    public function telehealthConsents()
    {
        return $this->hasMany(TelehealthConsent::class, 'appointment_id', 'appointment_id');
    }

    public function scopeForDoctor($query, $staffId)
    {
        if (empty($staffId)) {
            return $query;
        }

        return $query->where('doctor_id', $staffId);
    }

    public function scopeForPatient($query, $patientId)
    {
        if (empty($patientId)) {
            return $query;
        }

        return $query->where('patient_id', $patientId);
    }

    public function scopePending($query)
    {
        return $query->where('status', 'pending');
    }

    /** Statuses that leave the doctor's time free. */
    public const FREES_SLOT = ['cancelled', 'no_show'];

    /**
     * Hold a doctor's diary until the booking is saved, and refuse a time that
     * is taken. Call inside a transaction.
     *
     * @throws ValidationException
     */
    public static function claimSlot(?int $doctorId, string $date, ?string $time, string $field = 'appointment_time', ?int $except = null): void
    {
        if (! $doctorId || ! $time) {
            return;
        }

        Staff::whereKey($doctorId)->lockForUpdate()->first();

        // A locking read: it sees what was saved while this waited for the diary.
        if (self::slotTaken($doctorId, $date, $time, $except, locking: true)) {
            throw ValidationException::withMessages([
                $field => 'That time is already booked for this doctor. Please choose another time.',
            ]);
        }
    }

    public static function slotTaken(int $doctorId, string $date, string $time, ?int $except = null, bool $locking = false): bool
    {
        return static::where('doctor_id', $doctorId)
            ->whereDate('appointment_date', $date)
            ->where('appointment_time', Carbon::parse($time)->format('H:i:s'))
            ->whereNotIn('status', self::FREES_SLOT)
            ->when($except, fn ($query) => $query->whereKeyNot($except))
            ->when($locking, fn ($query) => $query->lockForUpdate())
            ->exists();
    }

    /** When the visit starts. Dates and times are kept as the clinic says them. */
    public function startsAt(): CarbonImmutable
    {
        return CarbonImmutable::parse(
            Carbon::parse($this->appointment_date)->toDateString().' '.($this->appointment_time ?: '00:00'),
            BusyTimes::TIMEZONE,
        );
    }

    /** The Google Meet call: this visit's own link, or else the doctor's. */
    public function callUrl(): ?string
    {
        return $this->meeting_url
            ?: ($this->doctor_id ? DoctorCalendar::where('staff_id', $this->doctor_id)->value('meet_url') : null);
    }

    /** The patient, the doctor and whoever booked it. */
    public function mayJoinCall(User $user): bool
    {
        return $this->created_by === $user->user_id
            || $this->patient?->user_id === $user->user_id
            || $this->doctor?->user_id === $user->user_id;
    }

    /** Only a booking that nothing else refers to; the rest is cancelled instead. */
    public function mayBeRemoved(): bool
    {
        return $this->telehealth_payment_submitted_at === null
            && $this->telehealth_payment_approved_at === null
            && $this->consultations()->doesntExist()
            && $this->prescriptions()->withVoided()->doesntExist()
            && $this->labTestRequests()->doesntExist()
            && $this->telehealthConsents()->doesntExist()
            && RadiologyRequest::where('appointment_id', $this->getKey())->doesntExist()
            && PatientQueue::where('appointment_id', $this->getKey())->doesntExist();
    }

    /** Frees the slots nobody paid for. A submitted payment waits for staff instead. */
    public static function releaseExpiredTelehealthHolds(): int
    {
        return static::where('appointment_type', self::TYPE_TELEHEALTH)
            ->where('status', 'pending')
            ->whereNotNull('telehealth_payment_expires_at')
            ->where('telehealth_payment_expires_at', '<', now())
            ->whereNull('telehealth_payment_submitted_at')
            ->whereNull('telehealth_payment_approved_at')
            ->update(['status' => 'cancelled']);
    }
}
