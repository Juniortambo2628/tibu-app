import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import { BUTTON, BUTTON_ACCENT } from '@/Ui/Buttons';
import FormField from '@/Ui/FormField';
import FormSelect from '@/Ui/FormSelect';
import Icon from '@/Ui/Icon';
import RegistryTablePanel from '@/Ui/RegistryTablePanel';
import { TableCellPrimary, TableCellStack } from '@/Ui/TableCells';
import Tag from '@/Ui/Tag';
import TextInput from '@/Ui/TextInput';
import { formatDateTime } from '@/Utils/dateUtils';
import { formatLabel } from '@/Utils/formatUtils';

const KINDS = {
    viewed: { label: 'Opened', tone: 'info', icon: 'eye' },
    changed: { label: 'Changed', tone: 'warning', icon: 'edit' },
    exported: { label: 'Exported', tone: 'danger', icon: 'download' },
    signed_in: { label: 'Signed in', tone: 'neutral', icon: 'sign-in-alt' },
};

const SHOWN = 3;

function Changes({ changes }) {
    const [all, setAll] = useState(false);
    if (!changes.length) return null;

    return (
        <ul className="mt-1 max-w-md space-y-0.5 text-xs text-muted">
            {(all ? changes : changes.slice(0, SHOWN)).map(({ field, old, new: now }) => (
                <li key={field} className="break-words">
                    <span className="font-semibold">{field}:</span> {old || 'empty'}{' '}
                    <Icon name="arrow-right" className="mx-0.5" />
                    <span className="sr-only">changed to</span> {now || 'empty'}
                </li>
            ))}
            {changes.length > SHOWN && (
                <li>
                    <button type="button" className="font-semibold underline" onClick={() => setAll(!all)}>
                        {all ? 'Show less' : `Show ${changes.length - SHOWN} more`}
                    </button>
                </li>
            )}
        </ul>
    );
}

export default function Index({ entries, filters, patient }) {
    const [form, setForm] = useState({
        kind: filters.kind ?? '',
        person: filters.person ?? '',
        from: filters.from ?? '',
        to: filters.to ?? '',
    });
    const set = (field) => (event) => setForm({ ...form, [field]: event.target.value });

    const visit = (query) =>
        router.get(
            route('admin.audit-log.index'),
            Object.fromEntries(Object.entries(query).filter(([, value]) => value)),
            { preserveState: true, replace: true },
        );

    const apply = (event) => {
        event.preventDefault();
        visit({ ...form, patient_id: filters.patient_id });
    };

    const columns = useMemo(
        () => [
            {
                header: 'When',
                id: 'at',
                cell: ({ row }) => <TableCellPrimary>{formatDateTime(row.original.at)}</TableCellPrimary>,
            },
            {
                header: 'Who',
                id: 'who',
                cell: ({ row }) => (
                    <TableCellStack
                        primary={row.original.who}
                        secondary={[row.original.role && formatLabel(row.original.role), row.original.ip_address]
                            .filter(Boolean)
                            .join(' · ')}
                    />
                ),
            },
            {
                header: 'Action',
                id: 'kind',
                cell: ({ row }) => {
                    const kind = KINDS[row.original.kind];
                    return (
                        <Tag tone={kind.tone} icon={kind.icon}>
                            {kind.label}
                        </Tag>
                    );
                },
            },
            {
                header: 'What',
                id: 'what',
                cell: ({ row }) => (
                    <div>
                        <TableCellPrimary>{row.original.what}</TableCellPrimary>
                        <Changes changes={row.original.changes} />
                    </div>
                ),
            },
            {
                header: 'Patient',
                id: 'patient',
                cell: ({ row }) =>
                    row.original.patient_id ? (
                        <Link
                            href={route('admin.audit-log.index', { patient_id: row.original.patient_id })}
                            className="text-sm font-medium underline"
                        >
                            {row.original.patient}
                        </Link>
                    ) : (
                        '—'
                    ),
            },
        ],
        [],
    );

    return (
        <AuthenticatedLayout headerTitle="Audit log" breadcrumbs={[{ label: 'Audit log', active: true }]}>
            <Head title="Audit log" />

            <form
                onSubmit={apply}
                className="mb-6 flex flex-wrap items-end gap-4 rounded-2xl bg-surface p-4 border border-tone-100"
            >
                <FormField label="Action" htmlFor="audit_kind" className="w-44">
                    <FormSelect
                        id="audit_kind"
                        value={form.kind}
                        onChange={set('kind')}
                        placeholder="Everything"
                        options={Object.entries(KINDS).map(([value, { label }]) => ({ value, label }))}
                    />
                </FormField>
                <FormField label="Person" htmlFor="audit_person" className="w-52">
                    <TextInput
                        id="audit_person"
                        value={form.person}
                        onChange={set('person')}
                        placeholder="Name of who did it"
                    />
                </FormField>
                <FormField label="From" htmlFor="audit_from" className="w-40">
                    <TextInput id="audit_from" type="date" value={form.from} onChange={set('from')} />
                </FormField>
                <FormField label="To" htmlFor="audit_to" className="w-40">
                    <TextInput id="audit_to" type="date" value={form.to} onChange={set('to')} />
                </FormField>
                <button type="submit" className={BUTTON_ACCENT}>
                    <Icon name="filter" className="mr-2" />
                    Apply
                </button>
                {patient && (
                    <button type="button" className={BUTTON} onClick={() => visit(form)}>
                        <Icon name="times" className="mr-2" />
                        Only {patient}
                    </button>
                )}
            </form>

            <RegistryTablePanel
                title={patient ? `Activity on ${patient}'s record` : 'All activity'}
                icon="history"
                columns={columns}
                data={entries.data}
                pagination={entries}
                emptyMessage="Nothing recorded for this choice."
            />
        </AuthenticatedLayout>
    );
}

Index.layout = AuthenticatedLayout.persistent;
