import { useMemo, useState } from 'react';
import { formatLabel } from '@/Utils/formatUtils';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, usePage } from '@inertiajs/react';
import CallsAndCalendarForm from './Partials/CallsAndCalendarForm';
import DeleteUserForm from './Partials/DeleteUserForm';
import UpdatePasswordForm from './Partials/UpdatePasswordForm';
import UpdatePersonalInformationForm from './Partials/UpdatePersonalInformationForm';
import UpdateProfessionalProfileForm from './Partials/UpdateProfessionalProfileForm';
import UpdateProfileImageForm from './Partials/UpdateProfileImageForm';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import DashboardPanel from '@/Ui/DashboardPanel';
import StatCardGrid from '@/Ui/StatCardGrid';
import UserAvatar from '@/Ui/UserAvatar';
import { formatDateOnly } from '@/Utils/dateUtils';
import Tag from '@/Ui/Tag';
import MetaGrid from '@/Ui/MetaGrid';
import Notice from '@/Ui/Notice';
import { BUTTON, BUTTON_ACCENT, BUTTON_DANGER } from '@/Ui/Buttons';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

const BUTTON_DANGER_ACTIVE = cx(BUTTON_DANGER, 'ring-2 ring-red-700/40');

const formatRole = (role) => formatLabel(role || 'user');

export default function Edit({ mustVerifyEmail, status, staff, calendar }) {
    const { auth } = usePage().props;
    const user = auth.user;
    const [activeTab, setActiveTab] = useState('personal');

    const tabs = [
        { id: 'personal', label: 'Personal', icon: 'user', show: true },
        { id: 'professional', label: 'Professional', icon: 'briefcase', show: !!staff },
        { id: 'calendar', label: 'Calls and calendar', icon: 'video', show: !!calendar },
        { id: 'security', label: 'Security', icon: 'lock', show: true },
        { id: 'danger', label: 'Danger zone', icon: 'shield-alt', show: true, danger: true },
    ].filter((tab) => tab.show !== false);

    const statItems = useMemo(
        () => [
            {
                label: 'Role',
                value: formatRole(user.role),
                icon: 'id-badge',
                color: 'pink',
            },
            {
                label: 'Email',
                value: user.email_verified_at ? 'Verified' : 'Unverified',
                icon: user.email_verified_at ? 'check-circle' : 'envelope-open',
                color: user.email_verified_at ? 'success' : 'warning',
                sub: user.email,
            },
            {
                label: 'Phone',
                value: user.phone || '—',
                icon: 'phone',
                color: 'teal',
            },
            {
                label: staff ? 'Department' : 'Member since',
                value: staff
                    ? staff.departmentRelation?.department_name || staff.department || '—'
                    : formatDateOnly(user.created_at),
                icon: staff ? 'hospital' : 'calendar-check',
                color: 'info',
            },
        ],
        [user, staff],
    );

    return (
        <AuthenticatedLayout headerTitle="Account settings" breadcrumbs={[{ label: 'Profile', active: true }]}>
            <Head title="Profile" />

            <div className="pb-12">
                <StatCardGrid items={statItems} cols={4} />

                <div className="tibu-row gap-6">
                    <div className="col-span-12 lg:col-span-4">
                        <DashboardPanel
                            title="Your profile"
                            icon="user-circle"
                            headerVariant="gradient"
                            className="mb-6"
                            bodyClassName="p-4"
                        >
                            <div className="text-center mb-6">
                                <UserAvatar user={user} size="2xl" className="mx-auto mb-4 shadow-sm" />
                                <h5 className="font-semibold text-ink mb-1">
                                    {user.first_name} {user.last_name}
                                </h5>
                                <p className="text-muted text-sm mb-4">{user.email}</p>
                                <Tag tone="brand">{formatRole(user.role)}</Tag>
                                {staff?.specialization && (
                                    <div className="text-xs text-muted font-semibold mt-2">{staff.specialization}</div>
                                )}
                            </div>

                            <MetaGrid
                                className="mb-6"
                                items={[
                                    ['Phone', user.phone || '—'],
                                    ['Gender', user.gender ? formatLabel(user.gender) : '—'],
                                    user.date_of_birth && ['Date of birth', formatDateOnly(user.date_of_birth)],
                                    staff?.license_number && ['License', staff.license_number],
                                ]}
                            />

                            <nav aria-label="Profile sections" className="grid gap-2">
                                {tabs.map((tab) => {
                                    const isActive = activeTab === tab.id;
                                    const look = tab.danger
                                        ? isActive
                                            ? BUTTON_DANGER_ACTIVE
                                            : BUTTON_DANGER
                                        : isActive
                                          ? BUTTON_ACCENT
                                          : BUTTON;
                                    return (
                                        <button
                                            key={tab.id}
                                            type="button"
                                            aria-pressed={isActive}
                                            onClick={() => setActiveTab(tab.id)}
                                            className={cx(look, 'justify-start')}
                                        >
                                            <Icon name={tab.icon} className="w-4" />
                                            {tab.label}
                                        </button>
                                    );
                                })}
                            </nav>
                        </DashboardPanel>

                        {status === 'profile-updated' && <Notice tone="success">Profile updated.</Notice>}
                        {status === 'image-updated' && (
                            <Notice tone="success" className="mt-4">
                                Profile photo updated.
                            </Notice>
                        )}
                    </div>

                    <div className="col-span-12 lg:col-span-8">
                        {activeTab === 'personal' && (
                            <div>
                                <UpdateProfileImageForm className="mb-6" />
                                <UpdatePersonalInformationForm mustVerifyEmail={mustVerifyEmail} status={status} />
                            </div>
                        )}

                        {activeTab === 'professional' && staff && (
                            <div>
                                <UpdateProfessionalProfileForm />
                            </div>
                        )}

                        {activeTab === 'calendar' && calendar && <CallsAndCalendarForm />}

                        {activeTab === 'security' && (
                            <div>
                                <UpdatePasswordForm />
                            </div>
                        )}

                        {activeTab === 'danger' && (
                            <div>
                                <DeleteUserForm />
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <UnifiedToolbar
                actions={[
                    {
                        label: 'Dashboard',
                        icon: 'home',
                        href: route('dashboard'),
                        color: 'gray',
                    },
                    {
                        label: 'Back to top',
                        icon: 'arrow-up',
                        onClick: () => window.scrollTo({ top: 0, behavior: 'smooth' }),
                    },
                ]}
            />
        </AuthenticatedLayout>
    );
}

Edit.layout = AuthenticatedLayout.persistent;
