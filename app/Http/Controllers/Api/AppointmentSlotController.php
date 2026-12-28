<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Appointment;
use App\Models\DoctorBlockOut;
use App\Models\DoctorBusyTime;
use App\Models\Staff;
use Carbon\Carbon;
use Illuminate\Http\Request;

class AppointmentSlotController extends Controller
{
    public function index(Request $request)
    {
        Appointment::releaseExpiredTelehealthHolds();
        $validated = $request->validate([
            'doctor_id' => 'nullable|integer|exists:staff,staff_id',
            'date' => 'required|date|after_or_equal:today',
            'appointment_type' => 'nullable|string|max:50',
        ]);

        $date = $validated['date'];
        $doctorId = $validated['doctor_id'] ?? Staff::whereHas('user.roleRelation', function ($q) {
            $q->where('role_name', 'doctor');
        })->value('staff_id');

        if (! $doctorId) {
            return response()->json(['data' => [], 'message' => 'No doctor available.']);
        }

        // Check if doctor has a full-day block-out
        $fullDayBlock = DoctorBlockOut::where('doctor_id', $doctorId)
            ->where('block_date', $date)
            ->forAppointmentType($validated['appointment_type'] ?? null)
            ->whereNull('start_time')
            ->whereNull('end_time')
            ->exists();

        if ($fullDayBlock) {
            return response()->json([
                'doctor_id' => (int) $doctorId,
                'date' => $date,
                'data' => [],
                'message' => 'Doctor is not available on this date.',
            ]);
        }

        // Get partial block-outs for the day
        $blockOuts = DoctorBlockOut::where('doctor_id', $doctorId)
            ->where('block_date', $date)
            ->forAppointmentType($validated['appointment_type'] ?? null)
            ->whereNotNull('start_time')
            ->whereNotNull('end_time')
            ->get();

        $booked = Appointment::where('doctor_id', $doctorId)
            ->whereDate('appointment_date', $date)
            ->whereNotIn('status', Appointment::FREES_SLOT)
            ->pluck('appointment_time')
            ->map(fn ($time) => Carbon::parse($time)->format('H:i'))
            ->all();

        // From the doctor's own calendar, when they have connected it.
        $busy = DoctorBusyTime::where('staff_id', $doctorId)
            ->where('starts_at', '<', Carbon::parse($date)->endOfDay())
            ->where('ends_at', '>', Carbon::parse($date))
            ->get();

        $slots = [];
        $cursor = Carbon::parse($date.' 08:00');
        $end = Carbon::parse($date.' 17:00');

        while ($cursor <= $end) {
            $label = $cursor->format('H:i');
            $slotTime = $cursor->copy();

            // Already gone today, or within a block-out period
            $isBlocked = $slotTime->isPast();
            foreach ($blockOuts as $block) {
                $blockStart = Carbon::parse($date.' '.$block->start_time);
                $blockEnd = Carbon::parse($date.' '.$block->end_time);
                if ($slotTime->gte($blockStart) && $slotTime->lt($blockEnd)) {
                    $isBlocked = true;
                    break;
                }
            }

            $slotEnd = $slotTime->copy()->addMinutes(30);
            $isBlocked = $isBlocked
                || $busy->contains(fn ($time) => $time->starts_at < $slotEnd && $time->ends_at > $slotTime);

            if (! in_array($label, $booked, true) && ! $isBlocked) {
                $slots[] = [
                    'time' => $label,
                    'label' => $cursor->format('g:i A'),
                    'available' => true,
                ];
            }
            $cursor->addMinutes(30);
        }

        return response()->json([
            'doctor_id' => (int) $doctorId,
            'date' => $date,
            'data' => $slots,
        ]);
    }
}
