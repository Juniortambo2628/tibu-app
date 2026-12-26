import { Head, usePage } from '@inertiajs/react';
import PageHeader from '@/Ui/PageHeader';
import { BUTTON_SM } from '@/Ui/Buttons';
import DashboardFrame from '@/Shell/DashboardFrame';
import { useBrand } from '@/Utils/useFacility';
import { definePersistentLayout } from '@/Layouts/persistent';
import Icon from '@/Ui/Icon';

/** First breadcrumb on every control-plane page. */
export const controlHome = () => ({ label: 'Control plane', url: route('control.facilities.index') });

/** The superadmin frame: the same dashboard frame as the facility app, with the Tibu mark and menu. */
function ControlShell({ children }) {
    const { control } = usePage().props;
    const brand = useBrand();

    const menuItems = [
        {
            id: 'facilities',
            text: 'Facilities',
            url: route('control.facilities.index'),
            icon: 'hospital',
            // Facility pages live under /control and /control/facilities, but a facility's billing is Billing.
            match: (url) => (url === '/control' || url.startsWith('/control/facilities')) && !url.endsWith('/billing'),
        },
        {
            id: 'requests',
            text: 'Requests',
            url: route('control.requests.index'),
            icon: 'inbox',
            badge: control?.pending_requests ?? 0,
        },
        {
            id: 'billing',
            text: 'Billing',
            url: route('control.billing.index'),
            icon: 'file-invoice-dollar',
            group: 'Finance',
            match: (url) => url.startsWith('/control/billing') || /\/control\/facilities\/[^/]+\/billing/.test(url),
        },
    ];

    return (
        <DashboardFrame
            logo={{ src: brand.mark, alt: 'Tibu' }}
            title="Tibu control plane"
            menuItems={menuItems}
            cookieBanner={false}
            account={{
                user: control?.user ? { name: control.user.name, email: control.user.email } : null,
                roleText: 'Tibu control plane',
                logoutUrl: route('control.logout'),
            }}
            topbar={
                <>
                    <a className={BUTTON_SM} href={route('central.home')} target="_blank" rel="noopener">
                        <Icon name="external-link-alt" />
                        Website
                    </a>
                </>
            }
        >
            {children}
        </DashboardFrame>
    );
}

const controlShell = definePersistentLayout(ControlShell);

/**
 * Each control-plane page: its browser title, page header and content.
 * Pages set `Page.layout = ControlLayout.persistent` so the shell stays mounted.
 */
export default function ControlLayout({ title, breadcrumbs = [], actions, children }) {
    return controlShell.wrap(
        <div className="page-content">
            <Head title={title} />
            <PageHeader
                title={title}
                breadcrumbs={breadcrumbs}
                home={controlHome()}
                showBack={false}
                actions={actions}
            />
            {children}
        </div>,
    );
}

ControlLayout.persistent = controlShell.layout;
