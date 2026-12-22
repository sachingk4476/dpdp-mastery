// Smoke test: loads every main route at one or more widths, records console errors, page errors and any
// request to a host other than the local server. Usage: node smoke.mjs [baseUrl] [--shots]
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'http://127.0.0.1:8765/';
const SHOTS = process.argv.includes('--shots');
const WIDTHS = (process.env.WIDTHS || '390').split(',').map(Number);
const DATE = process.env.DATE || '2026-12-23';
const ROUTES = (process.env.ROUTES || [
  'today', 'learn', 'day/1', 'day/2', 'day/3', 'day/4', 'day/5', 'day/6', 'day/7', 'block/d3-l3', 'block/d4-l2', 'block/d5-l3', 'block/d6-l5', 'block/d7-l1', 'block/d7-mock1', 'block/d7-br', 'block/d7-rev', 'test/mock', 'day/8', 'day/9', 'day/10', 'day/11', 'day/12', 'block/d8-l1', 'block/d8-ch', 'block/d9-l2', 'block/d10-l2', 'block/d12-final', 'deliverable/d-gap', 'deliverable/d-appassess', 'lab/lab-gp-1', 'lab/lab-aa-2', 'lab/lab-fx-1', 'consistency/cx-1', 'buildorder/bo-1', 'test/final', 'topic/d-gap', 'topic/b-method', 'deliverables?view=public', 'block/d1-l1', 'block/d2-l3', 'block/d1-sc1', 'block/d1-q', 'practise', 'cards',
  'drills', 'scenarios', 'boardroom', 'tests', 'test/diag', 'clauses', 'clause/s8', 'clause/r7', 'clause/asch', 'clause/rsch1',
  'readiness', 'settings', 'mistakes', 'deliverables', 'labs', 'summary', 'topic/consent', 'revision'
].join(',')).split(',');

const host = new URL(BASE).host;
const problems = [];
if (SHOTS) fs.mkdirSync('screens', { recursive: true });

const browser = await chromium.launch();
for (const w of WIDTHS) {
  const ctx = await browser.newContext({ viewport: { width: w, height: w < 700 ? 844 : 1000 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error') problems.push(`[${w}] console: ${m.text()}`); });
  page.on('pageerror', e => problems.push(`[${w}] pageerror: ${e.message}`));
  page.on('request', r => { const u = new URL(r.url()); if (u.protocol.startsWith('http') && u.host !== host) problems.push(`[${w}] outside request: ${r.url()}`); });
  await page.goto(`${BASE}?date=${DATE}#/today`);
  await page.waitForSelector('#main *', { timeout: 15000 });
  for (const r of ROUTES) {
    await page.evaluate(h => { location.hash = h; }, `#/${r}`);
    await page.waitForTimeout(250);
    const txt = (await page.textContent('#main')) || '';
    if (/not found|Being prepared/i.test(txt)) problems.push(`[${w}] #/${r}: shows "${txt.match(/not found|Being prepared/i)[0]}"`);
    if (txt.trim().length < 20) problems.push(`[${w}] #/${r}: almost empty`);
    if (SHOTS) await page.screenshot({ path: `screens/${w}-${r.replace(/[\/?=]/g, '_')}.png`, fullPage: false });
  }
  await ctx.close();
}
await browser.close();
console.log(problems.length ? problems.join('\n') : 'No problems.');
process.exit(problems.length ? 1 : 0);
