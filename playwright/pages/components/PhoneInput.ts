import { expect, type Locator } from '@playwright/test';

/**
 * vue-tel-input phone control.
 * The visible "Phone*" title is a <div>, not a <label>, and the input has an empty id, so the
 * control has no programmatic label (reported as an accessibility bug). The placeholder is the
 * only accessible name, hence getByRole(..., { name: placeholder }).
 */
export class PhoneInput {
  readonly input: Locator;
  readonly countrySelector: Locator;
  readonly error: Locator;

  constructor(root: Locator) {
    this.input = root.getByRole('textbox', { name: 'Enter a phone number' });
    this.countrySelector = root.getByRole('button', { name: 'Country Code Selector' });
    this.error = root.getByText(/^(Please enter a valid phone number|This field is required)$/);
  }

  /** Types like a user so vue-tel-input formatting/validation events fire. */
  async type(value: string): Promise<void> {
    await this.input.click();
    await this.input.clear();
    await this.input.pressSequentially(value, { delay: 20 });
    await this.input.blur();
  }

  /** Simulates a clipboard paste (insertText bypasses keydown filtering, like a real paste). */
  async paste(value: string): Promise<void> {
    await this.input.click();
    await this.input.clear();
    await this.input.page().keyboard.insertText(value);
    await this.input.blur();
  }

  async expectValue(expected: string | RegExp): Promise<void> {
    await expect(this.input).toHaveValue(expected);
  }
}
