import DashboardPanel from '@/Ui/DashboardPanel';
import { cx } from '@/Ui/tones';

/**
 * A section of a full-page form: a DashboardPanel with padding. `navLabel`
 * is its name in the page's list of sections, when shorter than the title.
 */
export default function FormSection({
    title,
    description,
    icon,
    children,
    actions,
    className = '',
    bodyClassName = '',
    headerVariant,
    overflowHidden = false,
    navLabel,
}) {
    return (
        <DashboardPanel
            title={title}
            description={description}
            icon={icon}
            headerVariant={headerVariant}
            actions={actions}
            className={cx('mb-6', className)}
            bodyClassName={cx('p-4 sm:p-5', bodyClassName)}
            overflowHidden={overflowHidden}
            navLabel={navLabel}
        >
            {children}
        </DashboardPanel>
    );
}
