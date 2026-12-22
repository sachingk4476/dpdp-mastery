// Loads all public content from content/*.json (listed in content/meta.json).
export const C = {
  meta: null, act: null, rules: null, commencement: null, sector: {}, notes: {}, topics: [],
  days: [], blocks: {}, cards: [], drills: [], questions: [], qById: {}, tests: [], scenarios: [], boardroom: [], mistakes: [],
  deliverables: [], labs: [], consistency: [], buildorder: [], summary: null, priv: null
};

async function getJSON(path) {
  const res = await fetch(path, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
}

export async function loadContent() {
  C.meta = await getJSON('content/meta.json');
  const f = C.meta.files;
  const [act, rules, commencement, sector, notes, topics] = await Promise.all([
    getJSON(f.act), getJSON(f.rules), getJSON(f.commencement), getJSON(f.sector), getJSON(f.notes), getJSON(f.topics)
  ]);
  Object.assign(C, { act, rules, commencement, sector, notes, topics });

  const banks = await Promise.all(f.banks.map(p => getJSON(p).catch(e => { console.error(e); return null; })));
  for (const b of banks) {
    if (!b) continue;
    for (const k of ['cards', 'drills', 'questions', 'tests', 'scenarios', 'boardroom', 'mistakes', 'deliverables', 'labs', 'consistency', 'buildorder']) {
      if (Array.isArray(b[k])) C[k].push(...b[k]);
    }
    if (b.summary) C.summary = b.summary;
  }
  C.qById = Object.fromEntries(C.questions.map(q => [q.id, q]));

  const days = await Promise.all(f.days.map(p => getJSON(p).catch(() => null)));
  C.days = [];
  for (let n = 1; n <= C.meta.days; n++) {
    const d = days.find(x => x && x.day === n);
    C.days[n - 1] = d && d.status === 'ready' ? d : null;
    if (C.days[n - 1]) for (const b of d.blocks) C.blocks[b.id] = { ...b, day: n };
  }
  return C;
}

export function dayInfo(n) {
  const start = C.meta.startDate; // 2026-12-23
  const [y, m, d] = start.split('-').map(Number);
  const dt = new Date(y, m - 1, d + (n - 1));
  const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  const plan = C.meta.plan?.[n - 1] || {};
  return { n, iso, theme: plan.theme || '', part: n <= 7 ? 'A' : 'B', ready: !!C.days[n - 1], data: C.days[n - 1] };
}

export function cardsFor(filter) { return C.cards.filter(filter); }
export function topicName(id) { return C.topics.find(t => t.id === id)?.name || id; }
