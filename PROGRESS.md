# PROGRESS — DPDP Mastery build

Resume rule: read this file, start at the first unchecked step. Do not repeat checked steps.
User reply (22 Dec 2026): all files in `deliverables/` may be used (user states they are based on public data); GitHub public repo and Pages approved; downloads approved.

## Stage 0 — Setup and section 0 message — DONE
- [x] Section 0 message sent and answered.

## Stage 1 — Sources, extraction, verification — DONE
- [x] Act, Rules, Corrigendum, Commencement notification found in `sources/`; Removal of Difficulties Order 2026 downloaded from meity.gov.in
- [x] `tools/extract_law.py` → `content/law/act.json`, `content/law/rules.json`, `sources/text/*`
- [x] `tools/apply_amendments.py` (run after extract) applies G.S.R. 892(E) and S.O. 5458(E)
- [x] `content/law/commencement.json`
- [x] `VERIFICATION.md`, `DECISIONS.md`
- [x] git init (allow-list .gitignore), identity set locally (Sachin / sachingk4476@users.noreply.github.com)
- [x] Playwright installed under `tools/test/` (chromium downloaded)

## Stage 2 — App shell + Days 1–2, test, publish
- [x] app shell complete (all practice types, labs, readiness, settings, summary, private pack code)
- [x] content: day01.json, day02.json; banks law-d1.json, law-d2.json, tests.json (diag, q-d1, q-d2), common.json (24 mistakes, 14 boardroom: 2 per role)
- [x] tools/check_content.py (0 errors), tools/leak_check.py (terms in private/leak-terms.txt, git-ignored), tools/build.py
- [x] tools/test/smoke.mjs (routes, console, outside requests) and tools/test/flows.mjs (lesson, quiz, cards, scenario, reload, backup/restore) pass at 390 and 1440
- [x] committed, repo sachingk4476/dpdp-mastery created (public), pushed, Pages enabled (main /docs). Live: https://sachingk4476.github.io/dpdp-mastery/ (HTTP 200)

Test commands: serve `docs/` with `python -m http.server 8765 --bind 127.0.0.1` from inside docs/, then in tools/test: `WIDTHS=390,1440 node smoke.mjs --shots` and `node flows.mjs`.
Before every commit: `python tools/check_content.py && python tools/leak_check.py && python tools/build.py`.

## Stage 3 — Days 3–7, law mock, one-page summary, test, publish
- [x] Day 3 (day03.json, law-d3.json, q-d3)
- [x] Day 4 (day04.json, law-d4.json, q-d4)
- [ ] Day 5 rights, children, SDFs (day05.json, law-d5.json, q-d5)
- [ ] Day 6 transfers, exemptions, sector, GDPR (day06.json, law-d6.json, q-d6)
- [ ] Day 7 boardroom and mock (day07.json, law-d7.json: 6+ scenarios, mock 50 Qs set 'mock', boardroom to 40+)
- [ ] totals: cards ≥150, drills ≥100; summary bank (content/banks/summary.json)
- [ ] check, leak check, build, smoke + flows, commit, push
## Stage 4 — Days 8–12, deliverable library, labs, test, publish
## Stage 5 — Private content from deliverables/ (confirmed) → private/ ; pack tool; ADD-PRIVATE-CONTENT.md
## Stage 6 — Section 9 checks (scripts, subagent review, Playwright at 4 widths, offline, schedule dates, leak search)
## Stage 7 — Final message

## Leftover files to delete manually (deletion is blocked in this environment)
- none yet
