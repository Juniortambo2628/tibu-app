import { PatientIdLabel } from '@/Ui/PatientTableCell';
import PrintLayout, { PrintField, PrintSignatures, clinicContact } from '@/Layouts/PrintLayout';

export default function Print({ prescription, clinic_settings = {} }) {
    const patient = prescription.patient?.user;
    const doctor = prescription.doctor;

    return (
        <PrintLayout
            title="Prescription"
            reference={`RX-${String(prescription.prescription_id).padStart(5, '0')}`}
            date={prescription.prescription_date}
            contact={clinicContact(clinic_settings)}
        >
            <div className="grid grid-cols-2 gap-6">
                <div>
                    <PrintField label="Patient">
                        <strong>
                            {patient?.first_name} {patient?.last_name}
                        </strong>
                        <PatientIdLabel id={prescription.patient_id} variant="short" as="div" />
                    </PrintField>
                </div>
                <div className="text-right">
                    <PrintField label="Prescriber">
                        <strong>Dr. {doctor?.last_name || doctor?.user?.last_name || 'Staff'}</strong>
                        <div>Status: {prescription.status}</div>
                    </PrintField>
                </div>
            </div>

            <table>
                <thead>
                    <tr>
                        <th>Medicine</th>
                        <th>Dosage</th>
                        <th>Frequency</th>
                        <th>Duration</th>
                    </tr>
                </thead>
                <tbody>
                    {(prescription.items || []).map((item, idx) => (
                        <tr key={idx}>
                            <td className="font-bold">{item.medication?.medication_name || item.medicine_name}</td>
                            <td>{item.dosage || '—'}</td>
                            <td>{item.frequency || '—'}</td>
                            <td>{item.duration || '—'}</td>
                        </tr>
                    ))}
                </tbody>
            </table>

            {prescription.notes && <PrintField label="Instructions" value={prescription.notes} />}

            <PrintSignatures labels={['Pharmacist Signature', 'Prescriber Signature']} />
        </PrintLayout>
    );
}
