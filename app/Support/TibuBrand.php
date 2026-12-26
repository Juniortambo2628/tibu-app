<?php

declare(strict_types=1);

namespace App\Support;

/**
 * The official Tibu brand: the one place its name, colour and logo files are
 * named. Blade uses <x-tibu-logo> / <x-tibu-favicon>; React reads the shared
 * `brand` prop (useBrand()). A facility's own logo, when set, comes from
 * FacilityBranding.
 */
final class TibuBrand
{
    public const NAME = 'Tibu';

    /** Brand pink, the background of the mark. */
    public const COLOR = '#FF0C64';

    /** The mark: the white "Tibu" wordmark on the pink square (app icon, favicon). */
    public const MARK = '/assets/img/logo/tibu-mark.svg';

    /** The wordmark alone, white on transparent, for dark or pink backgrounds. */
    public const EMBLEM = '/assets/img/logo/tibu-emblem.svg';

    /** The mark as PNG, for email (mail apps don't show SVG) and app icons. */
    public const MARK_PNG = '/assets/img/logo/tibu-mark-192.png';

    /** The wordmark: white for dark backgrounds, pink for light ones. */
    public const LOCKUP_LIGHT = '/assets/img/logo/tibu-logo-light.svg';

    public const LOCKUP_DARK = '/assets/img/logo/tibu-logo-dark.svg';

    /** @return array{name: string, color: string, mark: string, emblem: string, lockup: array{light: string, dark: string}} */
    public static function toArray(): array
    {
        return [
            'name' => self::NAME,
            'color' => self::COLOR,
            'mark' => self::MARK,
            'emblem' => self::EMBLEM,
            'lockup' => ['light' => self::LOCKUP_LIGHT, 'dark' => self::LOCKUP_DARK],
        ];
    }
}
