import Notice from '@/Ui/Notice';
import { Link, router } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import ConfirmDialog from '@/Ui/ConfirmDialog';
import DashboardPanel from '@/Ui/DashboardPanel';
import DashboardTable from '@/Ui/DashboardTable';
import StatCardGrid from '@/Ui/StatCardGrid';
import StatusBadge from '@/Ui/StatusBadge';
import TableActions from '@/Ui/TableActions';
import ControlLayout from '@/Layouts/ControlLayout';
import { BUTTON_ACCENT } from '@/Ui/Buttons';
import Icon from '@/Ui/Icon';

export default function Index({ facilities, stats, backups, provisioned }) {
    const [offboarding, setOffboarding] = useState(null);
    const [processing, setProcessing] = useState(false);

    const offboard = () =>
        router.delete(route('control.facilities.destroy', offboarding.id), {
            data: { confirm: offboarding.id },
            preserveScroll: true,
            onStart: () => setProcessing(true),
            onFinish: () => {
                setProcessing(false);
                setOffboarding(null);
            },
        });

    const columns = useMemo(
        () => [
            {
                id: 'name',
                header: 'Facility',
                cell: ({ row }) => (
                    <div>
                        <div className="font-semibold text-ink">{row.original.name}</div>
                        <div className="text-xs text-muted">{row.original.id}</div>
                    </div>
                ),
            },
            { id: 'tier', header: 'Type', cell: ({ row }) => row.original.tier ?? '—' },
            {
                id: 'status',
                header: 'Status',
                cell: ({ row }) => (
                    <div className="flex gap-1 flex-wrap">
                        <StatusBadge status={row.original.status} />
                        {row.original.setup && <StatusBadge status="setup" />}
                    </div>
                ),
            },
            {
                id: 'database',
                header: 'Database',
                cell: ({ row }) => (row.original.database ? <code>{row.original.database}</code> : '—'),
            },
            {
                id: 'actions',
                header: '',
                cell: ({ row }) => {
                    const f = row.original;
                    return (
                        <TableActions
                            actions={[
                                {
                                    icon: 'file-invoice-dollar',
                                    label: 'Billing',
                                    href: route('control.facilities.billing', f.id),
                                },
                                {
                                    icon: 'sign-in-alt',
                                    label: 'Sign-in page',
                                    href: `/f/${f.id}/login`,
                                    target: '_blank',
                                },
                                f.status === 'active'
                                    ? {
                                          icon: 'pause',
                                          label: 'Suspend',
                                          color: 'warning',
                                          href: route('control.facilities.suspend', f.id),
                                          method: 'post',
                                          as: 'button',
                                      }
                                    : {
                                          icon: 'play',
                                          label: 'Activate',
                                          color: 'success',
                                          href: route('control.facilities.activate', f.id),
                                          method: 'post',
                                          as: 'button',
                                      },
                                { isDivider: true },
                                {
                                    icon: 'trash-alt',
                                    label: 'Offboard',
                                    color: 'danger',
                                    onClick: () => setOffboarding(f),
                                },
                            ]}
                        />
                    );
                },
            },
        ],
        [],
    );

    return (
        <ControlLayout
            title="Facilities"
            actions={
                <Link href={route('control.facilities.create')} className={BUTTON_ACCENT}>
                    <Icon name="plus" className="mr-2" />
                    Provision facility
                </Link>
            }
        >
            {provisioned && (
                <Notice tone="info" className="mb-6">
                    <strong>{provisioned.name}</strong> is ready (id <code>{provisioned.id}</code>
                    {provisioned.database && (
                        <>
                            {' '}
                            · database <code>{provisioned.database}</code>
                        </>
                    )}
                    ).
                    {provisioned.admin_password && (
                        <div className="mt-2">
                            Admin sign-in, shown once — hand it over securely:{' '}
                            <code>{provisioned.admin_login ?? 'admin'}</code> /{' '}
                            <code>{provisioned.admin_password}</code>
                        </div>
                    )}
                </Notice>
            )}

            <StatCardGrid
                items={[
                    { label: 'Facilities', value: stats.total, icon: 'hospital', color: 'primary' },
                    { label: 'Active', value: stats.active, icon: 'check-circle', color: 'success' },
                    { label: 'Suspended', value: stats.suspended, icon: 'pause-circle', color: 'warning' },
                    stats.pool_enabled
                        ? {
                              label: 'Database pool free',
                              value: `${stats.pool_free}/${stats.pool_total}`,
                              icon: 'database',
                              color: 'info',
                          }
                        : { label: 'Databases', value: 'On demand', icon: 'database', color: 'info' },
                ]}
            />

            <Notice tone={backups.tone} title={backups.title} className="mb-6">
                {backups.lines.map((line) => (
                    <p key={line}>{line}</p>
                ))}
            </Notice>

            <DashboardPanel title="All facilities" icon="hospital" headerVariant="section">
                <DashboardTable
                    noCard
                    data={facilities}
                    columns={columns}
                    emptyMessage="No facilities yet. Provision the first one to get started."
                />
            </DashboardPanel>

            <ConfirmDialog
                show={offboarding !== null}
                title={`Offboard ${offboarding?.name ?? ''}?`}
                message="Its database will be reset and returned to the pool. This can't be undone."
                confirmLabel="Offboard"
                tone="danger"
                processing={processing}
                onConfirm={offboard}
                onClose={() => setOffboarding(null)}
            />
        </ControlLayout>
    );
}

Index.layout = ControlLayout.persistent;
