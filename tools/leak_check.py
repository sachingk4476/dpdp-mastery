"""Leak check: run before every commit and publish.

Searches every public file (the git allow-list plus docs/) for:
  1. Terms listed in private/leak-terms.txt (client names, distinctive wording). One per line, # comments.
  2. Any 8-word run of text that appears in private/ content (*.json, *.md, *.txt), ignoring runs that also
     occur in the Act or Rules (which both sides may quote).
Prints file and line for each hit, never the private term itself. Exit code 1 on any hit.
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ['app', 'content', 'docs', 'tools', 'README.md', 'DECISIONS.md', 'VERIFICATION.md', 'PROGRESS.md',
          'ADD-PRIVATE-CONTENT.md', '.gitignore']
SKIP_DIRS = {'node_modules', 'screens', 'test-results', '__pycache__'}
TEXT_EXT = {'.html', '.css', '.js', '.mjs', '.json', '.md', '.py', '.txt', '.webmanifest', '.xml', ''}


def words(t):
    return re.findall(r"[a-z0-9₹]+", t.lower())


def public_files():
    for p in PUBLIC:
        q = ROOT / p
        if q.is_file():
            yield q
        elif q.is_dir():
            for f in q.rglob('*'):
                if f.is_file() and not (set(f.relative_to(ROOT).parts) & SKIP_DIRS) and f.suffix.lower() in TEXT_EXT:
                    yield f


terms_file = ROOT / 'private' / 'leak-terms.txt'
terms = []
if terms_file.exists():
    terms = [l.strip() for l in terms_file.read_text(encoding='utf-8').splitlines() if l.strip() and not l.startswith('#')]

def _strings(x):
    if isinstance(x, str):
        yield x
    elif isinstance(x, dict):
        for v in x.values():
            yield from _strings(v)
    elif isinstance(x, list):
        for v in x:
            yield from _strings(v)


import json
law = ' '.join(words(' '.join(s for p in ('content/law/act.json', 'content/law/rules.json') for s in _strings(json.loads((ROOT / p).read_text(encoding='utf-8'))))))
shingles = set()
priv = ROOT / 'private'
if priv.exists():
    for f in priv.rglob('*'):
        if f.is_file() and f.suffix in ('.json', '.md', '.txt') and f.name != 'leak-terms.txt':
            w = words(f.read_text(encoding='utf-8', errors='ignore'))
            for i in range(len(w) - 7):
                s = ' '.join(w[i:i + 8])
                if s not in law:
                    shingles.add(s)

import subprocess
_all = list(public_files())
_ign = set()
try:
    r = subprocess.run(['git', 'check-ignore', '--stdin', '-z'], cwd=ROOT, input='\0'.join(str(f.relative_to(ROOT)).replace('\\', '/') for f in _all), capture_output=True, text=True)
    _ign = {l for l in r.stdout.split('\0') if l}
except OSError:
    pass
if _ign:
    print(f'Skipping {len(_ign)} git-ignored file(s) that cannot be published.')
hits = 0
self_path = Path(__file__).resolve()
for f in _all:
    if str(f.relative_to(ROOT)).replace('\\', '/') in _ign or f.resolve() == self_path:
        continue
    text = f.read_text(encoding='utf-8', errors='ignore')
    low = text.lower()
    for n, line in enumerate(low.splitlines(), 1):
        for i, t in enumerate(terms):
            if t.lower() in line:
                print(f'HIT  {f.relative_to(ROOT)}:{n}  matches private term #{i + 1}')
                hits += 1
    if shingles:
        w = words(text)
        for i in range(len(w) - 7):
            if ' '.join(w[i:i + 8]) in shingles:
                print(f'HIT  {f.relative_to(ROOT)}: shares an 8-word run with private content near word {i}')
                hits += 1
                break
print(f'Leak check: {len(terms)} terms, {len(shingles)} private 8-word runs, {hits} hits.')
sys.exit(1 if hits else 0)
