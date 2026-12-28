<?php

declare(strict_types=1);

namespace Tests\Feature\Access;

use App\Models\Activity;
use App\Models\Appointment;
use App\Models\DoctorBusyTime;
use App\Models\DoctorCalendar;
use App\Models\Staff;
use App\Models\User;
use App\Rules\MeetLink;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Sabre\VObject\Reader;

class VideoCallsAndCalendarTest extends AccessTestCase
{
    private const MEET = 'https://meet.google.com/abc-defg-hij';

    private const GOOGLE = 'https://calendar.google.com/calendar/ical/doc%40example.com/private-0123/basic.ics';

    private User $doctor;

    private Staff $staff;

    private User $patient;

    private Appointment $visit;

    protected function setUp(): void
    {
        parent::setUp();
        // Tuesday 10:00 in Nairobi.
        $this->travelTo(Carbon::parse('2027-01-05 07:00:00', 'UTC'));

        $this->doctor = $this->person('doctor');
        $this->staff = Staff::factory()->create(['user_id' => $this->doctor->user_id]);
        $this->patient = $this->patient(['first_name' => 'Jane', 'last_name' => 'Wanjiru']);
        $this->visit = Appointment::factory()->create([
            'patient_id' => $this->patientId($this->patient),
            'doctor_id' => $this->staff->staff_id,
            'appointment_type' => 'telehealth',
            'appointment_date' => '2027-01-05',
            'appointment_time' => '10:10:00',
            'end_time' => null,
            'status' => 'confirmed',
            'reason' => 'Private reason',
            'created_by' => null,
            'meeting_id' => 'tibu-abcdefghijkl',
        ]);
    }

    private function join(User $user)
    {
        return $this->actingAs($user)->get(route('telehealth.meeting', 'tibu-abcdefghijkl'));
    }

    private function calendar(string ...$events): string
    {
        $body = implode("\r\n", array_map(fn (string $e) => "BEGIN:VEVENT\r\nDTSTAMP:20270101T000000Z\r\n{$e}\r\nEND:VEVENT", $events));

        return "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Test//EN\r\n{$body}\r\nEND:VCALENDAR\r\n";
    }

    // Calls -------------------------------------------------------------------

    public function test_the_doctors_link_opens_the_call_for_the_two_people_in_it(): void
    {
        $this->actingAs($this->doctor)
            ->patch(route('profile.calendar.meet'), ['meet_url' => 'meet.google.com/abc-defg-hij?authuser=0'])
            ->assertSessionHasNoErrors();

        $this->join($this->patient)->assertRedirect(self::MEET);
        $this->join($this->doctor)->assertRedirect(self::MEET);
        $this->assertSame(2, Activity::where('description', "Video call for appointment #{$this->visit->appointment_id} opened")->count());

        foreach ([$this->patient(), $this->person('doctor'), $this->person('receptionist')] as $other) {
            $this->join($other)->assertForbidden();
        }
        $this->get(route('telehealth.meeting', '%'))->assertForbidden();
    }

    public function test_a_visits_own_link_comes_first(): void
    {
        DoctorCalendar::create(['staff_id' => $this->staff->staff_id, 'meet_url' => self::MEET]);
        $desk = $this->person('receptionist');

        $this->actingAs($desk)->patch(route('appointments.meeting-link', $this->visit), ['meeting_url' => 'https://meet.google.com/zzz-zzzz-zzz'])
            ->assertSessionHasNoErrors();
        $this->join($this->patient)->assertRedirect('https://meet.google.com/zzz-zzzz-zzz');

        $this->actingAs($desk)->patch(route('appointments.meeting-link', $this->visit), ['meeting_url' => 'https://evil.example/abc-defg-hij'])
            ->assertSessionHasErrors('meeting_url');
        $this->actingAs($this->patient)->patch(route('appointments.meeting-link', $this->visit), ['meeting_url' => self::MEET])->assertForbidden();

        $this->actingAs($desk)->patch(route('appointments.meeting-link', $this->visit), ['meeting_url' => '']);
        $this->join($this->patient)->assertRedirect(self::MEET);
    }

    public function test_only_google_meet_links_are_taken(): void
    {
        foreach (['https://meet.google.com.evil.example/abc-defg-hij', 'http://meet.google.com/abc-defg-hij', 'javascript:alert(1)',
            'https://meet.google.com/', "https://evil.example/\nhttps://meet.google.com/abc-defg-hij"] as $bad) {
            $this->assertNull(MeetLink::clean($bad), $bad);
        }
    }

    public function test_the_page_says_why_a_call_is_not_open(): void
    {
        $says = fn (User $user, string $reason) => $this->join($user)->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Telehealth/CallNotOpen')->where('reason', $reason));

        $says($this->patient, 'no_link');
        $says($this->doctor, 'no_link_staff');

        DoctorCalendar::create(['staff_id' => $this->staff->staff_id, 'meet_url' => self::MEET]);
        $this->visit->update(['appointment_time' => '10:30:00']);
        $says($this->patient, 'early');
        $this->join($this->doctor)->assertRedirect(self::MEET);

        $this->visit->update(['appointment_time' => '06:30:00']);
        $says($this->patient, 'over');
        $this->visit->update(['appointment_time' => '10:00:00', 'status' => 'cancelled']);
        $says($this->patient, 'cancelled');
    }

    public function test_the_appointment_offers_the_call(): void
    {
        $show = fn (User $user) => $this->actingAs($user)->get(route('appointments.show', $this->visit))->assertOk();
        $url = route('telehealth.meeting', 'tibu-abcdefghijkl');
        $this->visit->update(['meeting_url' => self::MEET]);

        $show($this->patient)->assertInertia(fn (Assert $p) => $p->where('call.join_url', $url)->where('call.can_edit', false)->where('call.meeting_url', null));
        $show($this->person('receptionist'))->assertInertia(fn (Assert $p) => $p->where('call.join_url', null)->where('call.can_edit', true)->where('call.meeting_url', self::MEET));
        $this->visit->update(['appointment_type' => 'general']);
        $show($this->patient)->assertInertia(fn (Assert $p) => $p->where('call', null));
    }

    public function test_confirming_payment_makes_the_address_once(): void
    {
        $this->visit->update(['meeting_id' => null, 'status' => 'pending', 'notes' => 'Prefers mornings']);
        $this->actingAs($this->person('receptionist'));

        $this->post(route('appointments.confirm-telehealth-payment', $this->visit));
        $id = $this->visit->fresh()->meeting_id;
        $this->post(route('appointments.confirm-telehealth-payment', $this->visit));

        $this->assertMatchesRegularExpression('/^tibu-[a-z0-9]{12}$/', $id);
        $this->assertSame([$id, 'Prefers mornings'], [$this->visit->fresh()->meeting_id, $this->visit->fresh()->notes]);
    }

    public function test_calls_confirmed_earlier_keep_their_address(): void
    {
        DB::table('appointments')->update(['meeting_id' => null,
            'notes' => "Note\nMeeting Link: http://x/f/a/telehealth/meeting/tibu-000000000000\nMeeting Link: http://x/f/a/telehealth/meeting/tibu-111111111111"]);

        (require database_path('migrations/tenant/2026_12_29_020000_move_meeting_ids_out_of_notes.php'))->up();

        $this->assertSame('tibu-111111111111', $this->visit->fresh()->meeting_id);
    }

    // Tibu in the doctor's calendar -------------------------------------------

    public function test_the_feed_shows_times_and_nothing_about_the_patient(): void
    {
        Appointment::factory()->create(['doctor_id' => $this->staff->staff_id, 'patient_id' => $this->visit->patient_id,
            'appointment_date' => '2027-01-06', 'appointment_time' => '09:00:00', 'status' => 'cancelled']);
        $this->actingAs($this->doctor)->post(route('profile.calendar.feed'));
        $url = DoctorCalendar::sole()->feedUrl();
        auth()->logout();

        $body = $this->get($url)->assertOk()->assertHeader('Content-Type', 'text/calendar; charset=utf-8')->getContent();

        $events = Reader::read($body)->select('VEVENT');
        $this->assertCount(1, $events);
        $event = reset($events);
        $this->assertSame(['20270105T071000Z', '20270105T074000Z', 'Tibu video call'],
            [(string) $event->DTSTART, (string) $event->DTEND, (string) $event->SUMMARY]);
        foreach (['Jane', 'Wanjiru', 'Private reason', $this->patient->email, 'meet.google', 'tibu-abcdefghijkl'] as $secret) {
            $this->assertStringNotContainsString($secret, $body);
        }
    }

    public function test_a_feed_address_stops_working(): void
    {
        $this->actingAs($this->doctor)->post(route('profile.calendar.feed'));
        $old = DoctorCalendar::sole()->feedUrl();
        $this->post(route('profile.calendar.feed'));
        $new = DoctorCalendar::sole()->feedUrl();

        $this->get($old)->assertNotFound();
        $this->get($new)->assertOk();
        $this->doctor->update(['is_active' => false]);
        auth()->logout();
        $this->get($new)->assertNotFound();
        $this->doctor->update(['is_active' => true]);
        $this->actingAs($this->doctor)->delete(route('profile.calendar.feed.stop'));
        $this->get($new)->assertNotFound();
        $this->assertStringNotContainsString('feed_token', (string) DB::table('activity_log')->pluck('properties'));
    }

    // The doctor's calendar in Tibu -------------------------------------------

    public function test_busy_times_are_not_offered(): void
    {
        Http::fake(['calendar.google.com/*' => Http::response($this->calendar(
            // Weekly at 9:00 Nairobi, with this Thursday's moved to 15:00.
            "UID:a\r\nSUMMARY:Secret surgery\r\nDTSTART;TZID=Africa/Nairobi:20261203T090000\r\nDTEND;TZID=Africa/Nairobi:20261203T100000\r\nRRULE:FREQ=WEEKLY",
            "UID:a\r\nRECURRENCE-ID;TZID=Africa/Nairobi:20270107T090000\r\nDTSTART;TZID=Africa/Nairobi:20270107T150000\r\nDTEND;TZID=Africa/Nairobi:20270107T153000",
            // 11:15 to 11:45 in Nairobi, given in London time.
            "UID:b\r\nDTSTART;TZID=Europe/London:20270107T081500\r\nDTEND;TZID=Europe/London:20270107T084500",
            "UID:c\r\nTRANSP:TRANSPARENT\r\nDTSTART:20270107T050000Z\r\nDTEND:20270107T130000Z",
            "UID:d\r\nSTATUS:CANCELLED\r\nDTSTART:20270107T050000Z\r\nDTEND:20270107T130000Z",
            "UID:x-1@appointments.tibu\r\nDTSTART:20270107T050000Z\r\nDTEND:20270107T130000Z",
            "UID:e\r\nDTSTART;VALUE=DATE:20270108\r\nDTEND;VALUE=DATE:20270109",
        ))]);

        $this->actingAs($this->doctor)->post(route('profile.calendar.busy'), ['busy_url' => self::GOOGLE])->assertSessionHasNoErrors();

        $free = fn (string $date) => collect($this->getJson('/api/appointments/available-slots?'.http_build_query(['doctor_id' => $this->staff->staff_id, 'date' => $date]))
            ->assertOk()->json('data'))->pluck('time')->all();
        $thursday = $free('2027-01-07');
        $this->assertContains('09:00', $thursday);
        $this->assertSame([], array_intersect(['11:00', '11:30', '15:00'], $thursday));
        $this->assertContains('12:00', $thursday);
        $this->assertContains('15:30', $thursday);
        $this->assertSame([], $free('2027-01-08'));
        $this->assertSame([], array_intersect(['09:00', '09:30'], $free('2027-01-14')));
        $this->assertStringNotContainsString('Secret surgery', json_encode(DB::table('doctor_busy_times')->get()));

        $this->delete(route('profile.calendar.busy.stop'));
        $this->assertSame(0, DoctorBusyTime::count());
        $this->assertContains('09:00', $free('2027-01-14'));
    }

    public function test_only_calendar_services_are_fetched(): void
    {
        Http::fake();
        $this->actingAs($this->doctor);

        foreach (['http://calendar.google.com/x.ics', 'https://127.0.0.1/x.ics', 'https://calendar.google.com.evil.example/x.ics',
            'https://calendar.google.com@evil.example/x.ics', 'https://user@calendar.google.com/x.ics', 'https://calendar.google.com:8080/x.ics', 'file:///etc/passwd'] as $url) {
            $this->post(route('profile.calendar.busy'), ['busy_url' => $url])->assertSessionHasErrors('busy_url');
        }

        Http::assertNothingSent();
    }

    public function test_a_failed_read_keeps_the_last_times_and_tells_the_doctor(): void
    {
        $event = $this->calendar("UID:a\r\nDTSTART:20270107T060000Z\r\nDTEND:20270107T070000Z");
        Http::fakeSequence()->push($event)->push('gone', 404)->push('<html>', 200)->push($event);
        $this->actingAs($this->doctor)->post(route('profile.calendar.busy'), ['busy_url' => self::GOOGLE])->assertSessionHasNoErrors();

        foreach (['refused', 'does not hold'] as $words) {
            $this->artisan('tibu:sync-calendars')->assertSuccessful();
            $this->assertStringContainsString($words, DoctorCalendar::sole()->busy_error);
            $this->assertSame(1, DoctorBusyTime::count());
        }
        $this->artisan('tibu:sync-calendars')->assertSuccessful();
        $this->assertNull(DoctorCalendar::sole()->busy_error);

        $row = DB::table('doctor_calendars')->sole();
        $this->assertStringNotContainsString('private-0123', $row->busy_url);
        $this->assertStringNotContainsString('private-0123', (string) DB::table('activity_log')->pluck('properties'));
    }

    public function test_an_address_that_can_not_be_read_is_not_kept(): void
    {
        Http::fake(['*' => Http::response('', 302, ['Location' => 'http://127.0.0.1/'])]);

        $this->actingAs($this->doctor)->post(route('profile.calendar.busy'), ['busy_url' => self::GOOGLE])->assertSessionHasErrors('busy_url');

        $this->assertNull(DoctorCalendar::sole()->busy_url);
        Http::assertSentCount(1);
    }

    public function test_the_settings_are_a_doctors_own(): void
    {
        $this->actingAs($this->doctor)->get(route('profile.edit'))->assertInertia(fn (Assert $p) => $p->where('calendar.busy_connected', false));
        foreach (['nurse', 'admin'] as $role) {
            $this->actingAs($this->person($role))->get(route('profile.edit'))->assertInertia(fn (Assert $p) => $p->where('calendar', null));
            $this->post(route('profile.calendar.feed'))->assertForbidden();
        }

        DoctorCalendar::create(['staff_id' => $this->staff->staff_id, 'meet_url' => self::MEET]);
        $this->staff->delete();
        $this->assertSame(0, DoctorCalendar::count());
    }
}
