import { type Page, type Locator, expect } from '@playwright/test';

/**
 * Page Object for the Veeva Vault login screen
 * (https://login.veevavault.com/auth/login).
 *
 * All the "how to talk to the login page" details live here, so the test reads
 * as a clean sequence of business steps.
 */
export class VeevaLoginPage {
  readonly page: Page;
  readonly usernameInput: Locator;
  readonly passwordInput: Locator;
  readonly continueButton: Locator;
  readonly loginButton: Locator;

  constructor(page: Page) {
    this.page = page;
    // Selectors confirmed against the live login page.
    this.usernameInput = page.locator('#j_username');
    this.passwordInput = page.locator('#j_password');
    // Step 1 advances with "Continue"; step 2 submits with "Log In".
    this.continueButton = page.locator('button[name="continue"]');
    this.loginButton = page.locator('button[name="login"]');
  }

  /** Open the login page and wait until it's ready for input. */
  async goto(baseUrl: string): Promise<void> {
    await this.page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    await expect(this.usernameInput).toBeVisible();
  }

  /**
   * Perform the full login. Handles both layouts Veeva uses:
   *  - single page (username + password shown together), and
   *  - two-step (password revealed only after clicking Continue).
   */
  async login(username: string, password: string): Promise<void> {
    await this.usernameInput.fill(username);

    // Veeva is two-step: the password field exists in the DOM on step 1 but is
    // hidden. Gate on visibility (NOT isEditable — that ignores visibility) to
    // decide whether we still need to click "Continue" to reveal the password.
    const passwordVisible = await this.passwordInput.isVisible().catch(() => false);
    if (!passwordVisible) {
      await this.continueButton.click();
      await expect(this.passwordInput).toBeVisible();
    }

    await this.passwordInput.fill(password);
    // Final submit is the "Log In" button on step 2.
    await this.loginButton.click();
  }
}
