import { test, expect } from '../fixtures/inquiry.fixtures';
import { buildValidLead, PREFERRED_DAYS_OPTIONS, PREFERRED_TIME_OPTIONS } from '../fixtures/test-data';
import { stubSubmit } from '../utils/network';

test.describe('Inquiry form – core flows', () => {
  test(
    'TC-01 page loads with every required control visible',
    { tag: ['@smoke', '@regression'] },
    async ({ inquiryPage }) => {
      await expect(inquiryPage.firstName).toBeVisible();
      await expect(inquiryPage.lastName).toBeVisible();
      await expect(inquiryPage.email).toBeVisible();
      await expect(inquiryPage.postalCode).toBeVisible();
      await expect(inquiryPage.phone.input).toBeVisible();
      await expect(inquiryPage.contactMethodGroup).toBeVisible();
      for (const method of ['Phone', 'Text', 'Email'] as const) {
        await expect(inquiryPage.radio(method)).toBeAttached();
      }
      await expect(inquiryPage.consent).toBeAttached();
      await expect(inquiryPage.smsOptIn).toBeAttached();
      await expect(inquiryPage.submitButton).toBeEnabled();
    },
  );

  test(
    'TC-02 valid lead is submitted with the expected payload and step 2 is shown',
    { tag: ['@smoke', '@regression'] },
    async ({ inquiryPage, submitStub }) => {
      const lead = buildValidLead({
        contactMethod: 'Phone',
        preferredTime: 'Evening',
        preferredDays: 'Monday-Friday',
      });

      await inquiryPage.fill(lead);
      await inquiryPage.submit();

      await inquiryPage.expectSubmissionSucceeded();
      await expect(
        inquiryPage.page.getByRole('heading', { name: 'We appreciate your interest.' }),
      ).toBeVisible();

      expect(submitStub.count()).toBe(1);
      const { method, headers, payload } = submitStub.last();
      expect(method).toBe('POST');
      expect(headers['content-type']).toContain('application/x-www-form-urlencoded');
      expect(payload.form).toBe('SHORT_FORM');
      expect(payload.fields).toMatchObject({
        FirstName: lead.firstName,
        LastName: lead.lastName,
        Email: lead.email,
        ZIP: lead.postalCode,
        Phone: '+1 303 555 0100',
        preferredContactType: 'Phone',
        preferredTime: 'Evening',
        preferredDays: 'Monday-Friday',
        termsAgreement: 'true',
        smsOptIn: '',
      });
      expect(payload.fields.C_Page_URL).toContain('/inquire/');
      // Honeypot must never be part of a legitimate submission.
      expect(payload.fields.MessagingPreferences ?? '').toBe('');
    },
  );

  test(
    'TC-10/11 contact-method radios are exclusive and dropdowns expose only documented options',
    { tag: ['@regression'] },
    async ({ inquiryPage }) => {
      await inquiryPage.selectContactMethod('Text');
      await inquiryPage.selectContactMethod('Phone');
      await expect(inquiryPage.radio('Phone')).toBeChecked();
      await expect(inquiryPage.radio('Text')).not.toBeChecked();
      await expect(inquiryPage.radio('Email')).not.toBeChecked();

      // Preferred time/days are only revealed for the "Phone" contact method.
      await expect(inquiryPage.preferredTime.wrapper).toBeVisible();
      expect(await inquiryPage.preferredTime.optionTexts()).toEqual(PREFERRED_TIME_OPTIONS);
      expect(await inquiryPage.preferredDays.optionTexts()).toEqual(PREFERRED_DAYS_OPTIONS);

      await inquiryPage.selectContactMethod('Email');
      await expect(inquiryPage.preferredTime.wrapper).toBeHidden();
    },
  );

  test('TC-12 SMS opt-in is optional', { tag: ['@regression'] }, async ({ inquiryPage, submitStub }) => {
    await inquiryPage.fill(buildValidLead({ smsOptIn: false }));
    await inquiryPage.submit();

    await inquiryPage.expectSubmissionSucceeded();
    expect(submitStub.last().payload.fields.smsOptIn).toBe('');
  });

  test(
    'TC-15 double-clicking Submit sends exactly one request',
    { tag: ['@regression'] },
    async ({ page, inquiryPage }) => {
      // Slow backend widens the window in which a second click could slip through.
      const slowStub = await stubSubmit(page, { delayMs: 2_500 });
      await inquiryPage.fill(buildValidLead());

      await inquiryPage.submitButton.dblclick();

      await expect(inquiryPage.submitButton).toBeDisabled();
      await expect(inquiryPage.submitButton).toHaveText(/sending/i);
      await inquiryPage.expectSubmissionSucceeded();
      expect(slowStub.count()).toBe(1);
    },
  );
});
