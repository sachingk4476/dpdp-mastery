import { C } from '../content.js';
import { h, mount, setTitle, rich } from '../ui.js';
import { fmtCite, resolve, citeHref, status } from '../law.js';
import { cites, clausePanel, statusChip } from '../components.js';
import { get, toggleStar } from '../store.js';

const ORD = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh'];

function allUnits() {
  const out = [];
  for (const s of C.act.sections) out.push({ id: `s${s.num}`, label: `s. ${s.num}`, title: s.title, text: s.text, group: `Act · Chapter ${s.chapter}` });
  out.push({ id: 'asch', label: 'Schedule', title: 'Penalties (Act Schedule)', text: C.act.schedule.rows.map(r => `${r.breach} ${r.penalty}`).join(' '), group: 'Act · Schedule' });
  for (const r of C.rules.rules) out.push({ id: `r${r.num}`, label: `Rule ${r.num}`, title: r.title, text: r.text, group: 'Rules' });
  for (const s of C.rules.schedules) out.push({ id: `rsch${s.num}`, label: `${ORD[s.num]} Schedule`, title: scheduleTitle(s), text: s.text, group: 'Rules · Schedules' });
  return out;
}

function scheduleTitle(s) {
  const m = s.text.match(/\[See [^\]]+\]\s*(.{0,90})/);
  return m ? m[1].replace(/\s+\S*$/, '') + '…' : '';
}

function parseNumberQuery(q) {
  const t = q.trim().toLowerCase();
  let m = t.match(/^(?:s\.?|sec(?:tion)?\.?)\s*(\d{1,2})(?:\s*\((\w+)\))?(?:\s*\((\w+)\))?$/);
  if (m) return [`s${m[1]}${m[2] ? '.' + m[2] : ''}${m[3] ? '.' + m[3] : ''}`];
  m = t.match(/^(?:r\.?|rule)\s*(\d{1,2})(?:\s*\((\w+)\))?(?:\s*\((\w+)\))?$/);
  if (m) return [`r${m[1]}${m[2] ? '.' + m[2] : ''}${m[3] ? '.' + m[3] : ''}`];
  m = t.match(/^(\d{1,2})(?:\s*\((\w+)\))?$/);
  if (m) return [`s${m[1]}${m[2] ? '.' + m[2] : ''}`, `r${m[1]}${m[2] ? '.' + m[2] : ''}`];
  return null;
}

export function explorer(q = {}) {
  setTitle('Clauses');
  const units = allUnits();
  const input = h('input', { type: 'search', placeholder: 'Search a word, “s 8(6)”, “rule 7” or a topic', 'aria-label': 'Search clauses', value: q.q || '', autocomplete: 'off' });
  const topicSel = h('select', { 'aria-label': 'Topic', class: 'btn small' }, h('option', { value: '' }, 'All topics'), ...C.topics.filter(t => t.part === 'A').map(t => h('option', { value: t.id }, t.name)));
  if (q.topic) topicSel.value = q.topic;
  const starredOnly = h('input', { type: 'checkbox' });
  const results = h('div');
  const draw = () => {
    results.replaceChildren();
    const term = input.value.trim();
    const topic = topicSel.value;
    const stars = get().stars;
    let list = units;
    const num = term ? parseNumberQuery(term) : null;
    if (num) {
      const direct = num.filter(id => resolve(id));
      results.append(...direct.map(id => h('a', { class: 'list-item', href: citeHref(id) }, h('span', { class: 'li-main' }, h('span', { class: 'li-title' }, fmtCite(id)), h('span', { class: 'result-snippet' }, resolve(id).text.slice(0, 180))), statusChip(id))));
      if (direct.length) return;
    }
    if (topic) list = list.filter(u => (C.notes[u.id]?.topics || []).includes(topic));
    if (starredOnly.checked) list = list.filter(u => stars.includes(u.id));
    if (term && !num) {
      const words = term.toLowerCase().split(/\s+/);
      list = list.filter(u => { const hay = `${u.label} ${u.title} ${u.text} ${(C.notes[u.id]?.plain || '')}`.toLowerCase(); return words.every(w => hay.includes(w)); });
    }
    if (!list.length) { results.append(h('p', { class: 'muted' }, 'No clause matches.')); return; }
    let group = null;
    for (const u of list) {
      if (u.group !== group) { group = u.group; results.append(h('div', { class: 'section-label' }, group)); }
      let snippet = C.notes[u.id]?.plain || u.text.slice(0, 160);
      if (term && !num) {
        const i = u.text.toLowerCase().indexOf(term.toLowerCase().split(/\s+/)[0]);
        if (i >= 0) snippet = '…' + u.text.slice(Math.max(0, i - 60), i + 120) + '…';
      }
      results.append(h('a', { class: 'list-item', href: citeHref(u.id) },
        h('span', { class: 'li-main' }, h('span', { class: 'li-title' }, `${stars.includes(u.id) ? '★ ' : ''}${u.label} · ${u.title}`), h('span', { class: 'result-snippet' }, snippet)),
        statusChip(u.id)));
    }
  };
  input.addEventListener('input', draw);
  topicSel.addEventListener('change', draw);
  starredOnly.addEventListener('change', draw);
  mount(h('h2', null, 'Clause explorer'), h('p', { class: 'muted small' }, 'Verbatim text of the Act (as amended by S.O. 5458(E)) and the Rules (as corrected by G.S.R. 892(E)). Status is calculated from today’s date.'),
    h('div', { class: 'searchbar' }, input, h('div', { class: 'btnrow' }, topicSel, h('label', { class: 'check' }, starredOnly, 'Starred only'))), results);
  draw();
}

export function detail(id) {
  const r = resolve(id);
  setTitle(r ? r.label : 'Clause', true);
  if (!r) { mount(h('p', null, `Clause ${id} not found.`)); return; }
  const base = r.base;
  const n = C.notes[base] || {};
  const starred = get().stars.includes(base);
  const starBtn = h('button', { class: 'star', 'aria-pressed': String(starred), 'aria-label': starred ? 'Remove star' : 'Star this clause', onclick: () => { const on = toggleStar(base); starBtn.textContent = on ? '★' : '☆'; starBtn.setAttribute('aria-pressed', String(on)); } }, starred ? '★' : '☆');
  const nodes = [h('div', { class: 'clause-head' }, h('h2', null, r.title), starBtn)];
  if (id !== base) nodes.push(h('div', { class: 'card' }, h('div', { class: 'clause-label' }, `You opened ${r.label}`), clausePanel(id, { compact: true })));

  if (n.plain) nodes.push(h('div', { class: 'clause-label' }, 'Plain meaning'), h('div', { class: 'note Law' }, rich(n.plain)));

  // Full text, sub-section by sub-section, each with its own status
  nodes.push(h('div', { class: 'clause-label' }, 'Verbatim text and commencement'));
  if (r.kind === 'act' || r.kind === 'rule') {
    const unit = r.kind === 'act' ? C.act.sections.find(s => s.num === r.num) : C.rules.rules.find(x => x.num === r.num);
    const subs = unit.subs.length > 1 || unit.subs[0].sub ? unit.subs : [{ sub: '', text: unit.text, orig: unit.orig, amend: unit.amend }];
    for (const s of subs) {
      const sid = s.sub ? `${base}.${s.sub}` : base;
      nodes.push(h('div', { class: 'clause-head' }, h('strong', null, s.sub ? fmtCite(sid) : r.label), statusChip(sid)));
      nodes.push(h('div', { class: 'clause-text' }, s.text));
      if (s.amend) nodes.push(h('p', { class: 'amend' }, `As amended by: ${s.amend.join('; ')}.`), s.orig ? h('details', { class: 'orig' }, h('summary', null, 'Show text as originally published'), h('div', { class: 'clause-text' }, s.orig)) : null);
    }
    if (r.kind === 'act' && C.commencement.act.notes[String(r.num)]) nodes.push(h('p', { class: 'amend' }, C.commencement.act.notes[String(r.num)]));
  } else {
    nodes.push(clausePanel(base));
    if (r.kind === 'rsch') nodes.push(h('p', { class: 'amend' }, C.commencement.rules.notes.schedules));
    if (r.kind === 'asch') nodes.push(h('p', { class: 'amend' }, C.commencement.act.notes.schedule));
  }
  if (n.links?.length) nodes.push(h('div', { class: 'clause-label' }, 'Linked rules, sections and schedules'), cites(n.links));
  if (n.penalty) nodes.push(h('div', { class: 'clause-label' }, 'Penalty exposure'), h('div', { class: 'note Law' }, rich(n.penalty)));
  if (n.open?.length) {
    nodes.push(h('div', { class: 'clause-label' }, 'Open questions and what the text does not say'));
    for (const o of n.open) nodes.push(h('div', { class: 'silent' }, rich(o)));
  }
  if (n.topics?.length) nodes.push(h('div', { class: 'clause-label' }, 'Topics'), h('div', null, ...n.topics.map(t => h('a', { class: 'chip', href: `#/clauses?topic=${t}` }, C.topics.find(x => x.id === t)?.name || t))));
  // neighbours
  const nb = neighbours(base);
  nodes.push(h('div', { class: 'btnrow' }, nb.prev ? h('a', { class: 'btn', href: citeHref(nb.prev) }, `‹ ${fmtCite(nb.prev)}`) : null, h('a', { class: 'btn', href: '#/clauses' }, 'All clauses'), nb.next ? h('a', { class: 'btn', href: citeHref(nb.next) }, `${fmtCite(nb.next)} ›`) : null));
  mount(...nodes);
}

function neighbours(base) {
  const ids = allUnits().map(u => u.id);
  const i = ids.indexOf(base);
  return { prev: i > 0 ? ids[i - 1] : null, next: i >= 0 && i < ids.length - 1 ? ids[i + 1] : null };
}
