import DashboardPanel from '@/Ui/DashboardPanel';
import DashboardTable from '@/Ui/DashboardTable';

/**
 * A module's list: a DashboardTable inside a titled DashboardPanel (the
 * kit's card). Every other prop goes to the table.
 */
export default function RegistryTablePanel({
    title,
    icon = 'list',
    iconClassName,
    headerVariant,
    panelActions,
    panelClassName = '',
    bodyClassName = 'p-0',
    className,
    ...tableProps
}) {
    return (
        <DashboardPanel
            title={title}
            icon={icon}
            iconClassName={iconClassName}
            headerVariant={headerVariant}
            actions={panelActions}
            className={panelClassName}
            bodyClassName={bodyClassName}
        >
            <DashboardTable noCard className={className} {...tableProps} />
        </DashboardPanel>
    );
}
