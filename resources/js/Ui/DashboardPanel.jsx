import { createContext, useContext } from 'react';
import DashboardCardHeader from '@/Ui/DashboardCardHeader';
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

/** True inside a panel: a table there is already on a card and draws none of its own. */
const InCard = createContext(false);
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
    ...rest
}) {
    return (
        <div {...rest} className={cx(CARD, 'flex min-w-0 flex-col', overflowHidden && 'overflow-hidden', className)}>
            {title && (
                <DashboardCardHeader
                    title={title}
                    description={description}
                    icon={icon}
                    variant={headerVariant}
                    actions={actions}
                    className={headerClassName}
                />
            )}
            <div className={cx('min-w-0 flex-auto', bodyClassName)}>
                <InCard.Provider value={true}>{children}</InCard.Provider>
            </div>
        </div>
    );
}
