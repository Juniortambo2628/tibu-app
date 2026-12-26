<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Passkey;
use App\Models\Role;
use App\Models\User;
use App\Security\WebAuthn;
use Database\Seeders\RolePermissionsSeeder;
use Database\Seeders\SyncSpatieRolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use OpenSSLAsymmetricKey;
use Tests\TestCase;

/**
 * Passkeys (Onboarding v2, phase 2c). A software "authenticator" made with
 * openssl stands in for the phone or laptop.
 */
class PasskeyTest extends TestCase
{
    use RefreshDatabase;

    private const ORIGIN = 'http://localhost';

    private OpenSSLAsymmetricKey $key;

    protected function setUp(): void
    {
        parent::setUp();
        $this->key = openssl_pkey_new(['private_key_type' => OPENSSL_KEYTYPE_EC, 'curve_name' => 'prime256v1']);
    }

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

    private function clientData(string $type, string $challenge, string $origin = self::ORIGIN): string
    {
        return WebAuthn::b64(json_encode(['type' => $type, 'challenge' => $challenge, 'origin' => $origin]));
    }

    private function authData(int $counter = 0, int $flags = 0x05, string $rpId = 'localhost'): string
    {
        return hash('sha256', $rpId, true).chr($flags).pack('N', $counter);
    }

    private function publicKeyDer(): string
    {
        $pem = openssl_pkey_get_details($this->key)['key'];

        return base64_decode(preg_replace('/-----[^-]+-----|\s/', '', $pem));
    }

    /** What the browser sends after navigator.credentials.create(). */
    private function register(User $user, string $id = 'cred-abcdefghijklmnop'): void
    {
        $options = $this->actingAs($user)->postJson('/security/passkeys/options')->assertOk()->json();

        $this->actingAs($user)->post('/security/passkeys', [
            'name' => 'Reception laptop',
            'credential' => [
                'id' => $id,
                'clientDataJSON' => $this->clientData('webauthn.create', $options['challenge']),
                'authenticatorData' => WebAuthn::b64($this->authData()),
                'publicKey' => WebAuthn::b64($this->publicKeyDer()),
                'publicKeyAlgorithm' => WebAuthn::ES256,
            ],
        ])->assertSessionHasNoErrors()->assertSessionHas('success');
    }

    /** What the browser sends after navigator.credentials.get(). */
    private function assertion(string $challenge, array $overrides = []): array
    {
        $clientData = $overrides['clientDataJSON'] ?? $this->clientData('webauthn.get', $challenge);
        $authData = $overrides['authData'] ?? $this->authData(1);
        openssl_sign($authData.hash('sha256', WebAuthn::unb64($clientData), true), $signature, $this->key, OPENSSL_ALGO_SHA256);

        return [
            'id' => $overrides['id'] ?? 'cred-abcdefghijklmnop',
            'clientDataJSON' => $clientData,
            'authenticatorData' => WebAuthn::b64($authData),
            'signature' => WebAuthn::b64($overrides['signature'] ?? $signature),
        ];
    }

    private function signInOptions(): array
    {
        return $this->postJson('/login/passkey/options')->assertOk()->json();
    }

    public function test_the_options_ask_for_a_verified_discoverable_passkey_for_this_site(): void
    {
        $user = $this->admin();
        $options = $this->actingAs($user)->postJson('/security/passkeys/options')->assertOk()->json();

        $this->assertSame('localhost', $options['rp']['id']);
        $this->assertSame('none', $options['attestation']);
        $this->assertSame('required', $options['authenticatorSelection']['userVerification']);
        $this->assertSame(43, strlen($options['challenge'])); // 32 random bytes
        $this->assertNotSame((string) $user->getKey(), WebAuthn::unb64($options['user']['id']));
    }

    public function test_a_passkey_can_be_added_and_used_to_sign_in(): void
    {
        $user = $this->admin();
        $this->register($user);

        $passkey = Passkey::sole();
        $this->assertSame($user->getKey(), $passkey->user_id);
        $this->assertSame('Reception laptop', $passkey->name);
        $this->assertStringStartsWith('-----BEGIN PUBLIC KEY-----', $passkey->public_key);

        auth()->logout();
        $options = $this->signInOptions();
        $this->post('/login/passkey', ['credential' => $this->assertion($options['challenge'])])
            ->assertSessionHasNoErrors()
            ->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($user);
        $this->assertSame(1, $passkey->fresh()->sign_count);
        $this->assertNotNull($passkey->fresh()->last_used_at);
    }

    public function test_sign_in_refuses_a_bad_signature_another_site_or_a_reused_challenge(): void
    {
        $user = $this->admin();
        $this->register($user);
        auth()->logout();

        // Wrong signature.
        $options = $this->signInOptions();
        $this->post('/login/passkey', ['credential' => $this->assertion($options['challenge'], ['signature' => str_repeat('x', 70)])])
            ->assertSessionHasErrors('passkey');

        // Signed for another website.
        $options = $this->signInOptions();
        $this->post('/login/passkey', ['credential' => $this->assertion($options['challenge'], [
            'clientDataJSON' => $this->clientData('webauthn.get', $options['challenge'], 'https://evil.example'),
        ])])->assertSessionHasErrors('passkey');

        // Another relying party.
        $options = $this->signInOptions();
        $this->post('/login/passkey', ['credential' => $this->assertion($options['challenge'], [
            'authData' => $this->authData(1, 0x05, 'evil.example'),
        ])])->assertSessionHasErrors('passkey');

        // No fingerprint/face/PIN (user verified flag off).
        $options = $this->signInOptions();
        $this->post('/login/passkey', ['credential' => $this->assertion($options['challenge'], [
            'authData' => $this->authData(1, 0x01),
        ])])->assertSessionHasErrors('passkey');

        // A challenge works once: it is used up by the sign-in.
        $options = $this->signInOptions();
        $this->post('/login/passkey', ['credential' => $this->assertion($options['challenge'])])->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($user);
        $this->assertNull(session('webauthn.challenge'));
    }

    public function test_a_counter_that_goes_backwards_is_refused(): void
    {
        $user = $this->admin();
        $this->register($user);
        Passkey::sole()->forceFill(['sign_count' => 5])->save();
        auth()->logout();

        $options = $this->signInOptions();
        $this->post('/login/passkey', ['credential' => $this->assertion($options['challenge'], ['authData' => $this->authData(3)])])
            ->assertSessionHasErrors('passkey');
        $this->assertGuest();
    }

    public function test_an_unknown_passkey_is_refused(): void
    {
        $options = $this->signInOptions();
        $this->post('/login/passkey', ['credential' => $this->assertion($options['challenge'], ['id' => 'not-registered-anywhere'])])
            ->assertSessionHasErrors('passkey');
        $this->assertGuest();
    }

    public function test_registration_checks_the_challenge_and_key(): void
    {
        $user = $this->admin();
        $this->actingAs($user)->postJson('/security/passkeys/options');

        $this->actingAs($user)->post('/security/passkeys', [
            'name' => 'Laptop',
            'credential' => [
                'id' => 'cred-abcdefghijklmnop',
                'clientDataJSON' => $this->clientData('webauthn.create', 'not-the-challenge'),
                'authenticatorData' => WebAuthn::b64($this->authData()),
                'publicKey' => WebAuthn::b64($this->publicKeyDer()),
                'publicKeyAlgorithm' => WebAuthn::ES256,
            ],
        ])->assertSessionHasErrors('passkey');

        $options = $this->actingAs($user)->postJson('/security/passkeys/options')->json();
        $this->actingAs($user)->post('/security/passkeys', [
            'name' => 'Laptop',
            'credential' => [
                'id' => 'cred-abcdefghijklmnop',
                'clientDataJSON' => $this->clientData('webauthn.create', $options['challenge']),
                'authenticatorData' => WebAuthn::b64($this->authData()),
                'publicKey' => WebAuthn::b64('not a key'),
                'publicKeyAlgorithm' => WebAuthn::ES256,
            ],
        ])->assertSessionHasErrors('passkey');

        $this->assertSame(0, Passkey::count());
    }

    public function test_a_passkey_is_removed_with_the_password_and_only_by_its_owner(): void
    {
        $user = $this->admin();
        $this->register($user);
        $passkey = Passkey::sole();

        $other = User::factory()->create(['role_id' => $user->role_id]);
        $other->assignRole('admin');
        $this->actingAs($other)->delete("/security/passkeys/{$passkey->id}", ['password' => 'password'])->assertNotFound();

        $this->actingAs($user)->delete("/security/passkeys/{$passkey->id}", ['password' => 'wrong'])->assertSessionHasErrors('password');
        $this->actingAs($user)->delete("/security/passkeys/{$passkey->id}", ['password' => 'password'])->assertSessionHas('success');
        $this->assertSame(0, Passkey::count());
    }
}
