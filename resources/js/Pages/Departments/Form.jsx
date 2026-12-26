import { CHECKBOX } from '@/Ui/DashboardTable';
import Checkbox from '@/Ui/Checkbox';
import { cx } from '@/Ui/tones';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { formatLabel } from '@/Utils/formatUtils';
import { Head, useForm } from '@inertiajs/react';
import FormSection from '@/Ui/FormSection';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import FormField from '@/Ui/FormField';
import DashboardSelect from '@/Ui/DashboardSelect';
import TextInput from '@/Ui/TextInput';
import TextArea from '@/Ui/TextArea';
import FormSelect from '@/Ui/FormSelect';
import Icon from '@/Ui/Icon';

export default function Form({ department, departmentTypes, staffUsers = [] }) {
    const isEdit = !!department;

    const { data, setData, post, put, processing, errors } = useForm({
        department_name: department?.department_name || '',
        code: department?.code || '',
        type: department?.type || 'clinical',
        description: department?.description || '',
        head_name: department?.head_name || '',
        head_position: department?.head_position || '',
        is_active: department?.is_active ?? true,
        assigned_user_ids: department?.staff_members?.map((sm) => sm.user_id) || [],
    });

    const typeOptions = Object.entries(departmentTypes || {}).map(([value, label]) => ({ label, value }));

    const submit = (e) => {
        e.preventDefault();
        if (isEdit) {
            put(route('departments.update', department.department_id));
        } else {
            post(route('departments.store'));
        }
    };

    // Filter staff members currently checked/assigned to this department
    const assignedStaff = staffUsers.filter((u) => data.assigned_user_ids.includes(u.user_id));

    return (
        <AuthenticatedLayout
            headerTitle={isEdit ? 'Edit department' : 'Create department'}
            breadcrumbs={[
                { label: 'Departments', url: route('departments.index') },
                { label: isEdit ? department.department_name : 'Create', active: true },
            ]}
        >
            <Head title={isEdit ? 'Edit Department' : 'Create Department'} />

            <form onSubmit={submit} className="pb-12">
                <FormSection title="Department information" icon="building">
                    <div className="tibu-row gap-4">
                        <FormField
                            label="Department name *"
                            className="col-span-12 md:col-span-8"
                            error={errors.department_name}
                        >
                            <TextInput
                                type="text"
                                value={data.department_name}
                                onChange={(e) => setData('department_name', e.target.value)}
                                required
                            />
                        </FormField>
                        <FormField label="Code" className="col-span-12 md:col-span-4" error={errors.code}>
                            <TextInput
                                type="text"
                                maxLength={10}
                                value={data.code}
                                onChange={(e) => setData('code', e.target.value.toUpperCase())}
                                placeholder="e.g. OPD"
                            />
                        </FormField>
                        <FormField label="Type" className="col-span-12 md:col-span-6" error={errors.type}>
                            <DashboardSelect
                                options={typeOptions}
                                value={data.type}
                                onChange={(val) => setData('type', val)}
                            />
                        </FormField>
                        <FormField label="Status" className="col-span-12 md:col-span-6">
                            <Checkbox
                                asSwitch
                                id="is_active"
                                className="mt-2"
                                labelClassName="font-semibold"
                                label="Active department"
                                checked={data.is_active}
                                onChange={(e) => setData('is_active', e.target.checked)}
                            />
                        </FormField>
                        <FormField label="Description" className="col-span-12" error={errors.description}>
                            <TextArea
                                rows={3}
                                value={data.description}
                                onChange={(e) => setData('description', e.target.value)}
                            />
                        </FormField>

                        <FormField
                            label="Department head"
                            className="col-span-12 md:col-span-6"
                            error={errors.head_name}
                        >
                            <FormSelect
                                placeholder={null}
                                value={data.head_name}
                                onChange={(e) => {
                                    const name = e.target.value;
                                    const matchedUser = staffUsers.find((u) => u.name === name);
                                    setData((d) => ({
                                        ...d,
                                        head_name: name,
                                        head_position: matchedUser ? formatLabel(matchedUser.role) : d.head_position,
                                    }));
                                }}
                            >
                                <option value="">Select department head…</option>
                                {assignedStaff.map((u) => (
                                    <option key={u.user_id} value={u.name}>
                                        {u.name} ({formatLabel(u.role)})
                                    </option>
                                ))}
                            </FormSelect>
                            {assignedStaff.length === 0 && (
                                <div className="text-muted text-sm mt-1">
                                    Assign staff members below to choose a head.
                                </div>
                            )}
                        </FormField>

                        <FormField
                            label="Head position"
                            className="col-span-12 md:col-span-6"
                            error={errors.head_position}
                        >
                            <TextInput
                                type="text"
                                value={data.head_position}
                                onChange={(e) => setData('head_position', e.target.value)}
                                placeholder="e.g. Head of Obstetrics"
                            />
                        </FormField>
                    </div>
                </FormSection>

                <FormSection title="Assign staff members" icon="users" className="mt-6">
                    <div className="tibu-row gap-4">
                        <div className="col-span-12">
                            <label className="block text-sm font-medium text-ink mb-4">
                                Select the staff members to assign to this department:
                            </label>
                            <div className="tibu-row gap-4">
                                {staffUsers.length > 0 ? (
                                    staffUsers.map((u) => {
                                        const isChecked = data.assigned_user_ids.includes(u.user_id);
                                        const isAssignedElsewhere =
                                            u.department_id && u.department_id !== department?.department_id;
                                        return (
                                            <div key={u.user_id} className="col-span-12 md:col-span-6 lg:col-span-4">
                                                <div
                                                    className={`tibu-card p-4 border border-tone-100 rounded-xl bg-surface h-full ${isChecked ? 'border-accent shadow-sm bg-tint' : ''}`}
                                                >
                                                    <div className="flex items-start gap-2">
                                                        <input
                                                            className={cx(CHECKBOX, 'mt-1')}
                                                            type="checkbox"
                                                            id={`user-${u.user_id}`}
                                                            checked={isChecked}
                                                            onChange={(e) => {
                                                                const checked = e.target.checked;
                                                                setData((d) => {
                                                                    const ids = checked
                                                                        ? [...d.assigned_user_ids, u.user_id]
                                                                        : d.assigned_user_ids.filter(
                                                                              (id) => id !== u.user_id,
                                                                          );
                                                                    // If unchecked user was the head, clear head_name
                                                                    const headName =
                                                                        d.head_name === u.name && !checked
                                                                            ? ''
                                                                            : d.head_name;
                                                                    return {
                                                                        ...d,
                                                                        assigned_user_ids: ids,
                                                                        head_name: headName,
                                                                    };
                                                                });
                                                            }}
                                                        />
                                                        <label
                                                            className="flex cursor-pointer flex-col"
                                                            htmlFor={`user-${u.user_id}`}
                                                        >
                                                            <span className="font-semibold text-ink">{u.name}</span>
                                                            <span className="text-xs font-semibold text-muted">
                                                                {formatLabel(u.role)}
                                                            </span>
                                                            {isAssignedElsewhere && (
                                                                <span className="mt-1 text-xs font-semibold text-amber-700">
                                                                    <Icon
                                                                        name="exclamation-triangle"
                                                                        className="mr-1"
                                                                    />{' '}
                                                                    Currently in another department
                                                                </span>
                                                            )}
                                                        </label>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })
                                ) : (
                                    <div className="col-span-12 py-6 text-center text-muted">
                                        No staff members found in the system.
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </FormSection>

                <UnifiedToolbar
                    actions={[
                        {
                            label: isEdit ? 'Save changes' : 'Create department',
                            icon: 'check',
                            onClick: submit,
                            color: 'success',
                            disabled: processing,
                        },
                        { label: 'Cancel', icon: 'times', href: route('departments.index'), color: 'gray' },
                    ]}
                />
            </form>
        </AuthenticatedLayout>
    );
}

Form.layout = AuthenticatedLayout.persistent;
