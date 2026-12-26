/**
 * The public website pages (App\Support\SitePages): the Tibu platform website
 * (Pages/Central) and each facility's own website (Pages/Website), drawn with
 * the OKJT kit's @okjt/site, with its own stylesheet; the dashboards are
 * resources/js/app.jsx.
 */
import '../css/site.css';
import './bootstrap';

import { createInertiaApp } from '@inertiajs/react';
import { createRoot } from 'react-dom/client';

const pages = import.meta.glob(['./Pages/Central/**/*.jsx', './Pages/Website/**/*.jsx']);

createInertiaApp({
    // The kit's <Seo> sets the full title from each page's `seo` prop.
    title: (title) => title,
    resolve: (name) => {
        const page = pages[`./Pages/${name}.jsx`];
        if (!page) {
            throw new Error(`Website page not found: ${name}`);
        }
        return page().then((module) => module.default);
    },
    setup({ el, App, props }) {
        createRoot(el).render(<App {...props} />);
    },
    progress: { color: '#ff0c64' },
});
