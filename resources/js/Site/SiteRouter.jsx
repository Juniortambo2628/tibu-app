import { useEffect, useMemo, useState } from 'react';
import { Router } from 'react-router-dom';
import { usePage } from '@inertiajs/react';
import { inertiaNavigate, locationFromUrl, toHref } from '@okjt/inertia';

/**
 * The OKJT kit's links (react-router's Link, NavLink, useLocation) in Tibu's
 * Inertia website pages: @okjt/inertia's InertiaRouter, plus a `basename`.
 *
 * A facility's website lives under /f/{facility}, and the kit links its logo
 * and menu to "/", so the facility's pages give `basename="/f/{facility}"`
 * and "/" is the facility's home rather than the Tibu platform's.
 * (Kit candidate: a `basename` option on InertiaRouter.)
 */
export default function SiteRouter({ basename = '/', visitOptions, children }) {
    const { url } = usePage();
    const [hash, setHash] = useState(() => (typeof window === 'undefined' ? '' : window.location.hash));

    useEffect(() => {
        const sync = () => setHash(window.location.hash);
        sync();
        window.addEventListener('hashchange', sync);
        window.addEventListener('popstate', sync);
        return () => {
            window.removeEventListener('hashchange', sync);
            window.removeEventListener('popstate', sync);
        };
    }, [url]);

    const location = useMemo(() => locationFromUrl(url, hash), [url, hash]);
    const navigator = useMemo(
        () => ({
            createHref: (to) => toHref(to),
            encodeLocation: (to) => to,
            go: (delta) => window.history.go(delta),
            push: (to) => inertiaNavigate(to, { visitOptions }),
            replace: (to) => inertiaNavigate(to, { replace: true, visitOptions }),
        }),
        [visitOptions],
    );

    return (
        <Router basename={basename} location={location} navigator={navigator}>
            {children}
        </Router>
    );
}
