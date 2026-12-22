import { C, dayInfo } from '../content.js';
import { h, mount, setTitle, fmtDate, fmtDayName } from '../ui.js';
import { currentDay, blocksOf, minutesLeft, catchUp, nextBlock, daysRemaining, dayProgress } from '../schedule.js';
import { isDone, get } from '../store.js';
import { dueCount } from '../srs.js';
import { today } from '../law.js';
import { weakest } from '../readiness.js';

export function blockItem(b) {
  const sub = [typeLabel(b.type), b.optional ? 'optional' : null].filter(Boolean).join(' · ');
  return h('a', { class: `list-item${isDone(b.id) ? ' done' : ''}`, href: `#/block/${b.id}` },
    h('span', { class: 'li-main' }, h('span', { class: 'li-title' }, b.title), h('span', { class: 'li-sub' }, sub)),
    h('span', { class: 'li-meta' }, `${b.minutes} min`));
}

export function typeLabel(t) {
  return ({ lesson: 'Lesson', cards: 'Flashcards', drill: 'Clause drills', scenario: 'Scenario', boardroom: 'Boardroom', quiz: 'Quiz', test: 'Test', revision: 'Law revision',
    deliverable: 'Deliverable lesson', lab: 'Review lab', consistency: 'Consistency drill', buildorder: 'Build order drill', page: 'Reading' })[t] || t;
}

export function render() {
  setTitle('Today');
  const cd = currentDay();
  if (cd.mode === 'revision') return revisionMode();
  const n = cd.n;
  const info = dayInfo(n);
  const nodes = [];
  const rem = daysRemaining();
  const next = nextBlock();
  const prog = dayProgress(n);
  const hero = h('section', { class: 'today-hero' });
  if (cd.mode === 'pre') {
    hero.append(h('p', { class: 'eyebrow' }, `Course starts ${fmtDayName(info.iso)} ${fmtDate(info.iso)}`));
    hero.append(h('h2', null, 'Before Day 1: take the 10-question diagnostic'));
    hero.append(h('p', null, 'All days are open now. Start with the diagnostic so Readiness can track your starting point.'));
    hero.append(h('div', { class: 'btnrow' }, h('a', { class: 'btn primary big', href: '#/test/diag' }, get().tests.diag ? 'Retake diagnostic' : 'Continue'), h('a', { class: 'btn', href: '#/day/1' }, 'Preview Day 1')));
  } else {
    hero.append(h('p', { class: 'eyebrow' }, `Day ${n} of ${C.meta.days} · ${fmtDayName(info.iso)} ${fmtDate(info.iso)} · Part ${info.part}`));
    hero.append(h('h2', null, info.ready ? info.data.theme : info.theme || `Day ${n}`));
    if (!info.ready) hero.append(h('p', { class: 'muted' }, 'Being prepared.'));
    const left = info.ready ? minutesLeft(n) : 0;
    hero.append(h('div', { class: 'stats' },
      h('span', null, h('b', null, `${left} min`), ' left in core path'),
      h('span', null, h('b', null, `${prog.done}/${prog.total}`), ' core blocks done'),
      n < 7 ? h('span', null, h('b', null, rem.toLaw), rem.toLaw === 1 ? ' day to Day 7 (law)' : ' days to Day 7 (law)') : n === 7 ? h('span', null, 'Law mock today') : null,
      n < 12 ? h('span', null, h('b', null, rem.toEnd), rem.toEnd === 1 ? ' day to Day 12' : ' days to Day 12') : h('span', null, 'Final test today')));
    if (prog.total) hero.append(h('div', { class: 'progressbar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': prog.total, 'aria-valuenow': prog.done }, bar(prog.done / prog.total)));
    if (next) {
      hero.append(h('p', { class: 'muted small' }, `Next: ${next.title} · ${next.minutes} min${next.day !== n ? ` · from Day ${next.day}` : ''}`));
      hero.append(h('a', { class: 'btn primary big', href: `#/block/${next.id}` }, 'Continue'));
    } else if (info.ready) {
      hero.append(h('p', null, 'Core and Go deeper paths done for today.'));
      hero.append(h('a', { class: 'btn primary big', href: '#/cards' }, 'Continue with due flashcards'));
    }
  }
  nodes.push(hero);

  const cu = cd.mode === 'course' ? catchUp(n) : [];
  if (cu.length) {
    nodes.push(h('div', { class: 'section-label' }, `Catch up · ${cu.reduce((s, b) => s + b.minutes, 0)} min`));
    cu.slice(0, 8).forEach(b => nodes.push(blockItem({ ...b, title: `Day ${b.day}: ${b.title}` })));
    if (cu.length > 8) nodes.push(h('p', { class: 'muted small' }, `and ${cu.length - 8} more in earlier days.`));
  }
  if (info.ready) {
    nodes.push(h('div', { class: 'section-label' }, `Core path · ${blocksOf(n).reduce((s, b) => s + b.minutes, 0)} min`));
    blocksOf(n).forEach(b => nodes.push(blockItem(b)));
    nodes.push(h('div', { class: 'section-label' }, `Go deeper (optional) · ${blocksOf(n, 'deeper').reduce((s, b) => s + b.minutes, 0)} min`));
    blocksOf(n, 'deeper').forEach(b => nodes.push(blockItem(b)));
  }
  const due = dueCount();
  if (due) nodes.push(h('a', { class: 'list-item', href: '#/cards?due=1' }, h('span', { class: 'li-main' }, h('span', { class: 'li-title' }, 'Flashcards due'), h('span', { class: 'li-sub' }, 'Spaced repetition queue')), h('span', { class: 'li-meta' }, `${due} cards`)));
  mount(...nodes);
}

function bar(f) { const s = h('span'); s.style.width = `${Math.round(f * 100)}%`; return s; }

function revisionMode() {
  const due = dueCount();
  const weak = weakest(null, 5);
  const nodes = [h('section', { class: 'today-hero' },
    h('p', { class: 'eyebrow' }, `${fmtDayName(today())} ${fmtDate(today())} · Revision mode`),
    h('h2', null, '15-minute revision'),
    h('p', null, 'The 12-day course is complete. Each day: due flashcards, five questions on your weakest topic, and one boardroom question.'),
    h('div', { class: 'stats' }, h('span', null, h('b', null, due), ' flashcards due'), h('span', null, h('b', null, weak[0]?.name || '—'), ' weakest topic')),
    h('a', { class: 'btn primary big', href: '#/revision' }, 'Continue'))];
  nodes.push(h('div', { class: 'section-label' }, 'Today’s revision · 15 min'));
  nodes.push(h('a', { class: 'list-item', href: '#/cards?due=1&limit=25' }, h('span', { class: 'li-main' }, h('span', { class: 'li-title' }, 'Due flashcards'), h('span', { class: 'li-sub' }, 'Spaced repetition')), h('span', { class: 'li-meta' }, '8 min')));
  if (weak[0]) nodes.push(h('a', { class: 'list-item', href: `#/revision?topic=${weak[0].id}` }, h('span', { class: 'li-main' }, h('span', { class: 'li-title' }, `Five questions: ${weak[0].name}`), h('span', { class: 'li-sub' }, 'Weakest topic')), h('span', { class: 'li-meta' }, '5 min')));
  nodes.push(h('a', { class: 'list-item', href: '#/boardroom?random=1' }, h('span', { class: 'li-main' }, h('span', { class: 'li-title' }, 'One boardroom question'), h('span', { class: 'li-sub' }, '60-second answer')), h('span', { class: 'li-meta' }, '2 min')));
  nodes.push(h('div', { class: 'section-label' }, 'Weakest topics'));
  weak.forEach(t => nodes.push(h('a', { class: 'list-item', href: `#/topic/${t.id}` }, h('span', { class: 'li-main' }, h('span', { class: 'li-title' }, t.name)), h('span', { class: 'li-meta' }, t.acc === null ? 'not practised' : `${Math.round(t.acc * 100)}%`))));
  mount(...nodes);
}
