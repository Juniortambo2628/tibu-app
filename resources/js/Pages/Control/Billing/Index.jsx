import Notice from '@/Ui/Notice';
import { Link, router, useForm, usePage } from '@inertiajs/react';
import { useMemo } from 'react';
import DashboardPanel from '@/Ui/DashboardPanel';
import DashboardTable from '@/Ui/DashboardTable';
import FormField from '@/Ui/FormField';
import FormSelect from '@/Ui/FormSelect';
import StatCardGrid from '@/Ui/StatCardGrid';
import StatusBadge from '@/Ui/StatusBadge';
import TextInput from '@/Ui/TextInput';
import ControlLayout from '@/Layouts/ControlLayout';
import { toOptions } from '@/Utils/formatUtils';
import { BUTTON_ACCENT, BUTTON_SM } from '@/Ui/Buttons';
import { cx } from '@/Ui/tones';

const invoiceColumn = { id: 'number', header: 'Invoice', cell: ({ row }) => <code>{row.original.number}</code> };
const facilityColumn = {
    id: 'facility',
    header: 'Facility',
    cell: ({ row }) => (
        <Link href={route('control.facilities.billing', row.original.tenant_id)}>{row.original.facility}</Link>
    ),
};

export default function Index({
    activeCount,
    mrr,
    outstanding,
    overdue,
    unbilled,
    plans,
    recent,
    currencies,
    intervals,
}) {
    const { errors } = usePage().props;
    const plan = useForm({ name: '', amount: '', currency: currencies[0], interval: 'monthly' });

    const togglePlan = (p) =>
        router.put(route('control.billing.plans.update', p.id), { ...p, active: !p.active }, { preserveScroll: true });

    const overdueColumns = useMemo(
        () => [
            invoiceColumn,
            facilityColumn,
            {
                id: 'due',
                header: 'Due',
                cell: ({ row }) => (
                    <span className="text-red-700">
                        {row.original.due_on} <span className="text-muted">({row.original.due_in})</span>
                    </span>
                ),
            },
            { id: 'balance', header: 'Balance', cell: ({ row }) => row.original.balance },
        ],
        [],
    );

    const planColumns = useMemo(
        () => [
            {
                id: 'name',
                header: 'Plan',
                cell: ({ row }) => (
                    <div>
                        <div className="font-semibold text-ink">{row.original.name}</div>
                        {row.original.description && (
                            <div className="text-xs text-muted">{row.original.description}</div>
                        )}
                    </div>
                ),
            },
            { id: 'price', header: 'Price', cell: ({ row }) => row.original.price },
            {
                id: 'status',
                header: 'Status',
                cell: ({ row }) => <StatusBadge status={row.original.active ? 'active' : 'retired'} />,
            },
            {
                id: 'toggle',
                header: '',
                cell: ({ row }) => (
                    <div className="text-right">
                        <button type="button" className={BUTTON_SM} onClick={() => togglePlan(row.original)}>
                            {row.original.active ? 'Retire' : 'Reactivate'}
                        </button>
                    </div>
                ),
            },
        ],
        [],
    );

    const recentColumns = useMemo(
        () => [
            invoiceColumn,
            facilityColumn,
            { id: 'issued', header: 'Issued', cell: ({ row }) => row.original.issued_on },
            { id: 'total', header: 'Amount', cell: ({ row }) => row.original.total },
            { id: 'status', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
        ],
        [],
    );

    return (
        <ControlLayout title="Billing">
            {errors.billing && (
                <Notice tone="danger" className="mb-6">
                    {errors.billing}
                </Notice>
            )}

            <StatCardGrid
                items={[
                    { label: 'Paying facilities', value: activeCount, icon: 'hospital', color: 'primary' },
                    {
                        label: 'Monthly recurring',
                        value: mrr.join(' · ') || '—',
                        icon: 'sync-alt',
                        color: 'success',
                    },
                    {
                        label: 'Outstanding',
                        value: outstanding.join(' · ') || '—',
                        icon: 'hourglass-half',
                        color: 'info',
                    },
                    {
                        label: 'Overdue invoices',
                        value: overdue.length,
                        icon: 'exclamation-triangle',
                        color: overdue.length ? 'danger' : 'secondary',
                    },
                ]}
            />

            <DashboardPanel title="Overdue" icon="exclamation-triangle" headerVariant="section" className="mb-6">
                <DashboardTable noCard data={overdue} columns={overdueColumns} emptyMessage="Nothing overdue." />
            </DashboardPanel>

            {unbilled.length > 0 && (
                <DashboardPanel
                    title="Facilities without a price"
                    icon="tag"
                    headerVariant="section"
                    className="mb-6"
                    bodyClassName="p-4"
                >
                    <p className="text-muted text-sm">Set each facility&apos;s price, cycle and billing contact.</p>
                    <div className="flex flex-wrap gap-2">
                        {unbilled.map((t) => (
                            <Link key={t.id} href={route('control.facilities.billing', t.id)} className={BUTTON_SM}>
                                {t.name}
                            </Link>
                        ))}
                    </div>
                </DashboardPanel>
            )}

            <DashboardPanel title="Plan templates" icon="layer-group" headerVariant="section" className="mb-6">
                <p className="text-muted text-sm px-6 pt-4 mb-0">
                    Starting points only: every facility&apos;s price can be set individually.
                </p>
                <DashboardTable noCard data={plans} columns={planColumns} emptyMessage="No plans yet." />
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        plan.post(route('control.billing.plans.store'), {
                            preserveScroll: true,
                            onSuccess: () => plan.reset('name', 'amount'),
                        });
                    }}
                    className="tibu-row gap-4 items-end p-6 border-t border-tone-100"
                >
                    <FormField
                        label="New plan"
                        htmlFor="plan_name"
                        error={plan.errors.name}
                        className="col-span-12 md:col-span-4"
                    >
                        <TextInput
                            id="plan_name"
                            value={plan.data.name}
                            onChange={(e) => plan.setData('name', e.target.value)}
                            placeholder="e.g. Community clinic"
                            required
                        />
                    </FormField>
                    <FormField
                        label="Amount"
                        htmlFor="plan_amount"
                        error={plan.errors.amount}
                        className="col-span-12 md:col-span-2"
                    >
                        <TextInput
                            id="plan_amount"
                            inputMode="decimal"
                            value={plan.data.amount}
                            onChange={(e) => plan.setData('amount', e.target.value)}
                            placeholder="5000"
                            required
                        />
                    </FormField>
                    <FormField label="Currency" htmlFor="plan_currency" className="col-span-12 md:col-span-2">
                        <FormSelect
                            id="plan_currency"
                            value={plan.data.currency}
                            onChange={(e) => plan.setData('currency', e.target.value)}
                            options={toOptions(currencies)}
                            placeholder={null}
                        />
                    </FormField>
                    <FormField label="Cycle" htmlFor="plan_interval" className="col-span-12 md:col-span-2">
                        <FormSelect
                            id="plan_interval"
                            value={plan.data.interval}
                            onChange={(e) => plan.setData('interval', e.target.value)}
                            options={toOptions(intervals)}
                            placeholder={null}
                        />
                    </FormField>
                    <div className="col-span-12 md:col-span-2">
                        <button
                            type="submit"
                            className={cx(BUTTON_ACCENT, 'w-full justify-center')}
                            disabled={plan.processing}
                        >
                            Add plan
                        </button>
                    </div>
                </form>
            </DashboardPanel>

            <DashboardPanel title="Recent invoices" icon="file-invoice" headerVariant="section">
                <DashboardTable
                    noCard
                    data={recent}
                    columns={recentColumns}
                    emptyMessage="No invoices yet. They are issued automatically each cycle once a facility has a price."
                />
            </DashboardPanel>
        </ControlLayout>
    );
}

Index.layout = ControlLayout.persistent;
