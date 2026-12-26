import Notice from '@/Ui/Notice';
import { Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import DashboardPanel from '@/Ui/DashboardPanel';
import FormField from '@/Ui/FormField';
import StatusBadge from '@/Ui/StatusBadge';
import TextInput from '@/Ui/TextInput';
import ControlLayout from '@/Layouts/ControlLayout';
import { BUTTON, BUTTON_ACCENT, BUTTON_ACCENT_SM, BUTTON_DANGER, BUTTON_SM } from '@/Ui/Buttons';
import TextArea from '@/Ui/TextArea';
import FormSelect from '@/Ui/FormSelect';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

/** The uploaded file, with zoom and rotate for photos and scans. */
function Viewer({ document: doc }) {
    const [zoom, setZoom] = useState(1);
    const [turn, setTurn] = useState(0);

    if (doc.mime === 'application/pdf') {
        return (
            <iframe
                src={doc.url}
                title={doc.name}
                className="w-full border border-tone-100 rounded-xl"
                style={{ height: '75vh' }}
            />
        );
    }
    if (!doc.mime.startsWith('image/') || doc.mime === 'image/heic' || doc.mime === 'image/heif') {
        return (
            <p className="text-muted">
                This file can&apos;t be shown here.{' '}
                <a href={doc.url} target="_blank" rel="noopener">
                    Open {doc.name}
                </a>
            </p>
        );
    }

    return (
        <>
            <div className="flex gap-2 mb-2">
                <button type="button" className={BUTTON_SM} onClick={() => setZoom((z) => Math.min(4, z + 0.25))}>
                    <Icon name="magnifying-glass-plus" className="mr-1" />
                    Zoom in
                </button>
                <button type="button" className={BUTTON_SM} onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}>
                    <Icon name="magnifying-glass-minus" className="mr-1" />
                    Zoom out
                </button>
                <button type="button" className={BUTTON_SM} onClick={() => setTurn((t) => (t + 90) % 360)}>
                    <Icon name="rotate-right" className="mr-1" />
                    Rotate
                </button>
                <a href={doc.url} target="_blank" rel="noopener" className={cx(BUTTON_SM, 'ml-auto')}>
                    Open in a new tab
                </a>
            </div>
            <div className="border border-tone-100 rounded-xl overflow-auto bg-tint" style={{ height: '75vh' }}>
                <img
                    src={doc.url}
                    alt={doc.label}
                    style={{
                        transform: `rotate(${turn}deg) scale(${zoom})`,
                        transformOrigin: 'top left',
                        maxWidth: zoom === 1 && turn % 180 === 0 ? '100%' : 'none',
                    }}
                />
            </div>
        </>
    );
}

function ConfidenceBadge({ field }) {
    if (field.source === 'manual')
        return (
            <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold bg-tint text-muted">
                entered
            </span>
        );
    if (field.source === 'qr')
        return (
            <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold bg-tint text-muted">
                QR code
            </span>
        );
    if (field.confidence === null) return null;
    const low = field.confidence < 0.7;
    return (
        <span className={`text-sm ${low ? 'font-semibold text-amber-800' : 'text-muted'}`}>
            {field.source === 'pdf_text' ? 'PDF text' : 'OCR'} {Math.round(field.confidence * 100)}%
            {low ? ', check' : ''}
        </span>
    );
}

/** Review one verification document (Onboarding v2, phase 5). */
function Document({ request: r, document: doc, fields, rejectReasons, audit, documents }) {
    const form = useForm({
        fields: Object.fromEntries(fields.map((f) => [f.name, f.value])),
        expires_on: doc.expires_on ?? '',
    });
    const reject = useForm({ reason: '', note: '' });
    const [rejecting, setRejecting] = useState(false);
    const base = [r.id, doc.id];

    const save = (e) => {
        e.preventDefault();
        form.put(route('control.requests.documents.update', base), { preserveScroll: true });
    };

    return (
        <ControlLayout
            title={doc.label}
            breadcrumbs={[
                { label: 'Requests', url: route('control.requests.index') },
                { label: r.facility_name, url: route('control.requests.show', r.id) },
                { label: doc.label, active: true },
            ]}
            actions={<StatusBadge status={doc.status} />}
        >
            <div className="flex flex-wrap gap-2 mb-4">
                {documents.map((d) => (
                    <Link
                        key={d.id}
                        href={route('control.requests.documents.show', [r.id, d.id])}
                        aria-current={d.id === doc.id ? 'page' : undefined}
                        className={d.id === doc.id ? BUTTON_ACCENT_SM : BUTTON_SM}
                    >
                        {d.label}
                        {d.status === 'accepted' && <Icon name="check" className="ml-1" />}
                        {d.status === 'rejected' && <Icon name="xmark" className="ml-1" />}
                    </Link>
                ))}
            </div>

            <div className="tibu-row gap-6">
                <div className="col-span-12 xl:col-span-7">
                    <DashboardPanel title={doc.name} icon="file" headerVariant="section" bodyClassName="p-3">
                        <Viewer document={doc} />
                        <div className="text-sm text-muted mt-2">
                            Uploaded {doc.uploaded}.{doc.read_by ? ` Read with ${doc.read_by}.` : ''}
                        </div>
                    </DashboardPanel>
                </div>

                <div className="col-span-12 xl:col-span-5 flex flex-col gap-4">
                    <DashboardPanel title="Details" icon="list" headerVariant="section" bodyClassName="p-4">
                        {doc.manual && (
                            <Notice tone="info" className="mb-4">
                                Enter these from the document.
                            </Notice>
                        )}
                        {doc.note && (
                            <Notice tone="warning" className="mb-4">
                                {doc.note}
                            </Notice>
                        )}
                        <form onSubmit={save} className="flex flex-col gap-3">
                            {fields.map((f) => (
                                <FormField
                                    key={f.name}
                                    label={f.label}
                                    htmlFor={`field_${f.name}`}
                                    error={form.errors[`fields.${f.name}`]}
                                    className="col-span-12 md:col-span-6"
                                >
                                    <TextInput
                                        id={`field_${f.name}`}
                                        value={form.data.fields[f.name] ?? ''}
                                        onChange={(e) =>
                                            form.setData('fields', { ...form.data.fields, [f.name]: e.target.value })
                                        }
                                        className="w-full"
                                    />
                                    <ConfidenceBadge field={f} />
                                </FormField>
                            ))}
                            <FormField
                                label="Expires on"
                                htmlFor="expires_on"
                                error={form.errors.expires_on}
                                className="col-span-12 md:col-span-6"
                            >
                                <TextInput
                                    id="expires_on"
                                    type="date"
                                    value={form.data.expires_on}
                                    onChange={(e) => form.setData('expires_on', e.target.value)}
                                    className="w-full"
                                />
                            </FormField>
                            <button type="submit" className={BUTTON} disabled={form.processing || !form.isDirty}>
                                Save corrections
                            </button>
                        </form>
                    </DashboardPanel>

                    <DashboardPanel title="Decision" icon="gavel" headerVariant="section" bodyClassName="p-4">
                        {doc.reject_reason && (
                            <div className="text-sm text-red-700 mb-4">Rejected: {doc.reject_reason}</div>
                        )}
                        <div className="flex gap-2">
                            <button
                                type="button"
                                className={BUTTON_ACCENT}
                                onClick={() =>
                                    router.post(
                                        route('control.requests.documents.accept', base),
                                        {},
                                        { preserveScroll: true },
                                    )
                                }
                                disabled={form.isDirty}
                                title={form.isDirty ? 'Save your corrections first' : undefined}
                            >
                                <Icon name="check" className="mr-2" />
                                Accept
                            </button>
                            <button type="button" className={BUTTON_DANGER} onClick={() => setRejecting(!rejecting)}>
                                Reject…
                            </button>
                        </div>
                        {rejecting && (
                            <form
                                className="mt-4 flex flex-col gap-2"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    reject.post(route('control.requests.documents.reject', base), {
                                        preserveScroll: true,
                                        onSuccess: () => setRejecting(false),
                                    });
                                }}
                            >
                                <FormSelect
                                    placeholder={null}
                                    aria-label="Reason"
                                    value={reject.data.reason}
                                    onChange={(e) => reject.setData('reason', e.target.value)}
                                    required
                                >
                                    <option value="">Choose a reason</option>
                                    {Object.entries(rejectReasons).map(([key, text]) => (
                                        <option key={key} value={key}>
                                            {text}
                                        </option>
                                    ))}
                                </FormSelect>
                                <TextArea
                                    rows={2}
                                    aria-label="Note for the facility"
                                    placeholder="Note for the facility (optional unless “Something else”)"
                                    value={reject.data.note}
                                    onChange={(e) => reject.setData('note', e.target.value)}
                                />
                                {(reject.errors.reason || reject.errors.note) && (
                                    <div className="text-sm text-red-700">
                                        {reject.errors.reason || reject.errors.note}
                                    </div>
                                )}
                                <button type="submit" className={BUTTON_DANGER} disabled={reject.processing}>
                                    Reject document
                                </button>
                            </form>
                        )}
                    </DashboardPanel>

                    {audit.length > 0 && (
                        <DashboardPanel
                            title="History"
                            icon="clock-rotate-left"
                            headerVariant="section"
                            bodyClassName="p-4"
                        >
                            <ul className="text-sm mb-0">
                                {audit.map((a) => (
                                    <li key={a.id} className="mb-2">
                                        <span className="text-muted">{a.when}</span> · {a.by}:{' '}
                                        {a.action === 'field_edited' ? (
                                            <>
                                                {a.field} “{a.old || '—'}” → “{a.new || '—'}”
                                            </>
                                        ) : (
                                            a.action.replaceAll('_', ' ')
                                        )}
                                        {a.note && <span className="text-muted"> ({a.note})</span>}
                                    </li>
                                ))}
                            </ul>
                        </DashboardPanel>
                    )}
                </div>
            </div>
        </ControlLayout>
    );
}

Document.layout = ControlLayout.persistent;

export default Document;
