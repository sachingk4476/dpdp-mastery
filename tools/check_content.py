"""Content checker for DPDP Mastery (public content only).

Checks:
  1. Every JSON file parses.
  2. Every citation ID resolves to a real unit of the Act, Rules, Act Schedule, Rules schedules or a confirmed
     sector instrument, and the clause letter / item marker exists in the cited text.
  3. Every teaching point (lesson note, card, question, drill, scenario, boardroom item, mistake) carries a
     citation, or the Practice tag.
  4. Quoted words inside Law-tagged notes appear verbatim in the cited clause text.
  5. IDs are unique; block references resolve; minutes add up; CXO answers are 60 words or fewer.
  6. Question quality: 4 options, an explanation for every option, at least half applied, even answer spread.
  7. Counts against the targets in the prompt.

Usage: python tools/check_content.py [--strict]   (exit code 1 on any error)
"""
import json, re, sys, collections
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / 'content'
errors, warnings = [], []


def err(msg): errors.append(msg)
def warn(msg): warnings.append(msg)


def load(p):
    try:
        return json.loads(p.read_text(encoding='utf-8'))
    except Exception as e:  # noqa
        err(f'{p.relative_to(ROOT)}: does not parse ({e})')
        return None


act = load(CONTENT / 'law/act.json')
rules = load(CONTENT / 'law/rules.json')
sector = load(CONTENT / 'law/sector.json') or {}
notes = load(CONTENT / 'law/notes.json') or {}
topics = {t['id'] for t in (load(CONTENT / 'topics.json') or [])}
meta = load(CONTENT / 'meta.json')

SECTIONS = {s['num']: s for s in act['sections']}
RULES = {r['num']: r for r in rules['rules']}
RSCH = {s['num']: s for s in rules['schedules']}
ASCH_ITEMS = {r['n'] for r in act['schedule']['rows']}


def norm(t):
    t = t.replace('“', '"').replace('”', '"').replace('’', "'").replace('‘', "'")
    t = t.replace('—', '-').replace('–', '-')
    return re.sub(r'\s+', ' ', t).strip().lower()


def unit_text(cid):
    """Return the clause text a citation points to, or None if it does not resolve."""
    if cid == 'lt':
        return act.get('longTitle')
    if cid.startswith('ext:'):
        k = cid[4:]
        return (sector.get(k) or {}).get('title') if k in sector else None
    m = re.fullmatch(r'([sr])(\d{1,2})((?:\.[0-9a-z]+)*)', cid)
    if m:
        src = SECTIONS if m.group(1) == 's' else RULES
        u = src.get(int(m.group(2)))
        if not u:
            return None
        path = m.group(3)[1:].split('.') if m.group(3) else []
        text = u['text']
        if path and path[0].isdigit():
            sub = next((x for x in u['subs'] if x['sub'] == path[0]), None)
            if not sub:
                return None
            text = sub['text']
            path = path[1:]
        for p in path:
            if f'({p})' not in text:
                return None
        return text
    m = re.fullmatch(r'asch(?:\.(\d))?', cid)
    if m:
        if m.group(1) and int(m.group(1)) not in ASCH_ITEMS:
            return None
        return '\n'.join(f"{r['n']}. {r['breach']} {r['penalty']}" for r in act['schedule']['rows'])
    m = re.fullmatch(r'rsch(\d)(?:\.([AB]))?(?:\.(\d{1,2}))?', cid)
    if m:
        s = RSCH.get(int(m.group(1)))
        if not s:
            return None
        if m.group(2) and f'PART {m.group(2)}' not in s['text']:
            return None
        if m.group(3) and not re.search(rf'(?:^|\s){m.group(3)}\.\s', s['text']):
            return None
        return s['text']
    return None


cite_count = collections.Counter()


def check_cites(where, cites, tag=None):
    if not cites:
        if tag != 'Practice':
            err(f'{where}: no citation and not tagged Practice')
        return
    if isinstance(cites, str):
        cites = [cites]
    for c in cites:
        cite_count[c] += 1
        if unit_text(c) is None:
            err(f'{where}: citation "{c}" does not resolve')


def check_verbatim(where, text, cites):
    """Words in double quotes inside a Law note must appear in one of the cited clauses."""
    if not cites:
        return
    pool = norm(' '.join(filter(None, (unit_text(c) for c in cites))))
    for q in re.findall(r'"([^"]{12,})"', text.replace('“', '"').replace('”', '"')):
        qn = norm(q.replace('**', '').replace('*', ''))
        if qn not in pool:
            warn(f'{where}: quoted text not found verbatim in cited clause: "{q[:70]}"')


ids = collections.Counter()
def add_id(i, where):
    ids[i] += 1
    if ids[i] == 2:
        err(f'duplicate id {i} ({where})')


# ------------------------------------------------------------ banks
banks = {}
for p in sorted((CONTENT / 'banks').glob('*.json')) + sorted((CONTENT / 'partb').glob('*.json')):
    b = load(p)
    if b is None:
        continue
    banks[p.name] = b

ALL = collections.defaultdict(list)
for name, b in banks.items():
    for k, v in b.items():
        if isinstance(v, list):
            for x in v:
                x.setdefault('_file', name)
            ALL[k].extend(v)

for c in ALL['cards']:
    add_id(c['id'], 'card')
    check_cites(f"card {c['id']}", c.get('cite'), c.get('tag'))
    if c.get('topic') and c['topic'] not in topics:
        err(f"card {c['id']}: unknown topic {c['topic']}")
    for k in ('front', 'back'):
        if not c.get(k):
            err(f"card {c['id']}: missing {k}")


def check_mcq(q, where):
    opts = q.get('options', [])
    if len(opts) != 4:
        err(f'{where}: has {len(opts)} options, expected 4')
    if not isinstance(q.get('answer'), int) or not (0 <= q['answer'] < len(opts)):
        err(f'{where}: answer index out of range')
    for i, o in enumerate(opts):
        if not o.get('t'):
            err(f'{where}: option {i} has no text')
        if not o.get('why'):
            err(f'{where}: option {i} has no explanation')
    lens = [len(o.get('t', '')) for o in opts]
    if opts and isinstance(q.get('answer'), int) and 0 <= q['answer'] < len(opts):
        a = lens[q['answer']]
        others = [l for i, l in enumerate(lens) if i != q['answer']]
        if others and a > 1.6 * max(others) and a - max(others) > 25:
            warn(f'{where}: correct option is much longer than all distractors (a give-away)')


for d in ALL['drills']:
    add_id(d['id'], 'drill')
    check_cites(f"drill {d['id']}", d.get('cite'))
    if d.get('kind') not in ('name', 'tf', 'error'):
        err(f"drill {d['id']}: bad kind {d.get('kind')}")
    if d.get('kind') == 'tf':
        if not isinstance(d.get('answer'), bool):
            err(f"drill {d['id']}: tf answer must be true/false")
        if not d.get('explain'):
            err(f"drill {d['id']}: tf needs explain")
    else:
        check_mcq(d, f"drill {d['id']}")

sets = collections.defaultdict(list)
for q in ALL['questions']:
    add_id(q['id'], 'question')
    check_cites(f"question {q['id']}", q.get('cite'), q.get('tag'))
    check_mcq(q, f"question {q['id']}")
    sets[q['set']].append(q)
    if q.get('topic') and q['topic'] not in topics:
        err(f"question {q['id']}: unknown topic {q['topic']}")

tests = {t['id']: t for t in ALL['tests']}
for t in ALL['tests']:
    add_id(t['id'], 'test')
    n = sum(len(sets.get(x, [])) for x in (t.get('sets') or [t['set']]))
    if t.get('count') and n != t['count']:
        err(f"test {t['id']}: has {n} questions, expected {t['count']}")
    for lid in t.get('labs', []):
        if lid not in {l['id'] for l in ALL['labs']}:
            err(f"test {t['id']}: lab {lid} not found")

for s in ALL['scenarios']:
    add_id(s['id'], 'scenario')
    check_cites(f"scenario {s['id']}", s.get('cite'))
    if 'Fictional' not in s.get('situation', ''):
        err(f"scenario {s['id']}: not labelled fictional")
    cl = s.get('checklist', {})
    for k in ('issue', 'clause', 'uncertainty', 'action', 'business'):
        if not cl.get(k):
            err(f"scenario {s['id']}: checklist missing {k}")

for b in ALL['boardroom']:
    add_id(b['id'], 'boardroom')
    check_cites(f"boardroom {b['id']}", b.get('cite'))
    if not (b.get('followup') or {}).get('q'):
        err(f"boardroom {b['id']}: no follow-up")

for m in ALL['mistakes']:
    add_id(m['id'], 'mistake')
    check_cites(f"mistake {m['id']}", m.get('cite'))

# ------------------------------------------------------------ Part B
PHASES = ['Mobilise', 'Discover', 'Assess', 'Design', 'Implement', 'Steady state']
DIDS = {d['id'] for d in ALL['deliverables']}
for d in ALL['deliverables']:
    w = f"deliverable {d['id']}"
    add_id(d['id'] + '#deliv', 'deliverable')
    for k in ('n', 'short', 'title', 'phase', 'lawBasis', 'oneLine', 'what', 'why', 'how', 'anatomy', 'defects', 'review', 'teamQs', 'clientQs', 'signoff'):
        if not d.get(k):
            err(f'{w}: missing {k}')
    if d.get('id') not in topics:
        err(f'{w}: no matching topic')
    if d.get('phase') not in PHASES:
        err(f'{w}: bad phase {d.get("phase")}')
    for x in d.get('dependsOn', []) + d.get('feeds', []):
        if x not in DIDS:
            err(f'{w}: link to unknown deliverable {x}')
    for k in ('purpose', 'reader', 'decision'):
        if not (d.get('what') or {}).get(k):
            err(f'{w}: what.{k} missing')
    for n in (d.get('why') or {}).get('notes', []):
        check_cites(f'{w} why', n.get('cite'), n.get('tag'))
        if n.get('tag') not in ('Law', 'Interpretation', 'Practice'):
            err(f'{w} why: bad tag')
        if n.get('tag') == 'Law':
            check_verbatim(f'{w} why', n['text'], n.get('cite'))
    if len(d.get('how', [])) < 6 or any(not (x.get('step') and x.get('text') and x.get('who')) for x in d.get('how', [])):
        err(f'{w}: how needs at least 6 steps with step, text and who')
    for a in d.get('anatomy', []):
        if not all(a.get(k) for k in ('section', 'must', 'good', 'weak')):
            err(f'{w}: anatomy item incomplete ({a.get("section")})')
        if a.get('cite'):
            check_cites(f'{w} anatomy', a['cite'])
    if len(d.get('defects', [])) < 8:
        err(f'{w}: fewer than 8 defects')
    for x in d.get('defects', []):
        if not (x.get('defect') and x.get('consequence')):
            err(f'{w}: defect incomplete')
        if x.get('cite'):
            check_cites(f'{w} defect', x['cite'])
    r = d.get('review') or {}
    if not (r.get('five') and r.get('twenty') and r.get('full')):
        err(f'{w}: review needs five, twenty and full')
    for x in r.get('deep', []):
        if x.get('cite'):
            check_cites(f'{w} deep', x['cite'])
    if len(d.get('teamQs', [])) < 8 or any(not (x.get('q') and x.get('good') and x.get('worry')) for x in d.get('teamQs', [])):
        err(f'{w}: needs at least 8 complete team questions')
    if len(d.get('clientQs', [])) < 5 or any(not (x.get('q') and x.get('a')) for x in d.get('clientQs', [])):
        err(f'{w}: needs at least 5 complete client questions')
    for x in d.get('clientQs', []):
        if x.get('cite'):
            check_cites(f'{w} client question', x['cite'])
    so = d.get('signoff', [])
    if len(so) < 8 or not any(x.get('stop') for x in so):
        err(f'{w}: sign-off needs at least 8 items and at least one STOP')
    nc = len([c for c in ALL['cards'] if c.get('part') == 'B' and c.get('topic') == d['id']])
    if nc < 8:
        err(f'{w}: only {nc} flashcards (need 8)')

def doc_segs(doc):
    out = []
    for b in doc:
        out += [x['id'] for x in b.get('segs', [])]
        for row in (b.get('table') or {}).get('rows', []):
            out += [c['id'] for c in row if isinstance(c, dict)]
    return out

for l in ALL['labs']:
    w = f"lab {l['id']}"
    add_id(l['id'], 'lab')
    if l.get('deliverable') not in DIDS:
        err(f'{w}: unknown deliverable')
    if not (l.get('context') and l.get('modelComment') and l.get('title')):
        err(f'{w}: context, title or model comment missing')
    if '**Fictional.**' not in l.get('context', ''):
        err(f'{w}: context not labelled fictional')
    segs = doc_segs(l.get('doc', []))
    if len(segs) != len(set(segs)):
        err(f'{w}: duplicate segment ids')
    es = [e['seg'] for e in l.get('errors', [])]
    if not 6 <= len(es) <= 10:
        err(f'{w}: {len(es)} planted errors (need 6–10)')
    if len(set(es)) != len(es):
        err(f'{w}: two errors on one segment')
    sevs = {e.get('sev') for e in l.get('errors', [])}
    if not sevs <= {'Critical', 'Major', 'Minor'} or len(sevs) < 3:
        err(f'{w}: severities must be Critical/Major/Minor and mixed ({sevs})')
    for e in l.get('errors', []):
        if e['seg'] not in segs:
            err(f'{w}: error on missing segment {e["seg"]}')
        if not (e.get('issue') and e.get('why') and e.get('fix')):
            err(f'{w}: answer key incomplete for {e["seg"]}')
        check_cites(f'{w} {e["seg"]}', e.get('cite'), e.get('tag'))
    ds = [x['seg'] for x in l.get('decoys', [])]
    if not ds:
        err(f'{w}: no decoys')
    for x in l.get('decoys', []):
        if x['seg'] not in segs or x['seg'] in es or not x.get('why'):
            err(f'{w}: bad decoy {x["seg"]}')
        if x.get('cite'):
            check_cites(f'{w} decoy', x['cite'])
    if len(segs) < len(es) + len(ds) + 4:
        warn(f'{w}: few neutral segments ({len(segs)})')

for x in ALL['consistency']:
    w = f"consistency {x['id']}"
    add_id(x['id'], 'consistency')
    segs = [s for d in x['docs'] for s in doc_segs(d['doc'])]
    if len(segs) != len(set(segs)):
        err(f'{w}: duplicate segment ids')
    if len(x.get('conflicts', [])) < 3:
        err(f'{w}: fewer than 3 conflicts')
    for c in x.get('conflicts', []):
        for sg in c['segs']:
            if sg not in segs:
                err(f'{w}: conflict refers to missing segment {sg}')
        if not (c.get('issue') and c.get('fix')):
            err(f'{w}: conflict incomplete')
        check_cites(w, c.get('cite'), c.get('tag'))

for x in ALL['buildorder']:
    add_id(x['id'], 'buildorder')
    if len(x.get('steps', [])) < 5 or any(not (s.get('id') and s.get('t') and s.get('skip')) for s in x['steps']):
        err(f"buildorder {x['id']}: needs at least 5 steps with id, t and skip")

for c in ALL['cards']:
    if c.get('part') == 'B' and c.get('topic') not in topics:
        err(f"card {c['id']}: unknown topic {c.get('topic')}")

# ------------------------------------------------------------ summary
for name, b in banks.items():
    sm = b.get('summary')
    if sm:
        for k in ('numbers', 'roles', 'ten'):
            for i, x in enumerate(sm.get(k, [])):
                check_cites(f'summary {k} {i + 1}', x.get('cite'))

# ------------------------------------------------------------ days
days = {}
for p in sorted((CONTENT / 'days').glob('day*.json')):
    d = load(p)
    if d is None:
        continue
    days[d['day']] = d
    blocks = {b['id']: b for b in d['blocks']}
    for b in d['blocks']:
        add_id(b['id'], f'block in day {d["day"]}')
        if not (10 <= b.get('minutes', 0) <= 20):
            err(f"block {b['id']}: {b.get('minutes')} minutes (must be 10–20)")
        t = b['type']
        if t == 'scenario' and b['ref'] not in {s['id'] for s in ALL['scenarios']}:
            err(f"block {b['id']}: scenario {b['ref']} not found")
        if t in ('quiz', 'test') and b['ref'] not in tests:
            err(f"block {b['id']}: test {b['ref']} not found")
        if t == 'lab' and b['ref'] not in {l['id'] for l in ALL['labs']}:
            err(f"block {b['id']}: lab {b['ref']} not found")
        if t == 'consistency' and b['ref'] not in {x['id'] for x in ALL['consistency']}:
            err(f"block {b['id']}: consistency drill {b['ref']} not found")
        if t == 'buildorder' and b['ref'] not in {x['id'] for x in ALL['buildorder']}:
            err(f"block {b['id']}: build order drill {b['ref']} not found")
        if t == 'deliverable':
            if b['ref'] not in DIDS:
                err(f"block {b['id']}: deliverable {b['ref']} not found")
            for sname in b.get('sections', []):
                if sname not in ('what', 'why', 'how', 'anatomy', 'defects', 'review', 'teamQs', 'clientQs', 'signoff'):
                    err(f"block {b['id']}: unknown section {sname}")
        if t not in ('lesson', 'cards', 'drill', 'scenario', 'boardroom', 'quiz', 'test', 'revision', 'deliverable', 'lab', 'consistency', 'buildorder', 'page'):
            err(f"block {b['id']}: unknown type {t}")
        if t == 'lesson':
            if b.get('topic') not in topics:
                err(f"block {b['id']}: unknown topic {b.get('topic')}")
            for i, sc in enumerate(b['screens']):
                w = f"{b['id']} screen {i + 1}"
                for n in sc.get('body', []):
                    check_cites(w, n.get('cite'), n.get('tag'))
                    if n.get('tag') not in ('Law', 'Interpretation', 'Practice'):
                        err(f'{w}: note tag {n.get("tag")} invalid')
                    if n.get('tag') == 'Law':
                        check_verbatim(w, n['text'], n.get('cite'))
                for c in sc.get('clause', []):
                    check_cites(w + ' clause panel', [c])
                if sc.get('check'):
                    check_mcq(sc['check'], w + ' check')
            cxo = b.get('cxo') or {}
            words = len(cxo.get('text', '').split())
            if not cxo.get('text'):
                err(f"block {b['id']}: no CXO answer")
            elif words > 60:
                err(f"block {b['id']}: CXO answer has {words} words (max 60)")
            check_cites(f"{b['id']} cxo", cxo.get('cite'))
    for part, target in (('core', 90), ('deeper', 60)):
        mins = 0
        for bid in d.get(part, []):
            if bid not in blocks:
                err(f"day {d['day']}: {part} refers to missing block {bid}")
            else:
                mins += blocks[bid]['minutes']
        if mins != target:
            err(f"day {d['day']}: {part} path is {mins} minutes, expected {target}")
    if d.get('day', 0) >= 8 and not any(blocks[x]['type'] == 'revision' for x in d.get('core', []) if x in blocks):
        err(f"day {d['day']}: core path has no law revision block")

# ------------------------------------------------------------ question quality
spread = collections.Counter()
applied = 0
allq = ALL['questions']
for q in allq:
    spread[q['answer']] += 1
    applied += bool(q.get('applied'))
for sname, qs in sets.items():
    c = collections.Counter(q['answer'] for q in qs)
    if len(qs) >= 8 and (max(c.values()) > len(qs) * 0.45 or len(c) < 4):
        warn(f'set {sname}: uneven correct-answer positions {dict(sorted(c.items()))}')
if allq and applied < len(allq) / 2:
    err(f'only {applied} of {len(allq)} questions are applied (need at least half)')

# ------------------------------------------------------------ counts
law_cards = [c for c in ALL['cards'] if (c.get('part') or 'A') == 'A']
counts = {
    'days ready': len([d for d in days.values() if d.get('status') == 'ready']),
    'law flashcards': len(law_cards),
    'clause drills': len(ALL['drills']),
    'scenarios': len(ALL['scenarios']),
    'boardroom questions': len(ALL['boardroom']),
    'boardroom roles': len({b['role'] for b in ALL['boardroom']}),
    'common mistakes': len(ALL['mistakes']),
    'questions': len(allq),
    'applied questions': applied,
    'deliverables': len(ALL['deliverables']),
    'labs': len([l for l in ALL['labs'] if not l.get('finalTest')]),
    'final-test labs': len([l for l in ALL['labs'] if l.get('finalTest')]),
    'deliverable cards': len([c for c in ALL['cards'] if c.get('part') == 'B']),
    'consistency drills': len(ALL['consistency']),
    'build order drills': len(ALL['buildorder']),
}
targets = {'law flashcards': 150, 'clause drills': 100, 'scenarios': 24, 'boardroom questions': 40,
           'boardroom roles': 7, 'common mistakes': 20, 'deliverables': 18, 'labs': 22, 'final-test labs': 2, 'deliverable cards': 144, 'consistency drills': 3, 'build order drills': 3, 'days ready': 12}
strict = '--strict' in sys.argv
print('Counts')
for k, v in counts.items():
    t = targets.get(k)
    flag = '' if t is None else ('  ok' if v >= t else f'  (target {t})')
    print(f'  {k:22} {v}{flag}')
    if strict and t is not None and v < t:
        err(f'count {k} = {v}, below target {t}')
print(f'  answer positions      {dict(sorted(spread.items()))}')
fs = collections.Counter(s.get('sector') for s in ALL['scenarios'])
fin = sum(v for k, v in fs.items() if k in ('Bank', 'NBFC', 'Insurer', 'Broker', 'Fintech', 'AMC', 'Payments', 'Financial Services'))
if ALL['scenarios']:
    print(f'  FS scenarios          {fin} of {len(ALL["scenarios"])} ({round(100 * fin / len(ALL["scenarios"]))}%)')
print(f'  distinct citations    {len(cite_count)}')

for w in warnings:
    print('WARN ', w)
for e in errors:
    print('ERROR', e)
print(f'\n{len(errors)} errors, {len(warnings)} warnings')
sys.exit(1 if errors else 0)
