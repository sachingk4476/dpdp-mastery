"""Extract the DPDP Act 2023 and DPDP Rules 2025 from the official PDFs in sources/
into clean English text (sources/text/) and structured JSON (content/law/).

Verbatim policy: words, punctuation and quotation marks are kept exactly as in the
gazette text. Only line breaks, page headers, page numbers, marginal headings and
marginal Act citations are removed; whitespace is normalised to single spaces.
"""
import json, re, sys, pathlib
import fitz

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "sources"
OUT_TXT = SRC / "text"
OUT_JSON = ROOT / "content" / "law"
OUT_TXT.mkdir(parents=True, exist_ok=True)
OUT_JSON.mkdir(parents=True, exist_ok=True)

ACT_PDF = SRC / "2bf1f0e9f04e6fb4f8fef35e82c42aa5.pdf"
RULES_PDF = SRC / "DPDP_Rules_2025_English_only.pdf"

def norm(s):
    s = s.replace("­", "").replace("�", "")
    s = re.sub(r"[ \t\r\n ]+", " ", s)
    return s.strip()

# ---------------------------------------------------------------- Act
def act_blocks():
    d = fitz.open(ACT_PDF)
    body, margins = [], []
    started = False
    start_y = None
    ended = False
    for pn, p in enumerate(d):
        for b in p.get_text("blocks", sort=False):
            x0, y0, x1, y1, t = b[:5]
            t = t.strip()
            if not t:
                continue
            if y0 < 88 and ("GAZETTE OF INDIA" in t or t.startswith("SEC.")):
                continue  # running header
            if y0 > 770:
                continue  # footer / printer line
            if x0 < 108 or x0 > 482:
                margins.append((pn, y0, t))
                continue
            if not started:
                if t.startswith("THE DIGITAL PERSONAL DATA PROTECTION ACT"):
                    started = True
                    start_y = y0
                else:
                    continue
            if pn == 0 and y0 < start_y:
                continue  # page-1 gazette masthead printed later in the content stream
            if t.startswith("THE SCHEDULE"):
                ended = True
            if ended:
                continue  # Schedule table is captured separately (ACT_SCHEDULE)
            body.append((pn, y0, x0, t))
    return body, margins

ACT_SCHEDULE = {"title": "THE SCHEDULE [See section 33 (1)]", "rows": [
 {"n": 1, "breach": "Breach in observing the obligation of Data Fiduciary to take reasonable security safeguards to prevent personal data breach under sub-section (5) of section 8.", "penalty": "May extend to two hundred and fifty crore rupees.", "crore": 250},
 {"n": 2, "breach": "Breach in observing the obligation to give the Board or affected Data Principal notice of a personal data breach under sub-section (6) of section 8.", "penalty": "May extend to two hundred crore rupees.", "crore": 200},
 {"n": 3, "breach": "Breach in observance of additional obligations in relation to children under section 9.", "penalty": "May extend to two hundred crore rupees.", "crore": 200},
 {"n": 4, "breach": "Breach in observance of additional obligations of Significant Data Fiduciary under section 10.", "penalty": "May extend to one hundred and fifty crore rupees.", "crore": 150},
 {"n": 5, "breach": "Breach in observance of the duties under section 15.", "penalty": "May extend to ten thousand rupees.", "crore": 0.0001},
 {"n": 6, "breach": "Breach of any term of voluntary undertaking accepted by the Board under section 32.", "penalty": "Up to the extent applicable for the breach in respect of which the proceedings under section 28 were instituted.", "crore": None},
 {"n": 7, "breach": "Breach of any other provision of this Act or the rules made thereunder.", "penalty": "May extend to fifty crore rupees.", "crore": 50}]}

ACT_CITE = re.compile(r"^\d+ of \d{4}\.?$")

def build_act():
    body, margins = act_blocks()
    text_lines = [norm(t) for _, _, _, t in body]
    full = "\n".join(text_lines)
    (OUT_TXT / "act_english.txt").write_text(full, encoding="utf-8")

    headings = []
    for pn, y0, t in margins:
        t2 = norm(t)
        if ACT_CITE.match(t2) or re.match(r"^\d+ of \d{4}\.? \d+ of \d{4}\.?$", t2):
            continue
        headings.append(t2)

    # Split into sections. A section starts with a block like "12. (1) ..." or "12. Text".
    sections, chapters = [], []
    cur = None
    chapter = None
    schedule_mode = False
    pending_chapter = None
    for line in text_lines:
        m_ch = re.match(r"^CHAPTER ([IVX]+)\b ?(.*)$", line)
        if m_ch and not schedule_mode:
            pending_chapter = {"num": m_ch.group(1), "title": m_ch.group(2).strip()}
            chapters.append(pending_chapter)
            chapter = pending_chapter
            continue
        if pending_chapter is not None and not pending_chapter["title"] and line.isupper() and len(line) < 80:
            pending_chapter["title"] = line
            continue
        if line.startswith("THE SCHEDULE"):
            schedule_mode = True
            cur = {"num": "Schedule", "chapter": None, "text": [line]}
            sections.append(cur)
            continue
        m = re.match(r"^(\d{1,2})\. (.*)$", line)
        if m and not schedule_mode:
            n = int(m.group(1))
            expected = (sections[-1]["num"] + 1) if sections and isinstance(sections[-1]["num"], int) else 1
            if n == expected:
                cur = {"num": n, "chapter": chapter["num"] if chapter else None, "text": [line]}
                sections.append(cur)
                pending_chapter = None
                continue
        if cur is not None:
            cur["text"].append(line)
        pending_chapter = None if line and pending_chapter and pending_chapter["title"] else pending_chapter

    return sections, chapters, headings, full

SUB = re.compile(r"(?:(?<=^)|(?<=\s)|(?<=—)|(?<=–))\((\d{1,2})\)\s")

def split_subsections(num, text):
    """Return list of (sub_id, text). sub_id '' means whole section with no sub-sections."""
    body = re.sub(r"^%d\.\s*" % num, "", text, count=1)
    parts = []
    # find "(1) ", "(2) " ... in sequence
    idx = []
    expected = 1
    for m in SUB.finditer(body):
        prev = body[:m.start()].rstrip()[-1:]
        if m.start() > 0 and prev not in ".;:—–-":
            continue
        if int(m.group(1)) == expected:
            idx.append((expected, m.start()))
            expected += 1
    if not idx or idx[0][1] > 5:
        return [("", body)]
    for i, (n, start) in enumerate(idx):
        end = idx[i + 1][1] if i + 1 < len(idx) else len(body)
        parts.append((str(n), body[start:end].strip()))
    return parts

# ---------------------------------------------------------------- Rules
def build_rules():
    import subprocess
    raw = subprocess.run(["pdftotext", "-enc", "UTF-8", str(RULES_PDF), "-"], capture_output=True).stdout.decode("utf-8")
    lines = []
    for ln in raw.splitlines():
        t = ln.strip()
        if not t:
            continue
        if re.match(r"^\d{1,2}$", t):
            continue
        if t in ("THE GAZETTE OF INDIA : EXTRAORDINARY", "[PART II—SEC. 3(i)]") or "भाग" in t or "रािपत्र" in t:
            continue
        if t.startswith("MINISTRY OF ELECTRONICS AND INFORMATION TECHNOLOGY"):
            continue
        if "Uploaded by Dte. of Printing" in t or "Published by the Controller" in t:
            continue
        lines.append(t)
    full = "\n".join(lines)
    (OUT_TXT / "rules_english.txt").write_text(full, encoding="utf-8")
    return full

ORD = ["FIRST", "SECOND", "THIRD", "FOURTH", "FIFTH", "SIXTH", "SEVENTH"]

def structure_rules(full):
    flat = norm(full.replace("\n", " "))
    # Locate rule starts "N. Title. —" in order
    starts = []
    pos = 0
    for n in range(1, 24):
        pat = re.compile(r"(?:(?<=\s)|^)%d\. ?([A-Z][^—–]{3,160}?)\s?[\.]?\s?[—–]+" % n)
        m = pat.search(flat, pos)
        if not m:
            print("RULE NOT FOUND", n, file=sys.stderr)
            continue
        starts.append((n, m.start(), m.group(1).strip().rstrip(".").strip()))
        pos = m.end()
    sched_pos = []
    p2 = starts[-1][1]
    for i, o in enumerate(ORD):
        m = re.search(r"%s SCHEDULE" % o, flat[p2:])
        if not m:
            print("SCHEDULE NOT FOUND", o, file=sys.stderr)
            continue
        sched_pos.append((i + 1, p2 + m.start()))
        p2 = p2 + m.end()
    preamble = flat[: starts[0][1]].strip()
    rules = []
    for i, (n, st, title) in enumerate(starts):
        end = starts[i + 1][1] if i + 1 < len(starts) else sched_pos[0][1]
        rules.append({"num": n, "title": title, "text": flat[st:end].strip()})
    schedules = []
    for i, (n, st) in enumerate(sched_pos):
        end = sched_pos[i + 1][1] if i + 1 < len(sched_pos) else len(flat)
        schedules.append({"num": n, "text": flat[st:end].strip()})
    return preamble, rules, schedules

def main():
    sections, chapters, headings, act_full = build_act()
    act_sections = [s for s in sections if isinstance(s["num"], int)]
    sched = [s for s in sections if s["num"] == "Schedule"]
    print("Act sections:", len(act_sections), "first", act_sections[0]["num"], "last", act_sections[-1]["num"])
    print("Chapters:", [(c["num"], c["title"]) for c in chapters])
    print("Margin headings:", len(headings))
    out_sections = []
    # match headings in order: the first heading is "Short title and commencement."
    for i, s in enumerate(act_sections):
        text = norm(" ".join(s["text"]))
        if s["num"] == 44:  # Schedule table cells precede the "THE SCHEDULE" block in the content stream
            end_marker = "“(j) information which relates to personal information;”."
            text = text[: text.index(end_marker) + len(end_marker)]
        title = headings[i] if i < len(headings) else ""
        title = re.sub(r"\.? ?\d+ of \d{4}\.?$", "", title)
        subs = split_subsections(s["num"], text)
        out_sections.append({"num": s["num"], "chapter": s["chapter"], "title": title.rstrip("."), "text": text,
                             "subs": [{"sub": a, "text": b} for a, b in subs]})
    lt_start = act_full.index("An Act to provide for the processing")
    lt_end = act_full.index("incidental thereto.", lt_start) + len("incidental thereto.")
    long_title = norm(act_full[lt_start:lt_end])
    act = {"title": "The Digital Personal Data Protection Act, 2023 (No. 22 of 2023)", "assent": "11 August 2023", "longTitle": long_title,
           "chapters": chapters, "sections": out_sections,
           "schedule": ACT_SCHEDULE}
    (OUT_JSON / "act.json").write_text(json.dumps(act, ensure_ascii=False, indent=1), encoding="utf-8")

    rfull = build_rules()
    preamble, rules, schedules = structure_rules(rfull)
    print("Rules:", len(rules), "Schedules:", len(schedules))
    rr = []
    for r in rules:
        body = r["text"]
        head = re.match(r"^%d\. .*?[—–]+\s*" % r["num"], body)
        rest = body[head.end():] if head else body
        subs = split_subsections(0, "0. " + rest)
        rr.append({"num": r["num"], "title": r["title"], "text": body, "subs": [{"sub": a, "text": b} for a, b in subs]})
    rules_json = {"title": "Digital Personal Data Protection Rules, 2025", "notification": "G.S.R. 846(E), 13 November 2025",
                  "preamble": preamble, "rules": rr, "schedules": schedules}
    (OUT_JSON / "rules.json").write_text(json.dumps(rules_json, ensure_ascii=False, indent=1), encoding="utf-8")

if __name__ == "__main__":
    main()
