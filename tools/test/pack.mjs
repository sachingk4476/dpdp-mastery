// Private pack test with fictional content and a test passphrase.
// Usage: node pack.mjs <dir-with-t1.pack,t2.pack,damaged.pack> [baseUrl]
import { chromium } from 'playwright';
import path from 'node:path';

const DIR = process.argv[2];
const BASE = process.argv[3] || 'http://127.0.0.1:8765/';
const PASS = 'correct horse battery staple';
const fails = [];
const ok = (c, m) => { if (!c) fails.push(m); console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 820, height: 1000 } });
let page = await ctx.newPage();
const watch = (p) => {
  p.on('dialog', d => { fails.push(`dialog opened: ${d.message()}`); d.dismiss(); });
  p.on('pageerror', e => fails.push(`pageerror: ${e.message}`));
  p.on('console', m => { if (m.type() === 'error') fails.push(`console: ${m.text()}`); });
};
watch(page);
const msg = async () => (await page.locator('#main [role=status]').last().textContent()) || '';
const go = async (hash) => { await page.evaluate(x => { location.hash = x; }, hash); await page.waitForTimeout(300); };

// Prime the offline cache, add some progress, then cut the network.
await page.goto(`${BASE}?date=2026-12-31#/today`);
await page.waitForSelector('#main .btn');
await page.evaluate(async () => { await navigator.serviceWorker.ready; });
await page.reload(); await page.waitForSelector('#main .btn');
await page.evaluate(x => { location.hash = x; }, '#/block/d1-l1'); await page.waitForTimeout(300);
for (let s = 0; s < 8; s++) {
  const opt = page.locator('#main .opt:not([disabled])').first();
  if (await opt.count()) await opt.click();
  const next = page.locator('#main button', { hasText: 'Next ›' });
  if (await next.count()) { await next.first().click(); await page.waitForTimeout(150); } else break;
}
await page.locator('#main a.btn.primary').last().click(); await page.waitForTimeout(400);
const hasProg = () => page.evaluate(() => !!(JSON.parse(localStorage.getItem('dpdpm.progress') || '{}').done || {})['d1-l1']);
ok(await hasProg(), 'progress recorded before the pack test');
await ctx.setOffline(true);

const requests = [];
page.on('request', r => { if (!/^(blob|data):/.test(r.url())) requests.push(r.url()); });

const load = async (file, pass) => {
  await go('#/settings');
  await page.setInputFiles('#main input[type=file][aria-label="Choose private pack file"]', path.join(DIR, file));
  await page.fill('#main input[type=password]', pass);
  requests.length = 0;
  await page.locator('#main button', { hasText: 'Load private pack' }).click();
  await page.waitForFunction(() => !/Decrypting/.test(document.querySelector('#main')?.textContent || ''), null, { timeout: 30000 });
  await page.waitForTimeout(200);
  return (await msg()) + ' | ' + (await page.textContent('#main'));
};

ok(/Wrong passphrase|damaged/.test(await load('t1.pack', 'wrong passphrase 1234')), 'wrong passphrase is rejected');
ok(/Wrong passphrase|damaged|not a valid/.test(await load('damaged.pack', PASS)), 'damaged file is rejected');
ok(/at least 14/.test(await load('t1.pack', 'short')), 'short passphrase is rejected');
ok(/Private pack loaded|Fictional test pack v1/.test(await load('t1.pack', PASS)), 'correct passphrase loads the pack (network off)');
ok(requests.length === 0, `loading makes no network request (${requests.length}: ${requests.slice(0, 3).join(', ')})`);

await go('#/private');
let txt = await page.textContent('#main');
ok(/Fictional test pack/.test(txt) && /Version 1/.test(txt), 'pack content is shown');
ok(/<script>alert\(1\)<\/script>/.test(txt) && /<img src=x onerror=alert\(1\)>/.test(txt), 'markup in the pack is shown as text, not run');
ok(await page.locator('#main script, #main img[src="x"]').count() === 0, 'no elements created from pack markup');
ok(await page.evaluate(() => localStorage.getItem('dpdpm.progress').includes('Fictional') === false), 'decrypted content is not written to localStorage');

// Encrypted private note.
await go('#/private/rv-a');
await page.fill('#main textarea', 'My private note on the summary.');
await page.locator('#main button', { hasText: 'Compare with the assessment' }).click();
await page.waitForTimeout(500);
const raw = await page.evaluate(() => new Promise(res => { const r = indexedDB.open('dpdpm-private'); r.onsuccess = () => { const t = r.result.transaction('notes').objectStore('notes').getAll(); t.onsuccess = () => res(JSON.stringify(t.result)); }; }));
ok(raw.length > 10 && !raw.includes('My private note'), 'private note is stored encrypted');
ok(!(await page.evaluate(() => localStorage.getItem('dpdpm.progress'))).includes('My private note'), 'private note is not in the ordinary progress backup');

// Open from closed: passphrase asked again; wrong one refused; right one unlocks; note decrypts.
await page.close();
page = await ctx.newPage(); watch(page);
page.on('request', r => { if (!/^(blob|data):/.test(r.url()) && !r.url().startsWith(BASE)) requests.push(r.url()); });
await page.goto(`${BASE}?date=2026-12-31#/private/rv-a`);
await page.waitForSelector('#modal-root input[type=password]', { timeout: 10000 });
ok(true, 'passphrase is asked when the app is opened from closed (offline cold start)');
await page.fill('#modal-root input[type=password]', 'wrong passphrase 1234');
await page.locator('#modal-root button', { hasText: 'Unlock' }).click();
await page.waitForFunction(() => /Wrong|damaged/.test(document.querySelector('#modal-root [role=alert]')?.textContent || ''), null, { timeout: 30000 });
ok(true, 'wrong passphrase refused at unlock');
await page.fill('#modal-root input[type=password]', PASS);
await page.locator('#modal-root button', { hasText: 'Unlock' }).click();
await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 30000 });
await go('#/private/rv-a'); await page.waitForTimeout(600);
ok((await page.inputValue('#main textarea')) === 'My private note on the summary.', 'private note decrypts after unlock');

// Replace with a newer pack: content changes, progress kept.
ok(/Private pack loaded|Fictional test pack v2/.test(await load('t2.pack', PASS)), 'newer pack loads');
await go('#/private');
txt = await page.textContent('#main');
ok(/Version 2/.test(txt) && /Replacement lesson/.test(txt) && !/Fictional lesson/.test(txt), 'newer pack replaces the old one');
ok(await hasProg(), 'progress kept after replacement');

// Remove.
await go('#/settings');
await page.locator('#main label.check input[type=checkbox]').check();
await page.locator('#main button', { hasText: 'Remove private pack' }).click();
await page.waitForTimeout(800);
ok(/No private pack on this device/.test(await page.textContent('#main')), 'pack removed');
const dbs = await page.evaluate(async () => (await indexedDB.databases()).map(d => d.name));
ok(!dbs.includes('dpdpm-private'), 'encrypted store deleted');
ok(await hasProg(), 'progress kept after removal');
await go('#/private');
ok(/No private pack is loaded/.test(await page.textContent('#main')), 'without a pack only public content is shown');
ok(requests.length === 0, `no outside requests in the whole test (${requests.length})`);

await browser.close();
console.log(fails.length ? `\n${fails.length} problem(s):\n${fails.join('\n')}` : '\nAll pack tests passed.');
process.exit(fails.length ? 1 : 0);
