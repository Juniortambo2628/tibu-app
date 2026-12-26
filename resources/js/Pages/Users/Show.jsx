import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head } from '@inertiajs/react';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import { formatDateOnly } from '@/Utils/dateUtils';
import Tag from '@/Ui/Tag';

export default function Show({ user }) {
    return (
        <AuthenticatedLayout
            headerTitle={`${user.first_name} ${user.last_name}`}
            breadcrumbs={[
                { label: 'Users registry', url: route('users.index') },
                { label: 'Staff profile', active: true },
            ]}
        >
            <Head title={`User: ${user.first_name || 'Profile'}`} />

            <div className="py-6 h-auto">
                <div className="tibu-row gap-6">
                    <div className="col-span-12 md:col-span-4">
                        <div className="tibu-card shadow-sm border-0 rounded-2xl bg-surface p-12 text-center">
                            <div
                                className="h-16 w-16 bg-accent/10 text-accent rounded-full inline-flex items-center justify-center mb-6"
                                style={{ width: '100px', height: '100px' }}
                            >
                                <span className="text-5xl font-semibold">{user.first_name?.charAt(0)}</span>
                            </div>
                            <h4 className="font-semibold mb-1">
                                {user.first_name} {user.last_name}
                            </h4>
                            <div className="text-accent font-semibold text-xs mb-6">{user.role}</div>
                            <Tag tone="neutral" className="mb-6">
                                Account Active
                            </Tag>
                        </div>
                    </div>
                    <div className="col-span-12 md:col-span-8">
                        <div className="tibu-card shadow-sm border-0 rounded-2xl bg-surface p-12">
                            <h5 className="font-semibold mb-6">Account information</h5>
                            <div className="tibu-row gap-6">
                                <div className="col-span-6">
                                    <small className="text-muted font-semibold text-xs block mb-1">Email</small>
                                    <p className="font-medium">{user.email}</p>
                                </div>
                                <div className="col-span-6">
                                    <small className="text-muted font-semibold text-xs block mb-1">Joined</small>
                                    <p className="font-medium">{formatDateOnly(user.created_at)}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <UnifiedToolbar
                actions={[
                    {
                        label: 'Edit permissions',
                        icon: 'user-shield',
                        href: route('users.edit', user.user_id),
                        color: 'primary',
                    },
                    {
                        label: 'Users registry',
                        icon: 'arrow-left',
                        href: route('users.index'),
                        color: 'gray',
                    },
                ]}
            />
        </AuthenticatedLayout>
    );
}

Show.layout = AuthenticatedLayout.persistent;
