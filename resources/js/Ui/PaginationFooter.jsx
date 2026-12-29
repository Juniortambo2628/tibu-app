import { createPortal } from 'react-dom';
import { router } from '@inertiajs/react';
import { AdminPagination } from '@okjt/dashboard';
import { normalizePagination, pageUrl } from '@/Utils/paginationUtils';
import { usePageFrame } from '@/Shell/page';
import { cx } from '@/Ui/tones';

/**
 * The foot of a paginated list: the kit's AdminPagination ("1–15 of 120",
 * the page buttons), moving through Laravel's pages (any paginator, or a
 * resource collection's meta). Nothing when it all fits on one page. On a
 * page that is one list it is the card's foot, always in view.
 */
// eslint-disable-next-line no-unused-vars
export default function PaginationFooter({ pagination, className = '', card = true }) {
    const frame = usePageFrame();
    const page = normalizePagination(pagination);

    if (!page || !page.hasPages) return null;

    const go = (number) => {
        const url = pageUrl(page.links, number);
        if (url) router.visit(url, { preserveScroll: true });
    };

    const foot = (
        <div className={cx('border-t border-tone-100', className)}>
            <AdminPagination
                currentPage={page.currentPage}
                pageSize={page.perPage}
                totalItems={page.total}
                onPageChange={go}
            />
        </div>
    );
    return frame?.solo && frame.slots.footer ? createPortal(foot, frame.slots.footer) : foot;
}
