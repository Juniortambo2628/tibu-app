import Checkbox from '@/Ui/Checkbox';
import TextArea from '@/Ui/TextArea';
import Notice from '@/Ui/Notice';
import { router, useForm, usePage } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import ConfirmDialog from '@/Ui/ConfirmDialog';
import DashboardPanel from '@/Ui/DashboardPanel';
import DashboardTable from '@/Ui/DashboardTable';
import FormField from '@/Ui/FormField';
import FormSection from '@/Ui/FormSection';
import FormSelect from '@/Ui/FormSelect';
import FormActions from '@/Ui/FormActions';
import Modal, { ModalBody, ModalFooter, ModalHeader } from '@/Ui/Modal';
import StatusBadge from '@/Ui/StatusBadge';
import TextInput from '@/Ui/TextInput';
import ControlLayout from '@/Layouts/ControlLayout';
import { toOptions } from '@/Utils/formatUtils';
import { BUTTON, BUTTON_ACCENT, BUTTON_ACCENT_SM, BUTTON_SM } from '@/Ui/Buttons';

/** Record a payment against one open invoice. */
function PaymentDialog({ invoice, methods, today, onClose }) {
    const form = useForm({ amount: invoice?.balance_plain ?? '', method: 'mpesa', reference: '', paid_on: today });

    const submit = (e) => {
        e.preventDefault();
        form.post(route('control.invoices.payments.store', invoice.id), { preserveScroll: true, onSuccess: onClose });
    };

    return (
        <Modal show={invoice !== null} onClose={onClose} maxWidth="md">
            {invoice && (
                <form onSubmit={submit}>
                    <ModalHeader
                        title="Record payment"
                        subtitle={`${invoice.number} · balance ${invoice.balance}`}
                        icon="money-bill-wave"
                        onClose={onClose}
                    />
                    <ModalBody className="tibu-row gap-4 mx-0">
                        <FormField
                            label="Amount"
                            htmlFor="pay_amount"
                            error={form.errors.amount}
                            className="col-span-12 md:col-span-6"
                        >
                            <TextInput
                                id="pay_amount"
                                inputMode="decimal"
                                value={form.data.amount}
                                onChange={(e) => form.setData('amount', e.target.value)}
                                required
                            />
                        </FormField>
                        <FormField
                            label="Method"
                            htmlFor="pay_method"
                            error={form.errors.method}
                            className="col-span-12 md:col-span-6"
                        >
                            <FormSelect
                                id="pay_method"
                                value={form.data.method}
                                onChange={(e) => form.setData('method', e.target.value)}
                                options={toOptions(methods)}
                                placeholder={null}
                            />
                        </FormField>
                        <FormField
                            label="Reference"
                            htmlFor="pay_reference"
                            error={form.errors.reference}
                            className="col-span-12 md:col-span-6"
                        >
                            <TextInput
                                id="pay_reference"
                                value={form.data.reference}
                                onChange={(e) => form.setData('reference', e.target.value)}
                                placeholder="e.g. M-Pesa code"
                            />
                        </FormField>
                        <FormField
                            label="Paid on"
                            htmlFor="pay_paid_on"
                            error={form.errors.paid_on}
                            className="col-span-12 md:col-span-6"
                        >
                            <TextInput
                                id="pay_paid_on"
                                type="date"
                                max={today}
                                value={form.data.paid_on}
                                onChange={(e) => form.setData('paid_on', e.target.value)}
                                required
                            />
                        </FormField>
                        {form.errors[`payment_${invoice.id}`] && (
                            <div className="col-span-12 text-sm text-red-700" role="alert">
                                {form.errors[`payment_${invoice.id}`]}
                            </div>
                        )}
                    </ModalBody>
                    <ModalFooter>
                        <FormActions submitLabel="Record payment" processing={form.processing} onCancel={onClose} />
                    </ModalFooter>
                </form>
            )}
        </Modal>
    );
}

export default function Facility({
    tenant,
    subscription: s,
    form: initial,
    invoices,
    plans,
    today,
    currencies,
    intervals,
    statuses,
    methods,
}) {
    const { errors } = usePage().props;
    const price = useForm(initial);
    const [paying, setPaying] = useState(null);
    const [voiding, setVoiding] = useState(null);
    const [billingNow, setBillingNow] = useState(false);
    const [processing, setProcessing] = useState(false);

    // Picking a plan fills in its price; everything stays editable.
    const pickPlan = (id) => {
        const plan = plans.find((p) => String(p.id) === String(id));
        price.setData((data) => ({
            ...data,
            plan_id: id,
            ...(plan ? { amount: plan.amount, currency: plan.currency, interval: plan.interval } : {}),
        }));
    };

    const act = (url, close) =>
        router.post(
            url,
            {},
            {
                preserveScroll: true,
                onStart: () => setProcessing(true),
                onFinish: () => {
                    setProcessing(false);
                    close();
                },
            },
        );

    const columns = useMemo(
        () => [
            {
                id: 'number',
                header: 'Invoice',
                cell: ({ row }) => (
                    <div>
                        <code>{row.original.number}</code>
                        {row.original.payments.map((p, i) => (
                            <div key={i} className="text-xs text-muted">
                                Paid {p.amount} by {p.method}
                                {p.reference ? ` (${p.reference})` : ''} on {p.paid_on}
                            </div>
                        ))}
                    </div>
                ),
            },
            { id: 'period', header: 'Period', cell: ({ row }) => row.original.period },
            {
                id: 'due',
                header: 'Due',
                cell: ({ row }) => (
                    <span className={row.original.overdue ? 'text-red-700' : ''}>{row.original.due_on}</span>
                ),
            },
            { id: 'total', header: 'Amount', cell: ({ row }) => row.original.total },
            {
                id: 'balance',
                header: 'Balance',
                cell: ({ row }) => (row.original.status === 'void' ? '—' : row.original.balance),
            },
            { id: 'status', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
            {
                id: 'actions',
                header: '',
                cell: ({ row }) =>
                    row.original.open && (
                        <div className="flex justify-end gap-2">
                            <button type="button" className={BUTTON_ACCENT_SM} onClick={() => setPaying(row.original)}>
                                Record payment
                            </button>
                            <button type="button" className={BUTTON_SM} onClick={() => setVoiding(row.original)}>
                                Void
                            </button>
                        </div>
                    ),
            },
        ],
        [],
    );

    const field = (name, label, input, cols = 'col-span-12 sm:col-span-6 lg:col-span-3') => (
        <FormField label={label} htmlFor={name} error={price.errors[name]} className={cols}>
            {input}
        </FormField>
    );
    const bind = (name) => ({
        id: name,
        value: price.data[name] ?? '',
        onChange: (e) => price.setData(name, e.target.value),
    });

    return (
        <ControlLayout
            title={tenant.name}
            breadcrumbs={[
                { label: 'Billing', url: route('control.billing.index') },
                { label: tenant.name, active: true },
            ]}
        >
            {(errors.billing || errors.amount) && (
                <Notice tone="danger" className="mb-6">
                    {errors.billing ?? errors.amount}
                </Notice>
            )}
            {s?.suspended_by_billing && (
                <Notice tone="warning" className="mb-6">
                    Suspended for non-payment. Access is restored automatically once nothing is past due.
                </Notice>
            )}

            <FormSection title="Price" icon="tag" bodyClassName="p-4">
                <p className="text-muted">
                    {s ? (
                        <>
                            Currently <strong className="text-ink">{s.price}</strong>
                            {s.discounted && ' (after discount)'} · next invoice {s.next_invoice_on}.
                        </>
                    ) : (
                        'No price set yet. Pick a plan as a starting point, then adjust anything for this facility.'
                    )}
                </p>

                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        price.put(route('control.facilities.billing.save', tenant.id), { preserveScroll: true });
                    }}
                    className="tibu-row gap-4"
                >
                    {field(
                        'plan_id',
                        'Start from plan (optional)',
                        <FormSelect
                            id="plan_id"
                            value={price.data.plan_id ?? ''}
                            onChange={(e) => pickPlan(e.target.value)}
                            options={plans.map((p) => ({ value: p.id, label: `${p.name} — ${p.price}` }))}
                            placeholder="Custom price"
                        />,
                        'col-span-12',
                    )}
                    {field(
                        'amount',
                        'Amount per cycle',
                        <TextInput inputMode="decimal" required {...bind('amount')} />,
                    )}
                    {field(
                        'currency',
                        'Currency',
                        <FormSelect {...bind('currency')} options={toOptions(currencies)} placeholder={null} />,
                    )}
                    {field(
                        'interval',
                        'Cycle',
                        <FormSelect {...bind('interval')} options={toOptions(intervals)} placeholder={null} />,
                    )}
                    {field(
                        'discount_percent',
                        'Discount %',
                        <TextInput inputMode="decimal" {...bind('discount_percent')} />,
                    )}
                    {field(
                        'billing_email',
                        'Billing email',
                        <TextInput type="email" placeholder="accounts@facility.co.ke" {...bind('billing_email')} />,
                    )}
                    {field('starts_on', 'Bill from', <TextInput type="date" required {...bind('starts_on')} />)}
                    {field(
                        'status',
                        'Status',
                        <FormSelect {...bind('status')} options={toOptions(statuses)} placeholder={null} />,
                    )}
                    {field(
                        'grace_days',
                        'Grace days',
                        <TextInput type="number" min={0} max={365} {...bind('grace_days')} />,
                    )}
                    <div className="col-span-12">
                        <Checkbox
                            id="auto_suspend"
                            label="Suspend automatically when an invoice is unpaid this many days after its due date"
                            checked={!!price.data.auto_suspend}
                            onChange={(e) => price.setData('auto_suspend', e.target.checked)}
                        />
                    </div>
                    {field(
                        'notes',
                        'Notes (internal)',
                        <TextArea rows={2} maxLength={2000} {...bind('notes')} />,
                        'col-span-12',
                    )}
                    <div className="col-span-12 flex flex-wrap gap-2">
                        <button type="submit" className={BUTTON_ACCENT} disabled={price.processing}>
                            Save price
                        </button>
                        {s?.status === 'active' && (
                            <button type="button" className={BUTTON} onClick={() => setBillingNow(true)}>
                                Issue next invoice now
                            </button>
                        )}
                    </div>
                </form>
            </FormSection>

            <DashboardPanel title="Invoices" icon="file-invoice" headerVariant="section">
                <DashboardTable
                    noCard
                    data={invoices}
                    columns={columns}
                    emptyMessage="None yet. Invoices are issued automatically on each cycle date."
                />
            </DashboardPanel>

            <PaymentDialog
                key={paying?.id ?? 'none'}
                invoice={paying}
                methods={methods}
                today={today}
                onClose={() => setPaying(null)}
            />

            <ConfirmDialog
                show={voiding !== null}
                title={`Void ${voiding?.number ?? ''}?`}
                message="The invoice will no longer be owed. This can't be undone."
                confirmLabel="Void invoice"
                tone="danger"
                processing={processing}
                onConfirm={() => act(route('control.invoices.void', voiding.id), () => setVoiding(null))}
                onClose={() => setVoiding(null)}
            />
            <ConfirmDialog
                show={billingNow}
                title="Issue the next invoice now?"
                message={s ? `This bills the cycle starting ${s.next_invoice_on}.` : ''}
                confirmLabel="Issue invoice"
                processing={processing}
                onConfirm={() =>
                    act(route('control.facilities.billing.bill-now', tenant.id), () => setBillingNow(false))
                }
                onClose={() => setBillingNow(false)}
            />
        </ControlLayout>
    );
}

Facility.layout = ControlLayout.persistent;
