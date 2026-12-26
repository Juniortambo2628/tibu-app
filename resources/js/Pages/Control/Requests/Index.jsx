import { Link } from '@inertiajs/react';
import { useMemo } from 'react';
import DashboardPanel from '@/Ui/DashboardPanel';
import DashboardTable from '@/Ui/DashboardTable';
import ControlLayout from '@/Layouts/ControlLayout';
import { BUTTON, BUTTON_ACCENT_SM, BUTTON_SM } from '@/Ui/Buttons';
import Icon from '@/Ui/Icon';

const TABS = {
    pending: 'Waiting',
    in_review: 'Documents submitted',
    approved: 'Approved',
    declined: 'Declined',
    expired: 'Expired',
};

const WHEN = { pending: 'Received', in_review: 'Submitted', expired: 'Expired' };

const EMPTY = {
    pending: 'No requests waiting. New ones from the Get Started page appear here.',
    in_review: 'No facility is waiting for document review.',
    expired: 'Requests whose email was not confirmed within 24 hours appear here.',
};

export default function Index({ requests, status, counts }) {
    const pending = status === 'pending' || status === 'in_review';

    const columns = useMemo(
        () => [
            {
                id: 'facility',
                header: 'Facility',
                cell: ({ row }) => (
                    <div>
                        <div className="font-semibold text-ink">{row.original.facility_name}</div>
                        <div className="text-xs text-muted">{row.original.tier ?? 'Type not given'}</div>
                    </div>
                ),
            },
            {
                id: 'contact',
                header: 'Contact',
                cell: ({ row }) => (
                    <div>
                        <div>{row.original.contact_name}</div>
                        <div className="text-xs text-muted">{row.original.contact_email}</div>
                    </div>
                ),
            },
            { id: 'county', header: 'County', cell: ({ row }) => row.original.county ?? '—' },
            {
                id: 'when',
                header: WHEN[status] ?? 'Reviewed',
                cell: ({ row }) => <span className="text-muted">{row.original.when}</span>,
            },
            {
                id: 'open',
                header: '',
                cell: ({ row }) => (
                    <div className="text-right">
                        <Link href={route('control.requests.show', row.original.id)} className={BUTTON_SM}>
                            {pending ? 'Review' : 'View'}
                        </Link>
                    </div>
                ),
            },
        ],
        [pending, status],
    );

    return (
        <ControlLayout
            title="Onboarding requests"
            actions={
                <a href={route('get-started')} target="_blank" rel="noopener" className={BUTTON}>
                    <Icon name="external-link-alt" className="mr-2" />
                    Public form
                </a>
            }
        >
            <nav aria-label="Request status" className="mb-6 flex flex-wrap gap-2">
                {Object.entries(TABS).map(([key, label]) => (
                    <Link
                        key={key}
                        href={route('control.requests.index', { status: key })}
                        preserveState
                        className={status === key ? BUTTON_ACCENT_SM : BUTTON_SM}
                        aria-current={status === key ? 'page' : undefined}
                    >
                        {label} <span className="ml-1">{counts[key] ?? 0}</span>
                    </Link>
                ))}
            </nav>

            <DashboardPanel title={TABS[status]} icon="inbox" headerVariant="section">
                <DashboardTable
                    noCard
                    data={requests.data}
                    columns={columns}
                    pagination={requests}
                    emptyMessage={EMPTY[status] ?? 'Nothing here yet.'}
                />
            </DashboardPanel>
        </ControlLayout>
    );
}

Index.layout = ControlLayout.persistent;
