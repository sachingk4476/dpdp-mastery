import { C } from '../content.js';
import { h, mount, setTitle, rich, shuffle, modal, tagChip } from '../ui.js';
import { cites, note, fictionLabel } from '../components.js';
import { get, save } from '../store.js';
import * as PP from '../privatepack.js';

const PHASES = ['Mobilise', 'Discover', 'Assess', 'Design', 'Implement', 'Steady state'];
const SEV_W = { Critical: 3, Major: 2, Minor: 1 };
const SEVS = ['Critical', 'Major', 'Minor'];

function dById(id) { return C.deliverables.find(d => d.id === id); }

// ---------------------------------------------------------------- Map
export function map(q = {}) {
  setTitle('Deliverables', true);
  const view = q.view === 'firm' && C.priv?.standardList ? 'firm' : 'public';
  const nodes = [h('h2', null, 'Deliverable map'), h('p', { class: 'muted' }, 'All 18 standard deliverables, arranged by project phase. Tap one to open its lesson.')];
  if (C.priv?.standardList) nodes.push(h('div', { class: 'btnrow' }, h('a', { class: `btn small${view === 'public' ? ' primary' : ''}`, href: '#/deliverables' }, 'Standard map'), h('a', { class: `btn small${view === 'firm' ? ' primary' : ''}`, href: '#/deliverables?view=firm' }, 'Firm list (private)')));
  if (view === 'firm') return mount(...nodes, ...firmView());
  if (!C.deliverables.length) { nodes.push(h('div', { class: 'card' }, h('p', null, 'Being prepared.'))); return mount(...nodes); }
  for (const ph of PHASES) {
    const ds = C.deliverables.filter(d => d.phase === ph).sort((a, b) => a.n - b.n);
    if (!ds.length) continue;
    nodes.push(h('div', { class: 'section-label' }, ph));
    for (const d of ds) {
      nodes.push(h('a', { class: 'list-item', href: `#/deliverable/${d.id}` }, h('span', { class: 'li-main' },
        h('span', { class: 'li-title' }, `${d.n}. ${d.title}`), h('span', { class: 'li-sub' }, d.oneLine),
        h('span', { class: 'li-sub' }, `Fed by: ${names(d.dependsOn)} · Feeds: ${names(d.feeds)}`))));
    }
  }
  nodes.push(h('div', { class: 'btnrow' }, h('a', { class: 'btn', href: '#/labs' }, 'Review labs and drills')));
  mount(...nodes);
}

function names(ids) { return (ids || []).length ? ids.map(id => dById(id)?.short || dById(id)?.title || id).join(', ') : '—'; }

function firmView() {
  const sl = C.priv.standardList;
  const out = [h('p', { class: 'muted small' }, 'From your private pack. Shown only on this device.')];
  for (const item of sl) {
    out.push(h('div', { class: 'card' }, h('h4', null, item.item), item.note ? h('p', { class: 'muted' }, item.note) : null,
      h('p', { class: 'small' }, 'Matches: ', ...(item.matches || []).map(id => h('a', { class: 'chip', href: `#/deliverable/${id}` }, dById(id)?.title || id))),
      h('p', { class: 'small' }, item.hasSample ? 'A sample is in the pack.' : 'No sample in the pack.')));
  }
  return out;
}

// ---------------------------------------------------------------- Lesson
const SECTIONS = [
  ['what', '1. What it is'], ['why', '2. Why it exists'], ['how', '3. How it is developed'], ['anatomy', '4. Anatomy'], ['defects', '5. What goes wrong'],
  ['review', '6. How a Partner reviews it'], ['teamQs', '7. Questions to ask the team'], ['clientQs', '8. Questions the client will ask'], ['signoff', '9. Sign-off checklist']
];

export function lesson(id, q = {}, ctx = null) {
  const d = dById(id);
  setTitle(d ? d.title : 'Deliverable', true);
  if (!d) { mount(h('p', null, 'Deliverable not found.')); return; }
  const only = q.sections || (q.s ? q.s.split(',') : null);
  const nodes = [h('h2', null, `${d.n}. ${d.title}`), h('div', null, h('span', { class: 'chip' }, d.phase), h('span', { class: 'chip' }, d.lawBasis))];
  nodes.push(h('p', { class: 'lead' }, d.oneLine));
  const toc = h('div', { class: 'btnrow noprint' }, ...SECTIONS.filter(([k]) => !only || only.includes(k)).map(([k, t]) => h('a', { class: 'btn small', href: `#sec-${k}`, onclick: (e) => { e.preventDefault(); document.getElementById(`sec-${k}`)?.scrollIntoView({ behavior: 'smooth' }); } }, t.replace(/^\d+\. /, ''))));
  nodes.push(toc);
  for (const [k, title] of SECTIONS) {
    if (only && !only.includes(k)) continue;
    const sec = h('section', { id: `sec-${k}` }, h('h3', null, title));
    renderSection(sec, k, d);
    nodes.push(sec);
  }
  if (only) nodes.push(h('p', null, h('a', { href: `#/deliverable/${id}` }, 'Open the full lesson')));
  const labs = C.labs.filter(l => l.deliverable === id && !l.finalTest);
  if (labs.length) nodes.push(h('div', { class: 'section-label' }, 'Review labs'), ...labs.map(labItem));
  const pr = C.priv?.reviews?.filter(r => r.deliverable === id) || [];
  if (pr.length) nodes.push(h('div', { class: 'section-label' }, 'Real sample review (private pack)'), ...pr.map(r => h('a', { class: 'list-item', href: `#/private/${r.id}` }, h('span', { class: 'li-main' }, h('span', { class: 'li-title' }, r.title)))));
  if (ctx) { nodes.push(ctx.finish()); }
  mount(...nodes);
}

function renderSection(sec, k, d) {
  const v = d[k];
  if (!v) { sec.append(h('p', { class: 'muted' }, '—')); return; }
  if (k === 'what') {
    sec.append(h('p', null, h('strong', null, 'Purpose: '), v.purpose), h('p', null, h('strong', null, 'Reader: '), v.reader), h('p', null, h('strong', null, 'Decision it supports: '), v.decision));
  } else if (k === 'why') {
    sec.append(...(v.notes || []).map(note));
  } else if (k === 'how') {
    sec.append(h('div', { class: 'tablewrap' }, h('table', { class: 't' }, h('thead', null, h('tr', null, h('th', null, 'Step'), h('th', null, 'What happens'), h('th', null, 'Who'))),
      h('tbody', null, ...v.map(s => h('tr', null, h('td', null, h('strong', null, s.step)), h('td', null, rich(s.text)), h('td', null, s.who)))))));
    sec.append(tagChip('Practice'), h('span', { class: 'muted small' }, ' The development method is professional practice, not law.'));
  } else if (k === 'anatomy') {
    for (const a of v) sec.append(h('div', { class: 'card' }, h('h4', null, a.section), h('p', null, h('strong', null, 'Must contain: '), a.must), h('p', null, h('strong', null, 'Good: '), a.good), h('p', null, h('strong', null, 'Weak: '), a.weak), a.cite ? cites(a.cite) : null));
  } else if (k === 'defects') {
    sec.append(h('p', { class: 'muted small' }, 'Ranked by consequence for the client and the firm.'));
    sec.append(h('ol', null, ...v.map(x => h('li', null, h('strong', null, x.defect), h('span', { class: 'why' }, x.consequence), x.cite ? cites(x.cite) : null))));
  } else if (k === 'review') {
    sec.append(h('h4', null, '5-minute review: is the main message right, supported and usable?'), h('ul', null, ...v.five.map(t => h('li', null, t))));
    sec.append(h('h4', null, '20-minute review: trace findings to evidence, clause, rating, recommendation, owner and date'), h('ul', null, ...v.twenty.map(t => h('li', null, t))));
    sec.append(h('h4', null, 'Full review: completeness, consistency, legal accuracy, assumptions, limits and tone'), h('ul', null, ...v.full.map(t => h('li', null, t))));
    if (v.deep) for (const dd of v.deep) sec.append(h('div', { class: 'card' }, h('h4', null, dd.title), rich(dd.text), dd.cite ? cites(dd.cite) : null));
  } else if (k === 'teamQs') {
    for (const t of v) sec.append(h('div', { class: 'card' }, h('p', null, h('strong', null, t.q)), h('p', null, h('strong', null, 'Good answer: '), t.good), h('p', null, h('strong', null, 'Worry if you hear: '), t.worry)));
  } else if (k === 'clientQs') {
    for (const t of v) sec.append(h('div', { class: 'card' }, h('p', null, h('strong', null, t.q)), rich(t.a), cites(t.cite, t.cite?.length ? null : 'Practice')));
  } else if (k === 'signoff') {
    sec.append(h('div', { class: 'card signoff' }, h('p', { class: 'muted small' }, 'Items marked STOP must be fixed before the document goes out.'),
      h('ul', { class: 'clean' }, ...v.map(s => h('li', null, h('label', { class: 'check' }, h('input', { type: 'checkbox' }), h('span', null, s.stop ? h('strong', null, 'STOP · ') : null, s.item)))))),
      h('div', { class: 'btnrow noprint' }, h('button', { class: 'btn', onclick: () => window.print() }, 'Print checklist')));
  }
}

// ---------------------------------------------------------------- Labs
function labItem(l) {
  const r = get().labs[l.id];
  return h('a', { class: `list-item${r ? ' done' : ''}`, href: `#/lab/${l.id}` }, h('span', { class: 'li-main' }, h('span', { class: 'li-title' }, l.title), h('span', { class: 'li-sub' }, `${dById(l.deliverable)?.title || ''} · ${l.errors.length} planted errors`)), h('span', { class: 'li-meta' }, r ? `best ${Math.round((r.best || 0) * 100)}%` : `${l.minutes || 15} min`));
}

export function labList() {
  setTitle('Review labs', true);
  const nodes = [h('h2', null, 'Review labs'), h('p', { class: 'muted' }, 'Fictional drafts with planted errors of mixed severity, plus some correct passages that look suspicious. Mark what you would send back, rate it, then compare.')];
  for (const d of C.deliverables.slice().sort((a, b) => a.n - b.n)) {
    const ls = C.labs.filter(l => l.deliverable === d.id && !l.finalTest);
    if (ls.length) { nodes.push(h('div', { class: 'section-label' }, `${d.n}. ${d.title}`)); nodes.push(...ls.map(labItem)); }
  }
  if (C.consistency.length) { nodes.push(h('div', { class: 'section-label' }, 'Consistency drills')); C.consistency.forEach(x => nodes.push(h('a', { class: `list-item${get().drills2[x.id] ? ' done' : ''}`, href: `#/consistency/${x.id}` }, h('span', { class: 'li-main' }, h('span', { class: 'li-title' }, x.title)), h('span', { class: 'li-meta' }, `${x.minutes || 12} min`)))); }
  if (C.buildorder.length) { nodes.push(h('div', { class: 'section-label' }, 'Build order drills')); C.buildorder.forEach(x => nodes.push(h('a', { class: `list-item${get().drills2[x.id] ? ' done' : ''}`, href: `#/buildorder/${x.id}` }, h('span', { class: 'li-main' }, h('span', { class: 'li-title' }, x.title)), h('span', { class: 'li-meta' }, `${x.minutes || 10} min`)))); }
  if (C.labs.length + C.consistency.length + C.buildorder.length === 0) nodes.push(h('div', { class: 'card' }, h('p', null, 'Being prepared.')));
  mount(...nodes);
}

function renderDoc(doc, segEl) {
  const out = h('div', { class: 'doc' });
  for (const block of doc) {
    if (block.h) out.append(h('h4', null, block.h));
    if (block.segs) out.append(h('p', null, ...block.segs.map((s, i) => [segEl(s), i < block.segs.length - 1 ? ' ' : ''])));
    if (block.table) {
      out.append(h('div', { class: 'tablewrap' }, h('table', { class: 'doc-table' }, h('thead', null, h('tr', null, ...block.table.head.map(c => h('th', null, c)))),
        h('tbody', null, ...block.table.rows.map(r => h('tr', null, ...r.map(c => h('td', null, typeof c === 'string' ? c : segEl(c)))))))));
    }
  }
  return out;
}

export function scoreLab(lab, marks) {
  let earned = 0, total = 0;
  const hits = [], missed = [];
  for (const e of lab.errors) {
    const w = SEV_W[e.sev]; total += w;
    const m = marks[e.seg];
    if (m) {
      const diff = Math.abs(SEVS.indexOf(m) - SEVS.indexOf(e.sev));
      const credit = diff === 0 ? 1 : diff === 1 ? 0.75 : 0.5;
      earned += w * credit; hits.push({ e, mark: m, credit });
    } else missed.push(e);
  }
  const errSegs = new Set(lab.errors.map(e => e.seg));
  const falseAlarms = Object.keys(marks).filter(s => !errSegs.has(s));
  const score = Math.max(0, (earned - falseAlarms.length) / total);
  return { score, hits, missed, falseAlarms, earned, total };
}

export function lab(id, ctx = null) {
  const l = C.labs.find(x => x.id === id);
  setTitle(l ? l.title : 'Review lab', true);
  if (!l) { mount(h('p', null, 'Lab not found.')); return; }
  const rec = get().labs[id] || {};
  const marks = {};
  let revealed = false;
  const segEls = {};
  const segEl = (s) => {
    const el = h('span', { class: 'seg', role: 'button', tabindex: '0', dataset: { seg: s.id } }, s.t);
    segEls[s.id] = el;
    const open = () => { if (!revealed) pick(s, el); };
    el.addEventListener('click', open);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    return el;
  };
  const counter = h('span', { class: 'muted small' });
  const refresh = () => { counter.textContent = `${Object.keys(marks).length} marked`; };
  const pick = (s, el) => {
    const close = modal('Mark this passage', h('div', null, h('div', { class: 'clause-text' }, s.t), h('p', null, 'How serious is the problem?'),
      h('div', { class: 'sev' }, ...SEVS.map(sv => h('button', { class: `btn${marks[s.id] === sv ? ' primary' : ''}`, onclick: () => { marks[s.id] = sv; el.classList.add('marked'); el.title = sv; refresh(); close(); } }, sv)),
        h('button', { class: 'btn', onclick: () => { delete marks[s.id]; el.classList.remove('marked'); el.title = ''; refresh(); close(); } }, 'No problem'))));
  };
  const doc = renderDoc(l.doc, segEl);
  const result = h('div');
  const submit = h('button', { class: 'btn primary', onclick: () => reveal() }, 'Compare with the answer key');
  const reveal = () => {
    revealed = true; submit.disabled = true;
    const r = scoreLab(l, marks);
    for (const hit of r.hits) segEls[hit.e.seg]?.classList.add('hit');
    for (const m of r.missed) segEls[m.seg]?.classList.add('miss');
    for (const f of r.falseAlarms) segEls[f]?.classList.add('false');
    for (const dcy of l.decoys || []) segEls[dcy.seg]?.classList.add('decoy');
    const best = Math.max(rec.best || 0, r.score);
    get().labs[id] = { ...rec, marks, best, last: r.score, at: new Date().toISOString() }; save();
    if (ctx) ctx.onComplete();
    const ta = h('textarea', { 'aria-label': 'Your review comment to the team', placeholder: 'Write the comment you would send to the team: the problem, why it matters, and the fix.', autocapitalize: 'sentences', spellcheck: 'true' });
    if (rec.comment) ta.value = rec.comment;
    const modelBox = h('div');
    result.replaceChildren(
      h('div', { class: 'card' }, h('div', { class: 'score' }, `${Math.round(r.score * 100)}%`), h('p', null, `Found ${r.hits.length} of ${l.errors.length} planted errors · ${r.falseAlarms.length} false alarm${r.falseAlarms.length === 1 ? '' : 's'} · best ${Math.round(best * 100)}%`),
        h('div', { class: 'legend' }, h('span', { class: 'seg hit' }, 'found'), h('span', { class: 'seg miss' }, 'missed'), h('span', { class: 'seg false' }, 'false alarm'), h('span', { class: 'seg decoy' }, 'looks suspicious, is correct'))),
      h('h3', null, 'Answer key'),
      ...l.errors.map(e => { const m = marks[e.seg]; return h('div', { class: 'card' }, h('div', null, h('span', { class: 'chip' }, e.sev), m ? h('span', { class: 'chip status-in' }, `You: ${m}`) : h('span', { class: 'chip status-later' }, 'Missed')),
        h('p', null, h('strong', null, 'Passage: '), segText(l, e.seg)), h('p', null, h('strong', null, 'Problem: '), e.issue), h('p', null, h('strong', null, 'Why it matters: '), e.why), h('p', null, h('strong', null, 'Fix: '), e.fix), cites(e.cite, e.cite?.length ? null : 'Practice')); }),
      r.falseAlarms.length ? h('h3', null, 'False alarms') : null,
      ...r.falseAlarms.map(sid => { const dcy = (l.decoys || []).find(x => x.seg === sid); return h('div', { class: 'card' }, h('p', null, h('strong', null, 'Passage: '), segText(l, sid)), h('p', null, dcy ? dcy.why : 'This passage is acceptable as drafted.'), dcy?.cite ? cites(dcy.cite) : null); }),
      (l.decoys || []).length ? h('h3', null, 'Correct passages that look suspicious') : null,
      ...(l.decoys || []).map(dcy => h('div', { class: 'card' }, h('p', null, h('strong', null, 'Passage: '), segText(l, dcy.seg)), h('p', null, dcy.why), dcy.cite ? cites(dcy.cite) : null)),
      h('h3', null, 'Write the review comment'), ta,
      h('div', { class: 'btnrow' }, h('button', { class: 'btn', onclick: () => {
        get().labs[id].comment = ta.value; save();
        modelBox.replaceChildren(h('h4', null, 'Model comment'), h('div', { class: 'card' }, rich(l.modelComment)));
      } }, 'Show model comment')), modelBox,
      ctx ? ctx.finish() : h('div', { class: 'btnrow' }, h('a', { class: 'btn primary', href: '#/labs' }, 'All labs'), h('button', { class: 'btn', onclick: () => lab(id) }, 'Try again')));
    result.scrollIntoView({ behavior: 'smooth' });
  };
  mount(h('h2', null, l.title), h('div', null, fictionLabel(), h('span', { class: 'chip' }, dById(l.deliverable)?.title || ''), h('span', { class: 'chip' }, `${l.minutes || 15} min`)),
    h('div', { class: 'card' }, rich(l.context)),
    h('p', { class: 'muted small' }, `Tap any sentence or cell you would challenge and rate it Critical, Major or Minor. ${l.errors.length >= 6 ? '6 to 10' : 'Several'} errors are planted. Some correct passages look suspicious.`),
    doc, h('div', { class: 'btnrow' }, counter, submit), result);
  refresh();
}

function segText(l, sid) {
  for (const b of l.doc) {
    for (const s of b.segs || []) if (s.id === sid) return s.t;
    for (const r of b.table?.rows || []) for (const c of r) if (typeof c === 'object' && c.id === sid) return c.t;
  }
  return sid;
}

// ---------------------------------------------------------------- Consistency drill
export function consistency(id, ctx = null) {
  const x = C.consistency.find(c => c.id === id);
  setTitle(x ? x.title : 'Consistency drill', true);
  if (!x) { mount(h('p', null, 'Drill not found.')); return; }
  const marked = new Set(); let revealed = false; const els = {};
  const segEl = (s) => { const el = h('span', { class: 'seg', role: 'button', tabindex: '0' }, s.t); els[s.id] = el; const t = () => { if (revealed) return; if (marked.has(s.id)) { marked.delete(s.id); el.classList.remove('marked'); } else { marked.add(s.id); el.classList.add('marked'); } }; el.addEventListener('click', t); el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); t(); } }); return el; };
  const docs = x.docs.map(d => h('div', null, h('h3', null, d.title), renderDoc(d.doc, segEl)));
  const out = h('div');
  const btn = h('button', { class: 'btn primary', onclick: () => {
    revealed = true; btn.disabled = true;
    const conflictSegs = new Set(x.conflicts.flatMap(c => c.segs));
    let found = 0;
    for (const c of x.conflicts) { const f = c.segs.some(s => marked.has(s)); if (f) found++; c.segs.forEach(s => els[s]?.classList.add(f ? 'hit' : 'miss')); }
    const falses = [...marked].filter(s => !conflictSegs.has(s));
    falses.forEach(s => els[s]?.classList.add('false'));
    const score = Math.max(0, (found - 0.25 * falses.length) / x.conflicts.length);
    const prev = get().drills2[id];
    get().drills2[id] = { score, best: Math.max(prev?.best || 0, score), at: new Date().toISOString() }; save();
    if (ctx) ctx.onComplete();
    out.replaceChildren(h('div', { class: 'card' }, h('div', { class: 'score' }, `${found} of ${x.conflicts.length} conflicts found`), h('p', null, `${falses.length} false alarm${falses.length === 1 ? '' : 's'}.`)),
      ...x.conflicts.map((c, i) => h('div', { class: 'card' }, h('h4', null, `Conflict ${i + 1}`), h('p', null, c.issue), h('p', null, h('strong', null, 'Fix: '), c.fix), cites(c.cite, c.cite?.length ? null : 'Practice'))),
      ctx ? ctx.finish() : h('a', { class: 'btn', href: '#/labs' }, 'All drills'));
  } }, 'Check my answer');
  mount(h('h2', null, x.title), fictionLabel(), h('div', { class: 'card' }, rich(x.context)), h('p', { class: 'muted small' }, 'Tap every passage involved in a contradiction between the two documents.'), ...docs, h('div', { class: 'btnrow' }, btn), out);
}

// ---------------------------------------------------------------- Build order drill
export function buildorder(id, ctx = null) {
  const x = C.buildorder.find(c => c.id === id);
  setTitle(x ? x.title : 'Build order', true);
  if (!x) { mount(h('p', null, 'Drill not found.')); return; }
  let order = shuffle(x.steps.map(s => s.id));
  if (order.every((s, i) => s === x.steps[i].id)) order = order.reverse();
  const listBox = h('ol', { class: 'clean' });
  const draw = () => {
    listBox.replaceChildren(...order.map((sid, i) => {
      const s = x.steps.find(t => t.id === sid);
      return h('li', { class: 'list-item' }, h('span', { class: 'li-main' }, h('span', { class: 'li-title' }, `${i + 1}. ${s.t}`)),
        h('button', { class: 'btn small', 'aria-label': 'Move up', disabled: i === 0, onclick: () => { [order[i - 1], order[i]] = [order[i], order[i - 1]]; draw(); } }, '↑'),
        h('button', { class: 'btn small', 'aria-label': 'Move down', disabled: i === order.length - 1, onclick: () => { [order[i + 1], order[i]] = [order[i], order[i + 1]]; draw(); } }, '↓'));
    }));
  };
  const ta = h('textarea', { 'aria-label': 'What breaks if a step is skipped', placeholder: 'Pick one step and say what breaks if it is skipped.' });
  const out = h('div');
  const btn = h('button', { class: 'btn primary', onclick: () => {
    btn.disabled = true;
    const correct = order.filter((sid, i) => sid === x.steps[i].id).length;
    const score = correct / x.steps.length;
    const prev = get().drills2[id];
    get().drills2[id] = { score, best: Math.max(prev?.best || 0, score), at: new Date().toISOString() }; save();
    if (ctx) ctx.onComplete();
    out.replaceChildren(h('div', { class: 'card' }, h('div', { class: 'score' }, `${correct} of ${x.steps.length} in the right position`)),
      h('h3', null, 'Correct order, and what breaks if a step is skipped'),
      h('ol', null, ...x.steps.map(s => h('li', null, h('strong', null, s.t), h('span', { class: 'why' }, s.skip)))),
      x.note ? h('div', { class: 'note Practice' }, h('span', { class: 'tag' }, 'Practice'), rich(x.note)) : null,
      ctx ? ctx.finish() : h('a', { class: 'btn', href: '#/labs' }, 'All drills'));
  } }, 'Check order');
  mount(h('h2', null, x.title), h('div', { class: 'card' }, rich(x.context)), h('p', { class: 'muted small' }, 'Use the arrows to put the steps in order.'), listBox, ta, h('div', { class: 'btnrow' }, btn), out);
  draw();
}

// ---------------------------------------------------------------- Private pack content
export async function privateView(id) {
  setTitle('Private pack', true);
  if (!C.priv) {
    const has = await PP.hasPack();
    mount(h('h2', null, 'Private pack'), h('div', { class: 'card' }, h('p', null, has ? 'A private pack is stored on this device but locked.' : 'No private pack is loaded on this device.'),
      has ? h('button', { class: 'btn primary', onclick: () => PP.promptUnlock(() => privateView(id)) }, 'Unlock') : h('a', { class: 'btn', href: '#/settings' }, 'Load a pack in Settings')));
    return;
  }
  const p = C.priv;
  if (!id) {
    const nodes = [h('h2', null, p.title || 'Private pack'), h('p', { class: 'muted' }, `Version ${p.version || '—'} · built ${p.built || '—'} · held in memory only while unlocked.`)];
    if (p.inventory?.length) {
      nodes.push(h('h3', null, 'Inventory of samples'));
      nodes.push(h('div', { class: 'tablewrap' }, h('table', { class: 't' }, h('thead', null, h('tr', null, ...['Sample', 'Deliverable type', 'Phase', 'Reader', 'Law relied on'].map(t => h('th', null, t)))),
        h('tbody', null, ...p.inventory.map(r => h('tr', null, h('td', null, r.label), h('td', null, r.type), h('td', null, r.phase), h('td', null, r.reader), h('td', null, r.law)))))));
    }
    if (p.reviews?.length) { nodes.push(h('h3', null, 'Real sample reviews')); p.reviews.forEach(r => nodes.push(h('a', { class: 'list-item', href: `#/private/${r.id}` }, h('span', { class: 'li-main' }, h('span', { class: 'li-title' }, r.title), h('span', { class: 'li-sub' }, r.summary || ''))))); }
    if (p.lessons?.length) { nodes.push(h('h3', null, 'What the firm’s samples teach')); p.lessons.forEach(ls => nodes.push(h('div', { class: 'card' }, h('h4', null, ls.title), rich(ls.text), ls.tag ? tagChip(ls.tag) : null))); }
    if (p.cards?.length) nodes.push(h('p', null, `${p.cards.length} private flashcards are in your review queue while the pack is unlocked.`));
    nodes.push(h('div', { class: 'btnrow' }, h('a', { class: 'btn', href: '#/deliverables?view=firm' }, 'Firm list'), h('button', { class: 'btn', onclick: () => PP.exportNotesBackup() }, 'Back up private notes (encrypted)')));
    return mount(...nodes);
  }
  const r = (p.reviews || []).find(x => x.id === id);
  if (!r) return mount(h('p', null, 'Not found in the pack.'));
  const nodes = [h('h2', null, r.title), r.summary ? h('p', { class: 'muted' }, r.summary) : null, h('p', { class: 'muted small' }, 'Review each section yourself first. Write your notes, then reveal the assessment. Notes are encrypted on this device.')];
  for (const [i, sec] of r.sections.entries()) {
    const noteId = `${r.id}-${i}`;
    const ta = h('textarea', { 'aria-label': `Your notes on ${sec.heading}`, placeholder: 'Your review notes for this section.' });
    PP.getNote(noteId).then(t => { if (t) ta.value = t; });
    ta.addEventListener('change', () => PP.saveNote(noteId, ta.value));
    const hid = h('div', { class: 'hidden' }, ...(sec.points || []).map(pt => h('div', { class: 'card' }, h('div', null, pt.severity ? h('span', { class: 'chip' }, pt.severity) : null, pt.tag ? tagChip(pt.tag) : null), h('p', null, h('strong', null, pt.issue)), pt.evidence ? h('p', { class: 'small' }, h('strong', null, 'Evidence in the sample: '), pt.evidence) : null, pt.fix ? h('p', { class: 'small' }, h('strong', null, 'Fix: '), pt.fix) : null, cites(pt.cite))));
    nodes.push(h('div', { class: 'card' }, h('h3', null, sec.heading), sec.what ? h('p', null, sec.what) : null, ta,
      h('div', { class: 'btnrow' }, h('button', { class: 'btn', onclick: (e) => { PP.saveNote(noteId, ta.value); hid.classList.remove('hidden'); e.target.disabled = true; } }, 'Compare with the assessment')), hid));
  }
  mount(...nodes);
}
