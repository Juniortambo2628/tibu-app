<?php

declare(strict_types=1);

namespace App\Support;

use App\Models\Setting;
use Illuminate\Database\QueryException;

/**
 * The current facility's identity — name, logo, contact and payment details.
 *
 * Every facility on Tibu has its own identity, so never hardcode a clinic
 * name, logo or till number. Values come from the facility's own settings
 * (editable under Website settings → Branding / Billing), falling back to the
 * facility name given at provisioning, then to Tibu defaults.
 */
final class FacilityBranding
{
    public const DEFAULT_LOGO = TibuBrand::MARK;

    /** Used until the facility sets its own telehealth fee (KES). */
    public const DEFAULT_TELEHEALTH_FEE = 4000;

    private const KEYS = [
        'clinic_name', 'clinic_logo', 'contact_email', 'contact_phone',
        'contact_address', 'telehealth_fee', 'mpesa_till_number',
        'brand_color', 'clinic_favicon', 'contact_hours',
    ];

    /** The kit's dark side panel (`.okjt-contrast` in resources/css/okjt-theme.css). */
    private const DARK_PANEL = '#1c1b1b';

    /** @return array<string, string|null> */
    public static function settings(): array
    {
        if (! tenancy()->initialized) {
            return [];
        }

        try {
            return Setting::query()->whereIn('key', self::KEYS)->pluck('value', 'key')->all();
        } catch (QueryException) {
            // The facility database isn't migrated yet (e.g. during provisioning).
            return [];
        }
    }

    public static function name(?array $settings = null): string
    {
        $settings ??= self::settings();

        return self::filled($settings['clinic_name'] ?? null)
            ?? (tenancy()->initialized ? self::filled(tenant('name')) : null)
            ?? (string) config('app.name', 'Tibu');
    }

    public static function logoUrl(?array $settings = null): string
    {
        $settings ??= self::settings();
        $logo = self::filled($settings['clinic_logo'] ?? null);

        if ($logo === null) {
            return self::DEFAULT_LOGO;
        }

        if (preg_match('#^(https?://|/)#', $logo)) {
            return $logo;
        }

        // An upload from the website settings, stored on the facility's disk.
        return route('tenant.files', ['path' => $logo]);
    }

    /**
     * Absolute logo URL for email headers: the facility's own logo, or the
     * Tibu mark as PNG (mail apps don't show SVG).
     */
    public static function emailLogoUrl(?array $settings = null): string
    {
        $logo = self::logoUrl($settings);

        return url($logo === self::DEFAULT_LOGO ? TibuBrand::MARK_PNG : $logo);
    }

    /** The facility's own brand colour (#rrggbb), or null for Tibu pink. */
    public static function brandColor(?array $settings = null): ?string
    {
        $settings ??= self::settings();
        $colour = self::filled($settings['brand_color'] ?? null);

        return Colour::isHex($colour) ? strtolower($colour) : null;
    }

    /**
     * CSS that points the theme's accent (okjt.config.js) at the facility's colour,
     * or null when it uses Tibu pink. Only built from a validated #rrggbb.
     */
    public static function brandCss(?array $settings = null): ?string
    {
        $colour = self::brandColor($settings);
        if ($colour === null) {
            return null;
        }

        $strong = Colour::mix($colour, -0.16);

        // The OKJT kit's theme (okjt.config.js): the kit sets links and small
        // labels in accent, so that is the deeper shade, and the brand colour
        // itself is accentSoft. The dark side panel has its own accent, a light
        // one; 5.5 leaves room for the tint behind the chosen row.
        $onDark = Colour::lightenFor($colour, self::DARK_PANEL, 5.5);

        return sprintf(
            ':root{--color-accent:%2$s;--color-accent-strong:%3$s;--color-accent-dark:%4$s;--color-accent-soft:%1$s;'
            .'--color-action:%2$s;}'
            .':root .okjt-contrast{--color-accent:%5$s;--color-accent-strong:%6$s;--color-accent-dark:%7$s;'
            .'--color-accent-soft:%1$s;}',
            $colour,
            $strong,
            Colour::mix($colour, -0.28),
            Colour::mix($colour, -0.4),
            $onDark,
            Colour::mix($onDark, 0.2),
            Colour::mix($onDark, 0.35),
        );
    }

    /** The facility's own favicon, or null for the Tibu mark. */
    public static function faviconUrl(?array $settings = null): ?string
    {
        $settings ??= self::settings();
        $icon = self::filled($settings['clinic_favicon'] ?? null);

        return $icon === null ? null : route('tenant.files', ['path' => $icon]);
    }

    public static function telehealthFee(?array $settings = null): float
    {
        $settings ??= self::settings();
        $fee = (float) preg_replace('/[^0-9.]/', '', (string) ($settings['telehealth_fee'] ?? ''));

        return $fee > 0 ? $fee : (float) self::DEFAULT_TELEHEALTH_FEE;
    }

    public static function tillNumber(?array $settings = null): ?string
    {
        $settings ??= self::settings();

        return self::filled($settings['mpesa_till_number'] ?? null);
    }

    /**
     * Everything the UI needs, from one settings query. Shared with every
     * facility page as the Inertia `facility` prop.
     *
     * @return array<string, mixed>
     */
    public static function toArray(): array
    {
        $settings = self::settings();

        return [
            'name' => self::name($settings),
            'logo_url' => self::logoUrl($settings),
            'contact_email' => self::filled($settings['contact_email'] ?? null),
            'contact_phone' => self::filled($settings['contact_phone'] ?? null),
            'contact_address' => self::filled($settings['contact_address'] ?? null),
            'telehealth_fee' => self::telehealthFee($settings),
            'mpesa_till_number' => self::tillNumber($settings),
            'brand_color' => self::brandColor($settings),
            'favicon_url' => self::faviconUrl($settings),
            'contact_hours' => self::filled($settings['contact_hours'] ?? null),
        ];
    }

    private static function filled(mixed $value): ?string
    {
        $value = is_string($value) ? trim($value) : $value;

        return $value === null || $value === '' ? null : (string) $value;
    }
}
