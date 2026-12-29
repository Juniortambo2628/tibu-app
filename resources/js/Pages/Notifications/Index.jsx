import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router } from '@inertiajs/react';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import TableActions from '@/Ui/TableActions';
import PaginationFooter from '@/Ui/PaginationFooter';
import EmptyState from '@/Ui/EmptyState';
import { formatDateTime } from '@/Utils/dateUtils';
import useConfirmAction from '@/Hooks/useConfirmAction';
import Icon from '@/Ui/Icon';

export default function Index({ notifications }) {
    const confirmAction = useConfirmAction();
    const markAsRead = (id) => {
        router.post(route('notifications.mark-read', id));
    };

    const markAllAsRead = () => {
        router.post(route('notifications.read-all'));
    };

    const deleteNotification = async (id) => {
        if (await confirmAction('Delete this notification?')) {
            router.delete(route('notifications.destroy', id));
        }
    };

    return (
        <AuthenticatedLayout headerTitle="Your notifications" breadcrumbs={[{ label: 'Notifications', active: true }]}>
            <Head title="Notifications" />

            <UnifiedToolbar
                actions={[
                    {
                        label: 'Mark all read',
                        icon: 'check-double',
                        onClick: markAllAsRead,
                    },
                ]}
            />

            <div className="py-0">
                {notifications.data.length > 0 ? (
                    <ul className="divide-y divide-tone-100 overflow-hidden rounded-2xl bg-surface border border-tone-100">
                        {notifications.data.map((n) => (
                            <li key={n.id} className={`p-4 sm:px-6 ${!n.read_at ? 'bg-accent/5' : ''}`}>
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex min-w-0 grow gap-3">
                                        <span
                                            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${!n.read_at ? 'bg-accent/10 text-accent' : 'bg-tint text-muted'}`}
                                        >
                                            <Icon name={n.data.icon || 'bell'} className="text-lg" />
                                        </span>
                                        <div className="min-w-0">
                                            <h2
                                                className={`mb-1 text-sm text-ink ${!n.read_at ? 'font-semibold' : 'font-medium'}`}
                                            >
                                                {!n.read_at && <span className="sr-only">Unread: </span>}
                                                {n.data.url ? (
                                                    <Link
                                                        href={route('notifications.open', n.id)}
                                                        className="hover:underline"
                                                    >
                                                        {n.data.title || n.data.message}
                                                    </Link>
                                                ) : (
                                                    n.data.title || n.data.message || 'You have a new update.'
                                                )}
                                            </h2>
                                            {n.data.title && n.data.message && (
                                                <p className="mb-0 text-sm text-muted">{n.data.message}</p>
                                            )}
                                            <time dateTime={n.created_at} className="mt-2 block text-xs text-muted">
                                                {formatDateTime(n.created_at)}
                                            </time>
                                        </div>
                                    </div>
                                    <TableActions
                                        actions={[
                                            !n.read_at && {
                                                icon: 'check',
                                                label: 'Mark as read',
                                                onClick: () => markAsRead(n.id),
                                            },
                                            {
                                                icon: 'trash-alt',
                                                label: 'Delete',
                                                color: 'danger',
                                                onClick: () => deleteNotification(n.id),
                                            },
                                        ].filter(Boolean)}
                                    />
                                </div>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <EmptyState
                        framed
                        icon="bell-slash"
                        title="No notifications yet"
                        message="We'll let you know when something important happens."
                    />
                )}

                {notifications.links && notifications.links.length > 3 && (
                    <div className="mt-6 flex justify-center">
                        <PaginationFooter pagination={notifications} card={false} />
                    </div>
                )}
            </div>
        </AuthenticatedLayout>
    );
}

Index.layout = AuthenticatedLayout.persistent;
