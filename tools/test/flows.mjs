// Interaction test: lesson, quiz, flashcards, scenario, reload persistence, backup and restore.
// Usage: WIDTHS=390,820,1180,1440 node flows.mjs [baseUrl]
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = process.argv[2] || 'http://127.0.0.1:8765/';
const WIDTHS = (process.env.WIDTHS || '390').split(',').map(Number);
const DATE = process.env.DATE || '2026-12-23';
const host = new URL(BASE).host;
const fails = [];
const ok = (cond, msg) => { if (!cond) fails.push(msg); };
fs.mkdirSync('screens', { recursive: true });

const browser = await chromium.launch();
for (const w of WIDTHS) {
  const ctx = await browser.newContext({ viewport: { width: w, height: w < 700 ? 844 : 1000 }, acceptDownloads: true });
  const page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error') fails.push(`[${w}] console: ${m.text()}`); });
  page.on('pageerror', e => fails.push(`[${w}] pageerror: ${e.message}`));
  page.on('request', r => { const u = new URL(r.url()); if (u.protocol.startsWith('http') && u.host !== host) fails.push(`[${w}] outside request: ${r.url()}`); });
  const go = async (hash) => { await page.evaluate(x => { location.hash = x; }, hash); await page.waitForTimeout(300); };
  const state = async (pg = page) => { await pg.waitForTimeout(400); return pg.evaluate(() => JSON.parse(localStorage.getItem('dpdpm.progress') || '{}')); };

  await page.goto(`${BASE}?date=${DATE}#/today`);
  await page.waitForSelector('#main .btn');

  // 1. Lesson: answer each check, step through screens, finish.
  await go('#/block/d1-l1');
  for (let s = 0; s < 8; s++) {
    const opt = page.locator('#main .opt:not([disabled])').first();
    if (await opt.count()) await opt.click();
    const next = page.locator('#main button', { hasText: 'Next ›' });
    if (await next.count()) { await next.first().click(); await page.waitForTimeout(150); } else break;
  }
  ok(/Say it to a CXO|CXO/i.test(await page.textContent('#main')), `[${w}] lesson: final CXO screen not reached`);
  await page.screenshot({ path: `screens/flow-${w}-lesson-end.png` });
  const fin = page.locator('#main a.btn.primary').last();
  await fin.click(); await page.waitForTimeout(300);
  let st = await state();
  ok(st.done && st.done['d1-l1'], `[${w}] lesson: not marked done`);

  // 2. Quiz: complete Day 1 quiz.
  await go('#/test/q-d1');
  await page.locator('#main button', { hasText: 'Start' }).click();
  for (let i = 0; i < 10; i++) {
    await page.locator('#main .opt').first().click();
    await page.locator('#main button:not(.hidden)', { hasText: /Next ›|See result/ }).click();
    await page.waitForTimeout(80);
  }
  const res = await page.textContent('#main');
  ok(/%/.test(res), `[${w}] quiz: no result shown`);
  await page.screenshot({ path: `screens/flow-${w}-quiz-result.png` });
  st = await state();
  ok(st.tests && st.tests['q-d1'] && st.tests['q-d1'].length, `[${w}] quiz: result not saved`);

  // 3. Flashcards: flip with space, rate Good with 3.
  await go('#/cards');
  for (let i = 0; i < 5; i++) {
    await page.locator('.flash').first().waitFor();
    await page.keyboard.press('Space'); await page.waitForTimeout(60);
    if (i === 0) await page.screenshot({ path: `screens/flow-${w}-card-back.png` });
    await page.keyboard.press('3'); await page.waitForTimeout(60);
  }
  st = await state();
  ok(st.cards && Object.keys(st.cards).length >= 5, `[${w}] cards: ratings not saved (${st.cards ? Object.keys(st.cards).length : 0})`);

  // 4. Scenario: write an answer and reveal the model.
  await go('#/block/d1-sc1');
  await page.fill('#main textarea', 'The vendor is a processor for dashboards and a fiduciary for model training. s. 8(1) and s. 8(2).');
  await page.locator('#main button', { hasText: 'Show model answer' }).click();
  await page.waitForTimeout(200);
  ok(/Roles/.test(await page.textContent('#main')), `[${w}] scenario: model answer not shown`);
  await page.screenshot({ path: `screens/flow-${w}-scenario.png`, fullPage: true });

  // 4b. Review lab: mark two planted errors and one decoy, compare, write a comment.
  await go('#/lab/lab-gp-1');
  for (const [seg, sev] of [['s6', 'Critical'], ['s12', 'Critical'], ['s5', 'Major']]) {
    await page.locator(`#main .seg[data-seg="${seg}"]`).first().click();
    await page.locator('#modal-root .sev button', { hasText: sev }).first().click();
    await page.waitForTimeout(100);
  }
  ok(/3 marked/.test(await page.textContent('#main')), `[${w}] lab: marks not counted`);
  await page.locator('#main button', { hasText: 'Compare with the answer key' }).click();
  await page.waitForTimeout(300);
  const labTxt = await page.textContent('#main');
  ok(/Found 2 of 7 planted errors/.test(labTxt), `[${w}] lab: wrong hit count`);
  ok(/1 false alarm/.test(labTxt), `[${w}] lab: decoy not counted as false alarm`);
  ok(await page.locator('#main .seg.miss').count() >= 5, `[${w}] lab: missed errors not highlighted`);
  await page.fill('#main textarea', 'C2 states a ground that does not exist; restate and rerate.');
  await page.locator('#main button', { hasText: 'Show model comment' }).click();
  await page.waitForTimeout(200);
  ok(/Model comment/.test(await page.textContent('#main')), `[${w}] lab: model comment not shown`);
  await page.screenshot({ path: `screens/flow-${w}-lab.png`, fullPage: true });
  st = await state();
  ok(st.labs && st.labs['lab-gp-1'] && st.labs['lab-gp-1'].best > 0 && st.labs['lab-gp-1'].comment, `[${w}] lab: result or comment not saved`);

  // 4c. Consistency drill.
  await go('#/consistency/cx-1');
  await page.locator('#main .seg', { hasText: 'G2 (Critical)' }).first().click();
  await page.locator('#main button', { hasText: 'Check my answer' }).click();
  await page.waitForTimeout(200);
  ok(/1 of 4 conflicts found/.test(await page.textContent('#main')), `[${w}] consistency: wrong result`);

  // 5. Reload persistence.
  await page.reload(); await page.waitForSelector('#main .btn');
  st = await state();
  ok(st.done && st.done['d1-l1'] && st.tests['q-d1'] && st.labs && st.labs['lab-gp-1'], `[${w}] reload: progress lost`);
  await go('#/today');
  ok(/1\/7 core blocks done|2\/7 core blocks done/.test(await page.textContent('#main')), `[${w}] today: progress count not shown`);

  // 6. Backup, wipe, restore.
  await go('#/settings');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#main button', { hasText: 'Back up progress' }).click()]);
  const file = `screens/backup-${w}.json`;
  await dl.saveAs(file);
  const backup = JSON.parse(fs.readFileSync(file, 'utf8'));
  ok(backup.kind === 'progress-backup', `[${w}] backup: wrong kind`);
  // Restore into a fresh browser profile (a new device): no progress until the backup is loaded.
  const ctx2 = await browser.newContext({ viewport: { width: w, height: w < 700 ? 844 : 1000 } });
  const p2 = await ctx2.newPage();
  p2.on('pageerror', e => fails.push(`[${w}] restore pageerror: ${e.message}`));
  await p2.goto(`${BASE}?date=${DATE}#/settings`);
  await p2.waitForSelector('#main .btn');
  st = await state(p2);
  ok(!(st.done && st.done['d1-l1']), `[${w}] fresh profile: progress already present`);
  await p2.setInputFiles('input[aria-label="Choose backup file"]', file);
  st = await state(p2);
  ok(st.done && st.done['d1-l1'] && st.tests && st.tests['q-d1'], `[${w}] restore: progress not restored`);
  ok(/Progress restored/.test(await p2.textContent('#main')), `[${w}] restore: no confirmation shown`);
  await p2.reload(); await p2.waitForSelector('#main .btn');
  st = await state(p2);
  ok(st.done && st.done['d1-l1'], `[${w}] restore: lost after reload`);
  await ctx2.close();
  await ctx.close();
}
await browser.close();
console.log(fails.length ? fails.join('\n') : 'All flows passed.');
process.exit(fails.length ? 1 : 0);
