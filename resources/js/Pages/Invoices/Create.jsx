import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, useForm } from '@inertiajs/react'; // Import Link
import FormSection from '@/Ui/FormSection';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import FormField from '@/Ui/FormField';
import TextInput from '@/Ui/TextInput';
import DashboardSelect from '@/Ui/DashboardSelect'; // Import DashboardSelect
import { useState, useEffect } from 'react';
import { formatCurrency } from '@/Utils/formatUtils';
import { facilityUrl } from '@/Utils/facilityUrl';
import { BUTTON_SM } from '@/Ui/Buttons';
import Checkbox from '@/Ui/Checkbox';
import TextArea from '@/Ui/TextArea';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

export default function Create({ patient_id, consultation_id, consultation, consultation_fee, taxRate = 0 }) {
    const { data, setData, post, errors } = useForm({
        patient_id: patient_id || '',
        consultation_id: consultation_id || '',
        invoice_date: new Date().toISOString().slice(0, 10),
        due_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10), // Default 7 days due
        items: [{ description: 'Consultation Fee', quantity: 1, unit_price: consultation_fee || 0, taxable: false }],
        notes: '',
    });

    // Helper to calculate total
    const calculateTotal = (items) => {
        return items.reduce((sum, item) => sum + Number(item.quantity) * Number(item.unit_price), 0);
    };

    const [totalAmount, setTotalAmount] = useState(calculateTotal(data.items));
    const tax = (calculateTotal(data.items.filter((item) => item.taxable)) * taxRate) / 100;

    useEffect(() => {
        setTotalAmount(calculateTotal(data.items));
    }, [data.items]);

    const handleItemChange = (index, field, value) => {
        const newItems = [...data.items];
        newItems[index][field] = value;
        setData('items', newItems);
    };

    const addItem = () => {
        setData('items', [...data.items, { description: '', quantity: 1, unit_price: 0, taxable: false }]);
    };

    const removeItem = (index) => {
        const newItems = data.items.filter((_, i) => i !== index);
        setData('items', newItems);
    };

    const submit = (e) => {
        e.preventDefault();
        post(route('invoices.store'));
    };

    return (
        <AuthenticatedLayout
            headerTitle="Generate New Invoice"
            breadcrumbs={[
                { label: 'Billing', url: route('invoices.index') },
                { label: 'Create Invoice', active: true },
            ]}
        >
            <Head title="Create Invoice" />

            <div className="px-0 pb-12">
                <form onSubmit={submit}>
                    <div className="tibu-row gap-6">
                        {/* 1. Invoice Details */}
                        <div className="col-span-12 lg:col-span-8">
                            <FormSection title="Invoice Items" icon="file-invoice-dollar">
                                <div className="overflow-x-auto mb-6">
                                    <table className="w-full text-sm">
                                        <thead className="text-muted text-sm uppercase">
                                            <tr>
                                                <th style={{ width: '40%' }}>Description</th>
                                                <th style={{ width: '15%' }}>Qty</th>
                                                <th style={{ width: '20%' }}>Unit Price</th>
                                                <th style={{ width: '15%' }} className="text-right">
                                                    Total
                                                </th>
                                                <th style={{ width: '10%' }}></th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {data.items.map((item, index) => (
                                                <tr key={index} className="align-middle border-b border-tone-100">
                                                    <td className="py-3 pr-2">
                                                        <TextInput
                                                            placeholder="Item Description"
                                                            value={item.description}
                                                            onChange={(e) =>
                                                                handleItemChange(index, 'description', e.target.value)
                                                            }
                                                            className={`w-full ${errors[`items.${index}.description`] ? 'is-invalid' : ''}`}
                                                        />
                                                        {taxRate > 0 && (
                                                            <Checkbox
                                                                className="mt-2"
                                                                label="Taxable"
                                                                checked={item.taxable}
                                                                onChange={(e) =>
                                                                    handleItemChange(index, 'taxable', e.target.checked)
                                                                }
                                                            />
                                                        )}
                                                    </td>
                                                    <td>
                                                        <TextInput
                                                            type="number"
                                                            min="1"
                                                            value={item.quantity}
                                                            onChange={(e) =>
                                                                handleItemChange(index, 'quantity', e.target.value)
                                                            }
                                                            className="w-full text-center"
                                                        />
                                                    </td>
                                                    <td>
                                                        <div className="flex">
                                                            <span className="flex items-center rounded-l-lg border border-r-0 border-tone-200 bg-tint px-3 text-muted">
                                                                Ksh
                                                            </span>
                                                            <TextInput
                                                                type="number"
                                                                min="0"
                                                                value={item.unit_price}
                                                                onChange={(e) =>
                                                                    handleItemChange(
                                                                        index,
                                                                        'unit_price',
                                                                        e.target.value,
                                                                    )
                                                                }
                                                                className="min-w-20 rounded-l-none"
                                                            />
                                                        </div>
                                                    </td>
                                                    <td className="text-right font-semibold">
                                                        {formatCurrency(item.quantity * item.unit_price)}
                                                    </td>
                                                    <td className="text-right">
                                                        {data.items.length > 1 && (
                                                            <button
                                                                type="button"
                                                                onClick={() => removeItem(index)}
                                                                className={cx(BUTTON_SM, 'text-red-700')}
                                                                title="Remove Item"
                                                            >
                                                                <Icon name="times" />
                                                            </button>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                <button type="button" onClick={addItem} className={BUTTON_SM}>
                                    <Icon name="plus" className="mr-2" /> ADD ANOTHER ITEM
                                </button>
                            </FormSection>

                            <FormSection title="Notes / Terms" icon="sticky-note" className="mt-6">
                                <TextArea
                                    rows={3}
                                    placeholder="Add notes, payment terms, or instructions..."
                                    value={data.notes}
                                    onChange={(e) => setData('notes', e.target.value)}
                                />
                            </FormSection>
                        </div>

                        {/* 2. Sidebar: Patient & Summary */}
                        <div className="col-span-12 lg:col-span-4">
                            <div className="tibu-card border-0 shadow-sm rounded-2xl mb-6">
                                <div className="bg-surface px-6 pt-6">
                                    <h6 className="mb-0 font-semibold text-accent text-xs">
                                        <Icon name="user-circle" className="mr-2" />
                                        Bill To
                                    </h6>
                                </div>
                                <div className="p-6">
                                    <FormField className="" label="Select Patient" required error={errors.patient_id}>
                                        <DashboardSelect
                                            asyncUrl={facilityUrl('/patients/search')}
                                            value={data.patient_id}
                                            onChange={(val) => setData('patient_id', val)}
                                            initialLabel={
                                                consultation?.patient?.user
                                                    ? `${consultation.patient.user.first_name} ${consultation.patient.user.last_name}`
                                                    : ''
                                            }
                                            placeholder="Search Patient..."
                                            disabled={!!consultation_id} // Lock patient if created from consultation
                                        />
                                    </FormField>

                                    <div className="tibu-row gap-2 mt-2">
                                        <div className="col-span-6">
                                            <FormField
                                                className=""
                                                label="Invoice Date"
                                                required
                                                error={errors.invoice_date}
                                            >
                                                <TextInput
                                                    type="date"
                                                    value={data.invoice_date}
                                                    onChange={(e) => setData('invoice_date', e.target.value)}
                                                />
                                            </FormField>
                                        </div>
                                        <div className="col-span-6">
                                            <FormField className="" label="Due Date" required error={errors.due_date}>
                                                <TextInput
                                                    type="date"
                                                    value={data.due_date}
                                                    onChange={(e) => setData('due_date', e.target.value)}
                                                />
                                            </FormField>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="tibu-card rounded-2xl border-0 bg-accent text-white shadow-lg">
                                <div className="p-6">
                                    <h6 className="text-white/70 text-xs font-semibold mb-1">Total Payable</h6>
                                    <div className="text-5xl font-semibold mb-0">
                                        {formatCurrency(totalAmount + tax)}
                                    </div>
                                    {tax > 0 && (
                                        <div className="mt-2 text-xs font-semibold text-white/70">
                                            {formatCurrency(totalAmount)} + {formatCurrency(tax)} tax ({taxRate}%)
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    <UnifiedToolbar
                        actions={[
                            {
                                label: 'Generate invoice',
                                icon: 'check-circle',
                                onClick: submit,
                                color: 'success',
                            },
                            {
                                label: 'Discard',
                                icon: 'times',
                                href: route('invoices.index'),
                                color: 'gray',
                            },
                        ]}
                    />
                </form>
            </div>
        </AuthenticatedLayout>
    );
}

Create.layout = AuthenticatedLayout.persistent;
