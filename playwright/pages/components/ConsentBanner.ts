import type { Locator, Page } from '@playwright/test';

/**
 * Cookie banner at the bottom of the page ("ACCEPT ALL" / "Cookie Preferences").
 * Tests decline non-essential cookies (Cookie Preferences -> Confirm My Choices with all optional
 * categories off) so that tracking/Facebook CAPI calls are not triggered and the banner does not
 * overlap the form on small viewports.
 */
export class ConsentBanner {
  readonly acceptAll: Locator;
  readonly preferences: Locator;
  readonly confirmChoices: Locator;

  constructor(page: Page) {
    this.acceptAll = page.getByRole('button', { name: /accept all/i });
    this.preferences = page.getByRole('button', { name: 'Cookie Preferences' }).last();
    this.confirmChoices = page.getByRole('button', { name: /confirm my choices/i });
  }

  async declineNonEssential(): Promise<void> {
    if (!(await this.acceptAll.isVisible())) return;
    await this.preferences.click();
    await this.confirmChoices.click();
    await this.acceptAll.waitFor({ state: 'hidden' });
  }
}
