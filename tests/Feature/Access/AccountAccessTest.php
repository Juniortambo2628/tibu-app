<?php

namespace Tests\Feature\Access;

use App\Models\Appointment;
use App\Models\Staff;
use App\Models\User;
use App\Notifications\ClaimGuestAccount;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as GoogleUser;

/** Who can get into an account: deactivated staff, guests, unconfirmed emails. */
class AccountAccessTest extends AccessTestCase
{
    private const PASSWORD = 'Str0ng!Passw0rd';

    private function registration(array $with = []): array
    {
        return [
            'first_name' => 'New', 'last_name' => 'Person', 'username' => 'newperson',
            'email' => 'new@example.com', 'phone' => '0700000000',
            'password' => self::PASSWORD, 'password_confirmation' => self::PASSWORD,
            ...$with,
        ];
    }

    private function google(string $email, bool $verified = true): void
    {
        $user = (new GoogleUser)->setRaw(['email_verified' => $verified])->map(['id' => 'g-1', 'email' => $email]);
        $user->token = 'token';
        Socialite::shouldReceive('driver->redirectUrl->user')->andReturn($user);
    }

    // Deactivated accounts ----------------------------------------------------

    public function test_a_deactivated_person_cannot_sign_in(): void
    {
        $user = $this->person('doctor', ['is_active' => false, 'password' => Hash::make(self::PASSWORD)]);

        $this->post('/login', ['email' => $user->email, 'password' => self::PASSWORD])
            ->assertSessionHasErrors(['email' => User::DEACTIVATED_MESSAGE]);
        $this->assertGuest();

        // The wrong password doesn't reveal that the account is deactivated.
        $this->post('/login', ['email' => $user->email, 'password' => 'wrong'])
            ->assertSessionHasErrors(['email' => trans('auth.failed')]);
    }

    public function test_deactivating_someone_ends_their_session(): void
    {
        $user = $this->person('doctor');
        $this->actingAs($user)->get('/consultations')->assertOk();

        User::whereKey($user->getKey())->update(['is_active' => false]);
        Auth::forgetGuards();
        $this->actingAs($user->fresh())->get('/consultations')->assertRedirect(route('login'));
        $this->assertGuest('web');
    }

    public function test_a_deactivated_persons_api_token_stops_working(): void
    {
        $user = $this->person('admin');
        $token = $user->createToken('integration')->plainTextToken;
        $this->withToken($token)->getJson('/api/v1/payments')->assertOk();

        User::whereKey($user->getKey())->update(['is_active' => false]);
        Auth::forgetGuards();
        $this->withToken($token)->getJson('/api/v1/payments')->assertForbidden();
    }

    public function test_a_deactivated_person_cannot_sign_in_with_google(): void
    {
        $user = $this->person('doctor', ['is_active' => false]);
        $this->google($user->email);

        $this->withSession(['auth_role' => 'staff'])->get('/auth/google/callback')
            ->assertRedirect(route('login.staff'))->assertSessionHasErrors('email');
        $this->assertGuest();
    }

    public function test_an_active_person_still_signs_in(): void
    {
        $user = $this->person('doctor', ['password' => Hash::make(self::PASSWORD)]);

        $this->post('/login', ['email' => $user->email, 'password' => self::PASSWORD])->assertRedirect(route('dashboard'));
        $this->assertAuthenticatedAs($user);
        $this->get('/dashboard')->assertOk();
    }

    // Guests' accounts --------------------------------------------------------

    public function test_registering_with_a_guests_email_changes_nothing_and_emails_the_owner(): void
    {
        $guest = $this->patient(['status' => 'provisional', 'email' => 'guest@example.com', 'first_name' => 'Real', 'email_verified_at' => null]);

        $this->post('/register', $this->registration(['email' => 'guest@example.com']))
            ->assertRedirect(route('login.patient'))->assertSessionHas('status');

        $this->assertGuest();
        $this->assertSame('Real', $guest->fresh()->first_name);
        $this->assertSame('provisional', $guest->fresh()->status);
        Notification::assertSentTo($guest, ClaimGuestAccount::class);
    }

    public function test_the_emailed_link_gives_the_guest_their_account(): void
    {
        $guest = $this->patient(['status' => 'provisional', 'email' => 'guest@example.com', 'email_verified_at' => null]);
        $this->post('/register', $this->registration(['email' => 'guest@example.com']));

        $url = null;
        Notification::assertSentTo($guest, ClaimGuestAccount::class, function ($notification) use ($guest, &$url) {
            $url = $notification->toMail($guest)->actionUrl;

            return true;
        });
        $this->assertStringContainsString('/f/'.tenant('id').'/reset-password/', $url);
        $this->get($url)->assertOk();

        $this->post('/reset-password', [
            'token' => basename(parse_url($url, PHP_URL_PATH)),
            'email' => 'guest@example.com',
            'password' => self::PASSWORD, 'password_confirmation' => self::PASSWORD,
        ])->assertRedirect(route('login'));

        $this->assertSame('active', $guest->fresh()->status);
        $this->post('/login', ['email' => 'guest@example.com', 'password' => self::PASSWORD]);
        $this->get('/appointments')->assertOk();
    }

    public function test_a_guest_signing_in_with_the_emailed_password_has_confirmed_their_email(): void
    {
        $guest = $this->patient(['status' => 'provisional', 'email_verified_at' => null, 'password' => Hash::make('emailed-pw')]);

        $this->post('/login', ['email' => $guest->email, 'password' => 'emailed-pw']);

        $this->get('/appointments')->assertOk();
    }

    public function test_a_guest_booking_shows_only_what_the_visitor_typed(): void
    {
        Staff::factory()->create(['user_id' => $this->person('doctor')->user_id]);
        $owner = $this->patient(['first_name' => 'Strangername', 'phone' => '0711222333']);

        $this->followingRedirects()->post('/guest-appointment', [
            'name' => 'Vera Visitor', 'email' => $owner->email, 'phone' => '0700000000',
            'date' => now()->addDay()->toDateString(), 'time' => '10:00', 'reason' => 'Check-up', 'type' => 'telehealth',
        ])->assertOk()->assertDontSee('Strangername')->assertDontSee('0711222333')
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('appointment.patient_name', 'Vera Visitor')
                ->where('appointment.patient_phone', '0700000000'));

        $this->get(route('telehealth.payment', Appointment::sole()->telehealth_payment_token))
            ->assertOk()->assertDontSee('Strangername')->assertDontSee('0711222333')
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('appointment.appointment_id', Appointment::sole()->appointment_id)
                ->has('appointment.appointment_date')
                ->has('appointment.telehealth_payment_amount')
                ->missing('appointment.patient'));
    }

    // Confirming the email address ---------------------------------------------

    public function test_a_new_patient_confirms_their_email_before_seeing_anything(): void
    {
        $this->post('/register', $this->registration())->assertRedirect(route('dashboard', absolute: false));

        $user = User::where('email', 'new@example.com')->sole();
        $this->get('/dashboard')->assertRedirect(route('verification.notice'));
        $this->get('/appointments')->assertRedirect(route('verification.notice'));

        $url = null;
        Notification::assertSentTo($user, VerifyEmail::class, function ($notification) use ($user, &$url) {
            $url = $notification->toMail($user)->actionUrl;

            return true;
        });
        $this->get($url)->assertRedirect();
        $this->assertTrue($user->fresh()->hasVerifiedEmail());
        $this->get('/dashboard')->assertOk();
    }

    public function test_accounts_made_by_staff_need_no_confirmation(): void
    {
        $this->actingAs($this->person('admin'))->post('/users', [
            'first_name' => 'Nia', 'last_name' => 'Nurse', 'email' => 'nia@example.com',
            'username' => 'nia', 'role' => 'nurse', 'password' => self::PASSWORD, 'password_confirmation' => self::PASSWORD,
        ])->assertSessionHasNoErrors();

        $this->assertNotNull(User::where('email', 'nia@example.com')->sole()->email_verified_at);
    }

    public function test_changing_your_email_asks_you_to_confirm_the_new_one(): void
    {
        $user = $this->patient(['email' => 'old@example.com']);

        $this->actingAs($user)->patch('/profile', [
            'first_name' => $user->first_name, 'last_name' => $user->last_name,
            'username' => $user->username, 'email' => 'changed@example.com',
        ])->assertSessionHasNoErrors();

        Notification::assertSentTo($user, VerifyEmail::class);
        $this->get('/appointments')->assertRedirect(route('verification.notice'));
        $this->get('/profile')->assertOk();
    }

    public function test_the_migration_confirms_existing_people_but_not_guests(): void
    {
        $member = $this->patient(['email_verified_at' => null]);
        $guest = $this->patient(['email_verified_at' => null, 'status' => 'provisional']);

        (require database_path('migrations/tenant/2026_12_26_000000_mark_existing_users_email_verified.php'))->up();

        $this->assertNotNull($member->fresh()->email_verified_at);
        $this->assertNull($guest->fresh()->email_verified_at);
    }

    // Google and passwords -------------------------------------------------------

    public function test_google_retires_the_password_of_an_account_whose_email_was_never_confirmed(): void
    {
        $user = $this->patient(['email_verified_at' => null, 'password' => Hash::make(self::PASSWORD)]);
        $this->google($user->email);

        $this->get('/auth/google/callback')->assertRedirect(route('dashboard', absolute: false));

        $this->assertAuthenticatedAs($user);
        $this->assertTrue($user->fresh()->hasVerifiedEmail());
        $this->assertFalse(Hash::check(self::PASSWORD, $user->fresh()->password));
    }

    public function test_google_leaves_a_confirmed_accounts_password_alone(): void
    {
        $user = $this->patient(['password' => Hash::make(self::PASSWORD)]);
        $this->google($user->email);

        $this->get('/auth/google/callback');

        $this->assertAuthenticatedAs($user);
        $this->assertTrue(Hash::check(self::PASSWORD, $user->fresh()->password));
    }

    public function test_an_address_google_has_not_confirmed_opens_nothing(): void
    {
        $user = $this->patient();
        $this->google($user->email, verified: false);

        $this->get('/auth/google/callback')->assertRedirect(route('login.patient'));
        $this->assertGuest();
    }

    public function test_changing_a_password_signs_out_other_sessions_but_not_this_one(): void
    {
        $user = $this->patient(['password' => Hash::make(self::PASSWORD)]);
        $this->post('/login', ['email' => $user->email, 'password' => self::PASSWORD]);
        $this->get('/appointments')->assertOk();

        // Changed here: still signed in.
        $this->put('/password', [
            'current_password' => self::PASSWORD, 'password' => 'An0ther!Passw0rd', 'password_confirmation' => 'An0ther!Passw0rd',
        ])->assertSessionHasNoErrors();
        Auth::forgetGuards();
        $this->get('/appointments')->assertOk();

        // Changed elsewhere (a reset): signed out.
        User::whereKey($user->getKey())->update(['password' => Hash::make('Elsewhere!1')]);
        Auth::forgetGuards();
        $this->get('/appointments')->assertRedirect(route('login'));
    }
}
