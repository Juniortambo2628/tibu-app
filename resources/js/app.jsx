// The dashboards' styles: the OKJT kit and Tailwind. See resources/css/app.css.
import '../css/app.css';

import './bootstrap';
import './echo';

import { createInertiaApp } from '@inertiajs/react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { createRoot } from 'react-dom/client';
import { ConfirmProvider } from '@/Hooks/useConfirmAction';

const appName = import.meta.env.VITE_APP_NAME || 'Tibu';

// Page titles carry the facility's own name (e.g. "Patients · Alpha Clinic").
const initialPage = JSON.parse(document.getElementById('app')?.dataset.page || '{}');
const siteName = initialPage?.props?.facility?.name || appName;

createInertiaApp({
    title: (title) => (title ? `${title} · ${siteName}` : siteName),
    // Website pages (Pages/Central, Pages/Website) are site.jsx's; tests aren't pages.
    resolve: (name) =>
        resolvePageComponent(
            `./Pages/${name}.jsx`,
            import.meta.glob([
                './Pages/**/*.jsx',
                '!./Pages/**/__tests__/**',
                '!./Pages/Central/**',
                '!./Pages/Website/**',
            ]),
        ),
    setup({ el, App, props }) {
        const root = createRoot(el);

        root.render(
            <ConfirmProvider>
                <App {...props} />
            </ConfirmProvider>,
        );
    },
    progress: {
        color: '#ff0c64',
    },
});
