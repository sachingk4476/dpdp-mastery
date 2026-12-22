// Private pack: an encrypted file loaded from the device. Everything happens on the device; nothing is sent anywhere.
// Encryption: AES-256-GCM; key from PBKDF2-SHA-256 (>= 600,000 iterations) with a random salt. Standard Web Crypto only.
// The pack stays encrypted in IndexedDB. The passphrase is asked each time the app opens from closed.
// Decrypted content is held in memory only. The pack is treated as data: never executed; rendered as text.
import { C } from './content.js';
import { h, modal, banner } from './ui.js';

const DB = 'dpdpm-private';
const MIN_ITER = 600000;
let notesKey = null;      // CryptoKey for private notes, in memory only while unlocked
let unlockedPassphraseCheck = null;

// ---- IndexedDB
function db() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => { const d = req.result; d.createObjectStore('kv'); d.createObjectStore('notes'); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function tx(store, mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction(store, mode);
    const s = t.objectStore(store);
    let out;
    Promise.resolve(fn(s)).then(r => { out = r; });
    t.oncomplete = () => { d.close(); resolve(out); };
    t.onerror = () => { d.close(); reject(t.error); };
    t.onabort = () => { d.close(); reject(t.error); };
  });
}
const reqP = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
async function kvGet(k) { return tx('kv', 'readonly', s => reqP(s.get(k))); }
async function kvPut(k, v) { return tx('kv', 'readwrite', s => { s.put(v, k); }); }

// ---- base64
const b64 = (buf) => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function deriveKey(passphrase, salt, iterations) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export function validateEnvelope(env) {
  if (!env || env.format !== 'dpdpm-pack' || env.v !== 1) throw new Error('This is not a DPDP Mastery private pack.');
  const k = env.kdf || {}, c = env.cipher || {};
  if (k.name !== 'PBKDF2' || k.hash !== 'SHA-256' || !(k.iterations >= MIN_ITER) || typeof k.salt !== 'string') throw new Error('The pack uses unsupported key settings.');
  if (c.name !== 'AES-GCM' || typeof c.iv !== 'string' || typeof env.data !== 'string') throw new Error('The pack uses an unsupported cipher.');
  return env;
}

export async function decryptEnvelope(env, passphrase) {
  validateEnvelope(env);
  const key = await deriveKey(passphrase, unb64(env.kdf.salt), env.kdf.iterations);
  let plain;
  try { plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(env.cipher.iv) }, key, unb64(env.data)); }
  catch { throw new Error('Wrong passphrase, or the file is damaged.'); }
  let obj;
  try { obj = JSON.parse(new TextDecoder().decode(plain)); } catch { throw new Error('The pack decrypted but its content is not valid.'); }
  return sanitize(obj);
}

// Data only: plain objects, arrays, strings, finite numbers, booleans. Everything else is dropped.
export function sanitize(v, depth = 0) {
  if (depth > 12) return null;
  if (typeof v === 'string') return v.slice(0, 20000);
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'boolean') return v;
  if (Array.isArray(v)) return v.slice(0, 5000).map(x => sanitize(x, depth + 1));
  if (v && typeof v === 'object') {
    const o = {};
    for (const [k, x] of Object.entries(v)) { if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue; o[k] = sanitize(x, depth + 1); }
    return o;
  }
  return null;
}

function applyPack(content) {
  const cards = (content.cards || []).filter(c => c && c.id && c.front && c.back).map(c => ({ ...c, id: `pv-${c.id}`, private: true, part: c.part || 'B' }));
  C.priv = { ...content, cards };
}

// ---- Notes encryption (same scheme, separate salt)
async function notesSetup(passphrase, { reset = false } = {}) {
  let meta = await kvGet('notesMeta');
  if (!meta || reset) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const key = await deriveKey(passphrase, salt, MIN_ITER);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const check = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode('dpdpm-notes-ok'));
    meta = { salt: b64(salt), iv: b64(iv), check: b64(check), iterations: MIN_ITER };
    await kvPut('notesMeta', meta);
    return key;
  }
  const key = await deriveKey(passphrase, unb64(meta.salt), meta.iterations || MIN_ITER);
  try { await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(meta.iv) }, key, unb64(meta.check)); return key; }
  catch { return null; }
}

async function allNotesRaw() { return tx('notes', 'readonly', s => reqP(s.getAll())); }
async function notesClear() { return tx('notes', 'readwrite', s => { s.clear(); }); }

export async function saveNote(id, text) {
  if (!notesKey) return;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, notesKey, new TextEncoder().encode(text));
  await tx('notes', 'readwrite', s => { s.put({ id, iv: b64(iv), data: b64(data) }, id); });
}

export async function getNote(id) {
  if (!notesKey) return '';
  const rec = await tx('notes', 'readonly', s => reqP(s.get(id)));
  if (!rec) return '';
  try { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(rec.iv) }, notesKey, unb64(rec.data))); } catch { return ''; }
}

export async function exportNotesBackup() {
  const meta = await kvGet('notesMeta');
  const notes = await allNotesRaw();
  const blob = new Blob([JSON.stringify({ kind: 'dpdpm-private-notes', v: 1, exported: new Date().toISOString(), meta, notes })], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'dpdp-private-notes.encrypted.json';
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export async function importNotesBackup(file) {
  const obj = JSON.parse(await file.text());
  if (obj.kind !== 'dpdpm-private-notes' || !obj.meta || !Array.isArray(obj.notes)) throw new Error('Not a private notes backup.');
  await kvPut('notesMeta', obj.meta);
  await tx('notes', 'readwrite', s => { s.clear(); for (const n of obj.notes) if (n && n.id && n.iv && n.data) s.put({ id: String(n.id), iv: String(n.iv), data: String(n.data) }, String(n.id)); });
  notesKey = null;
  return obj.notes.length;
}

// ---- Public API
// Read-only checks must not create the store (so "Remove" leaves nothing behind).
async function storeExists() {
  try { if (indexedDB.databases) return (await indexedDB.databases()).some(d => d.name === DB); } catch { /* fall through */ }
  return new Promise((resolve) => {
    const r = indexedDB.open(DB);
    r.onupgradeneeded = () => { r.transaction.abort(); };
    r.onsuccess = () => { r.result.close(); resolve(true); };
    r.onerror = () => resolve(false);
  });
}
export async function hasPack() { try { return (await storeExists()) && !!(await kvGet('pack')); } catch { return false; } }
export function isUnlocked() { return !!C.priv; }

export async function loadPackFile(file, passphrase) {
  if (!passphrase || passphrase.length < 14) throw new Error('The passphrase has at least 14 characters.');
  let env;
  try { env = JSON.parse(await file.text()); } catch { throw new Error('This file is not a valid pack (damaged or wrong file).'); }
  const content = await decryptEnvelope(env, passphrase);
  // Replace any older pack; keep notes if the same passphrase opens them, otherwise re-encrypt from memory or reset.
  const oldKey = notesKey;
  let key = await notesSetup(passphrase);
  if (!key) {
    if (oldKey) {
      const raw = await allNotesRaw();
      const texts = [];
      for (const rec of raw) { try { texts.push([rec.id, new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(rec.iv) }, oldKey, unb64(rec.data)))]); } catch { /* skip */ } }
      key = await notesSetup(passphrase, { reset: true });
      await notesClear(); notesKey = key;
      for (const [id, t] of texts) await saveNote(id, t);
    } else {
      await notesClear();
      key = await notesSetup(passphrase, { reset: true });
    }
  }
  notesKey = key;
  await kvPut('pack', env);
  await kvPut('packInfo', { loaded: new Date().toISOString(), title: content.title || 'Private pack', version: content.version || '' });
  applyPack(content);
  return C.priv;
}

export async function unlock(passphrase) {
  const env = await kvGet('pack');
  if (!env) throw new Error('No private pack on this device.');
  const content = await decryptEnvelope(env, passphrase);
  notesKey = await notesSetup(passphrase);
  applyPack(content);
  return C.priv;
}

export async function removePack() {
  C.priv = null; notesKey = null;
  await new Promise((resolve, reject) => { const r = indexedDB.deleteDatabase(DB); r.onsuccess = resolve; r.onerror = () => reject(r.error); r.onblocked = resolve; });
}

export async function packInfo() { try { return (await storeExists()) ? await kvGet('packInfo') : null; } catch { return null; } }

export function promptUnlock(after) {
  const input = h('input', { type: 'password', autocomplete: 'off', 'aria-label': 'Passphrase', placeholder: 'Passphrase' });
  const msg = h('p', { class: 'muted small', role: 'alert' });
  const go = async () => {
    msg.textContent = 'Unlocking…';
    try { await unlock(input.value); input.value = ''; close(); banner('Private pack unlocked for this session.'); after && after(); }
    catch (e) { msg.textContent = e.message; }
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  const close = modal('Unlock private pack', h('div', null, h('p', null, 'Enter the passphrase for your private pack. It is used on this device only and never stored.'), input, msg,
    h('div', { class: 'btnrow' }, h('button', { class: 'btn primary', onclick: go }, 'Unlock'), h('button', { class: 'btn', onclick: () => close() }, 'Not now'))));
  setTimeout(() => input.focus(), 50);
}

export async function promptUnlockIfNeeded() {
  if (C.priv) return;
  if (await hasPack()) promptUnlock(() => { if (location.hash.startsWith('#/private') || location.hash.startsWith('#/deliverable')) window.dispatchEvent(new HashChangeEvent('hashchange')); });
}
