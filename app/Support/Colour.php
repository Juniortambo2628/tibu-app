<?php

declare(strict_types=1);

namespace App\Support;

/**
 * Small colour helpers for facility branding: parse a #rrggbb colour, check
 * its contrast against white text (WCAG 2.1), and derive the darker and
 * softer shades the design tokens use.
 */
final class Colour
{
    /** White text on the brand colour must reach this (WCAG AA for large text and UI parts). */
    public const MIN_CONTRAST = 3.0;

    /** Comfortable for normal-size text (WCAG AA). */
    public const GOOD_CONTRAST = 4.5;

    public static function isHex(?string $value): bool
    {
        return is_string($value) && preg_match('/^#[0-9a-fA-F]{6}$/', $value) === 1;
    }

    /** @return array{int, int, int} */
    public static function rgb(string $hex): array
    {
        return [hexdec(substr($hex, 1, 2)), hexdec(substr($hex, 3, 2)), hexdec(substr($hex, 5, 2))];
    }

    public static function hex(array $rgb): string
    {
        return '#'.implode('', array_map(fn ($c) => str_pad(dechex((int) round(max(0, min(255, $c)))), 2, '0', STR_PAD_LEFT), $rgb));
    }

    /** Contrast ratio of white text on this colour (1–21). */
    public static function contrastWithWhite(string $hex): float
    {
        return round(1.05 / (self::luminance($hex) + 0.05), 2);
    }

    /** Mix towards black (amount < 0) or white (amount > 0), 0–1. */
    public static function mix(string $hex, float $amount): string
    {
        $target = $amount < 0 ? 0 : 255;
        $t = abs($amount);

        return self::hex(array_map(fn ($c) => $c + ($target - $c) * $t, self::rgb($hex)));
    }

    /** Contrast ratio between two colours (1–21). */
    public static function contrast(string $a, string $b): float
    {
        $light = [self::luminance($a), self::luminance($b)];

        return round((max($light) + 0.05) / (min($light) + 0.05), 2);
    }

    /** The colour, lightened just enough to read as text on a dark ground. */
    public static function lightenFor(string $hex, string $ground, float $min = self::GOOD_CONTRAST): string
    {
        $colour = strtolower($hex);
        for ($step = 1; $step <= 20 && self::contrast($colour, $ground) < $min; $step++) {
            $colour = self::mix($hex, $step * 0.05);
        }

        return $colour;
    }

    private static function luminance(string $hex): float
    {
        [$r, $g, $b] = array_map(function ($c) {
            $c /= 255;

            return $c <= 0.03928 ? $c / 12.92 : (($c + 0.055) / 1.055) ** 2.4;
        }, self::rgb($hex));

        return 0.2126 * $r + 0.7152 * $g + 0.0722 * $b;
    }
}
