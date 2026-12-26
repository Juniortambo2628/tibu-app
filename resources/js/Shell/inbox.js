import { router } from '@inertiajs/react';

/*
 * The top-bar inboxes' items, for the kit's NotificationsBell. The kit's
 * bell reads through the dashboard `api` (GET a list, POST to mark read);
 * Tibu's items come with every page instead, so InboxMenu files them here
 * and DashboardFrame's `api` answers from here.
 *
 *   /tibu/inbox/{id}               the items
 *   /tibu/inbox/{id}/read-all      mark them all read (an Inertia visit)
 *   /tibu/inbox/{id}/read/{item}   mark one read
 */
const feeds = new Map();

export function fileInbox(id, feed) {
    feeds.set(id, feed);
}

/** An Inertia POST, as a promise the kit can await. */
const post = (url) =>
    new Promise((resolve) =>
        router.post(url, {}, { preserveScroll: true, preserveState: true, onFinish: () => resolve({ data: {} }) }),
    );

/** GET for the api: an inbox's items, or null when the path isn't one. */
export function inboxGet(path) {
    const match = path.match(/^\/tibu\/inbox\/([\w-]+)$/);
    return match ? { data: feeds.get(match[1])?.items ?? [] } : null;
}

/** POST for the api: marks read, or null when the path isn't an inbox's. */
export function inboxPost(path) {
    const all = path.match(/^\/tibu\/inbox\/([\w-]+)\/read-all$/);
    if (all) {
        const url = feeds.get(all[1])?.markAllUrl;
        return url ? post(url) : Promise.resolve({ data: {} });
    }
    const one = path.match(/^\/tibu\/inbox\/([\w-]+)\/read\/(.+)$/);
    if (one) {
        const url = feeds.get(one[1])?.markOneUrl?.(decodeURIComponent(one[2]));
        return url ? post(url) : Promise.resolve({ data: {} });
    }
    return null;
}
