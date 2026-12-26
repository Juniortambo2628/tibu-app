import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { formatLabel } from '@/Utils/formatUtils';
import { Head, Link, router } from '@inertiajs/react';
import StatusBadge from '@/Ui/StatusBadge';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import useConfirmAction from '@/Hooks/useConfirmAction';
import { BUTTON } from '@/Ui/Buttons';
import { cx } from '@/Ui/tones';

export default function Show({ followUp, auth }) {
    const confirmAction = useConfirmAction();
    const updateStatus = async (status) => {
        if (await confirmAction(`Mark this follow-up as ${formatLabel(status).toLowerCase()}?`)) {
            router.post(route('follow-ups.update-status', followUp.follow_up_id), { status });
        }
    };

    const deleteFollowUp = async () => {
        if (await confirmAction('Remove this follow-up?')) {
            router.delete(route('follow-ups.destroy', followUp.follow_up_id));
        }
    };

    const canManage = ['admin', 'doctor', 'nurse'].includes(auth.user.role);

    return (
        <AuthenticatedLayout
            headerTitle="Follow-up Details"
            breadcrumbs={[
                { label: 'Follow-ups', url: route('follow-ups.index') },
                { label: `#${followUp.follow_up_id}`, active: true },
            ]}
        >
            <Head title={`Follow-up #${followUp.follow_up_id}`} />

            <div className="tibu-row gap-6">
                <div className="col-span-12 lg:col-span-8">
                    <div className="tibu-card border-0 shadow-sm rounded-2xl bg-surface">
                        <div className="p-12">
                            <div className="flex justify-between items-start mb-6">
                                <div>
                                    <div className="text-xs font-semibold text-muted mb-1">Scheduled Date</div>
                                    <div className="text-xl font-semibold text-ink">{followUp.follow_up_date}</div>
                                </div>
                                <StatusBadge status={followUp.status} />
                            </div>

                            <div className="tibu-row gap-6 mb-6">
                                <div className="col-span-12 md:col-span-6">
                                    <div className="p-6 rounded-2xl bg-tint border border-tone-100">
                                        <h6 className="text-xs font-semibold text-muted mb-2">Patient</h6>
                                        <div className="font-semibold">
                                            {followUp.patient?.user?.first_name} {followUp.patient?.user?.last_name}
                                        </div>
                                    </div>
                                </div>
                                <div className="col-span-12 md:col-span-6">
                                    <div className="p-6 rounded-2xl bg-tint border border-tone-100">
                                        <h6 className="text-xs font-semibold text-muted mb-2">Type</h6>
                                        <div className="font-semibold">{followUp.follow_up_type_label}</div>
                                    </div>
                                </div>
                            </div>

                            <div className="mb-6">
                                <h6 className="text-xs font-semibold text-muted mb-2">Reason</h6>
                                <p className="mb-0 text-ink">{followUp.reason}</p>
                            </div>

                            {followUp.notes && (
                                <div>
                                    <h6 className="text-xs font-semibold text-muted mb-2">Notes</h6>
                                    <p className="mb-0 text-muted">{followUp.notes}</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <div className="col-span-12 lg:col-span-4">
                    {followUp.consultation_id && (
                        <div className="tibu-card border-0 shadow-sm rounded-2xl mb-6">
                            <div className="p-6">
                                <h6 className="font-semibold text-muted text-xs mb-4">Linked Consultation</h6>
                                <Link
                                    href={route('consultations.show', { consultation: followUp.consultation_id })}
                                    className={cx(BUTTON, 'w-full justify-center')}
                                >
                                    View Consultation #{followUp.consultation_id}
                                </Link>
                            </div>
                        </div>
                    )}
                    {followUp.created_by_user && (
                        <div className="tibu-card border-0 shadow-sm rounded-2xl">
                            <div className="p-6 text-muted text-sm">
                                Scheduled by {followUp.created_by_user.first_name} {followUp.created_by_user.last_name}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {canManage && (
                <UnifiedToolbar
                    actions={[
                        followUp.status === 'scheduled' && {
                            label: 'Mark completed',
                            icon: 'check-circle',
                            onClick: () => updateStatus('completed'),
                            color: 'success',
                        },
                        followUp.status === 'scheduled' && {
                            label: 'No show',
                            icon: 'user-times',
                            onClick: () => updateStatus('no_show'),
                            color: 'warning',
                        },
                        followUp.status === 'scheduled' && {
                            label: 'Cancel',
                            icon: 'ban',
                            onClick: () => updateStatus('cancelled'),
                            color: 'danger',
                        },
                        { label: 'Edit', icon: 'edit', href: route('follow-ups.edit', followUp.follow_up_id) },
                        followUp.status !== 'completed' && {
                            label: 'Delete',
                            icon: 'trash',
                            onClick: deleteFollowUp,
                            color: 'danger',
                        },
                        { label: 'All follow-ups', icon: 'list', href: route('follow-ups.index'), color: 'gray' },
                    ].filter(Boolean)}
                />
            )}
        </AuthenticatedLayout>
    );
}

Show.layout = AuthenticatedLayout.persistent;
