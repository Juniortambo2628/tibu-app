import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, useForm, router } from '@inertiajs/react';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import { PatientIdLabel } from '@/Ui/PatientTableCell';
import { useEffect, useState } from 'react';
import { formatDateTime } from '@/Utils/dateUtils';

import FacilityName from '@/Components/FacilityName';
import useConfirmAction from '@/Hooks/useConfirmAction';
import Tag from '@/Ui/Tag';
import StatusBadge from '@/Ui/StatusBadge';
import { formatLabel } from '@/Utils/formatUtils';
import DashboardCardHeader from '@/Ui/DashboardCardHeader';
import { BUTTON, BUTTON_ACCENT, BUTTON_ACCENT_SM, BUTTON_SM } from '@/Ui/Buttons';
import TextArea from '@/Ui/TextArea';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

export default function Show({ request, auth }) {
    const confirmAction = useConfirmAction();
    const [activeTemplate, setActiveTemplate] = useState('');
    const [isPrinting, setIsPrinting] = useState(false);

    const isReceptionist = auth.user.role === 'receptionist';
    const isPatient = auth.user.role === 'patient';
    const isAttendingOrAdmin = ['doctor', 'admin'].includes(auth.user.role);

    const { data, setData, post, processing, errors } = useForm({
        status: request.status || 'pending',
        findings: request.findings || '',
        impression: request.impression || '',
        scan_details: request.scan_details || '',
    });

    const storageKey = `radiology_draft_${request.request_id}`;

    // Recover draft if available
    useEffect(() => {
        const savedDraft = localStorage.getItem(storageKey);
        if (savedDraft && !['verified', 'completed'].includes(request.status)) {
            try {
                const parsed = JSON.parse(savedDraft);
                setData((d) => ({
                    ...d,
                    ...parsed,
                }));
            } catch (e) {
                console.error('Failed to recover radiology draft', e);
            }
        }
    }, []);

    // Autosave local draft
    useEffect(() => {
        if (!['verified', 'completed'].includes(request.status)) {
            const timeoutId = setTimeout(() => {
                try {
                    localStorage.setItem(
                        storageKey,
                        JSON.stringify({
                            findings: data.findings,
                            impression: data.impression,
                            scan_details: data.scan_details,
                            timestamp: new Date().getTime(),
                        }),
                    );
                } catch (e) {
                    console.warn('Draft save failed', e);
                }
            }, 1000);
            return () => clearTimeout(timeoutId);
        }
    }, [data.findings, data.impression, data.scan_details]);

    const templates = {
        pelvic_tas: {
            name: 'Pelvic Ultrasound (TAS)',
            findings: `UTERUS: Anteverted, measures 7.8 x 4.2 x 3.6 cm. Myometrial echotexture is homogeneous without focal lesions.\nENDOMETRIUM: Regular, thickness 6.5 mm. No intracavitary fluid or mass.\nRIGHT OVARY: Measures 3.2 x 2.1 cm. Normal follicular distribution. No cystic or solid mass.\nLEFT OVARY: Measures 2.9 x 1.8 cm. Normal architecture and stroma.\nDOUGLAS POUCH: No free fluid visualized in the rectouterine pouch.`,
            impression: `Normal transabdominal pelvic ultrasound scan.`,
        },
        pelvic_tvs: {
            name: 'Pelvic Ultrasound (TVS)',
            findings: `UTERUS: Midpositioned, normal contours, measuring 7.5 x 4.0 x 3.2 cm.\nENDOMETRIUM: Distinct trilaminar appearance, thickness 8.0 mm.\nRIGHT OVARY: Measures 3.0 x 2.0 cm. Normal stromal echogenicity.\nLEFT OVARY: Measures 3.1 x 1.9 cm. Contains a dominant follicle measuring 14 mm.\nCUL-DE-SAC: A trace amount of physiological free fluid noted.`,
            impression: `Physiological pelvic scan with a dominant left ovarian follicle.`,
        },
        ob_dating: {
            name: 'Obstetric (Dating/Early)',
            findings: `GESTATIONAL SAC: Regular, intra-uterine, MSD measures 2.4 cm.\nFETAL POLE: Clearly visualized, CRL measures 1.2 cm, corresponding to 7 weeks 3 days gestation.\nCARDIAC ACTIVITY: Fetal heart motion is present and regular at 145 bpm.\nYOLK SAC: Round, normal size, measures 4.1 mm.\nADNEXA: No corpus luteum cyst issues. No subchorionic hematoma seen.`,
            impression: `Single active intrauterine pregnancy at 7+3 weeks.`,
        },
        ob_growth: {
            name: 'Obstetric (Growth & Doppler)',
            findings: `PRESENTATION: Longitudinal, cephalic.\nFETAL MOVEMENT & TONE: Normal.\nPLACENTA: Anterior, clear of internal os, Grade I maturity.\nAMNIOTIC FLUID: Normal volume, AFI is 12.4 cm.\nBIOMETRY:\n- BPD: 8.2 cm (33w 0d)\n- HC: 30.5 cm (32w 6d)\n- AC: 28.9 cm (32w 5d)\n- FL: 6.4 cm (33w 1d)\n- EFW: 2150g, placing growth on the 48th percentile.\nDOPPLER: Umbilical artery PI is 0.95 (normal).`,
            impression: `Single active cephalic fetus showing reassuring growth parameters.`,
        },
        mammography: {
            name: 'Mammography / Breast Scan',
            findings: `SKIN & NIPPLE: Normal skin thickness and nipple profile. No retraction.\nPARENCHYMA: Fibroglandular tissue is symmetric. No architectural distortion or microcalcifications.\nRIGHT BREAST: No dominant solid or cystic mass. Normal retromammary space.\nLEFT BREAST: No focal masses or suspicious calcifications.\nAXILLARY REGIONS: Normal morphology lymph nodes.`,
            impression: `BI-RADS Category 1 - Negative (Normal breast scan).`,
        },
        chest_xray: {
            name: 'Chest X-Ray',
            findings: `LUNGS: Clear, fully expanded. No focal consolidation, pleural effusion, or pneumothorax.\nHEART: Cardiothoracic ratio is normal (<50%). Mediastinal contours are normal.\nBONES: Thoracic cage is intact. No osteolytic lesions.\nDIAPHRAGM: Smooth domes, costophrenic angles are sharp.`,
            impression: `Clear lung fields and normal cardiac silhouette.`,
        },
    };

    const loadTemplate = (key) => {
        const t = templates[key];
        if (t) {
            setData((d) => ({
                ...d,
                findings: t.findings,
                impression: t.impression,
            }));
            setActiveTemplate(key);
        }
    };

    const submit = (statusOverride) => {
        const targetStatus = statusOverride || data.status;
        post(
            route('radiology.update-status', request.request_id),
            {
                ...data,
                status: targetStatus,
                _token: document.querySelector('meta[name="csrf-token"]')?.getAttribute('content'),
            },
            {
                onSuccess: () => {
                    localStorage.removeItem(storageKey);
                },
            },
        );
    };

    const handlePrint = () => {
        setIsPrinting(true);
        setTimeout(() => {
            window.print();
            setIsPrinting(false);
        }, 500);
    };

    return (
        <AuthenticatedLayout
            headerTitle="Radiology & Imaging Order Details"
            breadcrumbs={[
                { label: 'Radiology Registry', url: route('radiology.index') },
                { label: request.request_number, active: true },
            ]}
        >
            <Head title={`Radiology scan ${request.request_number}`} />

            {/* Print Header styling */}
            {isPrinting && (
                <div className="mb-12 hidden text-center print:block">
                    <h2 className="font-semibold text-accent-dark">
                        <FacilityName />
                    </h2>
                    <p className="text-xs font-semibold text-muted">Diagnostic Imaging & Radiology Report</p>
                    <hr className="my-6" />
                </div>
            )}

            <div className="py-0">
                <div className="tibu-row gap-6">
                    {/* Patient Information Panel */}
                    <div className="col-span-12 lg:col-span-4 print:col-span-4">
                        <div className="tibu-card shadow-sm border-0 rounded-2xl overflow-hidden mb-6 bg-surface">
                            <DashboardCardHeader title="Patient Registry" />
                            <div className="p-6">
                                <div className="flex items-center mb-6 p-4 bg-tint rounded-2xl border border-tone-100">
                                    <div
                                        className="h-10 w-10 mr-4 shrink-0 rounded-lg flex items-center justify-center font-semibold text-white"
                                        style={{
                                            background:
                                                'linear-gradient(135deg, var(--color-accent), var(--color-accent-strong))',
                                            fontSize: '1.25rem',
                                            width: '50px',
                                            height: '50px',
                                        }}
                                    >
                                        {request.patient?.user?.first_name?.charAt(0) || 'P'}
                                    </div>
                                    <div>
                                        <div className="font-semibold text-ink" style={{ fontSize: '1.1rem' }}>
                                            {request.patient?.user?.first_name} {request.patient?.user?.last_name}
                                        </div>
                                        <PatientIdLabel id={request.patient_id} variant="pat-id" />
                                    </div>
                                </div>
                                <div className="space-y-3">
                                    <div className="flex justify-between items-center p-4 rounded-xl bg-tint border border-tone-100">
                                        <span className="text-muted text-xs font-semibold">Gender</span>
                                        <Tag tone="brand">
                                            {request.patient?.gender || request.patient?.user?.gender || '—'}
                                        </Tag>
                                    </div>
                                    <div className="flex justify-between items-center p-4 rounded-xl bg-tint border border-tone-100">
                                        <span className="text-muted text-xs font-semibold">Age</span>
                                        <Tag tone="info">
                                            {request.patient?.age ? `${request.patient?.age} years` : 'N/A'}
                                        </Tag>
                                    </div>
                                    <div className="flex justify-between items-center p-4 rounded-xl bg-tint border border-tone-100">
                                        <span className="text-muted text-xs font-semibold">Blood Type</span>
                                        <Tag tone="danger">{request.patient?.blood_group || 'O+'}</Tag>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Order Metadata */}
                        <div className="tibu-card shadow-sm border-0 rounded-2xl overflow-hidden bg-surface mb-6">
                            <DashboardCardHeader title="Order Information" />
                            <div className="p-6">
                                <div className="space-y-4">
                                    <div className="flex justify-between items-center border-b border-tone-100 pb-2">
                                        <span className="text-muted text-xs font-semibold">Ref Number</span>
                                        <span className="text-sm font-semibold text-ink">{request.request_number}</span>
                                    </div>
                                    <div className="flex justify-between items-center border-b border-tone-100 pb-2">
                                        <span className="text-muted text-xs font-semibold">Scan Type</span>
                                        <span className="text-sm font-semibold text-accent-dark">
                                            {request.scan_type}
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-center border-b border-tone-100 pb-2">
                                        <span className="text-muted text-xs font-semibold">Attending Physician</span>
                                        <span className="text-sm font-semibold text-ink">
                                            Dr. {request.requestedBy?.last_name || 'Staff'}
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-center border-b border-tone-100 pb-2">
                                        <span className="text-muted text-xs font-semibold">Priority</span>
                                        <span
                                            className={`inline-flex items-center rounded-full px-4 py-1 font-semibold text-xs ${
                                                request.priority === 'emergency'
                                                    ? 'bg-red-600 text-white'
                                                    : request.priority === 'urgent'
                                                      ? 'bg-amber-400 text-ink'
                                                      : 'bg-sky-600 text-white'
                                            }`}
                                        >
                                            {request.priority}
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <span className="text-muted text-xs font-semibold">Current Status</span>
                                        <StatusBadge status={request.status} />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {request.consultation_id && (
                            <Link
                                href={route('consultations.show', request.consultation_id)}
                                className={cx(BUTTON, 'w-full justify-center print:hidden')}
                            >
                                <Icon name="external-link-alt" className="mr-2" /> View consultation
                            </Link>
                        )}
                    </div>

                    {/* Scan Request Indications & Findings Form */}
                    <div className="col-span-12 lg:col-span-8 print:col-span-8">
                        {/* Indicative Details */}
                        <div className="tibu-card shadow-sm border-0 rounded-2xl overflow-hidden mb-6 bg-surface">
                            <DashboardCardHeader title="Order Clinical Indication" />
                            <div className="p-6 pt-0">
                                {isReceptionist ? (
                                    <div className="rounded-2xl border border-amber-100 bg-amber-50 p-6 text-center text-muted print:hidden">
                                        <Icon name="shield-alt" className="text-amber-700 mr-2 mb-2 block text-2xl" />
                                        <span className="font-semibold text-sm">
                                            Clinical indications and details are restricted from administrative roles
                                            under strict HIPAA compliance rules.
                                        </span>
                                    </div>
                                ) : isPatient && !['verified', 'completed'].includes(request.status) ? (
                                    <div className="rounded-2xl border border-sky-100 bg-sky-50 p-6 text-center text-muted">
                                        <Icon name="user-lock" className="text-sky-700 mr-2 mb-2 block text-2xl" />
                                        <span className="font-semibold text-sm">
                                            Your clinical request details are under secure review and will be visible
                                            once certified by the doctor.
                                        </span>
                                    </div>
                                ) : (
                                    <div className="tibu-row gap-4">
                                        <div className="col-span-12 md:col-span-6">
                                            <div className="p-6 rounded-2xl bg-tint border border-tone-100 h-full">
                                                <div className="text-muted text-xs font-semibold mb-2">
                                                    Clinical Indication
                                                </div>
                                                <div
                                                    className="font-semibold text-ink"
                                                    style={{ whiteSpace: 'pre-line' }}
                                                >
                                                    {request.clinical_indication || 'No indications specified.'}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="col-span-12 md:col-span-6">
                                            <div className="p-6 rounded-2xl bg-tint border border-tone-100 h-full">
                                                <div className="text-muted text-xs font-semibold mb-2">
                                                    Instructions / Details
                                                </div>
                                                <div
                                                    className="font-medium text-body"
                                                    style={{ whiteSpace: 'pre-line' }}
                                                >
                                                    {request.scan_details || 'No instructions provided.'}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Imaging Scan Results Section */}
                        <div className="tibu-card shadow-sm border-0 rounded-2xl overflow-hidden bg-surface">
                            <DashboardCardHeader title="Diagnostic Findings & Reporting" />
                            <div className="p-6 md:p-12">
                                {isReceptionist ? (
                                    <div className="py-12 text-center print:hidden">
                                        <Icon name="user-shield" className="text-accent text-3xl mb-4" />
                                        <h5 className="font-semibold text-ink">Administrative Privacy Restricted</h5>
                                        <p className="text-muted text-sm max-w-md mx-auto">
                                            This report contains HIPAA-protected clinical information, including
                                            findings and diagnostic impressions. Access is limited to authorized
                                            clinical practitioners only.
                                        </p>
                                    </div>
                                ) : isPatient && !['verified', 'completed'].includes(request.status) ? (
                                    <div className="text-center py-12">
                                        <Icon name="spinner" className="animate-spin text-accent text-3xl mb-4" />
                                        <h5 className="font-semibold text-ink">Scan Awaiting Verification</h5>
                                        <p className="text-muted text-sm max-w-md mx-auto">
                                            Your scan report has been sent to our chief medical practitioner for
                                            verification. We will notify you immediately once results are ready and
                                            signed off.
                                        </p>
                                    </div>
                                ) : (
                                    <div>
                                        {/* Status & Stamps */}
                                        <div className="mb-12 text-center print:hidden">
                                            {request.status === 'pending' && (
                                                <>
                                                    <div
                                                        className="bg-amber-50 text-amber-700 p-6 rounded-full inline-flex items-center justify-center mb-4 border border-amber-100"
                                                        style={{ width: '80px', height: '80px' }}
                                                    >
                                                        <Icon name="clock" className="text-2xl" />
                                                    </div>
                                                    <h4 className="font-semibold text-amber-700">Order is pending</h4>
                                                    <p className="text-xs font-semibold text-muted">
                                                        Click 'Start Scanning' below to process this patient scan
                                                    </p>
                                                </>
                                            )}
                                            {request.status === 'processing' && (
                                                <>
                                                    <div
                                                        className="bg-sky-50 text-sky-700 p-6 rounded-full inline-flex items-center justify-center mb-4 border border-sky-100"
                                                        style={{ width: '80px', height: '80px' }}
                                                    >
                                                        <Icon name="spinner" className="animate-spin text-2xl" />
                                                    </div>
                                                    <h4 className="font-semibold text-sky-700">Scan in progress</h4>
                                                    <p className="text-xs font-semibold text-muted">
                                                        Technician is currently compiling clinical scan findings
                                                    </p>
                                                </>
                                            )}
                                            {request.status === 'pending_verification' && (
                                                <>
                                                    <div
                                                        className="bg-amber-50 text-amber-700 p-6 rounded-full inline-flex items-center justify-center mb-4 border border-amber-100 animate-pulse"
                                                        style={{ width: '80px', height: '80px' }}
                                                    >
                                                        <Icon name="history" className="text-2xl" />
                                                    </div>
                                                    <h4 className="font-semibold text-amber-800">
                                                        Awaiting clinical sign-off
                                                    </h4>
                                                    <p className="text-xs font-semibold text-muted">
                                                        Results compiled, awaiting attending physician verification
                                                    </p>
                                                </>
                                            )}
                                            {['verified', 'completed'].includes(request.status) && (
                                                <>
                                                    <div
                                                        className="bg-emerald-50 text-emerald-700 p-6 rounded-full inline-flex items-center justify-center mb-4 border border-emerald-100"
                                                        style={{ width: '80px', height: '80px' }}
                                                    >
                                                        <Icon name="check-double" className="text-2xl" />
                                                    </div>
                                                    <h4 className="font-semibold text-emerald-700">
                                                        Report verified & signed off
                                                    </h4>
                                                    <p className="text-xs font-semibold text-muted">
                                                        Clinical record verified by{' '}
                                                        {request.verifiedByUser
                                                            ? `Dr. ${request.verifiedByUser.first_name} ${request.verifiedByUser.last_name}`
                                                            : 'Attending Physician'}
                                                    </p>
                                                </>
                                            )}
                                        </div>

                                        {/* Print Signature Block / Stamp */}
                                        {['verified', 'completed'].includes(request.status) && (
                                            <div className="flex items-center justify-between p-6 rounded-2xl mb-6 bg-emerald-50 border border-emerald-500 text-emerald-700 shadow-sm">
                                                <div>
                                                    <div className="font-semibold flex items-center gap-2">
                                                        <Icon name="shield-halved" /> Verified Digital Clinical Record
                                                    </div>
                                                    <div className="text-xs font-semibold text-emerald-800 mt-1">
                                                        Verified by Dr. {request.verifiedByUser?.first_name}{' '}
                                                        {request.verifiedByUser?.last_name} (
                                                        {formatLabel(request.verifiedByUser?.role)})
                                                    </div>
                                                    <div className="text-xs font-semibold text-emerald-800">
                                                        Verified at:{' '}
                                                        {request.verified_at
                                                            ? formatDateTime(request.verified_at)
                                                            : 'N/A'}
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={handlePrint}
                                                    className={cx(BUTTON_ACCENT_SM, 'print:hidden')}
                                                >
                                                    <Icon name="print" className="mr-1" /> Print Report
                                                </button>
                                            </div>
                                        )}

                                        {/* Clinical Text Fields - Show or Edit */}
                                        {['verified', 'completed'].includes(request.status) ? (
                                            <div className="space-y-4">
                                                <div className="p-6 rounded-2xl bg-tint border border-tone-100">
                                                    <h6 className="text-xs font-semibold text-accent mb-4">
                                                        Diagnostic Findings
                                                    </h6>
                                                    <div
                                                        className="font-semibold text-ink"
                                                        style={{
                                                            whiteSpace: 'pre-line',
                                                            fontSize: '1rem',
                                                            lineHeight: '1.6',
                                                        }}
                                                    >
                                                        {request.findings}
                                                    </div>
                                                </div>

                                                <div className="p-6 rounded-2xl bg-tint border border-tone-100 border-tone-200">
                                                    <h6 className="text-xs font-semibold text-accent mb-4">
                                                        Diagnostic Impression
                                                    </h6>
                                                    <div
                                                        className="font-semibold text-accent-dark"
                                                        style={{
                                                            whiteSpace: 'pre-line',
                                                            fontSize: '1.05rem',
                                                            lineHeight: '1.5',
                                                        }}
                                                    >
                                                        {request.impression}
                                                    </div>
                                                </div>
                                            </div>
                                        ) : (
                                            // Write / Verify Mode
                                            <form
                                                onSubmit={(e) => {
                                                    e.preventDefault();
                                                }}
                                            >
                                                {/* Preselected templates for scanning technicians */}
                                                {!['verified', 'completed', 'pending_verification'].includes(
                                                    request.status,
                                                ) && (
                                                    <div className="mb-6">
                                                        <label className="mb-1.5 block text-sm font-medium text-ink">
                                                            Quick Diagnostic Templates
                                                        </label>
                                                        <div className="flex flex-wrap gap-2">
                                                            {Object.keys(templates).map((k) => (
                                                                <button
                                                                    key={k}
                                                                    type="button"
                                                                    onClick={() => loadTemplate(k)}
                                                                    aria-pressed={activeTemplate === k}
                                                                    className={
                                                                        activeTemplate === k
                                                                            ? BUTTON_ACCENT_SM
                                                                            : BUTTON_SM
                                                                    }
                                                                >
                                                                    {templates[k].name}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}

                                                <div className="tibu-row gap-6">
                                                    {/* If technician hasn't started scanning yet, show Start Scanning trigger */}
                                                    {request.status === 'pending' && (
                                                        <div className="col-span-12 md:col-span-12 text-center py-6 bg-tint rounded-2xl border border-tone-100 border-dashed">
                                                            <p className="font-semibold text-muted mb-4">
                                                                This radiology scan has not been started yet.
                                                            </p>
                                                            <button
                                                                type="button"
                                                                onClick={() => submit('processing')}
                                                                className={BUTTON_ACCENT}
                                                                disabled={processing}
                                                            >
                                                                <Icon name="play" className="mr-2" /> Start Scanning &
                                                                Processing
                                                            </button>
                                                        </div>
                                                    )}

                                                    {/* In progress or pending verification (Physician editing is allowed before verifying) */}
                                                    {['processing', 'pending_verification'].includes(
                                                        request.status,
                                                    ) && (
                                                        <>
                                                            <div className="col-span-12 md:col-span-12">
                                                                <label className="mb-1.5 block text-sm font-medium text-ink">
                                                                    Diagnostic Findings{' '}
                                                                    <span className="text-red-700">*</span>
                                                                </label>
                                                                <TextArea
                                                                    rows={8}
                                                                    value={data.findings}
                                                                    onChange={(e) =>
                                                                        setData('findings', e.target.value)
                                                                    }
                                                                    placeholder="Describe systematic ultrasound or x-ray findings (Uterus, ovaries, gestational sac, lungs, etc.)..."
                                                                    required
                                                                />
                                                                {errors.findings && (
                                                                    <div className="text-red-700 text-sm mt-1">
                                                                        {errors.findings}
                                                                    </div>
                                                                )}
                                                            </div>

                                                            <div className="col-span-12 md:col-span-12">
                                                                <label className="mb-1.5 block text-sm font-medium text-ink">
                                                                    Diagnostic Impression{' '}
                                                                    <span className="text-red-700">*</span>
                                                                </label>
                                                                <TextArea
                                                                    className="text-accent-dark"
                                                                    rows={3}
                                                                    value={data.impression}
                                                                    onChange={(e) =>
                                                                        setData('impression', e.target.value)
                                                                    }
                                                                    placeholder="Summary conclusion / clinical diagnosis impression..."
                                                                    required
                                                                />
                                                                {errors.impression && (
                                                                    <div className="text-red-700 text-sm mt-1">
                                                                        {errors.impression}
                                                                    </div>
                                                                )}
                                                            </div>

                                                            <div className="col-span-12 md:col-span-12 mt-6 flex flex-wrap gap-3">
                                                                {/* Technician submission */}
                                                                {request.status === 'processing' && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => submit('pending_verification')}
                                                                        className={BUTTON_ACCENT}
                                                                        disabled={
                                                                            processing ||
                                                                            !data.findings ||
                                                                            !data.impression
                                                                        }
                                                                    >
                                                                        <Icon name="check-circle" className="mr-1" />{' '}
                                                                        Submit for Verification
                                                                    </button>
                                                                )}

                                                                {/* Doctor / Admin Verification */}
                                                                {request.status === 'pending_verification' &&
                                                                    isAttendingOrAdmin && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => submit('verified')}
                                                                            className={BUTTON_ACCENT}
                                                                            disabled={
                                                                                processing ||
                                                                                !data.findings ||
                                                                                !data.impression
                                                                            }
                                                                        >
                                                                            <Icon
                                                                                name="check-double"
                                                                                className="mr-2"
                                                                            />{' '}
                                                                            Verify & Sign Off Report
                                                                        </button>
                                                                    )}

                                                                {/* Save draft */}
                                                                <button
                                                                    type="button"
                                                                    onClick={() => submit(request.status)}
                                                                    className={BUTTON}
                                                                    disabled={processing}
                                                                >
                                                                    <Icon name="save" className="mr-1" /> Save Draft
                                                                </button>
                                                            </div>
                                                        </>
                                                    )}
                                                </div>
                                            </form>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div className="print:hidden">
                <UnifiedToolbar
                    actions={[
                        isAttendingOrAdmin &&
                            request.status === 'pending' && {
                                label: 'Edit order',
                                icon: 'edit',
                                href: route('radiology.edit', request.request_id),
                                color: 'primary',
                            },
                        isAttendingOrAdmin &&
                            request.status === 'pending' && {
                                label: 'Delete order',
                                icon: 'trash-alt',
                                onClick: async () => {
                                    if (await confirmAction('Delete this pending radiology request?')) {
                                        router.delete(route('radiology.destroy', request.request_id));
                                    }
                                },
                                color: 'danger',
                            },
                        ['verified', 'completed'].includes(request.status) && {
                            label: 'Print report',
                            icon: 'print',
                            onClick: handlePrint,
                            color: 'success',
                        },
                        {
                            label: 'Back to registry',
                            icon: 'layer-group',
                            href: route('radiology.index'),
                            color: 'gray',
                        },
                    ].filter(Boolean)}
                />
            </div>
        </AuthenticatedLayout>
    );
}

Show.layout = AuthenticatedLayout.persistent;
