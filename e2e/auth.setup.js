import { test as setup, expect } from '@playwright/test';
import { STAFF, stateOf } from './clinic';

for (const who of [...STAFF, 'patient']) {
    setup(`${who} signs in`, async ({ page }) => {
        await page.goto(who === 'patient' ? 'login/patient' : 'login/staff');
        await page.locator('input#email').fill(`${who}@example.com`);
        await page.locator('input#password').fill('password');
        await page.locator('button[type="submit"]').click();
        await page.waitForURL(/\/dashboard/);
        await expect(page.getByRole('navigation').first()).toBeVisible();
        // The cookie notice would sit on top of the pages' buttons.
        await page.evaluate(() => localStorage.setItem('cookie-consent', 'necessary'));
        await page.context().storageState({ path: stateOf(who) });
    });
}
