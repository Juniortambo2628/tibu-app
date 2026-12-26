<?php

declare(strict_types=1);

namespace App\Security;

use App\Models\Passkey;
use App\Models\User;
use App\Support\FacilityBranding;
use Illuminate\Http\Request;
use RuntimeException;

/**
 * Passkeys (WebAuthn level 2) for facility staff, kept small on purpose:
 *
 * - Registration asks for no attestation ("none") and takes the public key
 *   the browser hands over (AuthenticatorAttestationResponse.getPublicKey(),
 *   SubjectPublicKeyInfo DER), so no CBOR/COSE parsing is needed. Signed in
 *   already, the person is only adding a key to their own account.
 * - Sign-in checks the browser's client data (type, challenge, origin), the
 *   authenticator data (relying party, user present and verified, counter)
 *   and the signature, with openssl.
 *
 * Supports ES256 (-7) and RS256 (-257): every platform passkey uses one.
 * User verification is required, so a passkey counts as two factors.
 */
class WebAuthn
{
    public const ES256 = -7;

    public const RS256 = -257;

    private const SESSION = 'webauthn.challenge';

    private const TIMEOUT_MS = 60000;

    public function __construct(private readonly Request $request) {}

    /** Options for navigator.credentials.create(), with a fresh challenge. */
    public function creationOptions(User $user): array
    {
        return [
            'challenge' => $this->newChallenge('create'),
            'rp' => ['id' => $this->rpId(), 'name' => FacilityBranding::name().' (Tibu)'],
            'user' => [
                // An opaque handle, not the database id.
                'id' => self::b64(hash_hmac('sha256', (tenant('id') ?? '').':'.$user->getKey(), (string) config('app.key'), true)),
                'name' => $user->email ?: $user->username,
                'displayName' => trim($user->first_name.' '.$user->last_name) ?: ($user->email ?: $user->username),
            ],
            'pubKeyCredParams' => [
                ['type' => 'public-key', 'alg' => self::ES256],
                ['type' => 'public-key', 'alg' => self::RS256],
            ],
            'timeout' => self::TIMEOUT_MS,
            'attestation' => 'none',
            'authenticatorSelection' => ['residentKey' => 'required', 'userVerification' => 'required'],
            'excludeCredentials' => $user->passkeys()->pluck('credential_id')
                ->map(fn ($id) => ['type' => 'public-key', 'id' => $id])->all(),
        ];
    }

    /** Options for navigator.credentials.get(): any passkey for this facility. */
    public function requestOptions(): array
    {
        return [
            'challenge' => $this->newChallenge('get'),
            'rpId' => $this->rpId(),
            'timeout' => self::TIMEOUT_MS,
            'userVerification' => 'required',
            'allowCredentials' => [],
        ];
    }

    /**
     * Check a new passkey from the browser and return what to store.
     *
     * @param  array{id: string, clientDataJSON: string, authenticatorData: string, publicKey: string, publicKeyAlgorithm: int}  $credential  base64url fields
     * @return array{credential_id: string, public_key: string, algorithm: int, sign_count: int}
     */
    public function verifyRegistration(array $credential): array
    {
        $this->checkClientData($credential['clientDataJSON'] ?? '', 'webauthn.create', 'create');
        $authData = self::unb64($credential['authenticatorData'] ?? '');
        $counter = $this->checkAuthenticatorData($authData);

        $algorithm = (int) ($credential['publicKeyAlgorithm'] ?? 0);
        if (! in_array($algorithm, [self::ES256, self::RS256], true)) {
            throw new RuntimeException('This passkey uses a key type Tibu does not support.');
        }

        $der = self::unb64($credential['publicKey'] ?? '');
        $pem = "-----BEGIN PUBLIC KEY-----\n".chunk_split(base64_encode($der), 64, "\n")."-----END PUBLIC KEY-----\n";
        $key = openssl_pkey_get_public($pem);
        $expected = $algorithm === self::ES256 ? OPENSSL_KEYTYPE_EC : OPENSSL_KEYTYPE_RSA;
        if ($key === false || openssl_pkey_get_details($key)['type'] !== $expected) {
            throw new RuntimeException('The passkey\'s public key could not be read.');
        }

        $id = $credential['id'] ?? '';
        if (! preg_match('/^[A-Za-z0-9_-]{16,512}$/', $id)) {
            throw new RuntimeException('The passkey\'s id is not valid.');
        }

        return ['credential_id' => $id, 'public_key' => $pem, 'algorithm' => $algorithm, 'sign_count' => $counter];
    }

    /**
     * Check a sign-in with a passkey. Returns the passkey (its counter and
     * last use updated) or throws.
     *
     * @param  array{id: string, clientDataJSON: string, authenticatorData: string, signature: string}  $assertion  base64url fields
     */
    public function verifyAssertion(array $assertion): Passkey
    {
        $passkey = Passkey::query()->where('credential_id', (string) ($assertion['id'] ?? ''))->first();
        if (! $passkey) {
            throw new RuntimeException('That passkey isn\'t registered at this facility.');
        }

        $clientDataJson = self::unb64($assertion['clientDataJSON'] ?? '');
        $this->checkClientData($assertion['clientDataJSON'] ?? '', 'webauthn.get', 'get');
        $authData = self::unb64($assertion['authenticatorData'] ?? '');
        $counter = $this->checkAuthenticatorData($authData);

        $signed = $authData.hash('sha256', $clientDataJson, true);
        $ok = openssl_verify($signed, self::unb64($assertion['signature'] ?? ''), $passkey->public_key, OPENSSL_ALGO_SHA256);
        if ($ok !== 1) {
            throw new RuntimeException('The passkey\'s signature didn\'t check out.');
        }

        // A counter that goes backwards suggests a cloned key (0 means the
        // authenticator doesn't count, as synced passkeys don't).
        if ($counter !== 0 && $counter <= $passkey->sign_count) {
            throw new RuntimeException('This passkey looks like a copy. Remove it and add it again.');
        }

        $passkey->forceFill(['sign_count' => $counter, 'last_used_at' => now()])->save();

        return $passkey;
    }

    public function rpId(): string
    {
        return $this->request->getHost();
    }

    public function origin(): string
    {
        return $this->request->getSchemeAndHttpHost();
    }

    private function newChallenge(string $ceremony): string
    {
        $challenge = self::b64(random_bytes(32));
        $this->request->session()->put(self::SESSION, ['ceremony' => $ceremony, 'challenge' => $challenge, 'at' => time()]);

        return $challenge;
    }

    /** The browser's signed-over client data must match this ceremony, challenge and site. */
    private function checkClientData(string $encoded, string $type, string $ceremony): void
    {
        $stored = $this->request->session()->pull(self::SESSION);
        $data = json_decode(self::unb64($encoded), true);

        $fresh = is_array($stored) && $stored['ceremony'] === $ceremony
            && time() - $stored['at'] <= self::TIMEOUT_MS / 1000 + 30;

        if (! $fresh || ! is_array($data)
            || ($data['type'] ?? null) !== $type
            || ! hash_equals($stored['challenge'], (string) ($data['challenge'] ?? ''))
            || ($data['origin'] ?? null) !== $this->origin()) {
            throw new RuntimeException('The passkey request expired or came from another site. Please try again.');
        }
    }

    /** Relying party hash, user present and verified flags; returns the counter. */
    private function checkAuthenticatorData(string $authData): int
    {
        if (strlen($authData) < 37 || ! hash_equals(hash('sha256', $this->rpId(), true), substr($authData, 0, 32))) {
            throw new RuntimeException('The passkey belongs to another site.');
        }

        $flags = ord($authData[32]);
        if (($flags & 0x01) === 0 || ($flags & 0x04) === 0) {
            throw new RuntimeException('The passkey didn\'t confirm it was you (fingerprint, face or PIN).');
        }

        return unpack('N', substr($authData, 33, 4))[1];
    }

    public static function b64(string $bytes): string
    {
        return rtrim(strtr(base64_encode($bytes), '+/', '-_'), '=');
    }

    public static function unb64(string $text): string
    {
        return (string) base64_decode(strtr($text, '-_', '+/'), true);
    }
}
