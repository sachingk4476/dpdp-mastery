"""Apply official corrections to content/law/*.json, keeping the as-published text.

- Rules: Corrigendum G.S.R. 892(E), 10 December 2025 (gazette 11 December 2025).
- Act: DPDP (Removal of Difficulties) Order, 2026, S.O. 5458(E), dated 5 October 2026,
  published in the Gazette on 6 October 2026, in force on publication.

Each changed item gets: text (as amended), orig (as published), amend (source note).
Run after tools/extract_law.py. Idempotent: always starts from a fresh extract.
"""
import json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
LAW = ROOT / "content" / "law"

CORR = "Corrigendum G.S.R. 892(E), 10 December 2025"
ORDER = "DPDP (Removal of Difficulties) Order, 2026, S.O. 5458(E), in force 6 October 2026"

def fix(obj, old, new, note, count=1):
    t = obj["text"]
    n = t.count(old)
    if n < count:
        raise SystemExit(f"Amendment target not found: {old!r} (found {n})")
    obj.setdefault("orig", t)
    obj["text"] = t.replace(old, new)
    obj.setdefault("amend", [])
    if note not in obj["amend"]:
        obj["amend"].append(note)

def main():
    act = json.loads((LAW / "act.json").read_text(encoding="utf-8"))
    rules = json.loads((LAW / "rules.json").read_text(encoding="utf-8"))

    sec = {s["num"]: s for s in act["sections"]}
    # s. 9(1)
    s9_1 = sec[9]["subs"][0]
    fix(s9_1, "personal data of a child or a person with disability", "personal data of a child or of a person with disability", ORDER)
    fix(sec[9], "personal data of a child or a person with disability", "personal data of a child or of a person with disability", ORDER)
    # s. 10(2)(c)(ii)
    s10_2 = sec[10]["subs"][1]
    fix(s10_2, "(ii) periodic audit; and", "(ii) periodic data audit; and", ORDER)
    fix(sec[10], "(ii) periodic audit; and", "(ii) periodic data audit; and", ORDER)

    r = {x["num"]: x for x in rules["rules"]}
    # Rule 1(3), 1(4): "of this Gazette" -> "in the Official Gazette"
    for sub in r[1]["subs"]:
        if "of this Gazette" in sub["text"]:
            fix(sub, "of publication of this Gazette", "of publication in the Official Gazette", CORR)
    fix(r[1], "of publication of this Gazette", "of publication in the Official Gazette", CORR, count=2)
    # Rule 13(5): Department -> Departments
    for sub in r[13]["subs"]:
        if "or Department of the Central Government" in sub["text"]:
            fix(sub, "or Department of the Central Government", "or Departments of the Central Government", CORR)
    fix(r[13], "or Department of the Central Government", "or Departments of the Central Government", CORR)
    # Rule 23(1): given in such -> given in such order
    for sub in r[23]["subs"]:
        if "as may be given in such." in sub["text"]:
            fix(sub, "as may be given in such.", "as may be given in such order.", CORR)
    fix(r[23], "as may be given in such.", "as may be given in such order.", CORR)

    sch = {x["num"]: x for x in rules["schedules"]}
    fix(sch[1], "everybody corporate", "every body corporate", CORR)
    fix(sch[1], "(18 or 2013)", "(18 of 2013)", CORR)
    # Fourth Schedule note: "." after the advertisement definition -> ";" and re-letter (a) to (g)
    t4 = sch[4]["text"]
    i = t4.index("Note: In this Schedule")
    note = t4[i:]
    new_note = note.replace("(35 of 2019). (a) “allied", "(35 of 2019); (b) “allied", 1)
    if new_note == note:
        raise SystemExit("Fourth Schedule note anchor not found")
    for old, new in [("; (b) “clinical", "; (c) “clinical"), ("; (c) “educational", "; (d) “educational"),
                     ("; (d) “healthcare", "; (e) “healthcare"), ("; (e) “health services", "; (f) “health services"),
                     ("; and (f) “mental", "; and (g) “mental")]:
        if old not in new_note:
            raise SystemExit("Fourth Schedule re-lettering anchor not found: " + old)
        new_note = new_note.replace(old, new, 1)
    sch[4].setdefault("orig", t4)
    sch[4]["text"] = t4[:i] + new_note
    sch[4]["amend"] = [CORR]

    act["amendedBy"] = [ORDER]
    rules["amendedBy"] = [CORR]
    (LAW / "act.json").write_text(json.dumps(act, ensure_ascii=False, indent=1), encoding="utf-8")
    (LAW / "rules.json").write_text(json.dumps(rules, ensure_ascii=False, indent=1), encoding="utf-8")
    print("Amendments applied.")

if __name__ == "__main__":
    main()
