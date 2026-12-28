import { formatPatientId } from '@/Ui/PatientTableCell';
import { formatLabel } from '@/Utils/formatUtils';
import PrintLayout, {
    MUTED,
    PRINT_LABEL,
    PrintSection as Section,
    PrintField as Field,
    PrintSignatures,
    clinicContact,
} from '@/Layouts/PrintLayout';
import { toLocalISO } from '@/Utils/dateUtils';

export default function Print({ consultation, clinic_settings = {} }) {
    const patient = consultation.patient?.user;
    const doctor = consultation.doctor?.user;
    const vitals = consultation.vital_signs || {};
    const menstrual = consultation.menstrual_history || {};

    return (
        <PrintLayout
            title="Clinical Consultation Record"
            reference={`CON-${consultation.consultation_id}`}
            date={consultation.consultation_date && toLocalISO(consultation.consultation_date).slice(0, 10)}
            meta={<div className={`${MUTED} uppercase`}>{formatLabel(consultation.consultation_status)}</div>}
            contact={clinicContact(clinic_settings)}
            footer="Computer-generated clinical record"
        >
            <div className="mb-4 grid grid-cols-2 gap-6">
                <div>
                    <Field label="Patient" value={`${patient?.first_name || ''} ${patient?.last_name || ''}`.trim()} />
                    <Field label="Patient ID" value={formatPatientId(consultation.patient_id)} />
                </div>
                <div className="text-right">
                    <Field label="Attending Physician" value={doctor ? `Dr. ${doctor.last_name}` : '—'} />
                    <Field label="Walk-in" value={consultation.is_walk_in ? 'Yes' : 'No'} />
                </div>
            </div>

            <Section title="Chief Complaint & Present Illness">
                <Field label="Chief Complaint" value={consultation.chief_complaint} />
                <Field label="History of Present Illness" value={consultation.history_present_illness} />
            </Section>

            <Section title="Clinical Background">
                <div className="grid grid-cols-2 gap-6">
                    <div>
                        <Field label="Past Medical History" value={consultation.past_medical_history} />
                        <Field label="Surgical History" value={consultation.surgical_history} />
                    </div>
                    <div>
                        <Field label="Family History" value={consultation.family_history} />
                        <Field label="Social History" value={consultation.social_history} />
                    </div>
                </div>
            </Section>

            {(consultation.parity ||
                consultation.current_pregnancy ||
                consultation.contraceptive_history ||
                consultation.obstetric_history ||
                consultation.past_obstetric?.length > 0) && (
                <Section title="Reproductive History">
                    <Field label="Parity" value={consultation.parity} />
                    <Field label="Current Pregnancy" value={consultation.current_pregnancy} />
                    <Field label="Contraceptive History" value={consultation.contraceptive_history} />
                    <Field label="Cervical Screening" value={consultation.cervical_screening} />
                    {consultation.obstetric_history && (
                        <Field label="Obstetric History Notes" value={consultation.obstetric_history} />
                    )}
                    {menstrual.last_period_date && (
                        <Field label="LMP" value={`${menstrual.last_period_date} (${menstrual.regularity || '—'})`} />
                    )}
                    {consultation.past_obstetric?.length > 0 && (
                        <>
                            <div className={`${PRINT_LABEL} mb-1`}>Past pregnancies</div>
                            <table className="!mb-0 text-[0.9em]">
                                <thead>
                                    <tr>
                                        <th>Year</th>
                                        <th>Place</th>
                                        <th>Duration</th>
                                        <th>Mode</th>
                                        <th>Outcome</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {consultation.past_obstetric.map((rec, i) => (
                                        <tr key={i}>
                                            <td>{rec.year}</td>
                                            <td>{rec.place_of_birth}</td>
                                            <td>{rec.duration}</td>
                                            <td>{rec.mode_of_delivery}</td>
                                            <td>{rec.outcome}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </>
                    )}
                </Section>
            )}

            {Object.keys(vitals).some((k) => vitals[k]) && (
                <Section title="Vital Signs">
                    <div className="grid grid-cols-4 gap-4 text-[0.9em]">
                        {vitals.blood_pressure && (
                            <div>
                                BP: <strong>{vitals.blood_pressure}</strong>
                            </div>
                        )}
                        {vitals.temperature && (
                            <div>
                                Temp: <strong>{vitals.temperature}°C</strong>
                            </div>
                        )}
                        {vitals.heart_rate && (
                            <div>
                                Pulse: <strong>{vitals.heart_rate}</strong>
                            </div>
                        )}
                        {vitals.weight && (
                            <div>
                                Weight: <strong>{vitals.weight} kg</strong>
                            </div>
                        )}
                    </div>
                </Section>
            )}

            <Section title="Examination">
                <Field label="Review of Systems" value={consultation.review_of_systems} />
                <Field label="General Examination" value={consultation.general_examination} />
                <Field label="Systems Examination" value={consultation.systems_examination} />
            </Section>

            <Section title="Assessment & Plan">
                <Field label="Diagnosis" value={consultation.diagnosis} />
                <Field label="Treatment Plan" value={consultation.treatment_plan} />
                <Field label="Follow-up Instructions" value={consultation.follow_up_instructions} />
                <Field label="Notes" value={consultation.notes} />
            </Section>

            <PrintSignatures labels={['Attending Physician Signature']} />
        </PrintLayout>
    );
}
