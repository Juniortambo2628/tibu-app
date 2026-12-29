import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AdminPageLayout } from '@okjt/dashboard';
import PageHeader from '@/Ui/PageHeader';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import { iconComponent } from '@/Ui/Icon';
import { InCard } from '@/Ui/DashboardPanel';
import { PageContext } from '@/Shell/page';

const SECTION = '[data-nav-section]';

/** The page's sections, from the panels on it (DashboardPanel marks them), in reading order. */
const readSections = (body) =>
    [...body.querySelectorAll(SECTION)].map((node, index) => {
        if (!node.id) node.id = `section-${index + 1}`;
        return { id: node.id, label: node.dataset.navSection, icon: node.dataset.navIcon };
    });

/** True when the page is one panel (or one card a page draws) and nothing else: it then fills the card, edge to edge. */
function fillsCard(body) {
    const [node, ...others] = [...body.querySelectorAll('.tibu-part, .tibu-card')].filter(
        (part) => !part.parentElement.closest('.tibu-part, .tibu-card'),
    );
    if (!node || others.length) return false;
    for (let at = node; at !== body; at = at.parentElement) {
        if ([...at.parentElement.children].some((sibling) => sibling !== at && sibling.offsetHeight > 0)) return false;
    }
    return true;
}

/**
 * A dashboard page, laid out as on every OKJT dashboard (the kit's compact
 * AdminPageLayout): the title with the page's figures beside it, one card
 * that fits the window with only its inside scrolling, and, for a page of
 * several panels, a list of them on the right that goes to each.
 *
 * Pages keep writing StatCardGrid, DashboardPanel, DashboardSearch and
 * UnifiedToolbar; these find the frame (Shell/page.js) and take their places.
 *
 *   header   PageHeader's props
 *   notice   drawn above the title
 *   actions  buttons beside the title
 *   bare     no card: the page draws its own (messages, the calendar)
 */
export default function PageFrame({ header, notice, actions, bare = false, children }) {
    const body = useRef(null);
    const [figures, setFigures] = useState(null);
    const [footer, setFooter] = useState(null);
    const [sections, setSections] = useState([]);
    const [solo, setSolo] = useState(false);
    const [active, setActive] = useState(null);
    const [scrolls, setScrolls] = useState(false);
    const [search, setSearch] = useState(null);
    const [toolbars, setToolbars] = useState(0);
    const claims = useRef({});
    const jumping = useRef(0);

    const addToolbar = useCallback(() => {
        setToolbars((count) => count + 1);
        return () => setToolbars((count) => count - 1);
    }, []);

    const read = useCallback(() => {
        const el = body.current;
        if (!el) return;
        const next = readSections(el);
        setSections((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next));
        setSolo(fillsCard(el));
        setScrolls(el.scrollHeight > el.clientHeight + 1);
    }, []);

    useLayoutEffect(read);
    useEffect(() => {
        const el = body.current;
        if (!el) return undefined;
        const mutations = new MutationObserver(read);
        mutations.observe(el, { childList: true, subtree: true });
        const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(read);
        sizes?.observe(el);
        return () => {
            mutations.disconnect();
            sizes?.disconnect();
        };
    }, [read, bare]);

    // The section being read, marked in the list. The card scrolls on a large
    // screen, the window on a small one.
    const hasList = sections.length > 1;
    useEffect(() => {
        const el = body.current;
        if (!el || !hasList) return undefined;
        const mark = () => {
            if (Date.now() < jumping.current) return;
            const line = Math.max(el.getBoundingClientRect().top, 64) + 80;
            const passed = [...el.querySelectorAll(SECTION)].filter((n) => n.getBoundingClientRect().top <= line);
            // Panels side by side start on one line: the first of them is the one.
            const top = passed.at(-1)?.getBoundingClientRect().top;
            setActive(passed.find((n) => Math.abs(n.getBoundingClientRect().top - top) < 2)?.id ?? null);
        };
        el.addEventListener('scroll', mark, { passive: true });
        window.addEventListener('scroll', mark, { passive: true });
        return () => {
            el.removeEventListener('scroll', mark);
            window.removeEventListener('scroll', mark);
        };
    }, [hasList]);

    const goTo = (id) => {
        const node = document.getElementById(id);
        if (!node) return;
        const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        jumping.current = Date.now() + 1000;
        setActive(id);
        node.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
        node.querySelector('h2')?.focus({ preventScroll: true });
    };

    const page = useMemo(
        () => ({ slots: { figures, footer }, claims, solo, search, setSearch, addToolbar }),
        [figures, footer, solo, search, addToolbar],
    );

    const toolbar = toolbars > 0 || search;
    const panel = hasList
        ? {
              id: 'sections',
              title: 'Sections',
              items: sections.map(({ id, label, icon }) => ({
                  id,
                  label,
                  icon: iconComponent(icon || 'clipboard-list'),
                  nameOnly: true,
              })),
              activeId: sections.some((section) => section.id === active) ? active : sections[0].id,
              onChange: goTo,
          }
        : undefined;

    return (
        <PageContext.Provider value={page}>
            <AdminPageLayout
                compact
                chromeHeight={toolbar ? undefined : '5.75rem'}
                fill={!bare}
                hero={
                    <div className="min-w-0 lg:[&_nav]:whitespace-nowrap">
                        {notice}
                        {header?.title && <PageHeader {...header} />}
                    </div>
                }
                summary={
                    <div className="flex flex-wrap items-end gap-4 lg:justify-end">
                        <div ref={setFigures} className="empty:hidden" />
                        {actions}
                    </div>
                }
                panel={panel}
                toolbarHidden
            >
                {bare ? (
                    children
                ) : (
                    <div className="tibu-page" data-solo={solo || undefined}>
                        <div
                            ref={body}
                            className="tibu-page-body"
                            data-scroll-region
                            {...(scrolls ? { tabIndex: 0, role: 'region', 'aria-label': header?.title } : {})}
                        >
                            <InCard.Provider value="page">{children}</InCard.Provider>
                        </div>
                        <div ref={setFooter} className="shrink-0 empty:hidden" />
                    </div>
                )}
            </AdminPageLayout>
            {search && toolbars === 0 && <UnifiedToolbar standIn />}
        </PageContext.Provider>
    );
}
