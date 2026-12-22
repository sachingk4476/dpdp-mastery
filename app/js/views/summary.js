import { C } from '../content.js';
import { h, mount, setTitle, rich, fmtDate } from '../ui.js';
import { fmtCite } from '../law.js';
import { cites } from '../components.js';

export function render(ctx = null) {
  setTitle('One-page summary', true);
  const s = C.summary;
  if (!s) { mount(h('h2', null, 'One-page summary'), h('div', { class: 'card' }, h('p', null, 'Being prepared.'))); return; }
  const cs = (c) => (Array.isArray(c) ? c : c ? [c] : []).map(fmtCite).join(', ');
  const table = (head, rows) => h('div', { class: 'tablewrap' }, h('table', { class: 't' }, h('thead', null, h('tr', null, ...head.map(x => h('th', null, x)))), h('tbody', null, ...rows.map(r => h('tr', null, ...r.map(c => h('td', null, c)))))));
  mount(h('div', { class: 'onepage' },
    h('h2', null, s.title),
    h('p', { class: 'muted small' }, s.sub),
    h('div', { class: 'btnrow noprint' }, h('button', { class: 'btn primary', onclick: () => window.print() }, 'Print')),
    h('div', { class: 'grid two' },
      h('div', { class: 'card' }, h('h3', null, 'Timeline'), table(['Date', 'What starts'], s.timeline.map(t => [/^\d{4}-\d{2}-\d{2}$/.test(t.date) ? fmtDate(t.date) : t.date, t.what]))),
      h('div', { class: 'card' }, h('h3', null, 'Key numbers'), table(['Number', 'What', 'Source'], s.numbers.map(t => [t.n, t.what, cs(t.cite)])))),
    h('div', { class: 'grid two' },
      h('div', { class: 'card' }, h('h3', null, 'Penalties (Schedule, s. 33)'), table(['Breach', 'Up to'], s.penalties.map(t => [t.breach, t.max])), h('p', { class: 'small muted' }, s.penaltyNote)),
      h('div', { class: 'card' }, h('h3', null, 'Roles'), table(['Role', 'Who', 'Source'], s.roles.map(t => [t.role, t.who, cs(t.cite)])))),
    h('div', { class: 'card' }, h('h3', null, 'Ten points to remember'), h('ol', null, ...s.ten.map(t => h('li', null, rich(t.text), t.cite ? h('span', { class: 'muted small' }, ` (${cs(t.cite)})`) : null)))),
    h('p', { class: 'small muted' }, `Law checked on ${fmtDate(C.meta.lawCheckedOn)}. Personal study aid. Not legal advice.`),
    ctx ? ctx.finish() : null));
  if (ctx) ctx.onComplete();
}
