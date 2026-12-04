import { test, expect } from '../fixtures/inquiry.fixtures';
import { buildValidLead, invalidEmails } from '../fixtures/test-data';

test.describe('Inquiry form – field validation', () => {
  test(
    'TC-03 empty submit is blocked with required-field errors',
    { tag: ['@smoke', '@regression', '@negative'] },
    async ({ inquiryPage, submitStub }) => {
      await inquiryPage.submit();

      await inquiryPage.expectSubmissionBlocked();
      for (const field of ['Name*', 'Last', 'Email*', 'Postal Code*']) {
        await expect(inquiryPage.errorFor(field)).toHaveText('This field is required.');
      }
      await expect(inquiryPage.form.getByText('Please select your preferred contact method')).toBeVisible();
      expect(submitStub.count()).toBe(0);
    },
  );

  for (const email of invalidEmails) {
    test(
      `TC-04 malformed email "${email}" is rejected`,
      { tag: ['@regression', '@negative'] },
      async ({ inquiryPage, submitStub }) => {
        await inquiryPage.fill(buildValidLead({ email }));
        await inquiryPage.submit();

        await inquiryPage.expectSubmissionBlocked();
        await expect(inquiryPage.errorFor('Email*')).toHaveText('Please enter a valid email address.');
        expect(submitStub.count()).toBe(0);
      },
    );
  }

  test(
    'TC-05 phone field drops typed letters and rejects pasted letters',
    { tag: ['@regression', '@negative'] },
    async ({ inquiryPage, submitStub }) => {
      await inquiryPage.phone.type('abc303def');
      await inquiryPage.phone.expectValue(/^[+\d\s()-]*$/);

      await inquiryPage.fill(buildValidLead({ phone: undefined }));
      await inquiryPage.phone.paste('abcd');
      await inquiryPage.submit();

      await inquiryPage.expectSubmissionBlocked();
      await expect(inquiryPage.phone.error).toBeVisible();
      expect(submitStub.count()).toBe(0);
    },
  );

  test(
    'TC-08 international number with "+" country code is accepted',
    { tag: ['@regression'] },
    async ({ inquiryPage, submitStub }) => {
      await inquiryPage.fill(buildValidLead({ phone: '+442079460958' }));
      await inquiryPage.phone.expectValue('+44 20 7946 0958');
      await inquiryPage.submit();

      await inquiryPage.expectSubmissionSucceeded();
      expect(submitStub.last().payload.fields.Phone).toBe('+44 20 7946 0958');
    },
  );

  test(
    'TC-09 US (+1) phone: 5-digit and ZIP+4 accepted, non-US format rejected',
    { tag: ['@regression', '@negative'] },
    async ({ inquiryPage, submitStub }) => {
      // The ZIP rule keys off the phone's country (BUG-08). buildValidLead() uses a +1 number, and
      // geolocation is pinned to US, so the US rule applies.
      await inquiryPage.fill(buildValidLead({ postalCode: 'SW1A 1AA' }));
      await inquiryPage.submit();
      await expect(inquiryPage.errorFor('Postal Code*')).toHaveText(
        "Format US ZIP Code as '12345' or '12345-6789'.",
      );
      expect(submitStub.count()).toBe(0);

      await inquiryPage.postalCode.fill('80202-1234');
      await inquiryPage.submit();
      await inquiryPage.expectSubmissionSucceeded();
      expect(submitStub.last().payload.fields.ZIP).toBe('80202-1234');
    },
  );

  test(
    'TC-18 name longer than 50 characters is rejected',
    { tag: ['@regression', '@negative'] },
    async ({ inquiryPage, submitStub }) => {
      await inquiryPage.fill(buildValidLead({ firstName: 'A'.repeat(51) }));
      await inquiryPage.submit();

      await expect(inquiryPage.errorFor('Name*')).toHaveText(
        'Name* must be less than or equal to 50 characters.',
      );
      expect(submitStub.count()).toBe(0);
    },
  );
});
