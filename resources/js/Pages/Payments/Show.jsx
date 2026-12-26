import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router } from '@inertiajs/react';
import StatusBadge from '@/Ui/StatusBadge';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import { formatCurrency } from '@/Utils/formatUtils';
import FacilityLogo from '@/Components/FacilityLogo';
import useConfirmAction from '@/Hooks/useConfirmAction';
import { BUTTON } from '@/Ui/Buttons';
import { cx } from '@/Ui/tones';

export default function Show({ payment, clinic_settings = {} }) {
    const confirmAction = useConfirmAction();
    const handlePrint = () => window.open(route('payments.print', payment.payment_id), '_blank');

    const completePayment = async () => {
        if (await confirmAction('Mark this payment as completed?')) {
            router.post(route('payments.complete', payment.payment_id));
        }
    };

    const inv = payment.invoice;

    return (
        <AuthenticatedLayout
            headerTitle="Payment Receipt"
            breadcrumbs={[
                { label: 'Payments', url: route('payments.index') },
                { label: `PAY-${payment.payment_id}`, active: true },
            ]}
        >
            <Head title={`Payment PAY-${payment.payment_id}`} />

            <div className="tibu-row gap-6">
                <div className="col-span-12 lg:col-span-8">
                    <div className="tibu-card shadow-sm border-0 rounded-2xl bg-surface overflow-hidden">
                        <div className="p-12">
                            <div className="flex justify-between items-start mb-12">
                                <div>
                                    <FacilityLogo style={{ height: '60px' }} className="mb-4" />
                                    <div className="text-muted text-sm">{clinic_settings.contact_address || ''}</div>
                                    <div className="text-muted text-sm">{clinic_settings.contact_phone || ''}</div>
                                </div>
                                <div className="text-right">
                                    <h4 className="font-semibold text-muted mb-2">Payment Receipt</h4>
                                    <div className="text-base font-semibold text-emerald-700">
                                        PAY-{payment.payment_id}
                                    </div>
                                    <StatusBadge status={payment.payment_status} />
                                </div>
                            </div>

                            <div className="tibu-row gap-6 mb-6">
                                <div className="col-span-12 md:col-span-6">
                                    <div className="p-6 rounded-2xl bg-tint border border-tone-100">
                                        <h6 className="text-xs font-semibold text-muted mb-4">Received From</h6>
                                        <div className="font-semibold">
                                            {inv?.patient?.user?.first_name} {inv?.patient?.user?.last_name}
                                        </div>
                                        <div className="text-muted text-sm">Invoice: {inv?.invoice_number}</div>
                                    </div>
                                </div>
                                <div className="col-span-12 md:col-span-6">
                                    <div className="p-6 rounded-2xl bg-tint border border-tone-100">
                                        <h6 className="text-xs font-semibold text-muted mb-4">Payment Details</h6>
                                        <div className="flex justify-between text-sm mb-2">
                                            <span className="text-muted">Method</span>
                                            <span className="font-semibold">{payment.payment_method_label}</span>
                                        </div>
                                        <div className="flex justify-between text-sm mb-2">
                                            <span className="text-muted">Date</span>
                                            <span className="font-semibold">{payment.payment_date}</span>
                                        </div>
                                        {payment.transaction_reference && (
                                            <div className="flex justify-between text-sm">
                                                <span className="text-muted">Reference</span>
                                                <span className="font-semibold font-mono">
                                                    {payment.transaction_reference}
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="text-center py-6 border-t border-b border-tone-100 my-6">
                                <div className="text-muted text-xs font-semibold mb-2">Amount Received</div>
                                <div className="text-5xl font-semibold text-emerald-700">
                                    {formatCurrency(payment.amount)}
                                </div>
                            </div>

                            {payment.notes && (
                                <div className="text-muted text-sm">
                                    <strong>Notes:</strong> {payment.notes}
                                </div>
                            )}

                            <div className="mt-6 pt-4 border-t border-tone-100 text-muted text-xs">
                                Received by: {payment.received_by_user?.first_name}{' '}
                                {payment.received_by_user?.last_name}
                            </div>
                        </div>
                    </div>
                </div>

                <div className="col-span-12 lg:col-span-4 print:hidden">
                    <div className="tibu-card border-0 shadow-sm rounded-2xl">
                        <div className="p-6">
                            <h6 className="font-semibold text-muted text-xs mb-4">Linked Invoice</h6>
                            <Link
                                href={route('invoices.show', payment.invoice_id)}
                                className={cx(BUTTON, 'w-full justify-center')}
                            >
                                View {inv?.invoice_number}
                            </Link>
                        </div>
                    </div>
                </div>
            </div>

            <UnifiedToolbar
                actions={[
                    payment.payment_status === 'pending' && {
                        label: 'Mark completed',
                        icon: 'check-circle',
                        onClick: completePayment,
                        color: 'success',
                    },
                    { label: 'Print receipt', icon: 'print', onClick: handlePrint },
                    { label: 'All payments', icon: 'list', href: route('payments.index'), color: 'gray' },
                ].filter(Boolean)}
            />
        </AuthenticatedLayout>
    );
}

Show.layout = AuthenticatedLayout.persistent;
