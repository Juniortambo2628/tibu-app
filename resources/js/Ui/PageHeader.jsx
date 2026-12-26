import { AdminPageHero } from '@okjt/dashboard';

/** The path of a URL (Ziggy gives full URLs; the kit's links take paths). */
const pathOf = (url) => {
    if (!url) return undefined;
    try {
        const { pathname, search } = new URL(url, window.location.origin);
        return pathname + search;
    } catch {
        return url;
    }
};

/**
 * The page's title and breadcrumbs: the kit's AdminPageHero. `home` is the
 * first crumb: the facility dashboard by default; the control plane passes
 * its own. Scrolled past, the title moves into the top bar (the kit does it).
 *
 *   breadcrumbs  [{ label, url, active }]: the last one is the page itself
 *   description  a line under the title
 *   actions      buttons on the right
 *
 * `showBack` is accepted for older callers: the breadcrumbs are the way back.
 */
// eslint-disable-next-line no-unused-vars
export default function PageHeader({ title, description, breadcrumbs = [], showBack, home = null, actions = null }) {
    const homeCrumb = home ?? { label: 'Home', url: route('dashboard') };
    const crumbs = [homeCrumb, ...breadcrumbs].map((crumb) => ({
        label: crumb.label,
        path: crumb.active ? undefined : pathOf(crumb.url),
    }));
    // The page itself is the last crumb: add it when the page didn't.
    if (!breadcrumbs.at(-1)?.active && breadcrumbs.at(-1)?.label !== title) crumbs.push({ label: title });

    return (
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <AdminPageHero title={title} description={description} breadcrumb={crumbs} />
            {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
    );
}
