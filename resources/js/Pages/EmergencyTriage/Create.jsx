import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router } from '@inertiajs/react';
import DashboardSelect from '@/Ui/DashboardSelect';
import DashboardPanel from '@/Ui/DashboardPanel';
import { facilityUrl } from '@/Utils/facilityUrl';
import { BUTTON } from '@/Ui/Buttons';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

export default function Create() {
    const handlePatientSelect = (val) => {
        if (val) {
            router.get(route('consultations.create'), {
                patient_id: val,
                priority: 'emergency',
                is_walk_in: 1,
            });
        }
    };

    return (
        <AuthenticatedLayout headerTitle="Emergency Triage" breadcrumbs={[{ label: 'Emergency Triage', active: true }]}>
            <Head title="Emergency Triage" />

            <div className="tibu-row gap-x-6 justify-center pb-12">
                <div className="col-span-12 xl:col-span-8 xl:col-span-6">
                    <DashboardPanel
                        title="Emergency Triage"
                        icon="notes-medical"
                        className="mb-6"
                        headerVariant="danger"
                        bodyClassName="p-5"
                    >
                        <div className="text-center mb-12">
                            <div className="mb-6 inline-flex size-20 items-center justify-center rounded-full bg-red-600 text-white">
                                <Icon name="exclamation-triangle" className="text-2xl" />
                            </div>
                            <h4 className="font-semibold text-ink mb-2">Initiate Emergency Consultation</h4>
                            <p className="text-muted text-sm mb-0">
                                Select a patient below to start an immediate emergency assessment. This will bypass the
                                standard queue.
                            </p>
                        </div>

                        <div className="mb-6">
                            <label className="block text-sm font-medium text-ink mb-2">Search patient registry</label>
                            <DashboardSelect
                                asyncUrl={facilityUrl('/patients/search')}
                                placeholder="Start typing patient name or ID..."
                                onChange={handlePatientSelect}
                            />
                        </div>

                        <div className="text-center mt-12 pt-4 border-t border-tone-100">
                            <button
                                type="button"
                                className={cx(BUTTON, 'text-muted')}
                                onClick={() => router.visit(route('dashboard'))}
                            >
                                <Icon name="arrow-left" className="mr-2" />
                                Back to Dashboard
                            </button>
                        </div>
                    </DashboardPanel>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}

Create.layout = AuthenticatedLayout.persistent;
