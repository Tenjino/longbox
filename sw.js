// NEW: Price check in the Scan tab: take a picture and see real sales, with the source | Is it a good deal? Type what the seller asks | Graded cases: certificate number, grade and everything on the label | Worth grading: a rainbow filter in your collection, with the math | News in two parts: comic books, and movies, series and events | The camera asks Google by itself about comics it does not know
// Keeps the app working offline. Data and pages: network first. Covers: saved after first view.
const V = 'longbox-v30', IMG = 'longbox-covers';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/data.js', 'js/store.js', 'js/value.js', 'js/api.js', 'js/scan.js', 'js/find.js', 'js/finder.js', 'js/more.js', 'js/badges.js', 'js/live.js', 'js/eyes.js', 'js/turbo.js', 'js/steady.js', 'js/ballpark.js', 'js/check.js', 'fonts/bowlby.woff2', 'fonts/barlow-400.woff2', 'fonts/barlow-600.woff2', 'fonts/barlow-700.woff2', 'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V && x !== IMG && !x.startsWith('longbox-eyes')).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
const trim = async () => { const c = await caches.open(IMG), k = await c.keys(); for (const r of k.slice(0, Math.max(0, k.length - 700))) await c.delete(r); };
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET') return;
  if (r.destination === 'image' && u.origin !== location.origin && u.pathname.includes('/original/')) return;
  if (r.destination === 'image' && u.origin !== location.origin) return e.respondWith(caches.open(IMG).then(async c => { const hit = await c.match(r.url); if (hit) return hit; const n = await fetch(r); if (n.ok || n.type === 'opaque') { c.put(r.url, n.clone()); if (Math.random() < .05) e.waitUntil(trim()); } return n; }));
  if (u.origin !== location.origin || u.pathname.endsWith('/sw.js') || (u.pathname.includes('/eyes/') && !u.pathname.endsWith('.mjs') && !u.pathname.endsWith('.json'))) return;
  if (/\/(fonts|vendor|icons)\//.test(u.pathname)) return e.respondWith(caches.match(r).then(h => h || fetch(r).then(n => { const k = n.clone(); caches.open(V).then(c => c.put(r, k)); return n; })));
  e.respondWith(fetch(r, { cache: 'no-cache' }).then(n => { if (n.ok) { const k = n.clone(); caches.open(V).then(c => c.put(r, k)); } return n; }).catch(async () => await caches.match(r, { ignoreSearch: true }) || (r.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});
