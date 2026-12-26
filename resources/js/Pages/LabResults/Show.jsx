import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router, usePage } from '@inertiajs/react';
import StatusBadge from '@/Ui/StatusBadge';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import { formatDateOnly } from '@/Utils/dateUtils';
import useConfirmAction from '@/Hooks/useConfirmAction';
import Note from '@/Ui/Note';

export default function Show({ request }) {
    const confirmAction = useConfirmAction();
    const { auth } = usePage().props;
    const results = typeof request.results === 'string' ? JSON.parse(request.results || '{}') : request.results || {};

    const handlePrint = () => window.open(route('lab.results.download', request.request_id), '_blank');
    const canShare = ['admin', 'lab_technician', 'nurse'].includes(auth?.user?.role);
    const shareWithRequestingDoctor = async () => {
        if (await confirmAction('Email the requesting doctor a secure link to this result?')) {
            router.post(route('lab.results.share-with-requesting-doctor', request.request_id));
        }
    };

    // Lab/Show saves { lab_results, observations, conclusions, attachments }:
    // lab_results is a value per template parameter, or free text. Older
    // results may carry { quantitative: [...], narrative }.
    const template = request.test_type?.template || [];
    const rows =
        results.quantitative ||
        (results.lab_results && typeof results.lab_results === 'object'
            ? Object.entries(results.lab_results).map(([label, value]) => {
                  const item = template.find((t) => t.label === label) || {};
                  return { label, value, unit: item.unit, normalRange: item.normalRange };
              })
            : []);
    const freeText = typeof results.lab_results === 'string' ? results.lab_results : null;
    const interpretation = results.conclusions || results.narrative || results.comment || results.interpretation;

    const hasData = rows.length > 0 || freeText || results.observations || interpretation;

    const renderQuantitative = () =>
        rows.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-tone-100">
                <table className="w-full text-sm">
                    <thead className="bg-tint text-left text-xs font-semibold text-muted">
                        <tr>
                            <th className="px-4 py-3">Parameter</th>
                            <th className="px-4 py-3">Result</th>
                            <th className="px-4 py-3">Unit</th>
                            <th className="px-4 py-3">Reference</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row, idx) => (
                            <tr key={idx} className="border-t border-tone-100">
                                <td className="px-4 py-3 font-semibold text-ink">{row.label || row.name}</td>
                                <td className="px-4 py-3 font-semibold text-accent">{row.value || '—'}</td>
                                <td className="px-4 py-3 text-muted">{row.unit || '—'}</td>
                                <td className="px-4 py-3 font-mono text-muted">
                                    {row.normalRange || row.reference || '—'}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        );

    return (
        <AuthenticatedLayout
            headerTitle={request.test_type?.test_name || 'Laboratory Result'}
            breadcrumbs={[
                { label: 'Lab Results', url: route('lab.results') },
                { label: request.request_number || `LAB-${request.request_id}`, active: true },
            ]}
        >
            <Head title={`Lab Result - ${request.request_number || request.request_id}`} />

            <div className="tibu-card mb-6 rounded-2xl border-0 shadow-sm">
                <div className="p-6 sm:p-8">
                    <div className="flex justify-between items-start mb-6 flex-wrap gap-3">
                        <div>
                            <div className="text-xs font-semibold text-muted mb-1">Patient</div>
                            <h4 className="font-semibold mb-0">
                                {request.patient?.user?.first_name} {request.patient?.user?.last_name}
                            </h4>
                            <div className="text-muted text-sm mt-1">
                                Requested {request.request_date}
                                {request.completed_at && ` · Completed ${formatDateOnly(request.completed_at)}`}
                            </div>
                        </div>
                        <StatusBadge status={request.status} />
                    </div>

                    {hasData ? (
                        <div className="space-y-4">
                            {renderQuantitative()}
                            {freeText && <Note title="Results">{freeText}</Note>}
                            {(results.observations || interpretation) && (
                                <div className="grid gap-4 md:grid-cols-2">
                                    {results.observations && <Note title="Observations">{results.observations}</Note>}
                                    {interpretation && (
                                        <Note title="Conclusion" className="bg-emerald-50 text-emerald-900">
                                            {interpretation}
                                        </Note>
                                    )}
                                </div>
                            )}
                        </div>
                    ) : (
                        <p className="text-muted">No result data recorded for this request.</p>
                    )}

                    {request.notes && (
                        <div className="mt-6 pt-6 border-t border-tone-100">
                            <h6 className="text-xs font-semibold text-muted">Notes</h6>
                            <p className="mb-0 text-muted">{request.notes}</p>
                        </div>
                    )}
                </div>
            </div>

            <UnifiedToolbar
                actions={[
                    canShare && {
                        label: 'Share with requesting doctor',
                        icon: 'share-nodes',
                        onClick: shareWithRequestingDoctor,
                        color: 'success',
                    },
                    { label: 'Print report', icon: 'print', onClick: handlePrint },
                    { label: 'All results', icon: 'list', href: route('lab.results'), color: 'gray' },
                    { label: 'Full request', icon: 'flask', href: route('lab.show', request.request_id) },
                ].filter(Boolean)}
            />
        </AuthenticatedLayout>
    );
}

Show.layout = AuthenticatedLayout.persistent;
