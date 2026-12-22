// Citations, clause lookup and commencement status.
// Citation IDs: s8 | s8.6 | s8.6.a | s2.t | s10.2.c.ii | r7 | r7.2.b | asch | asch.1 | rsch3 | rsch4.A | rsch1.B.4 | ext:<id>
import { C } from './content.js';
import { fmtDate } from './ui.js';

const ORD = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh'];

export function parseCite(id) {
  if (!id || typeof id !== 'string') return null;
  if (id.startsWith('ext:')) return { kind: 'ext', key: id.slice(4) };
  if (id === 'lt') return { kind: 'lt' };
  let m = id.match(/^s(\d{1,2})((?:\.[0-9a-z]+)*)$/);
  if (m) return { kind: 'act', num: +m[1], path: m[2] ? m[2].slice(1).split('.') : [] };
  m = id.match(/^r(\d{1,2})((?:\.[0-9a-z]+)*)$/);
  if (m) return { kind: 'rule', num: +m[1], path: m[2] ? m[2].slice(1).split('.') : [] };
  m = id.match(/^asch(?:\.(\d))?$/);
  if (m) return { kind: 'asch', item: m[1] ? +m[1] : null };
  m = id.match(/^rsch(\d)(?:\.([AB]))?(?:\.(\d{1,2}))?$/);
  if (m) return { kind: 'rsch', num: +m[1], part: m[2] || null, item: m[3] ? +m[3] : null };
  return null;
}

function pathFmt(path) { return path.map(p => `(${p})`).join(''); }

export function fmtCite(id) {
  const c = parseCite(id);
  if (!c) return id;
  if (c.kind === 'lt') return 'Long title (Act)';
  if (c.kind === 'act') return `s. ${c.num}${pathFmt(c.path)}`;
  if (c.kind === 'rule') return `Rule ${c.num}${pathFmt(c.path)}`;
  if (c.kind === 'asch') return c.item ? `Schedule (Act), item ${c.item}` : 'Schedule (Act)';
  if (c.kind === 'rsch') {
    let s = `${ORD[c.num]} Schedule`;
    if (c.part) s += `, Part ${c.part}`;
    if (c.item) s += `, item ${c.item}`;
    return s;
  }
  if (c.kind === 'ext') { const x = C.sector?.[c.key]; return x ? x.short : id; }
  return id;
}

export function section(num) { return C.act.sections.find(s => s.num === num); }
export function rule(num) { return C.rules.rules.find(r => r.num === num); }
export function rschedule(num) { return C.rules.schedules.find(s => s.num === num); }

// Returns { title, heading, text, orig, amend, highlight, clauseId, base } for display.
export function resolve(id) {
  const c = parseCite(id);
  if (!c) return null;
  if (c.kind === 'lt') return { kind: 'lt', base: 'lt', title: 'Long title of the Act', text: C.act.longTitle, label: 'Long title (Act)' };
  if (c.kind === 'act') {
    const s = section(c.num); if (!s) return null;
    const base = `s${c.num}`;
    let sub = null;
    if (c.path.length && /^\d+$/.test(c.path[0])) sub = s.subs.find(x => x.sub === c.path[0]);
    const unit = sub || s;
    const letter = sub ? c.path[1] : c.path[0];
    return { kind: 'act', base, num: c.num, title: `Section ${c.num}. ${s.title}`, text: unit.text, orig: unit.orig, amend: unit.amend,
      highlight: letter ? `(${letter})` : null, label: fmtCite(id), chapter: s.chapter };
  }
  if (c.kind === 'rule') {
    const r = rule(c.num); if (!r) return null;
    const base = `r${c.num}`;
    let sub = null;
    if (c.path.length && /^\d+$/.test(c.path[0])) sub = r.subs.find(x => x.sub === c.path[0]);
    const unit = sub || r;
    const letter = sub ? c.path[1] : c.path[0];
    return { kind: 'rule', base, num: c.num, title: `Rule ${c.num}. ${r.title}`, text: unit.text, orig: unit.orig, amend: unit.amend,
      highlight: letter ? `(${letter})` : null, label: fmtCite(id) };
  }
  if (c.kind === 'asch') {
    const sch = C.act.schedule;
    const rows = c.item ? sch.rows.filter(r => r.n === c.item) : sch.rows;
    const text = rows.map(r => `${r.n}. ${r.breach} — ${r.penalty}`).join('\n');
    return { kind: 'asch', base: 'asch', title: 'The Schedule (Act) [See section 33 (1)]', text, label: fmtCite(id) };
  }
  if (c.kind === 'rsch') {
    const s = rschedule(c.num); if (!s) return null;
    let text = s.text;
    let highlight = null;
    if (c.part) {
      const i = text.indexOf(`PART ${c.part}`);
      const j = c.part === 'A' ? text.indexOf('PART B') : -1;
      if (i >= 0) text = text.slice(i, j > i ? j : undefined);
    }
    if (c.item) highlight = `${c.item}. `;
    return { kind: 'rsch', base: `rsch${c.num}`, num: c.num, title: `${ORD[c.num]} Schedule (Rules)`, text, orig: s.orig, amend: s.amend, highlight, label: fmtCite(id) };
  }
  if (c.kind === 'ext') {
    const x = C.sector?.[c.key]; if (!x) return null;
    return { kind: 'ext', base: id, title: x.title, text: x.summary, label: x.short, ext: x };
  }
  return null;
}

export function exists(id) {
  const c = parseCite(id);
  if (!c) return false;
  const r = resolve(id);
  if (!r) return false;
  if ((c.kind === 'act' || c.kind === 'rule') && c.path.length) {
    const unit = c.kind === 'act' ? section(c.num) : rule(c.num);
    if (/^\d+$/.test(c.path[0]) && !unit.subs.some(x => x.sub === c.path[0])) return false;
    const letter = /^\d+$/.test(c.path[0]) ? c.path[1] : c.path[0];
    if (letter && !r.text.includes(`(${letter})`)) return false;
  }
  return true;
}

// ---- Commencement
export function today() {
  let d = null;
  try { d = sessionStorage.getItem('dpdpm.date'); } catch { /* ignore */ }
  if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
}

export function phaseOf(id) {
  const c = parseCite(id);
  const cm = C.commencement;
  if (!c || !cm) return null;
  if (c.kind === 'act') {
    const keys = [];
    const p = [String(c.num), ...c.path];
    for (let i = p.length; i >= 1; i--) keys.push(p.slice(0, i).join('.'));
    for (const k of keys) if (cm.act.subs[k]) return cm.act.subs[k];
    // section-level partial cases: a whole-section cite on a section with mixed phases
    if (cm.act.sections[String(c.num)]) return cm.act.sections[String(c.num)];
    return cm.act.default;
  }
  if (c.kind === 'rule') return cm.rules.rules[String(c.num)] || cm.rules.default;
  if (c.kind === 'asch') return cm.act.schedule;
  if (c.kind === 'lt') return 'P1';
  if (c.kind === 'rsch') return cm.rules.schedules[String(c.num)] || cm.rules.default;
  return null;
}

export function mixedNote(id) {
  const c = parseCite(id);
  if (!c) return null;
  if (c.kind === 'act' && !c.path.length) return C.commencement.act.notes[String(c.num)] || null;
  return null;
}

export function status(id) {
  const ph = phaseOf(id);
  if (!ph) return null;
  const date = C.commencement.phases[ph].date;
  const inForce = today() >= date;
  return { inForce, date, phase: ph, text: inForce ? 'In force' : `Starts ${fmtDate(date)}` };
}

export function citeHref(id) { return `#/clause/${encodeURIComponent(id)}`; }
