import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { SOURCE_DIR, unknownTailwindClasses } from '../../../scripts/css-classes.mjs';
import { hasIcon } from '../Ui/Icon';

/*
 * Guards for shared UI conventions across pages and components. Each rule
 * names the shared piece to use instead.
 */
const root = join(__dirname, '..');

function sourceFiles(dir) {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) {
            return name === '__tests__' ? [] : sourceFiles(path);
        }
        return /\.jsx?$/.test(path) ? [path] : [];
    });
}

const files = ['Pages', 'Components', 'Layouts', 'Site', 'Shell', 'Ui'].flatMap((dir) => sourceFiles(join(root, dir)));

function offenders(pattern, allow = []) {
    return files
        .map((file) => file.slice(root.length + 1))
        .filter((file) => !allow.includes(file))
        .filter((file) => pattern.test(readFileSync(join(root, file), 'utf8')));
}

describe('UI conventions', () => {
    it('asks through useConfirmAction, never the browser confirm()', () => {
        expect(offenders(/(?<![.\w])confirm\(|window\.confirm\(/)).toEqual([]);
    });

    it('takes colours from the design tokens, not hex codes', () => {
        // Canvas drawing needs literal colours; printed ID cards keep their
        // own palette.
        const allowed = files
            .map((file) => file.slice(root.length + 1))
            .filter((file) => /^Pages\/Patients\/PrintCards/.test(file));
        const offending = files
            .map((file) => file.slice(root.length + 1))
            .filter((file) => !allowed.includes(file))
            .filter((file) =>
                readFileSync(join(root, file), 'utf8')
                    .split('\n')
                    .some((line) => !line.includes('ctx.') && /#[0-9a-fA-F]{6}\b/.test(line)),
            );
        expect(offending).toEqual([]);
    });

    it('gives icon-only buttons and links an accessible name', () => {
        const unlabelled = files.flatMap((file) => {
            const source = readFileSync(file, 'utf8');
            return [...source.matchAll(/<(button|Link|a)\b([^>]*?)>([\s\S]*?)<\/\1>/g)]
                .filter(([, , attrs, inner]) => {
                    if (attrs.includes('aria-label') || !inner.includes('<Icon')) return false;
                    const text = inner
                        .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
                        .replace(/<[^>]+>/g, '')
                        .trim();
                    return text === '';
                })
                .map((m) => `${file.slice(root.length + 1)}:${source.slice(0, m.index).split('\n').length}`);
        });
        expect(unlabelled).toEqual([]);
    });

    it('draws icons with Icon, by names it knows', () => {
        // Ui/Icon maps Tibu's icon names to lucide-react; an unknown name
        // draws a plain circle. Font Awesome is gone: no <i> icons.
        const unknown = files.flatMap((file) => {
            const source = readFileSync(file, 'utf8');
            const names = [
                ...source.matchAll(/<Icon\b[^>]*?\sname="([^"]+)"/g),
                ...source.matchAll(/\b(?:icon|submitIcon)(?:="|: ')([a-z0-9-]+)["']/g),
            ].map(([, name]) => name);
            return names.filter((name) => !hasIcon(name)).map((name) => `${file.slice(root.length + 1)}: ${name}`);
        });
        expect(unknown).toEqual([]);
        expect(offenders(/<i\b[^>]*className=/)).toEqual([]);
    });

    it('has Tailwind scan all of resources/js', () => {
        // A file Tailwind doesn't scan gets none of its utilities.
        const sources = [...readFileSync(join(root, '../css/app.css'), 'utf8').matchAll(/@source "\.\.\/js"/g)];
        expect(SOURCE_DIR).toBe('resources/js');
        expect(sources).toHaveLength(1);
    });

    it('uses only class names Tailwind generates or a stylesheet defines', async () => {
        // A misspelt utility (`text-acent`) would silently do nothing.
        const unknown = (await unknownTailwindClasses()).map(([cls, where]) => `${cls} (${where.join(', ')})`);
        expect(unknown).toEqual([]);
    });
});
