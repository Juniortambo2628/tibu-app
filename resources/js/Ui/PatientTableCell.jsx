import { TableCellPrimary } from '@/Ui/TableCells';

/**
 * A patient's name and ID in a table, and the ID formats used around it.
 */

export function formatPatientId(id, prefix = 'PAT') {
    if (id == null || id === '') return '';
    return `${prefix}-${id}`;
}

/** Search/select dropdown label: "Jane Doe (PAT-123)" */
export function formatPatientSelectLabel(name, id, prefix = 'PAT') {
    const formattedId = formatPatientId(id, prefix);
    const trimmed = (name || '').trim();

    if (!formattedId) return trimmed;
    if (trimmed && trimmed.includes(formattedId)) return trimmed;
    if (!trimmed) return formattedId;

    return `${trimmed} (${formattedId})`;
}

const ID_VARIANTS = {
    default: { className: 'text-xs text-muted', label: (id) => <>ID: {id}</> },
    short: { className: 'text-xs text-muted', label: (id) => id },
    'pat-id': { className: 'text-xs font-semibold text-muted', label: (id) => <>PAT-ID: {id}</> },
    patid: { className: 'text-xs font-semibold text-muted', label: (id) => <>PATID: {id}</> },
    print: { className: 'mb-1 text-sm text-muted', label: (id) => <>ID: {id}</> },
};

export function PatientIdLabel({ id, prefix = 'PAT', variant = 'default', className = '', as: Component = 'div' }) {
    if (id == null || id === '') return null;

    const config = ID_VARIANTS[variant] ?? ID_VARIANTS.default;

    return <Component className={className || config.className}>{config.label(formatPatientId(id, prefix))}</Component>;
}

export default function PatientTableCell({ patient, patientId, showId = true, idVariant = 'default' }) {
    const user = patient?.user;
    const id = patientId ?? patient?.patient_id;
    const name = user ? `${user.first_name ?? ''} ${user.last_name ?? ''}`.trim() : 'Unknown patient';

    return (
        <div>
            <TableCellPrimary>{name || 'Unknown patient'}</TableCellPrimary>
            {showId && <PatientIdLabel id={id} variant={idVariant} />}
        </div>
    );
}
