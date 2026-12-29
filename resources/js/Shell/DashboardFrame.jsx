import { useEffect, useMemo, useRef } from 'react';
import { router, usePage } from '@inertiajs/react';
import { AccountMenu, AuthProvider, DashboardProvider, DashboardShell } from '@okjt/dashboard';
import { InertiaRouter } from '@okjt/inertia';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MessageHost } from '@okjt/ui';
import { toast } from 'react-hot-toast';
import CookieBanner from '@/Components/CookieBanner';
import { iconComponent } from '@/Ui/Icon';
import { inboxGet, inboxPost } from '@/Shell/inbox';

/** The kit's shell reads through React Query; Tibu's pages bring their data with them. */
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } });

/**
 * The sidebar: the accent pink from light to deep, lit from the top left and
 * shaded at the bottom right, with a faint dot grain. Built from the theme's
 * accent shades, so a facility's own brand colour tints it too.
 */
const SIDEBAR_BACKGROUND = [
    'radial-gradient(120% 40% at 0% 0%, color-mix(in srgb, var(--color-accent-soft) 55%, transparent) 0%, transparent 70%)',
    'radial-gradient(120% 45% at 100% 100%, rgb(0 0 0 / 0.3) 0%, transparent 75%)',
    'radial-gradient(rgb(255 255 255 / 0.08) 1px, transparent 1.6px) 0 0 / 16px 16px',
    'linear-gradient(170deg, var(--color-accent) 0%, var(--color-accent-strong) 55%, var(--color-accent-dark) 100%)',
].join(', ');

/** Behind the page: paper with a soft glow of the accent, which the cards let through. */
const PAGE_BACKGROUND = [
    'radial-gradient(60rem 36rem at 100% 0%, color-mix(in srgb, var(--color-accent) 9%, transparent) 0%, transparent 70%)',
    'radial-gradient(52rem 34rem at 25% 100%, color-mix(in srgb, var(--color-accent-soft) 8%, transparent) 0%, transparent 70%)',
    'linear-gradient(180deg, var(--color-paper) 0%, var(--color-tint) 100%)',
].join(', ');

/** The menu's sections: the heading over the ungrouped items, then each `group` in order. */
function menuSections(title, items) {
    const sections = [{ title, items: [] }];
    for (const item of items) {
        let section = item.group ? sections.find((s) => s.title === item.group && s !== sections[0]) : sections[0];
        if (!section) {
            section = { title: item.group, items: [] };
            sections.push(section);
        }
        section.items.push(item);
    }
    return sections.filter((section) => section.items.length > 0);
}

/** No sharing or version history in Tibu: the kit's panels for them stay closed. */
const None = () => null;

/** The path of a menu URL (Ziggy gives full URLs; the kit's links take paths). */
export const pathOf = (url) => {
    try {
        return new URL(url, window.location.origin).pathname;
    } catch {
        return url;
    }
};

/** Toasts for redirects' one-time messages (->with('success', ...)). */
function FlashToasts() {
    const { flash } = usePage().props;
    useEffect(() => {
        if (flash?.success) toast.success(flash.success);
        if (flash?.error) toast.error(flash.error);
        if (flash?.info) toast(flash.info);
    }, [flash]);
    return (
        <MessageHost
            toastOptions={{
                style: {
                    borderRadius: '1rem',
                    background: 'var(--color-ink)',
                    color: 'var(--color-surface)',
                    padding: '14px 20px',
                    fontWeight: 600,
                },
            }}
        />
    );
}

/**
 * The dashboard frame of the facility app and the control plane: the OKJT
 * kit's dashboard shell (@okjt/dashboard) with Tibu's logo, menu and top-bar
 * widgets. The page inside it is the Inertia page.
 *
 *   logo       { src, alt }: the image at the top of the menu
 *   title      the menu's heading (the facility's name, "Control plane")
 *   menuItems  [{ id, text, url, icon: 'users', group?, badge? }]: items with
 *              a `group` are listed under that heading, in order of first use
 *   topbar     Tibu's own widgets on the right of the top bar
 *   account    the kit's account menu, last in the top bar:
 *              { user: { name, email }, roleText, links: [{ label, url, icon }], logoutUrl }
 *
 *   quickLinks [{ label, url, icon }]: the page people start from, in the top bar
 *   find       (query, { signal }) => records for the search window, beside the pages
 *
 * Counts on menu items (unread messages, waiting requests) reach the kit's
 * menu as its "new" badges.
 */
export default function DashboardFrame({
    logo,
    title,
    menuItems = [],
    topbar,
    account,
    quickLinks,
    find,
    cookieBanner = true,
    children,
}) {
    // The kit asks its API for badges (a heartbeat); Tibu's come with each page.
    const badges = useRef({});
    badges.current = Object.fromEntries(menuItems.filter((item) => item.badge > 0).map((i) => [i.id, i.badge]));

    const items = useMemo(
        () =>
            menuItems.map((item) => ({
                id: `nav-${item.id}`,
                key: item.id,
                label: item.text,
                path: pathOf(item.url),
                icon: iconComponent(item.icon),
                group: item.group,
            })),
        [menuItems],
    );

    // The kit's account menu signs out through its AuthProvider, which posts
    // to `/logout` on its `api`: here, Tibu's own sign-out (a full visit).
    const logoutUrl = useRef(account?.logoutUrl);
    logoutUrl.current = account?.logoutUrl;
    const authApi = useMemo(
        () => ({
            get: async () => ({ data: null }),
            post: async () => router.post(logoutUrl.current),
        }),
        [],
    );
    const accountLinks = useMemo(
        () =>
            (account?.links ?? []).map((link) => ({ ...link, path: pathOf(link.url), icon: iconComponent(link.icon) })),
        [account?.links],
    );

    const quick = JSON.stringify(quickLinks ?? []);
    const topLinks = useMemo(
        () => JSON.parse(quick).map((link) => ({ ...link, path: pathOf(link.url), icon: iconComponent(link.icon) })),
        [quick],
    );

    // The top bar's own parts, as components that keep their identity from
    // page to page (a new one would be a remount: an open menu would close).
    // They read the latest props; the header redraws them when those change.
    const latest = useRef();
    latest.current = { topbar, account, accountLinks, topLinks };
    const headerActions = useMemo(
        () => [
            function TibuTopbar() {
                return <div className="flex items-center gap-2">{latest.current.topbar}</div>;
            },
            function TibuAccount() {
                const { account: acct, accountLinks: links, topLinks: compact } = latest.current;
                return acct ? (
                    <div>
                        <AccountMenu
                            compactLinks={compact}
                            links={links}
                            roleText={acct.roleText}
                            fallbackName="Account"
                        />
                    </div>
                ) : null;
            },
        ],
        [],
    );

    const dashboard = useMemo(
        () => ({
            home: { label: items[0]?.label ?? 'Dashboard', path: items[0]?.path ?? '/' },
            modules: items.map(({ key, path, label }) => ({ key, path, label })),
            api: {
                // The top-bar inboxes (Shell/inbox.js); the rest is the shell's
                // heartbeat, answered with the menu's badges.
                get: async (path) => inboxGet(path) ?? { data: [] },
                post: async (path) => (await inboxPost(path)) ?? { data: { presence: [], badges: badges.current } },
            },
            componentDefaults: { FloatingToolbar: { mainLabel: true } },
            shell: {
                background: PAGE_BACKGROUND,
                headerBackground: 'color-mix(in srgb, var(--color-paper) 70%, transparent)',
                search: { find, placeholder: find ? 'Search pages and patients' : 'Search pages' },
                quickLinks: topLinks,
                accountLinks,
                logo: { src: logo?.src, alt: logo?.alt ?? '', to: items[0]?.path ?? '/' },
                nav: menuSections(title, items),
                sidebarBackground: SIDEBAR_BACKGROUND,
                sidebarScrollbar: 'rgb(255 255 255 / 0.35) transparent',
                collapsible: true,
                sidebarWidth: 264,
                railWidth: 76,
                logoBoxClass: 'px-5 pb-3 pt-6',
                logoClass: 'h-14 w-14 rounded-2xl bg-surface object-contain p-1.5',
                railLogoClass: 'h-10 w-10 rounded-xl bg-surface object-contain p-1',
                navTitleClass: 'mb-1.5 px-3 text-xs font-semibold tracking-wide text-white/75 truncate',
                navActiveClass: 'bg-surface text-ink shadow-md shadow-black/10',
                navIdleClass: 'text-white/90 hover:bg-white/15 hover:text-white',
                badgeClass: 'bg-white text-accent',
                headerActions,
                ShareModal: None,
                HistoryDrawer: None,
                mainClass: 'px-4 pt-3 sm:px-6',
            },
        }),
        [items, logo?.src, logo?.alt, title, topbar, account, accountLinks, topLinks, find],
    );

    return (
        <QueryClientProvider client={queryClient}>
            <InertiaRouter>
                <DashboardProvider dashboard={dashboard}>
                    <AuthProvider mode="session" api={authApi} initialUser={account?.user ?? null}>
                        <FlashToasts />
                        <DashboardShell>{children}</DashboardShell>
                        {cookieBanner && <CookieBanner />}
                    </AuthProvider>
                </DashboardProvider>
            </InertiaRouter>
        </QueryClientProvider>
    );
}
