import { PatientIdLabel } from '@/Ui/PatientTableCell';
import { formatDateOnly } from '@/Utils/dateUtils';
import PrintLayout, { MUTED, PRINT_LABEL, PrintSignatures } from '@/Layouts/PrintLayout';
import Icon from '@/Ui/Icon';

export default function Print({ request, clinic_address, clinic_phone }) {
    const hasTemplate =
        request.test_type?.template &&
        Array.isArray(request.test_type.template) &&
        request.test_type.template.length > 0;
    const results = request.results || {};

    return (
        <PrintLayout
            title="Laboratory Report"
            reference={`REF: LAB-${request.request_id}`}
            contact={{ address: clinic_address, phone: clinic_phone }}
            footer="This is a computer-generated medical report. Electronic signatures are valid and binding."
        >
            <div className="mb-8 grid grid-cols-2 overflow-hidden rounded-xl border border-line">
                <div className="border-r border-line bg-tint p-5">
                    <h2 className={`${PRINT_LABEL} mb-3`}>Patient</h2>
                    <div className="mb-1 text-lg font-bold">
                        {request.patient?.user?.first_name} {request.patient?.user?.last_name}
                    </div>
                    <PatientIdLabel id={request.patient_id} variant="print" />
                    <div className={MUTED}>
                        Gender: {request.patient?.gender || request.patient?.user?.gender || 'N/A'} | Age:{' '}
                        {request.patient?.age ?? 'N/A'}
                    </div>
                </div>
                <div className="p-5">
                    <h2 className={`${PRINT_LABEL} mb-3`}>Request</h2>
                    <dl className="grid grid-cols-2 gap-y-2 text-[0.9em]">
                        <dt className="text-muted">Requested by</dt>
                        <dd className="text-right font-bold">Dr. {request.doctor?.user?.last_name || 'System'}</dd>
                        <dt className="text-muted">Requested on</dt>
                        <dd className="text-right font-bold">{formatDateOnly(request.created_at)}</dd>
                        <dt className="text-muted">Reported on</dt>
                        <dd className="text-right font-bold">{formatDateOnly(new Date())}</dd>
                    </dl>
                </div>
            </div>

            <section className="mb-8">
                <h2 className="mb-4 border-b border-line pb-2 text-base font-bold">
                    <Icon name="microscope" className="mr-2 text-accent" />
                    Investigation: {request.test_type?.test_name}
                </h2>

                {hasTemplate ? (
                    <table>
                        <thead>
                            <tr>
                                <th>Parameter</th>
                                <th>Result</th>
                                <th>Unit</th>
                                <th>Reference range</th>
                            </tr>
                        </thead>
                        <tbody>
                            {request.test_type.template.map((item, idx) => (
                                <tr key={idx}>
                                    <td className="font-bold">{item.label}</td>
                                    <td className="font-bold text-accent-strong">
                                        {results.lab_results?.[item.label] || '—'}
                                    </td>
                                    <td>{item.unit || '—'}</td>
                                    <td className={MUTED}>{item.normalRange || '—'}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                ) : (
                    <div className="mb-4 rounded-xl border border-line bg-tint p-5">
                        <h3 className={`${PRINT_LABEL} mb-2`}>Findings</h3>
                        <div className="whitespace-pre-wrap leading-relaxed">
                            {results.lab_results || 'No quantitative results recorded.'}
                        </div>
                    </div>
                )}
            </section>

            <div className="mb-8 grid grid-cols-2 gap-5">
                <div className="rounded-xl border border-line p-5">
                    <h3 className={`${PRINT_LABEL} mb-3 border-b border-line pb-2`}>Clinical observations</h3>
                    <div className="text-[0.9em] italic leading-relaxed text-body">
                        {results.observations || 'No specific clinical observations noted.'}
                    </div>
                </div>
                <div className="rounded-xl border border-accent/30 bg-accent/5 p-5">
                    <h3 className={`${PRINT_LABEL} mb-3 border-b border-accent/30 pb-2 !text-accent-strong`}>
                        Conclusion
                    </h3>
                    <div className="font-bold leading-relaxed text-accent-strong">
                        {results.conclusions || 'No final conclusion recorded.'}
                    </div>
                </div>
            </div>

            <PrintSignatures labels={['Laboratory Technician Signature', 'Clinical Director Approval']} />
        </PrintLayout>
    );
}
