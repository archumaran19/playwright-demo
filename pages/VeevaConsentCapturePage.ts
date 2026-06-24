import { type Page, type Locator, expect } from '@playwright/test';

const VAULT_ORIGIN = 'https://vcrmsmoke-mcsmoke4000.veevavault.com';

/**
 * Page Object for the Veeva Vault CRM "Consent Capture" flow
 * (Approved Email multichannel consent).
 *
 * Selectors below were confirmed against the live application during recon.
 * Where the app uses generated emotion CSS classes (e.g. `css-mfo098-…`) we
 * target by ARIA role/name instead, which is stable across builds. Structural
 * hooks use Veeva's own `data-testid="vcrm-…"` attributes, which are stable.
 */
export class VeevaConsentCapturePage {
  readonly page: Page;

  // --- Consent Edit screen ---
  readonly title: Locator; // h1 "Consent Capture"
  readonly consentChannelsHeading: Locator; // h2 "Consent Channels" (left)
  readonly consentChangesHeading: Locator; // h2 "Consent Changes" (right)
  readonly noChangesText: Locator;
  readonly cancelButton: Locator;
  readonly continueButton: Locator;
  readonly channelSections: Locator; // each channel = a section container
  readonly toggles: Locator; // all consent-line toggles

  // --- Consent Review screen ---
  readonly reviewHeading: Locator; // h2 "Review Consent"
  readonly reviewNav: Locator; // left side-nav container
  readonly reviewNavTabs: Locator; // left side-nav tabs (one per changed channel)

  constructor(page: Page) {
    this.page = page;
    this.title = page.getByRole('heading', { level: 1, name: 'Consent Capture' });
    this.consentChannelsHeading = page.getByRole('heading', { name: 'Consent Channels' });
    this.consentChangesHeading = page.getByRole('heading', { name: 'Consent Changes' });
    this.noChangesText = page.getByText('No changes', { exact: true });
    this.cancelButton = page.getByRole('button', { name: 'Cancel', exact: true });
    this.continueButton = page.getByRole('button', { name: 'Continue', exact: true });
    this.channelSections = page.locator('[data-testid="vcrm-section-container-id"]');
    this.toggles = page.locator('label.vcrm-consent-capture-rounded-toggle-switch');
    this.reviewHeading = page.getByRole('heading', { name: 'Review Consent' });
    this.reviewNav = page.locator('.vcrm-scrollspy-nav').first();
    this.reviewNavTabs = page.locator('li.vcrm-scrollspy-navigation-tab');
  }

  /**
   * The Review page renders its sections asynchronously (each shows a spinner
   * first). Wait until the first section actually contains text — not just the
   * container — before asserting on the review.
   */
  async waitForReviewLoaded(): Promise<void> {
    await expect(this.reviewHeading).toBeVisible({ timeout: 30_000 });
    await expect
      .poll(
        async () =>
          (
            await this.page
              .locator('[data-testid="vcrm-section-content-id"]')
              .first()
              .innerText()
              .catch(() => '')
          ).trim().length,
        { timeout: 60_000, intervals: [1000, 2000, 3000] },
      )
      .toBeGreaterThan(0);
  }

  /**
   * Step 2–4: open the account's full record page, then launch Consent Capture
   * from the account header action.
   *
   * We deep-link to the record and then `reload()`: Veeva's SPA does not re-route
   * when only the URL hash changes on an already-loaded page, so a plain `goto`
   * leaves you on the previous view. Reloading boots the app directly on the
   * account route, which renders the header action bar (incl. Consent Capture).
   */
  async openFromAccount(accountId: string): Promise<void> {
    await this.page.goto(`${VAULT_ORIGIN}/ui/#object/account__v/${accountId}`, {
      waitUntil: 'domcontentloaded',
    });
    await this.page.reload({ waitUntil: 'domcontentloaded' });

    // Launch Consent Capture from the account header (targeted by accessible name).
    const action = this.page.getByRole('button', { name: 'Consent Capture', exact: true });
    await action.waitFor({ timeout: 30_000 });
    await action.click();

    await expect(this.title).toBeVisible({ timeout: 30_000 });
    await expect(this.consentChannelsHeading).toBeVisible();
    // Channel sections load asynchronously (spinner) after the headings appear —
    // wait for the first section to render before any step inspects them.
    await this.channelSections.first().waitFor({ state: 'visible', timeout: 30_000 });
  }

  /** A channel section located by its (partial) channel name. */
  channel(name: string | RegExp): Locator {
    return this.channelSections.filter({ hasText: name }).first();
  }

  /** The "Doubleoptin Approved Email" channel section. */
  approvedEmailChannel(): Locator {
    return this.channel(/Approved Email/i);
  }

  /** Consent-line toggles within a given channel section. */
  togglesIn(channel: Locator): Locator {
    return channel.locator('label.vcrm-consent-capture-rounded-toggle-switch');
  }

  /** Read a consent line's on/off state from its underlying checkbox input. */
  async isToggleOn(toggle: Locator): Promise<boolean> {
    return toggle.locator('input[type="checkbox"]').isChecked();
  }

  /** Background color of a toggle's slider — used to assert default-consent color. */
  async toggleColor(toggle: Locator): Promise<string> {
    return toggle
      .locator('span.vcrm-consent-capture-rounded-toggle-slider')
      .evaluate((el) => getComputedStyle(el).backgroundColor);
  }

  /** Opt-out every line in a channel via its "Unsubscribe All" button. */
  async unsubscribeAll(channel: Locator): Promise<void> {
    await channel.getByRole('button', { name: 'Unsubscribe All', exact: true }).click();
  }

  async continue(): Promise<void> {
    await this.continueButton.click();
  }

  async cancel(): Promise<void> {
    await this.cancelButton.click();
  }
}
