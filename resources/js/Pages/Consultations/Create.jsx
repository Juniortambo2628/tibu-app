import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import FormSectionNav from '@/Ui/FormSectionNav';
import { toast } from 'react-hot-toast';
import { SegmentedControl } from '@okjt/ui';
import Notice from '@/Ui/Notice';
import { Head, Link, useForm, router } from '@inertiajs/react';
import DashboardSelect from '@/Ui/DashboardSelect';
import FormSection from '@/Ui/FormSection';
import FormField from '@/Ui/FormField';
import FormSelect from '@/Ui/FormSelect';
import QuickPatientModal from '@/Pages/Patients/Partials/QuickPatientModal';
import ConsultationDraftSwitcher from '@/Components/ConsultationDraftSwitcher';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import { useState, useEffect, useRef, useCallback } from 'react';

import { toLocalISO } from '@/Utils/dateUtils';
import { facilityUrl } from '@/Utils/facilityUrl';
import useConfirmAction from '@/Hooks/useConfirmAction';
import useConsultationForm from './Partials/useConsultationForm';
import { ClinicalHistorySections, ImpressionPlanSection } from './Partials/ConsultationSections';
import FormActions from '@/Ui/FormActions';
import Modal, { ModalFooter, ModalHeader } from '@/Ui/Modal';
import { BUTTON, BUTTON_SM } from '@/Ui/Buttons';
import TextInput from '@/Ui/TextInput';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

const AUTOSAVE_KEY = 'tibu_consultation_draft';
const AUTOSAVE_INTERVAL = 15000; // 15 seconds

export default function Create({
    doctors,
    medical_procedures = [],
    lab_test_types = [],
    procedure_services = [],
    appointment_id,
    preselected_patient_id,
    preselected_patient_label,
    preselected_patient_gender,
    preselected_doctor_id,
    preselected_doctor_label,
    latest_height,
    priority = 'normal',
    auth = { user: { role: 'doctor' } },
    latest_vitals,
    history_prefill = null,
    patient_clinical = null,
    ...props
}) {
    const confirmAction = useConfirmAction();
    const consultationDrafts = props.drafts || { data: [] };
    console.log('Consultation Create Props:', {
        appointment_id,
        preselected_patient_id,
        preselected_patient_label,
        preselected_doctor_id,
        latest_vitals,
    });

    // Try to restore draft from localStorage
    const loadDraft = useCallback(() => {
        try {
            const saved = localStorage.getItem(AUTOSAVE_KEY);
            if (saved) {
                const draftData = JSON.parse(saved);
                const isSameAppointment = appointment_id && draftData.appointment_id == appointment_id;
                const isSamePatient = preselected_patient_id && draftData.patient_id == preselected_patient_id;
                const isGeneralWalkInMatch = !appointment_id && !preselected_patient_id && !draftData.appointment_id;

                if (isSameAppointment || isSamePatient || isGeneralWalkInMatch) {
                    return draftData;
                }
            }
        } catch {
            /* ignore corrupt data */
        }
        return null;
    }, [appointment_id, preselected_patient_id]);

    const initialDraft = useRef(loadDraft());
    const prefill = initialDraft.current ? {} : history_prefill || {};

    const defaultMenstrualHistory = prefill.menstrual_history || {
        last_period_date: '',
        regularity: 'regular',
        flow_duration: '',
        dysmenorrhea: 'none',
    };

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [quickPatientLabel, setQuickPatientLabel] = useState(
        initialDraft.current?.patient_label || preselected_patient_label || '',
    );
    const [showLabConfirmModal, setShowLabConfirmModal] = useState(false);
    const [patientGender, setPatientGender] = useState(preselected_patient_gender || 'unknown');
    const [isPartnerContext, setIsPartnerContext] = useState(false);
    const [skipRepro, setSkipRepro] = useState(false);
    const [autosaveStatus, setAutosaveStatus] = useState('');
    const autosaveTimerRef = useRef(null);

    const [showDraftAlert, setShowDraftAlert] = useState(false);
    const isDiscardingRef = useRef(false);

    useEffect(() => {
        if (initialDraft.current) {
            setShowDraftAlert(true);
        }
    }, []);

    const { data, setData, post, errors, transform } = useForm({
        patient_id: initialDraft.current?.patient_id || preselected_patient_id || '',
        patient_label: initialDraft.current?.patient_label || preselected_patient_label || '',
        doctor_id: initialDraft.current?.doctor_id || preselected_doctor_id || '',
        doctor_label: initialDraft.current?.doctor_label || preselected_doctor_label || '',
        appointment_id: appointment_id || '',
        consultation_date: initialDraft.current?.consultation_date || toLocalISO(),
        priority: initialDraft.current?.priority || priority || 'normal',
        is_walk_in: !appointment_id,
        status: 'pending',

        // Vitals
        vital_signs: initialDraft.current?.vital_signs || {
            blood_pressure: latest_vitals?.blood_pressure || '',
            temperature: latest_vitals?.temperature || '',
            heart_rate: latest_vitals?.heart_rate || '',
            respiratory_rate: latest_vitals?.respiratory_rate || '',
            oxygen_saturation: latest_vitals?.oxygen_saturation || '',
            weight: latest_vitals?.weight || '',
            height: latest_vitals?.height || latest_height || '',
            bmi: latest_vitals?.bmi || '',
        },

        // Chief Complaint
        chief_complaint: initialDraft.current?.chief_complaint || '',
        history_present_illness: initialDraft.current?.history_present_illness || '',

        // Gynaecological History
        menstrual_history: initialDraft.current?.menstrual_history || defaultMenstrualHistory,
        cervical_screening: initialDraft.current?.cervical_screening || prefill.cervical_screening || '',
        contraceptive_history: initialDraft.current?.contraceptive_history || prefill.contraceptive_history || '',
        sexual_history: initialDraft.current?.sexual_history || prefill.sexual_history || '',
        gynecological_history: initialDraft.current?.gynecological_history || prefill.gynecological_history || '',

        // Obstetric History
        parity: initialDraft.current?.parity || prefill.parity || '',
        current_pregnancy: initialDraft.current?.current_pregnancy || prefill.current_pregnancy || '',
        past_obstetric: initialDraft.current?.past_obstetric || prefill.past_obstetric || [],
        obstetric_history: initialDraft.current?.obstetric_history || prefill.obstetric_history || '',

        // Medical & Surgical
        past_medical_history: initialDraft.current?.past_medical_history || prefill.past_medical_history || '',
        surgical_history: initialDraft.current?.surgical_history || prefill.surgical_history || '',

        // Family & Social
        family_history: initialDraft.current?.family_history || prefill.family_history || '',
        social_history: initialDraft.current?.social_history || prefill.social_history || '',

        // System Review & Examination
        review_of_systems: initialDraft.current?.review_of_systems || '',
        general_examination: initialDraft.current?.general_examination || '',
        systems_examination: initialDraft.current?.systems_examination || '',

        // Assessment & Plan
        diagnosis: initialDraft.current?.diagnosis || '',
        treatment_plan: initialDraft.current?.treatment_plan || '',
        follow_up_instructions: initialDraft.current?.follow_up_instructions || '',
        notes: initialDraft.current?.notes || '',

        // Clinical Services & Billing
        requested_procedures: initialDraft.current?.requested_procedures || [],
        requested_labs: initialDraft.current?.requested_labs || [],
        requested_service_items: initialDraft.current?.requested_service_items || [],
    });

    // ====== AUTOSAVE ======
    const saveDraft = useCallback(() => {
        if (isDiscardingRef.current) return;
        try {
            localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(data));
            setAutosaveStatus('Draft saved');
            window.dispatchEvent(new CustomEvent('autosave', { detail: { status: 'saved' } }));
            setTimeout(() => setAutosaveStatus(''), 3000);
        } catch {
            /* storage full */
        }
    }, [data]);

    useEffect(() => {
        autosaveTimerRef.current = setInterval(saveDraft, AUTOSAVE_INTERVAL);
        return () => clearInterval(autosaveTimerRef.current);
    }, [saveDraft]);

    // Save on page unload
    useEffect(() => {
        const handleUnload = () => saveDraft();
        window.addEventListener('beforeunload', handleUnload);
        return () => window.removeEventListener('beforeunload', handleUnload);
    }, [saveDraft]);

    const clearDraft = async (force = false) => {
        if (force || (await confirmAction('Discard this draft? All unsaved progress for this session will be lost.'))) {
            isDiscardingRef.current = true;
            localStorage.removeItem(AUTOSAVE_KEY);
            setShowDraftAlert(false);
            setAutosaveStatus('');
            if (!force) window.location.reload();
        }
    };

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

    const historyNotice = history_prefill?.source_consultation_date && !initialDraft.current && (
        <Notice icon="history" className="mb-4">
            History prefilled from the visit on {history_prefill.source_consultation_date}.
            {history_prefill.source_consultation_id && (
                <Link
                    href={route('consultations.show', history_prefill.source_consultation_id)}
                    className="ml-1 font-semibold underline"
                >
                    View that visit
                </Link>
            )}
        </Notice>
    );

    // ====== SUBMIT ======
    const submit = (e, targetStatus = 'completed', moveLabs = false) => {
        if (e) e.preventDefault();

        // 1. If requesting labs and there are items in "Services" that might be labs
        if (
            targetStatus === 'in_progress' &&
            data.requested_service_items.length > 0 &&
            !showLabConfirmModal &&
            !moveLabs
        ) {
            setShowLabConfirmModal(true);
            return;
        }

        // Use transform to prepare data for submission without mutating current state
        transform((data) => ({
            ...data,
            status: targetStatus,
            requested_labs: moveLabs ? [...data.requested_labs, ...data.requested_service_items] : data.requested_labs,
            requested_service_items: moveLabs ? [] : data.requested_service_items,
        }));

        post(route('consultations.store'), {
            onSuccess: () => {
                clearDraft(true);
                toast.success(
                    targetStatus === 'completed'
                        ? 'Consultation concluded successfully!'
                        : 'Progress saved and labs requested.',
                );

                // Redirect logic based on action
                if (moveLabs) {
                    setTimeout(() => router.visit(route('lab.index')), 1500);
                } else if (targetStatus === 'completed') {
                    setTimeout(() => router.visit(route('dashboard')), 1500);
                }
            },
            onError: (errs) => {
                const errorMsg = Object.values(errs).flat().join(' | ');
                toast.error(`Save failed: ${errorMsg || 'Please check the form for errors.'}`);
            },
            preserveScroll: true,
        });
    };

    const confirmMoveToLabs = () => {
        setShowLabConfirmModal(false);
        submit(null, 'in_progress', true);
    };

    const skipMoveToLabs = () => {
        setShowLabConfirmModal(false);
        submit(null, 'in_progress');
    };

    // Group lab tests by category for better dropdown UX

    return (
        <AuthenticatedLayout
            headerTitle="Record Consultation"
            breadcrumbs={[
                { label: 'Consultations', url: route('consultations.index') },
                { label: 'New Record', active: true },
            ]}
        >
            <Head title="New Consultation" />

            <UnifiedToolbar
                autosaveStatus={autosaveStatus}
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
                        label: 'Save & request labs',
                        icon: 'vials',
                        onClick: (e) => submit(e, 'in_progress'),
                    },
                    {
                        label: 'Discard draft',
                        icon: 'trash-alt',
                        onClick: () => clearDraft(false),
                        color: 'danger',
                    },
                ].filter(Boolean)}
            />

            {/* Autosave indicator - Now managed by UnifiedToolbar center-top */}

            {showDraftAlert && (
                <Notice icon="history" title="Draft restored" className="mb-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <span>Your unsaved consultation has been recovered.</span>
                        <span className="flex gap-2">
                            <button type="button" className={BUTTON_SM} onClick={clearDraft}>
                                Discard draft
                            </button>
                            <button type="button" className={BUTTON_SM} onClick={() => setShowDraftAlert(false)}>
                                Keep it
                            </button>
                        </span>
                    </div>
                </Notice>
            )}

            <form onSubmit={(e) => submit(e, 'completed')} className="tibu-row gap-x-6 pb-12">
                <FormSectionNav
                    deps={[patientGender, isPartnerContext, skipRepro, auth?.user?.role]}
                    className="col-span-12"
                />
                {/* 1. Patient Biodata & Vitals */}
                <FormSection
                    title="Patient Biodata & Vitals"
                    navLabel="Patient & Vitals"
                    icon="user-injured"
                    className="overflow-visible"
                    bodyClassName="overflow-visible"
                >
                    <div className="tibu-row gap-4 mb-6">
                        <FormField
                            label="Patient"
                            required
                            error={errors.patient_id}
                            className="col-span-12 md:col-span-4"
                        >
                            <DashboardSelect
                                asyncUrl={facilityUrl('/patients/search')}
                                value={data.patient_id}
                                onChange={(val, opt) => {
                                    setData((d) => ({
                                        ...d,
                                        patient_id: val,
                                        patient_label: opt ? opt.label : '',
                                    }));
                                    if (opt) {
                                        setQuickPatientLabel(opt.label);
                                        if (opt.gender) setPatientGender(opt.gender.toLowerCase());
                                    }
                                }}
                                initialLabel={data.patient_label || quickPatientLabel || preselected_patient_label}
                                disabled={!!preselected_patient_id}
                                placeholder="Select Patient..."
                                onAddNew={() => setIsModalOpen(true)}
                                addNewLabel="Quick Register Walk-in"
                            />
                        </FormField>

                        <FormField
                            label="Attending Doctor"
                            required
                            error={errors.doctor_id}
                            className="col-span-12 md:col-span-4"
                        >
                            <FormSelect
                                invalid={!!errors.doctor_id}
                                value={data.doctor_id}
                                onChange={(e) => setData('doctor_id', e.target.value)}
                                options={doctors}
                            />
                        </FormField>

                        <FormField label="Date & Time" required className="col-span-12 md:col-span-4">
                            <div className="flex gap-2">
                                <TextInput
                                    type="datetime-local"
                                    className="min-w-0"
                                    value={data.consultation_date}
                                    onChange={(e) => setData('consultation_date', e.target.value)}
                                    required
                                />
                                <button
                                    type="button"
                                    className={BUTTON}
                                    title="Set to the current time"
                                    aria-label="Set to the current time"
                                    onClick={() => setData('consultation_date', toLocalISO())}
                                >
                                    <Icon name="clock" />
                                </button>
                            </div>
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

                    <h6 className="text-accent font-semibold text-xs mb-4 border-b border-tone-100 pb-2">
                        Vital Signs
                    </h6>
                    <div className="tibu-row gap-4">
                        <FormField label="BP (mmHg)" className="col-span-12 md:col-span-3">
                            <TextInput
                                type="text"
                                placeholder="120/80"
                                value={data.vital_signs.blood_pressure}
                                onChange={(e) => setNestedData('vital_signs', 'blood_pressure', e.target.value)}
                            />
                        </FormField>
                        <FormField label="Heart Rate (bpm)" className="col-span-12 md:col-span-3">
                            <TextInput
                                type="number"
                                placeholder="72"
                                value={data.vital_signs.heart_rate}
                                onChange={(e) => setNestedData('vital_signs', 'heart_rate', e.target.value)}
                            />
                        </FormField>
                        <FormField label="Temp (°C)" className="col-span-12 md:col-span-3">
                            <TextInput
                                type="number"
                                step="0.1"
                                placeholder="36.5"
                                value={data.vital_signs.temperature}
                                onChange={(e) => setNestedData('vital_signs', 'temperature', e.target.value)}
                            />
                        </FormField>
                        <FormField label="SpO2 (%)" className="col-span-12 md:col-span-3">
                            <TextInput
                                type="number"
                                placeholder="98"
                                value={data.vital_signs.oxygen_saturation}
                                onChange={(e) => setNestedData('vital_signs', 'oxygen_saturation', e.target.value)}
                            />
                        </FormField>
                        <FormField label="Weight (kg)" className="col-span-12 md:col-span-3">
                            <TextInput
                                type="number"
                                step="0.1"
                                placeholder="60.0"
                                value={data.vital_signs.weight}
                                onChange={(e) => setNestedData('vital_signs', 'weight', e.target.value)}
                            />
                        </FormField>
                        <FormField label="Height (cm)" className="col-span-12 md:col-span-3">
                            <TextInput
                                type="number"
                                placeholder="165"
                                value={data.vital_signs.height}
                                onChange={(e) => setNestedData('vital_signs', 'height', e.target.value)}
                            />
                        </FormField>
                    </div>
                </FormSection>

                {auth?.user?.role !== 'nurse' && (
                    <>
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
                            patientClinical={patient_clinical}
                            historyNotice={historyNotice}
                        />

                        {/* 7. Services, Procedures & Diagnostics — NO PRICING */}
                        <div className="col-span-12">
                            <FormSection
                                title="Services, Procedures & Diagnostics"
                                navLabel="Orders"
                                icon="microscope"
                                headerVariant="subtle-info"
                                className="overflow-visible"
                                bodyClassName="overflow-visible"
                            >
                                <div className="tibu-row gap-6 overflow-visible">
                                    {/* Lab Tests Column */}
                                    <div className="col-span-12 lg:col-span-4 border-r border-tone-100">
                                        <h6 className="font-semibold mb-4 text-muted text-sm">Laboratory Tests</h6>
                                        <DashboardSelect
                                            options={lab_test_types.map((l) => ({
                                                value: l.test_type_id,
                                                label: l.test_name,
                                                sublabel: l.category,
                                            }))}
                                            placeholder="Search lab tests..."
                                            value=""
                                            onChange={(val) => {
                                                if (val) addLab(val);
                                            }}
                                        />
                                        <ul className="divide-y divide-tone-100 mb-0">
                                            {data.requested_labs.map((l) => (
                                                <li
                                                    key={l.test_type_id}
                                                    className="px-4 flex justify-between items-center bg-tint mb-2 rounded-lg border-0 py-2"
                                                >
                                                    <div>
                                                        <span className="font-semibold text-ink block text-sm">
                                                            {l.test_name}
                                                        </span>
                                                        <span className="text-muted" style={{ fontSize: '.7rem' }}>
                                                            {l.category}
                                                        </span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => removeLab(l.test_type_id)}
                                                        className={cx(BUTTON_SM, 'text-red-700')}
                                                    >
                                                        <Icon name="times" />
                                                    </button>
                                                </li>
                                            ))}
                                            {data.requested_labs.length === 0 && (
                                                <li className="py-3 border-0 bg-transparent text-muted text-sm italic px-0">
                                                    No lab tests selected.
                                                </li>
                                            )}
                                        </ul>
                                    </div>

                                    {/* Services/Procedures Column */}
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
                                                        onClick={() => removeServiceItem(s.test_type_id)}
                                                        className={cx(BUTTON_SM, 'text-red-700')}
                                                    >
                                                        <Icon name="times" />
                                                    </button>
                                                </li>
                                            ))}
                                            {data.requested_service_items.length === 0 && (
                                                <li className="py-3 border-0 bg-transparent text-muted text-sm italic px-0">
                                                    No services selected.
                                                </li>
                                            )}
                                        </ul>
                                    </div>

                                    {/* Medical Procedures Column (from MedicalProcedure model) */}
                                    <div className="col-span-12 lg:col-span-4">
                                        <h6 className="font-semibold mb-4 text-muted text-sm">Surgeries</h6>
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
                                                        <span className="font-semibold text-ink block text-sm">
                                                            {p.name}
                                                        </span>
                                                        <span className="text-muted" style={{ fontSize: '.7rem' }}>
                                                            {p.category}
                                                        </span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => removeProcedure(p.procedure_id)}
                                                        className={cx(BUTTON_SM, 'text-red-700')}
                                                    >
                                                        <Icon name="times" />
                                                    </button>
                                                </li>
                                            ))}
                                            {data.requested_procedures.length === 0 && (
                                                <li className="py-3 border-0 bg-transparent text-muted text-sm italic px-0">
                                                    No surgeries selected.
                                                </li>
                                            )}
                                        </ul>
                                    </div>
                                </div>

                                <div className="mt-6 pt-4 border-t border-tone-100 text-muted text-sm">
                                    <Icon name="info-circle" className="mr-1" />
                                    Selected items will be automatically billed on the patient invoice upon consultation
                                    completion.
                                </div>
                            </FormSection>
                        </div>

                        <ImpressionPlanSection data={data} setData={setData} errors={errors} />
                    </>
                )}

                {/* Actions */}
            </form>

            <QuickPatientModal
                show={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onSuccess={(patient) => {
                    setData((d) => ({
                        ...d,
                        patient_id: patient.value,
                        patient_label: patient.label,
                    }));
                    setQuickPatientLabel(patient.label);
                    if (patient.gender) setPatientGender(patient.gender.toLowerCase());
                }}
            />

            {/* Lab Confirmation Modal */}
            <Modal show={showLabConfirmModal} onClose={() => setShowLabConfirmModal(false)} maxWidth="lg">
                <ModalHeader
                    title="Send these to the lab?"
                    subtitle={`${data.requested_service_items.length} item(s) are selected under Services, procedures and diagnostics. Register them as lab requests so they appear on the laboratory dashboard?`}
                    icon="microscope"
                    onClose={() => setShowLabConfirmModal(false)}
                />
                <ModalFooter className="mt-4">
                    <FormActions
                        submitLabel="Send to lab and save"
                        cancelLabel="Keep as services only"
                        onCancel={skipMoveToLabs}
                        onSubmit={confirmMoveToLabs}
                    />
                </ModalFooter>
            </Modal>

            {/* Context Switching Widget */}
            <ConsultationDraftSwitcher drafts={consultationDrafts.data || []} />
        </AuthenticatedLayout>
    );
}

Create.layout = AuthenticatedLayout.persistent;
