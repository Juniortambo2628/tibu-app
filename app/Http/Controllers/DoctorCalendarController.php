<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Calendar\BusyTimes;
use App\Calendar\CalendarProblem;
use App\Calendar\DoctorFeed;
use App\Models\DoctorBusyTime;
use App\Models\DoctorCalendar;
use App\Models\Staff;
use App\Rules\MeetLink;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;

/** A doctor's own video call link and calendar sync, on their profile. */
class DoctorCalendarController extends Controller
{
    /** What the profile page shows, or null for anyone but a doctor. */
    public static function props(Request $request): ?array
    {
        $user = $request->user();
        if ($user->role !== 'doctor' || ! $user->staff) {
            return null;
        }
        $calendar = DoctorCalendar::firstWhere('staff_id', $user->staff->staff_id);

        return [
            'meet_url' => $calendar?->meet_url,
            'feed_url' => $calendar?->feedUrl(),
            'busy_connected' => $calendar?->busy_url !== null,
            'busy_checked_at' => $calendar?->busy_checked_at?->toIso8601String(),
            'busy_error' => $calendar?->busy_error,
        ];
    }

    public function updateMeet(Request $request): RedirectResponse
    {
        $request->validate(['meet_url' => ['nullable', 'string', 'max:255', new MeetLink]]);
        $this->calendar($request)->update(['meet_url' => MeetLink::clean($request->input('meet_url'))]);

        return back()->with('success', 'Video call link saved.');
    }

    public function newFeed(Request $request): RedirectResponse
    {
        $this->calendar($request)->newFeed();

        return back()->with('success', 'Calendar link ready. Any earlier link has stopped working.');
    }

    public function stopFeed(Request $request): RedirectResponse
    {
        $this->calendar($request)->update(['feed_token' => null]);

        return back()->with('success', 'Calendar link turned off.');
    }

    public function connectBusy(Request $request, BusyTimes $busyTimes): RedirectResponse
    {
        $request->validate(['busy_url' => ['required', 'string', 'max:1000']]);
        $url = BusyTimes::clean($request->input('busy_url'));
        if ($url === null) {
            throw ValidationException::withMessages(['busy_url' => 'Paste the private link of a Google, Outlook or Apple calendar.']);
        }

        $calendar = $this->calendar($request);
        $before = $calendar->only(['busy_url', 'busy_error']);
        $calendar->update(['busy_url' => $url]);
        try {
            $busyTimes->refresh($calendar);
        } catch (CalendarProblem $e) {
            $calendar->update($before);
            throw ValidationException::withMessages(['busy_url' => $e->getMessage()]);
        }

        return back()->with('success', 'Calendar connected. Times you are busy are no longer offered for booking.');
    }

    public function disconnectBusy(Request $request): RedirectResponse
    {
        $calendar = $this->calendar($request);
        $calendar->update(['busy_url' => null, 'busy_checked_at' => null, 'busy_error' => null]);
        DoctorBusyTime::where('staff_id', $calendar->staff_id)->delete();

        return back()->with('success', 'Calendar disconnected.');
    }

    /** For calendar apps, which can't sign in: the address itself is the key. */
    public function feed(Request $request): Response
    {
        $doctor = Staff::with('user')->find((int) $request->route('staff'));
        $token = $doctor ? DoctorCalendar::firstWhere('staff_id', $doctor->staff_id)?->feed_token : null;
        abort_unless($token && hash_equals($token, (string) $request->route('token')) && $doctor->user?->is_active && $doctor->user->role === 'doctor', 404);

        return response(DoctorFeed::for($doctor), 200, [
            'Content-Type' => 'text/calendar; charset=utf-8',
            'Cache-Control' => 'private, no-store',
            'X-Robots-Tag' => 'noindex',
        ]);
    }

    private function calendar(Request $request): DoctorCalendar
    {
        $user = $request->user();
        abort_unless($user->role === 'doctor' && $user->staff, 403);

        return DoctorCalendar::firstOrCreate(['staff_id' => $user->staff->staff_id]);
    }
}
