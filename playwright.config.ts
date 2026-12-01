import { defineConfig, devices } from '@playwright/test';
import 'dotenv/config';

const isCI = !!process.env.CI;

/**
 * Staging is the only target for automated runs. The submit endpoint is always stubbed
 * (see playwright/utils/network.ts), so no real CRM leads are created.
 */
export default defineConfig({
  testDir: './playwright/tests',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 2 : undefined,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    ...(isCI ? ([['junit', { outputFile: 'test-results/junit.xml' }], ['github']] as const) : []),
  ],
  use: {
    baseURL: process.env.BASE_URL ?? 'https://public-site.stage.exclusiveresorts.com',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    locale: 'en-US',
    timezoneId: 'America/Denver',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      grepInvert: /@mobile/,
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
      grepInvert: /@mobile/,
    },
    {
      // 375px is the viewport called out in the brief (iPhone SE / mini width).
      name: 'mobile-webkit',
      use: { ...devices['Desktop Safari'], viewport: { width: 375, height: 667 }, hasTouch: true },
      grep: /@mobile/,
    },
  ],
});
