import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router } from '@inertiajs/react';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import RegistryTablePanel from '@/Ui/RegistryTablePanel';
import TableActions from '@/Ui/TableActions';
import { TableCellPrimary } from '@/Ui/TableCells';

export default function Index({ templates }) {
    const columns = [
        {
            header: 'Mailable class',
            accessorKey: 'mailable',
            cell: (info) => <TableCellPrimary>{info.getValue()}</TableCellPrimary>,
        },
        {
            header: 'Subject',
            accessorKey: 'subject',
            cell: (info) => <TableCellPrimary className="text-muted">{info.getValue()}</TableCellPrimary>,
        },
        {
            header: 'Actions',
            id: 'actions',
            cell: (info) => (
                <TableActions
                    actions={[
                        {
                            icon: 'edit',
                            label: 'Edit template',
                            href: route('mail-templates.edit', info.row.original.id),
                        },
                    ]}
                />
            ),
        },
    ];

    return (
        <AuthenticatedLayout
            headerTitle="Email templates"
            breadcrumbs={[
                { label: 'Settings', url: route('admin.settings.index') },
                { label: 'Email templates', active: true },
            ]}
        >
            <Head title="Email templates" />

            <UnifiedToolbar
                actions={[
                    {
                        label: 'Refresh templates',
                        icon: 'sync-alt',
                        onClick: () => router.reload({ preserveScroll: true }),
                    },
                ]}
            />

            <RegistryTablePanel
                title="Mail templates"
                icon="envelope-open-text"
                data={templates}
                columns={columns}
                emptyMessage="No templates found. Run the seeder or create new ones."
            />
        </AuthenticatedLayout>
    );
}

Index.layout = AuthenticatedLayout.persistent;
