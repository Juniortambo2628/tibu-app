import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router } from '@inertiajs/react';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import StatusBadge from '@/Ui/StatusBadge';
import GridCardActions from '@/Ui/GridCardActions';
import { useCallback } from 'react';
import useConfirmAction from '@/Hooks/useConfirmAction';
import Tag from '@/Ui/Tag';
import { BUTTON_ACCENT } from '@/Ui/Buttons';
import EmptyState from '@/Ui/EmptyState';
import Icon from '@/Ui/Icon';

export default function Index({ auth, insurances }) {
    const confirmAction = useConfirmAction();
    const userRole = auth?.user?.role || 'patient';

    const toggleStatus = useCallback((id) => {
        router.post(
            route('insurances.toggle', id),
            {},
            {
                preserveScroll: true,
            },
        );
    }, []);

    const handleDelete = useCallback(async (id) => {
        if (await confirmAction('Remove this insurance provider?')) {
            router.delete(route('insurances.destroy', id), {
                preserveScroll: true,
            });
        }
    }, []);

    return (
        <AuthenticatedLayout headerTitle="Insurance partners" breadcrumbs={[{ label: 'Insurances', active: true }]}>
            <Head title="Health insurances" />

            {userRole === 'admin' && (
                <UnifiedToolbar
                    actions={[
                        {
                            label: 'Add provider',
                            icon: 'plus-circle',
                            href: route('insurances.create'),
                        },
                    ]}
                />
            )}

            <div className="pb-12">
                {insurances.length === 0 ? (
                    <EmptyState
                        framed
                        icon="id-card-alt"
                        title="No insurance partners"
                        message="You haven't added any insurance providers yet. Start by adding your first partner."
                        action={
                            userRole === 'admin' && (
                                <Link href={route('insurances.create')} className={BUTTON_ACCENT}>
                                    Add provider
                                </Link>
                            )
                        }
                    />
                ) : (
                    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {insurances.map((insurance) => (
                            <article
                                key={insurance.insurance_id}
                                className="flex flex-col overflow-hidden rounded-2xl bg-surface shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
                            >
                                <div className="flex items-center justify-between border-b border-tone-100 bg-tint p-4">
                                    <button
                                        type="button"
                                        onClick={() => toggleStatus(insurance.insurance_id)}
                                        aria-label={`${insurance.is_active ? 'Deactivate' : 'Activate'} ${insurance.name}`}
                                        className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                                    >
                                        <StatusBadge status={insurance.is_active ? 'active' : 'inactive'} />
                                    </button>
                                    <GridCardActions
                                        className="mt-0 border-0 pt-0"
                                        actions={[
                                            {
                                                icon: 'edit',
                                                label: 'Edit details',
                                                href: route('insurances.edit', insurance.insurance_id),
                                            },
                                            {
                                                icon: 'trash',
                                                label: 'Delete provider',
                                                color: 'danger',
                                                onClick: () => handleDelete(insurance.insurance_id),
                                            },
                                        ]}
                                    />
                                </div>

                                <div className="flex flex-1 flex-col items-center p-6 text-center">
                                    <div className="mb-6 flex h-25 w-38 items-center justify-center rounded-xl border border-tone-100 bg-surface p-2 shadow-sm">
                                        <img
                                            src={insurance.logo_url}
                                            alt={insurance.name}
                                            className="max-h-20 max-w-full rounded-lg object-contain"
                                        />
                                    </div>
                                    <h3 className="mb-2 text-base font-semibold text-ink">{insurance.name}</h3>

                                    {insurance.link && (
                                        <a
                                            href={insurance.link}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="mt-auto pt-4 text-sm font-semibold text-accent no-underline hover:underline"
                                        >
                                            <Icon name="external-link-alt" className="mr-1" />
                                            Visit website
                                        </a>
                                    )}
                                </div>

                                <div className="px-6 pb-6 text-center">
                                    <Tag tone="neutral">Priority {insurance.sort_order}</Tag>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </div>
        </AuthenticatedLayout>
    );
}

Index.layout = AuthenticatedLayout.persistent;
