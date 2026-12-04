import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '../fixtures/inquiry.fixtures';
import { buildValidLead } from '../fixtures/test-data';

/** `name` attributes of the inputs BUG-07 reports as unlabeled (Last name, Phone). */
const KNOWN_UNLABELED_BUG_07 = ['LastName', 'telephone'];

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
        description: 'BUG-06: custom select ignores Enter/Space/Arrow keys and has no ARIA role',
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
    'TC-13b every visible text control has a programmatic label',
    {
      tag: ['@regression', '@a11y'],
      annotation: {
        type: 'issue',
        description: 'BUG-07: Last name and Phone are named only by their placeholder',
      },
    },
    async ({ inquiryPage }) => {
      // Unconditional on purpose: expected to fail while BUG-07 exists (reported green). When the
      // labels ship, this test passes unexpectedly and Playwright reports it as a failure (red):
      // that is the signal to delete this line. Regressions are caught by TC-13b-guard below.
      test.fail();
      expect(await inquiryPage.unlabeledTextControls()).toEqual([]);
    },
  );

  test(
    'TC-13b-guard no accessibility regressions beyond the known BUG-07 controls (axe + label audit)',
    { tag: ['@regression', '@a11y'] },
    async ({ page, inquiryPage }) => {
      const results = await new AxeBuilder({ page })
        .include('#pardot-short-form')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      await test.info().attach('axe-results.json', {
        body: JSON.stringify(results.violations, null, 2),
        contentType: 'application/json',
      });

      // Asserted, not informational: the form had zero axe violations on 2026-12-04, so any new one
      // is a regression. axe accepts a placeholder as an accessible name, so it does not flag BUG-07;
      // the label audit below covers that gap.
      const violations = results.violations.map(
        (v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
      );
      expect.soft(violations, 'axe violations').toEqual([]);

      // Only the BUG-07 controls may be unlabeled. Any other one is a new regression.
      const unlabeled = await inquiryPage.unlabeledTextControls();
      expect(
        unlabeled.filter((name) => !KNOWN_UNLABELED_BUG_07.includes(name)),
        'unlabeled controls not covered by BUG-07',
      ).toEqual([]);
    },
  );
});
