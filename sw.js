/* Learn Retro Play's offline helper (Install Play as an app on computers, v1.92; spec notes/sessions/game-design/specs/install-app.md).
   It lets the game install cleanly and start fast, and it never serves an old game:
   - on play.learnretro.com, files with a ?v= cache number (the game's js and css) come from the cache once fetched (on the preview,
     which reuses its number across pushes, they go to the network first); a new number is a new file, so it loads fresh,
     and the old copy of that file is dropped;
   - everything else (index.html, the update check, art, data) goes to the network first, with the cache only as an offline fallback
     for the page itself;
   - sign-in (/__/auth/), other sites and anything but GET are left alone.
   The game registers it only on play.learnretro.com and preview-play, never on localhost. */
const C = 'lrplay-v1', PREVIEW = /^preview-/.test(location.hostname);
self.addEventListener('install', () => self.skipWaiting());
/* Saving is a bonus, never a condition (R-2508, 2026-12-25: an app that stayed on its opening screen). A phone with no room left refuses to save, and its
   storage can fail to open or never answer; each of those used to stop the file, so the game couldn't start. Now every wait on storage gives up after
   1.5 seconds and every failure is ignored, and the file comes from the network. Guard: tools/test_sw_full.mjs */
const soon = (p, ms = 1500) => Promise.race([Promise.resolve(p).catch(() => null), new Promise(r => setTimeout(() => r(null), ms))]);
const box = () => soon(Promise.resolve().then(() => caches.open(C)));
const find = async (c, k) => (c && await soon(c.match(k))) || null;
const keep = (e, work) => e.waitUntil(soon(Promise.resolve().then(work), 30000));   // after the answer has gone out
self.addEventListener('activate', e => e.waitUntil((async () => {
  await soon((async () => { for (const k of await caches.keys()) if (k !== C) await caches.delete(k); })());
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/__/')) return;
  // the preview reuses its next cache number for several pushes, so there even ?v= files go to the network first
  if (u.searchParams.has('v')) { e.respondWith(PREVIEW ? fresh(e, r) : versioned(e, r, u)); return; }
  if (r.mode === 'navigate') e.respondWith(page(e, r));
});
async function versioned(e, r, u) {
  const c = await box(), hit = await find(c, r);
  if (hit) return hit;
  const res = await fetch(r);
  if (c && res.ok && res.type === 'basic') {
    const copy = res.clone();
    // a new cache number or push stamp (&b=) replaces the old copy. (2026-12-12 to 12-24 a bracket sat inside a comment here, so this whole
    // file never ran and phones asked for every file again on every start; tools/build_site.mjs now refuses a script that can't be read.)
    keep(e, async () => { if (await old(copy.clone(), u)) return; await c.delete(u.origin + u.pathname, { ignoreSearch: true }); await c.put(r, copy); });
  }
  return res;
}
/* right after a push the server can still hand out a file's old copy under its new address. That copy asks for the other files by the old stamp, so it is
   never saved: the next start asks again (R-2970, 2026-12-29: a saved one kept the Gauntlet stuck). Guard: tools/test_mixed_files.mjs */
async function old(res, u) { const b = u.searchParams.get('b'); if (!b || !/\.m?js$/.test(u.pathname)) return false; return [...(await res.text()).matchAll(/[?]v=\d+&b=(\d+)/g)].some(m => m[1] !== b); }
async function fresh(e, r) {
  const c = await box();
  try { const res = await fetch(r); if (c && res.ok && res.type === 'basic') { const copy = res.clone(); keep(e, () => c.put(r, copy)); } return res; }
  catch (err) { return (await find(c, r)) || Response.error(); }
}
async function page(e, r) {
  const c = await box();
  try { const res = await fetch(r.url, { cache: 'no-cache', credentials: 'same-origin' }); if (c && res.ok) { const copy = res.clone(); keep(e, () => c.put('page', copy)); } return res; }   // always ask the server, never the browser's 10-minute copy (Restart loop on the preview, 2026-12-10)
  catch (err) { return (await find(c, 'page')) || Response.error(); }
}
