import { Link } from '@inertiajs/react';
import { NotificationsBell } from '@okjt/dashboard';
import { fileInbox } from '@/Shell/inbox';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

/**
 * A top-bar inbox (messages, notifications): the kit's NotificationsBell (its
 * state, polling and dismissal) in the kit bell's look, with what Tibu's need
 * on top: their own icon and title, and a link to the full list.
 *
 * The items arrive with every page (HandleInertiaRequests), so nothing is
 * fetched: the bell reads them through the frame's `api` (Shell/inbox.js).
 *
 *   items       [{ id, title, message, when, read_at, link?, icon?, avatar? }]
 *   icon        Font Awesome name ("bell")
 *   markAllUrl  POST to mark them all read ("Mark all read" shows when given)
 *   markOneUrl  (id) => POST URL to mark one read
 *   viewAll     { label, href }
 */
export default function InboxMenu({ id, label, icon, empty, items = [], markAllUrl, markOneUrl, viewAll }) {
    fileInbox(id, { items, markAllUrl, markOneUrl });
    // A new page brings new items: the bell reads them again.
    const version = items.map((item) => `${item.id}:${item.read_at ? 1 : 0}`).join(',');

    return (
        <div>
            <NotificationsBell
                key={version}
                listPath={`/tibu/inbox/${id}`}
                markAllPath={`/tibu/inbox/${id}/read-all`}
                markOnePath={`/tibu/inbox/${id}/read/:id`}
                renderButton={({ toggle, open, unreadCount }) => (
                    <button
                        type="button"
                        onClick={toggle}
                        aria-label={unreadCount > 0 ? `${label}, ${unreadCount} unread` : label}
                        aria-haspopup="true"
                        aria-expanded={open}
                        className="relative flex h-9 min-w-9 items-center justify-center gap-2 rounded-full px-2 text-soft transition-colors hover:bg-contrast/5"
                    >
                        <Icon name={icon} />
                        <span className="hidden text-sm font-medium 2xl:inline">{label}</span>
                        {unreadCount > 0 && (
                            <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[0.65rem] font-semibold text-white">
                                {unreadCount > 9 ? '9+' : unreadCount}
                            </span>
                        )}
                    </button>
                )}
                renderPanel={({ notifications, unreadCount, markAllRead, close }) => (
                    <div className="absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-tone-100 bg-surface py-2 shadow-xl">
                        <div className="flex items-center justify-between border-b border-tone-50 px-4 py-2">
                            <h2 className="font-medium text-tone-800">{label}</h2>
                            {markAllUrl && unreadCount > 0 && (
                                <button
                                    type="button"
                                    onClick={markAllRead}
                                    className="text-xs text-accent hover:text-accent-dark"
                                >
                                    Mark all read
                                </button>
                            )}
                        </div>
                        <div className="max-h-[300px] overflow-y-auto">
                            {notifications.length === 0 ? (
                                <p className="px-4 py-8 text-center text-xs italic text-tone-400">{empty}</p>
                            ) : (
                                notifications.map((item) => (
                                    <Link
                                        key={item.id}
                                        href={item.link ?? viewAll.href}
                                        onClick={close}
                                        className="flex items-start gap-3 border-b border-tone-50 px-4 py-3 text-left transition-colors last:border-0 hover:bg-paper-warm focus:bg-paper-warm focus:outline-none"
                                    >
                                        <span
                                            className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center overflow-hidden rounded-lg bg-accent/10 text-xs text-accent"
                                            aria-hidden="true"
                                        >
                                            {item.avatar ? (
                                                <img src={item.avatar} alt="" className="h-full w-full object-cover" />
                                            ) : (
                                                <Icon name={item.icon ?? icon} />
                                            )}
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span
                                                className={cx(
                                                    'block truncate text-sm',
                                                    item.read_at
                                                        ? 'font-medium text-tone-700'
                                                        : 'font-bold text-tone-900',
                                                )}
                                            >
                                                {item.title}
                                            </span>
                                            {item.message && (
                                                <span className="mt-0.5 block truncate text-xs text-tone-600">
                                                    {item.message}
                                                </span>
                                            )}
                                            <span className="mt-1 block text-xs text-tone-500">{item.when}</span>
                                        </span>
                                        {!item.read_at && (
                                            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent">
                                                <span className="sr-only">Unread</span>
                                            </span>
                                        )}
                                    </Link>
                                ))
                            )}
                        </div>
                        <div className="border-t border-tone-50 px-4 pt-2">
                            <Link
                                href={viewAll.href}
                                onClick={close}
                                className="text-xs font-medium text-accent hover:text-accent-dark"
                            >
                                {viewAll.label}
                            </Link>
                        </div>
                    </div>
                )}
            />
        </div>
    );
}
