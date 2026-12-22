# DPDP Mastery

A personal study aid for India's Digital Personal Data Protection Act, 2023 and the DPDP Rules, 2025.
Static HTML, CSS and JavaScript. Works offline once installed. No backend, no login, no analytics, no outside requests.

Personal study aid. Not legal advice.

## Layout
- `app/`: the app source (shell, styles, modules, service worker template, icons).
- `content/`: all study content as JSON. `content/law/` holds the verbatim Act and Rules text and commencement data.
- `tools/`: law extraction, content checks, leak check, build, and Playwright tests.
- `docs/`: the built site served by GitHub Pages. Rebuilt by `python tools/build.py`.

## Updating the law content
1. Put the new official PDF in `sources/` (not committed).
2. Update `tools/extract_law.py` or `tools/apply_amendments.py` as needed and run both.
3. Update `content/law/commencement.json`, `content/law/notes.json` and `lawCheckedOn` in `content/meta.json`.
4. Run `python tools/check_content.py`, `python tools/leak_check.py` and `python tools/build.py`, then the tests in `tools/test`.

See `VERIFICATION.md` for sources and `DECISIONS.md` for choices made.
