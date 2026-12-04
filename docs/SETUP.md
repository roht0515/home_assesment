# Setup & Commands Guide

This guide covers everything you need to configure the framework and run every type of test in this repository, from a clean machine to an HTML report.

- [1. Prerequisites](#1-prerequisites)
- [2. Get the code](#2-get-the-code)
- [3. Install dependencies and browsers](#3-install-dependencies-and-browsers)
- [4. Configure the environment](#4-configure-the-environment)
- [5. Verify the installation](#5-verify-the-installation)
- [6. Run the Playwright UI tests](#6-run-the-playwright-ui-tests)
- [7. Reports, traces and debugging](#7-reports-traces-and-debugging)
- [8. Run the API tests (Postman / Newman)](#8-run-the-api-tests-postman--newman)
- [9. Code quality](#9-code-quality)
- [10. Run everything](#10-run-everything)
- [11. Continuous Integration](#11-continuous-integration)
- [12. Walkthrough: intentional failure demo](#12-walkthrough-intentional-failure-demo)
- [13. Troubleshooting](#13-troubleshooting)
- [14. Command cheat sheet](#14-command-cheat-sheet)

> Commands are shown for **PowerShell (Windows)**. Where bash (macOS/Linux) differs, both are given.

---

## 1. Prerequisites

| Tool | Version | Check |
|---|---|---|
| Node.js | 20 or newer (22 recommended, see `.nvmrc`) | `node -v` |
| npm | 10 or newer (bundled with Node) | `npm -v` |
| Git | any recent | `git --version` |
| Postman desktop app | optional; only for editing the collection visually | – |

Newman (the Postman CLI) is installed as a project dev dependency, so no global install is needed.

If you use **nvm**:
```bash
nvm install    # reads .nvmrc
nvm use
```

## 2. Get the code

```powershell
git clone https://github.com/roht0515/home_assesment.git
cd home_assesment
```

## 3. Install dependencies and browsers

```powershell
# Exact versions from package-lock.json
npm ci

# Browser engines used by the suite
npx playwright install webkit

# Optional: Chromium (opt-in project, see section 6.3)
npx playwright install chromium
```

On **Linux/CI**, add the OS libraries the browsers need:
```bash
npx playwright install --with-deps webkit
```

## 4. Configure the environment

Configuration is read from environment variables, optionally loaded from a `.env` file at the repo root.

```powershell
Copy-Item .env.example .env      # bash: cp .env.example .env
```

| Variable | Default | Purpose |
|---|---|---|
| `BASE_URL` | `https://public-site.stage.exclusiveresorts.com` | Target environment. **Keep it on staging.** |
| `CANDIDATE_NAME` | `Rodrigo Huanca` | Tester name. Leads are named **`QA Candidate – Rodrigo Huanca`** (First = `QA Candidate – Rodrigo`, Last = `Huanca`) |
| `CANDIDATE_DOMAIN` | `example.com` | Domain of generated test emails (`qa.candidate+pw-<timestamp>@<domain>`) |
| `ALLOW_LIVE_SUBMIT` | `false` | Safety switch. When `false`, any un-stubbed request to the lead endpoints is aborted and the test fails. **Never set it to `true` in CI.** |
| `RUN_CHROMIUM` | not set | Set to `true` to enable the Chromium project (section 6.3) |
| `CI` | set by CI runners | Turns on retries (2), 2 workers, `forbidOnly`, and the JUnit/GitHub reporters |

The `.env` file is git-ignored. Never commit real data.

**How the tests stay safe:** every test runs inside a network sandbox (`playwright/utils/network.ts`, auto fixture):
- `POST /submit-form/` is stubbed, and its payload is captured and asserted.
- Third-party trackers are blocked, including the production `/fb-events` endpoint.
- `/validate-email/` and the `ip2c.org` geolocation are pinned, so results don't depend on where the tests run.

No real CRM lead is ever created.

## 5. Verify the installation

```powershell
npx playwright --version     # should print 1.5x+
npx playwright test --list   # should list 24 tests in 4 files
npm run typecheck            # no output means OK
```

## 6. Run the Playwright UI tests

### 6.1 Projects (browsers and viewports)

| Project | Engine | Viewport | Runs | Enabled by default |
|---|---|---|---|---|
| `webkit` | WebKit (Safari) | 1280×720 desktop | all tests except `@mobile` | ✅ |
| `mobile-webkit` | WebKit (Safari) | 375×667 | only `@mobile` tests | ✅ |
| `chromium` | Chromium | 1280×720 desktop | all tests except `@mobile` | ❌ opt-in (`RUN_CHROMIUM=true`) |

### 6.2 By test type (tags)

| Test type | Command |
|---|---|
| Everything (default projects) | `npm test` |
| Smoke (`@smoke`) | `npm run test:smoke` |
| Regression (`@regression`) | `npm run test:regression` |
| Negative (`@negative`) | `npm run test:negative` |
| Accessibility (`@a11y`) | `npm run test:a11y` |
| Mobile 375 px (`@mobile`) | `npx playwright test --project=mobile-webkit` |
| Desktop WebKit only | `npm run test:webkit` |

Combine or exclude tags:
```powershell
npx playwright test --grep "@smoke|@a11y"          # either tag
npx playwright test --grep @regression --grep-invert @a11y
```

### 6.3 Chromium (opt-in)

Staging's CloudFront WAF answers **403 "Request blocked"** to headless Chromium (`HeadlessChrome` user agent). The project is ready but disabled by default, and the user agent is not spoofed. Once QA traffic is allow-listed:

```powershell
# PowerShell
$env:RUN_CHROMIUM = "true"; npx playwright test --project=chromium; Remove-Item Env:RUN_CHROMIUM
```
```bash
# bash
RUN_CHROMIUM=true npx playwright test --project=chromium
```

### 6.4 By file, test name or line

```powershell
npx playwright test playwright/tests/inquiry-form.spec.ts           # one spec file
npx playwright test -g "TC-02"                                      # by title
npx playwright test playwright/tests/inquiry-form.spec.ts:25        # by line
```

| Spec file | Area |
|---|---|
| `inquiry-form.spec.ts` | Smoke, happy path + payload, radios/dropdowns, SMS opt-in, double submit |
| `inquiry-validation.spec.ts` | Required fields, email, phone, postal code, max length |
| `inquiry-compliance-security.spec.ts` | Consent, XSS, honeypot |
| `inquiry-ux-a11y.spec.ts` | Keyboard navigation, labels (axe), custom dropdown, 375 px |

### 6.5 Useful run options

| Goal | Command |
|---|---|
| Watch the browser | `npx playwright test --project=webkit --headed` |
| Interactive UI mode (time-travel, watch) | `npx playwright test --ui` |
| Step-by-step debugger (Playwright Inspector) | `npx playwright test -g "TC-02" --project=webkit --debug` |
| Detect flakiness (run each test 3×) | `npx playwright test --repeat-each=3` |
| Single worker (serial) | `npx playwright test --workers=1` |
| Retries locally | `npx playwright test --retries=2` |
| Stop on first failure | `npx playwright test -x` |
| Only re-run last failures | `npx playwright test --last-failed` |

### 6.6 Known-bug tests

`TC-06b`, `TC-13b` and `TC-13c` cover open bugs (BUG-05, BUG-07, BUG-06) and are marked with an unconditional `test.fail()`. They are reported as **"expected to fail"** and keep the suite green. When a fix ships they pass unexpectedly, Playwright reports them as failures, and that is the signal to remove the marker. `TC-13b-guard` has no marker: it fails on any axe violation or any unlabeled control other than the known BUG-07 ones.

## 7. Reports, traces and debugging

| Artifact | Where | How to open |
|---|---|---|
| HTML report | `playwright-report/` | `npm run report` |
| Screenshots & videos (on failure) | `test-results/<test>/` | open the files or the HTML report |
| Trace (on first retry, or forced) | `test-results/<test>/trace.zip` | `npx playwright show-trace test-results/<test>/trace.zip` |
| axe accessibility results | attached to `TC-13b-guard` (and asserted there: zero violations) | HTML report → test → Attachments |
| JUnit XML (CI only) | `test-results/junit.xml` | consumed by CI |

Force a trace for any run:
```powershell
npx playwright test -g "TC-02" --project=webkit --trace on
npm run report
```

## 8. Run the API tests (Postman / Newman)

### 8.1 Commands

| Goal | Command |
|---|---|
| Run the whole collection against staging | `npx newman run postman/collection.json -e postman/environment.json` |
| Same, with an HTML report (`newman/report.html`) | `npm run api:test` |
| One folder only | `npx newman run postman/collection.json -e postman/environment.json --folder Negative` |
| Verbose request/response output | `npx newman run postman/collection.json -e postman/environment.json --verbose` |

Folders: `Baseline` (API-01), `Negative` (API-02/03/04/05/09/10), `Method` (API-06), `Contract` (API-07/08/11/11b/11c).

### 8.2 Environments and variables

| File | Target |
|---|---|
| `postman/environment.json` | **Staging** (default) |
| `postman/environment.production.json` | Production placeholder. **Do not run without written approval.** |

Staging and production differ by a single variable, `baseUrl`. Other variables: `submitPath`, `formName`, `candidateName`, `emailUser`, `emailDomain`, `maxResponseMs` (2000), `allowLiveLead` and `liveLeadUrl` (see 8.3).

Override a variable from the CLI without editing files:
```powershell
npx newman run postman/collection.json -e postman/environment.json --env-var "maxResponseMs=3000"
```

### 8.3 Live-lead gate (two-key opt-in)

API-01 (happy path), API-02 (no Email), API-03 (malformed email), API-04 (no consent), API-05 (SQL injection), API-07 (p95, 10 calls), API-08 (proposed error shape) and API-10 (oversized name) all send a lead-like body (name, phone, postal code, consent). They are treated as able to create a **real CRM lead** and are guarded by two environment variables.

> **Assumption, not a verified fact.** The gate assumes that any request with a lead-like body may reach the CRM, even if the email is missing or malformed. I did not verify that the server rejects those requests before forwarding them, so they are gated. Only requests with no lead fields run by default: API-06 (GET), API-09 (`{}`) and API-11/11b/11c (`/validate-email/`).

| Variable | Default | Effect |
|---|---|---|
| `liveLeadUrl` | `http://gated.invalid/` | URL the gated requests are sent to. The default host is unroutable, so **nothing leaves the machine**; Newman shows them as `[errored] ENOTFOUND gated.invalid` and that's expected. |
| `allowLiveLead` | `false` | When not `true`, the requests' assertions are skipped (`[skipped] … gated by allowLiveLead`). |

Newman resolves the URL **before** pre-request scripts run, so the URL variable is the hard gate. Enable both keys only against an approved sandbox:
```powershell
npx newman run postman/collection.json -e postman/environment.json `
  --env-var "allowLiveLead=true" `
  --env-var "liveLeadUrl=https://<approved-sandbox>/submit-form/"
```

### 8.4 Expected result today

Staging's WAF returns **403** to the `PostmanRuntime` client, so the run fails. The global check "not blocked by CloudFront WAF" states the reason explicitly. Details and next steps are in [api-findings.md](api-findings.md).

### 8.5 Using the Postman app

1. Postman → **Import** → select `postman/collection.json` and both environment files.
2. Select the **Exclusive Resorts – STAGING** environment (top-right).
3. Run the collection with the **Runner**, or open individual requests.

## 9. Code quality

| Check | Command |
|---|---|
| Lint (ESLint + Prettier check) | `npm run lint` |
| Auto-format | `npm run format` |
| Type check (TypeScript strict) | `npm run typecheck` |

## 10. Run everything

```powershell
npm run lint; npm run typecheck; npm test; npm run api:test; npm run report
```
```bash
npm run lint && npm run typecheck && npm test && npm run api:test; npm run report
```

## 11. Continuous Integration

Workflow: [`.github/workflows/playwright.yml`](../.github/workflows/playwright.yml) (GitHub Actions).

| Trigger | What runs |
|---|---|
| Pull request / push to `main` | Lint + typecheck, then `@smoke` on `webkit` and `mobile-webkit` |
| Nightly (Mon–Fri, 11:00 UTC) | Lint + typecheck, then `@regression` on `webkit` and `mobile-webkit` |
| Manual (**Actions → QA – Inquiry form → Run workflow**) | Choose a tag (`@smoke`, `@regression`, `@negative`, `@a11y`, `all`); optionally enable `run_chromium` and/or `run_api` |

- Artifacts: HTML report per project (kept 14 days); traces and videos on failure (7 days); Newman HTML report.
- Configuration: optional repository **variables** `BASE_URL`, `CANDIDATE_NAME` and `CANDIDATE_DOMAIN` (Settings → Secrets and variables → Actions → Variables). No secrets are required.
- `ALLOW_LIVE_SUBMIT` is forced to `false` in CI.

## 12. Walkthrough: intentional failure demo

1. Open `playwright/pages/InquiryPage.ts` and break a locator:
   ```ts
   this.email = this.form.getByRole('textbox', { name: 'E-mail*' }); // was 'Email*'
   ```
2. Run the test and open the report:
   ```powershell
   npx playwright test -g "TC-02" --project=webkit --trace on
   npm run report
   ```
3. Show the locator error, the screenshot, the video and the trace.
4. Revert the change:
   ```powershell
   git checkout -- playwright/pages/InquiryPage.ts
   ```

## 13. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `Executable doesn't exist at …ms-playwright…` | Browser not installed | `npx playwright install webkit` (or `chromium`) |
| `npx : running scripts is disabled on this system` (PowerShell) | Execution policy | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, or use `npx.cmd` |
| Chromium page shows **403 ERROR – Request blocked** | CloudFront WAF blocks headless Chromium | Expected; use WebKit, or ask for an allow-list (section 6.3) |
| Newman: every request **403** | WAF blocks `PostmanRuntime` | Expected; see [api-findings.md](api-findings.md) |
| `page.waitForResponse … ip2c.org` timeout | The geolocation call never happened (page didn't load or network blocked) | Check that `BASE_URL` opens in a browser; check the proxy/VPN |
| Test fails with "Un-stubbed request(s) to lead endpoints were blocked" | A test submitted without registering `submitStub` | Add the `submitStub` fixture to the test (the guard did its job) |
| Phone field shows "Please enter a valid phone number" for a US number | Geolocation not pinned, so the widget used your real country | Run through the provided fixtures (they pin `US`) |
| Slow first run | Cold browser + heavy marketing page | Normal; timeouts are 60 s per test and 30 s for navigation |

Clean generated artifacts:
```powershell
Remove-Item -Recurse -Force playwright-report, test-results, newman -ErrorAction SilentlyContinue
```

## 14. Command cheat sheet

```text
SETUP        npm ci
             npx playwright install webkit [chromium]
             Copy-Item .env.example .env

UI TESTS     npm test                         all (webkit + mobile-webkit)
             npm run test:smoke               @smoke
             npm run test:regression          @regression
             npm run test:negative            @negative
             npm run test:a11y                @a11y
             npm run test:webkit              desktop WebKit only
             npx playwright test --project=mobile-webkit
             npx playwright test -g "TC-02"
             npx playwright test --ui | --headed | --debug
             npx playwright test --repeat-each=3

REPORTS      npm run report
             npx playwright show-trace <trace.zip>

API TESTS    npx newman run postman/collection.json -e postman/environment.json
             npm run api:test                 + HTML report (newman/report.html)
             ... --folder Negative | Method | Contract | Baseline
             ... --env-var "allowLiveLead=true" --env-var "liveLeadUrl=<sandbox>/submit-form/"   (approved sandbox only)

QUALITY      npm run lint | npm run format | npm run typecheck
```
