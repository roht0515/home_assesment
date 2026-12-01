import type { Page, Route } from '@playwright/test';
import { captureSubmit, type CapturedSubmit } from './payload';

/** Endpoints that create real CRM leads. Never hit for real from automation. */
export const SUBMIT_ENDPOINT = /\/submit-form\/?(\?.*)?$/;
const LEAD_ENDPOINTS = /\/(submit-form|submit-membership-application)\/?(\?.*)?$/;

/**
 * Third-party / tracking traffic that is irrelevant to the form under test.
 * Blocking it keeps runs deterministic and avoids polluting marketing analytics.
 * `fb-events` is included because staging posts lead PII to a production endpoint (see BUG report).
 */
const THIRD_PARTY = new RegExp(
  [
    'googletagmanager\\.com',
    'google-analytics\\.com',
    'doubleclick\\.net',
    'facebook\\.(com|net)',
    'connect\\.facebook',
    'hotjar\\.(com|io)',
    'qualified\\.com',
    'braze\\.com',
    'appboycdn\\.com',
    'adsrvr\\.org',
    'pinterest\\.com',
    'pinimg\\.com',
    'sitescout\\.com',
    'bing\\.com',
    'clarity\\.ms',
    'sentry\\.io',
    '/fb-events',
  ].join('|'),
);

export async function blockThirdParties(page: Page): Promise<void> {
  await page.route(THIRD_PARTY, (route) => route.abort('blockedbyclient'));
}

/**
 * Fail-closed safety net, registered before any test stub.
 * Playwright evaluates route handlers in reverse registration order, so a stub registered
 * later in the test takes precedence; if no stub exists the request is aborted and recorded.
 */
export async function guardLiveSubmits(page: Page, leaks: string[]): Promise<void> {
  if (process.env.ALLOW_LIVE_SUBMIT === 'true') return;
  await page.route(LEAD_ENDPOINTS, async (route: Route) => {
    leaks.push(`${route.request().method()} ${route.request().url()}`);
    await route.abort('blockedbyclient');
  });
}

/**
 * The Email field calls `POST /validate-email/` (Hunter-backed, returns `{"valid": boolean}`).
 * Stubbing it keeps tests deterministic and avoids spending the client's verification quota.
 */
export async function stubEmailValidation(page: Page, valid = true): Promise<void> {
  await page.route(/\/validate-email\/?$/, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ valid }) }),
  );
}

/**
 * The page geolocates the visitor through https://ip2c.org/s ("1;US;USA;United States of America").
 * The result drives the default phone country AND the postal-code rules, so tests pin it to make
 * runs independent from the CI runner / developer location.
 */
const GEO: Record<string, string> = {
  US: '1;US;USA;United States of America',
  GB: '1;GB;GBR;United Kingdom',
  BO: '1;BO;BOL;Bolivia (Plurinational State of)',
};
export async function stubGeolocation(page: Page, country: keyof typeof GEO | string = 'US'): Promise<void> {
  const body = GEO[country];
  if (!body) throw new Error(`No ip2c fixture for country ${country}`);
  await page.route(/ip2c\.org/, (route) => route.fulfill({ status: 200, contentType: 'text/plain', body }));
}

export interface SubmitStubOptions {
  status?: number;
  body?: unknown;
  /** Artificial latency to widen the "Sending..." window (double-submit tests). */
  delayMs?: number;
}

export interface SubmitStub {
  readonly requests: CapturedSubmit[];
  count(): number;
  last(): CapturedSubmit;
}

export async function stubSubmit(page: Page, options: SubmitStubOptions = {}): Promise<SubmitStub> {
  const requests: CapturedSubmit[] = [];
  const { status = 200, body = { data: { id: 999999 } }, delayMs = 0 } = options;

  await page.route(SUBMIT_ENDPOINT, async (route) => {
    requests.push(captureSubmit(route.request()));
    if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  });

  return {
    requests,
    count: () => requests.length,
    last: () => {
      const last = requests.at(-1);
      if (!last) throw new Error('No submit request was captured');
      return last;
    },
  };
}
