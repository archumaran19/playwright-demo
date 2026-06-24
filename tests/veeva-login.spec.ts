import { test, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { loadConfig } from '../config/loadConfig.js';
import { VeevaLoginPage } from '../pages/VeevaLoginPage.js';

const cfg = loadConfig();
const OUTPUT_DIR = 'output';

test.describe('Veeva Vault — Login automation', () => {
  // This flow talks to Veeva, not the bookstore base URL.
  test.use({ baseURL: undefined });

  test('log in to Veeva Vault and land on the home page', async ({ page }) => {
    const login = new VeevaLoginPage(page);

    // 1. Open the login page.
    await login.goto(cfg.baseUrl);

    // 2. Enter credentials (loaded from config/config.properties) and submit.
    await login.login(cfg.username, cfg.password);

    // 3. A successful login navigates away from the /auth/login page.
    await page.waitForURL((url) => !url.href.includes('/auth/login'), { timeout: 30_000 });
    console.log('Login successful. Landed on:', page.url());

    // 4. As requested: wait 5 seconds after login so the result is visible.
    await page.waitForTimeout(5000);

    // 5. Save proof of the logged-in state.
    await mkdir(OUTPUT_DIR, { recursive: true });
    await page.screenshot({ path: `${OUTPUT_DIR}/veeva-after-login.png`, fullPage: true });

    // 6. Assert we are no longer on the login screen.
    expect(page.url()).not.toContain('/auth/login');
  });
});
