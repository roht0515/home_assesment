# Progress tracker

> Read `docs/IMPLEMENTATION_PLAN.md` first. Legend: `[ ]` todo · `[~]` in progress · `[x]` done · `[!]` blocked (explain).
> **Push policy:** local commits only. Push to `roht0515/home_assesment` happens once, at the end, **only after the user explicitly approves** (plan §0 rule 10).

## F0 Scaffolding
- [x] package.json, tsconfig, eslint/prettier, .env.example, .gitignore, .nvmrc, .editorconfig
- [x] docs skeleton + this tracker; plan copied to docs/
- [x] Local git identity set (name `roht0515`, **temporary** email `roht0515@users.noreply.github.com`). The user gives the real email at the end → rewrite author before push.
- [x] npm dependencies + Playwright browsers (webkit, chromium) installed

## F1 Exploratory
- [x] Session executed: docs/exploratory-session-notes.md (scripted WebKit probes R0–R7)
- [x] Request captured (stubbed, no real lead). Decision: **0 real submissions** (user)
- [x] Cookie banner mechanism, `/validate-email/` contract and `ip2c.org` geolocation identified
- [!] Chromium headless and Newman blocked by the CloudFront WAF → BLOCKER-01 (user decision: document, keep Chromium opt-in, no UA spoofing)

## F2 Bug report
- [x] docs/bug-report.md (12 bugs + 1 blocker, evidence in docs/evidence/)

## F3 Test plan
- [x] docs/test-plan.md (scope, risks, 21 cases, traceability)

## F4 Playwright framework
- [x] playwright.config.ts (webkit, mobile-webkit, chromium opt-in via RUN_CHROMIUM)
- [x] pages/InquiryPage.ts + components (PhoneInput, CustomSelect, ConsentBanner)
- [x] utils/network.ts (submit stub, fail-closed guard, 3rd-party block, email-validation and geo stubs), utils/payload.ts
- [x] fixtures/inquiry.fixtures.ts, fixtures/test-data.ts

## F5 Playwright specs
- [x] 24 tests (incl. 3 `test.fail()` for open bugs) across 4 spec files
- [x] Green on webkit + mobile-webkit; 3× repeat run

## F6 API
- [x] postman/collection.json (API-01..11; API-01/04/05 gated by allowLiveLead), environment.json, environment.production.json
- [x] Newman executed: 403 WAF documented in docs/api-findings.md

## F7 CI
- [x] .github/workflows/playwright.yml

## F8 Wrap-up
- [x] README.md, docs/walkthrough-script.md
- [ ] Ask the user for the real commit email → `git config --local user.email <email>` → `git rebase -r --root --exec "git commit --amend --no-edit --reset-author"` (only the commits after the initial one if preferred: `git rebase -r origin/main --exec ...`)
- [ ] ASK THE USER for push approval (show `git log --oneline origin/main..HEAD` + summary). DO NOT push automatically.
- [ ] After explicit approval: verify identity roht0515 → `git push origin main`

## Live submissions log (max 6)
| # | Date/time | Channel | Email tag | Result |
|---|---|---|---|---|
| – | – | – | – | none (user decision) |

## Session log
| Date | Agent | Done | Next |
|---|---|---|---|
| 2026-11-30 | Antigravity | Plan, F0–F8 deliverables, local commits | User: real email + push approval |
