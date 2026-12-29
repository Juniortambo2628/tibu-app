import { test, expect } from '@playwright/test';
import { expectFitsViewport } from '@okjt/dashboard/testing';
import { STAFF, stateOf, watch } from './clinic';

for (const who of [...STAFF, 'patient']) {
    test.describe(who, () => {
        test.use({ storageState: stateOf(who) });

        test('every page in the menu opens and fits the window', async ({ page, baseURL }) => {
            test.setTimeout(180000);
            const problems = watch(page);
            await page.goto('dashboard');
            const links = page.getByRole('navigation', { name: 'Main' }).getByRole('link');
            await expect(links.first()).toBeVisible();
            const hrefs = await links.evaluateAll((links) => links.map((a) => a.href));
            const menu = [...new Set(hrefs)].filter((href) => href.startsWith(baseURL) && !href.includes('#'));
            await page.waitForLoadState('networkidle');
            expect(menu.length).toBeGreaterThan(2);

            for (const href of menu) {
                const response = await page.goto(href);
                expect.soft(response.status(), href).toBe(200);
                await expect.soft(page.locator('#app'), href).not.toBeEmpty();
                await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
                // The kit slides a page in: wait until it has settled.
                await expect(() => expectFitsViewport(page)).toPass({ timeout: 5000 });
            }
            expect(problems).toEqual([]);
        });
    });
}
