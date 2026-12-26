import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import useUnsavedChanges from '@/Hooks/useUnsavedChanges';
import { formatLabel } from '@/Utils/formatUtils';
import { Head, useForm } from '@inertiajs/react';
import FormActions from '@/Ui/FormActions';
import FormField from '@/Ui/FormField';
import TextInput from '@/Ui/TextInput';
import FormSelect from '@/Ui/FormSelect';

/**
 * Create or edit a staff account. `user` is null when creating. Passwords
 * are only set here on create; Create.jsx and Edit.jsx wrap this page.
 */
export default function UserForm({ user = null, roles, departments }) {
    const isEdit = !!user;
    const { data, setData, post, put, processing, errors, isDirty } = useForm({
        first_name: user?.first_name || '',
        last_name: user?.last_name || '',
        email: user?.email || '',
        ...(!isEdit && { password: '', password_confirmation: '' }),
        role: user?.role || '',
        department_id: user?.department_id || '',
    });
    useUnsavedChanges(isDirty, data);

    const handleSubmit = (e) => {
        e.preventDefault();
        if (isEdit) put(route('users.update', user.user_id));
        else post(route('users.store'));
    };

    return (
        <AuthenticatedLayout
            headerTitle={isEdit ? `Edit ${user.first_name} ${user.last_name}` : 'Create user'}
            breadcrumbs={[
                { label: 'Users', url: route('users.index') },
                { label: isEdit ? 'Edit user' : 'Create user', active: true },
            ]}
        >
            <Head title={isEdit ? `Edit User: ${user.first_name}` : 'Create user'} />

            <div className="py-6 max-w-2xl mx-auto">
                <div className="tibu-card shadow-sm border-0 rounded-2xl bg-surface overflow-hidden">
                    <div className="p-8">
                        <form onSubmit={handleSubmit} className="grid gap-6 sm:grid-cols-2">
                            <FormField label="First name" htmlFor="first_name" className="" error={errors.first_name}>
                                <TextInput
                                    id="first_name"
                                    type="text"
                                    invalid={!!errors.first_name}
                                    value={data.first_name}
                                    onChange={(e) => setData('first_name', e.target.value)}
                                />
                            </FormField>
                            <FormField label="Last name" htmlFor="last_name" className="" error={errors.last_name}>
                                <TextInput
                                    id="last_name"
                                    type="text"
                                    invalid={!!errors.last_name}
                                    value={data.last_name}
                                    onChange={(e) => setData('last_name', e.target.value)}
                                />
                            </FormField>
                            <FormField
                                label="Email address"
                                htmlFor="email"
                                className="sm:col-span-2"
                                error={errors.email}
                            >
                                <TextInput
                                    id="email"
                                    type="email"
                                    invalid={!!errors.email}
                                    value={data.email}
                                    onChange={(e) => setData('email', e.target.value)}
                                />
                            </FormField>

                            {!isEdit && (
                                <>
                                    <FormField
                                        label="Password"
                                        htmlFor="password"
                                        className=""
                                        hint="Leave blank for a random temporary password."
                                        error={errors.password}
                                    >
                                        <TextInput
                                            id="password"
                                            type="password"
                                            invalid={!!errors.password}
                                            value={data.password}
                                            onChange={(e) => setData('password', e.target.value)}
                                        />
                                    </FormField>
                                    <FormField
                                        label="Confirm password"
                                        htmlFor="password_confirmation"
                                        className=""
                                        error={errors.password_confirmation}
                                    >
                                        <TextInput
                                            id="password_confirmation"
                                            type="password"
                                            invalid={!!errors.password_confirmation}
                                            value={data.password_confirmation}
                                            onChange={(e) => setData('password_confirmation', e.target.value)}
                                        />
                                    </FormField>
                                </>
                            )}

                            <FormField label="Role" htmlFor="role" className="" error={errors.role}>
                                <FormSelect
                                    id="role"
                                    invalid={!!errors.role}
                                    placeholder={null}
                                    value={data.role}
                                    onChange={(e) => {
                                        const r = e.target.value;
                                        setData((d) => ({
                                            ...d,
                                            role: r,
                                            department_id: r === 'patient' ? '' : d.department_id,
                                        }));
                                    }}
                                >
                                    <option value="">Select a role…</option>
                                    {roles.map((r) => (
                                        <option key={r.role_id} value={r.role_name}>
                                            {formatLabel(r.role_name)}
                                        </option>
                                    ))}
                                </FormSelect>
                            </FormField>

                            {data.role && data.role !== 'patient' && (
                                <FormField
                                    label="Department"
                                    htmlFor="department_id"
                                    className=""
                                    error={errors.department_id}
                                >
                                    <FormSelect
                                        id="department_id"
                                        invalid={!!errors.department_id}
                                        placeholder={null}
                                        value={data.department_id}
                                        onChange={(e) => setData('department_id', e.target.value)}
                                    >
                                        <option value="">Select a department…</option>
                                        {departments.map((d) => (
                                            <option key={d.department_id} value={d.department_id}>
                                                {d.department_name}
                                            </option>
                                        ))}
                                    </FormSelect>
                                </FormField>
                            )}

                            <div className="sm:col-span-2">
                                <FormActions
                                    divided
                                    submitLabel={isEdit ? 'Save changes' : 'Create user'}
                                    processing={processing}
                                    cancelHref={route('users.index')}
                                />
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
