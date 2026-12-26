import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router } from '@inertiajs/react';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import useConfirmAction from '@/Hooks/useConfirmAction';
import Tag from '@/Ui/Tag';

export default function Show({ department }) {
    const confirmAction = useConfirmAction();
    const staff = department.staff_members?.data || department.staff_members || [];

    const handleDelete = async () => {
        if (await confirmAction(`Delete department "${department.department_name}"? This cannot be undone.`)) {
            router.delete(route('departments.destroy', department.department_id));
        }
    };

    const toggleActive = () => {
        router.post(route('departments.toggle', department.department_id));
    };

    return (
        <AuthenticatedLayout
            headerTitle={department.department_name}
            breadcrumbs={[
                { label: 'Departments', url: route('departments.index') },
                { label: department.department_name, active: true },
            ]}
        >
            <Head title={department.department_name} />

            <div className="tibu-row gap-6">
                <div className="col-span-12 lg:col-span-8">
                    <div className="tibu-card border-0 shadow-sm rounded-2xl">
                        <div className="p-12">
                            <div className="flex justify-between items-start mb-6">
                                <div>
                                    {department.code && (
                                        <Tag tone="neutral" className="font-mono mb-2">
                                            {department.code}
                                        </Tag>
                                    )}
                                    <h3 className="font-semibold text-ink mb-1">{department.department_name}</h3>
                                    <Tag tone="brand">{department.type_label}</Tag>
                                </div>
                                <span
                                    className={`inline-flex items-center text-xs font-semibold rounded-full px-4 py-2 ${department.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-secondary-subtle text-muted'}`}
                                >
                                    {department.is_active ? 'Active' : 'Inactive'}
                                </span>
                            </div>

                            {department.description && <p className="text-muted mb-6">{department.description}</p>}

                            {(department.head_name || department.head_position) && (
                                <div className="p-6 rounded-2xl bg-tint border border-tone-100 mb-6">
                                    <h6 className="text-xs font-semibold text-muted mb-2">Department head</h6>
                                    <div className="font-semibold">{department.head_name || '—'}</div>
                                    {department.head_position && (
                                        <div className="text-sm text-muted">{department.head_position}</div>
                                    )}
                                </div>
                            )}

                            <h6 className="text-xs font-semibold text-muted mb-4">Assigned staff ({staff.length})</h6>
                            {staff.length === 0 ? (
                                <p className="text-muted text-sm mb-0">No staff assigned to this department yet.</p>
                            ) : (
                                <ul className="divide-y divide-tone-100">
                                    {staff.map((member) => (
                                        <li key={member.staff_id} className="py-3 px-0 flex justify-between">
                                            <span className="font-semibold">
                                                {member.user?.first_name} {member.user?.last_name}
                                            </span>
                                            <span className="text-muted text-sm">
                                                {member.position || member.specialization || 'Staff'}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <UnifiedToolbar
                actions={[
                    {
                        label: department.is_active ? 'Deactivate' : 'Activate',
                        icon: 'power-off',
                        onClick: toggleActive,
                        color: department.is_active ? 'warning' : 'success',
                    },
                    { label: 'Edit', icon: 'edit', href: route('departments.edit', department.department_id) },
                    staff.length === 0 && { label: 'Delete', icon: 'trash', onClick: handleDelete, color: 'danger' },
                    { label: 'All departments', icon: 'list', href: route('departments.index'), color: 'gray' },
                ].filter(Boolean)}
            />
        </AuthenticatedLayout>
    );
}

Show.layout = AuthenticatedLayout.persistent;
