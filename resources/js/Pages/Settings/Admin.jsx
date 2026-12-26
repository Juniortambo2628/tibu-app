import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link } from '@inertiajs/react';
import StatCardGrid from '@/Ui/StatCardGrid';
import DashboardCardHeader from '@/Ui/DashboardCardHeader';
import { BUTTON } from '@/Ui/Buttons';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

export default function Admin({ stats, settings }) {
    const grouped = settings.reduce((acc, s) => {
        const group = s.group || 'general';
        if (!acc[group]) acc[group] = [];
        acc[group].push(s);
        return acc;
    }, {});

    const statItems = [
        { label: 'Registered users', value: stats.users, icon: 'users', color: 'primary' },
        { label: 'Patients', value: stats.patients, icon: 'user-injured', color: 'info' },
        { label: 'Appointments today', value: stats.appointments_today, icon: 'calendar-day', color: 'success' },
        { label: 'Consultations', value: stats.consultations, icon: 'stethoscope', color: 'purple' },
        { label: 'Pending invoices', value: stats.invoices_pending, icon: 'file-invoice', color: 'warning' },
        {
            label: 'Pending prescriptions',
            value: stats.prescriptions_pending,
            icon: 'prescription',
            color: 'danger',
        },
        {
            label: 'Newsletter subscribers',
            value: stats.newsletter_subscribers,
            icon: 'envelope',
            color: 'secondary',
        },
    ];

    return (
        <AuthenticatedLayout headerTitle="System overview" breadcrumbs={[{ label: 'Settings', active: true }]}>
            <Head title="Admin settings" />

            <div className="py-0">
                <StatCardGrid items={statItems} cols={6} gap={4} className="mb-12" />

                <div className="tibu-row gap-6">
                    <div className="col-span-12 lg:col-span-8">
                        <div className="tibu-card border-0 shadow-sm rounded-2xl">
                            <DashboardCardHeader
                                title="Configuration keys"
                                description="A read-only snapshot of stored settings. Edit the landing page content in the CMS."
                            />
                            <div className="p-4 px-6 pb-6">
                                {Object.keys(grouped).length === 0 ? (
                                    <p className="text-muted mb-0">No settings stored yet.</p>
                                ) : (
                                    Object.entries(grouped).map(([group, items]) => (
                                        <div key={group} className="mb-6">
                                            <h6 className="text-xs font-semibold text-muted mb-4 capitalize">
                                                {group}
                                            </h6>
                                            <div className="overflow-x-auto">
                                                <table className="mb-0 w-full table-fixed align-middle text-sm">
                                                    <thead>
                                                        <tr className="border-b border-tone-100 text-left text-xs text-muted">
                                                            <th className="w-2/5 px-3 py-2 font-semibold">Key</th>
                                                            <th className="px-3 py-2 font-semibold">Label</th>
                                                            <th className="px-3 py-2 font-semibold">Value</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {items.map((s) => (
                                                            <tr
                                                                key={s.key}
                                                                className="border-b border-tone-100 last:border-0"
                                                            >
                                                                <td className="px-3 py-2 font-mono text-sm">{s.key}</td>
                                                                <td className="px-3 py-2 text-sm">{s.label || '—'}</td>
                                                                <td className="truncate px-3 py-2 text-sm">
                                                                    {s.value || '—'}
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="col-span-12 lg:col-span-4">
                        <div className="tibu-card border-0 shadow-sm rounded-2xl">
                            <div className="p-6">
                                <h5 className="font-semibold mb-4">Quick links</h5>
                                <div className="grid gap-2">
                                    <Link
                                        href={route('admin.api-tokens.index')}
                                        className={cx(BUTTON, 'justify-start')}
                                    >
                                        <Icon name="key" className="mr-2" /> API tokens
                                    </Link>
                                    <Link href={route('cms.index')} className={cx(BUTTON, 'justify-start')}>
                                        <Icon name="laptop-code" className="mr-2" /> Landing page CMS
                                    </Link>
                                    <Link href={route('users.index')} className={cx(BUTTON, 'justify-start')}>
                                        <Icon name="user-cog" className="mr-2" /> User management
                                    </Link>
                                    <Link href={route('reports.index')} className={cx(BUTTON, 'justify-start')}>
                                        <Icon name="chart-bar" className="mr-2" /> Reports
                                    </Link>
                                    <Link href={route('admin.messages.index')} className={cx(BUTTON, 'justify-start')}>
                                        <Icon name="envelope-open-text" className="mr-2" /> Website messages
                                    </Link>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}

Admin.layout = AuthenticatedLayout.persistent;
