# Bug Report — Exclusive Resorts Inquiry Form (staging)

| | |
|---|---|
| **SUT** | https://public-site.stage.exclusiveresorts.com/inquire/ (short form `#pardot-short-form`) |
| **Date** | 2026-11-30 |
| **Browsers** | Playwright WebKit 27.2 (Safari engine) desktop 1366×900 and 375×667; Chromium blocked (see BLOCKER-01) |
| **OS** | Windows 11 |
| **Method** | ~60 min of exploratory testing driven by Playwright scripts plus DevTools-style network and accessibility-tree inspection. **No real leads were created**: the submit endpoint was always stubbed, and any request carrying test PII to third parties was intercepted and aborted. |
| **Test data** | Exploration: `QA Candidate` / `Candidate`. Automated suite: **`QA Candidate – Rodrigo Huanca`**. Emails `qa.candidate+<tag>@…`, phone `+1 202 555 0143` / `+1 303 555 0100` |

## Executive summary

1. **BUG-01 (High):** the phone field wipes or corrupts what the user typed when the IP geolocation lookup finishes late. Fast typists, browser autofill and international visitors can lose the most important field in the funnel.
2. **BUG-02 (High):** staging sends the full lead PII to the **production** Facebook Conversions endpoint, and does so **before** the lead is even submitted.
3. **BUG-04 / BUG-05 / BUG-06 (Medium):** screen-reader and keyboard users can be blocked. The honeypot is announced as a required field, the consent error is invisible, and the dropdowns ignore the keyboard.

## Severity scale

| Severity | Meaning |
|---|---|
| Critical | Lead capture is impossible for most users, or there is a legal or security breach. |
| High | Data loss or corruption, privacy/compliance exposure, or a large user segment can't convert. |
| Medium | A functional or accessibility barrier with a workaround, or data quality degraded. |
| Low | Cosmetic issue, inconsistency, or hardening. |

## Summary

| ID | Title | Severity | Area | Status |
|---|---|---|---|---|
| BUG-01 | Phone number wiped or rewritten when geolocation resolves after the user starts typing | High | Functional / Data | Confirmed |
| BUG-02 | Staging posts lead PII to the production FB-events endpoint before the lead is submitted | High | Privacy / Env | Confirmed |
| BUG-03 | Backend failure shows a raw technical message containing the user's PII | Medium | UX / Security | Confirmed (simulated 500) |
| BUG-04 | Honeypot is exposed to assistive tech as "Can we message you?*" and blocks users who fill it | Medium | A11y / Conversion | Confirmed |
| BUG-05 | Missing consent gives no field-level error; focus is not moved to the first error | Medium | Compliance UX / A11y | Confirmed |
| BUG-06 | "Preferred Time/Days" dropdowns can't be used with the keyboard and have no ARIA role | Medium | A11y | Confirmed |
| BUG-07 | Last name and Phone have no programmatic label; duplicate IDs in the DOM | Medium | A11y | Confirmed |
| BUG-08 | Postal-code rules follow the phone number's country (defaulted from the visitor's IP), not the address | Medium | Validation | Confirmed |
| BUG-09 | `/submit-form/` returns 502 for GET/PUT/malformed bodies instead of 405/4xx | Medium | API | Confirmed |
| BUG-10 | Name accepts digits-only and emoji; ZIP accepts `00000` | Low | Data quality | Confirmed |
| BUG-11 | Generic error banner shown inconsistently (not for a malformed email) | Low | UX | Confirmed ("rendered twice" retracted after recount) |
| BUG-12 | Radio buttons' touch targets are 19 px tall at 375 px (WCAG 2.5.8 asks for 24 px) | Low | A11y / Mobile | Confirmed |
| BUG-13 | `/validate-email/` accepts GET and leaks raw JS exceptions (`SyntaxError`/`TypeError`) in HTTP 200 responses | Low | API / Security | Confirmed |
| BLOCKER-01 | CloudFront WAF returns 403 to headless Chromium and to Postman/Newman | Info / Blocker | Test infra | Confirmed |

---

## BUG-01 — Phone number wiped or rewritten when geolocation resolves after the user starts typing

| Field | Value |
|---|---|
| **Severity** | High |
| **Steps** | 1. Open `/inquire/` from outside the US (here: Bolivia, `ip2c.org` → `BO`). 2. Within the first ~3–4 s (before `GET https://ip2c.org/s` returns), click Phone and type `+12025550143` (or let browser autofill fill it). 3. Wait 2 s and tab out. |
| **Expected** | The number stays exactly as typed (`+1 202 555 0143`) and is accepted. The `+` country code the user typed takes precedence over geolocation. |
| **Actual** | When the lookup lands, the widget applies the geo country. With the real lookup, the value became **`+591 2 025550143`** (the Bolivian prefix was injected into a US number), flagged "Please enter a valid phone number". With a simulated 3 s lookup delay, the field was **emptied** (`+442079460958` → `""`). Typing after the lookup works correctly (`+44 20 7946 0958`). |
| **Evidence** | `docs/exploratory-session-notes.md` §4 (runs R3/R6). Reproducible with `page.route('**/ip2c.org/**')` plus a delay. |
| **Impact** | Phone is required, so the lead is blocked or arrives with a corrupted number. Autofill users and international prospects (a luxury travel audience) are the most exposed. |
| **Frequency (what decides the real cost)** | Not measured. In my runs from Bolivia the `ip2c.org` lookup landed about 3–4 s after page load; I did not sample how that varies by network or region. Only users who reach the Phone field (or autofill it) inside that window are affected, so the number of lost leads depends on that window and on how fast visitors fill the form. High is justified per affected user; the proportion should be confirmed with RUM data (time from load to the `ip2c.org` response, and time to first input in Phone) before prioritising. |
| **Suggested fix** | Don't apply the default country once the input is dirty. Treat a leading `+` as authoritative. Consider resolving the country server-side (CloudFront `CloudFront-Viewer-Country` header) instead of a third-party call. |

## BUG-02 — Staging posts lead PII to the production FB-events endpoint before the lead is submitted

| Field | Value |
|---|---|
| **Severity** | High |
| **Steps** | 1. Open staging `/inquire/` and click **ACCEPT ALL** on the cookie banner. 2. Fill in a valid lead and click Submit. 3. Watch the network log. |
| **Expected** | Staging talks only to staging/sandbox integrations. Conversion events are sent only after a successful submission. |
| **Actual** | `POST https://public.awsprod.exclusiveresorts.com/fb-events` is sent **before** `POST /submit-form/`. Its body contains `FirstName`, `LastName`, `Email`, `Phone`, `ZIP`, `termsAgreement`, `preferredContactType`… (all form values, in clear text). The email also goes to Braze (`sdk.iad-05.braze.com`, `BRAZE_short_form_submit`). In my run, all these requests were intercepted and aborted. |
| **Evidence** | Trace R7 in the session notes. Source: `fetch('https://public.awsprod.exclusiveresorts.com/fb-events', …)` in `_nuxt/tjT0W3vM.js` (`mc()`), called before the submit `fetch`. |
| **Impact** | QA/staging traffic pollutes production ad audiences and conversion stats. Test PII ends up in production systems. A conversion is reported even when the submission then fails. |
| **Suggested fix** | Make the endpoint environment-specific (runtime config). Send the event only after a 200 from `/submit-form/`. Hash PII (SHA-256) as Meta CAPI expects. |

## BUG-03 — Backend failure shows a raw technical message containing the user's PII

| Field | Value |
|---|---|
| **Severity** | Medium |
| **Steps** | 1. Fill in a valid lead. 2. Make `/submit-form/` return HTTP 500 (simulated with network interception; it also happens for any non-200). 3. Click Submit. |
| **Expected** | A friendly message ("We couldn't send your request, please try again or call us…"), with the user's input preserved. |
| **Actual** | The page shows `error 500 {"Email":"qa.candidate+explore@gmail.com","Phone":"+1 202 555 0143","FirstName":"QA Candidate",…,"FBID":"cc5bcdd8-…"}`, the full payload as raw JSON, twice. |
| **Evidence** | Run R4 `serverError500`. Source: `n.setErrors(\`error ${t.status} ${JSON.stringify(o)}\`)` in `shortSubmitHandler`. |
| **Impact** | Looks broken at the most valuable funnel step. Exposes internal identifiers and PII on screen (shoulder-surfing, session-replay tools like Hotjar). |

## BUG-04 — Honeypot is exposed to assistive tech as "Can we message you?*" and blocks users who fill it

| Field | Value |
|---|---|
| **Severity** | Medium |
| **Steps** | 1. Open the form with a screen reader (or inspect the accessibility tree). 2. Browse fields in reading order after the Submit button. 3. Fill in "Can we message you?*" and submit a valid lead. |
| **Expected** | The anti-spam field is hidden from everyone (`aria-hidden="true"`, `display:none` or `visibility:hidden` on its wrapper, no label suggesting it is required). |
| **Actual** | It is only moved off-screen (`position:absolute; left:-9999px`). It stays in the accessibility tree as **textbox "Can we message you?\*"**, and the asterisk invites screen-reader users to fill it. Doing so blocks the lead with "There was a problem with your submission. **Honeypot field activated.**" and "Form Error 220". |
| **Evidence** | `docs/evidence/aria-snapshot-short-form.yml` (last node); run R4 `honeypot`. |
| **Impact** | Legitimate visually impaired prospects are silently treated as bots (ADA exposure). The message also reveals the anti-bot mechanism to attackers. |

## BUG-05 — Missing consent gives no field-level error; focus is not moved to the first error

| Field | Value |
|---|---|
| **Severity** | Medium |
| **Steps** | 1. Fill in every field correctly but leave "I expressly consent…" unchecked. 2. Click Submit. |
| **Expected** | An inline error message next to the consent checkbox (e.g. "Please accept to continue"), announced to assistive tech and not relying on colour alone, with focus moved to it (WCAG 3.3.1 / 3.3.3 / 1.4.1). |
| **Actual** | Only the generic banner at the top ("There was a problem with your submission. Please review the fields below.") appears. No error message is rendered for the checkbox. The only cue at the field is that the consent label turns red after the failed submit, so colour is the only indicator (also a WCAG 1.4.1 *Use of Color* issue). Focus stays on `<body>` (same after an empty submit). Screen-reader users get no field-level feedback, and sighted users have to notice the colour change. |
| **Evidence** | Run R4 `noConsent`, R2 `emptySubmit` (`focused: BODY`). Automated: `TC-06b` (marked `test.fail()`). |
| **Impact** | Drop-off on the consent step, which is legally required. Keyboard and screen-reader users get no feedback. |

## BUG-06 — "Preferred Time/Days" dropdowns can't be used with the keyboard and have no ARIA role

| Field | Value |
|---|---|
| **Severity** | Medium |
| **Steps** | 1. Select contact method **Phone** (the dropdowns appear). 2. Tab to "Preferred Time of Day". 3. Press Enter, Space or ArrowDown. |
| **Expected** | The list opens and options can be chosen with the keyboard. The control exposes `combobox`/`listbox` semantics (or uses a native `<select>`). |
| **Actual** | The control (`div.custom-select tabindex=0`) receives focus but ignores every key. It has no role, so screen readers announce nothing useful. The `<label for="preferredTime">` points to a non-focusable container. |
| **Evidence** | Run R2 `dropdowns` (`openedByEnter:false, openedBySpace:false`). Automated: `TC-13c` (marked `test.fail()`). |

## BUG-07 — Last name and Phone have no programmatic label; duplicate IDs in the DOM

| Field | Value |
|---|---|
| **Severity** | Medium |
| **Steps** | Inspect the accessibility tree or run axe on `#pardot-short-form`. |
| **Expected** | Each input has an associated `<label>` (or `aria-label(ledby)`), and IDs are unique. |
| **Actual** | **Last name** is named only by its placeholder "Last". The visible "Name\*" label is tied to First only. **Phone**'s visible title "Phone\*" is a `<div>`; the input has `id=""`, so its name is the placeholder "Enter a phone number", and the helper text is not linked (`aria-describedby` is empty). Duplicate IDs exist across the two forms on the page: `input_0, input_2, input_3, input_6, input_8–16, hp-field`. |
| **Evidence** | `docs/evidence/aria-snapshot-short-form.yml`; automated `TC-13b` (unconditional `test.fail()`). `TC-13b-guard` attaches the axe report and asserts zero axe violations; axe accepts placeholders as accessible names, so it doesn't flag this bug on its own. |

## BUG-08 — Postal-code rules follow the phone number's country (defaulted from the visitor's IP), not the address

| Field | Value |
|---|---|
| **Severity** | Medium |
| **Steps** | A) Phone country **US** (`+1`, the default for a US-geolocated visitor) and postal code `SW1A 1AA` (London) or `K1A 0B1` (Ottawa). B) Phone country **GB/BO** (the default for a visitor geolocated there) and postal code `-` or `a`. |
| **Expected** | Per the spec ("Postal Code — required, US and international"), valid international codes are accepted whatever the phone country, and junk is rejected for everyone. |
| **Actual** | A) Rejected: "Format US ZIP Code as '12345' or '12345-6789'." A prospect with a US phone and an overseas residence can't submit. B) Accepted: any 1–15 characters from `[A-Za-z0-9 -]` passes. |
| **Root cause (one step removed from the IP)** | The ZIP rule keys off the **phone number's country**. The IP lookup only sets the phone's default country (or rewrites it, through BUG-01). For a typical visitor who keeps the default, the result is the same as "follows the IP". A visitor who changes the phone country changes the postal rule too. |
| **Evidence** | Run R5 `zip:*`. Automated: `TC-09` documents the US rule; it passes because its test phone is `+1`. |

## BUG-09 — `/submit-form/` returns 502 for GET/PUT/malformed bodies instead of 405/4xx

| Field | Value |
|---|---|
| **Severity** | Medium |
| **Steps** | `GET /submit-form/`; `PUT /submit-form/` with `{}`; `POST /submit-form/` with body `{}` (plain HTTP client, no lead possible). |
| **Expected** | `405 Method Not Allowed` (with an `Allow: POST` header) and `400`/`422` with a JSON error body. |
| **Actual** | `502` (`X-Cache: Error from cloudfront`). With an `Origin` header and a missing Email, the response is `400`. Both bodies were recorded as empty, though that is unverified because PowerShell `Invoke-WebRequest` throws on 4xx/5xx and the exception response stream was not read (see `docs/api-findings.md` §2). |
| **Impact** | 5xx responses for client errors trigger false alerts, hide real outages, and give the front-end nothing to map to field errors (see BUG-03). |
| **Evidence** | `docs/api-findings.md`. |

## BUG-10 — Name accepts digits-only and emoji; ZIP accepts `00000`

| Field | Value |
|---|---|
| **Severity** | Low |
| **Steps** | Submit First `12345`, Last `67890` (or `Zoe 😀`), and ZIP `00000`, with the rest valid. |
| **Expected** | Names require at least one letter; obviously invalid ZIPs are rejected. |
| **Actual** | Accepted and sent to the CRM (stubbed). International letters (`Zoë`, `Ñuñez`, `李小龙`) are correctly accepted. |

## BUG-11 — Generic error banner shown inconsistently

| Field | Value |
|---|---|
| **Severity** | Low |
| **Steps** | 1. Click Submit on the empty form. 2. Reload, then enter `foo@` as the email and submit. |
| **Expected** | The same summary pattern each time. |
| **Actual** | Step 1 shows the banner. Step 2 shows only the inline error and no banner. |
| **Correction (2026-12-04)** | The original report said the banner was "rendered twice". A recount after an empty submit (WebKit, staging) found **one** banner: `getByText(/There was a problem with your submission/)` matched 1 element (1 visible), at form and page level, and a DOM walk for the innermost elements containing the text found a single `li.formkit-message` inside `#pardot-short-form`. The earlier count of two most likely matched both a container and the message inside it. The "rendered twice" part is withdrawn. |

## BUG-12 — Radio buttons' touch targets are 19 px tall at 375 px (WCAG 2.5.8 asks for 24 px)

| Field | Value |
|---|---|
| **Severity** | Low |
| **Steps** | Viewport 375×667. Measure the clickable labels for Phone, Text and Email. |
| **Expected** | ≥ 24×24 CSS px target size (WCAG 2.2 AA 2.5.8). |
| **Actual** | 72×19, 59×19 and 66×19 px. No horizontal overflow at 375 px (good). |

## BUG-13 — `/validate-email/` accepts GET and leaks raw JS exceptions in HTTP 200 responses

| Field | Value |
|---|---|
| **Severity** | Low |
| **Steps** | From staging `/inquire/` in WebKit, send `fetch` requests to `/validate-email/`: (1) `GET /validate-email/`; (2) `POST` `{}` (`Content-Type: text/plain;charset=UTF-8`); (3) `POST` `not-json` (`Content-Type: text/plain;charset=UTF-8`). |
| **Expected** | `405 Method Not Allowed` for `GET`; `400 Bad Request` for a missing `email` field or invalid JSON, with a generic error message and no raw runtime exceptions. |
| **Actual** | All three return HTTP `200 application/json`: (1) `{"valid":false,"error":"SyntaxError: \"undefined\" is not valid JSON"}`; (2) `{"valid":false,"error":"TypeError: Cannot read properties of undefined (reading 'endsWith')"}`; (3) `{"valid":false,"error":"SyntaxError: Unexpected token 'o', \"not-json\" is not valid JSON"}`. (`POST` with `{"email":""}` returns `{"valid":false}` without `error`.) |
| **Impact** | Exposes JavaScript runtime details and internal validation logic (`.endsWith(...)`) to callers, violates the `{valid: boolean}` contract, and masks malformed client calls as `200 OK`. |
| **Evidence** | `docs/api-findings.md` §2; automated in `API-11b`, `API-11c`, and the updated global leak check in `postman/collection.json`. |
| **Suggested fix** | Reject non-`POST` methods with `405`, wrap JSON parsing and validate `typeof body?.email === 'string'`, and return `400` with a generic error message instead of `err.toString()`. |

## BLOCKER-01 — CloudFront WAF returns 403 to headless Chromium and to Postman/Newman

| Field | Value |
|---|---|
| **Severity** | Info / test-infrastructure blocker |
| **Observed** | Headless Chromium with its real UA (`HeadlessChrome/…`) and Newman (`PostmanRuntime/…`) get **403 "Request blocked. Generated by cloudfront"**. WebKit and a plain HTTP client are served normally. |
| **What I did** | Documented it and moved on, as the brief asks. I did **not** spoof user agents to get around the WAF. The Chromium project stays in the config as opt-in (`RUN_CHROMIUM=true`); WebKit is the default engine. |
| **In a real engagement** | Ask for a WAF allow-list for CI egress IPs, or a QA bypass header/secret managed in CI secrets, or a dedicated QA environment without bot rules. |
| **Evidence** | `docs/evidence/chromium-headless-blocked.png`, `docs/api-findings.md`. |

---

## Observations / needs clarification (not filed as bugs)

- **Spec vs implementation:** the brief describes a single "Name" field and always-visible optional dropdowns. The UI uses First + Last, and the dropdowns appear only when the contact method is **Phone**. I'd confirm that's intended.
- **Third-party geolocation before consent:** `GET https://ip2c.org/s` sends the visitor's IP to a third party before any cookie choice. I'd ask Privacy/Legal for an opinion.
- **CSP** allows `script-src * 'unsafe-inline' 'unsafe-eval'`, so it provides no XSS mitigation. Client-side rules do reject `<`, `>` and `=` in names, and no payload executed in my tests.
- **Console:** "Hydration completed but contains mismatches" on every load, and `console.log` statements left in the production bundle (`[FB-EVENTS]`, `phoneLibValidation`).
- **Double submit is handled well:** the button switches to "SENDING…" and is disabled, and only one request was observed (automated in `TC-15`).
