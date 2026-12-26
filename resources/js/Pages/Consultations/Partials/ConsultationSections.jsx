import FormSection from '@/Ui/FormSection';
import FormSelect from '@/Ui/FormSelect';
import FormField from '@/Ui/FormField';
import Checkbox from '@/Ui/Checkbox';
import Notice from '@/Ui/Notice';
import { BUTTON_SM } from '@/Ui/Buttons';
import TextInput from '@/Ui/TextInput';
import TextArea from '@/Ui/TextArea';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

/*
 * The clinical sections of a consultation, shared by the Create and Edit
 * pages. Each takes the page's useForm() state plus the helpers from
 * useConsultationForm().
 */

/** Complaints, history, gynae/obstetric (female or partner context), review of systems, examination. */
export function ClinicalHistorySections({
    data,
    setData,
    errors,
    helpers,
    patientGender,
    isPartnerContext,
    setIsPartnerContext,
    skipRepro,
    setSkipRepro,
    patientClinical,
    historyNotice = null,
}) {
    const { setNestedData, addObstetricRecord, removeObstetricRecord, updateObstetricRecord } = helpers;

    return (
        <>
            {/* 2. Complaints & History of Present Illness */}
            <div className="col-span-12 lg:col-span-6">
                <FormSection title="Chief Complaints & HPI" navLabel="Complaints" className="h-full">
                    <FormField label="Chief Complaints" error={errors.chief_complaint} className="mb-4">
                        <TextArea
                            invalid={!!errors.chief_complaint}
                            rows={3}
                            value={data.chief_complaint}
                            onChange={(e) => setData('chief_complaint', e.target.value)}
                            placeholder="Key symptoms reported by patient..."
                        />
                    </FormField>
                    <FormField label="History of Present Illness" className="mb-0">
                        <TextArea
                            rows={5}
                            value={data.history_present_illness}
                            onChange={(e) => setData('history_present_illness', e.target.value)}
                            placeholder="Detailed narrative of the illness..."
                        />
                    </FormField>
                </FormSection>
            </div>

            {/* 3. Medical & Surgical History */}
            <div className="col-span-12 lg:col-span-6">
                <FormSection title="Medical & Surgical History" navLabel="History" className="h-full">
                    {(patientClinical?.allergies || patientClinical?.chronic_diseases) && (
                        <Notice tone="warning" title="From the patient's profile" className="mb-4">
                            {patientClinical.allergies && (
                                <p>
                                    <span className="font-semibold">Allergies:</span> {patientClinical.allergies}
                                </p>
                            )}
                            {patientClinical.chronic_diseases && (
                                <p>
                                    <span className="font-semibold">Chronic conditions:</span>{' '}
                                    {patientClinical.chronic_diseases}
                                </p>
                            )}
                        </Notice>
                    )}
                    {historyNotice}
                    <FormField label="Past Medical History" className="mb-4">
                        <TextArea
                            rows={2}
                            value={data.past_medical_history}
                            onChange={(e) => setData('past_medical_history', e.target.value)}
                            placeholder="Chronic conditions, allergies, past illnesses..."
                        />
                    </FormField>
                    <FormField label="Surgical History" className="mb-4">
                        <TextArea
                            rows={2}
                            value={data.surgical_history}
                            onChange={(e) => setData('surgical_history', e.target.value)}
                            placeholder="Past surgeries and procedures..."
                        />
                    </FormField>
                    <div className="tibu-row gap-x-6">
                        <FormField label="Family History" className="col-span-12 md:col-span-6">
                            <TextArea
                                rows={2}
                                value={data.family_history}
                                onChange={(e) => setData('family_history', e.target.value)}
                            />
                        </FormField>
                        <FormField label="Social History" className="col-span-12 md:col-span-6">
                            <TextArea
                                rows={2}
                                value={data.social_history}
                                onChange={(e) => setData('social_history', e.target.value)}
                            />
                        </FormField>
                    </div>
                </FormSection>
            </div>

            {/* 4. Gynaecological History */}
            {(patientGender === 'female' || isPartnerContext) && !skipRepro && (
                <div className="col-span-12">
                    <FormSection
                        title="Gynaecological History"
                        navLabel="Gynae"
                        icon="venus"
                        actions={
                            <Checkbox
                                asSwitch
                                id="skipRepro"
                                label="Does not apply"
                                checked={skipRepro}
                                onChange={(e) => setSkipRepro(e.target.checked)}
                            />
                        }
                    >
                        <div className="tibu-row gap-6 mb-6">
                            <div className="col-span-12 lg:col-span-6 border-r border-tone-100">
                                <h6 className="text-muted text-sm font-semibold mb-4">Menstrual History</h6>
                                <div className="tibu-row gap-4">
                                    <FormField label="LMP Date" className="col-span-12 md:col-span-6">
                                        <TextInput
                                            type="date"
                                            value={data.menstrual_history.last_period_date}
                                            onChange={(e) =>
                                                setNestedData('menstrual_history', 'last_period_date', e.target.value)
                                            }
                                        />
                                    </FormField>
                                    <FormField label="Regularity" className="col-span-12 md:col-span-6">
                                        <FormSelect
                                            value={data.menstrual_history.regularity}
                                            onChange={(e) =>
                                                setNestedData('menstrual_history', 'regularity', e.target.value)
                                            }
                                            options={[
                                                { value: 'regular', label: 'Regular' },
                                                { value: 'irregular', label: 'Irregular' },
                                            ]}
                                        />
                                    </FormField>
                                    <FormField label="Duration (Days)" className="col-span-12 md:col-span-6">
                                        <TextInput
                                            type="number"
                                            placeholder="e.g. 5"
                                            value={data.menstrual_history.flow_duration}
                                            onChange={(e) =>
                                                setNestedData('menstrual_history', 'flow_duration', e.target.value)
                                            }
                                        />
                                    </FormField>
                                    <FormField label="Dysmenorrhea" className="col-span-12 md:col-span-6">
                                        <FormSelect
                                            value={data.menstrual_history.dysmenorrhea}
                                            onChange={(e) =>
                                                setNestedData('menstrual_history', 'dysmenorrhea', e.target.value)
                                            }
                                            options={[
                                                { value: 'none', label: 'None' },
                                                { value: 'mild', label: 'Mild' },
                                                { value: 'moderate', label: 'Moderate' },
                                                { value: 'severe', label: 'Severe' },
                                            ]}
                                        />
                                    </FormField>
                                </div>
                            </div>
                            <div className="col-span-12 lg:col-span-6">
                                <FormField label="Cervical Cancer Screening / Pap Smear" className="mb-4">
                                    <TextArea
                                        rows={2}
                                        placeholder="Date of last test, results..."
                                        value={data.cervical_screening}
                                        onChange={(e) => setData('cervical_screening', e.target.value)}
                                    />
                                </FormField>
                                <div className="tibu-row gap-2">
                                    <FormField label="Contraceptive Method" className="col-span-12 md:col-span-7 mb-4">
                                        <FormSelect
                                            value={data.contraceptive_history}
                                            onChange={(e) => setData('contraceptive_history', e.target.value)}
                                            options={[
                                                { value: '', label: 'Select Method...' },
                                                { value: 'none', label: 'None / Barrier' },
                                                { value: 'pill', label: 'Oral Combined Pill' },
                                                { value: 'injection', label: 'Depo Injection' },
                                                { value: 'implant', label: 'Hormonal Implant' },
                                                { value: 'iud', label: 'IUD (Coil)' },
                                                { value: 'tubal', label: 'Tubal Ligation' },
                                                { value: 'vasectomy', label: 'Vasectomy' },
                                                { value: 'natural', label: 'Natural / Calendar' },
                                                { value: 'emergency', label: 'Emergency Pill' },
                                            ]}
                                        />
                                    </FormField>
                                    <FormField label="Sexual Health Notes" className="col-span-12 md:col-span-5 mb-4">
                                        <TextInput
                                            type="text"
                                            value={data.sexual_history}
                                            onChange={(e) => setData('sexual_history', e.target.value)}
                                        />
                                    </FormField>
                                </div>
                                <FormField label="Gynecological History / Notes" className="mt-4">
                                    <TextArea
                                        rows={3}
                                        placeholder="Previous gynecological conditions, surgeries, findings..."
                                        value={data.gynecological_history}
                                        onChange={(e) => setData('gynecological_history', e.target.value)}
                                    />
                                </FormField>
                            </div>
                        </div>
                    </FormSection>
                </div>
            )}

            {/* 5. Obstetric History */}
            {(patientGender === 'female' || isPartnerContext) && !skipRepro && (
                <div className="col-span-12">
                    <FormSection
                        title="Obstetric History"
                        navLabel="Obstetric"
                        icon="baby-carriage"
                        headerVariant="subtle-purple"
                    >
                        <div className="tibu-row gap-4 mb-6">
                            <FormField label="Parity (Para X+Y)" className="col-span-12 md:col-span-4">
                                <TextInput
                                    type="text"
                                    placeholder="e.g. 2+0"
                                    value={data.parity}
                                    onChange={(e) => setData('parity', e.target.value)}
                                />
                            </FormField>
                            <FormField label="Current Pregnancy Notes" className="col-span-12 md:col-span-8">
                                <TextInput
                                    type="text"
                                    placeholder="Any details on current pregnancy..."
                                    value={data.current_pregnancy}
                                    onChange={(e) => setData('current_pregnancy', e.target.value)}
                                />
                            </FormField>
                        </div>

                        <div className="mb-6">
                            <FormField label="Obstetric History Notes" className="">
                                <TextArea
                                    rows={2}
                                    placeholder="Additional obstetric history notes..."
                                    value={data.obstetric_history}
                                    onChange={(e) => setData('obstetric_history', e.target.value)}
                                />
                            </FormField>
                        </div>

                        <h6 className="text-muted text-sm font-semibold border-b border-tone-100 pb-2 mb-4">
                            Past Pregnancies
                            <button type="button" onClick={addObstetricRecord} className={cx(BUTTON_SM, 'ml-4')}>
                                <Icon name="plus" className="mr-1" /> Add Record
                            </button>
                        </h6>

                        {data.past_obstetric.length === 0 && (
                            <p className="text-muted text-sm italic">No past pregnancy records added.</p>
                        )}

                        {data.past_obstetric.map((rec, idx) => (
                            <div key={idx} className="bg-tint p-4 rounded-lg mb-4 relative border border-tone-100">
                                <button
                                    type="button"
                                    onClick={() => removeObstetricRecord(idx)}
                                    className={cx(BUTTON_SM, 'text-red-700 absolute top-0 right-0 m-2')}
                                    title="Remove"
                                >
                                    <Icon name="times" />
                                </button>
                                <div className="tibu-row gap-2">
                                    <div className="col-span-12 md:col-span-2">
                                        <TextInput
                                            type="text"
                                            placeholder="Year"
                                            value={rec.year}
                                            onChange={(e) => updateObstetricRecord(idx, 'year', e.target.value)}
                                        />
                                    </div>
                                    <div className="col-span-12 md:col-span-3">
                                        <TextInput
                                            type="text"
                                            placeholder="Place of Birth"
                                            value={rec.place_of_birth}
                                            onChange={(e) =>
                                                updateObstetricRecord(idx, 'place_of_birth', e.target.value)
                                            }
                                        />
                                    </div>
                                    <div className="col-span-12 md:col-span-2">
                                        <TextInput
                                            type="text"
                                            placeholder="Duration"
                                            value={rec.duration}
                                            onChange={(e) => updateObstetricRecord(idx, 'duration', e.target.value)}
                                        />
                                    </div>
                                    <div className="col-span-12 md:col-span-3">
                                        <TextInput
                                            type="text"
                                            placeholder="Mode of Delivery"
                                            value={rec.mode_of_delivery}
                                            onChange={(e) =>
                                                updateObstetricRecord(idx, 'mode_of_delivery', e.target.value)
                                            }
                                        />
                                    </div>
                                    <div className="col-span-12 md:col-span-2">
                                        <TextInput
                                            type="text"
                                            placeholder="Outcome"
                                            value={rec.outcome}
                                            onChange={(e) => updateObstetricRecord(idx, 'outcome', e.target.value)}
                                        />
                                    </div>
                                    <div className="col-span-12 md:col-span-2">
                                        <TextInput
                                            type="text"
                                            placeholder="Sex"
                                            value={rec.sex}
                                            onChange={(e) => updateObstetricRecord(idx, 'sex', e.target.value)}
                                        />
                                    </div>
                                    <div className="col-span-12 md:col-span-2">
                                        <TextInput
                                            type="text"
                                            placeholder="Weight"
                                            value={rec.weight}
                                            onChange={(e) => updateObstetricRecord(idx, 'weight', e.target.value)}
                                        />
                                    </div>
                                    <div className="col-span-12 md:col-span-8">
                                        <TextInput
                                            type="text"
                                            placeholder="Complications"
                                            value={rec.complications}
                                            onChange={(e) =>
                                                updateObstetricRecord(idx, 'complications', e.target.value)
                                            }
                                        />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </FormSection>
                </div>
            )}

            {/* Male/Non-Female Context Trigger */}
            {patientGender !== 'female' && !isPartnerContext && (
                <div className="col-span-12">
                    <div className="tibu-card border-0 bg-tint p-6 rounded-2xl text-center shadow-sm">
                        <p className="text-muted mb-4 italic text-sm">
                            Reproductive & Obstetric sections are hidden for {patientGender} patients.
                        </p>
                        <div className="flex justify-center">
                            <Checkbox
                                id="partnerContext"
                                label="Show the reproductive sections (partner context)"
                                labelClassName="font-semibold text-accent"
                                checked={isPartnerContext}
                                onChange={(e) => setIsPartnerContext(e.target.checked)}
                            />
                        </div>
                    </div>
                </div>
            )}

            {/* 6. Review of Systems */}
            <div className="col-span-12">
                <FormSection title="Review of Systems" navLabel="Review">
                    <div className="tibu-row gap-6">
                        <FormField label="Review of Systems" className="col-span-12">
                            <TextArea
                                rows={3}
                                placeholder="Systematic review of systems..."
                                value={data.review_of_systems}
                                onChange={(e) => setData('review_of_systems', e.target.value)}
                            />
                        </FormField>
                    </div>
                </FormSection>
            </div>

            {/* 7. Physical Examination */}
            <div className="col-span-12">
                <FormSection title="Physical Examination" navLabel="Examination">
                    <div className="tibu-row gap-6">
                        <FormField label="General Examination" className="col-span-12 md:col-span-6">
                            <TextArea
                                rows={3}
                                placeholder="General appearance..."
                                value={data.general_examination}
                                onChange={(e) => setData('general_examination', e.target.value)}
                            />
                        </FormField>
                        <FormField label="Specific Systems Examination" className="col-span-12 md:col-span-6">
                            <TextArea
                                rows={3}
                                placeholder="Detailed findings..."
                                value={data.systems_examination}
                                onChange={(e) => setData('systems_examination', e.target.value)}
                            />
                        </FormField>
                    </div>
                </FormSection>
            </div>
        </>
    );
}

/** Diagnosis, treatment plan, follow-up instructions and notes. */
export function ImpressionPlanSection({ data, setData, errors }) {
    return (
        <div className="col-span-12">
            <FormSection
                title="Impression & Management Plan"
                navLabel="Plan"
                icon="clipboard-check"
                className="border-l border-tone-100 border-4 border-emerald-500"
                headerVariant="subtle-success"
            >
                <FormField label="Impression / Diagnosis" error={errors.diagnosis} className="mb-4">
                    <TextArea rows={2} value={data.diagnosis} onChange={(e) => setData('diagnosis', e.target.value)} />
                </FormField>
                <FormField label="Treatment Plan" className="mb-4">
                    <TextArea
                        rows={4}
                        placeholder="Medications, general advice..."
                        value={data.treatment_plan}
                        onChange={(e) => setData('treatment_plan', e.target.value)}
                    />
                </FormField>
                <div className="tibu-row gap-x-6">
                    <FormField label="Follow-up Instructions" className="col-span-12 md:col-span-6">
                        <TextInput
                            type="text"
                            value={data.follow_up_instructions}
                            onChange={(e) => setData('follow_up_instructions', e.target.value)}
                        />
                    </FormField>
                    <FormField label="Internal Notes" className="col-span-12 md:col-span-6">
                        <TextInput type="text" value={data.notes} onChange={(e) => setData('notes', e.target.value)} />
                    </FormField>
                </div>
            </FormSection>
        </div>
    );
}
