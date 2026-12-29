/**
 * Tibu's settings for the OKJT kit (@okjt/ui, @okjt/site, @okjt/dashboard):
 * the colours and fonts of every Tibu surface — the platform website, each
 * facility's own website, the facility app and the control plane.
 *
 * The values are Tibu's own: the pink of the Tibu
 * mark, warm neutral greys and Source Sans 3. On light backgrounds the kit
 * sets small labels and links in `accent`, so that is the deeper pink
 * that stays readable as text; the bright brand pink is
 * `accentSoft` (decorative use, and text on dark panels) and `action` (the
 * solid buttons, as on the website today).
 *
 * A facility that has chosen its own brand colour gets it on its website and
 * in its app at runtime: App\Support\FacilityBranding::brandCss() overrides
 * the same --color-accent* variables.
 *
 * After changing it, regenerate resources/css/okjt-theme.css:
 *
 *   npm run theme
 */
export default {
    theme: {
        // Tibu is light by design: browsers that darken pages on their own
        // (Safari's Adaptive Dark Mode, Chrome's Auto Dark Mode) leave it as it is.
        colorScheme: 'only light',
        // Buttons, the toolbar and badges in the kit's two round designs.
        controls: 'pill',
        colors: {
            ink: '#1C1B1B',
            inkDeep: '#121111',
            body: '#474545',
            soft: '#5E5B5B',
            muted: '#6B6868',
            faint: '#757171',
            accent: '#D6074F',
            accentStrong: '#B8063F',
            accentDark: '#9A0535',
            accentSoft: '#FF0C64',
            line: '#E2E0E0',
            lineStrong: '#C9C6C6',
            // tint is the page behind everything (the kit's SiteLayout and top bar).
            tint: '#F3F3F3',
            paper: '#FAFAFA',
            paperWarm: '#F8F8F8',
            positive: '#1F7A4D',
            positiveDark: '#17603C',
            surface: '#FFFFFF',
            action: '#D6074F',
            tone: 'neutral',
        },
        fonts: {
            sans: "'Source Sans 3 Variable', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
            display: "'Source Sans 3 Variable', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
        },
    },
};
