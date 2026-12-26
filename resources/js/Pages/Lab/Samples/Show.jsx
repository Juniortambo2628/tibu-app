import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link } from '@inertiajs/react';
import DashboardPanel from '@/Ui/DashboardPanel';
import StatusBadge from '@/Ui/StatusBadge';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import { PatientIdLabel } from '@/Ui/PatientTableCell';
import Tag from '@/Ui/Tag';
import { BUTTON_SM } from '@/Ui/Buttons';

export default function Show({ sample }) {
    const patient = sample.patient?.user;
    const collector = sample.collected_by_user;

    return (
        <AuthenticatedLayout
            headerTitle={`Sample ${sample.sample_id}`}
            breadcrumbs={[
                { label: 'Samples', url: route('lab.samples.index') },
                { label: sample.sample_id, active: true },
            ]}
        >
            <Head title={`Sample ${sample.sample_id}`} />

            <UnifiedToolbar
                actions={[
                    {
                        label: 'Register another',
                        icon: 'plus',
                        href: route('lab.samples.register'),
                        color: 'success',
                    },
                    { label: 'All samples', icon: 'list', href: route('lab.samples.index'), color: 'gray' },
                    { label: 'Lab requests', icon: 'flask', href: route('lab.index') },
                ]}
            />

            <div className="tibu-row gap-6">
                <div className="col-span-12 lg:col-span-8">
                    <DashboardPanel title="Sample details" icon="vial" bodyClassName="p-4">
                        <div className="flex justify-between items-start mb-6 flex-wrap gap-3">
                            <div>
                                <div className="text-xs font-semibold text-muted mb-1">Test</div>
                                <h4 className="font-semibold mb-0">{sample.test_type?.test_name || '—'}</h4>
                                {sample.test_type?.category && (
                                    <Tag tone="neutral" className="mt-2">
                                        {sample.test_type.category}
                                    </Tag>
                                )}
                            </div>
                            <div className="text-right">
                                <StatusBadge status={sample.status} />
                                {sample.urgent && (
                                    <Tag tone="solid-danger" className="ml-2">
                                        Urgent
                                    </Tag>
                                )}
                            </div>
                        </div>

                        <div className="tibu-row gap-6">
                            <div className="col-span-12 md:col-span-6">
                                <div className="text-xs font-semibold text-muted mb-1">Sample type</div>
                                <div className="font-semibold">{sample.sample_type_label}</div>
                            </div>
                            <div className="col-span-12 md:col-span-6">
                                <div className="text-xs font-semibold text-muted mb-1">Collected</div>
                                <div className="font-semibold">{sample.collected_at || sample.collected_date}</div>
                            </div>
                            <div className="col-span-12 md:col-span-6">
                                <div className="text-xs font-semibold text-muted mb-1">Collected by</div>
                                <div className="font-semibold">
                                    {collector ? `${collector.first_name} ${collector.last_name}` : '—'}
                                </div>
                            </div>
                            {sample.completed_at && (
                                <div className="col-span-12 md:col-span-6">
                                    <div className="text-xs font-semibold text-muted mb-1">Completed</div>
                                    <div className="font-semibold">{sample.completed_at}</div>
                                </div>
                            )}
                        </div>

                        {sample.notes && (
                            <div className="mt-6 pt-6 border-t border-tone-100">
                                <h6 className="text-xs font-semibold text-muted mb-2">Notes</h6>
                                <p className="mb-0 text-muted">{sample.notes}</p>
                            </div>
                        )}
                    </DashboardPanel>
                </div>

                <div className="col-span-12 lg:col-span-4">
                    <DashboardPanel title="Patient" icon="user-injured" bodyClassName="p-4">
                        {patient ? (
                            <>
                                <div className="font-semibold text-lg mb-1">
                                    {patient.first_name} {patient.last_name}
                                </div>
                                <PatientIdLabel
                                    id={sample.patient_id}
                                    variant="short"
                                    className="text-muted text-sm mb-4"
                                />
                                <Link href={route('patients.show', sample.patient_id)} className={BUTTON_SM}>
                                    View patient record
                                </Link>
                            </>
                        ) : (
                            <p className="text-muted mb-0">Patient not found.</p>
                        )}
                    </DashboardPanel>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}

Show.layout = AuthenticatedLayout.persistent;
