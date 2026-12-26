import { formatCurrency } from '@/Utils/formatUtils';
import FacilityName from '@/Components/FacilityName';
import PrintLayout, { PRINT_LABEL, PrintField, clinicContact } from '@/Layouts/PrintLayout';

export default function Print({ payment, clinic_settings = {} }) {
    const inv = payment.invoice;
    const receiver = payment.received_by_user;

    return (
        <PrintLayout
            title="Payment Receipt"
            reference={`PAY-${payment.payment_id}`}
            date={payment.payment_date}
            contact={clinicContact(clinic_settings)}
            footer={
                <>
                    {receiver && (
                        <div>
                            Received by: {receiver.first_name} {receiver.last_name}
                        </div>
                    )}
                    Computer generated receipt — <FacilityName />
                </>
            }
        >
            <div className="grid grid-cols-2 gap-6">
                <div>
                    <PrintField label="Patient">
                        <strong>
                            {inv?.patient?.user?.first_name} {inv?.patient?.user?.last_name}
                        </strong>
                        <br />
                        Invoice: {inv?.invoice_number}
                    </PrintField>
                </div>
                <div className="text-right">
                    <PrintField label="Payment">
                        Method: {payment.payment_method_label}
                        {payment.transaction_reference && (
                            <>
                                <br />
                                Ref: {payment.transaction_reference}
                            </>
                        )}
                    </PrintField>
                </div>
            </div>

            <div className="my-6 border-y border-line py-10 text-center">
                <div className={`${PRINT_LABEL} mb-2`}>Amount received</div>
                <div className="text-4xl font-bold">{formatCurrency(payment.amount)}</div>
            </div>

            {payment.notes && <PrintField label="Notes" value={payment.notes} />}
        </PrintLayout>
    );
}
