import { test, expect } from '../fixtures/inquiry.fixtures';
import { buildValidLead, xssPayloads } from '../fixtures/test-data';

test.describe('Inquiry form â€“ compliance & security', () => {
  test(
    'TC-06 submission is blocked while the marketing-consent checkbox is unchecked',
    { tag: ['@smoke', '@regression', '@negative'] },
    async ({ inquiryPage, submitStub }) => {
      await inquiryPage.fill(buildValidLead({ consent: false }));
      await inquiryPage.submit();

      await inquiryPage.expectSubmissionBlocked();
      await expect(inquiryPage.consent).not.toBeChecked();
      expect(submitStub.count()).toBe(0);
    },
  );

  test(
    'TC-06b consent checkbox shows a field-level error when missing',
    {
      tag: ['@regression', '@negative'],
      annotation: {
        type: 'issue',
        description: 'BUG-05: only a generic banner is shown; nothing points to the consent box',
      },
    },
    async ({ inquiryPage }) => {
      test.fail();
      await inquiryPage.fill(buildValidLead({ consent: false }));
      await inquiryPage.submit();
      await expect(inquiryPage.consentError()).toBeVisible({ timeout: 3_000 });
    },
  );

  for (const payload of xssPayloads) {
    test(
      `TC-07 XSS payload in Name never executes: ${payload}`,
      { tag: ['@regression', '@negative'] },
      async ({ page, inquiryPage, submitStub }) => {
        const dialogs: string[] = [];
        page.on('dialog', async (dialog) => {
          dialogs.push(dialog.message());
          await dialog.dismiss();
        });

        await inquiryPage.fill(buildValidLead({ firstName: payload, lastName: payload }));
        await inquiryPage.submit();

        // Client-side rule rejects markup characters...
        await expect(inquiryPage.errorFor('Name*')).toHaveText('Name* is not an allowed value.');
        expect(submitStub.count()).toBe(0);
        // ...the value stays inert text, and nothing was injected into the DOM.
        await expect(inquiryPage.firstName).toHaveValue(payload);
        await expect(page.locator('img[src="x"], svg[onload]')).toHaveCount(0);
        expect(dialogs).toEqual([]);
      },
    );
  }

  test(
    'TC-16 filled honeypot blocks the submission (anti-spam)',
    { tag: ['@regression', '@negative'] },
    async ({ inquiryPage, submitStub }) => {
      await inquiryPage.fill(buildValidLead());
      // Bots fill every input; humans never see this one (it is positioned off-screen, so force is required).
      // eslint-disable-next-line playwright/no-force-option
      await inquiryPage.honeypot.fill('bot', { force: true });
      await inquiryPage.submit();

      await expect(inquiryPage.form.getByText(/Form Error 220/)).toBeVisible();
      expect(submitStub.count()).toBe(0);
    },
  );
});
