# 15-minute Walkthrough Script

| Time | Segment | What to show |
|---|---|---|
| 0:00–2:00 | **Context and approach** | Lead form = top of the funnel. Risk-based plan: lost or corrupted leads, consent, PII, accessibility. Safety first: zero real leads, fail-closed network guard. (`docs/test-plan.md` §3) |
| 2:00–5:00 | **Most interesting bug: BUG-01 geolocation race** | Explain: `ip2c.org` resolves ~3 s after load and the phone widget applies the visitor's country, wiping or rewriting what was typed (`+1 202…` → `+591 2 025550143`). Show the source evidence and note that the tests had to wait for the lookup too (comment in `InquiryPage.goto()`). Then BUG-02: PII posted to the **production** FB-events endpoint from staging, before the submit. Then BUG-04: the honeypot is announced to screen readers. |
| 5:00–9:00 | **Live demo** | `npm run test:smoke` (headed: `npx playwright test --grep @smoke --project=webkit --headed`). Open `npm run report`, show the TC-02 payload assertions and `utils/network.ts` (stub, guard, third-party block). Show tags and the `test.fail()` markers for known bugs. |
| 9:00–11:00 | **Intentional failure** | In `playwright/pages/InquiryPage.ts` change `name: 'Email*'` to `name: 'E-mail*'`. Run `npx playwright test -g "TC-02" --project=webkit`. Show the readable locator error, screenshot and video, then the trace (`npx playwright show-trace test-results/**/trace.zip` after `--trace on`). Revert the change. |
| 11:00–13:00 | **API** | `npx newman run postman/collection.json -e postman/environment.json`. Show the gated requests that skip themselves (API-01/04/05) and the explicit WAF assertion. Walk through `docs/api-findings.md`: 502 instead of 405/4xx, Content-Type mismatch, what I'd ask for (allow-list, QA header, sandbox handler). |
| 13:00–15:00 | **CI, limitations, next steps** | `.github/workflows/playwright.yml`: smoke on PR, nightly regression, opt-in Chromium and API jobs. Limitations and the "another day" list from the README. Questions. |

## Likely questions (prepared answers)
- **Why WebKit only?** The WAF returns 403 to `HeadlessChrome`. Spoofing the UA would mean evading a bot rule, so I asked for it to be treated as a blocker. The Chromium project is ready behind `RUN_CHROMIUM=true`.
- **Why stub geolocation and email validation?** Both change behaviour (default phone country, ZIP rules, "Email is not valid"), depend on third parties and the runner's location, and the validator spends the client's quota.
- **How do you know the payload is right?** The stub decodes the double encoding (JSON → URL-encoded) and asserts every field, including the honeypot being empty and `termsAgreement=true`.
- **Why `test.fail()`?** It keeps known bugs visible and executable without making the pipeline red. Once a fix ships, the test flips and tells us to remove the marker.
