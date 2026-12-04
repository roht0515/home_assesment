# API Findings — `/submit-form/` and `/validate-email/`

## 1. Captured contract (from the browser)

```http
POST https://public-site.stage.exclusiveresorts.com/submit-form/
Content-Type: application/x-www-form-urlencoded      <- header says form-encoded...
Origin: https://public-site.stage.exclusiveresorts.com

{"values":"Email=qa.candidate%2Bexplore%40gmail.com&Phone=%2B1+202+555+0143&FirstName=QA+Candidate&LastName=Candidate&ZIP=80202&termsAgreement=true&FBID=<uuid>&GCLID=&msclkid=&C_SFDCLastCampaignID=&C_Page_URL=https%3A%2F%2Fpublic-site.stage.exclusiveresorts.com%2Finquire%2F&smsOptIn=&preferredTime=Evening&preferredDays=&preferredContactType=Phone&Braze_Campaign_ID=&Referrer_URL=","form":"SHORT_FORM"}
                                                     <- ...but the body is JSON wrapping a url-encoded string
```

Expected success (from the front-end code): `200 {"data":{"id":<pardotId>}}`. The front-end treats any other status as an error.

Error body: **not observed**. The only error I received with a lead-like body was a 400 that I recorded as empty (see the caveat under the table in §2). The `{statusCode, message}` shape asserted by API-08 is a **proposal** for the contract, not something the server returned.

> The request above was captured with the submit **stubbed** in the browser. Per the stakeholder's decision, no real lead was sent, so the real 200 response is **unverified**.

`/validate-email/`: `POST` with body `{"email":"..."}` (`text/plain;charset=UTF-8`) returns `200 {"valid":true|false}`.

## 2. What I tried and what I saw

| Client | Request | Status | Notes |
|---|---|---|---|
| Newman (`PostmanRuntime/7.x`) | Every request in the collection | **403** | CloudFront HTML "Request blocked" (WAF rule on the client signature). Same for `/validate-email/`. |
| Headless Chromium (`HeadlessChrome`) | Page load | **403** | Same WAF page. |
| PowerShell `Invoke-WebRequest` (default UA) | `GET /submit-form/` | **502** | Body recorded as empty (unverified, see caveat below), `X-Cache: Error from cloudfront`. Expected 405. |
| same | `PUT /submit-form/` `{}` | **502** | Expected 405. |
| same | `POST` `{}` (application/json) | **502** | Expected 400. |
| same | `POST` valid shape, **no Email**, no `Origin` | **502** | Expected 400. |
| same + `Origin`/`Referer` headers | `POST` valid shape, **no Email** | **400** | Body recorded as empty (no field-level error), see the caveat below. |
| same | `POST /validate-email/` `{"email":"foo@"}` | **200** | `{"valid":false}` ✔ |
| Playwright WebKit (`fetch` on staging page) | `GET /validate-email/` | **200** | `{"valid":false,"error":"SyntaxError: \"undefined\" is not valid JSON"}` (leaks JS exception; expected 405, see BUG-13). |
| same | `POST /validate-email/` `{}` | **200** | `{"valid":false,"error":"TypeError: Cannot read properties of undefined (reading 'endsWith')"}` (leaks JS exception & implementation detail, see BUG-13). |
| same | `POST /validate-email/` `not-json` | **200** | `{"valid":false,"error":"SyntaxError: Unexpected token 'o', \"not-json\" is not valid JSON"}` (BUG-13). |
| same | `POST /validate-email/` `{"email":""}` | **200** | `{"valid":false}` ✔ |

> **Caveat on the "empty body" rows.** Windows PowerShell's `Invoke-WebRequest` throws on 4xx/5xx, and the body is then only available from the exception's response stream. I did not read that stream, so "empty body" for the 400 (and the 502s) is **not verified**. A re-check on 2026-12-04 with `curl.exe -i` (which prints the body regardless of status) was answered with a CloudFront **403 "Request blocked"** for every request, including `GET /submit-form/` and `/validate-email/`. The WAF now blocks that client too, and I did not try to get around it. The body question stays open until the WAF allow-list is in place.

I sent manually only requests without a valid email, on the assumption that they could not create a lead. **That assumption is not verified**: the request without Email still carried a name, phone, postal code and consent. The collection now treats every request with a lead-like body as lead-creating. API-01, 02, 03, 04, 05, 07, 08 and 10 are behind a two-key gate: they target `liveLeadUrl` (default `http://gated.invalid/`, unroutable) and their assertions only run with `allowLiveLead=true`. Only API-06 (GET), API-09 (`{}`) and API-11/11b/11c (`/validate-email/`) run by default.

> Transparency note: in two early Newman runs, before the gate was hardened, API-01, API-04 and API-05 reached `/submit-form/`. API-02, 03, 07, 08 and 10 were not gated until this revision, so every Newman run before it also sent them to `/submit-form/` (API-07 repeats its request up to ten times per run). Newman got 403 from CloudFront for every request (first row of the table above), so none of them reached the form handler and no lead was created.

## 3. Conclusions

1. **Bot protection blocks Postman/Newman** against staging (BLOCKER-01). The collection's assertions are written against the intended contract (API-08's error shape is explicitly a proposal); today the ungated requests fail on the global "not blocked by CloudFront WAF" check, which says so explicitly.
2. **Error handling at the edge is not RESTful (BUG-09):** client errors and unsupported methods come back as **502** (body not verified, see the caveat in §2), never 405/422 or a JSON error.
3. **Content-Type mismatch:** the front-end declares `application/x-www-form-urlencoded` but sends JSON. That's a hygiene issue and a source of fragility for proxies and WAF body inspection.
4. **Server-side consent enforcement (API-04) is untested.** It is the single most important open question, because it's a legal requirement. It can't be checked without creating a lead.
5. **`/validate-email/` accepts `GET` and leaks raw JS exceptions in HTTP 200 responses (BUG-13):** sending `GET`, `{}`, or non-JSON returns `200` with `{"valid":false,"error":"SyntaxError: ..."}` or `"TypeError: Cannot read properties of undefined (reading 'endsWith')"`. Captured in `API-11b` and `API-11c`, and the global leak check now also matches `SyntaxError|TypeError|ReferenceError`.

## 4. What I'd do in a real engagement

- Ask for **one** of the following: (a) a WAF allow-list for the CI egress IPs, (b) a secret QA header honoured by the WAF rule (stored in CI secrets), or (c) a QA/sandbox Pardot form handler where test leads are discarded. Then flip `allowLiveLead=true` in a dedicated environment file.
- Agree on a written **API contract** (OpenAPI) for `/submit-form/`: 4xx codes, a JSON error schema with field errors, 405 with `Allow`. API-08 already encodes the shape I would propose (`{statusCode, message}`); once a contract is agreed, replace the proposal with the agreed schema and keep it as a contract test (or Pact).
- Run the gated requests (API-01/02/03/04/05/07/08/10) once against the sandbox handler to close TC-17 and to learn whether a request without a valid email really stops before the CRM.
- Fix `/validate-email/` to return `405` for `GET` and `400` (without raw exception strings) for missing/invalid JSON (BUG-13), then verify with `API-11/11b/11c` once Newman is allow-listed.
- Alternative runner: Playwright `APIRequestContext` from the same CI job, reusing the browser's `storageState`, as long as the WAF allows the runner.

## 5. How to run

```bash
# whole collection (gated requests skip themselves; only API-06, API-09 and API-11/11b/11c are sent)
npx newman run postman/collection.json -e postman/environment.json

# with an HTML report in newman/report.html
npm run api:test

# production: switch ONE variable (baseUrl) via the second environment file. Never without written approval.
npx newman run postman/collection.json -e postman/environment.production.json
```
