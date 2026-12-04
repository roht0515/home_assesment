import { expect, type Locator, type Page } from '@playwright/test';
import { ConsentBanner } from './components/ConsentBanner';
import { CustomSelect } from './components/CustomSelect';
import { PhoneInput } from './components/PhoneInput';
import type { ContactMethod, Lead } from '../fixtures/test-data';

/**
 * Page Object for https://<env>/inquire/ — the short membership-inquiry form.
 *
 * Locator policy: user-facing roles/labels everywhere. Documented exceptions:
 *  - `#pardot-short-form` as the root: the <form> has no accessible name and the page renders a
 *    second form (step 2) with another "Submit" button, so the scope must be explicit.
 *  - `#hp-field` (honeypot): intentionally invisible to sighted users, so it has no user-facing hook.
 *  - Custom selects (see CustomSelect) expose no ARIA role.
 */
export class InquiryPage {
  readonly url = '/inquire/';
  readonly form: Locator;
  readonly firstName: Locator;
  readonly lastName: Locator;
  readonly email: Locator;
  readonly postalCode: Locator;
  readonly phone: PhoneInput;
  readonly contactMethodGroup: Locator;
  readonly preferredTime: CustomSelect;
  readonly preferredDays: CustomSelect;
  readonly consent: Locator;
  readonly smsOptIn: Locator;
  readonly submitButton: Locator;
  readonly errorBanner: Locator;
  readonly honeypot: Locator;
  readonly stepTwoForm: Locator;
  readonly cookieBanner: ConsentBanner;

  constructor(readonly page: Page) {
    this.form = page.locator('#pardot-short-form');
    this.firstName = this.form.getByRole('textbox', { name: 'Name*' });
    // Last name has no <label>; its only accessible name is the placeholder (reported bug).
    this.lastName = this.form.getByRole('textbox', { name: 'Last' });
    this.email = this.form.getByRole('textbox', { name: 'Email*' });
    this.postalCode = this.form.getByRole('textbox', { name: 'Postal Code*' });
    this.phone = new PhoneInput(this.form);
    this.contactMethodGroup = this.form.getByRole('group', { name: /Preferred Contact Method/ });
    this.preferredTime = new CustomSelect(
      this.form.locator('.formkit-outer').filter({ hasText: 'Preferred Time of Day' }),
      'Preferred Time of Day',
    );
    this.preferredDays = new CustomSelect(
      this.form.locator('.formkit-outer').filter({ hasText: 'Preferred Days' }),
      'Preferred Days',
    );
    this.consent = this.form.getByRole('checkbox', { name: /I expressly consent to receive emails/ });
    this.smsOptIn = this.form.getByRole('checkbox', { name: /Sign up for sms updates/i });
    this.submitButton = this.form.getByRole('button', { name: /^(Submit|Sending\.\.\.)$/i });
    this.errorBanner = this.form.getByText(/^There was a problem with your submission/).first();
    this.honeypot = this.form.locator('#hp-field');
    this.stepTwoForm = page.locator('#pardot-membership-form');
    this.cookieBanner = new ConsentBanner(page);
  }

  async goto(): Promise<void> {
    // The phone widget applies the visitor's country from an async IP lookup (ip2c.org) a few
    // seconds after load and wipes anything typed before that (BUG-01). Wait for it like a
    // patient user would, otherwise tests would be flaky for the same reason real users lose data.
    const geolocated = this.page.waitForResponse(/ip2c\.org/, { timeout: 30_000 });
    await this.page.goto(this.url, { waitUntil: 'domcontentloaded' });
    await this.waitForReady();
    await geolocated;
    await expect(this.form.locator('.vti__flag')).toHaveClass(/vti__flag \w{2}/);
    await this.cookieBanner.declineNonEssential();
  }

  /** The submit button is disabled until the component finishes initialising. */
  async waitForReady(): Promise<void> {
    await expect(this.submitButton).toBeEnabled({ timeout: 30_000 });
  }

  /** The native radio is visually hidden; users click the visible label text. */
  radio(method: ContactMethod): Locator {
    return this.contactMethodGroup.getByRole('radio', { name: method, exact: true });
  }

  async selectContactMethod(method: ContactMethod): Promise<void> {
    await this.contactMethodGroup.getByText(method, { exact: true }).click();
    await expect(this.radio(method)).toBeChecked();
  }

  /** Checkbox inputs are visually hidden behind custom styling; click the label like a user. */
  async setConsent(checked: boolean): Promise<void> {
    if ((await this.consent.isChecked()) !== checked) {
      await this.form.getByText('I expressly consent to receive emails', { exact: false }).first().click();
    }
    await expect(this.consent).toBeChecked({ checked });
  }

  async setSmsOptIn(checked: boolean): Promise<void> {
    if ((await this.smsOptIn.isChecked()) !== checked) {
      await this.form.getByRole('heading', { name: /Stay in the know/ }).click();
    }
    await expect(this.smsOptIn).toBeChecked({ checked });
  }

  /** Fills only the provided fields, in visual order. */
  async fill(lead: Partial<Lead>): Promise<void> {
    if (lead.firstName !== undefined) await this.firstName.fill(lead.firstName);
    if (lead.lastName !== undefined) await this.lastName.fill(lead.lastName);
    if (lead.email !== undefined) await this.email.fill(lead.email);
    if (lead.postalCode !== undefined) await this.postalCode.fill(lead.postalCode);
    if (lead.phone !== undefined) await this.phone.type(lead.phone);
    if (lead.contactMethod) await this.selectContactMethod(lead.contactMethod);
    if (lead.preferredTime) await this.preferredTime.choose(lead.preferredTime);
    if (lead.preferredDays) await this.preferredDays.choose(lead.preferredDays);
    if (lead.consent !== undefined) await this.setConsent(lead.consent);
    if (lead.smsOptIn !== undefined) await this.setSmsOptIn(lead.smsOptIn);
  }

  async submit(): Promise<void> {
    await this.submitButton.click();
  }

  /**
   * Validation message(s) rendered under a text field (FormKit renders them as list items inside
   * the field wrapper). `accessibleName` is the field's accessible name, e.g. 'Email*' or 'Last'.
   * The inner locator must be page-relative for `has` to resolve inside each wrapper.
   */
  errorFor(accessibleName: string): Locator {
    return this.form
      .locator('.formkit-outer')
      .filter({ has: this.page.getByRole('textbox', { name: accessibleName, exact: true }) })
      .getByRole('listitem');
  }

  /** Message rendered under the consent checkbox, if any. */
  readonly consentError = (): Locator =>
    this.form
      .locator('.formkit-outer')
      .filter({ has: this.page.getByRole('checkbox', { name: /I expressly consent/ }) })
      .getByRole('listitem');

  /**
   * FormKit wrapper of a text field. After a submit attempt FormKit sets `data-invalid="true"` on
   * the wrapper of every field that fails validation (and `data-complete` on valid ones).
   */
  fieldWrapper(accessibleName: string): Locator {
    return this.form
      .locator('.formkit-outer')
      .filter({ has: this.page.getByRole('textbox', { name: accessibleName, exact: true }) });
  }

  /** FormKit wrapper of the consent checkbox (carries `data-invalid="true"` when consent is missing). */
  readonly consentWrapper = (): Locator =>
    this.form
      .locator('.formkit-outer')
      .filter({ has: this.page.getByRole('checkbox', { name: /I expressly consent/ }) });

  /**
   * Names of focusable text/email/tel inputs with no programmatic label (`<label>`, `aria-label`
   * or `aria-labelledby`). A placeholder does not count as a label, although axe accepts it.
   * The honeypot (tabindex=-1) is excluded on purpose.
   */
  async unlabeledTextControls(): Promise<string[]> {
    return this.form.evaluate((form) =>
      [...form.querySelectorAll<HTMLInputElement>('input[type=text], input[type=email], input[type=tel]')]
        .filter((i) => i.tabIndex !== -1)
        .filter(
          (i) => !(i.labels?.length || i.getAttribute('aria-label') || i.getAttribute('aria-labelledby')),
        )
        .map((i) => i.name || i.id || i.placeholder),
    );
  }

  /** On success the page swaps the short form for step 2 (membership profile) on the same URL. */
  async expectSubmissionSucceeded(): Promise<void> {
    await expect(this.stepTwoForm).toBeVisible();
    await expect(this.form).toBeHidden();
  }

  /**
   * The short form stays on screen and step 2 never appears. The generic error banner is NOT
   * asserted here: it is shown inconsistently (e.g. missing for a malformed email), see BUG report.
   */
  async expectSubmissionBlocked(): Promise<void> {
    await expect(this.form).toBeVisible();
    await expect(this.stepTwoForm).toBeHidden();
  }
}
