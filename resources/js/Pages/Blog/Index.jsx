import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router } from '@inertiajs/react';
import useViewToggle from '@/Hooks/useViewToggle';
import RegistryTablePanel from '@/Ui/RegistryTablePanel';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import TableActions from '@/Ui/TableActions';
import GridCardActions from '@/Ui/GridCardActions';
import StatusBadge from '@/Ui/StatusBadge';
import { formatDateOnly } from '@/Utils/dateUtils';
import { resolvePublicImageUrl } from '@/Utils/imageUtils';
import EmptyState from '@/Ui/EmptyState';
import { useBrand } from '@/Utils/useFacility';
import useConfirmAction from '@/Hooks/useConfirmAction';
import Icon from '@/Ui/Icon';

/** A post's cover image, or a placeholder icon when it has none. */
function PostThumb({ post, src, className, iconClass = '' }) {
    return post.image_path ? (
        <img src={src(post.image_path)} alt="" className={`${className} shrink-0 bg-tint object-cover`} />
    ) : (
        <div className={`${className} flex shrink-0 items-center justify-center bg-tint`}>
            <Icon name="image" className={`text-faint ${iconClass}`} />
        </div>
    );
}

export default function Index({ blogs }) {
    const confirmAction = useConfirmAction();
    const fallbackImage = useBrand().mark;
    const { viewMode, handleViewChange } = useViewToggle({ defaultView: 'grid' });

    const handleDelete = async (id) => {
        if (await confirmAction('Delete this blog post?')) {
            router.delete(route('blog.destroy', id));
        }
    };

    const getImageUrl = (path) => resolvePublicImageUrl(path, fallbackImage);

    return (
        <AuthenticatedLayout headerTitle="Blog posts" breadcrumbs={[{ label: 'Blog', active: true }]}>
            <Head title="Blog posts" />

            <UnifiedToolbar
                viewMode={viewMode}
                onViewModeChange={handleViewChange}
                actions={[{ label: 'New post', icon: 'plus', href: route('blog.create') }]}
            />

            <div className="py-0">
                {viewMode === 'list' ? (
                    <RegistryTablePanel
                        title="Blog posts"
                        icon="blog"
                        data={blogs}
                        columns={[
                            {
                                header: 'Article',
                                accessorKey: 'title',
                                cell: (info) => (
                                    <div className="flex items-center gap-4">
                                        <PostThumb
                                            post={info.row.original}
                                            src={getImageUrl}
                                            className="h-12 w-12 rounded-lg"
                                        />
                                        <div>
                                            <div className="font-semibold text-ink">{info.getValue()}</div>
                                            <div className="text-xs font-semibold text-accent">
                                                /{info.row.original.slug}
                                            </div>
                                        </div>
                                    </div>
                                ),
                            },
                            {
                                header: 'Details',
                                accessorKey: 'author',
                                cell: (info) => (
                                    <div>
                                        <div className="text-sm">
                                            <Icon name="user-circle" className="mr-1 text-muted" />{' '}
                                            {info.row.original.author?.first_name} {info.row.original.author?.last_name}
                                        </div>
                                        <div className="text-xs text-muted">
                                            <Icon name="calendar-alt" className="mr-1" />{' '}
                                            {formatDateOnly(info.row.original.created_at)}
                                        </div>
                                    </div>
                                ),
                            },
                            {
                                header: 'Status',
                                accessorKey: 'is_published',
                                cell: (info) => <StatusBadge status={info.getValue() ? 'published' : 'draft'} />,
                            },
                            {
                                header: 'Actions',
                                id: 'actions',
                                cell: (info) => (
                                    <TableActions
                                        actions={[
                                            {
                                                icon: 'edit',
                                                label: 'Edit post',
                                                href: route('blog.edit', info.row.original.id),
                                            },
                                            {
                                                icon: 'trash',
                                                label: 'Delete post',
                                                color: 'danger',
                                                onClick: () => handleDelete(info.row.original.id),
                                            },
                                        ]}
                                    />
                                ),
                            },
                        ]}
                        emptyMessage="No blog posts found."
                    />
                ) : (
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                        {blogs.length > 0 ? (
                            blogs.map((post) => (
                                <article
                                    key={post.id}
                                    className="flex flex-col overflow-hidden rounded-2xl bg-surface border border-tone-100"
                                >
                                    <div className="relative">
                                        <PostThumb
                                            post={post}
                                            src={getImageUrl}
                                            className="h-45 w-full"
                                            iconClass="text-3xl"
                                        />
                                        <StatusBadge
                                            status={post.is_published ? 'published' : 'draft'}
                                            className="absolute right-4 top-4 shadow-sm"
                                        />
                                    </div>
                                    <div className="flex flex-1 flex-col p-6">
                                        <h3 className="mb-2 line-clamp-2 text-base font-semibold text-ink">
                                            {post.title}
                                        </h3>
                                        <p className="mb-6 line-clamp-3 text-sm text-muted">
                                            {post.excerpt || post.content?.substring(0, 100) + '…'}
                                        </p>
                                        <GridCardActions
                                            actions={[
                                                {
                                                    icon: 'edit',
                                                    label: 'Edit post',
                                                    href: route('blog.edit', post.id),
                                                },
                                                {
                                                    icon: 'trash',
                                                    label: 'Delete post',
                                                    color: 'danger',
                                                    onClick: () => handleDelete(post.id),
                                                },
                                            ]}
                                        />
                                    </div>
                                </article>
                            ))
                        ) : (
                            <EmptyState
                                framed
                                icon="blog"
                                title="No blog posts yet"
                                message="Start writing!"
                                className="md:col-span-2 lg:col-span-3"
                            />
                        )}
                    </div>
                )}
            </div>
        </AuthenticatedLayout>
    );
}

Index.layout = AuthenticatedLayout.persistent;
