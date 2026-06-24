import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright configuration — kept intentionally simple.
 * Docs: https://playwright.dev/docs/test-configuration
 */
export default defineConfig({
  testDir: './tests',

  // Fail the build if a stray test.only is committed.
  forbidOnly: !!process.env.CI,

  // Retry once on CI to absorb transient network blips; never retry locally
  // so flakiness is visible during development.
  retries: process.env.CI ? 1 : 0,

  // The site we automate is the only base URL the tests need.
  use: {
    baseURL: 'https://books.toscrape.com',
    // Capture a trace and screenshot only when something fails — keeps runs fast.
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    // Optional slow-motion (in ms) for live demos: `SLOWMO=600 npm run test:headed`.
    launchOptions: { slowMo: Number(process.env.SLOWMO) || 0 },
  },

  // An HTML report makes the CLI demo easy to show off.
  reporter: [['list'], ['html', { open: 'never' }]],

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
