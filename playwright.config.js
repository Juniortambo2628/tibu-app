import { defineConfig, devices } from '@playwright/test';
import { config } from 'dotenv';

config({ path: '.env' });

// The clinical app lives per facility at /f/{facility}/... . E2E runs against
// one provisioned facility (see README: tibu:provision-facility "Demo Clinic").
const appUrl = (process.env.APP_URL || 'http://localhost:8000').replace(/\/+$/, '');
const facility = process.env.E2E_FACILITY || 'demo-clinic';
const baseURL = `${appUrl}/f/${facility}/`;

export default defineConfig({
    testDir: './e2e',
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    workers: process.env.CI ? 1 : undefined,
    reporter: 'html',
    timeout: process.env.CI ? 120000 : 30000,
    use: {
        baseURL,
        trace: 'on-first-retry',
        screenshot: 'only-on-failure',
        navigationTimeout: process.env.CI ? 60000 : 30000,
    },
    projects: [
        {
            name: 'setup',
            testMatch: /.*\.setup\.js/,
        },
        {
            name: 'chromium',
            use: {
                ...devices['Desktop Chrome'],
                storageState: 'e2e/.auth/user.json',
            },
            dependencies: ['setup'],
        },
    ],
});
