# Exploratory Session Notes

## 1. Charter

> Explore `/inquire/` on staging with network and accessibility inspection, to find validation gaps, compliance/privacy risks, accessibility barriers and weaknesses in the submit flow.

| | |
|---|---|
| Date / duration | 2026-11-30, ~60 min of active exploration (+ static review of the public JS bundles) |
| Environment | `https://public-site.stage.exclusiveresorts.com/inquire/`, build `c0627630-f231-44ba-a8f8-96fa625c1dfb` |
| Tooling | Playwright WebKit scripts (headless) for repeatable probes, network interception, accessibility snapshots |
| Tester location | Bolivia (relevant: the page geolocates the visitor) |

## 2. Safety rules applied

- `POST /submit-form/` and `/submit-membership-application/` were **always stubbed** (`200 {"data":{"id":999999}}`).
- Requests carrying the test email to third parties (Facebook CAPI, Braze) were **intercepted and aborted** while tracing BUG-02.
- `POST /validate-email/` (Hunter-backed) was called for real only twice (one valid-looking address, one `example.com` address), to learn its contract. After that it was stubbed.
- **Real submissions: 0.** Per the stakeholder's decision, no live leads were created. The success contract (`200 {"data":{"id"}}`) comes from the front-end source and is used in the stubs.

### Live submissions log
| # | Date/time | Channel | Email tag | Result |
|---|---|---|---|---|
| – | – | – | – | none (decision: no real leads) |

## 3. Technical map (what the form really does)

| Concern | Finding |
|---|---|
| Stack | Nuxt 3 + FormKit, `vue-tel-input` + libphonenumber, CloudFront in front |
| Submit | `POST {baseUrl}/submit-form/`, header `application/x-www-form-urlencoded`, **JSON body** `{"values":"<urlencoded>","form":"SHORT_FORM"}` |
| Success | 200 + `{data:{id}}` → the short form is replaced in place by **step 2** ("We appreciate your interest." plus the membership profile form); the URL stays `/inquire/` |
| Email check | `POST /validate-email/` body `{"email":"…"}` (text/plain) → `{"valid":true\|false}`; `example.com` → false |
| Geolocation | `GET https://ip2c.org/s` → `1;BO;BOL;Bolivia…`; it drives the phone default country **and** the postal-code rule (US → ZIP regex) |
| Anti-spam | Honeypot `MessagingPreferences` (`#hp-field`) moved off-screen → "Honeypot field activated / Form Error 220" |
| Conditional UI | Preferred Time/Days only visible when the contact method is **Phone** |
| Cookies | Banner with ACCEPT ALL / Cookie Preferences → "Confirm My Choices"; cookies `exclusive-cookie-preferences`, `exclusive-cookies` |
| Tracking on submit (after Accept All) | FB CAPI (prod endpoint) with full PII, Braze `BRAZE_short_form_submit` with email |

## 4. Session log (chronological, condensed)

| Run | What I tried | Observation | Outcome |
|---|---|---|---|
| R0 | Headless Chromium load | 403 CloudFront "Request blocked"; plain HTTP client gets 200; WebKit gets 200 | BLOCKER-01, switched to WebKit |
| R1 | Accessibility tree, labels, IDs | Last name has no label, Phone title is a div, honeypot in the a11y tree, duplicate IDs; console hydration mismatch | BUG-04, BUG-07 |
| R2 | Empty submit | Required errors on 4 fields plus contact method; focus stays on BODY; banner shown (first counted as two nodes; a recount on 2026-12-04 found one, see BUG-11) | BUG-05, BUG-11 |
| R2 | Typed `abcd303` into Phone | Letters dropped (`303`) | ✔ |
| R2 | Pasted `abcd` into Phone | Field ends empty → "This field is required" | ✔ |
| R2 | Valid lead with `example.com` | `/validate-email/` → `valid:false` → "Email is not valid." | contract learned |
| R2 | Phone `3035550100`, `+44…` | All "invalid" with real geo (BO) | led to R3/R6 |
| R2 | Dropdowns with keyboard | Enter/Space/Arrow do nothing | BUG-06 |
| R2 | Tab order | Name → Last → Email → ZIP → country → phone → radios (1 stop) → consent → SMS → Submit; honeypot skipped | ✔ |
| R2 | 375 px | No horizontal overflow | ✔ |
| R3 | Real geo (BO), typed `+12025550143` | Shown as `+591 2 025550143`, invalid | BUG-01 |
| R4 | Geo stubbed US | All formats valid (`+1 202 555 0143`, `+44 20 7946 0958`, `(202) 555-0143`) | ✔ |
| R4 | Happy path (stub) | Payload captured; step 2 shown in place | ✔ |
| R4 | No consent | Blocked, only the generic banner | BUG-05 |
| R4 | Honeypot filled | "Honeypot field activated" plus "Form Error 220", no request | ✔ / BUG-04 |
| R4 | Double click, 3 s backend | Button "SENDING…" disabled, 1 request | ✔ |
| R4 | Backend 500 (stub) | Raw `error 500 {…PII…}` shown | BUG-03 |
| R4 | Back button after success | Success happens in place, no history entry; back leaves the page | ✔ (note) |
| R5 | Names `Zoë`, `José`, `Ñuñez`, `李小龙`, `Zoe 😀`, `QA Candidate – Test`, `12345` | All accepted | ✔ i18n / BUG-10 |
| R5 | ZIP with geo US: `SW1A 1AA`, `K1A 0B1` | Rejected (US format only) | BUG-08 |
| R5 | ZIP with geo GB/BO: `-`, `a` | Accepted | BUG-08 |
| R6 | Geo response delayed 3 s, typing at t=0 | Phone value **cleared** when geo lands | BUG-01 root cause |
| R6 | Geo resolved, then typing | `+44 20 7946 0958` kept | ✔ |
| R7 | Accept All + submit, trace PII | `public.awsprod…/fb-events` (prod) gets PII **before** `/submit-form/`; Braze gets email | BUG-02 |
| API | Plain client: GET / PUT / `{}` / missing Email | 502 / 502 / 502 / 502 (400 with `Origin`) | BUG-09 |
| API | Newman | 403 CloudFront for every request | BLOCKER-01 |

## 5. Ideas not explored (time-box)

Slow-3G throttling of the whole page; real VoiceOver/NVDA pass; Firefox; step-2 form; `/submission-success/` route behaviour; the cookie-preferences dialog's own accessibility.
