// Day and date logic: current day, today's plan, catch-up, days remaining.
import { C, dayInfo } from './content.js';
import { today } from './law.js';
import { isDone } from './store.js';

function isoToDate(iso) { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); }
export function daysBetween(a, b) { return Math.round((isoToDate(b) - isoToDate(a)) / 86400000); }

export function currentDay() {
  const n = daysBetween(C.meta.startDate, today()) + 1;
  if (n < 1) return { mode: 'pre', n: 1, offset: n };
  if (n > C.meta.days) return { mode: 'revision', n: C.meta.days };
  return { mode: 'course', n };
}

export function blocksOf(n, which = 'core') {
  const d = C.days[n - 1];
  if (!d) return [];
  return d[which].map(id => C.blocks[id]).filter(Boolean);
}

export function minutesLeft(n, which = 'core') {
  return blocksOf(n, which).filter(b => !isDone(b.id)).reduce((s, b) => s + (b.minutes || 0), 0);
}

export function catchUp(n) {
  const out = [];
  for (let k = 1; k < n; k++) for (const b of blocksOf(k, 'core')) if (!isDone(b.id)) out.push(b);
  return out;
}

export function nextBlock() {
  const cd = currentDay();
  if (cd.mode === 'revision') return null;
  const cu = catchUp(cd.n);
  if (cu.length) return cu[0];
  const core = blocksOf(cd.n, 'core').find(b => !isDone(b.id));
  if (core) return core;
  return blocksOf(cd.n, 'deeper').find(b => !isDone(b.id)) || null;
}

export function daysRemaining() {
  const t = today();
  const lawEnd = dayInfo(7).iso, end = dayInfo(C.meta.days).iso;
  return { toLaw: Math.max(0, daysBetween(t, lawEnd)), toEnd: Math.max(0, daysBetween(t, end)) };
}

export function dayProgress(n) {
  const core = blocksOf(n, 'core');
  const done = core.filter(b => isDone(b.id)).length;
  return { done, total: core.length };
}
