<?php

declare(strict_types=1);

namespace App\Support;

use Illuminate\Http\Request;

/**
 * Which pages are public website pages, drawn with the OKJT kit's
 * @okjt/site (resources/js/site.jsx, resources/views/site.blade.php): the
 * Tibu platform website and each facility's own website. Every other Inertia
 * page is a dashboard page (resources/js/app.jsx, resources/views/app.blade.php).
 *
 * The two load different stylesheets (the website has no Bootstrap), so they
 * have different Inertia asset versions: following a link from one to the
 * other is a full page load (Inertia answers 409 and the browser loads the
 * new page), never a page drawn with the other's styles.
 */
final class SitePages
{
    /** Route names of the website pages; a trailing * matches a prefix. */
    public const ROUTES = [
        // The Tibu platform website (routes/central.php).
        'central.home',
        'get-started',
        'get-started.*',
        // A facility's own website (routes/web.php, under /f/{facility}).
        'welcome',
        'blogs.public.*',
        'privacy-policy',
        'cookie-policy',
        'terms-of-service',
        // After booking from the website without an account.
        'guest-appointments.confirmation',
        'telehealth.payment',
        // The telehealth guide and consent form.
        'telehealth.index',
    ];

    public static function matches(Request $request): bool
    {
        return $request->route() !== null && $request->routeIs(...self::ROUTES);
    }

    /** The Inertia root view (Blade template) for this request. */
    public static function rootView(Request $request): string
    {
        return self::matches($request) ? 'site' : 'app';
    }
}
