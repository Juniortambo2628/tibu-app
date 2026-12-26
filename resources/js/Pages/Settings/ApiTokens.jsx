import Notice from '@/Ui/Notice';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { TableCellPrimary } from '@/Ui/TableCells';
import DashboardTable from '@/Ui/DashboardTable';
import { Head, useForm, usePage, router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { formatDateOnly, formatDateTime } from '@/Utils/dateUtils';
import FormField from '@/Ui/FormField';
import useConfirmAction from '@/Hooks/useConfirmAction';
import { BUTTON_ACCENT, BUTTON_ACCENT_SM, BUTTON_DANGER_SM } from '@/Ui/Buttons';
import TextInput from '@/Ui/TextInput';
import FormSelect from '@/Ui/FormSelect';
import Icon from '@/Ui/Icon';

export default function ApiTokens({ tokens, lifetimes, defaultLifetime }) {
    const confirmAction = useConfirmAction();
    const { flash } = usePage().props;
    const [revealedToken, setRevealedToken] = useState(flash?.new_api_token || null);

    const { data, setData, post, processing, reset, errors } = useForm({
        name: '',
        days: defaultLifetime,
    });

    useEffect(() => {
        if (flash?.new_api_token) {
            setRevealedToken(flash.new_api_token);
        }
    }, [flash?.new_api_token]);

    const createToken = (e) => {
        e.preventDefault();
        post(route('admin.api-tokens.store'), {
            onSuccess: () => reset(),
        });
    };

    const revokeToken = async (id) => {
        if (!(await confirmAction('Revoke this API token? Applications using it will lose access.'))) return;
        router.delete(route('admin.api-tokens.destroy', id));
    };

    const copyToken = () => {
        if (revealedToken) {
            navigator.clipboard.writeText(revealedToken);
            toast.success('Token copied to clipboard');
        }
    };

    const columns = [
        { header: 'Name', cell: ({ row }) => <TableCellPrimary>{row.original.name}</TableCellPrimary> },
        {
            header: 'Created',
            cell: ({ row }) => (row.original.created_at ? formatDateOnly(row.original.created_at) : '—'),
        },
        {
            header: 'Last used',
            cell: ({ row }) => (row.original.last_used_at ? formatDateTime(row.original.last_used_at) : 'Never'),
        },
        {
            header: 'Expires',
            cell: ({ row }) => {
                const date = row.original.expires_at;
                if (!date) return '—';
                return new Date(date) < new Date() ? 'Expired' : formatDateOnly(date);
            },
        },
        {
            id: 'actions',
            header: '',
            cell: ({ row }) => (
                <button type="button" onClick={() => revokeToken(row.original.id)} className={BUTTON_DANGER_SM}>
                    Revoke
                </button>
            ),
        },
    ];

    return (
        <AuthenticatedLayout
            headerTitle="API access tokens"
            breadcrumbs={[
                { label: 'Settings', url: route('admin.settings.index') },
                { label: 'API tokens', active: true },
            ]}
        >
            <Head title="API tokens" />

            <div className="py-0 tibu-row gap-6">
                <div className="col-span-12 lg:col-span-5">
                    <div className="tibu-card border-0 shadow-sm rounded-2xl">
                        <div className="p-6">
                            <h5 className="font-semibold mb-4">Create a token</h5>
                            <p className="text-muted text-sm">
                                Tokens inherit your current permissions. Use as{' '}
                                <code>Authorization: Bearer {'{token}'}</code> on <code>/api/v1/*</code> requests.
                            </p>
                            <form onSubmit={createToken} className="flex flex-col gap-3">
                                <FormField label="Token name" htmlFor="token_name" className="" error={errors.name}>
                                    <TextInput
                                        id="token_name"
                                        type="text"
                                        placeholder="e.g. Mobile app"
                                        value={data.name}
                                        onChange={(e) => setData('name', e.target.value)}
                                        required
                                    />
                                </FormField>
                                <FormField label="Expires after" htmlFor="token_days" className="" error={errors.days}>
                                    <FormSelect
                                        id="token_days"
                                        placeholder={null}
                                        value={data.days}
                                        onChange={(e) => setData('days', Number(e.target.value))}
                                    >
                                        {lifetimes.map((days) => (
                                            <option key={days} value={days}>
                                                {days} days
                                            </option>
                                        ))}
                                    </FormSelect>
                                </FormField>
                                <button type="submit" disabled={processing} className={BUTTON_ACCENT}>
                                    {processing ? 'Creating…' : 'Generate token'}
                                </button>
                            </form>

                            {revealedToken && (
                                <Notice tone="warning" title="Copy your new token now" className="mt-6">
                                    <p className="mb-2">It won't be shown again.</p>
                                    <code className="mb-2 block break-all text-sm">{revealedToken}</code>
                                    <button type="button" onClick={copyToken} className={BUTTON_ACCENT_SM}>
                                        <Icon name="copy" className="mr-1" /> Copy
                                    </button>
                                </Notice>
                            )}
                        </div>
                    </div>
                </div>

                <div className="col-span-12 lg:col-span-7">
                    <div className="tibu-card border-0 shadow-sm rounded-2xl">
                        <div className="p-6">
                            <h5 className="font-semibold mb-4">Active tokens</h5>
                            <DashboardTable
                                noCard
                                data={tokens}
                                columns={columns}
                                idField="id"
                                emptyIcon="key"
                                emptyMessage="No API tokens yet."
                            />
                        </div>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}

ApiTokens.layout = AuthenticatedLayout.persistent;
