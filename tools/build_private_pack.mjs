// Build the encrypted private pack from private/content/*.json.
// Usage (you run this):   node tools/build_private_pack.mjs
// Test use only:          node tools/build_private_pack.mjs --in <dir> --out <file> --passphrase-stdin
// The passphrase is read from the terminal with echo off. It is never saved, printed or logged.
// Encryption: AES-256-GCM, random 16-byte salt and 12-byte nonce, key from PBKDF2-SHA-256 with 600,000 iterations.
// Standard Web Crypto (Node's built-in crypto.webcrypto). No custom cryptography.
import { webcrypto as wc } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const IN = path.resolve(opt('--in', path.join(ROOT, 'private', 'content')));
const OUT = path.resolve(opt('--out', path.join(ROOT, 'private', 'dpdp-private.pack')));
const ITER = 600000;
const MIN_LEN = 14;

function readContent() {
  if (!fs.existsSync(IN)) throw new Error(`No private content folder: ${IN}`);
  const files = fs.readdirSync(IN).filter(f => f.endsWith('.json')).sort();
  if (!files.length) throw new Error(`No .json files in ${IN}`);
  const out = { title: 'Private pack', version: '1', built: new Date().toISOString().slice(0, 10) };
  for (const f of files) {
    const obj = JSON.parse(fs.readFileSync(path.join(IN, f), 'utf8'));
    for (const [k, v] of Object.entries(obj)) {
      if (Array.isArray(v)) out[k] = [...(out[k] || []), ...v];
      else out[k] = v;
    }
  }
  out.built = new Date().toISOString().slice(0, 10);
  return out;
}

function askHidden(prompt) {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    if (!stdin.isTTY) { reject(new Error('Run this in a terminal so the passphrase can be typed with echo off.')); return; }
    process.stdout.write(prompt);
    stdin.setRawMode(true); stdin.resume(); stdin.setEncoding('utf8');
    let s = '';
    const onData = (ch) => {
      for (const c of ch) {
        if (c === '\r' || c === '\n') { stdin.setRawMode(false); stdin.pause(); stdin.off('data', onData); process.stdout.write('\n'); resolve(s); return; }
        if (c === '\u0003') { stdin.setRawMode(false); process.stdout.write('\n'); process.exit(130); }
        if (c === '\u007f' || c === '\b') { s = s.slice(0, -1); continue; }
        s += c;
      }
    };
    stdin.on('data', onData);
  });
}

function readStdin() {
  return new Promise((resolve) => { let s = ''; process.stdin.setEncoding('utf8'); process.stdin.on('data', d => { s += d; }); process.stdin.on('end', () => resolve(s.replace(/\r?\n$/, ''))); });
}

const b64 = (u8) => Buffer.from(u8).toString('base64');

async function encrypt(obj, passphrase) {
  const salt = wc.getRandomValues(new Uint8Array(16));
  const iv = wc.getRandomValues(new Uint8Array(12));
  const base = await wc.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  const key = await wc.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITER }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const data = new Uint8Array(await wc.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj))));
  return { format: 'dpdpm-pack', v: 1, kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: ITER, salt: b64(salt) }, cipher: { name: 'AES-GCM', iv: b64(iv) }, data: b64(data) };
}

try {
  const content = readContent();
  let pass;
  if (args.includes('--passphrase-stdin')) pass = await readStdin();
  else {
    pass = await askHidden(`Passphrase (at least ${MIN_LEN} characters): `);
    if (pass.length >= MIN_LEN) {
      const again = await askHidden('Type it again: ');
      if (again !== pass) throw new Error('The two passphrases do not match. Nothing was written.');
    }
  }
  if (pass.length < MIN_LEN) throw new Error(`The passphrase must have at least ${MIN_LEN} characters. Nothing was written.`);
  const env = await encrypt(content, pass);
  pass = null;
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(env));
  const n = (k) => (content[k] || []).length;
  console.log(`Wrote ${path.relative(ROOT, OUT) || OUT}: ${n('reviews')} reviews, ${n('lessons')} lessons, ${n('cards')} cards, ${n('standardList')} standard-list items, ${n('inventory')} inventory rows.`);
  console.log('Copy this file to your iPad (Files app), then in the app open Settings → Load private pack.');
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
