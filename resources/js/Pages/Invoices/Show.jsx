import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, useForm } from '@inertiajs/react';
import StatusBadge from '@/Ui/StatusBadge';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import { PatientIdLabel } from '@/Ui/PatientTableCell';
import VoidDialog from '@/Ui/VoidDialog';
import { formatCurrency } from '@/Utils/formatUtils';
import { formatDateTime } from '@/Utils/dateUtils';
import { useState } from 'react';
import FacilityLogo from '@/Components/FacilityLogo';
import FacilityName from '@/Components/FacilityName';
import FormActions from '@/Ui/FormActions';
import FormField from '@/Ui/FormField';
import FormSelect from '@/Ui/FormSelect';
import Modal, { ModalBody, ModalFooter, ModalHeader } from '@/Ui/Modal';
import TextInput from '@/Ui/TextInput';
import Icon from '@/Ui/Icon';

export default function Show({ invoice, auth, clinic_settings = {}, paymentMethods = {} }) {
    const handlePrint = () => window.open(route('invoices.print', invoice.invoice_id), '_blank');
    const handleDownloadPdf = () => window.open(route('invoices.pdf', invoice.invoice_id), '_blank');

    const subtotal = invoice.items.reduce((acc, item) => acc + Number(item.total_price), 0);
    const finalTotal = Number(invoice.total_amount);
    const money = (value) => formatCurrency(value, { maximumFractionDigits: 2 });

    const [isVoidModalOpen, setIsVoidModalOpen] = useState(false);
    const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);

    const {
        data: voidData,
        setData: setVoidData,
        delete: destroyInvoice,
        processing: voidProcessing,
        reset: resetVoid,
    } = useForm({
        void_reason: '',
    });

    const {
        data: paymentData,
        setData: setPaymentData,
        post: postPayment,
        processing: paymentProcessing,
        reset: resetPayment,
        errors: paymentErrors,
    } = useForm({
        invoice_id: invoice.invoice_id,
        amount: String(invoice.balance_due ?? finalTotal),
        payment_method: 'cash',
        payment_date: new Date().toISOString().slice(0, 16),
        transaction_reference: '',
        payment_status: 'completed',
        notes: '',
    });

    const methodOptions = Object.entries(paymentMethods).map(([value, label]) => ({ label, value }));

    const openPaymentModal = () => {
        setPaymentData({
            invoice_id: invoice.invoice_id,
            amount: String(invoice.balance_due ?? finalTotal),
            payment_method: 'cash',
            payment_date: new Date().toISOString().slice(0, 16),
            transaction_reference: '',
            payment_status: 'completed',
            notes: '',
        });
        setIsPaymentModalOpen(true);
    };

    const submitPayment = (e) => {
        e.preventDefault();
        postPayment(route('payments.store'), {
            onSuccess: () => {
                setIsPaymentModalOpen(false);
                resetPayment();
            },
        });
    };

    const amountPaid = Number(invoice.amount_paid ?? 0);
    const balanceDue = Number(invoice.balance_due ?? Math.max(0, finalTotal - amountPaid));
    const payments = invoice.payments || [];

    const handleVoid = (e) => {
        e.preventDefault();
        destroyInvoice(route('invoices.destroy', invoice.invoice_id), {
            onSuccess: () => {
                setIsVoidModalOpen(false);
                resetVoid();
            },
        });
    };

    const closePayment = () => {
        setIsPaymentModalOpen(false);
        resetPayment();
    };

    return (
        <AuthenticatedLayout
            headerTitle="Financial Document"
            breadcrumbs={[
                { label: 'Billing', url: route('invoices.index') },
                { label: invoice.invoice_number, active: true },
            ]}
        >
            <Head title={`Invoice - ${invoice.invoice_number}`} />

            <div className="px-0 py-0" id="invoice-content">
                <div className="tibu-row gap-6">
                    <div className="col-span-12 lg:col-span-8">
                        <div className="tibu-card shadow-sm border-0 mb-12 rounded-2xl overflow-hidden bg-surface">
                            <div className="p-12">
                                <div className="tibu-row gap-x-6 mb-12 items-center">
                                    <div className="col-span-12 sm:col-span-6">
                                        <div className="flex items-center gap-3 mb-6">
                                            <div className="bg-surface rounded-xl p-2 shadow-sm border border-tone-100">
                                                <FacilityLogo style={{ height: '70px' }} />
                                            </div>
                                            <div>
                                                <h3 className="mb-0 text-ink font-semibold text-3xl">
                                                    <FacilityName />
                                                </h3>
                                            </div>
                                        </div>
                                        <div className="space-y-1">
                                            <div className="text-muted text-sm">
                                                <Icon name="map-marker-alt" className="mr-2 text-accent" />
                                                {clinic_settings.contact_address || ''}
                                            </div>
                                            <div className="text-muted text-sm">
                                                <Icon name="envelope" className="mr-2 text-accent" />
                                                {clinic_settings.contact_email || ''}
                                            </div>
                                            <div className="text-muted text-sm">
                                                <Icon name="phone-alt" className="mr-2 text-accent" />
                                                {clinic_settings.contact_phone || ''}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="col-span-12 mt-6 sm:col-span-6 sm:mt-0 sm:text-right">
                                        <h1 className="mb-4 hidden text-5xl font-semibold text-ink opacity-10 sm:block">
                                            Receipt
                                        </h1>
                                        <div className="space-y-1">
                                            <div className="mb-1 font-semibold text-muted text-xs">Reference</div>
                                            <div className="mb-4 whitespace-nowrap text-lg font-bold text-accent">
                                                {invoice.invoice_number}
                                            </div>
                                            <div className="flex flex-col sm:items-end">
                                                <div className="text-sm text-muted mb-1">
                                                    <span className="font-semibold text-body">Date:</span>{' '}
                                                    {invoice.invoice_date}
                                                </div>
                                                <div className="text-sm text-muted mb-4">
                                                    <span className="font-semibold text-body">Due:</span>{' '}
                                                    {invoice.due_date}
                                                </div>
                                                <StatusBadge status={invoice.status} />
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="tibu-row gap-6 mb-12">
                                    <div className="col-span-12 sm:col-span-6">
                                        <div className="p-6 rounded-2xl bg-tint border border-tone-100 h-full">
                                            <h6 className="mb-6 text-muted text-xs font-semibold">Billed To:</h6>
                                            <h5 className="mb-1 font-semibold text-ink">
                                                {invoice.patient?.user?.first_name} {invoice.patient?.user?.last_name}
                                            </h5>
                                            <PatientIdLabel
                                                id={invoice.patient_id}
                                                variant="pat-id"
                                                className="text-muted text-xs font-semibold mb-4 font-mono"
                                            />
                                            <div className="space-y-1">
                                                <div className="text-sm text-muted">
                                                    {invoice.patient?.user?.address || 'Address not recorded'}
                                                </div>
                                                <div className="text-sm text-muted">
                                                    {invoice.patient?.user?.phone || 'No phone recorded'}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    {invoice.consultation && (
                                        <div className="col-span-12 sm:col-span-6">
                                            <div className="p-6 rounded-2xl bg-surface border border-tone-100 border-l-4 border-accent h-full shadow-sm">
                                                <h6 className="mb-6 text-muted text-xs font-semibold">
                                                    Service Reference:
                                                </h6>
                                                <div className="text-sm font-semibold text-ink mb-2">
                                                    Dr. {invoice.consultation.doctor?.user?.last_name}
                                                </div>
                                                <div className="text-sm text-muted mb-2">
                                                    <span className="font-semibold text-body">Diagnosis:</span>{' '}
                                                    {invoice.consultation.diagnosis}
                                                </div>
                                                <div className="text-xs text-muted font-semibold">
                                                    VISIT DATE: {invoice.consultation.consultation_date}
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div className="overflow-x-auto rounded-xl overflow-hidden border border-tone-100 mb-6">
                                    <table className="w-full text-sm align-middle mb-0">
                                        <thead className="bg-accent text-white border-0">
                                            <tr>
                                                <th className="px-6 py-4 text-white text-xs font-semibold uppercase border-0">
                                                    #
                                                </th>
                                                <th className="px-6 py-4 text-white text-xs font-semibold uppercase border-0">
                                                    Description
                                                </th>
                                                <th className="px-6 py-4 text-white text-xs font-semibold uppercase border-0 text-right">
                                                    Unit Price
                                                </th>
                                                <th className="px-6 py-4 text-white text-xs font-semibold uppercase border-0 text-center">
                                                    Qty
                                                </th>
                                                <th className="px-6 py-4 text-white text-xs font-semibold uppercase border-0 text-right">
                                                    Total
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="border-0">
                                            {invoice.items.map((item, index) => (
                                                <tr key={index} className="border-b border-tone-100">
                                                    <td className="px-6 py-4 text-muted text-sm">{index + 1}</td>
                                                    <td className="px-6 py-4 font-semibold text-ink">
                                                        {item.description}
                                                        {invoice.tax > 0 && item.taxable && (
                                                            <span className="block text-xs font-normal text-muted">
                                                                Taxed at {invoice.tax_rate}%
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="px-6 py-4 text-right text-muted text-sm">
                                                        {money(item.unit_price)}
                                                    </td>
                                                    <td className="px-6 py-4 text-center text-body font-semibold text-sm">
                                                        {item.quantity}
                                                    </td>
                                                    <td className="px-6 py-4 text-right font-semibold text-ink">
                                                        {money(item.total_price)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                <div className="tibu-row gap-x-6 mt-6">
                                    <div className="col-span-12 sm:col-span-6 sm:col-start-7 lg:col-span-5 lg:col-start-8">
                                        <div className="p-6 rounded-2xl bg-tint border border-tone-100">
                                            <div className="space-y-3">
                                                <div className="flex justify-between items-center">
                                                    <span className="text-muted text-xs font-semibold">Subtotal</span>
                                                    <span className="font-semibold text-ink">{money(subtotal)}</span>
                                                </div>
                                                {invoice.discount > 0 && (
                                                    <div className="flex justify-between items-center text-red-700">
                                                        <span className="text-xs font-semibold">Discount</span>
                                                        <span className="font-semibold">
                                                            - {money(invoice.discount)}
                                                        </span>
                                                    </div>
                                                )}
                                                {invoice.tax > 0 && (
                                                    <div className="flex justify-between items-center border-b border-tone-100 border-tone-200 pb-4">
                                                        <span className="text-muted text-xs font-semibold">
                                                            Tax ({invoice.tax_rate}%)
                                                        </span>
                                                        <span className="font-semibold text-ink">
                                                            {money(invoice.tax)}
                                                        </span>
                                                    </div>
                                                )}
                                                <div className="flex justify-between items-center pt-2">
                                                    <span className="mr-4 font-semibold text-ink">Total due</span>
                                                    <span className="whitespace-nowrap text-lg font-bold text-accent">
                                                        {money(finalTotal)}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="hidden print:block mt-12 pt-12 border-t border-tone-100">
                            <p className="text-center text-muted text-sm italic mb-12">
                                Computer generated document. Valid without physical signature.
                            </p>
                            <div className="tibu-row gap-x-6 text-center mt-12">
                                <div className="col-span-6">
                                    <div className="mx-auto border-t border-gray-300 pt-2 w-1/2">
                                        <span className="text-xs font-semibold text-muted">Authorized Signatory</span>
                                    </div>
                                </div>
                                <div className="col-span-6">
                                    <div className="mx-auto border-t border-gray-300 pt-2 w-1/2">
                                        <span className="text-xs font-semibold text-muted">Patient / Guardian</span>
                                    </div>
                                </div>
                            </div>
                            <div className="text-center mt-8">
                                <p className="text-xs font-semibold">Printed on {formatDateTime(new Date())}</p>
                            </div>
                        </div>
                    </div>

                    <div className="col-span-12 lg:col-span-4 print:hidden">
                        <div className="tibu-card shadow-sm border-0 mb-6 bg-accent text-white rounded-2xl overflow-hidden relative">
                            <div className="p-12 relative z-10">
                                <h6 className="mb-6 font-semibold border-b border-white/25 pb-4 text-xs">
                                    Payment Summary
                                </h6>
                                <div className="space-y-4">
                                    <div className="flex justify-between items-center">
                                        <span className="text-xs font-semibold">Amount paid</span>
                                        <span className="font-semibold text-sm">{money(amountPaid)}</span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <span className="text-xs font-semibold">Balance due</span>
                                        <span className="font-semibold text-sm">{money(balanceDue)}</span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <span className="text-xs font-semibold">Method</span>
                                        <span className="font-semibold text-sm">
                                            {invoice.payment_method || 'PENDING'}
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <span className="text-xs font-semibold">Current status</span>
                                        <StatusBadge status={invoice.status} />
                                    </div>
                                    <div className="pt-6 border-t border-white/10 text-center">
                                        <div className="text-3xl font-semibold">{money(finalTotal)}</div>
                                    </div>
                                </div>
                            </div>
                            <Icon
                                name="coins"
                                className="absolute text-white opacity-10"
                                style={{
                                    right: '-2rem',
                                    bottom: '-2rem',
                                    fontSize: '10rem',
                                    transform: 'rotate(-15deg)',
                                }}
                            />
                        </div>

                        {payments.length > 0 && (
                            <div className="tibu-card shadow-sm border-0 mb-6 rounded-2xl bg-surface">
                                <div className="border-b border-tone-100 bg-surface py-4 border-b-0 pt-6 px-6">
                                    <h6 className="mb-0 font-semibold text-muted text-xs">Payment History</h6>
                                </div>
                                <div className="p-6 pt-0">
                                    <ul className="divide-y divide-tone-100">
                                        {payments.map((p) => (
                                            <li
                                                key={p.payment_id}
                                                className="py-3 px-0 flex justify-between items-center"
                                            >
                                                <div>
                                                    <Link
                                                        href={route('payments.show', p.payment_id)}
                                                        className="font-semibold text-emerald-700 no-underline"
                                                    >
                                                        {money(p.amount)}
                                                    </Link>
                                                    <div className="text-xs text-muted">
                                                        {p.payment_method_label} · {p.payment_date}
                                                    </div>
                                                </div>
                                                <StatusBadge status={p.payment_status} />
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            </div>
                        )}

                        <div className="tibu-card shadow-sm border-0 rounded-2xl bg-surface">
                            <div className="border-b border-tone-100 bg-surface py-4 border-b-0 pt-6 px-6">
                                <h6 className="mb-0 font-semibold text-muted text-xs">Remarks</h6>
                            </div>
                            <div className="p-6 pt-0 text-muted text-sm leading-relaxed">
                                {invoice.notes || 'No internal notes available for this financial record.'}
                            </div>
                        </div>
                    </div>
                </div>

                <UnifiedToolbar
                    actions={[
                        !['paid', 'cancelled'].includes(invoice.status) &&
                            balanceDue > 0 &&
                            auth.user.role !== 'patient' && {
                                label: 'Record payment',
                                icon: 'money-bill-wave',
                                onClick: openPaymentModal,
                                color: 'success',
                            },
                        invoice.status !== 'paid' &&
                            auth.user.role !== 'patient' && {
                                label: 'Void invoice',
                                icon: 'ban',
                                onClick: () => setIsVoidModalOpen(true),
                                color: 'danger',
                            },
                        {
                            label: 'Print invoice',
                            icon: 'print',
                            onClick: handlePrint,
                        },
                        {
                            label: 'Download PDF',
                            icon: 'file-pdf',
                            onClick: handleDownloadPdf,
                            color: 'danger',
                        },
                        {
                            label: 'Financial registry',
                            icon: 'list',
                            href: route('invoices.index'),
                            color: 'gray',
                        },
                    ].filter(Boolean)}
                />
            </div>

            <VoidDialog
                show={isVoidModalOpen}
                title={`Void invoice ${invoice.invoice_number}?`}
                reason={voidData.void_reason}
                onReasonChange={(value) => setVoidData('void_reason', value)}
                placeholder="e.g. wrong amount, the client asked, entry error"
                confirmLabel="Void invoice"
                processing={voidProcessing}
                onConfirm={handleVoid}
                onClose={() => {
                    setIsVoidModalOpen(false);
                    resetVoid();
                }}
            />

            <Modal show={isPaymentModalOpen} onClose={closePayment} maxWidth="lg">
                <form onSubmit={submitPayment}>
                    <ModalHeader
                        title="Record payment"
                        subtitle={`Invoice ${invoice.invoice_number} · balance due ${money(balanceDue)}`}
                        icon="money-bill-wave"
                        onClose={closePayment}
                    />
                    <ModalBody>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <FormField
                                className=""
                                label="Amount (KES)"
                                htmlFor="pay_amount"
                                error={paymentErrors.amount}
                                required
                            >
                                <TextInput
                                    id="pay_amount"
                                    type="number"
                                    step="0.01"
                                    min="0.01"
                                    invalid={!!paymentErrors.amount}
                                    value={paymentData.amount}
                                    onChange={(e) => setPaymentData('amount', e.target.value)}
                                    required
                                />
                            </FormField>
                            <FormField
                                className=""
                                label="Method"
                                htmlFor="pay_method"
                                error={paymentErrors.payment_method}
                            >
                                <FormSelect
                                    id="pay_method"
                                    value={paymentData.payment_method}
                                    onChange={(e) => setPaymentData('payment_method', e.target.value)}
                                    options={methodOptions}
                                    placeholder={null}
                                />
                            </FormField>
                            <FormField
                                className=""
                                label="Date"
                                htmlFor="pay_date"
                                error={paymentErrors.payment_date}
                                required
                            >
                                <TextInput
                                    id="pay_date"
                                    type="datetime-local"
                                    value={paymentData.payment_date}
                                    onChange={(e) => setPaymentData('payment_date', e.target.value)}
                                    required
                                />
                            </FormField>
                            <FormField
                                className=""
                                label="Reference"
                                htmlFor="pay_reference"
                                error={paymentErrors.transaction_reference}
                                hint="Optional, e.g. the M-Pesa code."
                            >
                                <TextInput
                                    id="pay_reference"
                                    type="text"
                                    value={paymentData.transaction_reference}
                                    onChange={(e) => setPaymentData('transaction_reference', e.target.value)}
                                />
                            </FormField>
                        </div>
                    </ModalBody>
                    <ModalFooter>
                        <FormActions
                            submitLabel="Record payment"
                            processing={paymentProcessing}
                            onCancel={closePayment}
                        />
                    </ModalFooter>
                </form>
            </Modal>
        </AuthenticatedLayout>
    );
}

Show.layout = AuthenticatedLayout.persistent;
