import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PHOTO_ALT, photoUrl } from '@/Site/photos';
import { platformSite } from '@/Site/PlatformSite';

const ROOT = resolve(__dirname, '../../..');
const publicFile = (url) => join(ROOT, 'public', url);

/** Every photo key a website page names in its source ('team', image={['team', 'care']}, …). */
function photoKeysInPages() {
    const dirs = ['resources/js/Pages/Central', 'resources/js/Pages/Website'].map((d) => join(ROOT, d));
    const keys = new Set();
    for (const dir of dirs.filter(existsSync)) {
        for (const file of readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.jsx'))) {
            const source = readFileSync(join(dir, file), 'utf8');
            for (const [, list] of source.matchAll(/image=\{?\[?((?:\s*["'][a-z0-9-]+["']\s*,?)+)\]?\}?/g)) {
                for (const [, key] of list.matchAll(/["']([a-z0-9-]+)["']/g)) {
                    keys.add(key);
                }
            }
        }
    }
    return [...keys];
}

describe('website images', () => {
    it('has both sizes of every named photo, with a description', () => {
        for (const key of Object.keys(PHOTO_ALT)) {
            expect(existsSync(publicFile(photoUrl(key, 600))), `${key} 600`).toBe(true);
            expect(existsSync(publicFile(photoUrl(key, 1600))), `${key} 1200`).toBe(true);
            expect(PHOTO_ALT[key]).not.toBe('');
        }
    });

    it('names only photos that exist on the pages', () => {
        const keys = photoKeysInPages();
        expect(keys.length).toBeGreaterThan(0);
        for (const key of keys) {
            expect(Object.keys(PHOTO_ALT), `photo "${key}"`).toContain(key);
        }
    });

    it('uses paths and URLs as they are (a facility’s own pictures)', () => {
        expect(photoUrl('/storage/clinic/hero.jpg', 600)).toBe('/storage/clinic/hero.jpg');
        expect(photoUrl('https://cdn.example/x.webp')).toBe('https://cdn.example/x.webp');
    });

    it('has the platform logos, footer photo and OKJTech mark', () => {
        const brand = JSON.parse(
            execFileSync(
                'php',
                ['-r', "require 'app/Support/TibuBrand.php'; echo json_encode(App\\Support\\TibuBrand::toArray());"],
                { cwd: ROOT },
            ),
        );
        const site = platformSite(undefined, brand);
        for (const url of [site.brand.logo.light, site.brand.logo.dark, site.footer.madeBy.logo]) {
            expect(existsSync(publicFile(url)), url).toBe(true);
        }
        expect(Object.keys(PHOTO_ALT)).toContain(site.usePlaces()(site.footer.cta.place));
    });
});
