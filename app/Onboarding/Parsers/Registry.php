<?php

declare(strict_types=1);

namespace App\Onboarding\Parsers;

/** Which parser reads which document type (see DocumentTypes "parser"). */
final class Registry
{
    private const PARSERS = [
        'kmpdc_licence' => KmpdcLicenceParser::class,
        'odpc_cert' => OdpcCertificateParser::class,
        'business_reg' => IncorporationParser::class,
        'cr12' => Cr12Parser::class,
        'county_permit' => NairobiPermitParser::class,
        'kra_pin' => KraPinParser::class,
    ];

    public static function for(string $type): Parser
    {
        $class = self::PARSERS[$type] ?? ManualParser::class;

        return new $class;
    }
}
