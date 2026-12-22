// Readiness scores for the three outcomes. Formulas are shown on screen (FORMULAS).
import { C } from './content.js';
import { get } from './store.js';
import { retention, allCards } from './srs.js';

export const FORMULAS = {
  cxo: 'Hold your own with CXOs and boards = 50% Boardroom (each question you rate: nailed it 1, partly 0.5, missed 0; divided by all boardroom questions) + 50% Scenarios (share of "Issue spotted", "Action clear" and "Business language used" ticked, across all scenarios). Questions not yet attempted count as 0.',
  clause: 'Answer clause-level questions = 50% law quiz and test questions answered correctly at the latest attempt (out of all law questions) + 25% clause drills answered correctly (out of all drills) + 25% law flashcards whose last rating was Good (out of all law cards). Not attempted counts as 0.',
  delivery: 'Lead and review delivery = 45% review labs (best score per lab: planted errors found, weighted Critical 3, Major 2, Minor 1, with partial credit for a wrong severity, minus 1 point per false alarm; averaged over all labs) + 25% deliverable questions answered correctly (out of all) + 15% deliverable flashcards rated Good (out of all) + 15% consistency and build-order drills (best score, averaged over all).'
};

const pct = (a, b) => (b ? a / b : 0);

export function labBest(labId) {
  const l = get().labs[labId];
  return l?.best ?? 0;
}

export function scores() {
  const s = get();
  // Outcome 1
  const board = C.boardroom.reduce((t, q) => t + (s.board[q.id]?.rating ?? 0), 0);
  const boardP = pct(board, C.boardroom.length);
  const scen = C.scenarios.reduce((t, sc) => {
    const ch = s.scen[sc.id]?.checks || {};
    return t + ((ch.issue ? 1 : 0) + (ch.action ? 1 : 0) + (ch.business ? 1 : 0)) / 3;
  }, 0);
  const scenP = pct(scen, C.scenarios.length);
  const cxo = 0.5 * boardP + 0.5 * scenP;

  // Outcome 2
  const lawQs = C.questions.filter(q => (q.part || 'A') === 'A' && q.set !== 'diag');
  const lawOk = lawQs.filter(q => s.answers[q.id]?.ok).length;
  const drillOk = C.drills.filter(d => s.answers[d.id]?.ok).length;
  const lawCards = retention(c => (c.part || 'A') === 'A' && !c.auto && !c.private);
  const qP = pct(lawOk, lawQs.length), dP = pct(drillOk, C.drills.length), kP = pct(lawCards.known, lawCards.total);
  const clause = 0.5 * qP + 0.25 * dP + 0.25 * kP;

  // Outcome 3
  const labIds = C.labs.map(l => l.id);
  const labP = labIds.length ? labIds.reduce((t, id) => t + labBest(id), 0) / labIds.length : 0;
  const delQs = C.questions.filter(q => q.part === 'B');
  const delOk = delQs.filter(q => s.answers[q.id]?.ok).length;
  const delCards = retention(c => c.part === 'B' && !c.auto && !c.private);
  const xs = [...C.consistency, ...C.buildorder];
  const xP = xs.length ? xs.reduce((t, x) => t + (s.drills2[x.id]?.best ?? 0), 0) / xs.length : 0;
  const dqP = pct(delOk, delQs.length), dkP = pct(delCards.known, delCards.total);
  const delivery = 0.45 * labP + 0.25 * dqP + 0.15 * dkP + 0.15 * xP;

  return {
    cxo: { score: cxo, parts: [['Boardroom', boardP, `${Object.keys(s.board).length} of ${C.boardroom.length} attempted`], ['Scenarios', scenP, `${Object.keys(s.scen).length} of ${C.scenarios.length} attempted`]] },
    clause: { score: clause, parts: [['Law questions', qP, `${lawOk} of ${lawQs.length} correct`], ['Clause drills', dP, `${drillOk} of ${C.drills.length} correct`], ['Law flashcards', kP, `${lawCards.known} of ${lawCards.total} rated Good`]] },
    delivery: { score: delivery, parts: [['Review labs', labP, `${labIds.filter(id => get().labs[id]).length} of ${labIds.length} attempted`], ['Deliverable questions', dqP, `${delOk} of ${delQs.length} correct`], ['Deliverable flashcards', dkP, `${delCards.known} of ${delCards.total} rated Good`], ['Consistency and build order', xP, `${xs.filter(x => s.drills2[x.id]).length} of ${xs.length} attempted`]] }
  };
}

// Topic accuracy from questions, drills, cards and labs.
export function topicStats() {
  const s = get();
  const st = {};
  const add = (topic, ok) => { if (!topic) return; const t = st[topic] || (st[topic] = { ok: 0, n: 0 }); t.n += 1; if (ok) t.ok += 1; };
  for (const q of C.questions) { const a = s.answers[q.id]; if (a) add(q.topic, a.ok); }
  for (const d of C.drills) { const a = s.answers[d.id]; if (a) add(d.topic, a.ok); }
  for (const c of allCards()) { const cs = s.cards[c.id]; if (cs?.lastRating) add(c.topic, cs.lastRating === 'good'); }
  for (const l of C.labs) { const r = s.labs[l.id]; if (r?.best !== undefined) { add(l.topic || l.deliverable, r.best >= 0.8); } }
  return st;
}

export function weakest(part, n = 5) {
  const st = topicStats();
  const topics = C.topics.filter(t => !part || t.part === part);
  const attempted = topics.filter(t => st[t.id]).map(t => ({ ...t, acc: st[t.id].ok / st[t.id].n, n: st[t.id].n }))
    .sort((a, b) => a.acc - b.acc || b.n - a.n);
  const out = attempted.slice(0, n);
  if (out.length < n) for (const t of topics) { if (out.length >= n) break; if (!st[t.id]) out.push({ ...t, acc: null, n: 0 }); }
  return out;
}
