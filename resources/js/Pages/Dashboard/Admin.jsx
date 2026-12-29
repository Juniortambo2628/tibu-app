import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head } from '@inertiajs/react';

import DashboardPanel from '@/Ui/DashboardPanel';
import EmptyState from '@/Ui/EmptyState';
import StatCardGrid from '@/Ui/StatCardGrid';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import { ICON_TONES, cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

export default function Admin({ stats, recentActivity }) {
    const statItems = [
        { label: 'Total users', value: stats.total_users || 0, icon: 'users-cog', color: 'primary' },
        { label: 'Active patients', value: stats.active_patients || 0, icon: 'user-injured', color: 'success' },
        { label: "Today's visits", value: stats.today_appointments || 0, icon: 'calendar-day', color: 'info' },
    ];

    const performance = stats.performance?.data ?? [];
    const peak = Math.max(...performance, 5);

    return (
        <AuthenticatedLayout
            headerTitle="System overview"
            headerDescription={`${stats.today_appointments || 0} appointments are scheduled for today.`}
            breadcrumbs={[{ label: 'Dashboard', active: true }]}
        >
            <Head title="Admin Dashboard" />

            <UnifiedToolbar
                actions={[
                    { label: 'New staff', icon: 'user-plus', href: route('users.create') },
                    { label: 'Analytics', icon: 'chart-line', href: route('reports.index'), color: 'light' },
                ]}
            />

            <StatCardGrid items={statItems} cols={3} />

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
                <DashboardPanel
                    title="Recent system activity"
                    icon="history"
                    className="xl:col-span-7"
                    bodyClassName="p-4"
                >
                    {recentActivity?.length > 0 ? (
                        <ul className="grid gap-2">
                            {recentActivity.map((act, index) => (
                                <li
                                    key={act.id ?? index}
                                    className="flex items-center gap-3 rounded-xl border border-tone-100 px-3 py-2.5"
                                >
                                    <span
                                        className={cx(
                                            'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                                            ICON_TONES[act.color] ?? ICON_TONES.secondary,
                                        )}
                                        aria-hidden="true"
                                    >
                                        <Icon name={act.icon || 'info-circle'} />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-sm font-medium text-body">
                                            {act.title}
                                        </span>
                                        <span className="block text-xs text-muted">
                                            {act.user ? `${act.user} · ${act.time}` : act.time}
                                        </span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <EmptyState icon="stream" title="No recent system activity." />
                    )}
                </DashboardPanel>

                <DashboardPanel
                    title="Facility performance"
                    description="Appointments each day, this week"
                    icon="chart-bar"
                    className="xl:col-span-5"
                    bodyClassName="p-4 pt-2"
                >
                    <div className="flex h-52 items-end justify-between gap-2" role="list">
                        {performance.map((val, idx) => {
                            const height = (val / peak) * 100;
                            return (
                                <div
                                    key={idx}
                                    role="listitem"
                                    aria-label={`${stats.performance.labels[idx]}: ${val} appointments`}
                                    className="flex h-full flex-1 flex-col items-center"
                                >
                                    <div className="flex w-full flex-1 items-end px-1">
                                        <div
                                            className="w-full rounded-t-md bg-accent transition-all"
                                            style={{ height: `${height}%`, opacity: 0.6 + height / 250 }}
                                            title={`${val} appointments`}
                                        ></div>
                                    </div>
                                    <div className="mt-2 text-xs font-medium text-muted">
                                        {stats.performance.labels[idx]}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </DashboardPanel>
            </div>
        </AuthenticatedLayout>
    );
}

Admin.layout = AuthenticatedLayout.persistent;
