// Shared UI components: citations, verbatim clause panels, status chips, question widget.
import { h, rich, modal, tagChip, shuffle, clear } from './ui.js';
import { fmtCite, resolve, status, citeHref, mixedNote } from './law.js';
import { C } from './content.js';

let sidePanel = null; // element for wide-screen clause display (set by lesson view)
export function setSidePanel(el) { sidePanel = el; }

export function statusChip(id) {
  const st = status(id);
  if (!st) return null;
  return h('span', { class: `chip ${st.inForce ? 'status-in' : 'status-later'}`, title: `Phase ${st.phase.slice(1)}` }, st.text);
}

function highlightText(text, marker) {
  const wrap = h('div', { class: 'clause-text', lang: 'en-IN' });
  if (!marker) { wrap.textContent = text; return wrap; }
  const i = text.indexOf(marker);
  if (i < 0) { wrap.textContent = text; return wrap; }
  // highlight from the marker to the next semicolon or full stop that closes the clause
  let j = text.slice(i).search(/;|\.\s(?=\(|[A-Z])|:—/);
  j = j < 0 ? text.length : i + j + 1;
  wrap.append(text.slice(0, i), h('mark', { class: 'hl' }, text.slice(i, j)), text.slice(j));
  return wrap;
}

export function clausePanel(id, { compact = false } = {}) {
  const r = resolve(id);
  if (!r) return h('p', { class: 'muted' }, `Clause ${id} not found.`);
  const box = h('div', { class: 'clause-panel' });
  box.append(h('div', { class: 'clause-head' }, h('strong', null, r.label), statusChip(id), r.kind === 'ext' ? h('span', { class: 'chip' }, 'Sector instrument') : null));
  if (!compact) box.append(h('div', { class: 'muted small' }, r.title));
  const mx = mixedNote(id);
  if (mx) box.append(h('p', { class: 'amend' }, mx));
  if (r.kind === 'ext') {
    box.append(h('div', { class: 'clause-label' }, 'What the instrument says (summary, not verbatim)'));
    box.append(h('div', { class: 'note' }, rich(r.text)));
    box.append(h('p', { class: 'small muted' }, `${r.ext.ref} · ${r.ext.date} · ${r.ext.source}`));
    return box;
  }
  box.append(h('div', { class: 'clause-label' }, 'Verbatim text'));
  box.append(highlightText(r.text, r.highlight));
  if (r.amend && r.amend.length) {
    box.append(h('p', { class: 'amend' }, `As amended by: ${r.amend.join('; ')}.`));
    if (r.orig) box.append(h('details', { class: 'orig' }, h('summary', null, 'Show text as originally published'), h('div', { class: 'clause-text' }, r.orig)));
  }
  return box;
}

export function openClause(id) {
  if (sidePanel && window.matchMedia('(min-width: 1180px)').matches && document.body.contains(sidePanel)) {
    clear(sidePanel).append(h('div', { class: 'card' }, clausePanel(id), h('a', { class: 'btn small', href: citeHref(baseOf(id)) }, 'Open in clause explorer')));
    return;
  }
  modal(fmtCite(id), h('div', null, clausePanel(id), h('div', { class: 'btnrow' }, h('a', { class: 'btn small', href: citeHref(baseOf(id)), onclick: () => document.getElementById('modal-root').replaceChildren() }, 'Open in clause explorer'))));
}

function baseOf(id) {
  const m = id.match(/^(s\d+|r\d+|asch|rsch\d|ext:.+|lt)/);
  return m ? m[1] : id;
}

export function cites(list, tag) {
  const wrap = h('div', { class: 'cites' });
  const arr = (list || []).filter(Boolean);
  for (const id of arr) wrap.append(h('button', { class: 'cite', type: 'button', onclick: () => openClause(id), title: 'Open clause' }, fmtCite(id)));
  if (!arr.length && tag === 'Practice') wrap.append(tagChip('Practice'));
  return wrap;
}

export function note(n) {
  // n: { tag, text, cite, silent }
  const box = h('div', { class: `note ${n.tag}` }, h('span', { class: 'tag' }, n.tag === 'Interpretation' ? 'Interpretation — open to argument' : n.tag));
  if (n.silent) box.append(h('div', { class: 'silent' }, h('strong', null, 'The law is silent or unclear here. '), rich(n.text)));
  else box.append(rich(n.text));
  if (n.cite && n.cite.length) box.append(cites(n.cite));
  return box;
}

// Multiple-choice question. Options shuffled at display time. onDone(ok, pickedOriginalIndex)
export function mcq(q, onDone, { showExplain = true, number = null } = {}) {
  const order = q.noShuffle ? q.options.map((o, i) => i) : shuffle(q.options.map((o, i) => i));
  const wrap = h('div', { class: 'mcq' });
  if (number) wrap.append(h('div', { class: 'muted small' }, number));
  if (q.applied) wrap.append(h('span', { class: 'chip' }, 'Applied'));
  if (q.fictional) wrap.append(h('span', { class: 'chip fiction' }, 'Fictional scenario'));
  wrap.append(h('div', { class: 'q' }, rich(q.q)));
  const opts = h('div', { class: 'opts', role: 'group', 'aria-label': 'Options' });
  const fb = h('div');
  let answered = false;
  order.forEach((oi, pos) => {
    const o = q.options[oi];
    const b = h('button', { class: 'opt', type: 'button' }, h('span', null, `${String.fromCharCode(65 + pos)}. `), o.t);
    b.addEventListener('click', () => {
      if (answered) return;
      answered = true;
      const ok = oi === q.answer;
      [...opts.children].forEach((btn, p) => {
        btn.disabled = true;
        const idx = order[p];
        if (idx === q.answer) btn.classList.add('right');
        else if (p === pos) btn.classList.add('wrong');
        if (showExplain && q.options[idx].why) btn.append(h('span', { class: 'why' }, (idx === q.answer ? 'Right: ' : 'Wrong: ') + q.options[idx].why));
      });
      if (showExplain) {
        fb.append(h('div', { class: `feedback ${ok ? 'ok' : 'no'}` }, h('strong', null, ok ? 'Correct.' : 'Not quite.'), q.explain ? rich(q.explain) : null, cites(q.cite, q.tag)));
      }
      onDone && onDone(ok, oi);
    });
    opts.append(b);
  });
  wrap.append(opts, fb);
  return wrap;
}

export function fictionLabel() { return h('span', { class: 'chip fiction' }, 'Fictional scenario'); }

export function topicLink(id) {
  const t = C.topics.find(x => x.id === id);
  return h('a', { href: `#/topic/${id}` }, t ? t.name : id);
}
