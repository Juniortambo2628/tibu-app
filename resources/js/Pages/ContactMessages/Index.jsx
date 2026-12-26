import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router } from '@inertiajs/react';
import RegistryTablePanel from '@/Ui/RegistryTablePanel';
import StatusBadge from '@/Ui/StatusBadge';
import TableActions from '@/Ui/TableActions';
import { TableCellPrimary, TableCellStack } from '@/Ui/TableCells';
import { formatDateOnly, formatDateTime } from '@/Utils/dateUtils';
import { useState } from 'react';
import useConfirmAction from '@/Hooks/useConfirmAction';

export default function Index({ messages }) {
    const confirmAction = useConfirmAction();
    const [, setProcessing] = useState(null);
    const [selectedIds, setSelectedIds] = useState([]);

    const markAsRead = (id) => {
        setProcessing(id);
        router.post(
            route('admin.messages.read', id),
            {},
            {
                onFinish: () => setProcessing(null),
            },
        );
    };

    const deleteMessage = async (id) => {
        if (await confirmAction('Delete this message?')) {
            router.delete(route('admin.messages.destroy', id));
        }
    };

    return (
        <AuthenticatedLayout headerTitle="Website inquiries" breadcrumbs={[{ label: 'Messages', active: true }]}>
            <Head title="Contact messages" />

            <div className="py-0">
                <RegistryTablePanel
                    title="Contact messages"
                    icon="envelope"
                    data={messages}
                    columns={[
                        {
                            header: 'Status',
                            accessorKey: 'status',
                            cell: (info) => <StatusBadge status={info.getValue()} />,
                        },
                        {
                            header: 'From',
                            accessorKey: 'name',
                            cell: (info) => (
                                <TableCellStack primary={info.getValue()} secondary={info.row.original.email} />
                            ),
                        },
                        {
                            header: 'Message preview',
                            accessorKey: 'message',
                            cell: (info) => (
                                <TableCellPrimary className="max-w-xs truncate text-muted">
                                    {info.getValue()}
                                </TableCellPrimary>
                            ),
                        },
                        {
                            header: 'Received',
                            accessorKey: 'created_at',
                            cell: (info) => (
                                <TableCellStack
                                    primary={formatDateOnly(info.getValue())}
                                    secondary={formatDateTime(info.getValue())}
                                />
                            ),
                        },
                        {
                            header: 'Actions',
                            id: 'actions',
                            cell: (info) => {
                                const actions = [
                                    {
                                        icon: 'eye',
                                        label: 'View message',
                                        href: route('admin.messages.show', info.row.original.contact_message_id),
                                    },
                                ];
                                if (info.row.original.status === 'pending') {
                                    actions.push({
                                        icon: 'check',
                                        label: 'Mark as read',
                                        onClick: () => markAsRead(info.row.original.contact_message_id),
                                    });
                                }
                                actions.push({
                                    icon: 'trash',
                                    label: 'Delete',
                                    color: 'danger',
                                    onClick: () => deleteMessage(info.row.original.contact_message_id),
                                });
                                return <TableActions actions={actions} />;
                            },
                        },
                    ]}
                    emptyMessage="No messages yet"
                    selectable={true}
                    selectedIds={selectedIds}
                    onSelectionChange={setSelectedIds}
                    idField="contact_message_id"
                />
            </div>
        </AuthenticatedLayout>
    );
}

Index.layout = AuthenticatedLayout.persistent;
