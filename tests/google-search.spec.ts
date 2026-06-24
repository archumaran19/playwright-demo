import { test, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const QUERY = 'archu';
const OUTPUT_DIR = 'output';

test.describe('Google Search automation', () => {
  // No baseURL here — Google is a different site than the bookstore.
  test.use({ baseURL: undefined });

  // Skipped by default: Google blocks automated browsers with a reCAPTCHA
  // "unusual traffic" wall, so this can't pass headlessly. Kept as a real-world
  // example of bot detection. Use the DuckDuckGo spec for a working search demo.
  test.skip(`search Google for "${QUERY}"`, async ({ page }) => {
    // 1. Open Google.
    await page.goto('https://www.google.com/', { waitUntil: 'domcontentloaded' });

    // 2. Some regions show a cookie-consent screen first — accept it if present.
    const consent = page.getByRole('button', { name: /accept all|i agree|agree/i });
    if (await consent.first().isVisible().catch(() => false)) {
      await consent.first().click();
    }

    // 3. Type the query into the search box and submit.
    const searchBox = page.locator('textarea[name="q"], input[name="q"]').first();
    await searchBox.fill(QUERY);
    await searchBox.press('Enter');

    // 4. Wait for the results region to appear.
    await page.waitForSelector('#search, #rso', { timeout: 15_000 });

    // 5. Verify we actually got results back.
    const results = page.locator('#search a h3, #rso a h3');
    const count = await results.count();
    console.log(`Google returned ${count} result headings for "${QUERY}".`);
    expect(count).toBeGreaterThan(0);

    // 6. Print the top few result titles so the run is self-documenting.
    const top = await results.allInnerTexts();
    top.slice(0, 5).forEach((title, i) => console.log(`  ${i + 1}. ${title}`));

    // 7. Save a screenshot of the results page.
    await mkdir(OUTPUT_DIR, { recursive: true });
    await page.screenshot({ path: `${OUTPUT_DIR}/google-${QUERY}.png`, fullPage: true });
  });
});
