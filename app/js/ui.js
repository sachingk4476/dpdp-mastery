// Safe DOM helpers. All content is rendered as text nodes: no innerHTML with content.

export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, String(v));
    }
  }
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

// Minimal safe rich text: paragraphs (blank line), "- " bullets, **bold**. Text nodes only.
export function rich(text) {
  const frag = document.createDocumentFragment();
  if (!text) return frag;
  const blocks = String(text).split(/\n\s*\n/);
  for (const b of blocks) {
    const lines = b.split('\n');
    if (lines.every(l => /^\s*[-•]\s+/.test(l))) {
      const ul = h('ul');
      lines.forEach(l => ul.append(h('li', null, inline(l.replace(/^\s*[-•]\s+/, '')))));
      frag.append(ul);
    } else {
      const p = h('p');
      lines.forEach((l, i) => { if (i) p.append(h('br')); p.append(inline(l)); });
      frag.append(p);
    }
  }
  return frag;
}

export function inline(s) {
  const frag = document.createDocumentFragment();
  const parts = String(s).split(/(\*\*[^*]+\*\*)/);
  for (const part of parts) {
    if (/^\*\*[^*]+\*\*$/.test(part)) frag.append(h('strong', null, part.slice(2, -2)));
    else if (part) frag.append(document.createTextNode(part));
  }
  return frag;
}

export function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

export function mount(...nodes) {
  const main = document.getElementById('main');
  clear(main);
  main.append(...nodes);
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
  return main;
}

export function setTitle(t, showBack = false) {
  document.getElementById('top-title').textContent = t;
  document.title = t === 'DPDP Mastery' ? t : `${t} · DPDP Mastery`;
  document.getElementById('btn-back').hidden = !showBack;
}

export function modal(title, body, opts = {}) {
  const root = document.getElementById('modal-root');
  const close = () => { clear(root); document.removeEventListener('keydown', onKey); if (opts.onClose) opts.onClose(); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const box = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'modal-head' }, h('h3', null, title), h('button', { class: 'iconbtn', onclick: close, 'aria-label': 'Close' }, 'Close')),
    body);
  const back = h('div', { class: 'modal-back', onclick: (e) => { if (e.target === back) close(); } }, box);
  clear(root).append(back);
  document.addEventListener('keydown', onKey);
  box.querySelector('button')?.focus();
  return close;
}

export function banner(text, actionLabel, action) {
  const el = document.getElementById('banner');
  clear(el);
  el.append(h('span', null, text));
  if (actionLabel) el.append(h('button', { class: 'btn small primary', onclick: action }, actionLabel));
  el.append(h('button', { class: 'btn small', onclick: () => { el.hidden = true; } }, 'Dismiss'));
  el.hidden = false;
}

export function fmtDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${d} ${months[m - 1]} ${y}`;
}

export function fmtDayName(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(y, m - 1, d).getDay()];
}

export function shuffle(arr, seed) {
  const a = arr.slice();
  let s = seed ?? Math.floor(Math.random() * 1e9);
  const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function tagChip(tag) {
  const cls = tag === 'Law' ? 'law' : tag === 'Interpretation' ? 'interp' : 'practice';
  return h('span', { class: `chip ${cls}` }, tag);
}

export function minutes(n) { return `${n} min`; }
