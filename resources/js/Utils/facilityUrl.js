/**
 * Path inside the current facility:
 *   facilityUrl('/patients')  ->  '/f/{tenant}/patients'
 *
 * Every clinical page lives under /f/{tenant}/... . Prefer named routes —
 * route('patients.index') — which Ziggy already resolves inside the facility.
 * Use this for path literals (nav config, breadcrumbs, search endpoints). The
 * facility base comes from Ziggy's `welcome` route, whose {tenant} parameter
 * is filled from the current facility. A path (not an absolute URL) is
 * returned so it compares cleanly with Inertia's page.url.
 */
export function facilityUrl(path = '/') {
    // Outside the facility app (no Ziggy, e.g. unit tests) leave paths as-is.
    if (typeof route !== 'function') {
        return path || '/';
    }

    const base = new URL(route('welcome'), window.location.origin).pathname.replace(/\/$/, '');

    if (!path || path === '/') {
        return base || '/';
    }

    return base + (path.startsWith('/') ? path : `/${path}`);
}
