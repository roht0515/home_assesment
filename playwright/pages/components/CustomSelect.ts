import type { Locator } from '@playwright/test';

/**
 * FormKit custom select used for "Preferred Time of Day" / "Preferred Days".
 * It is a <div tabindex="0"> with no ARIA role (no combobox/listbox semantics) and it only
 * responds to mouse clicks, which is reported as an accessibility bug. Locators are therefore
 * text-based and scoped to the field wrapper that contains the visible label.
 */
export class CustomSelect {
  readonly trigger: Locator;
  readonly options: Locator;

  constructor(
    readonly wrapper: Locator,
    readonly label: string,
  ) {
    this.trigger = wrapper.locator('.custom-select > .selected');
    this.options = wrapper.locator('.custom-select .items > div');
  }

  async open(): Promise<void> {
    await this.trigger.click();
  }

  async choose(option: string): Promise<void> {
    await this.open();
    await this.options.getByText(option, { exact: true }).click();
  }

  async optionTexts(): Promise<string[]> {
    return (await this.options.allTextContents()).map((t) => t.trim());
  }
}
