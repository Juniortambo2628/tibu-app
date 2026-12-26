import FormField from '@/Ui/FormField';
import DashboardSelect from '@/Ui/DashboardSelect';
import TextInput from '@/Ui/TextInput';
import TextArea from '@/Ui/TextArea';

const STATUS_OPTIONS = [
    { label: 'Scheduled', value: 'scheduled' },
    { label: 'Completed', value: 'completed' },
    { label: 'Cancelled', value: 'cancelled' },
    { label: 'No Show', value: 'no_show' },
];

/**
 * Date, type, reason and notes for a follow-up, shared by Schedule (Create)
 * and Edit. `withStatus` adds the status select (edit only).
 */
export default function FollowUpFields({ data, setData, errors, followUpTypes, withStatus = false }) {
    const typeOptions = Object.entries(followUpTypes || {}).map(([value, label]) => ({ label, value }));

    return (
        <>
            <FormField
                label="Follow-up Date"
                required
                className="col-span-12 md:col-span-6"
                error={errors.follow_up_date}
            >
                <TextInput
                    type="date"
                    value={data.follow_up_date}
                    onChange={(e) => setData('follow_up_date', e.target.value)}
                    required
                />
            </FormField>
            {withStatus && (
                <FormField label="Status" required className="col-span-12 md:col-span-6" error={errors.status}>
                    <DashboardSelect
                        options={STATUS_OPTIONS}
                        value={data.status}
                        onChange={(val) => setData('status', val)}
                    />
                </FormField>
            )}
            <FormField label="Type" className="col-span-12 md:col-span-6" error={errors.follow_up_type}>
                <DashboardSelect
                    options={typeOptions}
                    value={data.follow_up_type}
                    onChange={(val) => setData('follow_up_type', val)}
                />
            </FormField>
            <FormField label="Reason" required className="col-span-12" error={errors.reason}>
                <TextArea
                    rows={3}
                    value={data.reason}
                    onChange={(e) => setData('reason', e.target.value)}
                    required
                    placeholder="Clinical reason for follow-up visit..."
                />
            </FormField>
            <FormField label="Notes" className="col-span-12" error={errors.notes}>
                <TextArea rows={2} value={data.notes} onChange={(e) => setData('notes', e.target.value)} />
            </FormField>
        </>
    );
}
