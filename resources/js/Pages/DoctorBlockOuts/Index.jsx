import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { formatDateLong, todayISO } from '@/Utils/dateUtils';
import { TableCellPrimary } from '@/Ui/TableCells';
import TableActions from '@/Ui/TableActions';
import RegistryTablePanel from '@/Ui/RegistryTablePanel';
import { Head, useForm, router } from '@inertiajs/react';
import { useState } from 'react';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import useConfirmAction from '@/Hooks/useConfirmAction';
import FormField from '@/Ui/FormField';
import FormSelect from '@/Ui/FormSelect';
import TextInput from '@/Ui/TextInput';
import { BUTTON_ACCENT } from '@/Ui/Buttons';

const APPOINTMENT_MODES = {
    all: 'All appointments',
    in_person: 'Physical only',
    telehealth: 'Telehealth only',
};

export default function Index({ blockOuts, doctors = [] }) {
    const confirmAction = useConfirmAction();
    const [showForm, setShowForm] = useState(false);
    const { data, setData, post, processing, errors, reset } = useForm({
        doctor_id: '',
        block_date: '',
        start_time: '',
        end_time: '',
        appointment_mode: 'all',
        reason: '',
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        post(route('doctor-block-outs.store'), {
            onSuccess: () => {
                reset();
                setShowForm(false);
            },
        });
    };

    const columns = [
        {
            header: 'Doctor',
            cell: ({ row }) => (
                <TableCellPrimary>
                    Dr. {row.original.doctor?.user?.first_name} {row.original.doctor?.user?.last_name}
                </TableCellPrimary>
            ),
        },
        { header: 'Date', cell: ({ row }) => formatDateLong(row.original.block_date) },
        {
            header: 'Time',
            cell: ({ row }) =>
                row.original.start_time && row.original.end_time
                    ? `${row.original.start_time} – ${row.original.end_time}`
                    : 'Full day',
        },
        {
            header: 'Applies to',
            cell: ({ row }) => APPOINTMENT_MODES[row.original.appointment_mode] || APPOINTMENT_MODES.all,
        },
        { header: 'Reason', cell: ({ row }) => row.original.reason || '—' },
        {
            id: 'actions',
            header: '',
            cell: ({ row }) => (
                <TableActions
                    actions={[
                        {
                            label: 'Remove',
                            icon: 'trash',
                            color: 'danger',
                            onClick: () => handleDelete(row.original.id),
                        },
                    ]}
                />
            ),
        },
    ];

    const handleDelete = async (id) => {
        if (!(await confirmAction('Remove this block-out date?'))) return;
        router.delete(route('doctor-block-outs.destroy', id));
    };

    return (
        <AuthenticatedLayout
            headerTitle="Doctor availability"
            breadcrumbs={[{ label: 'Block-out dates', active: true }]}
        >
            <Head title="Doctor block-out dates" />

            <UnifiedToolbar
                actions={[
                    {
                        label: showForm ? 'Cancel' : 'Add block-out',
                        icon: showForm ? 'times' : 'plus',
                        onClick: () => setShowForm(!showForm),
                        color: showForm ? 'gray' : 'primary',
                    },
                ]}
            />

            <div className="py-6">
                {/* Add Form */}
                {showForm && (
                    <section
                        aria-labelledby="block-out-form"
                        className="mb-6 rounded-2xl bg-surface p-6 border border-tone-100"
                    >
                        <h3 id="block-out-form" className="mb-6 text-lg font-semibold text-ink">
                            Add a block-out date
                        </h3>
                        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                            <FormField
                                label="Doctor"
                                htmlFor="doctor_id"
                                required
                                className=""
                                error={errors.doctor_id}
                            >
                                <FormSelect
                                    id="doctor_id"
                                    placeholder="Select a doctor…"
                                    options={doctors}
                                    value={data.doctor_id}
                                    onChange={(e) => setData('doctor_id', e.target.value)}
                                    required
                                />
                            </FormField>
                            <FormField
                                label="Date"
                                htmlFor="block_date"
                                required
                                className=""
                                error={errors.block_date}
                            >
                                <TextInput
                                    id="block_date"
                                    type="date"
                                    value={data.block_date}
                                    onChange={(e) => setData('block_date', e.target.value)}
                                    min={todayISO()}
                                    required
                                />
                            </FormField>
                            <FormField label="Applies to" htmlFor="appointment_mode" className="">
                                <FormSelect
                                    id="appointment_mode"
                                    placeholder={null}
                                    options={Object.entries(APPOINTMENT_MODES).map(([value, label]) => ({
                                        value,
                                        label,
                                    }))}
                                    value={data.appointment_mode}
                                    onChange={(e) => setData('appointment_mode', e.target.value)}
                                />
                            </FormField>
                            <FormField
                                label="Start time"
                                htmlFor="start_time"
                                className=""
                                hint="Leave both times blank to block the whole day."
                                error={errors.start_time}
                            >
                                <TextInput
                                    id="start_time"
                                    type="time"
                                    value={data.start_time}
                                    onChange={(e) => setData('start_time', e.target.value)}
                                />
                            </FormField>
                            <FormField label="End time" htmlFor="end_time" className="" error={errors.end_time}>
                                <TextInput
                                    id="end_time"
                                    type="time"
                                    value={data.end_time}
                                    onChange={(e) => setData('end_time', e.target.value)}
                                />
                            </FormField>
                            <FormField label="Reason" htmlFor="reason" className="" error={errors.reason}>
                                <TextInput
                                    id="reason"
                                    type="text"
                                    value={data.reason}
                                    onChange={(e) => setData('reason', e.target.value)}
                                    placeholder="e.g. Leave, conference"
                                />
                            </FormField>
                            <div className="flex justify-end md:col-span-2 xl:col-span-3">
                                <button type="submit" disabled={processing} className={BUTTON_ACCENT}>
                                    {processing ? 'Saving…' : 'Save block-out'}
                                </button>
                            </div>
                        </form>
                    </section>
                )}

                {/* Block-Out List */}
                <RegistryTablePanel
                    title="Block-out dates"
                    icon="calendar-times"
                    data={blockOuts.data}
                    columns={columns}
                    pagination={blockOuts}
                    idField="id"
                    emptyIcon="calendar-check"
                    emptyMessage="No block-out dates configured."
                />
            </div>
        </AuthenticatedLayout>
    );
}

Index.layout = AuthenticatedLayout.persistent;
