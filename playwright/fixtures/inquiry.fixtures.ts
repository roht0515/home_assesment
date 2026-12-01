import { test as base, expect } from '@playwright/test';
import { InquiryPage } from '../pages/InquiryPage';
import {
  blockThirdParties,
  guardLiveSubmits,
  stubEmailValidation,
  stubGeolocation,
  stubSubmit,
  type SubmitStub,
} from '../utils/network';

interface InquiryFixtures {
  /** Fail-closed network sandbox applied to every test (auto fixture). */
  networkSandbox: void;
  /** Stub for POST /submit-form/ capturing decoded payloads. Register before submitting. */
  submitStub: SubmitStub;
  /** Inquiry page, already navigated and ready. */
  inquiryPage: InquiryPage;
}

export const test = base.extend<InquiryFixtures>({
  networkSandbox: [
    async ({ page }, use, testInfo) => {
      const leaks: string[] = [];
      await guardLiveSubmits(page, leaks);
      await blockThirdParties(page);
      await stubEmailValidation(page);
      await stubGeolocation(page, 'US');
      await use();
      // Any un-stubbed attempt to reach a lead endpoint fails the test loudly.
      if (leaks.length) {
        testInfo.annotations.push({ type: 'blocked-live-submit', description: leaks.join('\n') });
        throw new Error(`Un-stubbed request(s) to lead endpoints were blocked:\n${leaks.join('\n')}`);
      }
    },
    { auto: true },
  ],

  submitStub: async ({ page }, use) => {
    await use(await stubSubmit(page));
  },

  inquiryPage: async ({ page }, use) => {
    const inquiryPage = new InquiryPage(page);
    await inquiryPage.goto();
    await use(inquiryPage);
  },
});

export { expect };
