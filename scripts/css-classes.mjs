// Lists class names in resources/js that Tailwind does not generate and no
// stylesheet defines (a misspelt `text-acent` would silently do nothing).
// Used by the uiConventions Vitest guard and runnable by hand:
//   node scripts/css-classes.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Run from the repository root (npm scripts and Vitest both do).
const root = process.cwd() + '/';

/*
 * The code Tailwind scans for class names: every stylesheet's @source must
 * cover it (a test checks app.css). `okjt-*` names are the kit's hooks for a
 * project's CSS (.okjt-card, .okjt-pill-dark …), not utilities.
 */
export const SOURCE_DIR = 'resources/js';

function walk(dir, ext) {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return name === '__tests__' ? [] : walk(path, ext);
        return path.endsWith(ext) ? [path] : [];
    });
}

/** Every string inside a className={…} expression (both sides of a ternary, template parts). */
function classExpressions(source) {
    const found = [];
    for (const m of source.matchAll(/className=\{/g)) {
        let depth = 1;
        let i = m.index + m[0].length;
        const start = i;
        while (i < source.length && depth > 0) {
            if (source[i] === '{') depth++;
            if (source[i] === '}') depth--;
            i++;
        }
        found.push(source.slice(start, i - 1));
    }
    return found;
}

/** Class names used: className="…" and every string in className={…}. */
function usedClasses() {
    const used = new Map();
    const add = (cls, file) => {
        if (!used.has(cls)) used.set(cls, []);
        if (!used.get(cls).includes(file)) used.get(cls).push(file);
    };
    for (const path of walk(join(root, SOURCE_DIR), '.jsx')) {
        const file = path.slice(root.length);
        const source = readFileSync(path, 'utf8');
        const strings = [
            ...[...source.matchAll(/className="([^"]*)"/g)].map((m) => m[1]),
            ...classExpressions(source).flatMap((expr) =>
                [...expr.matchAll(/'([^']*)'|"([^"]*)"|`([^`]*)`/g)].map((m) =>
                    (m[1] ?? m[2] ?? m[3]).replace(/\$\{[^}]*\}/g, ' '),
                ),
            ),
        ];
        for (const text of strings) {
            for (const cls of text.split(/\s+/).filter(Boolean)) {
                if (!/^[!a-z0-9[(@-]/i.test(cls) || cls.endsWith('-')) continue;
                add(cls, file);
            }
        }
    }
    return used;
}

/** [class, files] for every class Tailwind does not generate and no stylesheet defines. */
export async function unknownTailwindClasses() {
    const { __unstable__loadDesignSystem: loadDesignSystem } = await import('@tailwindcss/node');
    const base = join(root, 'resources/css');
    const css = readFileSync(join(base, 'app.css'), 'utf8');
    const design = await loadDesignSystem(css, { base });
    // Classes the stylesheets themselves define (.facility-site, .tibu-card).
    const ownCss = css + readFileSync(join(base, 'site.css'), 'utf8');
    const own = new Set([...ownCss.matchAll(/\.([a-z][\w-]*)/g)].map(([, cls]) => cls));

    const used = [...usedClasses()].filter(
        ([cls, files]) =>
            files.length > 0 && !own.has(cls) && !cls.startsWith('okjt-') && !/^(group|peer)(\/.+)?$/.test(cls),
    );
    const generated = design.candidatesToCss(used.map(([cls]) => cls));

    return used.filter((_, i) => !generated[i]);
}

if (process.argv[1]?.endsWith('css-classes.mjs')) {
    for (const [cls, files] of await unknownTailwindClasses()) console.log(cls, files.join(', '));
}
