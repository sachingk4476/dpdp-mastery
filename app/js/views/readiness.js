import { C } from '../content.js';
import { h, mount, setTitle } from '../ui.js';
import { scores, FORMULAS, weakest } from '../readiness.js';
import { get } from '../store.js';

function bar(f) { const s = h('span'); s.style.width = `${Math.round(f * 100)}%`; return h('div', { class: 'progressbar' }, s); }

export function render() {
  setTitle('Readiness');
  const s = scores();
  const block = (title, due, key, obj) => h('div', { class: 'card' },
    h('h3', null, title), h('p', { class: 'muted small' }, due),
    h('div', { class: 'score' }, `${Math.round(obj.score * 100)}%`), bar(obj.score),
    h('div', { class: 'tablewrap' }, h('table', { class: 't' }, h('tbody', null, ...obj.parts.map(([n, v, d]) => h('tr', null, h('td', null, n), h('td', null, `${Math.round(v * 100)}%`), h('td', { class: 'muted' }, d)))))),
    h('details', { class: 'orig' }, h('summary', null, 'How this is calculated'), h('p', { class: 'small' }, FORMULAS[key])));
  const weakA = weakest('A', 5);
  const weakB = weakest('B', 5);
  const diag = get().tests.diag?.[0];
  const weakList = (list) => h('div', null, ...list.map(t => h('a', { class: 'list-item', href: `#/topic/${t.id}` }, h('span', { class: 'li-main' }, h('span', { class: 'li-title' }, t.name), h('span', { class: 'li-sub' }, t.acc === null ? 'Not yet practised' : `${t.n} answers recorded`)), h('span', { class: 'li-meta' }, t.acc === null ? 'Practise' : `${Math.round(t.acc * 100)}% · Practise`))));
  mount(
    h('h2', null, 'Readiness'),
    h('p', { class: 'muted' }, 'Scores count everything not yet attempted as zero, so they rise as you cover the material.'),
    diag ? h('p', { class: 'small' }, `Diagnostic (before Day 1): ${diag.score} of ${diag.total}.`) : h('p', { class: 'small' }, h('a', { href: '#/test/diag' }, 'Take the 10-question diagnostic'), ' to record your starting point.'),
    h('div', { class: 'grid three' },
      block('1. CXOs and boards', 'Target: evening of 29 December 2026', 'cxo', s.cxo),
      block('2. Clause-level questions', 'Target: evening of 29 December 2026', 'clause', s.clause),
      block('3. Lead and review delivery', 'Target: evening of 3 January 2027', 'delivery', s.delivery)),
    h('h3', null, 'Five weakest law topics'), weakList(weakA),
    C.topics.some(t => t.part === 'B') ? h('h3', null, 'Five weakest deliverable topics') : null, C.topics.some(t => t.part === 'B') ? weakList(weakB) : null
  );
}
