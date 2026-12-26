<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Security\Totp;
use PHPUnit\Framework\TestCase;

/** RFC 6238 time-based codes, as authenticator apps make them. */
class TotpTest extends TestCase
{
    /** "12345678901234567890" in base32: the RFC 6238 SHA-1 test key. */
    private const RFC_KEY = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

    public function test_codes_match_the_rfc_6238_test_vectors(): void
    {
        // The RFC lists 8-digit codes; apps show the last 6.
        $this->assertSame('287082', Totp::code(self::RFC_KEY, 59));
        $this->assertSame('081804', Totp::code(self::RFC_KEY, 1111111109));
        $this->assertSame('005924', Totp::code(self::RFC_KEY, 1234567890));
        $this->assertSame('279037', Totp::code(self::RFC_KEY, 2000000000));
    }

    public function test_one_step_of_clock_drift_is_allowed_but_not_more(): void
    {
        $t = 1_700_000_000;
        $code = Totp::code(self::RFC_KEY, $t);

        $this->assertNotNull(Totp::verify(self::RFC_KEY, $code, time: $t + 30));
        $this->assertNotNull(Totp::verify(self::RFC_KEY, $code, time: $t - 30));
        $this->assertNull(Totp::verify(self::RFC_KEY, $code, time: $t + 90));
        $this->assertNull(Totp::verify(self::RFC_KEY, 'abc123', time: $t));
    }

    public function test_new_secrets_are_random_base32_and_work(): void
    {
        $a = Totp::secret();
        $this->assertMatchesRegularExpression('/^[A-Z2-7]{32}$/', $a);
        $this->assertNotSame($a, Totp::secret());
        $this->assertNotNull(Totp::verify($a, Totp::code($a)));
    }

    public function test_the_uri_is_what_authenticator_apps_read(): void
    {
        $this->assertSame(
            'otpauth://totp/Lakeside%20%28Tibu%29:amina%40lakeside.example?secret=ABC&issuer=Lakeside%20%28Tibu%29&digits=6&period=30',
            Totp::uri('ABC', 'amina@lakeside.example', 'Lakeside (Tibu)'),
        );
    }
}
