import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link } from '@inertiajs/react';
import { PatientIdLabel } from '@/Ui/PatientTableCell';
import { formatDateTime, formatDateOnly } from '@/Utils/dateUtils';
import { tenantFileUrl } from '@/Utils/imageUtils';
import { useState } from 'react';
import InfoModal from '@/Ui/InfoModal';
import StatusBadge from '@/Ui/StatusBadge';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import Tag from '@/Ui/Tag';
import DashboardCardHeader from '@/Ui/DashboardCardHeader';
import { BUTTON_ACCENT_SM, BUTTON_BLOCK, BUTTON_SM } from '@/Ui/Buttons';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

export default function View({ consultation, auth }) {
    // Helpers to safely display JSON or text data
    const safeText = (text) => text || 'N/A';
    const safeObj = (obj, key) => (obj && obj[key] ? obj[key] : 'N/A');

    const [selectedLabRequest, setSelectedLabRequest] = useState(null);

    const getLabResultTabs = (lab) => {
        if (!lab) return [];
        const tabs = [];
        const results = typeof lab.results === 'string' ? JSON.parse(lab.results) : lab.results || {};

        if (results.quantitative && results.quantitative.length > 0) {
            tabs.push({
                id: 'quantitative',
                label: 'Quantitative Results',
                icon: 'list-ol',
                content: (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm align-middle">
                            <thead className="bg-tint">
                                <tr>
                                    <th className="px-6 py-4 text-xs font-semibold text-muted border-0">Parameter</th>
                                    <th className="px-6 py-4 text-xs font-semibold text-muted border-0">Result</th>
                                    <th className="px-6 py-4 text-xs font-semibold text-muted border-0">Unit</th>
                                    <th className="px-6 py-4 text-xs font-semibold text-muted border-0">Range</th>
                                    <th className="px-6 py-4 text-xs font-semibold text-muted border-0">Status</th>
                                </tr>
                            </thead>
                            <tbody className="border-0">
                                {results.quantitative.map((r, idx) => (
                                    <tr key={idx} className="border-b border-tone-100">
                                        <td className="px-6 py-4 font-semibold text-ink">{r.label}</td>
                                        <td className="px-6 py-4 font-semibold text-lg text-accent">{r.value}</td>
                                        <td className="px-6 py-4 text-muted text-sm">{r.unit || '-'}</td>
                                        <td className="px-6 py-4 text-muted font-mono text-xs">
                                            {r.normalRange || '-'}
                                        </td>
                                        <td className="px-6 py-4">
                                            {r.isAbnormal ? (
                                                <Tag tone="danger">
                                                    <Icon name="exclamation-triangle" className="mr-1" />
                                                    Abnormal
                                                </Tag>
                                            ) : (
                                                <Tag tone="success">
                                                    <Icon name="check" className="mr-1" />
                                                    Normal
                                                </Tag>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ),
            });
        }

        if (results.observations) {
            tabs.push({
                id: 'observations',
                label: 'Observations',
                icon: 'eye',
                content: (
                    <div>
                        <div className="p-12 bg-tint rounded-2xl border border-tone-100">
                            <h6 className="text-xs font-semibold text-accent mb-6">Qualitative Findings</h6>
                            <div className="text-ink leading-relaxed font-medium" style={{ whiteSpace: 'pre-wrap' }}>
                                {results.observations}
                            </div>
                        </div>
                    </div>
                ),
            });
        }

        if (results.conclusion) {
            tabs.push({
                id: 'conclusion',
                label: 'Conclusion',
                icon: 'user-md',
                content: (
                    <div>
                        <div className="p-12 bg-accent/10 rounded-2xl border border-tone-100 border-accent/20">
                            <h6 className="text-xs font-semibold text-accent mb-6">Certified Conclusion</h6>
                            <div
                                className="text-accent-dark font-semibold leading-relaxed"
                                style={{ whiteSpace: 'pre-wrap' }}
                            >
                                {results.conclusion}
                            </div>
                        </div>
                    </div>
                ),
            });
        }

        if (results.attachments && results.attachments.length > 0) {
            tabs.push({
                id: 'attachments',
                label: 'Evidence',
                icon: 'paperclip',
                content: (
                    <div>
                        <div className="tibu-row gap-4">
                            {results.attachments.map((file, idx) => (
                                <div key={idx} className="col-span-12 sm:col-span-6">
                                    <a
                                        href={tenantFileUrl(file.path)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="tibu-card h-full p-4"
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className="flex h-10 w-10 items-center justify-center bg-tint rounded-xl">
                                                {file.type.startsWith('image') ? (
                                                    <Icon name="file-image" className="text-lg text-accent" />
                                                ) : (
                                                    <Icon name="file-pdf" className="text-lg text-red-700" />
                                                )}
                                            </div>
                                            <div className="overflow-hidden">
                                                <h6
                                                    className="truncate mb-0 font-semibold text-sm text-ink"
                                                    title={file.name}
                                                >
                                                    {file.name}
                                                </h6>
                                                <div className="text-xs text-muted font-semibold">
                                                    {(file.size / 1024).toFixed(1)} KB
                                                </div>
                                            </div>
                                        </div>
                                    </a>
                                </div>
                            ))}
                        </div>
                    </div>
                ),
            });
        }

        tabs.push({
            id: 'metadata',
            label: 'Info',
            icon: 'info-circle',
            content: (
                <div className="space-y-6">
                    <div className="p-6 rounded-2xl bg-sky-50 border border-tone-100 border-sky-100">
                        <div className="tibu-row gap-6">
                            <div className="col-span-6">
                                <div className="text-xs text-sky-600 font-semibold mb-1">Investigation</div>
                                <div className="font-semibold text-sky-900">{lab.test_type?.test_name}</div>
                            </div>
                            <div className="col-span-6">
                                <div className="text-xs text-sky-600 font-semibold mb-1">Category</div>
                                <div className="font-semibold text-sky-900">{lab.test_type?.category || 'LAB'}</div>
                            </div>
                        </div>
                    </div>
                    <div className="space-y-3 px-2">
                        <div className="flex justify-between border-b border-tone-100 pb-2">
                            <span className="text-xs font-semibold text-muted">Status</span>
                            <StatusBadge status={lab.status || 'completed'} />
                        </div>
                        <div className="flex justify-between border-b border-tone-100 pb-2">
                            <span className="text-xs font-semibold text-muted">Certified On</span>
                            <span className="font-semibold text-ink text-sm">
                                {lab.completed_at ? formatDateTime(lab.completed_at) : 'N/A'}
                            </span>
                        </div>
                        <div className="flex justify-between border-b border-tone-100 pb-2">
                            <span className="text-xs font-semibold text-muted">Performed By</span>
                            <span className="font-semibold text-ink text-sm">
                                {lab.assignedToUser
                                    ? `${lab.assignedToUser.first_name} ${lab.assignedToUser.last_name}`
                                    : 'Laboratory Staff'}
                            </span>
                        </div>
                    </div>
                </div>
            ),
        });

        return tabs;
    };

    return (
        <AuthenticatedLayout
            headerTitle="Clinical Narrative"
            breadcrumbs={[
                { label: 'Consultations', url: route('consultations.index') },
                { label: `Record #${consultation.consultation_id}`, active: true },
            ]}
        >
            <Head title={`Consultation - ${consultation.patient.user.first_name}`} />

            <div>
                <div className="tibu-row gap-6">
                    {/* Left Column: Patient & Basic Info */}
                    <div className="col-span-12 lg:col-span-4 2xl:col-span-3">
                        <div className="tibu-card mb-6 text-center overflow-hidden">
                            <div className="bg-accent px-4 py-8">
                                <div className="flex h-16 w-16 items-center justify-center mx-auto mb-4 bg-surface text-accent font-semibold rounded-full text-3xl">
                                    {consultation.patient.user.first_name.charAt(0)}
                                </div>
                                <h5 className="mb-1 text-white font-semibold">
                                    {consultation.patient.user.first_name} {consultation.patient.user.last_name}
                                </h5>
                                <PatientIdLabel
                                    id={consultation.patient_id}
                                    variant="pat-id"
                                    className="text-xs font-semibold text-white"
                                />
                            </div>
                            <div className="p-6 text-left">
                                <div className="space-y-4">
                                    <div className="flex justify-between items-center border-b border-tone-100 pb-2">
                                        <span className="text-xs font-semibold text-muted">Visit Date</span>
                                        <span className="font-semibold text-ink text-sm">
                                            {formatDateTime(consultation.consultation_date)}
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-center border-b border-tone-100 pb-2">
                                        <span className="text-xs font-semibold text-muted">Physician</span>
                                        <span className="font-semibold text-ink text-sm">
                                            Dr. {consultation.doctor.user.last_name}
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <span className="text-xs font-semibold text-muted">Status</span>
                                        <StatusBadge status={consultation.consultation_status || 'in_progress'} />
                                    </div>
                                    {consultation.consultation_type === 'telehealth' && (
                                        <div className="flex justify-between items-center border-t border-tone-100 pt-2 mt-2">
                                            <span className="text-xs font-semibold text-muted">
                                                <Icon name="video" className="text-sky-700 mr-1" />
                                                Telehealth
                                            </span>
                                            <a
                                                href={consultation.meeting_link || '#'}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className={BUTTON_SM}
                                            >
                                                Join meeting
                                            </a>
                                        </div>
                                    )}
                                </div>
                                <div className="mt-6 grid">
                                    <Link
                                        href={route('patients.show', consultation.patient_id)}
                                        className={BUTTON_BLOCK}
                                    >
                                        View patient profile
                                    </Link>
                                </div>
                            </div>
                        </div>

                        {/* Vital Signs Summary */}
                        {consultation.vital_signs && (
                            <div
                                data-nav-section="Physical Vitals"
                                data-nav-icon="heartbeat"
                                className="tibu-card mb-6"
                            >
                                <DashboardCardHeader title="Physical Vitals" icon="heartbeat" />
                                <div className="p-6 pt-0">
                                    <div className="tibu-row gap-4 text-center">
                                        <div className="col-span-6">
                                            <div className="p-4 rounded-2xl bg-tint border border-tone-100">
                                                <div className="text-xs text-muted font-semibold mb-1">BP</div>
                                                <div className="font-semibold text-ink">
                                                    {safeObj(consultation.vital_signs, 'blood_pressure')}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="col-span-6">
                                            <div className="p-4 rounded-2xl bg-tint border border-tone-100">
                                                <div className="text-xs text-muted font-semibold mb-1">HR</div>
                                                <div className="font-semibold text-ink">
                                                    {safeObj(consultation.vital_signs, 'heart_rate')}{' '}
                                                    <span className="text-xs">bpm</span>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="col-span-6">
                                            <div className="p-4 rounded-2xl bg-tint border border-tone-100">
                                                <div className="text-xs text-muted font-semibold mb-1">Temp</div>
                                                <div className="font-semibold text-ink">
                                                    {safeObj(consultation.vital_signs, 'temperature')}{' '}
                                                    <span className="text-xs">°C</span>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="col-span-6">
                                            <div className="p-4 rounded-2xl bg-tint border border-tone-100">
                                                <div className="text-xs text-muted font-semibold mb-1">SpO2</div>
                                                <div className="font-semibold text-ink">
                                                    {safeObj(consultation.vital_signs, 'oxygen_saturation')}{' '}
                                                    <span className="text-xs">%</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Right Column: Detailed Records */}
                    <div className="col-span-12 lg:col-span-8 2xl:col-span-9">
                        {['doctor', 'admin', 'nurse', 'lab_technician', 'receptionist'].includes(auth.user.role) ? (
                            <div className="space-y-6">
                                {['doctor', 'admin'].includes(auth.user.role) && (
                                    <>
                                        {/* 1. Complaints */}
                                        <div
                                            data-nav-section="Initial Assessment"
                                            data-nav-icon="clipboard-list"
                                            className="tibu-card"
                                        >
                                            <DashboardCardHeader
                                                title="Initial Assessment"
                                                actions={
                                                    auth.user.role === 'doctor' &&
                                                    consultation.consultation_status !== 'cancelled' && (
                                                        <Link
                                                            href={route(
                                                                'consultations.edit',
                                                                consultation.consultation_id,
                                                            )}
                                                            className={BUTTON_SM}
                                                        >
                                                            <Icon name="pen" className="mr-1" />
                                                            Edit record
                                                        </Link>
                                                    )
                                                }
                                            />
                                            <div className="p-12 pt-0">
                                                <div className="p-6 bg-tint rounded-2xl border-l-4 border-accent mb-12">
                                                    <div className="text-xs font-semibold text-accent mb-4">
                                                        Chief Complaint
                                                    </div>
                                                    <p className="text-lg font-semibold text-ink mb-0">
                                                        {consultation.chief_complaint}
                                                    </p>
                                                </div>

                                                <div>
                                                    <h6 className="text-xs font-semibold text-muted mb-6 border-b border-tone-100 pb-2">
                                                        History of Present Illness
                                                    </h6>
                                                    <p className="text-body leading-relaxed font-medium">
                                                        {safeText(consultation.history_present_illness)}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        {/* 2. Histories Grid */}
                                        <div className="tibu-row gap-6">
                                            <div className="col-span-12 md:col-span-6">
                                                <div className="tibu-card h-full">
                                                    <div className="p-12">
                                                        <h6 className="text-xs font-semibold text-accent mb-12 flex items-center">
                                                            <div className="flex h-8 w-8 items-center justify-center bg-accent/10 text-accent rounded-lg mr-4">
                                                                <Icon name="notes-medical" />
                                                            </div>
                                                            Clinical Background
                                                        </h6>
                                                        <div className="mb-6">
                                                            <div className="text-xs text-muted font-semibold mb-2">
                                                                Past Medical
                                                            </div>
                                                            <p className="text-sm text-ink font-semibold">
                                                                {safeText(consultation.past_medical_history)}
                                                            </p>
                                                        </div>
                                                        <div>
                                                            <div className="text-xs text-muted font-semibold mb-2">
                                                                Surgical History
                                                            </div>
                                                            <p className="text-sm text-ink font-semibold">
                                                                {safeText(consultation.surgical_history)}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="col-span-12 md:col-span-6">
                                                <div className="tibu-card h-full">
                                                    <div className="p-12">
                                                        <h6 className="text-xs font-semibold text-accent mb-12 flex items-center">
                                                            <div className="flex h-8 w-8 items-center justify-center bg-accent/10 text-accent rounded-lg mr-4">
                                                                <Icon name="users" />
                                                            </div>
                                                            Social & Family
                                                        </h6>
                                                        <div className="mb-6">
                                                            <div className="text-xs text-muted font-semibold mb-2">
                                                                Family Pedigree
                                                            </div>
                                                            <p className="text-sm text-ink font-semibold">
                                                                {safeText(consultation.family_history)}
                                                            </p>
                                                        </div>
                                                        <div>
                                                            <div className="text-xs text-muted font-semibold mb-2">
                                                                Social & Environmental
                                                            </div>
                                                            <p className="text-sm text-ink font-semibold">
                                                                {safeText(consultation.social_history)}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* 3. Gynaecological & Obstetric */}
                                        <div
                                            data-nav-section="Reproductive Health Narrative"
                                            data-nav-icon="venus"
                                            className="tibu-card overflow-hidden"
                                        >
                                            <DashboardCardHeader title="Reproductive Health Narrative" icon="venus" />
                                            <div className="p-12">
                                                <div className="tibu-row gap-x-4 gap-y-8 md:gap-x-8">
                                                    <div className="col-span-12 md:col-span-6 border-r border-tone-100">
                                                        <h6 className="text-xs font-semibold text-accent mb-6">
                                                            Gynaecological Profile
                                                        </h6>
                                                        <div className="space-y-3">
                                                            <div className="flex justify-between">
                                                                <span className="text-sm text-muted">LMP:</span>
                                                                <span className="text-sm font-semibold text-ink">
                                                                    {safeObj(
                                                                        consultation.menstrual_history,
                                                                        'last_period_date',
                                                                    )}
                                                                </span>
                                                            </div>
                                                            <div className="flex justify-between">
                                                                <span className="text-sm text-muted">Cycle:</span>
                                                                <span className="text-sm font-semibold text-ink">
                                                                    {safeObj(
                                                                        consultation.menstrual_history,
                                                                        'regularity',
                                                                    )}
                                                                    ,{' '}
                                                                    {safeObj(
                                                                        consultation.menstrual_history,
                                                                        'flow_duration',
                                                                    )}{' '}
                                                                    days
                                                                </span>
                                                            </div>
                                                            <div className="flex justify-between">
                                                                <span className="text-sm text-muted">Pap Smear:</span>
                                                                <span className="text-sm font-semibold text-ink">
                                                                    {safeText(consultation.cervical_screening)}
                                                                </span>
                                                            </div>
                                                            <div className="flex justify-between">
                                                                <span className="text-sm text-muted">
                                                                    Contraception:
                                                                </span>
                                                                <span className="text-sm font-semibold text-ink">
                                                                    {safeText(consultation.contraceptive_history)}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="col-span-12 md:col-span-6">
                                                        <h6 className="text-xs font-semibold text-accent mb-6">
                                                            Obstetric History
                                                        </h6>
                                                        <div className="tibu-row gap-x-6 mb-6">
                                                            <div className="col-span-6">
                                                                <div className="text-xs text-muted mb-1">Parity</div>
                                                                <div className="font-semibold text-ink">
                                                                    {safeText(consultation.parity)}
                                                                </div>
                                                            </div>
                                                            <div className="col-span-6">
                                                                <div className="text-xs text-muted mb-1">
                                                                    Current Status
                                                                </div>
                                                                <div className="font-semibold text-ink">
                                                                    {safeText(consultation.current_pregnancy)}
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {consultation.obstetric_history && (
                                                            <div className="mb-6">
                                                                <div className="text-xs text-muted mb-1">
                                                                    Obstetric History Notes
                                                                </div>
                                                                <div className="font-medium text-ink bg-tint p-4 rounded-2xl">
                                                                    {consultation.obstetric_history}
                                                                </div>
                                                            </div>
                                                        )}

                                                        {consultation.past_obstetric?.length > 0 ? (
                                                            <div className="overflow-x-auto rounded-2xl border border-tone-100 overflow-hidden">
                                                                <table className="w-full align-middle mb-0 text-xs">
                                                                    <thead className="bg-tint">
                                                                        <tr>
                                                                            <th className="px-4 py-2 font-semibold border-0">
                                                                                YEAR
                                                                            </th>
                                                                            <th className="px-4 py-2 font-semibold border-0">
                                                                                MODE
                                                                            </th>
                                                                            <th className="px-4 py-2 font-semibold border-0">
                                                                                Outcome
                                                                            </th>
                                                                        </tr>
                                                                    </thead>
                                                                    <tbody className="border-0">
                                                                        {consultation.past_obstetric.map((rec, i) => (
                                                                            <tr
                                                                                key={i}
                                                                                className="border-b border-tone-100"
                                                                            >
                                                                                <td className="px-4 py-2 font-semibold">
                                                                                    {rec.year}
                                                                                </td>
                                                                                <td className="px-4 py-2 text-muted">
                                                                                    {rec.mode_of_delivery}
                                                                                </td>
                                                                                <td className="px-4 py-2 font-semibold text-ink">
                                                                                    {rec.outcome}
                                                                                </td>
                                                                            </tr>
                                                                        ))}
                                                                    </tbody>
                                                                </table>
                                                            </div>
                                                        ) : (
                                                            <div className="p-6 bg-tint rounded-2xl text-center">
                                                                <p className="text-muted text-xs font-semibold mb-0">
                                                                    No past pregnancy records found.
                                                                </p>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* 4. Review of Systems */}
                                        <div
                                            data-nav-section="Review of Systems"
                                            data-nav-icon="list"
                                            className="tibu-card mb-6"
                                        >
                                            <DashboardCardHeader title="Review of Systems" />
                                            <div className="p-12 pt-0">
                                                <p className="text-sm text-ink font-semibold">
                                                    {safeText(consultation.review_of_systems)}
                                                </p>
                                            </div>
                                        </div>

                                        {/* 5. Examination */}
                                        <div
                                            data-nav-section="Physical Examination Findings"
                                            data-nav-icon="stethoscope"
                                            className="tibu-card"
                                        >
                                            <DashboardCardHeader title="Physical Examination Findings" />
                                            <div className="p-12 pt-0">
                                                <div className="tibu-row gap-x-4 gap-y-8 md:gap-x-8">
                                                    <div className="col-span-12 md:col-span-6">
                                                        <div className="text-xs text-muted font-semibold mb-4">
                                                            General Systems
                                                        </div>
                                                        <p className="text-sm text-ink font-semibold">
                                                            {safeText(consultation.general_examination)}
                                                        </p>
                                                    </div>
                                                    <div className="col-span-12 md:col-span-6">
                                                        <div className="text-xs text-muted font-semibold mb-4">
                                                            Targeted Systems
                                                        </div>
                                                        <p className="text-sm text-ink font-semibold">
                                                            {safeText(consultation.systems_examination)}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </>
                                )}

                                {/* 5. Diagnosis & Plan */}
                                <div
                                    data-nav-section="Diagnosis & Management Protocol"
                                    data-nav-icon="notes-medical"
                                    className="tibu-card border-l-4 border-emerald-500 overflow-hidden"
                                >
                                    <DashboardCardHeader
                                        title="Diagnosis & Management Protocol"
                                        variant="subtle-success"
                                    />
                                    <div className="p-12">
                                        {['doctor', 'admin'].includes(auth.user.role) && (
                                            <div className="mb-12">
                                                <div className="text-xs font-semibold text-emerald-700 mb-4">
                                                    Clinical Impression
                                                </div>
                                                <h4 className="font-semibold text-ink">{consultation.diagnosis}</h4>
                                            </div>
                                        )}

                                        <div className="tibu-row gap-x-4 gap-y-8 md:gap-x-8">
                                            <div className="col-span-12 md:col-span-6">
                                                <h6 className="text-xs font-semibold text-muted mb-6 border-b border-tone-100 pb-2">
                                                    Treatment Strategy
                                                </h6>
                                                <div className="p-6 bg-tint rounded-2xl border border-tone-100 leading-relaxed text-sm font-medium">
                                                    {safeText(consultation.treatment_plan)}
                                                </div>
                                            </div>
                                            <div className="col-span-12 md:col-span-6">
                                                <h6 className="text-xs font-semibold text-muted mb-6 border-b border-tone-100 pb-2">
                                                    Clinical Instructions
                                                </h6>
                                                <div className="space-y-4 px-2">
                                                    <div>
                                                        <div className="text-xs font-semibold text-emerald-700 mb-1">
                                                            Follow-up
                                                        </div>
                                                        <p className="text-sm font-semibold text-ink">
                                                            {safeText(consultation.follow_up_instructions)}
                                                        </p>
                                                        {['admin', 'doctor', 'nurse'].includes(auth.user.role) && (
                                                            <Link
                                                                href={route('follow-ups.create', {
                                                                    consultation_id: consultation.consultation_id,
                                                                })}
                                                                className={cx(BUTTON_ACCENT_SM, 'mt-2')}
                                                            >
                                                                <Icon name="calendar-plus" className="mr-1" /> Schedule
                                                                Follow-up
                                                            </Link>
                                                        )}
                                                    </div>
                                                    {consultation.follow_ups?.length > 0 && (
                                                        <div className="mt-2">
                                                            <div className="text-xs font-semibold text-muted mb-2">
                                                                Scheduled
                                                            </div>
                                                            <ul className="mb-0">
                                                                {consultation.follow_ups.map((fu) => (
                                                                    <li
                                                                        key={fu.follow_up_id}
                                                                        className="flex justify-between items-center py-1 border-b border-tone-100"
                                                                    >
                                                                        <Link
                                                                            href={route(
                                                                                'follow-ups.show',
                                                                                fu.follow_up_id,
                                                                            )}
                                                                            className="text-sm font-semibold text-accent no-underline"
                                                                        >
                                                                            {fu.follow_up_date}
                                                                        </Link>
                                                                        <StatusBadge status={fu.status} />
                                                                    </li>
                                                                ))}
                                                            </ul>
                                                        </div>
                                                    )}
                                                    <div>
                                                        <div className="text-xs font-semibold text-amber-700 mb-1">
                                                            Internal Notes
                                                        </div>
                                                        <p className="text-sm text-muted font-medium italic">
                                                            {safeText(consultation.notes)}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* 6. Services & Diagnostics */}
                                <div
                                    data-nav-section="Investigation & Pharmacy Registry"
                                    data-nav-icon="microscope"
                                    className="tibu-card mt-6"
                                >
                                    <DashboardCardHeader title="Investigation & Pharmacy Registry" icon="microscope" />
                                    <div className="p-12 pt-0">
                                        <div className="tibu-row gap-x-4 gap-y-8 md:gap-x-8">
                                            {/* Laboratory Tests */}
                                            <div className="col-span-12 lg:col-span-4 border-r border-tone-100">
                                                <h6 className="text-xs font-semibold text-muted mb-6">
                                                    Laboratory Requests
                                                </h6>
                                                {!consultation.lab_test_requests ||
                                                consultation.lab_test_requests.length === 0 ? (
                                                    <p className="text-muted text-xs italic font-semibold">
                                                        No laboratory tests ordered.
                                                    </p>
                                                ) : (
                                                    <div className="flex flex-wrap gap-2">
                                                        {consultation.lab_test_requests.map((lab) => (
                                                            <button
                                                                type="button"
                                                                key={lab.request_id}
                                                                onClick={() =>
                                                                    lab.status === 'completed'
                                                                        ? setSelectedLabRequest(lab)
                                                                        : null
                                                                }
                                                                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold border border-tone-100 px-4 py-2 gap-2 truncate ${lab.status === 'completed' ? 'bg-emerald-50 text-emerald-700 border-emerald-100 cursor-pointer' : 'bg-amber-50 text-warning-emphasis border-amber-100 cursor-default'}`}
                                                                style={{ maxWidth: '100%' }}
                                                                title={
                                                                    lab.status === 'completed'
                                                                        ? 'Click to view results'
                                                                        : 'Results pending'
                                                                }
                                                            >
                                                                <Icon
                                                                    name={
                                                                        lab.status === 'completed'
                                                                            ? 'check-double'
                                                                            : 'clock'
                                                                    }
                                                                    className="shrink-0"
                                                                />
                                                                <span className="truncate font-semibold text-xs">
                                                                    {lab.test_type?.test_name || 'Lab Test'}
                                                                </span>
                                                                {lab.status === 'completed' && (
                                                                    <Icon
                                                                        name="external-link-alt"
                                                                        className="ml-1 shrink-0 text-xs"
                                                                    />
                                                                )}
                                                            </button>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>

                                            {/* Services & Procedures */}
                                            <div className="col-span-12 lg:col-span-4 border-r border-tone-100">
                                                <h6 className="text-xs font-semibold text-muted mb-6">
                                                    Billed Services
                                                </h6>
                                                {!consultation.invoices || consultation.invoices.length === 0 ? (
                                                    <p className="text-muted text-xs italic font-semibold">
                                                        No services billed in this visit.
                                                    </p>
                                                ) : (
                                                    <div className="space-y-3">
                                                        {consultation.invoices
                                                            .flatMap((inv) => inv.items || [])
                                                            .filter((item) =>
                                                                ['service', 'procedure'].includes(item.item_type),
                                                            )
                                                            .map((item) => (
                                                                <div
                                                                    key={item.item_id}
                                                                    className="p-4 rounded-xl bg-tint border border-tone-100"
                                                                >
                                                                    <div className="font-semibold text-ink text-sm truncate">
                                                                        {item.description}
                                                                    </div>
                                                                    <div className="text-xs text-muted font-semibold">
                                                                        {item.item_type}
                                                                    </div>
                                                                </div>
                                                            ))}
                                                    </div>
                                                )}
                                            </div>

                                            {/* Prescriptions */}
                                            <div className="col-span-12 lg:col-span-4">
                                                <h6 className="text-xs font-semibold text-muted mb-6">
                                                    Pharmacy Registry
                                                </h6>
                                                {!consultation.prescriptions ||
                                                consultation.prescriptions.length === 0 ? (
                                                    <p className="text-muted text-xs italic font-semibold">
                                                        No medications prescribed.
                                                    </p>
                                                ) : (
                                                    <div className="space-y-3">
                                                        {consultation.prescriptions
                                                            .flatMap((rx) =>
                                                                (rx.items || []).map((item) => ({
                                                                    ...item,
                                                                    rxStatus: rx.status,
                                                                })),
                                                            )
                                                            .map((item) => (
                                                                <div
                                                                    key={item.item_id}
                                                                    className="p-4 rounded-xl bg-surface border border-tone-100 flex justify-between items-center gap-2"
                                                                >
                                                                    <div className="overflow-hidden">
                                                                        <div className="font-semibold text-ink text-sm truncate">
                                                                            {item.medication?.medication_name || 'MED'}{' '}
                                                                            {item.medication?.strength}
                                                                        </div>
                                                                        <div className="text-xs text-muted font-medium truncate">
                                                                            {item.dosage} | {item.frequency} |{' '}
                                                                            {item.duration}
                                                                        </div>
                                                                    </div>
                                                                    <span
                                                                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold shrink-0 ${item.rxStatus === 'dispensed' ? 'bg-emerald-600 text-white' : 'bg-amber-400 text-ink'}`}
                                                                    >
                                                                        {item.rxStatus}
                                                                    </span>
                                                                </div>
                                                            ))}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="tibu-card mb-6 border-l-4 border-sky-500 overflow-hidden">
                                <div className="p-12 text-center py-16">
                                    <div
                                        className="bg-sky-50 text-sky-700 p-12 rounded-full inline-flex items-center justify-center mb-12 border border-tone-100 border-sky-100"
                                        style={{ width: '120px', height: '120px' }}
                                    >
                                        <Icon name="user-shield" className="text-3xl" />
                                    </div>
                                    <h4 className="font-semibold text-ink mb-4">Clinical records restricted</h4>
                                    <p className="text-muted font-medium mx-auto" style={{ maxWidth: '500px' }}>
                                        Access to detailed clinical logs, examinations, and diagnostic plans is
                                        restricted to clinical personnel and authorized staff. If you require copies of
                                        your medical reports, please request them from the reception desk.
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Lab Result Modal */}
            <InfoModal
                show={!!selectedLabRequest}
                onClose={() => setSelectedLabRequest(null)}
                title={selectedLabRequest?.test_type?.test_name || 'Laboratory Analysis'}
                subtitle={`Certified on ${selectedLabRequest?.completed_at ? formatDateOnly(selectedLabRequest.completed_at) : 'Pending verification'}`}
                tabs={getLabResultTabs(selectedLabRequest)}
            />

            <UnifiedToolbar
                actions={[
                    !['patient', 'receptionist', 'lab_technician'].includes(auth.user.role) && {
                        label: 'Print record',
                        icon: 'print',
                        onClick: () =>
                            window.open(route('consultations.print', consultation.consultation_id), '_blank'),
                    },
                    ['doctor', 'admin'].includes(auth.user.role) && {
                        label: 'Add prescription',
                        icon: 'prescription',
                        href: route('prescriptions.create', {
                            patient_id: consultation.patient_id,
                            consultation_id: consultation.consultation_id,
                        }),
                    },
                    ['receptionist', 'admin', 'doctor'].includes(auth.user.role) && {
                        label: 'Generate invoice',
                        icon: 'file-invoice-dollar',
                        href: route('invoices.create', {
                            patient_id: consultation.patient_id,
                            consultation_id: consultation.consultation_id,
                        }),
                        color: 'success',
                    },
                    ['doctor', 'nurse', 'admin'].includes(auth.user.role) && {
                        label: 'Schedule follow-up',
                        icon: 'calendar-check',
                        href: route('follow-ups.create', {
                            consultation_id: consultation.consultation_id,
                        }),
                    },
                    ['receptionist', 'admin', 'doctor'].includes(auth.user.role) && {
                        label: 'Book follow-up visit',
                        icon: 'calendar-plus',
                        href: route('appointments.create', {
                            patient_id: consultation.patient_id,
                            doctor_id: consultation.doctor_id,
                        }),
                        color: 'primary',
                    },
                    ['doctor', 'nurse', 'admin'].includes(auth.user.role) && {
                        label: 'Add lab request',
                        icon: 'flask',
                        href: route('lab.create', {
                            patient_id: consultation.patient_id,
                            consultation_id: consultation.consultation_id,
                        }),
                        color: 'warning',
                    },
                    {
                        label: 'Back to registry',
                        icon: 'layer-group',
                        href: route('consultations.index'),
                        color: 'gray',
                    },
                ].filter(Boolean)}
            />
        </AuthenticatedLayout>
    );
}

View.layout = AuthenticatedLayout.persistent;
