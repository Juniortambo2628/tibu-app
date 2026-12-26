import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

export default defineConfig({
    server: {
        port: 5174,
        strictPort: true,
    },
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './resources/js'),
        },
    },
    plugins: [
        // The Laravel plugin serves/builds the app; Vitest doesn't need it, and
        // it refuses to start a dev server when CI=true (GitHub Actions).
        !process.env.VITEST &&
            laravel({
                // app.jsx: the dashboards; site.jsx: the website pages (OKJT kit, no Bootstrap).
                input: ['resources/js/app.jsx', 'resources/js/site.jsx'],
                refresh: true,
            }),
        react(),
        // Tailwind 4, for the OKJT kit (okjt.config.js → resources/css/okjt-theme.css).
        !process.env.VITEST && tailwindcss(),
    ].filter(Boolean),
    test: {
        globals: true,
        environment: 'jsdom',
        setupFiles: ['./resources/js/__tests__/setup.js'],
        include: ['resources/js/**/*.{test,spec}.{js,jsx}'],
        exclude: ['node_modules', 'vendor', 'public', 'e2e'],
        pool: 'threads',
        testTimeout: 10000,
        hookTimeout: 10000,
        // The kit's packages read Inertia's usePage: inline them so the tests' mocks reach them.
        server: { deps: { inline: [/@okjt\//] } },
    },
});
