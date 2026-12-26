import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router } from '@inertiajs/react';
import ReportsNav, { ReportDateFilter, REPORT_EXPORT_TYPES } from '@/Pages/Reports/Partials/ReportsNav';
import StatCardGrid from '@/Ui/StatCardGrid';
import { formatCurrency, formatLabel } from '@/Utils/formatUtils';
import { useMemo, useState } from 'react';
import Tag from '@/Ui/Tag';
import StatusBadge from '@/Ui/StatusBadge';
import { BUTTON_SM } from '@/Ui/Buttons';
import Icon from '@/Ui/Icon';

function MiniBar({ data, maxVal, color }) {
    return (
        <div className="flex items-end gap-1" style={{ height: 60 }}>
            {data.map((d, i) => (
                <div key={i} className="flex flex-col items-center flex-1">
                    <div
                        className="rounded-t-lg"
                        style={{
                            width: '100%',
                            height: maxVal > 0 ? Math.max(4, (d.value / maxVal) * 50) : 4,
                            backgroundColor: color,
                            opacity: 0.15 + 0.85 * (i / Math.max(data.length - 1, 1)),
                            transition: 'height 0.4s ease',
                        }}
                    />
                    <div className="text-xs text-muted font-semibold text-center mt-1" style={{ fontSize: '0.6rem' }}>
                        {d.label}
                    </div>
                </div>
            ))}
        </div>
    );
}

export default function Index({
    stats,
    appointmentsByStatus = {},
    revenueTrend = [],
    patientTrend = [],
    topDiagnoses = [],
    recentInvoices = [],
    filters,
}) {
    const [from, setFrom] = useState(filters?.from || '');
    const [to, setTo] = useState(filters?.to || '');
    const [exporting, setExporting] = useState(null);

    const applyFilters = () => {
        router.get(route('reports.index'), { from, to }, { preserveState: true, preserveScroll: true });
    };

    const exportCsv = (type) => {
        setExporting(type);
        window.open(route('reports.export') + `?type=${type}&from=${from}&to=${to}`, '_blank');
        setTimeout(() => setExporting(null), 2000);
    };

    const revenueMax = Math.max(...revenueTrend.map((r) => r.revenue), 1);
    const patientMax = Math.max(...patientTrend.map((r) => r.count), 1);

    const statusColors = {
        scheduled: 'var(--color-sky-600)',
        confirmed: 'var(--color-emerald-600)',
        completed: 'var(--color-body)',
        cancelled: 'var(--color-red-600)',
        no_show: 'var(--color-amber-500)',
        pending: 'var(--color-accent)',
    };

    const totalStatusCount = Object.values(appointmentsByStatus).reduce((a, b) => a + b, 0) || 1;

    const primaryStats = useMemo(
        () => [
            {
                label: 'Total patients',
                value: stats.total_patients,
                icon: 'users',
                color: 'primary',
                sub: `+${stats.new_patients} this period`,
            },
            {
                label: 'Appointments',
                value: stats.period_appointments,
                icon: 'calendar-check',
                color: 'success',
                sub: `${stats.total_appointments} all time`,
            },
            {
                label: 'Consultations',
                value: stats.period_consultations,
                icon: 'stethoscope',
                color: 'info',
                sub: `${stats.total_consultations} all time`,
            },
            {
                label: 'Period revenue',
                value: formatCurrency(stats.period_revenue),
                icon: 'wallet',
                color: 'warning',
                sub: `${formatCurrency(stats.total_revenue)} all time`,
            },
        ],
        [stats],
    );

    const secondaryStats = useMemo(
        () => [
            {
                label: 'Pending invoices',
                value: stats.pending_invoices,
                icon: 'file-invoice',
                color: 'danger',
                sub: formatCurrency(stats.pending_amount),
            },
            {
                label: 'Prescriptions',
                value: stats.period_prescriptions,
                icon: 'prescription-bottle-alt',
                color: 'purple',
                sub: `${stats.total_prescriptions} all time`,
            },
            {
                label: 'Lab requests',
                value: stats.period_lab_requests,
                icon: 'flask',
                color: 'teal',
                sub: `${stats.total_lab_requests} all time`,
            },
            { label: 'Total staff', value: stats.total_staff, icon: 'user-md', color: 'pink' },
        ],
        [stats],
    );

    return (
        <AuthenticatedLayout headerTitle="Management Reports" breadcrumbs={[{ label: 'Reports', active: true }]}>
            <Head title="Reports & Analytics" />

            <ReportsNav active="overview" />

            <div className="py-0">
                <ReportDateFilter
                    from={from}
                    to={to}
                    onFromChange={setFrom}
                    onToChange={setTo}
                    onApply={applyFilters}
                    exportTypes={REPORT_EXPORT_TYPES}
                    exporting={exporting}
                    onExport={exportCsv}
                />

                <StatCardGrid items={primaryStats} gap={3} />
                <StatCardGrid items={secondaryStats} gap={3} />

                {/* Charts Row */}
                <div className="tibu-row gap-6 mb-6">
                    {/* Revenue Trend */}
                    <div className="col-span-12 lg:col-span-6">
                        <div className="tibu-card shadow-sm border-0 rounded-2xl bg-surface p-6 h-full">
                            <h6 className="font-semibold text-ink mb-1">Revenue Trend</h6>
                            <div className="text-xs text-muted font-semibold mb-4">Last 6 months</div>
                            <MiniBar
                                data={revenueTrend.map((r) => ({ label: r.month.split(' ')[0], value: r.revenue }))}
                                maxVal={revenueMax}
                                color="var(--color-accent)"
                            />
                            <div className="flex justify-between mt-4 px-1">
                                {revenueTrend.map((r, i) => (
                                    <div key={i} className="text-center">
                                        <div className="font-semibold text-ink text-xs">
                                            {formatCurrency(r.revenue)}
                                        </div>
                                        <div className="text-xs text-muted">{r.count} inv</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Patient Registrations */}
                    <div className="col-span-12 lg:col-span-6">
                        <div className="tibu-card shadow-sm border-0 rounded-2xl bg-surface p-6 h-full">
                            <h6 className="font-semibold text-ink mb-1">Patient Registrations</h6>
                            <div className="text-xs text-muted font-semibold mb-4">Last 6 months</div>
                            <MiniBar
                                data={patientTrend.map((r) => ({ label: r.month.split(' ')[0], value: r.count }))}
                                maxVal={patientMax}
                                color="var(--color-emerald-600)"
                            />
                            <div className="flex justify-between mt-4 px-1">
                                {patientTrend.map((r, i) => (
                                    <div key={i} className="text-center">
                                        <div className="font-semibold text-ink text-xs">{r.count}</div>
                                        <div className="text-xs text-muted">patients</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Appointments Breakdown & Top Diagnoses */}
                <div className="tibu-row gap-6 mb-6">
                    {/* Appointment Status Breakdown */}
                    <div className="col-span-12 lg:col-span-5">
                        <div className="tibu-card shadow-sm border-0 rounded-2xl bg-surface p-6 h-full">
                            <h6 className="font-semibold text-ink mb-1">Appointment Status</h6>
                            <div className="text-xs text-muted font-semibold mb-4">Current period breakdown</div>
                            {Object.keys(appointmentsByStatus).length === 0 ? (
                                <div className="text-center text-muted py-6">No appointment data for this period</div>
                            ) : (
                                <div className="flex flex-col gap-2">
                                    {Object.entries(appointmentsByStatus).map(([status, count]) => (
                                        <div key={status}>
                                            <div className="flex justify-between mb-1">
                                                <span className="text-sm font-semibold text-body capitalize">
                                                    {formatLabel(status)}
                                                </span>
                                                <span className="text-sm font-semibold text-ink">{count}</span>
                                            </div>
                                            <div className="h-1.5 overflow-hidden rounded-full bg-tone-100">
                                                <div
                                                    className="h-full"
                                                    style={{
                                                        width: `${(count / totalStatusCount) * 100}%`,
                                                        backgroundColor: statusColors[status] || 'var(--color-muted)',
                                                        borderRadius: 99,
                                                        transition: 'width 0.6s ease',
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Top Diagnoses */}
                    <div className="col-span-12 lg:col-span-7">
                        <div className="tibu-card shadow-sm border-0 rounded-2xl bg-surface p-6 h-full">
                            <h6 className="font-semibold text-ink mb-1">Top Diagnoses</h6>
                            <div className="text-xs text-muted font-semibold mb-4">Most common clinical findings</div>
                            {topDiagnoses.length === 0 ? (
                                <div className="text-center text-muted py-6">No diagnosis data available</div>
                            ) : (
                                <div className="flex flex-col gap-2">
                                    {topDiagnoses.map((d, i) => (
                                        <div key={i} className="flex items-center gap-3">
                                            <div
                                                className="h-8 w-8 bg-tint rounded-xl flex items-center justify-center shrink-0 border border-tone-100 font-semibold text-muted text-xs"
                                                style={{ width: 32, height: 32 }}
                                            >
                                                {i + 1}
                                            </div>
                                            <div className="grow overflow-hidden">
                                                <div className="text-sm font-semibold text-ink truncate">
                                                    {d.diagnosis}
                                                </div>
                                            </div>
                                            <Tag tone="neutral">{d.count}</Tag>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Recent Invoices */}
                <div className="tibu-card shadow-sm border-0 rounded-2xl bg-surface p-6 mb-6">
                    <div className="flex justify-between items-center mb-4">
                        <div>
                            <h6 className="font-semibold text-ink mb-0">Recent Invoices</h6>
                            <div className="text-xs text-muted font-semibold">Latest 10 transactions</div>
                        </div>
                        <Link href={route('invoices.index')} className={BUTTON_SM}>
                            View All <Icon name="arrow-right" className="ml-1" />
                        </Link>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm align-middle mb-0">
                            <thead>
                                <tr className="border-b border-tone-100">
                                    <th className="px-4 py-4 text-left text-xs font-semibold text-muted">Invoice</th>
                                    <th className="px-4 py-4 text-left text-xs font-semibold text-muted">Patient</th>
                                    <th className="px-4 py-4 text-left text-xs font-semibold text-muted">Amount</th>
                                    <th className="px-4 py-4 text-left text-xs font-semibold text-muted">Status</th>
                                    <th className="px-4 py-4 text-left text-xs font-semibold text-muted">Date</th>
                                </tr>
                            </thead>
                            <tbody>
                                {recentInvoices.map((inv) => (
                                    <tr key={inv.invoice_id} className="border-t border-tone-100">
                                        <td className="px-4 py-3 font-semibold">
                                            <Link
                                                href={route('invoices.show', inv.invoice_id)}
                                                className="text-accent no-underline"
                                            >
                                                {inv.invoice_number}
                                            </Link>
                                        </td>
                                        <td className="px-4 py-3 text-body">
                                            {inv.patient?.user?.first_name} {inv.patient?.user?.last_name}
                                        </td>
                                        <td className="px-4 py-3 font-semibold">{formatCurrency(inv.total_amount)}</td>
                                        <td className="px-4 py-3">
                                            <StatusBadge status={inv.status} />
                                        </td>
                                        <td className="px-4 py-3 text-muted">{inv.invoice_date}</td>
                                    </tr>
                                ))}
                                {recentInvoices.length === 0 && (
                                    <tr>
                                        <td colSpan={5} className="text-center text-muted py-6">
                                            No invoices found
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}

Index.layout = AuthenticatedLayout.persistent;
