import { Link, usePage } from '@inertiajs/react';
import { useState, useEffect } from 'react';
import axios from 'axios';
import InboxMenu from '@/Shell/InboxMenu';
import { titleCase } from '@/Utils/formatUtils';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import PageFrame from '@/Shell/PageFrame';
import { BUTTON_SM } from '@/Ui/Buttons';
import { facilityUrl } from '@/Utils/facilityUrl';
import ConsultationDraftSwitcher from '@/Components/ConsultationDraftSwitcher';
import { BodyPortal, definePersistentLayout } from '@/Layouts/persistent';
import DashboardFrame, { pathOf } from '@/Shell/DashboardFrame';
import Icon, { iconComponent } from '@/Ui/Icon';

// Shared staff/patient portal permissions for sidebar
const P = {
    appts: ['manage-appointments', 'view-own-records'],
    queue: ['manage-queue'],
    consults: ['manage-consultations', 'view-own-records'],
    rx: ['manage-prescriptions', 'view-own-records'],
    invoices: ['manage-invoices', 'view-own-records'],
    labResults: ['manage-lab', 'view-own-records'],
};

// Role-based sidebar menu items
const sidebarMenus = {
    admin: [
        { id: 'dashboard', text: 'Dashboard', url: facilityUrl('/dashboard'), icon: 'tachometer-alt' },
        {
            id: 'appointments',
            text: 'Appointments',
            url: facilityUrl('/appointments'),
            icon: 'calendar-alt',
            permissionAny: P.appts,
        },
        {
            id: 'patients',
            text: 'Patients',
            url: facilityUrl('/patients'),
            icon: 'users',
            permission: 'manage-patients',
        },
        {
            id: 'queue',
            text: 'Patient Queue',
            url: route('queue.index'),
            icon: 'list-ol',
            permissionAny: P.queue,
        },
        {
            id: 'consultations',
            text: 'Consultations',
            url: facilityUrl('/consultations'),
            icon: 'stethoscope',
            permissionAny: P.consults,
        },
        {
            id: 'follow-ups',
            text: 'Follow-ups',
            url: facilityUrl('/follow-ups'),
            icon: 'calendar-check',
            permission: 'manage-follow-ups',
        },
        {
            id: 'lab-requests',
            text: 'Lab Requests',
            url: route('lab.index'),
            icon: 'flask',
            permission: 'manage-lab',
        },
        {
            id: 'lab-results',
            text: 'Lab Results',
            url: route('lab.results'),
            icon: 'file-medical-alt',
            permissionAny: P.labResults,
        },
        {
            id: 'radiology',
            text: 'Radiology & Imaging',
            url: route('radiology.index'),
            icon: 'x-ray',
            permission: 'manage-lab',
        },
        {
            id: 'lab-samples',
            text: 'Samples',
            url: route('lab.samples.index'),
            icon: 'vial',
            permission: 'manage-lab',
        },
        {
            id: 'prescriptions',
            text: 'Prescriptions',
            url: facilityUrl('/prescriptions'),
            icon: 'prescription',
            permissionAny: P.rx,
        },
        {
            id: 'invoices',
            text: 'Invoices',
            url: facilityUrl('/invoices'),
            icon: 'file-invoice',
            permissionAny: P.invoices,
        },
        {
            id: 'payments',
            text: 'Payments',
            url: facilityUrl('/payments'),
            icon: 'money-bill-wave',
            permission: 'manage-payments',
        },
        {
            id: 'departments',
            text: 'Departments',
            url: facilityUrl('/departments'),
            icon: 'building',
            permission: 'manage-departments',
        },
        { id: 'users', text: 'Users', url: facilityUrl('/users'), icon: 'user-cog', permission: 'manage-users' },
        {
            id: 'lab-catalog',
            text: 'Lab Catalog',
            url: route('lab.tests'),
            icon: 'vials',
            permission: 'manage-lab-catalog',
        },
        {
            id: 'reports',
            text: 'Reports',
            url: facilityUrl('/reports'),
            icon: 'chart-bar',
            permission: 'view-reports',
        },
        {
            id: 'void-audit',
            text: 'Void Audit',
            url: route('admin.void-audit.index'),
            icon: 'ban',
            permission: 'view-reports',
        },
        {
            id: 'audit-log',
            text: 'Audit Log',
            url: route('admin.audit-log.index'),
            icon: 'history',
            permission: 'manage-system',
        },
        {
            id: 'block-outs',
            text: 'Block-Out Dates',
            url: facilityUrl('/doctor-block-outs'),
            icon: 'calendar-minus',
            permission: 'manage-appointments',
        },
        {
            id: 'blog-manage',
            text: 'Manage Blogs',
            url: route('blog.manage'),
            icon: 'blog',
            permission: 'manage-system',
        },
        {
            id: 'cms-manage',
            text: 'Landing CMS',
            url: route('cms.index'),
            icon: 'laptop-code',
            permission: 'manage-system',
        },
        {
            id: 'admin-settings',
            text: 'System Settings',
            url: route('admin.settings.index'),
            icon: 'cogs',
            permission: 'manage-settings',
        },
        {
            // Onboarding v2 phase 7: renewals of licences and certificates.
            id: 'verification-documents',
            text: 'Verification Documents',
            url: route('setup.documents'),
            icon: 'file-shield',
            permission: 'manage-settings',
        },
        {
            id: 'insurance-manage',
            text: 'Accepted Insurances',
            url: route('insurances.index'),
            icon: 'shield-alt',
            permissionAny: ['manage-system', 'manage-insurance'],
        },
        {
            id: 'mail-templates',
            text: 'Email Templates',
            url: route('mail-templates.index'),
            icon: 'envelope-open-text',
            permission: 'manage-system',
        },
        {
            id: 'contact-messages',
            text: 'Website Messages',
            url: route('admin.messages.index'),
            icon: 'envelope-open-text',
            permission: 'manage-system',
        },
    ],
    doctor: [
        { id: 'dashboard', text: 'Dashboard', url: facilityUrl('/dashboard'), icon: 'tachometer-alt' },
        {
            id: 'appointments',
            text: 'My Appointments',
            url: facilityUrl('/appointments'),
            icon: 'calendar-alt',
            permissionAny: P.appts,
        },
        {
            id: 'consultations',
            text: 'Consultations',
            url: facilityUrl('/consultations'),
            icon: 'stethoscope',
            permissionAny: P.consults,
        },
        {
            id: 'follow-ups',
            text: 'Follow-ups',
            url: facilityUrl('/follow-ups'),
            icon: 'calendar-check',
            permission: 'manage-follow-ups',
        },
        {
            id: 'patients',
            text: 'View Patients',
            url: facilityUrl('/patients'),
            icon: 'users',
            permission: 'manage-patients',
        },
        {
            id: 'queue',
            text: 'Patient Queue',
            url: route('queue.index'),
            icon: 'list-ol',
            permissionAny: P.queue,
        },
        {
            id: 'lab-requests',
            text: 'Lab Requests',
            url: route('lab.index'),
            icon: 'flask',
            permission: 'manage-lab',
        },
        {
            id: 'radiology',
            text: 'Radiology & Imaging',
            url: route('radiology.index'),
            icon: 'x-ray',
            permission: 'manage-lab',
        },
        {
            id: 'prescriptions',
            text: 'Prescriptions',
            url: facilityUrl('/prescriptions'),
            icon: 'prescription',
            permissionAny: P.rx,
        },
        {
            id: 'block-outs',
            text: 'Block-Out Dates',
            url: facilityUrl('/doctor-block-outs'),
            icon: 'calendar-minus',
            permission: 'manage-appointments',
        },
        {
            id: 'schedule',
            text: 'My Schedule',
            url: facilityUrl('/appointments/calendar'),
            icon: 'clock',
            permission: 'manage-appointments',
        },
    ],
    nurse: [
        { id: 'dashboard', text: 'Dashboard', url: facilityUrl('/dashboard'), icon: 'tachometer-alt' },
        {
            id: 'appointments',
            text: 'Appointments',
            url: facilityUrl('/appointments'),
            icon: 'calendar-alt',
            permission: 'manage-appointments',
        },
        {
            id: 'consultations',
            text: 'Consultations',
            url: facilityUrl('/consultations'),
            icon: 'stethoscope',
            permission: 'manage-consultations',
        },
        {
            id: 'prescriptions',
            text: 'Prescriptions',
            url: facilityUrl('/prescriptions'),
            icon: 'prescription',
            permission: 'manage-prescriptions',
        },
        {
            id: 'lab-requests',
            text: 'Lab Requests',
            url: route('lab.index'),
            icon: 'flask',
            permission: 'manage-lab',
        },
        {
            id: 'lab-results',
            text: 'Lab Results',
            url: route('lab.results'),
            icon: 'file-medical-alt',
            permission: 'manage-lab',
        },
        {
            id: 'radiology',
            text: 'Radiology & Imaging',
            url: route('radiology.index'),
            icon: 'x-ray',
            permission: 'manage-lab',
        },
        {
            id: 'follow-ups',
            text: 'Follow-ups',
            url: facilityUrl('/follow-ups'),
            icon: 'calendar-check',
            permission: 'manage-follow-ups',
        },
        {
            id: 'patients',
            text: 'View Patients',
            url: facilityUrl('/patients'),
            icon: 'users',
            permission: 'manage-patients',
        },
        {
            id: 'queue',
            text: 'Patient Queue',
            url: route('queue.index'),
            icon: 'list-ol',
            permissionAny: P.queue,
        },
        {
            id: 'vitals',
            text: 'Record Vitals',
            url: facilityUrl('/vitals'),
            icon: 'heartbeat',
            permission: 'manage-vitals',
        },
    ],
    lab_technician: [
        { id: 'dashboard', text: 'Dashboard', url: facilityUrl('/dashboard'), icon: 'tachometer-alt' },
        {
            id: 'lab-requests',
            text: 'Lab Requests',
            url: route('lab.index'),
            icon: 'flask',
            permission: 'manage-lab',
        },
        {
            id: 'lab-results',
            text: 'Lab Results',
            url: route('lab.results'),
            icon: 'file-medical-alt',
            permission: 'manage-lab',
        },
        {
            id: 'radiology',
            text: 'Radiology & Imaging',
            url: route('radiology.index'),
            icon: 'x-ray',
            permission: 'manage-lab',
        },
        {
            id: 'lab-samples',
            text: 'Samples',
            url: route('lab.samples.index'),
            icon: 'vial',
            permission: 'manage-lab',
        },
        {
            id: 'lab-catalog',
            text: 'Test Catalog',
            url: route('lab.tests'),
            icon: 'vial',
            permission: 'manage-lab',
        },
    ],
    pharmacist: [
        { id: 'dashboard', text: 'Dashboard', url: facilityUrl('/dashboard'), icon: 'tachometer-alt' },
        {
            id: 'prescriptions',
            text: 'Prescriptions',
            url: facilityUrl('/prescriptions'),
            icon: 'prescription',
            permissionAny: P.rx,
        },
        {
            id: 'inventory',
            text: 'Inventory',
            url: facilityUrl('/pharmacy/inventory'),
            icon: 'boxes',
            permission: 'manage-pharmacy',
        },
        {
            id: 'medicines',
            text: 'Medicines',
            url: facilityUrl('/pharmacy/medicines'),
            icon: 'pills',
            permission: 'manage-pharmacy',
        },
    ],
    receptionist: [
        { id: 'dashboard', text: 'Dashboard', url: facilityUrl('/dashboard'), icon: 'tachometer-alt' },
        {
            id: 'appointments',
            text: 'Appointments',
            url: facilityUrl('/appointments'),
            icon: 'calendar-alt',
            permission: 'manage-appointments',
        },
        {
            id: 'patients',
            text: 'Patients',
            url: facilityUrl('/patients'),
            icon: 'users',
            permission: 'manage-patients',
        },
        {
            id: 'queue',
            text: 'Patient Queue',
            url: route('queue.index'),
            icon: 'list-ol',
            permissionAny: P.queue,
        },
        {
            id: 'invoices',
            text: 'Invoices',
            url: facilityUrl('/invoices'),
            icon: 'file-invoice',
            permission: 'manage-invoices',
        },
        {
            id: 'payments',
            text: 'Payments',
            url: facilityUrl('/payments'),
            icon: 'money-bill-wave',
            permission: 'manage-payments',
        },
        {
            id: 'insurance-manage',
            text: 'Health Insurances',
            url: route('insurances.index'),
            icon: 'shield-alt',
            permission: 'manage-insurance',
        },
    ],
    patient: [
        { id: 'dashboard', text: 'Dashboard', url: facilityUrl('/dashboard'), icon: 'tachometer-alt' },
        {
            id: 'appointments',
            text: 'My Appointments',
            url: facilityUrl('/appointments'),
            icon: 'calendar-alt',
            permission: 'view-own-records',
        },
        {
            id: 'consultations',
            text: 'My Consultations',
            url: facilityUrl('/consultations'),
            icon: 'stethoscope',
            permission: 'view-own-records',
        },
        {
            id: 'lab-results',
            text: 'My Lab Results',
            url: route('lab.results'),
            icon: 'file-medical-alt',
            permission: 'view-own-records',
        },
        {
            id: 'prescriptions',
            text: 'My Prescriptions',
            url: facilityUrl('/prescriptions'),
            icon: 'prescription',
            permission: 'view-own-records',
        },
        {
            id: 'billing',
            text: 'Billing & Invoices',
            url: facilityUrl('/invoices'),
            icon: 'file-invoice-dollar',
            permission: 'view-own-records',
        },
        { id: 'profile', text: 'My Profile', url: facilityUrl('/profile'), icon: 'user' },
    ],
};

/**
 * The staff/patient portal frame: sidebar, top bar, notifications, toasts.
 * Mounted once and kept while moving between pages (see AuthenticatedLayout.persistent).
 */
/** Each kind of notification's icon in the top bar's list. */
/**
 * The sidebar's groups, in order, by menu item id. The dashboard sits above
 * them, under the facility's name.
 */
const MENU_GROUPS = [
    [
        'Patient care',
        ['appointments', 'patients', 'queue', 'vitals', 'consultations', 'follow-ups', 'schedule', 'block-outs'],
    ],
    ['Diagnostics', ['lab-requests', 'lab-results', 'lab-samples', 'radiology', 'lab-catalog']],
    ['Pharmacy', ['prescriptions', 'inventory', 'medicines']],
    ['Billing', ['invoices', 'payments', 'billing', 'insurance-manage']],
    [
        'Administration',
        ['departments', 'users', 'reports', 'void-audit', 'audit-log', 'admin-settings', 'verification-documents'],
    ],
    ['Website and email', ['cms-manage', 'blog-manage', 'contact-messages', 'mail-templates']],
    ['Account', ['profile']],
];

/** A role's menu items with their group, ordered group by group (the menu's own order within one). */
function groupMenu(items) {
    const placed = items.map((item) => {
        const index = MENU_GROUPS.findIndex(([, ids]) => ids.includes(item.id));
        return { ...item, group: index < 0 ? undefined : MENU_GROUPS[index][0], order: index };
    });
    return placed.sort((a, b) => a.order - b.order).map(({ order: _order, ...item }) => item);
}

const NOTIFICATION_ICONS = {
    appointment: 'calendar-check',
    lab: 'flask',
    message: 'comment',
    prescription: 'prescription',
    payment: 'credit-card',
    alert: 'exclamation-triangle',
    info: 'info-circle',
};

/** Patients by name, phone or ID, for the search window (Ctrl K). */
async function findPatients(query, { signal } = {}) {
    const { data } = await axios.get(route('patients.search-ajax'), { params: { q: query }, signal });
    return data.map((patient) => ({
        to: pathOf(route('patients.show', patient.id)),
        title: patient.label,
        icon: iconComponent('user'),
        group: 'Patients',
    }));
}

function AppShell({ children }) {
    const page = usePage();
    const { auth, facility } = page?.props ?? {};
    const user = auth?.user || {};
    const userRole = user.role || 'patient';
    const permissions = auth?.permissions ?? [];
    const hasPermission = (item) => {
        // Admins always see the full staff menu; Spatie permissions gate route access.
        if (userRole === 'admin') {
            return true;
        }
        if (item.permissionAny?.length) {
            return item.permissionAny.some((p) => permissions.includes(p));
        }
        if (item.permission) {
            return permissions.includes(item.permission);
        }
        return true;
    };

    // Get menu items for current user role, filtered by Spatie permissions
    const menuItems = groupMenu((sidebarMenus[userRole] || sidebarMenus.patient).filter((item) => hasPermission(item)));

    const displayName =
        user && user.first_name && user.last_name
            ? `${user.first_name} ${user.last_name}`
            : user?.name || user?.username || 'User';

    // Unread counts per module, shown as badges in the menu.
    const moduleOf = {
        appointments: 'appointments',
        consultations: 'consultations',
        'lab-requests': 'lab',
        'lab-results': 'lab',
        prescriptions: 'pharmacy',
        invoices: 'billing',
        billing: 'billing',
    };
    const menu = menuItems.map((item) => ({
        ...item,
        badge: moduleOf[item.id] ? auth.module_notifications?.[moduleOf[item.id]] || 0 : 0,
    }));

    return (
        <DashboardFrame
            logo={{ src: facility?.logo_url, alt: facility?.name ?? '' }}
            title={facility?.name}
            menuItems={menu}
            account={{
                user: { name: displayName, email: user.email },
                roleText: titleCase(userRole.replace('_', ' ')),
                links: [
                    { label: 'My profile', url: route('profile.edit'), icon: 'user' },
                    { label: 'Sign-in security', url: route('security.edit'), icon: 'shield-halved' },
                ],
                logoutUrl: route('logout'),
            }}
            quickLinks={
                userRole !== 'patient' && permissions.includes('manage-appointments')
                    ? [{ label: 'Book appointment', url: route('appointments.create'), icon: 'calendar-plus' }]
                    : undefined
            }
            find={permissions.includes('manage-patients') ? findPatients : undefined}
            topbar={
                <>
                    <InboxMenu
                        id="messages"
                        label="Messages"
                        icon="comment-dots"
                        empty="No messages yet"
                        items={(auth.recent_messages ?? []).map((message) => ({
                            id: message.message_id,
                            title: message.sender_name,
                            message: message.message_text,
                            when: message.created_at_human,
                            read_at: message.read_at,
                            avatar: message.sender_avatar,
                            icon: 'user',
                        }))}
                        viewAll={{ label: 'Open messages', href: route('messages.index') }}
                    />
                    <InboxMenu
                        id="notifications"
                        label="Notifications"
                        icon="bell"
                        empty="No notifications yet"
                        items={(auth.notifications ?? []).map((notification) => ({
                            id: notification.id,
                            title: notification.data?.title || notification.message || 'New notification',
                            message: notification.data?.title ? notification.message : null,
                            when: notification.created_at_human,
                            read_at: notification.read_at,
                            link: route('notifications.open', notification.id),
                            icon: NOTIFICATION_ICONS[notification.type] ?? 'bell',
                        }))}
                        markAllUrl={route('notifications.read-all')}
                        markOneUrl={(id) => route('notifications.mark-read', id)}
                        viewAll={{ label: 'All notifications', href: route('notifications.index') }}
                    />
                </>
            }
        >
            {children}
        </DashboardFrame>
    );
}

const appShell = definePersistentLayout(AppShell);

/**
 * Each page's part of the portal: its title, content, toolbar and drafts.
 * Pages set `Page.layout = AuthenticatedLayout.persistent` so the shell stays mounted.
 *
 *   headerTitle, headerDescription, breadcrumbs   the page header
 *   bare   the page draws its own cards (Shell/PageFrame)
 */
export default function AuthenticatedLayout({
    children,
    toolbarActions,
    toolbarBulkActions,
    selectionCount,
    autosaveStatus: propAutosaveStatus,
    drafts = [],
    headerTitle,
    headerDescription,
    breadcrumbs,
    bare = false,
}) {
    const { facility } = usePage().props;
    const [autosaveStatus, setAutosaveStatus] = useState(null);
    const [showDraftSwitcher, setShowDraftSwitcher] = useState(false);

    useEffect(() => {
        const handleAutosave = (e) => {
            setAutosaveStatus(e.detail.status === 'saved' ? 'Draft saved' : 'Draft saving...');
            if (e.detail.status === 'saved') {
                setTimeout(() => setAutosaveStatus(null), 3000);
            }
        };
        const handleShowDrafts = () => setShowDraftSwitcher(true);

        window.addEventListener('autosave', handleAutosave);
        window.addEventListener('show-draft-switcher', handleShowDrafts);
        return () => {
            window.removeEventListener('autosave', handleAutosave);
            window.removeEventListener('show-draft-switcher', handleShowDrafts);
        };
    }, []);

    const hasToolbar =
        toolbarActions || toolbarBulkActions || autosaveStatus || propAutosaveStatus || drafts.length > 0;

    return appShell.wrap(
        <PageFrame
            bare={bare}
            header={{ title: headerTitle, description: headerDescription, breadcrumbs }}
            notice={
                facility?.setup &&
                !route().current('setup.index') && (
                    <div
                        className="mb-2 flex items-center gap-3 rounded-2xl bg-sky-50 px-4 py-2 text-sm text-sky-900"
                        role="status"
                    >
                        <Icon name="hourglass-half" />
                        <span className="flex-1">
                            Your facility is in setup mode. Clinical features open once it is verified.
                        </span>
                        <Link href={route('setup.index')} className={BUTTON_SM}>
                            Setup checklist
                        </Link>
                    </div>
                )
            }
        >
            {children}

            <BodyPortal>
                {hasToolbar && (
                    <UnifiedToolbar
                        actions={toolbarActions}
                        bulkActions={toolbarBulkActions}
                        selectionCount={selectionCount}
                        autosaveStatus={autosaveStatus || propAutosaveStatus}
                        drafts={drafts}
                    />
                )}
                {drafts.length > 0 && (
                    <ConsultationDraftSwitcher
                        drafts={drafts}
                        isOpen={showDraftSwitcher}
                        onClose={() => setShowDraftSwitcher(false)}
                    />
                )}
            </BodyPortal>
        </PageFrame>,
    );
}

AuthenticatedLayout.persistent = appShell.layout;
