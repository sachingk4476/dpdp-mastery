// Offline (incl. cold start), update-keeps-progress, and schedule-date tests.
// Usage: node offline.mjs [baseUrl]
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = process.argv[2] || 'http://127.0.0.1:8765/';
const fails = [];
const ok = (c, m) => { if (!c) fails.push(m); console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); };
const browser = await chromium.launch();

// ---------- 1. Offline, including cold start
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  let page = await ctx.newPage();
  page.on('pageerror', e => fails.push(`pageerror: ${e.message}`));
  await page.goto(`${BASE}?date=2026-12-30#/today`);
  await page.waitForSelector('#main .btn');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  // wait until the precache reports complete
  await page.waitForFunction(async () => {
    const keys = await caches.keys(); if (!keys.length) return false;
    const c = await caches.open(keys.find(k => k.startsWith('dpdpm-'))); return (await c.keys()).length >= 70;
  }, null, { timeout: 60000 });
  ok(/Ready to use offline/.test(await page.textContent('body')), 'app says it is ready to use offline');
  await page.close();
  await ctx.setOffline(true);
  page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('requestfailed', r => errs.push(`failed: ${r.url()}`));
  await page.goto(`${BASE}?date=2026-12-30#/today`);
  await page.waitForSelector('#main .btn', { timeout: 15000 });
  ok(/Day 8 of 12/.test(await page.textContent('#main')), 'cold start offline: Today shows Day 8');
  for (const [hash, re] of [['#/block/d8-l1', /six phases/i], ['#/deliverable/d-gap', /Gap report/], ['#/lab/lab-aa-1', /planted/], ['#/clauses', /Section|s\. 8|8\./], ['#/cards', /card|Card/], ['#/summary', /Penalt/i], ['#/readiness', /Readiness|%/]]) {
    await page.evaluate(x => { location.hash = x; }, hash); await page.waitForTimeout(300);
    ok(re.test(await page.textContent('#main')), `offline: ${hash} renders`);
  }
  ok(errs.length === 0, `offline: no errors or failed requests (${errs.slice(0, 3).join(' | ')})`);
  await ctx.close();
}

// ---------- 2. Update keeps progress
{
  const ctx = await browser.newContext({ viewport: { width: 820, height: 1000 } });
  const page = await ctx.newPage();
  page.on('pageerror', e => fails.push(`update pageerror: ${e.message}`));
  await page.goto(`${BASE}?date=2026-12-23#/today`);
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
  const before = await page.evaluate(() => localStorage.getItem('dpdpm.progress'));
  ok(before && JSON.parse(before).done['d1-l1'], 'update: progress recorded on old version');
  const oldVer = await page.evaluate(async () => (await caches.keys()).find(k => k.startsWith('dpdpm-')));
  // Serve a "new version" of sw.js (same files, new VERSION string).
  const swPath = new URL('../../docs/sw.js', import.meta.url);
  const original = fs.readFileSync(swPath, 'utf8');
  try {
    fs.writeFileSync(swPath, original.replace(/const VERSION = "([^"]+)"/, 'const VERSION = "$1-next"'));
    await page.evaluate(async () => { const reg = await navigator.serviceWorker.getRegistration(); await reg.update(); });
    await page.waitForFunction(() => /Update available/.test(document.body.textContent), null, { timeout: 60000 });
  } finally { fs.writeFileSync(swPath, original); }
  ok(true, 'update: "Update available" shown, old version keeps running');
  await page.locator('button', { hasText: 'Update now' }).click();
  await page.waitForLoadState('load'); await page.waitForTimeout(1500);
  await page.waitForSelector('#main .btn');
  const after = await page.evaluate(() => localStorage.getItem('dpdpm.progress'));
  ok(after && JSON.parse(after).done['d1-l1'], 'update: progress kept after update');
  const keys = await page.evaluate(async () => caches.keys());
  ok(keys.some(k => k.endsWith('-next')), 'update: new cache active');
  ok(!keys.includes(oldVer), `update: old cache removed (${keys.join(', ')})`);
  await ctx.close();
}

// ---------- 3. Schedule dates
{
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 1000 } });
  const page = await ctx.newPage();
  const cases = [
    ['2026-12-22', /Course starts/, 'before the course: start date and diagnostic'],
    ['2026-12-23', /Day 1 of 12.*Part A/s, 'Day 1, Part A'],
    ['2026-12-29', /Day 7 of 12/, 'Day 7 (law mock day)'],
    ['2027-01-01', /Day 10 of 12.*Part B/s, 'Day 10, Part B'],
    ['2027-01-03', /Day 12 of 12/, 'Day 12 (final test day)'],
    ['2027-01-04', /Revision mode/, 'after the course: 15-minute revision mode'],
  ];
  for (const [d, re, label] of cases) {
    await page.goto(`${BASE}?date=${d}#/today`); await page.waitForSelector('#main .btn'); await page.waitForTimeout(200);
    const t = await page.textContent('#main');
    ok(re.test(t), `schedule ${d}: ${label}`);
    if (d === '2026-12-22') ok(/diagnostic/i.test(t), 'schedule 2026-12-22: diagnostic offered');
    if (d === '2027-01-04') ok(/15/.test(t), 'schedule 2027-01-04: 15-minute session');
    if (d >= '2026-12-30' && d <= '2027-01-03') ok(/revision/i.test(t), `schedule ${d}: law revision block in core path`);
    await page.screenshot({ path: `screens/schedule-${d}.png` });
  }
  await ctx.close();
}

await browser.close();
console.log(fails.length ? `\n${fails.length} problem(s):\n${fails.join('\n')}` : '\nAll offline, update and schedule tests passed.');
process.exit(fails.length ? 1 : 0);
