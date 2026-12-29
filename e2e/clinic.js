import { expect } from '@playwright/test';

/** The people DemoEnvironmentSeeder creates; every password is "password". */
export const STAFF = ['admin', 'doctor', 'nurse', 'labtech', 'pharmacist', 'receptionist'];

export const stateOf = (who) => `e2e/.auth/${who}.json`;

/** Collects what a visitor would never report: script errors and failed responses. */
export function watch(page) {
    const problems = [];
    page.on('pageerror', (error) => problems.push(`${page.url()}: ${error.message}`));
    page.on('response', (response) => {
        if (response.status() >= 500) problems.push(`${response.status()} ${response.url()}`);
    });
    return problems;
}

/** Search a DashboardSelect and choose the first match. */
export async function choose(page, placeholder, search) {
    await page.getByText(placeholder, { exact: true }).first().click();
    const list = page.getByRole('listbox');
    await list.locator('xpath=..').getByRole('textbox').fill(search);
    await list.getByRole('option').filter({ hasText: search }).first().click();
    await expect(list).toBeHidden();
}

/** The newest record on a list page, read from the data the server sent it. */
export async function newest(page, list, key) {
    const data = JSON.parse(await page.locator('#app').getAttribute('data-page'));
    const rows = data.props[list].data ?? data.props[list];
    return Math.max(...rows.map((row) => Number(row[key])));
}
