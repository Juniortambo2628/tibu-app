import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import useUnsavedChanges from '@/Hooks/useUnsavedChanges';
import { Head, useForm } from '@inertiajs/react';
import FormSection from '@/Ui/FormSection';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import FollowUpFields from './Partials/FollowUpFields';

export default function Edit({ followUp, followUpTypes }) {
    const { data, setData, put, processing, errors, isDirty } = useForm({
        follow_up_date: followUp.follow_up_date,
        follow_up_type: followUp.follow_up_type || 'general',
        reason: followUp.reason,
        status: followUp.status,
        notes: followUp.notes || '',
    });
    useUnsavedChanges(isDirty, data);

    return (
        <AuthenticatedLayout
            headerTitle="Edit Follow-up"
            breadcrumbs={[
                { label: 'Follow-ups', url: route('follow-ups.index') },
                { label: `#${followUp.follow_up_id}`, url: route('follow-ups.show', followUp.follow_up_id) },
                { label: 'Edit', active: true },
            ]}
        >
            <Head title="Edit Follow-up" />

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    put(route('follow-ups.update', followUp.follow_up_id));
                }}
            >
                <FormSection title="Update Follow-up" icon="edit">
                    <div className="tibu-row gap-4">
                        <FollowUpFields
                            data={data}
                            setData={setData}
                            errors={errors}
                            followUpTypes={followUpTypes}
                            withStatus
                        />
                    </div>
                </FormSection>

                <UnifiedToolbar
                    actions={[
                        {
                            label: 'Save changes',
                            icon: 'save',
                            onClick: () => put(route('follow-ups.update', followUp.follow_up_id)),
                            color: 'success',
                            disabled: processing,
                        },
                        {
                            label: 'Cancel',
                            icon: 'times',
                            href: route('follow-ups.show', followUp.follow_up_id),
                            color: 'gray',
                        },
                    ]}
                />
            </form>
        </AuthenticatedLayout>
    );
}

Edit.layout = AuthenticatedLayout.persistent;
