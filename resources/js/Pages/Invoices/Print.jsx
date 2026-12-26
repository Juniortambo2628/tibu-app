import { formatCurrency } from '@/Utils/formatUtils';
import { formatPatientId } from '@/Ui/PatientTableCell';
import FacilityName from '@/Components/FacilityName';
import PrintLayout, { MUTED, PrintField, clinicContact } from '@/Layouts/PrintLayout';

export default function Print({ invoice, clinic_settings = {} }) {
    const patient = invoice.patient?.user;
    const subtotal = (invoice.items || []).reduce((acc, item) => acc + Number(item.total_price || 0), 0);
    const total = Number(invoice.total_amount);
    const paid = invoice.amount_paid ?? 0;
    const balance = invoice.balance_due ?? Math.max(0, total - paid);
    const money = (v) => formatCurrency(v, { maximumFractionDigits: 2 });

    return (
        <PrintLayout
            title="Invoice"
            reference={invoice.invoice_number}
            date={`Issued ${invoice.invoice_date}${invoice.due_date ? ` · Due ${invoice.due_date}` : ''}`}
            meta={<div className={MUTED}>Status: {invoice.status?.toUpperCase()}</div>}
            contact={clinicContact(clinic_settings)}
            footer={
                <>
                    Thank you for choosing <FacilityName />
                </>
            }
        >
            <PrintField label="Billed to">
                <strong>
                    {patient?.first_name} {patient?.last_name}
                </strong>
                <br />
                {formatPatientId(invoice.patient_id)}
                {patient?.phone && <> · {patient.phone}</>}
                {patient?.email && <> · {patient.email}</>}
            </PrintField>

            <table>
                <thead>
                    <tr>
                        <th>Description</th>
                        <th>Qty</th>
                        <th>Unit Price</th>
                        <th>Total</th>
                    </tr>
                </thead>
                <tbody>
                    {(invoice.items || []).map((item, idx) => (
                        <tr key={idx}>
                            <td>
                                {item.description || item.item_name}
                                {invoice.tax > 0 && item.taxable && ` (taxed at ${invoice.tax_rate}%)`}
                            </td>
                            <td>{item.quantity}</td>
                            <td>{money(item.unit_price)}</td>
                            <td>{money(item.total_price)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>

            <div className="text-right">
                <div>Subtotal: {money(subtotal)}</div>
                {invoice.tax > 0 && (
                    <div>
                        Tax ({invoice.tax_rate}%): {money(invoice.tax)}
                    </div>
                )}
                {Number(invoice.discount) > 0 && <div>Discount: -{money(invoice.discount)}</div>}
                <div className="text-lg font-bold">Total: {money(total)}</div>
                {paid > 0 && <div>Paid: {money(paid)}</div>}
                {balance > 0 && <div className="font-bold">Balance Due: {money(balance)}</div>}
            </div>

            {invoice.notes && <PrintField label="Notes" value={invoice.notes} />}
        </PrintLayout>
    );
}
