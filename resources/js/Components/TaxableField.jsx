import Checkbox from '@/Ui/Checkbox';

/** Whether invoices add tax for something the facility sells. Off unless the facility turns it on. */
export default function TaxableField({ checked, onChange, className = '' }) {
    return (
        <div className={className}>
            <Checkbox label="Taxable" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
            <p className="mt-1 mb-0 text-xs text-muted">
                Adds tax on invoices. Leave off for VAT-exempt items, such as medical services and most medicines.
            </p>
        </div>
    );
}
