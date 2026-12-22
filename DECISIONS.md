# DECISIONS — choices made where the brief was silent

| # | Topic | Decision | Why |
|---|---|---|---|
| 1 | Commencement dates | 13 November 2025, 13 November 2026, 13 May 2027 | Gazette date printed on the instrument; PIB confirms. See VERIFICATION.md §3. |
| 2 | Schedules' commencement | Each Rules schedule starts with the rule that applies it; the Act Schedule starts with s. 33 (Phase 3) | Rule 1 and G.S.R. 843(E) do not list schedules. Tagged Interpretation in the app. |
| 3 | Clause text shown | As amended by G.S.R. 892(E) and S.O. 5458(E); "As published" text one tap away | Learner must know the law as it stands, and that it changed. |
| 4 | Citation IDs | Dotted IDs in content (`s8.6`, `s2.t`, `r7.2.b`, `rsch3`, `asch`), displayed as "s. 8(6)", "s. 2(t)", "Rule 7(2)(b)", "Third Schedule (Rules)", "Schedule (Act)" | One machine-checkable format. |
| 5 | Repository layout | App source in `app/`, content in `content/`, built site in `docs/` (GitHub Pages: branch `main`, folder `/docs`) | Pages serves only `docs/`; the build copies an explicit file list. `docs/` doubles as the Netlify Drop folder. |
| 6 | .gitignore | Allow-list: everything ignored except named public paths | Prevents `deliverables/`, `private/`, the brief and node_modules from ever being committed. |
| 7 | The brief itself | Not committed or published | Contains personal context. |
| 8 | Day status | `status: "ready"` in each day file; a missing or not-ready day shows "Being prepared" | Supports publish-in-order. |
| 9 | Spaced repetition | Again → back in this session and due today; Hard → due today (+10 min); Good → next interval in the ladder 1, 2, 4, 8 days | Brief: wrong same day, right after 1, 2, then 4 days. Ladder continues at 8 days after Day 12 for revision mode. |
| 10 | Pass mark | 80% for every quiz and test | Brief. |
| 11 | Readiness formulas | Shown on the Readiness screen; weights fixed in `app/js/readiness.js` | Brief: show how each score is calculated. |
| 12 | Pre-start date (before 23 Dec 2026) | Today shows the diagnostic and Day 1 as "Starts 23 December 2026"; all content still open | Brief: never lock content. |
| 13 | Revision mode (after 3 Jan 2027) | 15 minutes: due flashcards (up to 8 min) + 5 questions from the weakest topic + one boardroom question | Brief: "Today" switches to a 15-minute revision mode. |
| 14 | Law revision from Day 8 | A 10-minute dynamic block built from the five weakest law topics | Brief. |
| 15 | Dictation | Plain `<textarea>` with `autocomplete="off"`, `autocapitalize="sentences"`, `spellcheck="true"` | Device dictation works with native text fields. |
| 16 | Fonts | System font stack only | No outside requests; no bundled font files needed. |
| 17 | Private pack format | JSON envelope `{format, v, kdf:{name:"PBKDF2", hash:"SHA-256", iterations:600000, salt}, cipher:{name:"AES-GCM", iv}, data}` with base64 fields | Standard Web Crypto on both laptop (Node) and device. |
| 18 | Private pack passphrase prompt | Asked once per app launch (cold start); decrypted content kept only in memory | Brief. |
| 19 | Test harness | Playwright installed locally under `tools/test/` (not committed) | Brief section 9. |
| 20 | Composio web search | Used for official-source discovery only; documents then downloaded from official domains | User's preferred tool. |
| 21 | Deliverable files | User confirmed (22 Dec 2026) that the files in `deliverables/` are not client confidential and may be used. They are still treated as private: never committed, published or quoted in public content. Client names that appear in file names are not repeated in any output. | Brief section 11 rules 3–6 still apply. |
| 22 | Day 7 law mock and the 10–20 minute block rule | The 50-question mock is split into three timed blocks on Day 7 (17, 17 and 16 questions; tests `mock-1`, `mock-2`, `mock-3`) and is also offered as one 50-question test (`mock`) under Tests | Blocks must be 10–20 minutes; a single 50-minute block would break that rule. |
| 23 | Day 7 Go deeper | Weak-area repair (revision block on the five weakest topics), two mixed scenarios and due flashcards; the other three Day 7 scenarios sit under Practise, Scenarios | Keeps the 60-minute total while making all six mixed scenarios available. |
| 24 | GDPR comparison | GDPR points are labelled "Background on GDPR (not from this app's sources)" and tagged Interpretation; every DPDP side carries a citation | GDPR text is not among the verified sources. |
| 25 | Sector instruments not confirmed in detail | SEBI CSCRF (2024) and RBI Digital Lending Directions (2025) are cited by title and date only; RBI and SEBI incident timelines and data-location rules are not stated | Accuracy rule: cite sector instruments only if confirmed from an official page. |
| 26 | Part B public layer | All 18 deliverable lessons, 22 review labs, 2 final-test labs, 3 consistency drills, 3 build-order drills and 156 Part B cards are written from the Act, the Rules and general professional practice, with fictional organisations. Nothing in `deliverables/` was opened to write them. | Brief section 11, rule 4: public content must not draw on the files. |
| 27 | Lab count | 3 labs each for the gap report and application assessment plus 1 for each of the other 16 deliverables (22), plus 2 separate final-test drafts (24 in all). Final-test labs are hidden from the lab list and the deliverable lessons until the final test. | Brief section 11, step 4, and section 5 (final test: two new drafts). |
| 28 | Lab scoring | Per planted error: weight Critical 3, Major 2, Minor 1; full credit for the right severity, 75% one step off, 50% two steps off; minus 1 point per false alarm; floor 0. Every sentence or table cell is tappable, so untouched correct text is part of the test. | Rewards finding the serious errors and penalises marking everything. |
| 29 | Final test score | Half the average of the two draft scores, half the 20-question score; pass mark 80%. | Brief section 5: two drafts plus 20 questions, pass mark 80%. |
| 30 | Day 11 scope | The core path covers the seven deliverables named for Day 11 (what, why, defects); labs and the breach build-order drill are in Go deeper; security safeguards and training are in the library. | Fits seven deliverables into 90 minutes with 10-minute blocks and the 10-minute law revision. |
| 31 | Day 12 final test blocks | Two 15-minute lab blocks and a 20-minute question block, each within the 10–20 minute rule. | Block-length rule. |
| 32 | Samples in `deliverables/` | All 8 files held back under section 11, rule 2: each still contains a client name, and 3 also contain personal contact details. Locations are recorded in the git-ignored `private/exclusions.json`. The private pack contains only a status note until redacted samples are added. | Rule 2: stop using any file in which a client name or a person's details are found. |
| 33 | Pack builder | `tools/build_private_pack.mjs` uses Node's built-in Web Crypto: AES-256-GCM, a 16-byte random salt, a 12-byte random nonce and PBKDF2-SHA-256 with 600,000 iterations. The passphrase is typed with echo off, entered twice, at least 14 characters, and never stored. `--passphrase-stdin` exists for automated tests only. | Section 11, rule 5. |
| 34 | Read-only pack checks | `hasPack()` and `packInfo()` no longer open (and so create) the IndexedDB store, so "Remove private pack" leaves nothing behind. | Found by the pack test. |
| 35 | Leak check scope | The leak check skips git-ignored files, which can never be published, and treats verbatim Act/Rules wording as non-private. | Avoids false hits from stale ignored files and from statutory text. |
