import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '../fixtures/inquiry.fixtures';
import { buildValidLead } from '../fixtures/test-data';

test.describe('Inquiry form – UX & accessibility', () => {
  test(
    'TC-13 form can be completed and submitted with the keyboard only',
    { tag: ['@regression', '@a11y'] },
    async ({ page, inquiryPage, submitStub }) => {
      const lead = buildValidLead();
      await inquiryPage.firstName.focus();
      await page.keyboard.type(lead.firstName);
      await page.keyboard.press('Tab');
      await expect(inquiryPage.lastName).toBeFocused();
      await page.keyboard.type(lead.lastName);
      await page.keyboard.press('Tab');
      await expect(inquiryPage.email).toBeFocused();
      await page.keyboard.type(lead.email);
      await page.keyboard.press('Tab');
      await expect(inquiryPage.postalCode).toBeFocused();
      await page.keyboard.type(lead.postalCode);
      await page.keyboard.press('Tab'); // country selector
      await expect(inquiryPage.phone.countrySelector).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(inquiryPage.phone.input).toBeFocused();
      await page.keyboard.type(lead.phone);
      await page.keyboard.press('Tab'); // radio group (single tab stop, first radio focused)
      await expect(inquiryPage.radio('Phone')).toBeFocused();
      await page.keyboard.press('ArrowRight'); // -> Text
      await page.keyboard.press('ArrowRight'); // -> Email
      await expect(inquiryPage.radio('Email')).toBeChecked();
      await page.keyboard.press('Tab');
      await expect(inquiryPage.consent).toBeFocused();
      await page.keyboard.press('Space');
      await page.keyboard.press('Tab');
      await expect(inquiryPage.smsOptIn).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(inquiryPage.submitButton).toBeFocused();
      // The honeypot (tabindex=-1) was never reached.
      await expect(inquiryPage.honeypot).not.toBeFocused();
      await page.keyboard.press('Enter');

      await inquiryPage.expectSubmissionSucceeded();
      expect(submitStub.count()).toBe(1);
    },
  );

  test(
    'TC-13c "Preferred Time of Day" dropdown can be operated with the keyboard',
    {
      tag: ['@regression', '@a11y'],
      annotation: {
        type: 'issue',
        description: 'BUG-04: custom select ignores Enter/Space/Arrow keys and has no ARIA role',
      },
    },
    async ({ page, inquiryPage }) => {
      test.fail();
      await inquiryPage.selectContactMethod('Phone');
      await inquiryPage.preferredTime.wrapper.locator('.custom-select').focus();
      await page.keyboard.press('Enter');
      await expect(inquiryPage.preferredTime.options.first()).toBeVisible({ timeout: 3_000 });
    },
  );

  test(
    'TC-14 form is usable at 375px without horizontal scrolling',
    { tag: ['@regression', '@mobile'] },
    async ({ page, inquiryPage, submitStub }) => {
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);

      await inquiryPage.fill(buildValidLead());
      await inquiryPage.submitButton.scrollIntoViewIfNeeded();
      await expect(inquiryPage.submitButton).toBeInViewport();
      await inquiryPage.submit();
      await inquiryPage.expectSubmissionSucceeded();
      expect(submitStub.count()).toBe(1);
    },
  );

  test(
    'TC-13b every form control has a programmatic label (axe)',
    {
      tag: ['@regression', '@a11y'],
      annotation: {
        type: 'issue',
        description: 'BUG-03: Last name / Phone rely on placeholder; honeypot exposed',
      },
    },
    async ({ page, inquiryPage }) => {
      const results = await new AxeBuilder({ page })
        .include('#pardot-short-form')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      await test.info().attach('axe-results.json', {
        body: JSON.stringify(results.violations, null, 2),
        contentType: 'application/json',
      });

      // Placeholder is not a label: every visible text input needs a <label> or aria-label(ledby).
      const unlabeled = await inquiryPage.form.evaluate((form) =>
        [...form.querySelectorAll<HTMLInputElement>('input[type=text], input[type=email], input[type=tel]')]
          .filter((i) => i.tabIndex !== -1)
          .filter(
            (i) => !(i.labels?.length || i.getAttribute('aria-label') || i.getAttribute('aria-labelledby')),
          )
          .map((i) => i.name),
      );
      test.fail(unlabeled.length > 0, `Unlabeled controls: ${unlabeled.join(', ')}`);
      expect(unlabeled).toEqual([]);
    },
  );
});
