// Service worker: caches the whole app and all public content on install.
// One cache per version. Old and new files are never mixed: the active worker serves only its own cache.
// A new version waits until the user taps "Update now" (SKIP_WAITING); it never activates mid-session on its own.
const VERSION = "2026.12.22.2213-954c06fb";
const FILES = [
"./",
"./index.html",
"./manifest.webmanifest",
"./css/app.css",
"./icons/icon-192.png",
"./icons/icon-512.png",
"./icons/icon-maskable-512.png",
"./icons/apple-touch-icon.png",
"./js/components.js",
"./js/content.js",
"./js/evaluate.js",
"./js/keys.js",
"./js/law.js",
"./js/main.js",
"./js/privatepack.js",
"./js/readiness.js",
"./js/schedule.js",
"./js/srs.js",
"./js/store.js",
"./js/ui.js",
"./js/views/clauses.js",
"./js/views/deliverables.js",
"./js/views/learn.js",
"./js/views/practise.js",
"./js/views/readiness.js",
"./js/views/settings.js",
"./js/views/summary.js",
"./js/views/today.js",
"./content/banks/common.json",
"./content/banks/law-d1.json",
"./content/banks/law-d2.json",
"./content/banks/law-d3.json",
"./content/banks/law-d4.json",
"./content/banks/law-d5.json",
"./content/banks/law-d6.json",
"./content/banks/law-d7.json",
"./content/banks/law-mock.json",
"./content/banks/summary.json",
"./content/banks/tests.json",
"./content/days/day01.json",
"./content/days/day02.json",
"./content/days/day03.json",
"./content/days/day04.json",
"./content/days/day05.json",
"./content/days/day06.json",
"./content/days/day07.json",
"./content/days/day08.json",
"./content/days/day09.json",
"./content/days/day10.json",
"./content/days/day11.json",
"./content/days/day12.json",
"./content/law/act.json",
"./content/law/commencement.json",
"./content/law/notes.json",
"./content/law/rules.json",
"./content/law/sector.json",
"./content/meta.json",
"./content/partb/d01-charter.json",
"./content/partb/d02-applicability.json",
"./content/partb/d03-inventory.json",
"./content/partb/d04-flows.json",
"./content/partb/d05-appassess.json",
"./content/partb/d06-gap.json",
"./content/partb/d07-risk.json",
"./content/partb/d08-roadmap.json",
"./content/partb/d09-governance.json",
"./content/partb/d10-notice.json",
"./content/partb/d11-processor.json",
"./content/partb/d12-dpia.json",
"./content/partb/d13-security.json",
"./content/partb/d14-retention.json",
"./content/partb/d15-breach.json",
"./content/partb/d16-rights.json",
"./content/partb/d17-training.json",
"./content/partb/d18-steerco.json",
"./content/partb/partb.json",
"./content/topics.json"
];
const CACHE = `dpdpm-${VERSION}`;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Fetch each file fresh from the network (bypass HTTP cache) so a version never contains stale files.
    await Promise.all(FILES.map(async (f) => {
      const res = await fetch(new Request(f, { cache: 'reload' }));
      if (!res.ok) throw new Error(`Failed to cache ${f}: ${res.status}`);
      await cache.put(f, res);
    }));
    // First install: no page is controlled yet, so taking over at once is safe.
    const clientsList = await self.clients.matchAll({ includeUncontrolled: true });
    const anyControlled = (await self.clients.matchAll()).length > 0;
    if (!anyControlled && !(await hasOtherVersion())) await self.skipWaiting();
    void clientsList;
  })());
});

async function hasOtherVersion() {
  const keys = await caches.keys();
  return keys.some(k => k.startsWith('dpdpm-') && k !== CACHE);
}

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('dpdpm-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  const msg = event.data || {};
  if (msg.type === 'SKIP_WAITING') self.skipWaiting();
  if (msg.type === 'STATUS') {
    event.waitUntil((async () => {
      const cache = await caches.open(CACHE);
      const keys = await cache.keys();
      const port = event.ports && event.ports[0];
      const out = { version: VERSION, cached: keys.length, total: FILES.length, complete: keys.length >= FILES.length };
      if (port) port.postMessage(out);
    })());
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // the app makes no outside requests
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (req.mode === 'navigate') {
      const hit = await cache.match('./index.html');
      if (hit) return hit;
    }
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try { return await fetch(req); }
    catch { return new Response('Offline and not cached.', { status: 503, headers: { 'Content-Type': 'text/plain' } }); }
  })());
});
