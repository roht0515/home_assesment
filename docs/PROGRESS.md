# Progress tracker

> Read `docs/IMPLEMENTATION_PLAN.md` first. Legend: `[ ]` todo · `[~]` in progress · `[x]` done · `[!]` blocked (explain).
> **Push policy:** local commits only. Push to `roht0515/home_assesment` happens once, at the end, **only after the user explicitly approves** (plan §0 rule 10).

## F0 Scaffolding
- [x] package.json, tsconfig, eslint/prettier, .env.example, .gitignore, .nvmrc, .editorconfig
- [x] docs skeleton + this tracker; plan copied to docs/
- [x] Local git identity set (name `roht0515`, **temporary** email `roht0515@users.noreply.github.com`) — user will provide the real email at the end → rewrite author before push (see plan §13)
- [~] npm dependencies + Playwright browsers installed

## F1 Exploratory
- [ ] Session executed (checklist §5.2) — notes in docs/exploratory-session-notes.md
- [ ] Submit request captured & sanitized (docs/evidence/submit-form-request.txt)
- [ ] Cookie banner mechanism + hunter endpoint identified

## F2 Bug report
- [ ] docs/bug-report.md

## F3 Test plan
- [ ] docs/test-plan.md

## F4 Playwright framework
- [ ] playwright.config.ts
- [ ] pages/InquiryPage.ts + components
- [ ] utils/network.ts (stub + guard + 3rd-party block), utils/payload.ts
- [ ] fixtures/inquiry.fixtures.ts, fixtures/test-data.ts

## F5 Playwright specs
- [ ] PW-01 … PW-06 (mandatory)
- [ ] PW-07 … PW-12 (target)
- [ ] 3 consecutive green runs chromium+webkit

## F6 API
- [ ] postman/collection.json, environment.json, environment.production.json
- [ ] Newman run (Negative+Contract) OK; docs/api-findings.md

## F7 CI
- [ ] .github/workflows/playwright.yml

## F8 Wrap-up
- [ ] README.md, docs/walkthrough-script.md, final DoD check
- [ ] Ask user for real commit email → rewrite author on local commits (`git rebase -r --root --exec "git commit --amend --no-edit --reset-author"` after updating local user.email)
- [ ] ASK USER for push approval (show git log origin/main..HEAD + summary) — DO NOT push automatically
- [ ] After explicit approval: verify identity roht0515 → git push origin main

## Live submissions log (max 6)
| # | Date/time | Channel (manual/Postman) | Email tag | Result |
|---|---|---|---|---|

## Session log
| Date | Agent | Done | Next |
|---|---|---|---|
| 2026-11-30 | Antigravity | Plan written; F0 scaffolding | F1 exploratory |
