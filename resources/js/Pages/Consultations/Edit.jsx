import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import FormSectionNav from '@/Ui/FormSectionNav';
import useUnsavedChanges from '@/Hooks/useUnsavedChanges';
import { toast } from 'react-hot-toast';
import { SegmentedControl } from '@okjt/ui';
import { Head, useForm, router } from '@inertiajs/react';
import DashboardSelect from '@/Ui/DashboardSelect';
import FormSection from '@/Ui/FormSection';
import FormField from '@/Ui/FormField';
import FormSelect from '@/Ui/FormSelect';
import ConsultationDraftSwitcher from '@/Components/ConsultationDraftSwitcher';
import InfoModal from '@/Ui/InfoModal';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import { formatDateTime } from '@/Utils/dateUtils';
import { useState } from 'react';

import { toLocalISO } from '@/Utils/dateUtils';
import useConfirmAction from '@/Hooks/useConfirmAction';
import useConsultationForm from './Partials/useConsultationForm';
import { ClinicalHistorySections, ImpressionPlanSection } from './Partials/ConsultationSections';
import StatusBadge from '@/Ui/StatusBadge';
import ConfirmDialog from '@/Ui/ConfirmDialog';
import { formatLabel } from '@/Utils/formatUtils';
import { BUTTON_ACCENT_SM, BUTTON_SM } from '@/Ui/Buttons';
import TextInput from '@/Ui/TextInput';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

export default function Edit({
    consultation,
    doctors,
    medical_procedures = [],
    lab_test_types = [],
    medications = [],
    procedure_services = [],
    auth = { user: { role: 'doctor' } },
    ...props
}) {
    const confirmAction = useConfirmAction();
    const consultationDrafts = props.drafts || { data: [] };

    // Robustly get patient name from loaded relation
    const getPatientName = (cons) => {
        const p = cons.patient;
        if (!p) return '';
        const u = p.user;
        if (!u) return '';
        return `${u.first_name || ''} ${u.last_name || ''}`.trim();
    };

    const [showLabConfirmModal, setShowLabConfirmModal] = useState(false);
    const [selectedLabRequest, setSelectedLabRequest] = useState(null);
    const patientGender = consultation.patient?.user?.gender?.toLowerCase() || 'unknown';
    const [isPartnerContext, setIsPartnerContext] = useState(false);
    const [skipRepro, setSkipRepro] = useState(false);

    const { data, setData, put, errors, transform, reset, isDirty } = useForm({
        patient_id: consultation.patient_id || '',
        patient_label: getPatientName(consultation),
        doctor_id: consultation.doctor_id || '',
        appointment_id: consultation.appointment_id || '',
        consultation_date: consultation.consultation_date ? consultation.consultation_date.slice(0, 16) : toLocalISO(),
        priority: consultation.priority || 'normal',
        is_walk_in: consultation.is_walk_in,
        status: consultation.consultation_status || 'in_progress',

        // Vitals
        vital_signs: consultation.vital_signs || {
            blood_pressure: '',
            temperature: '',
            heart_rate: '',
            respiratory_rate: '',
            oxygen_saturation: '',
            weight: '',
            height: '',
            bmi: '',
        },

        chief_complaint: consultation.chief_complaint || '',
        history_present_illness: consultation.history_present_illness || '',

        menstrual_history: consultation.menstrual_history || {
            last_period_date: '',
            regularity: 'regular',
            flow_duration: '',
            dysmenorrhea: 'none',
        },
        cervical_screening: consultation.cervical_screening || '',
        contraceptive_history: consultation.contraceptive_history || '',
        sexual_history: consultation.sexual_history || '',
        gynecological_history: consultation.gynecological_history || '',

        parity: consultation.parity || '',
        current_pregnancy: consultation.current_pregnancy || '',
        past_obstetric: consultation.past_obstetric || [],
        obstetric_history: consultation.obstetric_history || '',

        past_medical_history: consultation.past_medical_history || '',
        surgical_history: consultation.surgical_history || '',

        family_history: consultation.family_history || '',
        social_history: consultation.social_history || '',

        review_of_systems: consultation.review_of_systems || '',
        general_examination: consultation.general_examination || '',
        systems_examination: consultation.systems_examination || '',

        diagnosis: consultation.diagnosis || '',
        treatment_plan: consultation.treatment_plan || '',
        follow_up_instructions: consultation.follow_up_instructions || '',
        notes: consultation.notes || '',

        // These arrays are for NEW items added during this edit session
        requested_procedures: [],
        requested_labs: [],
        requested_service_items: [],
        requested_prescriptions: [],
    });
    const { allowLeave } = useUnsavedChanges(isDirty, data);

    // Existing labs already saved
    const existingLabs = consultation.lab_test_requests || [];

    // Helper for nested state updates
    const formHelpers = useConsultationForm({
        data,
        setData,
        lab_test_types,
        procedure_services,
        medical_procedures,
    });
    const {
        setNestedData,
        addProcedure,
        removeProcedure,
        addLab,
        removeLab,
        addServiceItem,
        removeServiceItem,
        servicesByCategory,
    } = formHelpers;

    // ====== PRESCRIPTIONS ======
    const prescriptions = consultation.prescriptions || [];
    const [newRx, setNewRx] = useState({
        medication_id: '',
        dosage: '',
        frequency: '',
        duration: '',
        instructions: '',
    });

    const addPrescription = () => {
        if (!newRx.medication_id) return;
        const med = medications.find((m) => m.medication_id == newRx.medication_id);
        if (!med) return;
        const rxItem = { ...newRx, medication_name: med.medication_name, strength: med.strength, unit: med.unit };
        setData('requested_prescriptions', [...(data.requested_prescriptions || []), rxItem]);
        setNewRx({ medication_id: '', dosage: '', frequency: '', duration: '', instructions: '' });
    };
    const removePrescription = (idx) =>
        setData(
            'requested_prescriptions',
            (data.requested_prescriptions || []).filter((_, i) => i !== idx),
        );

    // Submit
    const submit = (e, targetStatus = data.status, moveLabs = false) => {
        if (e) e.preventDefault();

        if (
            targetStatus === 'in_progress' &&
            data.requested_service_items.length > 0 &&
            !showLabConfirmModal &&
            !moveLabs
        ) {
            setShowLabConfirmModal(true);
            return;
        }

        transform((data) => ({
            ...data,
            status: targetStatus,
            requested_labs: moveLabs ? [...data.requested_labs, ...data.requested_service_items] : data.requested_labs,
            requested_service_items: moveLabs ? [] : data.requested_service_items,
        }));

        put(route('consultations.update', consultation.consultation_id), {
            onSuccess: () => {
                toast.success('Changes saved successfully!');
                reset('requested_labs', 'requested_service_items', 'requested_procedures', 'requested_prescriptions');

                if (moveLabs || targetStatus === 'completed') {
                    allowLeave();
                    const next = moveLabs ? route('lab.index') : route('dashboard');
                    setTimeout(() => router.visit(next), 1500);
                }
            },
            onError: (errs) => {
                const errorMsg = Object.values(errs).flat().join(' | ');
                toast.error(`Update failed: ${errorMsg}`);
            },
            preserveScroll: true,
        });
    };

    const confirmMoveToLabs = () => {
        setShowLabConfirmModal(false);
        submit(null, 'in_progress', true);
    };

    // Build tabs for a completed lab request detail modal
    const getLabResultTabs = (lab) => {
        if (!lab) return [];
        const results = lab.results || {};
        const hasTemplate =
            lab.test_type?.template && Array.isArray(lab.test_type.template) && lab.test_type.template.length > 0;

        return [
            {
                id: 'results',
                label: 'Test Results',
                icon: 'flask',
                content: (
                    <div className="space-y-6">
                        <div className="flex items-center gap-3 mb-6">
                            <div
                                className="bg-emerald-50 text-emerald-700 p-2 rounded-full flex items-center justify-center"
                                style={{ width: '48px', height: '48px' }}
                            >
                                <Icon name="check-double" />
                            </div>
                            <div>
                                <h5 className="font-semibold mb-0">{lab.test_type?.test_name}</h5>
                                <span className="text-muted text-sm">
                                    {lab.test_type?.category || 'Clinical Laboratory'}
                                </span>
                            </div>
                            <StatusBadge status="completed" className="ml-auto" />
                        </div>

                        {hasTemplate ? (
                            <div className="overflow-x-auto rounded-xl border border-tone-100 overflow-hidden">
                                <table className="w-full text-sm align-middle mb-0">
                                    <thead className="bg-tint">
                                        <tr>
                                            <th className="px-6 py-4 text-sm font-semibold text-muted border-0">
                                                PARAMETER
                                            </th>
                                            <th className="px-6 py-4 text-sm font-semibold text-muted border-0">
                                                RESULT
                                            </th>
                                            <th className="px-6 py-4 text-sm font-semibold text-muted border-0">
                                                UNIT
                                            </th>
                                            <th className="px-6 py-4 text-sm font-semibold text-muted border-0 text-center">
                                                Ref. range
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {lab.test_type.template.map((item, idx) => (
                                            <tr key={idx} className="border-b border-tone-100">
                                                <td className="px-6 py-4 font-semibold text-ink">{item.label}</td>
                                                <td className="px-6 py-4 font-semibold text-accent">
                                                    {results.lab_results?.[item.label] || '\u2014'}
                                                </td>
                                                <td className="px-6 py-4 text-muted text-sm">
                                                    {item.unit || '\u2014'}
                                                </td>
                                                <td className="px-6 py-4 text-center text-sm text-muted">
                                                    {item.normalRange || '\u2014'}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <div className="p-6 border border-tone-100 rounded-xl bg-sky-50">
                                <h6 className="font-semibold text-muted mb-2" style={{ fontSize: '0.7rem' }}>
                                    Findings Narrative
                                </h6>
                                <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>
                                    {results.lab_results || 'No quantitative results recorded.'}
                                </div>
                            </div>
                        )}
                    </div>
                ),
            },
            {
                id: 'observations',
                label: 'Observations',
                icon: 'eye',
                content: (
                    <div className="space-y-6">
                        <h4 className="text-muted text-xs font-semibold">Clinical Observations</h4>
                        <div className="p-6 rounded-xl border border-tone-100 bg-tint italic leading-relaxed">
                            {results.observations || 'No specific clinical observations recorded.'}
                        </div>
                        <h4 className="text-muted text-xs font-semibold mt-6">Professional Conclusion</h4>
                        <div className="p-6 rounded-xl border border-emerald-100 bg-emerald-50 font-semibold text-emerald-800 leading-relaxed">
                            {results.conclusions || 'No final conclusion recorded.'}
                        </div>
                    </div>
                ),
            },
            {
                id: 'attachments',
                label: 'Attachments',
                icon: 'paperclip',
                content: (
                    <div className="space-y-6">
                        <h4 className="text-muted text-xs font-semibold">Attached Files & Images</h4>
                        {results.attachments?.length > 0 ? (
                            <div className="tibu-row gap-4">
                                {results.attachments.map((file, idx) => (
                                    <div key={idx} className="col-span-12 md:col-span-4">
                                        <div
                                            className="tibu-card border-0 shadow-sm rounded-xl overflow-hidden h-full"
                                            style={{ cursor: 'pointer' }}
                                        >
                                            <div style={{ height: '160px' }} className="relative">
                                                {file.type?.startsWith('image/') ? (
                                                    <img
                                                        src={file.data}
                                                        alt={file.name}
                                                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                                    />
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center bg-tone-100">
                                                        <Icon
                                                            name={
                                                                file.type?.includes('pdf') ? 'file-pdf' : 'file-medical'
                                                            }
                                                            className={`text-3xl opacity-50 ${file.type?.includes('pdf') ? 'text-red-700' : 'text-accent'}`}
                                                        />
                                                    </div>
                                                )}
                                            </div>
                                            <div className="p-2 text-center">
                                                <div className="text-sm font-semibold truncate">{file.name}</div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-12 bg-tint rounded-3xl">
                                <Icon name="folder-open" className="text-faint text-3xl mb-4 block" />
                                <p className="text-muted">
                                    No attachments or images were uploaded for this investigation.
                                </p>
                            </div>
                        )}
                    </div>
                ),
            },
            {
                id: 'metadata',
                label: 'Request Info',
                icon: 'info-circle',
                content: (
                    <div className="space-y-6">
                        <h4 className="text-muted text-xs font-semibold">Test Configuration</h4>
                        <div className="p-6 rounded-xl border border-tone-100 mb-6 bg-sky-50">
                            <div className="tibu-row gap-4">
                                <div className="col-span-12 md:col-span-6">
                                    <div className="text-sm text-muted mb-1">Test Name</div>
                                    <div className="font-semibold">{lab.test_type?.test_name}</div>
                                </div>
                                <div className="col-span-12 md:col-span-6">
                                    <div className="text-sm text-muted mb-1">Category</div>
                                    <div className="font-semibold">{lab.test_type?.category || 'N/A'}</div>
                                </div>
                                <div className="col-span-12 md:col-span-6">
                                    <div className="text-sm text-muted mb-1">Sample Type</div>
                                    <div className="font-semibold">{lab.test_type?.sample_type || 'Standard'}</div>
                                </div>
                                <div className="col-span-12 md:col-span-6">
                                    <div className="text-sm text-muted mb-1">Turn Around Time</div>
                                    <div className="font-semibold">
                                        {lab.test_type?.turnaround_time || 'Standard Processing'}
                                    </div>
                                </div>
                            </div>
                            {lab.test_type?.template &&
                                Array.isArray(lab.test_type.template) &&
                                lab.test_type.template.length > 0 && (
                                    <div className="mt-4 pt-4 border-t border-tone-100">
                                        <div className="text-sm text-muted mb-2 font-semibold">
                                            Parameters & Reference Ranges
                                        </div>
                                        <div className="overflow-x-auto">
                                            <table className="w-full mb-0 text-xs">
                                                <thead>
                                                    <tr>
                                                        <th className="border-0 text-muted">Parameter</th>
                                                        <th className="border-0 text-muted">Unit</th>
                                                        <th className="border-0 text-muted">Normal Range</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {lab.test_type.template.map((t, i) => (
                                                        <tr key={i}>
                                                            <td className="font-semibold">{t.label}</td>
                                                            <td>{t.unit || '\u2014'}</td>
                                                            <td>{t.normalRange || '\u2014'}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                )}
                        </div>

                        <h4 className="text-muted text-xs font-semibold">Processing Details</h4>
                        <div className="space-y-3">
                            <div className="flex justify-between border-b border-tone-100 pb-2">
                                <span className="text-muted">Request ID</span>
                                <span className="font-semibold font-mono">LAB-{lab.request_id}</span>
                            </div>
                            <div className="flex justify-between border-b border-tone-100 pb-2">
                                <span className="text-muted">Priority</span>
                                <span className={`font-semibold ${lab.priority === 'urgent' ? 'text-red-700' : ''}`}>
                                    {formatLabel(lab.priority || 'normal')}
                                </span>
                            </div>
                            <div className="flex justify-between border-b border-tone-100 pb-2">
                                <span className="text-muted">Status</span>
                                <StatusBadge status={lab.status || 'completed'} />
                            </div>
                            <div className="flex justify-between border-b border-tone-100 pb-2">
                                <span className="text-muted">Requested Date</span>
                                <span className="font-semibold">
                                    {lab.created_at ? formatDateTime(lab.created_at) : 'N/A'}
                                </span>
                            </div>
                            <div className="flex justify-between border-b border-tone-100 pb-2">
                                <span className="text-muted">Completed Date</span>
                                <span className="font-semibold">
                                    {lab.completed_at ? formatDateTime(lab.completed_at) : 'N/A'}
                                </span>
                            </div>
                            <div className="flex justify-between border-b border-tone-100 pb-2">
                                <span className="text-muted">Performed By</span>
                                <span className="font-semibold">
                                    {lab.assignedToUser ? (
                                        <span className="inline-flex items-center gap-2">
                                            <span
                                                className="bg-accent/10 text-accent rounded-full inline-flex items-center justify-center"
                                                style={{
                                                    width: '28px',
                                                    height: '28px',
                                                    fontSize: '0.7rem',
                                                    fontWeight: 700,
                                                }}
                                            >
                                                {lab.assignedToUser.first_name?.charAt(0)}
                                                {lab.assignedToUser.last_name?.charAt(0)}
                                            </span>
                                            {lab.assignedToUser.first_name} {lab.assignedToUser.last_name}
                                        </span>
                                    ) : (
                                        'Unassigned'
                                    )}
                                </span>
                            </div>
                            {lab.notes && (
                                <div className="mt-4 pt-4 border-t border-tone-100">
                                    <div className="text-sm text-muted mb-1 font-semibold">Lab Notes</div>
                                    <div className="p-4 rounded-lg bg-tint" style={{ whiteSpace: 'pre-wrap' }}>
                                        {lab.notes}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                ),
            },
        ];
    };

    return (
        <AuthenticatedLayout
            headerTitle={`Edit Consultation: ${data.patient_label}`}
            breadcrumbs={[
                { label: 'Consultations', url: route('consultations.index') },
                { label: 'Edit Record', active: true },
            ]}
        >
            <Head title="Edit Consultation" />

            <UnifiedToolbar
                drafts={consultationDrafts.data}
                actions={[
                    auth?.user?.role === 'nurse'
                        ? {
                              label: 'Save vitals',
                              icon: 'heartbeat',
                              color: 'primary',
                              onClick: (e) => submit(e, 'in_progress'),
                          }
                        : {
                              label: 'Conclude & close',
                              icon: 'check-double',
                              color: 'primary',
                              onClick: (e) => submit(e, 'completed'),
                          },
                    auth?.user?.role !== 'nurse' && {
                        label: 'Save changes',
                        icon: 'save',
                        onClick: (e) => submit(e, 'in_progress'),
                    },
                    auth?.user?.role !== 'nurse' && {
                        label: 'Save & request labs',
                        icon: 'vials',
                        onClick: (e) => submit(e, 'in_progress'),
                    },
                    {
                        label: 'View record',
                        icon: 'eye',
                        href: route('consultations.show', consultation.consultation_id),
                    },
                    ['doctor', 'admin'].includes(auth?.user?.role) && {
                        label: 'Add prescription',
                        icon: 'prescription',
                        href: route('prescriptions.create', {
                            patient_id: consultation.patient_id,
                            consultation_id: consultation.consultation_id,
                        }),
                    },
                    {
                        label: 'Back to list',
                        icon: 'arrow-left',
                        href: route('consultations.index'),
                        color: 'gray',
                    },
                ].filter(Boolean)}
            />

            <form onSubmit={(e) => submit(e, 'completed')} className="tibu-row gap-x-6 pb-12">
                <FormSectionNav deps={[patientGender, isPartnerContext, skipRepro]} className="col-span-12" />
                {/* Same structure as Create.jsx */}
                <FormSection title="Patient Biodata & Vitals" navLabel="Patient & Vitals" icon="user-injured">
                    <div className="tibu-row gap-4 mb-6">
                        <FormField label="Patient" required className="col-span-12 md:col-span-4">
                            <TextInput type="text" value={data.patient_label} disabled />
                        </FormField>
                        <FormField label="Attending Doctor" required className="col-span-12 md:col-span-4">
                            <FormSelect
                                value={data.doctor_id}
                                onChange={(e) => setData('doctor_id', e.target.value)}
                                options={doctors}
                            />
                        </FormField>
                        <FormField label="Date & Time" required className="col-span-12 md:col-span-4">
                            <TextInput
                                type="datetime-local"
                                value={data.consultation_date}
                                onChange={(e) => setData('consultation_date', e.target.value)}
                            />
                        </FormField>
                    </div>

                    <div className="tibu-row gap-4 mb-6">
                        <FormField label="Priority Level" className="col-span-12 md:col-span-4">
                            <SegmentedControl
                                aria-label="Priority"
                                className="w-full"
                                value={data.priority}
                                onChange={(value) => setData('priority', value)}
                                options={[
                                    { value: 'normal', label: 'Normal' },
                                    { value: 'emergency', label: 'Emergency' },
                                ]}
                            />
                        </FormField>
                    </div>

                    <h6 className="text-accent font-semibold mb-4 border-b border-tone-100 pb-2">Vital Signs</h6>
                    <div className="tibu-row gap-4">
                        <FormField label="BP (mmHg)" className="col-span-12 md:col-span-3">
                            <TextInput
                                type="text"
                                value={data.vital_signs.blood_pressure}
                                onChange={(e) => setNestedData('vital_signs', 'blood_pressure', e.target.value)}
                            />
                        </FormField>
                        <FormField label="Heart Rate (bpm)" className="col-span-12 md:col-span-3">
                            <TextInput
                                type="number"
                                value={data.vital_signs.heart_rate}
                                onChange={(e) => setNestedData('vital_signs', 'heart_rate', e.target.value)}
                            />
                        </FormField>
                        <FormField label="Temp (°C)" className="col-span-12 md:col-span-3">
                            <TextInput
                                type="number"
                                step="0.1"
                                value={data.vital_signs.temperature}
                                onChange={(e) => setNestedData('vital_signs', 'temperature', e.target.value)}
                            />
                        </FormField>
                        <FormField label="SpO2 (%)" className="col-span-12 md:col-span-3">
                            <TextInput
                                type="number"
                                value={data.vital_signs.oxygen_saturation}
                                onChange={(e) => setNestedData('vital_signs', 'oxygen_saturation', e.target.value)}
                            />
                        </FormField>
                        <FormField label="Weight (kg)" className="col-span-12 md:col-span-3">
                            <TextInput
                                type="number"
                                step="0.1"
                                value={data.vital_signs.weight}
                                onChange={(e) => setNestedData('vital_signs', 'weight', e.target.value)}
                            />
                        </FormField>
                        <FormField label="Height (cm)" className="col-span-12 md:col-span-3">
                            <TextInput
                                type="number"
                                value={data.vital_signs.height}
                                onChange={(e) => setNestedData('vital_signs', 'height', e.target.value)}
                            />
                        </FormField>
                    </div>
                </FormSection>

                <ClinicalHistorySections
                    data={data}
                    setData={setData}
                    errors={errors}
                    helpers={formHelpers}
                    patientGender={patientGender}
                    isPartnerContext={isPartnerContext}
                    setIsPartnerContext={setIsPartnerContext}
                    skipRepro={skipRepro}
                    setSkipRepro={setSkipRepro}
                    patientClinical={consultation.patient}
                />

                {/* Service Requests */}
                <div className="col-span-12">
                    <FormSection
                        title="Additional Services & Diagnostics"
                        navLabel="Orders"
                        icon="microscope"
                        headerVariant="subtle-info"
                        className="overflow-visible"
                        bodyClassName="p-4 overflow-visible"
                    >
                        <div className="tibu-row gap-6 overflow-visible">
                            <div className="col-span-12 lg:col-span-4 border-r border-tone-100 overflow-visible">
                                <h6 className="font-semibold mb-4 text-muted text-sm">Laboratory Tests</h6>

                                {existingLabs.length > 0 && (
                                    <div className="mb-6">
                                        <h6 className="text-xs font-semibold text-accent mb-2">Already Requested</h6>
                                        <div className="flex flex-wrap gap-2 mb-4">
                                            {existingLabs.map((lab) => (
                                                <div key={lab.request_id} className="relative inline-block mr-2 mb-2">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            lab.status === 'completed'
                                                                ? setSelectedLabRequest(lab)
                                                                : null
                                                        }
                                                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold border border-tone-100 px-4 py-2 gap-1 ${lab.status === 'completed' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-amber-50 text-warning-emphasis border-amber-100'}`}
                                                        style={
                                                            lab.status === 'completed'
                                                                ? { cursor: 'pointer', transition: 'all 0.2s' }
                                                                : {}
                                                        }
                                                        title={
                                                            lab.status === 'completed'
                                                                ? 'Click to view results'
                                                                : 'Results pending'
                                                        }
                                                    >
                                                        <Icon
                                                            name={lab.status === 'completed' ? 'check-double' : 'clock'}
                                                            className="mr-1"
                                                        />
                                                        {lab.test_type?.test_name || 'Lab Test'}
                                                        {lab.status === 'completed' && (
                                                            <Icon
                                                                name="external-link-alt"
                                                                className="ml-1"
                                                                style={{ fontSize: '0.6rem' }}
                                                            />
                                                        )}
                                                    </button>
                                                    {lab.status === 'pending' && (
                                                        <button
                                                            type="button"
                                                            onClick={async (e) => {
                                                                e.stopPropagation();
                                                                if (
                                                                    await confirmAction(
                                                                        'Remove this pending lab request?',
                                                                    )
                                                                ) {
                                                                    router.delete(
                                                                        route('lab.requests.destroy', lab.request_id),
                                                                        {
                                                                            preserveScroll: true,
                                                                            onSuccess: () => {
                                                                                toast.success('Lab request removed');
                                                                            },
                                                                        },
                                                                    );
                                                                }
                                                            }}
                                                            className="absolute top-0 left-full -translate-x-1/2 -translate-y-1/2 inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold bg-red-600 text-white border border-tone-100 border-white p-1"
                                                            style={{
                                                                width: '18px',
                                                                height: '18px',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'center',
                                                                zIndex: 10,
                                                                cursor: 'pointer',
                                                            }}
                                                            title="Remove pending request"
                                                        >
                                                            <Icon
                                                                name="times"
                                                                className="text-white"
                                                                style={{ fontSize: '0.5rem' }}
                                                            />
                                                        </button>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                <DashboardSelect
                                    options={lab_test_types.map((l) => ({
                                        value: l.test_type_id,
                                        label: l.test_name,
                                        sublabel: l.category,
                                    }))}
                                    placeholder="Add more labs..."
                                    onChange={(val) => val && addLab(val)}
                                />
                                {data.requested_labs.map((l) => (
                                    <div
                                        key={l.test_type_id}
                                        className="flex justify-between p-2 bg-tint mb-1 rounded-lg text-sm"
                                    >
                                        {l.test_name}
                                        <button
                                            type="button"
                                            aria-label={`Remove lab ${l.test_name}`}
                                            onClick={() => removeLab(l.test_type_id)}
                                            className={cx(BUTTON_SM, 'text-red-700')}
                                        >
                                            <Icon name="times" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                            {/* Services & Procedures Column */}
                            <div className="col-span-12 lg:col-span-4 border-r border-tone-100">
                                <h6 className="font-semibold mb-4 text-muted text-sm">Services & Procedures</h6>
                                <FormSelect
                                    className="mb-6"
                                    placeholder={null}
                                    onChange={(e) => {
                                        addServiceItem(e.target.value);
                                        e.target.value = '';
                                    }}
                                    defaultValue=""
                                >
                                    <option value="" disabled>
                                        Add a Service/Procedure...
                                    </option>
                                    {Object.entries(servicesByCategory).map(([cat, svcs]) => (
                                        <optgroup key={cat} label={cat}>
                                            {svcs.map((s) => (
                                                <option key={s.test_type_id} value={s.test_type_id}>
                                                    {s.test_name}
                                                </option>
                                            ))}
                                        </optgroup>
                                    ))}
                                </FormSelect>
                                <ul className="divide-y divide-tone-100 mb-0">
                                    {data.requested_service_items.map((s) => (
                                        <li
                                            key={s.test_type_id}
                                            className="px-4 flex justify-between items-center bg-tint mb-2 rounded-lg border-0 py-2"
                                        >
                                            <div>
                                                <span className="font-semibold text-ink block text-sm">
                                                    {s.test_name}
                                                </span>
                                                <span className="text-muted" style={{ fontSize: '.7rem' }}>
                                                    {s.category}
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                aria-label={`Remove service ${s.test_name}`}
                                                onClick={() => removeServiceItem(s.test_type_id)}
                                                className={cx(BUTTON_SM, 'text-red-700')}
                                            >
                                                <Icon name="times" />
                                            </button>
                                        </li>
                                    ))}
                                    {data.requested_service_items.length === 0 && (
                                        <li className="py-3 border-0 bg-transparent text-muted text-sm px-0">
                                            <em>No services selected.</em>
                                        </li>
                                    )}
                                </ul>

                                <h6 className="font-semibold mb-4 mt-6 text-muted text-sm border-t border-tone-100 pt-4">
                                    Surgeries
                                </h6>
                                <FormSelect
                                    className="mb-6"
                                    placeholder={null}
                                    onChange={(e) => {
                                        addProcedure(e.target.value);
                                        e.target.value = '';
                                    }}
                                    defaultValue=""
                                >
                                    <option value="" disabled>
                                        Add a Surgery...
                                    </option>
                                    {medical_procedures.map((p) => (
                                        <option key={p.procedure_id} value={p.procedure_id}>
                                            {p.name}
                                        </option>
                                    ))}
                                </FormSelect>
                                <ul className="divide-y divide-tone-100 mb-0">
                                    {data.requested_procedures.map((p) => (
                                        <li
                                            key={p.procedure_id}
                                            className="px-4 flex justify-between items-center bg-tint mb-2 rounded-lg border-0 py-2"
                                        >
                                            <div>
                                                <span className="font-semibold text-ink block text-sm">{p.name}</span>
                                                <span className="text-muted" style={{ fontSize: '.7rem' }}>
                                                    {p.category}
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                aria-label={`Remove procedure ${p.name}`}
                                                onClick={() => removeProcedure(p.procedure_id)}
                                                className={cx(BUTTON_SM, 'text-red-700')}
                                            >
                                                <Icon name="times" />
                                            </button>
                                        </li>
                                    ))}
                                    {data.requested_procedures.length === 0 && (
                                        <li className="py-3 border-0 bg-transparent text-muted text-sm px-0">
                                            <em>No surgeries selected.</em>
                                        </li>
                                    )}
                                </ul>
                            </div>

                            {/* Prescriptions Column */}
                            <div className="col-span-12 lg:col-span-4">
                                <h6 className="font-semibold mb-4 text-muted text-sm">Prescriptions</h6>

                                {prescriptions.length > 0 && (
                                    <div className="mb-6">
                                        <h6 className="text-xs font-semibold text-accent mb-2">Already Prescribed</h6>
                                        <ul className="divide-y divide-tone-100 mb-0">
                                            {prescriptions.map((rx) => (
                                                <li
                                                    key={rx.prescription_id}
                                                    className="px-4 flex justify-between items-center bg-tint mb-2 rounded-lg border-0 py-2"
                                                >
                                                    <div>
                                                        <span className="font-semibold text-ink block text-sm">
                                                            Prescription #{rx.prescription_id}
                                                        </span>
                                                        <span className="text-muted text-xs capitalize">
                                                            {rx.status || 'pending'}
                                                        </span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        className={BUTTON_SM}
                                                        onClick={() =>
                                                            router.visit(
                                                                route('prescriptions.show', rx.prescription_id),
                                                            )
                                                        }
                                                    >
                                                        View
                                                    </button>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}

                                <div className="mb-4">
                                    <DashboardSelect
                                        options={medications.map((m) => ({
                                            value: m.medication_id,
                                            label: `${m.medication_name} ${m.strength || ''}`,
                                            sublabel: m.medication_type,
                                        }))}
                                        placeholder="Search medications..."
                                        onChange={(val) => val && setNewRx((prev) => ({ ...prev, medication_id: val }))}
                                    />
                                    {newRx.medication_id && (
                                        <div className="tibu-card border-0 bg-tint rounded-xl p-4 mt-2">
                                            <div className="tibu-row gap-2 mb-2">
                                                <div className="col-span-6">
                                                    <TextInput
                                                        type="text"
                                                        placeholder="Dosage"
                                                        value={newRx.dosage}
                                                        onChange={(e) =>
                                                            setNewRx((p) => ({ ...p, dosage: e.target.value }))
                                                        }
                                                    />
                                                </div>
                                                <div className="col-span-6">
                                                    <FormSelect
                                                        placeholder={null}
                                                        value={newRx.frequency}
                                                        onChange={(e) =>
                                                            setNewRx((p) => ({ ...p, frequency: e.target.value }))
                                                        }
                                                    >
                                                        <option value="">Frequency</option>
                                                        <option value="OD">Once Daily (OD)</option>
                                                        <option value="BD">Twice Daily (BD)</option>
                                                        <option value="TDS">Three times (TDS)</option>
                                                        <option value="QDS">Four times (QDS)</option>
                                                        <option value="PRN">As Needed (PRN)</option>
                                                        <option value="STAT">Immediately (STAT)</option>
                                                    </FormSelect>
                                                </div>
                                            </div>
                                            <div className="tibu-row gap-2 mb-2">
                                                <div className="col-span-6">
                                                    <TextInput
                                                        type="text"
                                                        placeholder="Duration (e.g. 5 days)"
                                                        value={newRx.duration}
                                                        onChange={(e) =>
                                                            setNewRx((p) => ({ ...p, duration: e.target.value }))
                                                        }
                                                    />
                                                </div>
                                                <div className="col-span-6">
                                                    <TextInput
                                                        type="text"
                                                        placeholder="Instructions"
                                                        value={newRx.instructions}
                                                        onChange={(e) =>
                                                            setNewRx((p) => ({ ...p, instructions: e.target.value }))
                                                        }
                                                    />
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={addPrescription}
                                                className={cx(BUTTON_ACCENT_SM, 'w-full justify-center')}
                                            >
                                                <Icon name="plus" className="mr-1" /> Add to Prescription
                                            </button>
                                        </div>
                                    )}
                                </div>
                                <ul className="divide-y divide-tone-100 mb-0">
                                    {(data.requested_prescriptions || []).map((rx, idx) => (
                                        <li
                                            key={idx}
                                            className="px-4 flex justify-between items-center bg-tint mb-2 rounded-lg border-0 py-2"
                                        >
                                            <div>
                                                <span className="font-semibold text-ink block text-sm">
                                                    {rx.medication_name}
                                                </span>
                                                <span className="text-muted" style={{ fontSize: '.7rem' }}>
                                                    {rx.dosage} | {rx.frequency} | {rx.duration}
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                aria-label={`Remove prescription for ${rx.medication_name}`}
                                                onClick={() => removePrescription(idx)}
                                                className={cx(BUTTON_SM, 'text-red-700')}
                                            >
                                                <Icon name="times" />
                                            </button>
                                        </li>
                                    ))}
                                    {(!data.requested_prescriptions || data.requested_prescriptions.length === 0) && (
                                        <li className="py-3 border-0 bg-transparent text-muted text-sm px-0">
                                            <em>No prescriptions added.</em>
                                        </li>
                                    )}
                                </ul>
                            </div>
                        </div>
                    </FormSection>
                </div>

                <ImpressionPlanSection data={data} setData={setData} errors={errors} />
            </form>

            {/* Toast / Modals */}

            <ConfirmDialog
                show={showLabConfirmModal}
                title="Send services to the lab?"
                message="Request the items in the Services list as lab tests and bill them to the patient now."
                confirmLabel="Send to lab and save"
                onConfirm={confirmMoveToLabs}
                onClose={() => setShowLabConfirmModal(false)}
            />

            {/* Lab Result Detail Modal */}
            {selectedLabRequest && (
                <InfoModal
                    show={!!selectedLabRequest}
                    onClose={() => setSelectedLabRequest(null)}
                    title={selectedLabRequest.test_type?.test_name || 'Lab Result'}
                    subtitle="Laboratory Results"
                    tabs={getLabResultTabs(selectedLabRequest)}
                />
            )}

            <ConsultationDraftSwitcher drafts={consultationDrafts.data || []} />
        </AuthenticatedLayout>
    );
}

Edit.layout = AuthenticatedLayout.persistent;
