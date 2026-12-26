import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router, useForm } from '@inertiajs/react';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import { PatientIdLabel } from '@/Ui/PatientTableCell';
import DashboardTable from '@/Ui/DashboardTable';
import { useState } from 'react';
import VoidDialog from '@/Ui/VoidDialog';
import { formatLabel } from '@/Utils/formatUtils';
import { BUTTON_ACCENT, BUTTON_SM } from '@/Ui/Buttons';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';
import Notice from '@/Ui/Notice';
import useConfirmAction from '@/Hooks/useConfirmAction';

export default function Show({ prescription, shortages = [], auth }) {
    const isDoctorOrAdmin = ['doctor', 'admin'].includes(auth.user.role);
    const confirmAction = useConfirmAction();
    const [isVoidModalOpen, setIsVoidModalOpen] = useState(false);

    const columns = [
        {
            header: 'Medicine',
            id: 'medicine',
            cell: ({ row }) => {
                const item = row.original;
                return (
                    <span className="font-semibold text-ink">
                        {item.medication?.medication_name || item.medicine_name || 'N/A'}
                    </span>
                );
            },
        },
        {
            header: 'Dosage',
            accessorKey: 'dosage',
            cell: (info) => <span className="text-body font-semibold text-sm">{info.getValue()}</span>,
        },
        {
            header: 'Frequency',
            accessorKey: 'frequency',
            cell: (info) => <span className="text-body font-semibold text-sm">{info.getValue()}</span>,
        },
        {
            header: 'Duration',
            accessorKey: 'duration',
            cell: (info) => <span className="text-muted font-semibold text-xs">{info.getValue()}</span>,
        },
        {
            header: 'Quantity',
            accessorKey: 'quantity',
            cell: (info) => <span className="text-body font-semibold text-sm">{info.getValue()}</span>,
        },
    ];

    const {
        data: voidData,
        setData: setVoidData,
        delete: destroyPrescription,
        processing: voidProcessing,
        reset: resetVoid,
    } = useForm({
        void_reason: '',
    });

    const dispense = async () => {
        const partly = shortages.length > 0;
        if (
            partly &&
            !(await confirmAction(
                'Give out only what is in stock? The invoice will be lowered to match, and the rest needs a new prescription.',
            ))
        ) {
            return;
        }
        router.post(route('prescriptions.dispense', prescription.prescription_id), { partly });
    };

    const handleVoid = (e) => {
        e.preventDefault();
        destroyPrescription(route('prescriptions.destroy', prescription.prescription_id), {
            onSuccess: () => {
                setIsVoidModalOpen(false);
                resetVoid();
            },
        });
    };

    return (
        <AuthenticatedLayout
            user={auth.user}
            headerTitle={`RX-${String(prescription.prescription_id).padStart(5, '0')}`}
            breadcrumbs={[
                { label: 'Pharmacy', url: route('prescriptions.index') },
                { label: 'Prescription Details', active: true },
            ]}
        >
            <Head title={`Prescription - RX-${String(prescription.prescription_id).padStart(5, '0')}`} />

            <div className="px-0 py-0 pb-12">
                <div className="tibu-row gap-x-6">
                    <div className="col-span-12 lg:col-span-4">
                        <div className="tibu-card shadow-sm border-0 mb-6 text-center p-12 rounded-2xl bg-surface">
                            <div className="mb-6">
                                <span
                                    className={`inline-flex items-center rounded-full px-4 py-2 font-semibold text-xs ${prescription.status === 'dispensed' ? 'bg-emerald-600 text-white' : 'bg-amber-400 text-ink'}`}
                                >
                                    {formatLabel(prescription.status)}
                                </span>
                            </div>
                            <div className="h-16 w-16 mx-auto mb-4 bg-accent/5 text-accent font-semibold rounded-full flex items-center justify-center text-3xl">
                                {prescription.patient?.user?.first_name?.charAt(0) || 'P'}
                            </div>
                            <h5 className="mb-1 font-semibold text-ink">
                                {prescription.patient?.user?.first_name || 'Unknown'}{' '}
                                {prescription.patient?.user?.last_name || 'Patient'}
                            </h5>
                            <PatientIdLabel
                                id={prescription.patient_id}
                                variant="pat-id"
                                className="text-xs font-semibold text-muted mb-6"
                            />

                            <div className="space-y-3 pt-6 border-t border-tone-100 text-left">
                                <div className="flex justify-between items-center">
                                    <span className="text-xs font-semibold text-muted">Prescribed</span>
                                    <span className="font-semibold text-ink text-sm">
                                        {prescription.prescription_date}
                                    </span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-xs font-semibold text-muted">Doctor</span>
                                    <span className="font-semibold text-ink text-sm">
                                        Dr.{' '}
                                        {prescription.doctor?.last_name ||
                                            prescription.doctor?.user?.last_name ||
                                            'Staff'}
                                    </span>
                                </div>
                            </div>

                            {prescription.consultation_id && (
                                <div className="text-left p-4 bg-tint rounded-lg my-6">
                                    <h6 className="font-semibold text-sm text-muted mb-2">Associated Consultation</h6>
                                    <div className="mb-2">
                                        <strong>ID:</strong> #{prescription.consultation_id}
                                    </div>
                                    <div
                                        className="mb-4 text-sm truncate"
                                        title={
                                            prescription.consultation?.diagnosis ||
                                            prescription.consultation?.notes ||
                                            'No summary available'
                                        }
                                    >
                                        <strong>Summary:</strong>{' '}
                                        {prescription.consultation?.diagnosis ||
                                            prescription.consultation?.notes ||
                                            'No summary available'}
                                    </div>
                                    <Link
                                        href={route('consultations.show', prescription.consultation_id)}
                                        className={cx(BUTTON_SM, 'w-full justify-center')}
                                    >
                                        <Icon name="external-link-alt" className="mr-1" /> View Consultation
                                    </Link>
                                </div>
                            )}

                            {prescription.status === 'pending' && shortages.length > 0 && (
                                <Notice tone="warning" title="Not enough in stock" className="mt-6 text-left">
                                    <ul className="mb-0">
                                        {shortages.map((medicine) => (
                                            <li key={medicine.name}>
                                                {medicine.name}: {medicine.available} of {medicine.needed}
                                            </li>
                                        ))}
                                    </ul>
                                </Notice>
                            )}
                            {auth.user.role === 'pharmacist' && prescription.status === 'pending' && (
                                <button
                                    type="button"
                                    onClick={dispense}
                                    className={cx(BUTTON_ACCENT, 'mt-6 w-full justify-center')}
                                >
                                    <Icon name="check-circle" className="mr-2" />
                                    {shortages.length > 0 ? 'Dispense what is in stock' : 'Mark as Dispensed'}
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="col-span-12 lg:col-span-8">
                        <div className="tibu-card shadow-sm border-0 rounded-2xl overflow-hidden bg-surface">
                            <div className="border-b border-tone-100 bg-surface py-6 px-6 border-b-0">
                                <h6 className="mb-0 font-semibold text-accent text-xs">
                                    <Icon name="pills" className="mr-2" />
                                    Medication Schedule
                                </h6>
                            </div>
                            <div className="p-0">
                                <DashboardTable
                                    columns={columns}
                                    data={prescription.items || []}
                                    emptyMessage="No medication schedule items found."
                                    noCard={true}
                                    headerBgClassName="bg-pink-500"
                                />
                            </div>
                            {prescription.notes && (
                                <div className="p-6 bg-tint rounded-xl m-6 mt-0 border border-tone-100">
                                    <h6 className="text-xs font-semibold text-muted mb-2">
                                        Clinical Notes / Instructions
                                    </h6>
                                    <p className="mb-0 text-body font-medium text-sm italic">"{prescription.notes}"</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <UnifiedToolbar
                actions={[
                    isDoctorOrAdmin &&
                        prescription.status === 'pending' && {
                            label: 'Edit RX',
                            icon: 'edit',
                            href: route('prescriptions.edit', prescription.prescription_id),
                            color: 'primary',
                        },
                    isDoctorOrAdmin &&
                        prescription.status === 'pending' && {
                            label: 'Void RX',
                            icon: 'ban',
                            onClick: () => setIsVoidModalOpen(true),
                            color: 'danger',
                        },
                    {
                        label: 'Print RX',
                        icon: 'print',
                        onClick: () =>
                            window.open(route('prescriptions.print', prescription.prescription_id), '_blank'),
                    },
                    {
                        label: 'Back to registry',
                        icon: 'layer-group',
                        href: route('prescriptions.index'),
                        color: 'gray',
                    },
                ].filter(Boolean)}
            />

            <VoidDialog
                show={isVoidModalOpen}
                title={`Void prescription RX-${String(prescription.prescription_id).padStart(5, '0')}?`}
                reason={voidData.void_reason}
                onReasonChange={(value) => setVoidData('void_reason', value)}
                placeholder="e.g. change of treatment plan, entry mistake"
                confirmLabel="Void prescription"
                processing={voidProcessing}
                onConfirm={handleVoid}
                onClose={() => {
                    setIsVoidModalOpen(false);
                    resetVoid();
                }}
            />
        </AuthenticatedLayout>
    );
}

Show.layout = AuthenticatedLayout.persistent;
