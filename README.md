# Exclusive Resorts – Inquiry Form · QA Take-Home

Exploratory testing, test design, Playwright UI automation and Postman API automation for the membership-inquiry form on **staging**: https://public-site.stage.exclusiveresorts.com/inquire/

> **No real leads were created.** Every automated submission is stubbed. A fail-closed network guard aborts any un-stubbed call to the lead endpoints. Postman requests that send a lead-like body are gated off by default.

## Deliverables

| # | Deliverable | Where |
|---|---|---|
| 3.1 | Exploratory testing & bug report | [docs/bug-report.md](docs/bug-report.md) · notes: [docs/exploratory-session-notes.md](docs/exploratory-session-notes.md) |
| 3.2 | Test plan & test cases | [docs/test-plan.md](docs/test-plan.md) |
| 3.3 | Playwright UI automation | [playwright/](playwright) · [playwright.config.ts](playwright.config.ts) · [CI workflow](.github/workflows/playwright.yml) |
| 3.4 | Postman API automation | [postman/collection.json](postman/collection.json) · [postman/environment.json](postman/environment.json) · [docs/api-findings.md](docs/api-findings.md) |
| 3.5 | README & walkthrough | this file · [docs/SETUP.md](docs/SETUP.md) (setup & commands) · [docs/walkthrough-script.md](docs/walkthrough-script.md) |

## Bugs found

**13 bugs + 1 test-infrastructure blocker.** Each has steps, expected/actual results, evidence and impact in the full report → **[docs/bug-report.md](docs/bug-report.md)**.

| ID | Severity | Title | Area |
|---|---|---|---|
| BUG-01 | 🔴 High | Phone number wiped or rewritten when the async IP geolocation resolves after the user starts typing (`+1 202 555 0143` → `+591 2 025550143`) | Functional / Data |
| BUG-02 | 🔴 High | Staging posts the lead's PII (name, email, phone, ZIP) to the **production** Facebook-events endpoint, *before* the lead is submitted | Privacy / Environment |
| BUG-03 | 🟠 Medium | Backend failure shows a raw technical message containing the user's PII (`error 500 {"Email":…}`) | UX / Security |
| BUG-04 | 🟠 Medium | Honeypot is exposed to screen readers as "Can we message you?\*"; users who fill it are blocked as bots | Accessibility / Conversion |
| BUG-05 | 🟠 Medium | Missing consent shows no field-level error, and focus is not moved to the first error | Compliance UX / A11y |
| BUG-06 | 🟠 Medium | "Preferred Time/Days" dropdowns can't be used with the keyboard and have no ARIA role | Accessibility |
| BUG-07 | 🟠 Medium | Last name and Phone have no programmatic label (placeholder only); duplicate IDs in the DOM | Accessibility |
| BUG-08 | 🟠 Medium | Postal-code rules follow the phone number's country (defaulted from the visitor's IP), not the address (US phone can't use `SW1A 1AA`; others can enter `-`) | Validation |
| BUG-09 | 🟠 Medium | `/submit-form/` returns 502 for GET/PUT/malformed bodies instead of 405/4xx | API |
| BUG-10 | 🟡 Low | Name accepts digits-only and emoji; ZIP accepts `00000` | Data quality |
| BUG-11 | 🟡 Low | Generic error banner shown inconsistently (shown for an empty submit, not for a malformed email) | UX |
| BUG-12 | 🟡 Low | Radio-button touch targets are 19 px tall at 375 px (WCAG 2.5.8 asks for 24 px) | A11y / Mobile |
| BUG-13 | 🟡 Low | `/validate-email/` accepts GET and leaks raw JS `SyntaxError`/`TypeError` messages in HTTP 200 responses | API / Security |
| BLOCKER-01 | ⚪ Info | CloudFront WAF returns 403 to headless Chromium and Postman/Newman (documented, not bypassed) | Test infrastructure |

**Most interesting find: BUG-01.** It means lost or corrupted leads at the top of the funnel. The root cause was proven by delaying the geolocation response, and the test suite itself has to wait for that lookup for the same reason (see `InquiryPage.goto()`).

Bugs with open automated coverage, marked `test.fail()`: BUG-05 → `TC-06b`, BUG-06 → `TC-13c`, BUG-07 → `TC-13b`. Exploration log: [docs/exploratory-session-notes.md](docs/exploratory-session-notes.md).

## Prerequisites
- Node.js 20+ (22 recommended, see `.nvmrc`) and npm
- Git
- Optional: the Postman desktop app (the collection also runs with Newman, which is installed as a dev dependency)

## Setup
> 📘 Full step-by-step guide with every command, options and troubleshooting: **[docs/SETUP.md](docs/SETUP.md)**

```bash
npm ci
npx playwright install --with-deps webkit     # add "chromium" if you plan to use RUN_CHROMIUM=true
cp .env.example .env                           # optional: BASE_URL, CANDIDATE_NAME, CANDIDATE_DOMAIN
```

## Running the Playwright suite

| Goal | Command |
|---|---|
| Full regression (WebKit desktop + 375 px) | `npm test` |
| Smoke only | `npm run test:smoke` |
| Regression tag | `npm run test:regression` |
| Negative cases | `npm run test:negative` |
| Accessibility | `npm run test:a11y` |
| Headed, single engine | `npx playwright test --project=webkit --headed` |
| Open last HTML report | `npm run report` |
| Include Chromium (needs WAF allow-list) | `RUN_CHROMIUM=true npx playwright test --project=chromium` |

Tags: `@smoke`, `@regression`, `@negative`, `@a11y`, `@mobile` (the 375 px project runs only `@mobile` tests).

Known open bugs are covered by tests marked with an unconditional `test.fail()` and an `issue` annotation (TC-06b, TC-13b, TC-13c). While the bug exists the test fails as expected and is reported green. Once the bug is fixed the test passes unexpectedly and Playwright reports it as a failure (red), which is the signal to drop the marker. TC-13b also has a companion guard (TC-13b-guard) without `test.fail()` that goes red on any accessibility regression beyond the known BUG-07 controls.

### Design decisions
- **Page Object Model:** `InquiryPage` plus components (`PhoneInput`, `CustomSelect`, `ConsentBanner`). Specs never contain raw selectors.
- **User-facing locators:** `getByRole`/`getByText` everywhere. There are three documented CSS exceptions, each explained in code:
  - the form root `#pardot-short-form` (the `<form>` has no accessible name, and the page renders a second form with another "Submit" button);
  - the honeypot `#hp-field` (invisible by design);
  - the custom dropdowns (no ARIA role, which is BUG-06).
- **Network sandbox** (`playwright/utils/network.ts`, auto fixture):
  - `stubSubmit()` fulfils `POST /submit-form/`, captures and decodes the payload (JSON wrapping a URL-encoded string), and supports latency for double-submit tests;
  - a fail-closed guard aborts any un-stubbed lead request and fails the test;
  - third-party trackers are blocked, including the prod `/fb-events` endpoint;
  - `/validate-email/` and the `ip2c.org` geolocation are pinned so results don't depend on where CI runs.
- **Config:** retries (2 on CI), fully parallel, HTML reporter (plus JUnit/GitHub on CI), trace on first retry, screenshots and video on failure.
- **Browsers:** WebKit desktop and WebKit at 375 px run by default. Chromium is defined but opt-in, because staging's WAF returns 403 to `HeadlessChrome`. I chose not to spoof the user agent to get around a bot rule.

## Running the API collection (Postman / Newman)
```bash
npx newman run postman/collection.json -e postman/environment.json
npm run api:test        # same, plus HTML report at newman/report.html
```
- **Switch staging/production** by changing a single variable, `baseUrl`. `postman/environment.production.json` is a placeholder; don't run it without written approval.
- **Live-lead gate (two keys):** every request that sends a lead-like body is gated: API-01 (happy path), API-02 (no Email), API-03 (malformed email), API-04 (no consent), API-05 (SQLi), API-07 (p95, 10 calls), API-08 (proposed error shape) and API-10 (oversized name). They are sent to `liveLeadUrl`, which defaults to the unroutable `http://gated.invalid/` (shown as `[errored]`; nothing leaves the machine), and their assertions are skipped unless `allowLiveLead=true`. Only API-06 (GET), API-09 (`{}`) and API-11/11b/11c (`/validate-email/`) run by default. See [docs/SETUP.md §8.3](docs/SETUP.md#83-live-lead-gate-two-key-opt-in).
  - **The gate rule is an assumption, not a verified fact:** a request with a name, phone, postal code and consent might be forwarded to the CRM even when the email is missing or malformed. I never verified that the server rejects those early, so they are treated as lead-creating.
- **API-08 is a proposed contract.** No error response with `{statusCode, message}` was ever observed (the only error I received was a 400 whose body I recorded as empty, which is itself unverified; see [docs/api-findings.md](docs/api-findings.md)). Its assertions are labelled `[PROPOSED contract]`.
- Today the collection fails against staging: the WAF answers 403 to `PostmanRuntime`. A dedicated global assertion reports this. What I observed with other clients, and what I'd ask for, is in [docs/api-findings.md](docs/api-findings.md).

## CI (GitHub Actions)
[`.github/workflows/playwright.yml`](.github/workflows/playwright.yml):
- **static:** `npm ci`, lint (ESLint + Prettier), typecheck.
- **e2e:** matrix `webkit` / `mobile-webkit`. Runs `@smoke` on PRs and pushes to `main`, `@regression` nightly (Mon–Fri), or the chosen tag on manual dispatch. HTML reports are uploaded as artifacts; traces and videos on failure.
- **e2e-chromium:** manual opt-in (`run_chromium`), for once the runner's IPs are allow-listed.
- **api:** manual opt-in (`run_api`). Newman runs with `allowLiveLead=false` and the HTML report is uploaded.
- `BASE_URL`, `CANDIDATE_NAME` and `CANDIDATE_DOMAIN` come from repository variables. No secrets are needed, and `ALLOW_LIVE_SUBMIT` is forced to `false`.

## Project structure
```text
.github/workflows/playwright.yml   CI
docs/                              bug report, test plan, exploratory notes, API findings, walkthrough, evidence/
playwright/
  pages/InquiryPage.ts             Page Object (+ components/)
  fixtures/inquiry.fixtures.ts     test.extend: network sandbox, submitStub, inquiryPage
  fixtures/test-data.ts            lead builders, invalid emails, XSS payloads
  utils/network.ts                 stubs, guard, third-party blocking
  utils/payload.ts                 submit payload decoder
  tests/*.spec.ts                  specs by area (core, validation, compliance-security, ux-a11y)
postman/                           collection + environments
playwright.config.ts
```

## Known limitations
- **Chromium and Newman are blocked by the staging WAF.** Coverage runs on WebKit (desktop + 375 px).
- **The real 200 response of `/submit-form/` is unverified**, by decision (no live leads). The stub mirrors the contract the front-end code expects.
- **Server-side consent enforcement (TC-17 / API-04)** is designed but not executed. It needs a sandbox handler.
- Exploration was scripted (headless WebKit). There was no manual NVDA/VoiceOver session.

## With another day
1. Get a WAF allow-list or QA header, then enable Chromium and Firefox and run the API suite, including the gated requests (API-01/02/03/04/05/07/08/10) against a sandbox handler.
2. Add a regression test for BUG-01 (delayed geolocation stub plus typing) once the expected behaviour is agreed.
3. Contract tests (Zod/OpenAPI) for `/submit-form/` and `/validate-email/`.
4. Visual regression at 375/768/1366 px and a Lighthouse CI accessibility budget.
5. A light k6 smoke against a non-lead-creating endpoint to track p95 over time.
6. A manual screen-reader pass (NVDA + VoiceOver iOS) of the full flow, including step 2.
