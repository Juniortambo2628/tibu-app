import { createContext, useContext } from 'react';
import DashboardCardHeader from '@/Ui/DashboardCardHeader';
import { titleCase } from '@/Utils/formatUtils';
import { cx } from '@/Ui/tones';

/**
 * A dashboard card, in the kit's AdminCard look: the shared head (title,
 * description, actions) and a body: a table, a form section or a detail view.
 *
 * The card is AdminCard's look (`.tibu-card` in app.css), not AdminCard: it
 * passes no other attributes on (FormSection's data-nav-section, ids), and a
 * page's own classes for the card (mb-4, h-full, a coloured border) still
 * work on it.
 */
export const CARD = 'tibu-card';

/**
 * Whether we are in a card: false, 'page' (straight on the page's own card,
 * Shell/PageFrame) or true (inside a panel). A table in either draws no card.
 */
export const InCard = createContext(false);
export const useInCard = () => useContext(InCard);

export default function DashboardPanel({
    title,
    description,
    icon,
    headerVariant,
    actions,
    children,
    className = '',
    bodyClassName = 'p-0',
    headerClassName = '',
    overflowHidden = true,
    // Accepted for older callers; the icon is always the accent colour.
    // eslint-disable-next-line no-unused-vars
    iconClassName,
    navLabel,
    ...rest
}) {
    // Straight on the page's card a panel is a part of it: no card of its own,
    // and a place in the page's list of sections.
    const onPage = useInCard() === 'page';
    const section = onPage && (navLabel || (typeof title === 'string' && title));
    const marks = section ? { 'data-nav-section': titleCase(section), 'data-nav-icon': icon } : {};

    return (
        <div
            {...rest}
            {...marks}
            className={cx(
                onPage ? 'tibu-part' : CARD,
                'flex min-w-0 flex-col',
                overflowHidden && !onPage && 'overflow-hidden',
                className,
            )}
        >
            {title && (
                <DashboardCardHeader
                    title={title}
                    description={description}
                    icon={icon}
                    variant={headerVariant}
                    actions={actions}
                    className={cx(onPage && 'tibu-part-head', headerClassName)}
                />
            )}
            <div className={cx('min-w-0 flex-auto', onPage && 'tibu-part-body', bodyClassName)}>
                <InCard.Provider value={true}>{children}</InCard.Provider>
            </div>
        </div>
    );
}
