/**
 * URL for a file uploaded by this facility (the tenant's `public` disk).
 *
 * Each facility's uploads are isolated on disk and served per facility at
 * /f/{tenant}/files/{path} (route `tenant.files`) — not from the shared
 * /storage symlink. Ziggy fills {tenant} from the current facility. Path
 * segments are encoded individually so nested paths keep their slashes.
 */
export function tenantFileUrl(path) {
    const clean = String(path || '')
        .replace(/^\/?storage\//, '')
        .replace(/^\/+/, '');
    const encoded = clean.split('/').map(encodeURIComponent).join('/');
    return route('tenant.files', { path: '__TIBU_FILE__' }).replace('__TIBU_FILE__', encoded);
}

/**
 * Resolves a stored image path to a browser-ready URL.
 * Public assets (/assets/...) and absolute URLs are returned as-is.
 * Uploaded files (CMS images, blog images, insurance logos, avatars) are
 * served from the current facility via tenantFileUrl().
 */
export function resolvePublicImageUrl(path, fallback = '') {
    if (!path) return fallback;

    if (path.startsWith('http://') || path.startsWith('https://')) {
        return path;
    }

    // Fix mistaken /storage//assets/... prefixes from legacy data or bad joins
    if (path.startsWith('/storage/')) {
        const withoutStorage = path.replace(/^\/storage\/+/, '/');
        if (withoutStorage.startsWith('/assets/')) {
            return withoutStorage;
        }
        return tenantFileUrl(withoutStorage);
    }

    if (path.startsWith('/assets/') || path.includes('/assets/')) {
        return path.startsWith('/') ? path : `/${path}`;
    }

    if (path.startsWith('/')) {
        return path;
    }

    return tenantFileUrl(path);
}
