import { test, expect } from '@playwright/test';
import { choose, newest, stateOf, watch } from './clinic';

/** Runs a step as someone, in a browser of their own. */
async function as(browser, who, baseURL, step) {
    const context = await browser.newContext({ baseURL, storageState: who ? stateOf(who) : undefined });
    const page = await context.newPage();
    const problems = watch(page);
    const result = await step(page);
    expect(problems).toEqual([]);
    await context.close();
    return result;
}

test('a doctor prescribes and the pharmacist dispenses', async ({ browser, baseURL }) => {
    const prescription = await as(browser, 'doctor', baseURL, async (page) => {
        await page.goto('prescriptions/create');
        await choose(page, 'Search Patients...', 'Wanjiru');
        await choose(page, 'Search...', 'Paracetamol');
        await page.getByPlaceholder('e.g. 500mg').fill('500mg');
        await page.getByPlaceholder('e.g. 3 times daily').fill('3 times daily');
        await page.getByPlaceholder('e.g. 7 days').fill('2 days');
        await page.getByRole('button', { name: 'Create prescription' }).click();
        await page.waitForURL(/\/prescriptions$/);
        await page.goto('prescriptions');
        return newest(page, 'prescriptions', 'prescription_id');
    });
    expect(prescription).toBeGreaterThan(0);

    await as(browser, 'pharmacist', baseURL, async (page) => {
        await page.goto(`prescriptions/${prescription}`);
        await page.getByRole('button', { name: 'Mark as Dispensed' }).click();
        await expect(page.getByRole('button', { name: 'Mark as Dispensed' })).toBeHidden();
        await page.reload();
        await expect(page.getByText(/^dispensed$/i).first()).toBeVisible();
    });
});

test('a visitor books online and reception hears about it', async ({ browser, baseURL }) => {
    const name = `Asha Visitor${Date.now()}`;
    await as(browser, null, baseURL, async (page) => {
        await page.goto('');
        // A slot can be booked once, so each run takes another day.
        const ahead = 7 + (Math.floor(Date.now() / 1000) % 300);
        const day = new Date(Date.now() + ahead * 864e5).toISOString().slice(0, 10);
        const form = page.locator('#appointment form');
        await form.locator('#appointment-name').fill(name);
        await form.locator('#appointment-email').fill(`visitor${Date.now()}@example.com`);
        await form.locator('#appointment-phone').fill('0712345678');
        await form.locator('#appointment-date').fill(day);
        await form.locator('#appointment-time').fill('10:30');
        await form.locator('#appointment-reason').fill('Check-up');
        await form.locator('button[type="submit"]').click();
        await page.waitForURL((url) => url.pathname.endsWith('/guest-appointments/confirmation'));
    });

    await as(browser, 'receptionist', baseURL, async (page) => {
        await page.goto('notifications');
        await page
            .getByRole('link', { name: new RegExp(name) })
            .first()
            .click();
        await page.waitForURL(/\/appointments\/\d+/);
        await expect(page.locator('body')).toContainText('visitor');
    });
});

test('a doctor opens and saves a consultation', async ({ browser, baseURL }) => {
    const note = `Seen on ${Date.now()}`;
    await as(browser, 'doctor', baseURL, async (page) => {
        await page.goto('consultations');
        const url = `consultations/${await newest(page, 'consultations', 'consultation_id')}/edit`;
        await page.goto(url);
        await page.locator('textarea').last().fill(note);
        const [saved] = await Promise.all([
            page.waitForResponse((r) => /\/consultations\/\d+$/.test(r.url()) && r.request().method() !== 'GET'),
            page.getByRole('button', { name: 'Save changes' }).click(),
        ]);
        expect(saved.status()).toBeLessThan(400);
        await page.goto(url);
        await expect(page.locator('textarea').last()).toHaveValue(note);
    });
});

test('a patient is kept out of staff pages', async ({ browser, baseURL }) => {
    await as(browser, 'patient', baseURL, async (page) => {
        for (const path of ['patients', 'users', 'pharmacy/inventory', 'reports']) {
            const response = await page.goto(path);
            expect.soft(response.status() === 403 || !page.url().endsWith(path), path).toBe(true);
        }
    });
});
