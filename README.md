# 📚 Bookstore Bargain Hunter — Playwright Demo

A small, easy-to-follow [Playwright](https://playwright.dev) automation that browses
[books.toscrape.com](https://books.toscrape.com), scrapes a whole book category across
all its pages, and finds the **cheapest book** — then saves a JSON report and a screenshot.

It's a friendly first project: real browser automation, real data extraction, real
assertions, and zero flakiness (the target site is static and built for practice).

## What it does

1. Opens the **Science Fiction** category.
2. Paginates through **every** result page, following the "next" link.
3. Extracts each book's **title, price, star rating, and stock status**.
4. Verifies the data (non-empty titles, positive prices, ratings 1–5).
5. Identifies the **cheapest book** and writes artifacts to `output/`.

## Project structure

```
playwright-demo/
├── pages/
│   └── BookStorePage.ts     # Page Object — all selectors + scraping logic live here
├── tests/
│   └── bookstore.spec.ts    # The test: navigate → scrape → assert → report
├── playwright.config.ts     # Playwright settings (base URL, reporters, retries)
├── package.json
└── README.md
```

The **Page Object Model** is the key idea: `BookStorePage` knows *how* to talk to the
website (selectors, clicking, pagination), so the test file stays short and reads like
plain English. To automate a different category or site, you mostly touch the page object.

## Getting started

```bash
npm install              # install dependencies
npx playwright install   # download the browser binaries (first time only)
```

## Running it

```bash
npm test                 # run headless (default)
npm run test:headed      # watch the browser do its thing
npm run test:ui          # open Playwright's interactive UI runner
npm run report           # open the HTML report from the last run
```

### Check it's consistent

```bash
npx playwright test --repeat-each=5   # run the test 5 times; all should pass
```

## Output

After a run, look in `output/`:

- `report.json` — the full scraped catalogue, average price, and the cheapest book.
- `catalogue.png` — a full-page screenshot of the category.

Example summary from a run:

```
Scraped 16 books from "Science Fiction".
Cheapest book: "The Project" at £10.65 (1★)
```

## More demos in this repo

Beyond the bookstore scraper, the `tests/` folder includes:

| Spec | What it does |
| --- | --- |
| `bookstore.spec.ts` | Scrapes the Science Fiction catalogue, finds the cheapest book. |
| `duckduckgo-search.spec.ts` | Automates a web search for "archu" and verifies results. |
| `google-search.spec.ts` | Same idea on Google — **skipped**, because Google blocks bots with a CAPTCHA (kept as a real-world example). |
| `veeva-login.spec.ts` | Logs in to Veeva Vault CRM (see below). |

### Veeva Vault login automation

`tests/veeva-login.spec.ts` automates the two-step Veeva Vault login
(username → Continue → password → Log In), waits 5 seconds on the home page,
and screenshots the result.

Credentials are read from a **properties file** so they stay out of the code:

```bash
cp config/config.properties.example config/config.properties
# then edit config/config.properties with your real Veeva username/password
```

`config/config.properties` is gitignored, so real credentials are never
committed. (A plaintext properties file is convenient but not highly secure —
for shared/CI use a secrets manager or environment variables instead.)

Run it (headed + slow-motion so you can watch):

```bash
SLOWMO=500 npx playwright test veeva-login --headed
```

## How it stays reliable

- Targets a **static demo site** designed for automation — no rate limits, no CAPTCHAs.
- Uses Playwright's **auto-waiting** locators (`getByRole`, `waitFor`) instead of fixed sleeps.
- Asserts on the scraped data, so a silent change in the page would fail the test loudly.
