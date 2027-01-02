/* The accounts server sometimes fails one request (502, 503 or 504) and answers the next one: friends and Cards then didn't open until the player tried
   again (a player's report, 2026-12-28). A request that is safe to repeat (a read, or the Cards sync) is asked again by itself, twice at most, after a short wait. Requests that change
   something are never sent twice. go: sends it, gives the response. ok: it is safe to repeat. signal: stop waiting when the caller gave up.
   Guard: tools/test_retry.mjs */
export const RETRY_MS = [900, 2500];
export async function askAgain(go, ok, signal, ms = RETRY_MS) {
  let r = await go();
  for (const w of ok ? ms : []) {
    if (![502, 503, 504].includes(r.status) || signal?.aborted) break;
    await new Promise(y => setTimeout(y, w * (.8 + Math.random() * .4)));   // spread out, so many players never ask again at the same moment
    if (signal?.aborted) break;
    r = await go();
  }
  return r;
}
