/**
 * Contrast of white text on a #rrggbb colour (WCAG 2.1), 1–21. Mirrors
 * App\Support\Colour::contrastWithWhite so the branding preview matches what
 * the server accepts. Returns null for anything that isn't #rrggbb.
 */
export function contrastWithWhite(hex) {
    if (!/^#[0-9a-fA-F]{6}$/.test(hex ?? '')) return null;

    const [r, g, b] = [1, 3, 5].map((i) => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;

    return Math.round((1.05 / (luminance + 0.05)) * 100) / 100;
}
