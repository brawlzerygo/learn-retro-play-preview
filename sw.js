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
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== C) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/__/')) return;
  // the preview reuses its next cache number for several pushes, so there even ?v= files go to the network first
  if (u.searchParams.has('v') && !PREVIEW) { e.respondWith(versioned(r, u)); return; }
  if (PREVIEW && u.searchParams.has('v')) { e.respondWith(fresh(r)); return; }
  if (r.mode === 'navigate') e.respondWith(page(r));
});
async function versioned(r, u) {
  const c = await caches.open(C), hit = await c.match(r);
  if (hit) return hit;
  const res = await fetch(r);
  if (res.ok && res.type === 'basic') {
    // a new cache number or push stamp (&b=) replaces the old copy. (2026-12-12 to 12-24 a bracket sat inside a comment here, so this whole
    // file never ran and phones asked for every file again on every start; tools/build_site.mjs now refuses a script that can't be read.)
    await c.delete(u.origin + u.pathname, { ignoreSearch: true });
    await c.put(r, res.clone());
  }
  return res;
}
async function fresh(r) {
  const c = await caches.open(C);
  try { const res = await fetch(r); if (res.ok && res.type === 'basic') await c.put(r, res.clone()); return res; }
  catch (e) { return (await c.match(r)) || Response.error(); }
}
async function page(r) {
  const c = await caches.open(C);
  try { const res = await fetch(r.url, { cache: 'no-cache', credentials: 'same-origin' }); if (res.ok) await c.put('page', res.clone()); return res; }   // always ask the server, never the browser's 10-minute copy (Restart loop on the preview, 2026-12-10)
  catch (e) { return (await c.match('page')) || Response.error(); }
}
