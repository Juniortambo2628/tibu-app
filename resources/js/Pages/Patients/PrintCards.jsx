import { useEffect } from 'react';
import { Head } from '@inertiajs/react';
import { formatPatientId } from '@/Ui/PatientTableCell';
import FacilityName from '@/Components/FacilityName';
import Icon from '@/Ui/Icon';

export default function PrintCards({ patients }) {
    useEffect(() => {
        // Open the print dialog once the page and its styles have loaded.
        setTimeout(() => {
            window.print();
        }, 800);
    }, []);

    return (
        <div className="min-h-screen bg-white p-10 print:p-0 print:[&_*]:[print-color-adjust:exact]">
            <Head title="Print patient cards" />
            <style>{'@media print { @page { margin: 0.5in; } }'}</style>

            <div className="flex flex-wrap items-start justify-center gap-10 pb-10">
                {patients.map((patient) => (
                    <div key={patient.patient_id} className="flex break-inside-avoid items-center gap-6">
                        {/* Front */}
                        <div className={CARD}>
                            <div className="flex items-center justify-between bg-accent p-3 text-white">
                                <div>
                                    <div className="text-sm font-extrabold tracking-tight">
                                        <FacilityName />
                                    </div>
                                    <div className="font-mono text-[10px] font-bold opacity-75">
                                        {formatPatientId(patient.patient_id)}
                                    </div>
                                </div>
                                <Icon name="hospital-symbol" className="text-2xl opacity-50" />
                            </div>

                            <div className="flex grow flex-col justify-center px-3 py-2">
                                <div className="mb-1 truncate text-base font-extrabold text-ink">
                                    {patient.user?.first_name} {patient.user?.last_name}
                                </div>
                                <div className="mb-2 text-[10px] font-bold uppercase tracking-widest text-muted">
                                    {(patient.gender || 'U').charAt(0)} / {patient.blood_group || 'N/A'}
                                </div>
                                <div className="flex flex-col gap-1 font-mono text-[11px] font-bold text-body">
                                    <div>
                                        <Icon name="phone-alt" className="mr-2 w-3 text-accent" />
                                        {patient.user?.phone || 'N/A'}
                                    </div>
                                    <div>
                                        <Icon name="calendar-alt" className="mr-2 w-3 text-accent" />
                                        DOB: {patient.date_of_birth ? patient.date_of_birth.split('T')[0] : 'N/A'}
                                    </div>
                                </div>
                            </div>

                            <div className="border-t border-tone-200 bg-tint py-1 text-center text-[9px] font-bold uppercase tracking-widest text-muted">
                                Patient identification card
                            </div>
                        </div>

                        {/* Back */}
                        <div className={CARD}>
                            <div className="bg-tone-100 py-3">
                                <div className="h-[30px] bg-ink"></div>
                            </div>

                            <div className="flex grow flex-col px-3 py-2">
                                <div className="mb-2">
                                    <div className={SMALL_LABEL}>Emergency contact</div>
                                    <div className="truncate text-[11px] font-extrabold text-ink">
                                        {patient.emergency_name || 'Not provided'}
                                    </div>
                                    <div className="font-mono text-[10px] font-bold text-body">
                                        {patient.emergency_contact || 'N/A'}
                                    </div>
                                </div>

                                <div className="mb-2">
                                    <div className={SMALL_LABEL}>Contact and address</div>
                                    <div className="truncate font-mono text-[10px] font-bold text-ink">
                                        {patient.user?.email || 'No email on file'}
                                    </div>
                                    <div className="truncate text-[9px] text-body">
                                        {patient.address || 'Address not provided'}
                                    </div>
                                </div>

                                <div className="mt-auto border-t border-tone-200 pt-1 text-center">
                                    <div className="text-[7px] font-bold uppercase tracking-widest text-accent">
                                        If found, please return to:
                                    </div>
                                    <div className="text-[8px] font-bold text-ink">
                                        <FacilityName />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {patients.length === 0 && (
                <div className="py-10 text-center">
                    <h1 className="text-xl font-semibold">No patients selected for printing.</h1>
                    <p className="text-muted">Close this window and select the patients to print.</p>
                </div>
            )}
        </div>
    );
}

/** A card the size of a bank card, twice over (3.75 × 2.25 in). */
const CARD =
    'relative flex h-[2.25in] w-[3.75in] flex-col overflow-hidden rounded-2xl border-2 border-tone-200 bg-white shadow-sm print:shadow-none';

const SMALL_LABEL = 'text-[8px] font-bold uppercase tracking-widest text-faint';
