# Test Plan — Exclusive Resorts Inquiry Form

## 1. Objective and system under test

Verify that the public membership-inquiry form on **staging** (`https://public-site.stage.exclusiveresorts.com/inquire/`) captures complete, valid, compliant leads for every visitor, and fails safely when something goes wrong. This form is the top of the sales funnel: every defect here is lost revenue or bad CRM data.

## 2. Scope

**In scope**
- The short form `#pardot-short-form`: First/Last name, Email, Postal code, Phone (with country selector), Preferred contact method, Preferred time/days (conditional), Privacy/Email consent, SMS opt-in, Submit.
- Client-side validation and error messaging.
- The request contract of `POST /submit-form/` (payload shape, single submission, success/failure handling), plus `POST /validate-email/`.
- Compliance: marketing-consent enforcement (client and server), SMS opt-in being optional.
- Security: XSS in free-text fields, honeypot, error-message leakage, PII flows to third parties.
- UX/accessibility: keyboard-only completion, labels and roles, 375 px viewport, axe scan.
- Browsers: WebKit (desktop + 375 px). Chromium is configured but blocked by the WAF (see BLOCKER-01).

**Out of scope (and why)**
| Item | Reason |
|---|---|
| Step 2 "membership profile" form | Not listed in the brief. Only its appearance is used as the success signal. |
| Pardot/Salesforce CRM processing downstream | No access. The contract at our boundary is verified instead. |
| Real lead creation in CI | Would pollute the client's CRM. Submissions are stubbed; the live baseline is gated (`allowLiveLead`). |
| Load/stress testing | Risk of flooding staging and its integrations. Only a light p95 check (API-07). |
| Deep penetration testing | Not authorised. Limited to common, non-destructive checks. |
| Confirmation emails/SMS | No controlled inbox or number. |
| Firefox / legacy browsers | Time-box. It's a one-line project addition. |

## 3. Risk analysis and prioritisation

| # | Risk | Likelihood | Impact | Priority | Mitigation in this plan |
|---|---|---|---|---|---|
| R1 | A valid prospect can't submit, or the lead is lost/corrupted (phone widget, geo logic, email validator) | Medium | **Very high** (revenue) | P0 | TC-02, TC-08, TC-09, exploratory (BUG-01, BUG-08) |
| R2 | Marketing consent not enforced (client **and** server) | Low–Medium | **Very high** (CAN-SPAM/TCPA/GDPR) | P0 | TC-06, TC-17 / API-04 |
| R3 | PII leaks to wrong systems/environments or on screen | Medium | High (privacy, brand) | P0 | Exploratory trace (BUG-02, BUG-03) |
| R4 | XSS / injection through free text reaching CRM or back-office views | Low | High | P0 | TC-07, API-05 |
| R5 | Duplicate leads (double click, retries) | Medium | Medium (sales noise) | P1 | TC-15 |
| R6 | Accessibility barriers (ADA exposure for a US brand) | High | Medium–High | P1 | TC-13, TC-13b/c, TC-14 |
| R7 | Junk data in CRM (weak ZIP/name/phone rules) | High | Medium | P2 | TC-04, TC-05, TC-09, TC-18 |
| R8 | Spam bots | Medium | Medium | P2 | TC-16 |

**How risk drove the plan:** custom widgets (phone, dropdowns), async third-party dependencies (geolocation, email validator) and the server boundary hide the most bugs. So exploratory time went there first. Automation then covers the stable, high-value contracts: successful submission and its payload, consent, validation, and single submission.

## 4. Approach

1. **Exploratory testing (60 min)** with network interception and accessibility-tree inspection → `bug-report.md`.
2. **UI automation (Playwright, TS)** for regression. Page Object Model, user-facing locators, and a **fail-closed network sandbox**: the submit is stubbed and its payload asserted; third parties are blocked; email validation and geolocation are pinned for determinism.
3. **API automation (Postman/Newman)** for server-side rules the UI can't prove (consent, validation, methods, contract, latency).
4. **Known bugs are kept visible**: their tests are marked with an unconditional `test.fail()` and an `issue` annotation. The suite stays green while the bug exists; when a fix lands the test passes unexpectedly and is reported red. That's the cue to remove the marker.

## 5. Environments and test data

- Staging only (`BASE_URL`). The production URL exists solely as a Postman environment placeholder.
- Synthetic, recognisable data as the brief requests: name **`QA Candidate – Rodrigo Huanca`** (First `QA Candidate – Rodrigo` / Last `Huanca`), `qa.candidate+<tag>-<timestamp>@<domain>`, phone `+1 303 555 0100`, ZIP `80202`.
- Geolocation pinned to **US** in UI tests. The phone's default country follows it, and the postal-code rules follow the phone's country (see BUG-08).

## 6. Entry and exit criteria

- **Entry:** staging reachable by the chosen engine (WebKit); form renders and Submit becomes enabled.
- **Exit:** all P0/P1 cases executed; automated suite green on WebKit desktop + mobile, 3 consecutive runs; every defect logged with evidence; open risks listed in the README.

## 7. Test cases

Legend: **Auto** = automated test or request ID; *(xfail)* = automated, documents an open bug.

| ID | Title | Category | Priority | Steps (short) | Expected | Auto |
|---|---|---|---|---|---|---|
| TC-01 | Page loads with all required controls visible and Submit enabled | Smoke / UI | P0 | Open `/inquire/` | Name, Last, Email, Postal, Phone, radios, consent, SMS, Submit present; Submit enabled | PW TC-01 |
| TC-02 | Valid lead submits once with the correct payload; step 2 shown | Smoke / E2E | P0 | Fill valid lead (Phone + time/days), submit | 1 POST `/submit-form/`, `form=SHORT_FORM`, every field mapped, `termsAgreement=true`, honeypot empty; "We appreciate your interest." | PW TC-02 |
| TC-03 | Empty submit blocked with per-field errors | Negative | P0 | Click Submit on an empty form | "This field is required." under 4 fields, contact-method error, no request | PW TC-03 |
| TC-04 | Malformed emails rejected | Validation | P1 | `foo@`, `foo.com`, `foo bar@example.com`, `foo@@example.com` | "Please enter a valid email address.", no request | PW TC-04 ×4 |
| TC-05 | Phone rejects letters (typed and pasted) | Validation | P1 | Type `abc303def`; paste `abcd` | Letters never kept; required/invalid error; no request | PW TC-05 |
| TC-06 | Consent unchecked blocks submission | Compliance | P0 | Valid lead without consent | No request, consent still unchecked, consent wrapper is the invalid one (`data-invalid="true"`), every other field valid | PW TC-06 |
| TC-06b | Consent error shown at field level | Compliance UX | P1 | Same as TC-06 | Inline error at the checkbox | PW TC-06b *(xfail, BUG-05)* |
| TC-07 | XSS payloads in Name never execute | Security | P0 | 3 payloads in First/Last, submit | "Name* is not an allowed value.", value kept as inert text, no dialog, no request | PW TC-07 ×3 |
| TC-08 | International phone with `+` accepted | Boundary | P2 | `+442079460958` | Shown and sent as `+44 20 7946 0958` | PW TC-08 |
| TC-09 | Postal code with a US (+1) phone: ZIP+4 accepted, non-US rejected | Boundary | P2 | `SW1A 1AA` then `80202-1234` (phone `+1 303 555 0100`) | US-format error, then success with `ZIP=80202-1234` | PW TC-09 (documents BUG-08) |
| TC-10 | Contact-method radios exclusive | UI | P1 | Text → Phone | Only Phone checked | PW TC-10/11 |
| TC-11 | Dropdowns appear for Phone with only the documented options | UI | P2 | Choose Phone, read options; choose Email | Time: Morning/Afternoon/Evening/I'm Flexible; Days: Monday-Friday/Saturday-Sunday/I'm Flexible; hidden for Email | PW TC-10/11 |
| TC-12 | SMS opt-in optional | Functional / Compliance | P1 | Valid lead, SMS unchecked | Success, `smsOptIn` empty | PW TC-12 |
| TC-13 | Keyboard-only completion | Accessibility | P1 | Tab/type/arrows/space/Enter | Logical order, honeypot never focused, Enter submits | PW TC-13 |
| TC-13b | Every control has a programmatic label | Accessibility | P1 | Label audit (placeholder doesn't count) | No unlabeled inputs | PW TC-13b *(xfail, BUG-07)* |
| TC-13b-guard | No accessibility regressions | Accessibility | P1 | axe (WCAG 2.x A/AA) + label audit | Zero axe violations; no unlabeled input other than the BUG-07 ones (`LastName`, `telephone`) | PW TC-13b-guard |
| TC-13c | Dropdowns operable by keyboard | Accessibility | P1 | Focus, Enter | List opens | PW TC-13c *(xfail, BUG-06)* |
| TC-14 | Usable at 375 px | Responsive | P2 | 375×667, complete and submit | No horizontal scroll, Submit reachable, success | PW TC-14 (`@mobile`) |
| TC-15 | Double-click sends one request | Concurrency | P1 | 2.5 s backend, double-click | "Sending…" disabled, 1 request | PW TC-15 |
| TC-16 | Honeypot blocks bots | Security | P2 | Fill `#hp-field`, submit | "Form Error 220", no request | PW TC-16 |
| TC-17 | Server rejects POST without consent | Compliance | P0 | API without `termsAgreement` | 4xx naming consent | API-04 (gated, like every API request with a lead-like body) |
| TC-18 | Max-length boundaries | Edge | P2 | Name 51 chars | "must be less than or equal to 50 characters", no request | PW TC-18 |

## 8. Traceability

| Bug | Covered by |
|---|---|
| BUG-01 geo race | Exploratory; tests wait for geolocation in `InquiryPage.goto()` (comment references the bug) |
| BUG-02 PII to prod FB endpoint | Exploratory; `/fb-events` blocked in every test run |
| BUG-05 consent error | TC-06b |
| BUG-06 dropdown keyboard | TC-13c |
| BUG-07 labels | TC-13b (+ TC-13b-guard for regressions) |
| BUG-08 postal rules | TC-09 |
| BUG-09 API 5xx | API-06, API-09, API-08 |
| BUG-13 `/validate-email/` error leakage | API-11b, API-11c |
