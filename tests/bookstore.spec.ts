import { test, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { BookStorePage, cheapestBook, type Book } from '../pages/BookStorePage.js';

const CATEGORY = 'Science Fiction';
const OUTPUT_DIR = 'output';

test.describe('Bookstore Bargain Hunter', () => {
  test(`scrape the "${CATEGORY}" catalogue and find the cheapest book`, async ({ page }, testInfo) => {
    const store = new BookStorePage(page);

    // 1. Navigate to the category.
    await store.gotoCategory(CATEGORY);

    // 2. Scrape every page of the category.
    const books: Book[] = await store.scrapeAllPages();
    console.log(`Scraped ${books.length} books from "${CATEGORY}".`);

    // 3. Data-integrity assertions — these are what make the run trustworthy.
    expect(books.length).toBeGreaterThan(0);
    for (const book of books) {
      expect(book.title, 'every book has a title').not.toBe('');
      expect(book.price, 'price is a positive number').toBeGreaterThan(0);
      expect(book.rating, 'rating is 1–5').toBeGreaterThanOrEqual(1);
      expect(book.rating).toBeLessThanOrEqual(5);
    }

    // 4. The "cool" payoff: identify the best bargain.
    const bargain = cheapestBook(books);
    console.log(`Cheapest book: "${bargain.title}" at £${bargain.price.toFixed(2)} (${bargain.rating}★)`);

    // The cheapest price must equal the minimum across the whole list (sanity check).
    const minPrice = Math.min(...books.map((b) => b.price));
    expect(bargain.price).toBe(minPrice);

    // 5. Persist a JSON report + a full-page screenshot as artifacts.
    await mkdir(OUTPUT_DIR, { recursive: true });
    const report = {
      category: CATEGORY,
      totalBooks: books.length,
      cheapest: bargain,
      averagePrice: Number((books.reduce((s, b) => s + b.price, 0) / books.length).toFixed(2)),
      books,
    };
    await writeFile(`${OUTPUT_DIR}/report.json`, JSON.stringify(report, null, 2));

    const screenshot = await page.screenshot({ path: `${OUTPUT_DIR}/catalogue.png`, fullPage: true });
    await testInfo.attach('catalogue', { body: screenshot, contentType: 'image/png' });
  });
});
