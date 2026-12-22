// Spaced repetition tuned for a 12-day course.
// Again: back into this session, due now. Hard: due later today (10 minutes). Good: next step in 1, 2, 4, 8, 16 days.
import { C } from './content.js';
import { get, save } from './store.js';

export const LADDER = [1, 2, 4, 8, 16];

function startOfDay(ms) { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); }

export function allCards() {
  const auto = Object.keys(get().qcards).map(qid => {
    const q = C.qById[qid];
    if (!q) return null;
    const right = q.options[q.answer];
    return { id: `qc-${qid}`, auto: true, topic: q.topic, day: q.day, part: q.part || 'A', front: q.q,
      back: `${right.t}\n\n${right.why || ''}`.trim(), cite: q.cite, tag: q.tag };
  }).filter(Boolean);
  const priv = C.priv?.cards || [];
  return [...C.cards, ...auto, ...priv];
}

export function cardState(id) { return get().cards[id] || null; }

export function isDue(id, now = Date.now()) {
  const s = cardState(id);
  return !!s && s.due <= now;
}

export function buildQueue({ filter = () => true, newLimit = 20, dueOnly = false } = {}) {
  const now = Date.now();
  const cards = allCards().filter(filter);
  const due = cards.filter(c => isDue(c.id, now)).sort((a, b) => cardState(a.id).due - cardState(b.id).due);
  const fresh = dueOnly ? [] : cards.filter(c => !cardState(c.id)).slice(0, newLimit);
  return [...due, ...fresh];
}

export function dueCount(filter = () => true) {
  const now = Date.now();
  return allCards().filter(filter).filter(c => isDue(c.id, now)).length;
}

export function rate(id, rating) {
  const now = Date.now();
  const s = get().cards[id] || { step: 0, reps: 0, lapses: 0, due: now };
  s.reps += 1; s.last = now; s.lastRating = rating;
  if (rating === 'again') { s.lapses += 1; s.step = 0; s.due = now; }
  else if (rating === 'hard') { s.due = now + 10 * 60 * 1000; }
  else { s.due = startOfDay(now) + LADDER[Math.min(s.step, LADDER.length - 1)] * 86400000; s.step = Math.min(s.step + 1, LADDER.length); }
  get().cards[id] = s;
  save();
  return s;
}

// Retention: share of cards whose last rating was "good" (and not overdue by more than a day).
export function retention(filter = () => true) {
  const cards = allCards().filter(filter);
  if (!cards.length) return { known: 0, total: 0 };
  const known = cards.filter(c => { const s = cardState(c.id); return s && s.lastRating === 'good'; }).length;
  return { known, total: cards.length };
}
