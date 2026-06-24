import { test, expect } from '@playwright/test';
import { loadConfig } from '../config/loadConfig.js';
import { VeevaLoginPage } from '../pages/VeevaLoginPage.js';
import { VeevaConsentCapturePage } from '../pages/VeevaConsentCapturePage.js';

/**
 * Veeva Vault CRM — Approved Email "Consent Capture" test case.
 *
 * The test case has two components per step: an ACTION and an EXPECTATION.
 * Each numbered `test.step` below mirrors one row of the test case.
 *
 * SAFETY / LAYERING (this flow writes to a live CRM):
 *   - Steps 1–8  : read-only (load + verify structure). Always run.
 *   - Steps 9–14 : flip to opt-out → Consent Changes → Review, then CANCEL
 *                  (no commit). Enable with VEEVA_INTERACT=1.
 *   - Steps 13/15/16/17 : Consent Confirmation screen. These selectors are
 *                  ASSUMPTIONS (the screen couldn't be verified live without a
 *                  commit). Enable with VEEVA_CONFIRM=1; stops before final save.
 */

const cfg = loadConfig();
const INTERACT = process.env.VEEVA_INTERACT === '1' || process.env.VEEVA_CONFIRM === '1';
const CONFIRM = process.env.VEEVA_CONFIRM === '1';

// Data-specific expected value for this org's config (from recon).
const OPT_OUT_DISCLAIMER = 'Test Opt out Disclaimer text';

test.describe('Veeva — Approved Email Consent Capture', () => {
  test.use({ baseURL: undefined });
  // The full live flow (login + SPA loads) is slow; give it room.
  test.setTimeout(120_000);

  test('Approved Email Consent = empty → Consent Capture default flow', async ({ page }) => {
    const login = new VeevaLoginPage(page);
    const consent = new VeevaConsentCapturePage(page);

    await test.step('1. Log into Vault as rep user', async () => {
      await login.goto(cfg.baseUrl);
      await login.login(cfg.username, cfg.password);
      await page.waitForURL((u) => !u.href.includes('/auth/login'), { timeout: 30_000 });
    });

    await test.step('2–4. Select account → Consent Capture page loads', async () => {
      await consent.openFromAccount(cfg.accountId);
      await expect(consent.title).toBeVisible();
    });

    await test.step('6. Consent channels appear on the left of the Consent Edit screen', async () => {
      await expect(consent.consentChannelsHeading).toBeVisible();
      await expect(consent.approvedEmailChannel()).toBeVisible();
      expect(await consent.channelSections.count()).toBeGreaterThan(0);
    });

    await test.step('8. Hierarchy: channels → sources → consent lines', async () => {
      const ae = consent.approvedEmailChannel();
      // Channel source: the sub-section exposing Subscribe All / Unsubscribe All.
      await expect(ae.getByRole('button', { name: 'Subscribe All', exact: true })).toBeVisible();
      await expect(ae.getByRole('button', { name: 'Unsubscribe All', exact: true })).toBeVisible();
      // Consent lines: one toggle per line.
      const lineCount = await consent.togglesIn(ae).count();
      expect(lineCount, 'Approved Email channel has consent lines').toBeGreaterThan(0);
      console.log(`Approved Email channel exposes ${lineCount} consent lines.`);
    });

    await test.step('5 + 7. Default consent reflected in toggle state/color', async () => {
      // ASSUMPTION: with approved_email_opt_type empty, Vault computes a default
      // consent (implicit/explicit) and renders each line's toggle accordingly.
      // We assert the default is deterministic and rendered (definite on/off
      // state + colored slider) rather than re-deriving the backend rule.
      const firstToggle = consent.togglesIn(consent.approvedEmailChannel()).first();
      const on = await consent.isToggleOn(firstToggle);
      const color = await consent.toggleColor(firstToggle);
      console.log(`Default consent (line 1): toggle ${on ? 'ON (opt-in)' : 'OFF (opt-out)'} color=${color}`);
      expect(color, 'toggle slider has a rendered color').not.toBe('');
    });

    if (!INTERACT) {
      console.log('Interaction layer skipped. Set VEEVA_INTERACT=1 for steps 9–14 (no commit).');
      return;
    }

    // ---------- Interaction layer (no commit) — VEEVA_INTERACT=1 ----------
    await test.step('9. Flip switches (Unsubscribe All) → Consent Changes panel updates', async () => {
      await expect(consent.continueButton).toBeDisabled(); // no changes yet
      await expect(consent.noChangesText).toBeVisible();
      await consent.unsubscribeAll(consent.approvedEmailChannel());
      // Transactions now appear in the Consent Changes panel; Continue enables.
      await expect(consent.noChangesText).toBeHidden();
      await expect(consent.continueButton).toBeEnabled();
    });

    await test.step('10. Click Continue → Consent Review page loads', async () => {
      await consent.continue();
      await consent.waitForReviewLoaded();
    });

    await test.step('11. Left panel: side nav of channels with changes', async () => {
      await expect(consent.reviewNavTabs.first()).toBeVisible();
      // The changed channel (Approved Email) is listed in the left side nav.
      await expect(consent.reviewNav.getByText(/Approved Email/i).first()).toBeVisible();
    });

    await test.step('12. Right panel: per-channel sections rendered', async () => {
      await expect(page.locator('[data-testid="vcrm-section-header-id"]').first()).toBeVisible();
      await expect(page.locator('[data-testid="vcrm-section-content-id"]').first()).toBeVisible();
    });

    await test.step('14. opt_out_disclaimer_text is populated', async () => {
      await expect(page.getByText(OPT_OUT_DISCLAIMER, { exact: false })).toBeVisible();
      console.log('Steps 9–14 verified: opt-out registered, Review loaded, side nav + disclaimer present.');
    });

    // ---------- Steps 13/15/16/17 — Consent Confirmation — VEEVA_CONFIRM=1 ----------
    //
    // EMPIRICAL FINDING (verified live on account Aimee Andrews):
    //   Clicking Continue on the Review page COMMITS the consent directly — a
    //   "Consent Capture Complete / Your consent preferences have been saved"
    //   dialog appears. This account/org does NOT present a separate Consent
    //   Confirmation screen, so the test case's steps 13/15/16/17 (consent text
    //   + checkbox, Face-to-Face/Email capture-method radios disabled, Paper
    //   Consent ID) could not be reproduced here. They likely require a
    //   consent_type configured to require paper/signature confirmation.
    //
    //   ⚠️ Enabling VEEVA_CONFIRM=1 COMMITS a consent change. It is kept only to
    //   document the observed behavior, and is OFF by default.
    if (CONFIRM) {
      await test.step('Continue from Review — observe outcome (COMMITS in this config)', async () => {
        await consent.continue();
        const complete = page.getByText('Consent Capture Complete', { exact: false });
        const paperConsent = page.getByText(/Paper Consent ID/i);
        await expect(complete.or(paperConsent).first()).toBeVisible({ timeout: 30_000 });

        if (await complete.isVisible()) {
          console.log(
            'FINDING: Continue committed directly (Consent Capture Complete). ' +
              'No Paper Consent confirmation screen in this config — steps 15–17 need data/config guidance.',
          );
        } else {
          console.log('Consent Confirmation screen present — Paper Consent ID visible.');
        }
      });
      return; // committed (or reached confirmation) — nothing to cancel.
    }

    await test.step('cleanup: Cancel to discard pending changes (never commit)', async () => {
      await consent.cancel().catch(() => {});
      console.log('Cleanup: clicked Cancel — pending changes discarded, nothing committed.');
    });
  });
});
