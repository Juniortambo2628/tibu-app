import { useMemo } from 'react';
import { usePage } from '@inertiajs/react';

/**
 * The page's title and description for the kit's <Seo> (`site.seo.resolve`),
 * from the `seo` prop the controller passes: { title, description, index }.
 * The same values are written on the server by resources/views/site.blade.php,
 * so search engines and link previews get them without running the page.
 * Pages that set `index: false` (the steps of a form) are not indexed.
 */
export function useSeo(siteName, homeTitle) {
    const { seo } = usePage().props;
    const title = seo?.title;
    const description = seo?.description;
    const index = seo?.index;

    return useMemo(() => {
        if (!seo) {
            return undefined;
        }
        return {
            title: title ? `${title} · ${siteName}` : homeTitle,
            ...(description ? { description } : {}),
            indexable: index !== false,
        };
    }, [title, description, index, siteName, homeTitle]);
}
