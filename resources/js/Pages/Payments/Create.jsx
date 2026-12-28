import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, useForm } from '@inertiajs/react';
import FormSection from '@/Ui/FormSection';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import FormField from '@/Ui/FormField';
import DashboardSelect from '@/Ui/DashboardSelect';
import { useEffect, useState } from 'react';
import { formatCurrency } from '@/Utils/formatUtils';
import TextInput from '@/Ui/TextInput';
import TextArea from '@/Ui/TextArea';
import { toLocalISO } from '@/Utils/dateUtils';

export default function Create({ invoice, pendingInvoices, paymentMethods, preselected_invoice_id }) {
    const defaultAmount = invoice?.balance_due ?? invoice?.total_amount ?? '';

    const { data, setData, post, processing, errors } = useForm({
        invoice_id: preselected_invoice_id || invoice?.invoice_id || '',
        amount: defaultAmount ? String(defaultAmount) : '',
        payment_method: 'cash',
        payment_date: toLocalISO(),
        transaction_reference: '',
        payment_status: 'completed',
        notes: '',
    });

    const [selectedInvoice, setSelectedInvoice] = useState(invoice);

    useEffect(() => {
        if (invoice) {
            setSelectedInvoice(invoice);
            setData('invoice_id', invoice.invoice_id);
            if (invoice.balance_due != null) {
                setData('amount', String(invoice.balance_due));
            }
        }
    }, [invoice]);

    const invoiceOptions = (pendingInvoices?.data || pendingInvoices || []).map((inv) => ({
        label: `${inv.invoice_number} — ${inv.patient?.user?.first_name || ''} ${inv.patient?.user?.last_name || ''} (${formatCurrency(inv.total_amount)})`,
        value: String(inv.invoice_id),
    }));

    const methodOptions = Object.entries(paymentMethods || {}).map(([value, label]) => ({ label, value }));

    const handleInvoiceChange = (invoiceId) => {
        setData('invoice_id', invoiceId);
        const list = pendingInvoices?.data || pendingInvoices || [];
        const found = list.find((inv) => String(inv.invoice_id) === String(invoiceId));
        if (found) {
            setSelectedInvoice(found);
            setData('amount', String(found.balance_due ?? found.total_amount ?? ''));
        }
    };

    const submit = (e) => {
        e.preventDefault();
        post(route('payments.store'));
    };

    return (
        <AuthenticatedLayout
            headerTitle="Record Payment"
            breadcrumbs={[
                { label: 'Payments', url: route('payments.index') },
                { label: 'Record Payment', active: true },
            ]}
        >
            <Head title="Record Payment" />

            <form onSubmit={submit}>
                <div className="tibu-row gap-6">
                    <div className="col-span-12 lg:col-span-8">
                        <FormSection title="Payment Details" icon="money-bill-wave">
                            <div className="tibu-row gap-4">
                                <FormField label="Invoice *" className="col-span-12" error={errors.invoice_id}>
                                    <DashboardSelect
                                        options={invoiceOptions}
                                        value={String(data.invoice_id)}
                                        onChange={handleInvoiceChange}
                                        placeholder="Select invoice..."
                                    />
                                </FormField>

                                <FormField
                                    label="Amount (Ksh) *"
                                    className="col-span-12 md:col-span-6"
                                    error={errors.amount}
                                >
                                    <TextInput
                                        type="number"
                                        step="0.01"
                                        min="0.01"
                                        value={data.amount}
                                        onChange={(e) => setData('amount', e.target.value)}
                                        required
                                    />
                                </FormField>

                                <FormField
                                    label="Payment Method *"
                                    className="col-span-12 md:col-span-6"
                                    error={errors.payment_method}
                                >
                                    <DashboardSelect
                                        options={methodOptions}
                                        value={data.payment_method}
                                        onChange={(val) => setData('payment_method', val)}
                                    />
                                </FormField>

                                <FormField
                                    label="Payment Date *"
                                    className="col-span-12 md:col-span-6"
                                    error={errors.payment_date}
                                >
                                    <TextInput
                                        type="datetime-local"
                                        value={data.payment_date}
                                        onChange={(e) => setData('payment_date', e.target.value)}
                                        required
                                    />
                                </FormField>

                                <FormField
                                    label="Transaction Reference"
                                    className="col-span-12 md:col-span-6"
                                    error={errors.transaction_reference}
                                >
                                    <TextInput
                                        type="text"
                                        placeholder="M-Pesa code, cheque #, etc."
                                        value={data.transaction_reference}
                                        onChange={(e) => setData('transaction_reference', e.target.value)}
                                    />
                                </FormField>

                                <FormField
                                    label="Status"
                                    className="col-span-12 md:col-span-6"
                                    error={errors.payment_status}
                                >
                                    <DashboardSelect
                                        options={[
                                            { label: 'Completed', value: 'completed' },
                                            { label: 'Pending', value: 'pending' },
                                        ]}
                                        value={data.payment_status}
                                        onChange={(val) => setData('payment_status', val)}
                                    />
                                </FormField>

                                <FormField label="Notes" className="col-span-12" error={errors.notes}>
                                    <TextArea
                                        rows={3}
                                        value={data.notes}
                                        onChange={(e) => setData('notes', e.target.value)}
                                        placeholder="Optional internal notes..."
                                    />
                                </FormField>
                            </div>
                        </FormSection>
                    </div>

                    <div className="col-span-12 lg:col-span-4">
                        {selectedInvoice && (
                            <div className="tibu-card border-0 shadow-sm rounded-2xl mb-6">
                                <div className="p-6">
                                    <h6 className="font-semibold text-muted text-xs mb-4">Invoice Summary</h6>
                                    <div className="text-sm text-muted mb-1">Reference</div>
                                    <div className="font-semibold mb-4">{selectedInvoice.invoice_number}</div>
                                    <div className="text-sm text-muted mb-1">Total</div>
                                    <div className="font-semibold mb-4">
                                        {formatCurrency(selectedInvoice.total_amount, { maximumFractionDigits: 2 })}
                                    </div>
                                    {selectedInvoice.amount_paid != null && (
                                        <>
                                            <div className="text-sm text-muted mb-1">Already Paid</div>
                                            <div className="font-semibold text-emerald-700 mb-4">
                                                {formatCurrency(selectedInvoice.amount_paid, {
                                                    maximumFractionDigits: 2,
                                                })}
                                            </div>
                                            <div className="text-sm text-muted mb-1">Balance Due</div>
                                            <div className="text-lg font-bold tracking-widest text-accent">
                                                {formatCurrency(selectedInvoice.balance_due ?? 0)}
                                            </div>
                                        </>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                <UnifiedToolbar
                    actions={[
                        {
                            label: 'Save payment',
                            icon: 'check',
                            onClick: () => post(route('payments.store')),
                            color: 'success',
                            disabled: processing,
                        },
                        { label: 'Cancel', icon: 'times', href: route('payments.index'), color: 'gray' },
                    ]}
                />
            </form>
        </AuthenticatedLayout>
    );
}

Create.layout = AuthenticatedLayout.persistent;
