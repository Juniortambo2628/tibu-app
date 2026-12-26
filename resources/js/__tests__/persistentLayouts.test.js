import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/*
 * Pages that share a layout keep its shell mounted between visits (no reload,
 * no re-mount): every page rendering one of these layouts must also set
 * `Page.layout = <Layout>.persistent`.
 */
const LAYOUTS = ['AuthenticatedLayout', 'AuthLayout', 'ControlLayout'];
const pagesDir = join(__dirname, '..', 'Pages');

function pageFiles(dir) {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) {
            return ['__tests__', 'Partials'].includes(name) ? [] : pageFiles(path);
        }
        return path.endsWith('.jsx') ? [path] : [];
    });
}

describe('persistent layouts', () => {
    it('every page that uses a shared layout keeps it mounted', () => {
        const missing = pageFiles(pagesDir).flatMap((file) => {
            const source = readFileSync(file, 'utf8');
            const layout = LAYOUTS.find((name) => new RegExp(`<${name}[\\s>]`).test(source));
            const page = source.match(/^export default function (\w+)/m)?.[1];
            if (!layout || !page) {
                return [];
            }
            return source.includes(`${page}.layout = ${layout}.persistent;`) ? [] : [file.slice(pagesDir.length + 1)];
        });

        expect(missing).toEqual([]);
    });
});
