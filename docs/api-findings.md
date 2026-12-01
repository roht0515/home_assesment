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

> The request above was captured with the submit **stubbed** in the browser. Per the stakeholder's decision, no real lead was sent, so the real 200 response is **unverified**.

`/validate-email/`: `POST` with body `{"email":"..."}` (`text/plain;charset=UTF-8`) returns `200 {"valid":true|false}`.

## 2. What I tried and what I saw

| Client | Request | Status | Notes |
|---|---|---|---|
| Newman (`PostmanRuntime/7.x`) | Every request in the collection | **403** | CloudFront HTML "Request blocked" (WAF rule on the client signature). Same for `/validate-email/`. |
| Headless Chromium (`HeadlessChrome`) | Page load | **403** | Same WAF page. |
| PowerShell `Invoke-WebRequest` (default UA) | `GET /submit-form/` | **502** | Empty body, `X-Cache: Error from cloudfront`. Expected 405. |
| same | `PUT /submit-form/` `{}` | **502** | Expected 405. |
| same | `POST` `{}` (application/json) | **502** | Expected 400. |
| same | `POST` valid shape, **no Email**, no `Origin` | **502** | Expected 400. |
| same + `Origin`/`Referer` headers | `POST` valid shape, **no Email** | **400** | Empty body (no field-level error). |
| same | `POST /validate-email/` `{"email":"foo@"}` | **200** | `{"valid":false}` ✔ |

Only requests that **cannot create a lead** (no valid email) were sent. API-01, API-04 and API-05 are behind a two-key gate: they target `liveLeadUrl` (default `http://gated.invalid/`, unroutable) and their assertions only run with `allowLiveLead=true`.

> Transparency note: in two early Newman runs, before the gate was hardened, these three requests reached `/submit-form/`. CloudFront rejected all of them with 403, so no lead was created.

## 3. Conclusions

1. **Bot protection blocks Postman/Newman** against staging (BLOCKER-01). The collection's assertions are written against the intended contract; today they fail on the global "not blocked by CloudFront WAF" check, which says so explicitly.
2. **Error handling at the edge is not RESTful (BUG-09):** client errors and unsupported methods come back as **502** with empty bodies, never 405/422 or a JSON error.
3. **Content-Type mismatch:** the front-end declares `application/x-www-form-urlencoded` but sends JSON. That's a hygiene issue and a source of fragility for proxies and WAF body inspection.
4. **Server-side consent enforcement (API-04) is untested.** It is the single most important open question, because it's a legal requirement. It can't be checked without creating a lead.

## 4. What I'd do in a real engagement

- Ask for **one** of the following: (a) a WAF allow-list for the CI egress IPs, (b) a secret QA header honoured by the WAF rule (stored in CI secrets), or (c) a QA/sandbox Pardot form handler where test leads are discarded. Then flip `allowLiveLead=true` in a dedicated environment file.
- Agree on a written **API contract** (OpenAPI) for `/submit-form/`: 4xx codes, a JSON error schema with field errors, 405 with `Allow`. Then keep API-08 as a contract test (or Pact).
- Run API-01/04/05 once against the sandbox handler to close TC-17.
- Alternative runner: Playwright `APIRequestContext` from the same CI job, reusing the browser's `storageState`, as long as the WAF allows the runner.

## 5. How to run

```bash
# whole collection (gated requests skip themselves)
npx newman run postman/collection.json -e postman/environment.json

# with an HTML report in newman/report.html
npm run api:test

# production: switch ONE variable (baseUrl) via the second environment file. Never without written approval.
npx newman run postman/collection.json -e postman/environment.production.json
```
