import { type Page, type Locator, expect } from '@playwright/test';

/**
 * A single book scraped from the catalogue.
 */
export interface Book {
  title: string;
  price: number; // in GBP, e.g. 51.77
  rating: number; // 1–5 stars
  inStock: boolean;
}

// books.toscrape.com encodes star ratings as a CSS class word, not a number.
const RATING_WORDS: Record<string, number> = {
  One: 1,
  Two: 2,
  Three: 3,
  Four: 4,
  Five: 5,
};

/**
 * Page Object for books.toscrape.com.
 *
 * A Page Object keeps the "how do I talk to the page" details (selectors,
 * navigation) in one place, so the test reads like plain English. This is the
 * core pattern that keeps Playwright suites simple and maintainable.
 */
export class BookStorePage {
  constructor(private readonly page: Page) {}

  /** Open a category by name (e.g. "Science Fiction"). */
  async gotoCategory(categoryName: string): Promise<void> {
    await this.page.goto('/');
    await this.page.getByRole('link', { name: categoryName, exact: true }).click();
    await expect(this.page.locator('.page-header h1')).toHaveText(categoryName);
  }

  /** Every book "card" currently rendered on the page. */
  private bookCards(): Locator {
    return this.page.locator('article.product_pod');
  }

  /** Scrape all books on the current page into structured data. */
  async scrapeCurrentPage(): Promise<Book[]> {
    const cards = await this.bookCards().all();
    const books: Book[] = [];

    for (const card of cards) {
      const title = (await card.locator('h3 a').getAttribute('title')) ?? '';
      const priceText = (await card.locator('.price_color').innerText()).trim();
      const ratingClass = (await card.locator('p.star-rating').getAttribute('class')) ?? '';
      const availability = (await card.locator('.availability').innerText()).trim();

      books.push({
        title,
        price: this.parsePrice(priceText),
        rating: this.parseRating(ratingClass),
        inStock: availability.toLowerCase().includes('in stock'),
      });
    }

    return books;
  }

  /**
   * Scrape every page in the category, following the "next" pagination link
   * until it disappears. Returns the full, combined catalogue.
   */
  async scrapeAllPages(): Promise<Book[]> {
    const all: Book[] = [];

    // Loop until there is no "next" button left to click.
    // eslint-disable-next-line no-constant-condition
    while (true) {
      all.push(...(await this.scrapeCurrentPage()));

      const next = this.page.locator('li.next > a');
      if ((await next.count()) === 0) break;

      await next.click();
      await this.bookCards().first().waitFor();
    }

    return all;
  }

  /** "£51.77" -> 51.77 */
  private parsePrice(text: string): number {
    return Number(text.replace(/[^0-9.]/g, ''));
  }

  /** "star-rating Three" -> 3 */
  private parseRating(className: string): number {
    const word = className.split(' ').find((w) => w in RATING_WORDS);
    return word ? RATING_WORDS[word] : 0;
  }
}

/** Pure helper: pick the cheapest book from a list. */
export function cheapestBook(books: Book[]): Book {
  return books.reduce((min, b) => (b.price < min.price ? b : min));
}
