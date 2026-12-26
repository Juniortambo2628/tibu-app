import DashboardSelect from '@/Ui/DashboardSelect';
import { formatLabel } from '@/Utils/formatUtils';
import { TableCellPrimary } from '@/Ui/TableCells';
import StatusBadge from '@/Ui/StatusBadge';
import DashboardTable from '@/Ui/DashboardTable';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router, useForm } from '@inertiajs/react';
import { facilityUrl } from '@/Utils/facilityUrl';
import { BUTTON_ACCENT, BUTTON_ACCENT_SM } from '@/Ui/Buttons';

const nextStatus = { waiting: 'triage', triage: 'with_doctor', with_doctor: 'completed' };

export default function QueueIndex({ queue }) {
    const { data, setData, post, processing, errors, reset } = useForm({ patient_id: '' });

    const submit = (e) => {
        e.preventDefault();
        post(route('queue.store'), {
            preserveScroll: true,
            onSuccess: () => reset('patient_id'),
        });
    };

    const columns = [
        { header: '#', cell: ({ row }) => <TableCellPrimary>{row.original.queue_number}</TableCellPrimary> },
        {
            header: 'Patient',
            cell: ({ row }) =>
                `${row.original.patient?.user?.first_name ?? ''} ${row.original.patient?.user?.last_name ?? ''}`,
        },
        { header: 'Visit', cell: ({ row }) => formatLabel(row.original.visit_type) },
        { header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
        {
            id: 'actions',
            header: '',
            cell: ({ row }) => {
                const next = nextStatus[row.original.status];
                return (
                    next && (
                        <button
                            type="button"
                            className={BUTTON_ACCENT_SM}
                            onClick={() => router.post(route('queue.status', row.original.id), { status: next })}
                        >
                            Mark {formatLabel(next).toLowerCase()}
                        </button>
                    )
                );
            },
        },
    ];

    return (
        <AuthenticatedLayout headerTitle="Patient Queue" breadcrumbs={[{ label: 'Patient Queue', active: true }]}>
            <Head title="Patient Queue" />
            <div className="tibu-card border-0 shadow-sm rounded-2xl">
                <div className="p-6">
                    <p className="mb-4 text-muted">
                        Today's queue resets at 8:00 AM. New and revisit patients are numbered in arrival order.
                    </p>

                    <form onSubmit={submit} className="tibu-row gap-2 items-end mb-6">
                        <div className="col-span-12 md:col-span-8 lg:col-span-6">
                            <label className="mb-1.5 block text-sm font-medium text-ink">
                                Add walk-in or unscheduled patient
                            </label>
                            <DashboardSelect
                                asyncUrl={facilityUrl('/patients/search')}
                                value={data.patient_id}
                                onChange={(val) => setData('patient_id', val || '')}
                                placeholder="Search Patients..."
                                invalid={!!errors.patient_id}
                            />
                            {errors.patient_id && <div className="text-red-700 text-sm mt-1">{errors.patient_id}</div>}
                        </div>
                        <div className="md:col-auto">
                            <button type="submit" disabled={processing || !data.patient_id} className={BUTTON_ACCENT}>
                                {processing ? 'Adding...' : 'Add to Queue'}
                            </button>
                        </div>
                    </form>

                    <DashboardTable
                        noCard
                        data={queue}
                        columns={columns}
                        idField="id"
                        emptyIcon="user-clock"
                        emptyMessage="No patients are waiting."
                    />
                </div>
            </div>
        </AuthenticatedLayout>
    );
}

QueueIndex.layout = AuthenticatedLayout.persistent;
