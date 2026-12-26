import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head } from '@inertiajs/react';
import QuickActionCard from '@/Ui/QuickActionCard';
import DashboardPanel from '@/Ui/DashboardPanel';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import { formatLabel } from '@/Utils/formatUtils';

export default function Dashboard({ auth }) {
    const user = auth?.user || {};
    const roleLabel = user.role ? formatLabel(user.role) : 'General';

    const quickActions = [
        {
            label: 'Appointments',
            sub: 'View and manage upcoming visits',
            icon: 'calendar-check',
            color: 'info',
            url: route('appointments.index'),
        },
        ...(user.role !== 'receptionist'
            ? [
                  {
                      label: 'Prescriptions',
                      sub: 'Medications and therapeutic plans',
                      icon: 'file-prescription',
                      color: 'primary',
                      url: route('prescriptions.index'),
                  },
                  {
                      label: 'Lab results',
                      sub: 'Diagnostic tests and reports',
                      icon: 'flask',
                      color: 'success',
                      url: route('lab.results'),
                  },
              ]
            : [
                  {
                      label: 'Patient records',
                      sub: 'Register and manage demographics',
                      icon: 'users',
                      color: 'primary',
                      url: route('patients.index'),
                  },
              ]),
        {
            label: 'Patient registry',
            sub: 'Search and open patient records',
            icon: 'user-injured',
            color: 'pink',
            url: route('patients.index'),
        },
    ];

    return (
        <AuthenticatedLayout
            headerTitle={`Welcome back, ${user.first_name || 'User'}!`}
            headerDescription={`Your Tibu workspace. Access level: ${roleLabel}.`}
            breadcrumbs={[{ label: 'Dashboard', active: true }]}
        >
            <Head title="Dashboard" />

            <UnifiedToolbar
                actions={[
                    {
                        label: 'View schedule',
                        icon: 'calendar-alt',
                        href: route('appointments.index'),
                    },
                    {
                        label: 'Patient registry',
                        icon: 'users',
                        href: route('patients.index'),
                        color: 'pink',
                    },
                ]}
            />

            <DashboardPanel
                title="Quick access"
                description="Jump to the modules you use most."
                icon="hand-sparkles"
                className="max-w-2xl"
                bodyClassName="grid gap-2 p-4"
            >
                {quickActions.map((action) => (
                    <QuickActionCard key={action.label} {...action} />
                ))}
            </DashboardPanel>
        </AuthenticatedLayout>
    );
}

Dashboard.layout = AuthenticatedLayout.persistent;
