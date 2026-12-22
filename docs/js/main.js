// Boot, routing, navigation, service worker and update handling.
import { C, loadContent } from './content.js';
import { load as loadStore } from './store.js';
import { h, mount, setTitle, banner, fmtDate, clear } from './ui.js';
import * as Today from './views/today.js';
import * as Learn from './views/learn.js';
import * as Clauses from './views/clauses.js';
import * as Practise from './views/practise.js';
import * as Deliv from './views/deliverables.js';
import * as Ready from './views/readiness.js';
import * as Settings from './views/settings.js';
import * as Summary from './views/summary.js';
import { promptUnlockIfNeeded } from './privatepack.js';
import { setKeys, getKeys } from './keys.js';

const NAV = [
  { id: 'today', label: 'Today', ico: '◎', href: '#/today' },
  { id: 'learn', label: 'Learn', ico: '▤', href: '#/learn' },
  { id: 'practise', label: 'Practise', ico: '✎', href: '#/practise' },
  { id: 'clauses', label: 'Clauses', ico: '§', href: '#/clauses' },
  { id: 'readiness', label: 'Readiness', ico: '◔', href: '#/readiness' }
];

const ROUTES = [
  [/^\/?$/, () => Today.render(), 'today'],
  [/^\/today$/, () => Today.render(), 'today'],
  [/^\/learn$/, () => Learn.hub(), 'learn'],
  [/^\/day\/(\d+)$/, (m) => Learn.day(+m[1]), 'learn'],
  [/^\/block\/([\w-]+)$/, (m, q) => Learn.block(m[1], q), 'learn'],
  [/^\/clauses$/, (m, q) => Clauses.explorer(q), 'clauses'],
  [/^\/clause\/(.+)$/, (m) => Clauses.detail(decodeURIComponent(m[1])), 'clauses'],
  [/^\/practise$/, () => Practise.hub(), 'practise'],
  [/^\/cards$/, (m, q) => Practise.cards(q), 'practise'],
  [/^\/drills$/, (m, q) => Practise.drills(q), 'practise'],
  [/^\/scenarios$/, (m, q) => Practise.scenarioList(q), 'practise'],
  [/^\/scenario\/([\w-]+)$/, (m) => Practise.scenario(m[1]), 'practise'],
  [/^\/boardroom$/, (m, q) => Practise.boardroomList(q), 'practise'],
  [/^\/boardroom\/([\w-]+)$/, (m) => Practise.boardroom(m[1]), 'practise'],
  [/^\/tests$/, () => Practise.testList(), 'practise'],
  [/^\/test\/([\w-]+)$/, (m) => Practise.test(m[1]), 'practise'],
  [/^\/topic\/([\w-]+)$/, (m) => Practise.topic(m[1]), 'practise'],
  [/^\/revision$/, (m, q) => Practise.revision(q), 'today'],
  [/^\/mistakes$/, () => Practise.mistakes(), 'learn'],
  [/^\/deliverables$/, (m, q) => Deliv.map(q), 'learn'],
  [/^\/deliverable\/([\w-]+)$/, (m, q) => Deliv.lesson(m[1], q), 'learn'],
  [/^\/labs$/, () => Deliv.labList(), 'practise'],
  [/^\/lab\/([\w-]+)$/, (m) => Deliv.lab(m[1]), 'practise'],
  [/^\/consistency\/([\w-]+)$/, (m) => Deliv.consistency(m[1]), 'practise'],
  [/^\/buildorder\/([\w-]+)$/, (m) => Deliv.buildorder(m[1]), 'practise'],
  [/^\/private(?:\/([\w-]+))?$/, (m) => Deliv.privateView(m[1]), 'learn'],
  [/^\/readiness$/, () => Ready.render(), 'readiness'],
  [/^\/settings$/, () => Settings.render(), 'settings'],
  [/^\/summary$/, () => Summary.render(), 'learn']
];


function buildNav() {
  const side = document.getElementById('nav-side');
  const bottom = document.getElementById('nav-bottom');
  clear(side); clear(bottom);
  for (const n of NAV) {
    side.append(h('li', null, h('a', { class: 'navlink', href: n.href, 'data-nav': n.id }, h('span', { 'aria-hidden': 'true' }, n.ico), n.label)));
    bottom.append(h('li', null, h('a', { href: n.href, 'data-nav': n.id }, h('span', { class: 'ico', 'aria-hidden': 'true' }, n.ico), h('span', null, n.label))));
  }
}

function setActive(id) {
  document.querySelectorAll('[data-nav]').forEach(a => {
    if (a.dataset.nav === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}

async function route() {
  setKeys(null);
  const raw = location.hash.replace(/^#/, '') || '/today';
  const [path, qs] = raw.split('?');
  const q = Object.fromEntries(new URLSearchParams(qs || ''));
  for (const [re, fn, nav] of ROUTES) {
    const m = path.match(re);
    if (m) {
      setActive(nav);
      try { await fn(m, q); } catch (e) { console.error(e); mount(h('div', { class: 'card' }, h('h2', null, 'Something went wrong'), h('p', null, String(e.message || e)), h('a', { class: 'btn', href: '#/today' }, 'Go to Today'))); }
      return;
    }
  }
  setTitle('Not found', true);
  mount(h('p', null, 'This page does not exist. '), h('a', { href: '#/today' }, 'Go to Today'));
}

function onKey(e) {
  const t = e.target;
  if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.isContentEditable)) return;
  if (document.getElementById('modal-root').firstChild) return;
  const kh = getKeys(); if (kh && kh(e) === true) e.preventDefault();
}

// ---- Service worker: offline readiness and safe updates
function swMessage(sw, msg) {
  return new Promise((resolve) => {
    const ch = new MessageChannel();
    ch.port1.onmessage = (ev) => resolve(ev.data);
    sw.postMessage(msg, [ch.port2]);
    setTimeout(() => resolve(null), 4000);
  });
}

async function checkOfflineReady(reg) {
  const sw = reg.active;
  if (!sw) return;
  const st = await swMessage(sw, { type: 'STATUS' });
  window.__swStatus = st;
  if (st && st.complete) {
    let shown = false;
    try { shown = localStorage.getItem('dpdpm.offlineReady') === st.version; } catch { /* ignore */ }
    if (!shown) {
      banner('Ready to use offline.');
      try { localStorage.setItem('dpdpm.offlineReady', st.version); } catch { /* ignore */ }
    }
  }
}

function offerUpdate(reg) {
  banner('Update available.', 'Update now', () => {
    if (reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
  });
}

async function setupSW() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.register('sw.js', { scope: './' });
    window.__swReg = reg;
    let refreshing = false;
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController) { checkOfflineReady(reg); return; } // first install took control
      if (refreshing) return; refreshing = true; location.reload();
    });
    if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg);
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      if (!nw) return;
      nw.addEventListener('statechange', () => {
        if (nw.state === 'installed') {
          if (navigator.serviceWorker.controller) offerUpdate(reg);
        }
        if (nw.state === 'activated') checkOfflineReady(reg);
      });
    });
    await navigator.serviceWorker.ready;
    checkOfflineReady(reg);
    // Look for updates when the app comes back to the foreground; never apply them automatically.
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  } catch (e) { console.warn('Service worker registration failed:', e); }
}

async function requestPersist() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      const already = await navigator.storage.persisted();
      if (!already) await navigator.storage.persist();
    }
  } catch { /* ignore */ }
}

async function boot() {
  // Test hook: ?date=YYYY-MM-DD sets the app date for this tab session.
  const sp = new URLSearchParams(location.search);
  if (sp.has('date')) { try { const d = sp.get('date'); if (/^\d{4}-\d{2}-\d{2}$/.test(d)) sessionStorage.setItem('dpdpm.date', d); else sessionStorage.removeItem('dpdpm.date'); } catch { /* ignore */ } }
  loadStore();
  buildNav();
  document.getElementById('btn-back').addEventListener('click', () => history.length > 1 ? history.back() : (location.hash = '#/today'));
  document.addEventListener('keydown', onKey);
  try {
    await loadContent();
  } catch (e) {
    mount(h('div', { class: 'card' }, h('h2', null, 'Content could not load'), h('p', null, String(e.message || e)), h('p', null, 'If you are offline, open the app once with internet so it can store everything on this device.')));
    setupSW();
    return;
  }
  document.getElementById('law-checked').textContent = `Law checked on ${fmtDate(C.meta.lawCheckedOn)} · v${C.meta.appVersion}`;
  window.addEventListener('hashchange', route);
  await route();
  setupSW();
  requestPersist();
  promptUnlockIfNeeded();
}

boot();
