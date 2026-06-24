import { test, expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const QUERY = 'archu';
const OUTPUT_DIR = 'output';

/**
 * Same idea as the Google demo, but pointed at DuckDuckGo — which, unlike
 * Google, does not block automated browsers outright. DuckDuckGo can still
 * occasionally answer with a transient "Unexpected error" throttle, so we
 * retry the search a few times to keep the demo reliable.
 */
test.describe('DuckDuckGo Search automation', () => {
  test.use({ baseURL: undefined });

  test(`search DuckDuckGo for "${QUERY}"`, async ({ page }) => {
    const results = await searchWithRetry(page, QUERY, 3);

    // Verify we got real results back.
    const count = await results.count();
    console.log(`DuckDuckGo returned ${count} results for "${QUERY}".`);
    expect(count).toBeGreaterThan(0);

    // Print the top few titles so the run documents itself.
    const titles = await results.allInnerTexts();
    titles.slice(0, 5).forEach((t, i) => console.log(`  ${i + 1}. ${t.trim()}`));

    // Save a screenshot of the results page.
    await mkdir(OUTPUT_DIR, { recursive: true });
    await page.screenshot({ path: `${OUTPUT_DIR}/duckduckgo-${QUERY}.png`, fullPage: true });
  });
});

/** Run the search, retrying if DuckDuckGo returns its transient error page. */
async function searchWithRetry(page: Page, query: string, attempts: number) {
  const resultsSelector = 'article[data-testid="result"] h2, a[data-testid="result-title-a"]';

  for (let attempt = 1; attempt <= attempts; attempt++) {
    await page.goto('https://duckduckgo.com/', { waitUntil: 'domcontentloaded' });

    const searchBox = page
      .getByRole('combobox', { name: /search/i })
      .or(page.locator('input[name="q"]'))
      .first();
    await searchBox.fill(query);
    await searchBox.press('Enter');

    // Whichever appears first wins: real results, or the error banner.
    const results = page.locator(resultsSelector);
    const errorBanner = page.getByText('Unexpected error', { exact: false });
    await Promise.race([
      results.first().waitFor({ timeout: 20_000 }).catch(() => {}),
      errorBanner.first().waitFor({ timeout: 20_000 }).catch(() => {}),
    ]);

    if ((await results.count()) > 0) return results;

    console.log(`Attempt ${attempt}/${attempts}: DuckDuckGo returned no results, retrying…`);
  }

  throw new Error(`DuckDuckGo returned no results for "${query}" after ${attempts} attempts.`);
}
