<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Mail\CoAdminInvite;
use App\Models\Role;
use App\Models\User;
use App\Security\Totp;
use App\Security\TwoFactor;
use Database\Seeders\RolePermissionsSeeder;
use Database\Seeders\SyncSpatieRolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** Two-step sign-in, recovery codes and co-admin invites (Onboarding v2, phase 2c). */
class TwoFactorTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        foreach (['admin', 'doctor', 'nurse', 'receptionist', 'lab_technician', 'pharmacist', 'patient'] as $name) {
            Role::firstOrCreate(['role_name' => $name]);
        }
        $this->seed(SyncSpatieRolesSeeder::class);
        $this->seed(RolePermissionsSeeder::class);

        $user = User::factory()->create(['role_id' => Role::where('role_name', 'admin')->value('role_id')]);
        $user->assignRole('admin');

        return $user;
    }

    /** An admin with two-step sign-in already on. */
    private function adminWithTwoFactor(): array
    {
        $user = $this->admin();
        $secret = Totp::secret();
        $codes = app(TwoFactor::class)->enable($user, $secret);

        return [$user->fresh(), $secret, $codes];
    }

    public function test_turning_it_on_needs_the_password_and_a_code_from_the_app(): void
    {
        $user = $this->admin();

        $this->actingAs($user)->post('/security/two-factor', ['password' => 'wrong'])
            ->assertSessionHasErrors('password');

        $this->actingAs($user)->post('/security/two-factor', ['password' => 'password'])
            ->assertRedirect('/security');

        $this->actingAs($user)->get('/security')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Profile/Security')
                ->where('enabled', false)
                ->has('setup.uri')
                ->has('setup.secret'));
        $secret = session('two_factor.pending');
        $this->assertMatchesRegularExpression('/^[A-Z2-7]{32}$/', $secret);

        $this->actingAs($user)->post('/security/two-factor/confirm', ['code' => '000000'])
            ->assertSessionHasErrors('code');
        $this->assertFalse($user->fresh()->hasTwoFactor());

        $this->actingAs($user)->post('/security/two-factor/confirm', ['code' => Totp::code($secret)])
            ->assertRedirect('/security')
            ->assertSessionHas('two_factor.codes', fn ($codes) => count($codes) === TwoFactor::RECOVERY_CODES);

        $user->refresh();
        $this->assertTrue($user->hasTwoFactor());
        // Stored encrypted, never in plain text.
        $this->assertNotSame($secret, $user->getRawOriginal('two_factor_secret'));
        $this->assertArrayNotHasKey('two_factor_secret', $user->toArray());
    }

    public function test_sign_in_then_asks_for_a_code(): void
    {
        [$user, $secret] = $this->adminWithTwoFactor();

        $this->post('/login', ['email' => $user->email, 'password' => 'password'])
            ->assertRedirect('/two-factor-challenge');
        $this->assertGuest();

        $this->get('/two-factor-challenge')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Auth/TwoFactorChallenge'));

        $this->post('/two-factor-challenge', ['code' => '000000'])->assertSessionHasErrors('code');
        $this->assertGuest();

        $code = Totp::code($secret);
        $this->post('/two-factor-challenge', ['code' => $code])->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($user);

        // The same code can't be used again.
        auth()->logout();
        $this->post('/login', ['email' => $user->email, 'password' => 'password']);
        $this->post('/two-factor-challenge', ['code' => $code])->assertSessionHasErrors('code');
        $this->assertGuest();
    }

    public function test_a_recovery_code_works_once(): void
    {
        [$user, , $codes] = $this->adminWithTwoFactor();

        $this->post('/login', ['email' => $user->email, 'password' => 'password']);
        $this->post('/two-factor-challenge', ['code' => strtoupper($codes[0])])->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($user);
        $this->assertCount(TwoFactor::RECOVERY_CODES - 1, $user->fresh()->two_factor_recovery_codes);

        auth()->logout();
        $this->post('/login', ['email' => $user->email, 'password' => 'password']);
        $this->post('/two-factor-challenge', ['code' => $codes[0]])->assertSessionHasErrors('code');
    }

    public function test_the_challenge_needs_the_password_step_first(): void
    {
        $this->get('/two-factor-challenge')->assertRedirect('/login');
        $this->post('/two-factor-challenge', ['code' => '123456'])->assertRedirect('/login');
        $this->assertGuest();
    }

    public function test_recovery_codes_can_be_replaced_and_it_can_be_turned_off(): void
    {
        [$user, , $codes] = $this->adminWithTwoFactor();

        $this->actingAs($user)->post('/security/recovery-codes', ['password' => 'password'])
            ->assertSessionHas('two_factor.codes');
        $this->assertEmpty(array_intersect($codes, $user->fresh()->two_factor_recovery_codes));

        $this->actingAs($user)->delete('/security/two-factor', ['password' => 'wrong'])->assertSessionHasErrors('password');
        $this->assertTrue($user->fresh()->hasTwoFactor());

        $this->actingAs($user)->delete('/security/two-factor', ['password' => 'password'])->assertRedirect('/security');
        $this->assertFalse($user->fresh()->hasTwoFactor());
    }

    public function test_an_admin_can_invite_a_co_admin_who_chooses_their_own_password(): void
    {
        Mail::fake();
        $admin = $this->admin();

        $this->actingAs($admin)->post('/users/invite-admin', [
            'first_name' => 'Peter', 'last_name' => 'Mwangi', 'email' => 'peter@lakeside.example',
        ])->assertSessionHasNoErrors()->assertSessionHas('success');

        $invitee = User::query()->where('email', 'peter@lakeside.example')->firstOrFail();
        $this->assertTrue($invitee->hasRole('admin'));

        $url = null;
        Mail::assertSent(CoAdminInvite::class, function (CoAdminInvite $mail) use (&$url) {
            $url = $mail->url;

            return $mail->hasTo('peter@lakeside.example') && str_contains($mail->render(), 'Choose my password');
        });
        $this->assertStringContainsString('/reset-password/', $url);

        // Same email twice is refused.
        $this->actingAs($admin)->post('/users/invite-admin', [
            'first_name' => 'P', 'last_name' => 'M', 'email' => 'peter@lakeside.example',
        ])->assertSessionHasErrors('email');

        // The checklist now counts the co-admin.
        $this->actingAs($admin)->get('/setup')
            ->assertInertia(fn (Assert $page) => $page->where('steps.4.key', 'co_admin')->where('steps.4.done', true));
    }
}
