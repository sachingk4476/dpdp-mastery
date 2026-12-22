import { C, dayInfo } from '../content.js';
import { h, mount, setTitle, fmtDate, fmtDayName, rich } from '../ui.js';
import { blocksOf, dayProgress, currentDay } from '../schedule.js';
import { isDone, markDone, get, save, recordAnswer } from '../store.js';
import { blockItem } from './today.js';
import { cites, note, mcq, setSidePanel, clausePanel } from '../components.js';
import { setKeys } from '../keys.js';
import * as Practise from './practise.js';
import * as Deliv from './deliverables.js';
import * as Summary from './summary.js';

export function hub() {
  setTitle('Learn');
  const cd = currentDay();
  const nodes = [h('h2', null, 'Twelve-day path'), h('p', { class: 'muted' }, 'All days are open. Part A: the law (Days 1–7). Part B: project deliverables (Days 8–12).')];
  for (const part of ['A', 'B']) {
    nodes.push(h('div', { class: 'section-label' }, part === 'A' ? 'Part A · The DPDP law' : 'Part B · Project deliverables'));
    for (let n = 1; n <= C.meta.days; n++) {
      const info = dayInfo(n);
      if (info.part !== part) continue;
      const p = dayProgress(n);
      const theme = info.ready ? info.data.theme : info.theme;
      nodes.push(h('a', { class: `list-item${p.total && p.done === p.total ? ' done' : ''}`, href: `#/day/${n}` },
        h('span', { class: 'li-main' }, h('span', { class: 'li-title' }, `Day ${n}: ${theme}`),
          h('span', { class: 'li-sub' }, `${fmtDayName(info.iso)} ${fmtDate(info.iso)}${cd.mode === 'course' && cd.n === n ? ' · today' : ''}`)),
        h('span', { class: 'li-meta' }, info.ready ? `${p.done}/${p.total}` : 'Being prepared')));
    }
  }
  nodes.push(h('div', { class: 'section-label' }, 'Reference'));
  nodes.push(link('#/deliverables', 'Deliverable map and library', 'All 18 standard deliverables by project phase'));
  nodes.push(link('#/summary', 'One-page summary', 'Printable: timeline, key numbers, penalties, roles, ten points'));
  nodes.push(link('#/mistakes', 'Common mistakes', 'Wrong claims, correct positions, citations'));
  nodes.push(link('#/clauses', 'Clause explorer', 'Full Act and Rules, searchable'));
  if (C.priv) nodes.push(link('#/private', 'Private pack', 'Content loaded from your private pack'));
  mount(...nodes);
}

function link(href, title, sub) {
  return h('a', { class: 'list-item', href }, h('span', { class: 'li-main' }, h('span', { class: 'li-title' }, title), h('span', { class: 'li-sub' }, sub)));
}

export function day(n) {
  const info = dayInfo(n);
  setTitle(`Day ${n}`, true);
  if (!info.ready) {
    mount(h('h2', null, `Day ${n}: ${info.theme}`), h('p', { class: 'muted' }, `${fmtDayName(info.iso)} ${fmtDate(info.iso)}`), h('div', { class: 'card' }, h('p', null, 'Being prepared.')));
    return;
  }
  const d = info.data;
  const core = blocksOf(n), deeper = blocksOf(n, 'deeper');
  mount(
    h('h2', null, `Day ${n}: ${d.theme}`),
    h('p', { class: 'muted' }, `${fmtDayName(info.iso)} ${fmtDate(info.iso)} · Part ${info.part}`),
    d.summary ? h('div', { class: 'prose' }, rich(d.summary)) : null,
    h('div', { class: 'section-label' }, `Core path · ${core.reduce((s, b) => s + b.minutes, 0)} min`),
    ...core.map(blockItem),
    h('div', { class: 'section-label' }, `Go deeper (optional) · ${deeper.reduce((s, b) => s + b.minutes, 0)} min`),
    ...deeper.map(blockItem),
    h('div', { class: 'btnrow' }, n > 1 ? h('a', { class: 'btn', href: `#/day/${n - 1}` }, `‹ Day ${n - 1}`) : null, n < C.meta.days ? h('a', { class: 'btn', href: `#/day/${n + 1}` }, `Day ${n + 1} ›`) : null)
  );
}

export function finishBar(b) {
  const nextId = nextInDay(b);
  const done = isDone(b.id);
  return h('div', { class: 'btnrow' },
    done ? h('span', { class: 'chip status-in' }, 'Block done') : h('button', { class: 'btn', onclick: (e) => { markDone(b.id); e.target.replaceWith(h('span', { class: 'chip status-in' }, 'Block done')); } }, 'Mark block done'),
    nextId ? h('a', { class: 'btn primary', href: `#/block/${nextId}`, onclick: () => markDone(b.id) }, 'Next block ›') : h('a', { class: 'btn primary', href: '#/today', onclick: () => markDone(b.id) }, 'Back to Today'));
}

function nextInDay(b) {
  const d = C.days[b.day - 1];
  if (!d) return null;
  const list = [...d.core, ...d.deeper];
  const i = list.indexOf(b.id);
  return i >= 0 && i + 1 < list.length ? list[i + 1] : null;
}

export function block(id, q) {
  const b = C.blocks[id];
  if (!b) { setTitle('Not found', true); mount(h('p', null, 'This block does not exist.'), h('a', { href: '#/today' }, 'Go to Today')); return; }
  const ctx = { block: b, onComplete: () => markDone(b.id), finish: () => finishBar(b) };
  switch (b.type) {
    case 'lesson': return lesson(b, q);
    case 'cards': return Practise.cards({ ...(b.filter || {}), limit: b.limit || 20 }, ctx);
    case 'drill': return Practise.drills({ ...(b.filter || {}), limit: b.limit || 10 }, ctx);
    case 'scenario': return Practise.scenario(b.ref, ctx);
    case 'boardroom': return Practise.boardroomSession(b.refs, ctx);
    case 'quiz': case 'test': return Practise.test(b.ref, ctx);
    case 'revision': return Practise.revision({ limit: b.limit || 6 }, ctx);
    case 'deliverable': return Deliv.lesson(b.ref, { sections: b.sections }, ctx);
    case 'lab': return Deliv.lab(b.ref, ctx);
    case 'consistency': return Deliv.consistency(b.ref, ctx);
    case 'buildorder': return Deliv.buildorder(b.ref, ctx);
    case 'page': return b.page === 'summary' ? Summary.render(ctx) : b.page === 'mistakes' ? Practise.mistakes(ctx) : Practise.hub();
    default: mount(h('p', null, `Unknown block type ${b.type}`));
  }
}

// ---- Lesson: short screens; point, explanation, clause, client meaning, check question. Ends with "Say it to a CXO".
export function lesson(b, q) {
  setTitle(b.title, true);
  const screens = b.screens;
  const total = screens.length + 1; // + CXO screen
  let i = q && q.s ? Math.min(+q.s, total - 1) : (get().lessonPos[b.id] || 0);
  if (i >= total) i = 0;
  const side = h('aside', { class: 'clause-side' });
  const mainCol = h('div', { class: 'lesson-main' });
  const wrap = h('div', { class: 'lesson-wrap split' }, mainCol, side);
  setSidePanel(side);

  const draw = () => {
    get().lessonPos[b.id] = i; save();
    mainCol.replaceChildren();
    side.replaceChildren();
    const dots = h('div', { class: 'screen-dots', 'aria-label': `Screen ${i + 1} of ${total}` }, ...Array.from({ length: total }, (_, k) => h('span', { class: k <= i ? 'on' : '' })));
    mainCol.append(h('div', { class: 'muted small' }, `Day ${b.day} · ${b.minutes} min · screen ${i + 1} of ${total}`), dots);
    if (i < screens.length) {
      const s = screens[i];
      mainCol.append(h('div', { class: 'point' }, s.point));
      for (const n of s.body || []) mainCol.append(note(n));
      if (s.clause && s.clause.length) {
        mainCol.append(h('div', { class: 'clause-label' }, 'The clause'));
        mainCol.append(cites(s.clause));
        // On wide screens, show the first clause beside the lesson; on narrow screens, inline.
        const panel = clausePanel(s.clause[0], { compact: true });
        if (window.matchMedia('(min-width: 1180px)').matches) side.append(h('div', { class: 'card' }, panel));
        else mainCol.append(h('details', { class: 'orig' }, h('summary', null, 'Read the clause here'), panel));
      }
      if (s.client) mainCol.append(h('div', { class: 'client' }, h('strong', null, 'What it means for a client: '), rich(s.client)));
      if (s.check) {
        mainCol.append(h('div', { class: 'clause-label' }, 'Check'));
        mainCol.append(mcq({ ...s.check, cite: s.check.cite || s.clause }, (ok) => recordAnswer(`${b.id}-c${i}`, ok)));
      }
    } else {
      mainCol.append(h('div', { class: 'point' }, 'Say it to a CXO'));
      mainCol.append(h('p', { class: 'muted' }, 'Say this aloud in under 60 seconds. Then try it in your own words.'));
      mainCol.append(h('div', { class: 'cxo' }, rich(b.cxo.text), cites(b.cxo.cite, b.cxo.tag)));
      mainCol.append(h('p', { class: 'muted small' }, `${b.cxo.text.split(/\s+/).length} words`));
      mainCol.append(finishBar(b));
    }
    mainCol.append(h('div', { class: 'btnrow' },
      h('button', { class: 'btn', disabled: i === 0, onclick: () => { i--; draw(); window.scrollTo(0, 0); } }, '‹ Previous'),
      i < total - 1 ? h('button', { class: 'btn primary', onclick: () => { i++; draw(); window.scrollTo(0, 0); } }, 'Next ›') : null));
  };
  setKeys((e) => {
    if (e.key === 'ArrowRight' && i < total - 1) { i++; draw(); return true; }
    if (e.key === 'ArrowLeft' && i > 0) { i--; draw(); return true; }
    return false;
  });
  mount(wrap);
  draw();
}
