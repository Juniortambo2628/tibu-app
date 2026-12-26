<?php

declare(strict_types=1);

namespace Tests\Unit\Interop;

use App\Interop\KenyanPhone;
use App\Interop\NationalId;
use InvalidArgumentException;
use Tests\TestCase;

class NationalIdTest extends TestCase
{
    public function test_numbers_are_normalised_so_formatting_does_not_matter(): void
    {
        $this->assertSame('12345678', NationalId::make('national_id', ' 12 345-678 ')->value);
        $this->assertSame('AB123456', NationalId::make('passport', 'ab 123456')->value);
    }

    public function test_each_type_has_its_own_format(): void
    {
        $this->assertNull(NationalId::tryMake('national_id', '12AB5678'));
        $this->assertNull(NationalId::tryMake('national_id', '123'));
        $this->assertNull(NationalId::tryMake('unknown', '12345678'));
        $this->assertNull(NationalId::tryMake('national_id', null));
        $this->assertNotNull(NationalId::tryMake('birth_certificate', '123456789'));

        $this->expectException(InvalidArgumentException::class);
        NationalId::make('national_id', 'abc');
    }

    public function test_the_hash_is_stable_keyed_and_type_specific(): void
    {
        config(['tibu.interop.identity_key' => 'key-one']);
        $hash = NationalId::make('national_id', '12345678')->hash();

        $this->assertSame($hash, NationalId::make('national_id', '12 345 678')->hash());
        $this->assertSame(64, strlen($hash));
        $this->assertStringNotContainsString('12345678', $hash);
        // A plain (unkeyed) hash of the number would be guessable; ours is keyed.
        $this->assertNotSame(hash('sha256', 'national_id:12345678'), $hash);
        // Same digits as a different document type are a different person.
        $this->assertNotSame($hash, NationalId::make('birth_certificate', '12345678')->hash());

        config(['tibu.interop.identity_key' => 'key-two']);
        $this->assertNotSame($hash, NationalId::make('national_id', '12345678')->hash());
    }

    public function test_masking_shows_only_the_last_three_characters(): void
    {
        $this->assertSame('•••••678', NationalId::make('national_id', '12345678')->masked());
    }

    public function test_kenyan_mobile_numbers_are_normalised_for_sms(): void
    {
        foreach (['0712 345 678', '712345678', '254712345678', '+254 712-345-678', '0112345678'] as $raw) {
            $this->assertMatchesRegularExpression('/^\+254[17]\d{8}$/', (string) KenyanPhone::normalise($raw), $raw);
        }
        $this->assertSame('+254712345678', KenyanPhone::normalise('0712345678'));
        $this->assertNull(KenyanPhone::normalise('020 123 4567'));
        $this->assertNull(KenyanPhone::normalise(null));
        $this->assertSame('+2547•• ••• 678', KenyanPhone::mask('+254712345678'));
    }
}
