import { useEffect, useState } from 'react';
import { cx } from '@/Ui/tones';

/**
 * Sticky jump-links for a long form. Lists every FormSection on the page
 * that has a `navLabel`, scrolls to it on click and highlights the one in
 * view. Put it directly inside the form (it sticks within its parent).
 * Pass `deps` that change which sections exist (e.g. a toggle that
 * shows the obstetric sections) so the list refreshes.
 */
export default function FormSectionNav({ deps = [], className = '' }) {
    const [sections, setSections] = useState([]);
    const [active, setActive] = useState(null);
    const [top, setTop] = useState(12);

    // Sit just below the dashboard's own sticky header.
    useEffect(() => {
        const header = document.querySelector('#header');
        if (header) setTop(header.getBoundingClientRect().height + 8);
    }, []);

    useEffect(() => {
        const nodes = [...document.querySelectorAll('[data-nav-section]')];
        nodes.forEach((node, i) => {
            if (!node.id) node.id = `form-section-${i}`;
        });
        setSections(nodes.map((node) => ({ id: node.id, label: node.dataset.navSection })));

        if (typeof IntersectionObserver === 'undefined') return undefined;
        const observer = new IntersectionObserver(
            (entries) => {
                const visible = entries.filter((e) => e.isIntersecting);
                if (visible.length) setActive(visible[0].target.id);
            },
            { rootMargin: '-20% 0px -70% 0px' },
        );
        nodes.forEach((node) => observer.observe(node));
        return () => observer.disconnect();
    }, deps);

    if (sections.length < 2) return null;

    const jump = (id) => {
        const target = document.getElementById(id);
        if (target) target.style.scrollMarginTop = `${top + 64}px`;
        target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setActive(id);
    };

    return (
        <div className={cx('sticky z-20', className)} style={{ top }}>
            <nav
                aria-label="Form sections"
                className="mb-4 flex gap-1.5 overflow-x-auto rounded-full border border-tone-100 bg-surface/95 p-1.5 shadow-sm backdrop-blur [scrollbar-width:none]"
            >
                {sections.map((section, i) => {
                    const current = active === section.id;
                    return (
                        <button
                            key={section.id}
                            type="button"
                            aria-current={current ? 'true' : undefined}
                            onClick={() => jump(section.id)}
                            className={cx(
                                'inline-flex flex-none items-center gap-1.5 rounded-full py-1.5 pr-3.5 pl-1.5 text-sm font-semibold whitespace-nowrap',
                                current ? 'bg-accent/10 text-accent-dark' : 'text-body hover:bg-tint',
                            )}
                        >
                            <span
                                className={cx(
                                    'grid h-5 w-5 place-items-center rounded-full text-xs',
                                    current ? 'bg-accent text-white' : 'bg-tint',
                                )}
                            >
                                {i + 1}
                            </span>
                            {section.label}
                        </button>
                    );
                })}
            </nav>
        </div>
    );
}
