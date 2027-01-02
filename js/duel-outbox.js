/* Duels that failed to save (2026-12-27: the report server stopped taking them for 19 minutes, and every one was gone for good, with its XP and
   a tournament's prize). A duel that gets no answer, or an answer that says try later, stays in this browser and is sent again: when the game opens,
   when the connection is back, after the next duel that saves, and when a prize asks for it. Oldest first, for a week.
   Guard: tools/test_duel_outbox.mjs */
const KEY = 'lrplay:unsent', DAYS = 7 * 864e5, MAX = 20, SIZE = 1500000;
const read = () => { try { const l = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(l) ? l.filter(x => x && x.body && Date.now() - x.at < DAYS) : []; } catch (e) { return []; } };
const write = l => { try { l.length ? localStorage.setItem(KEY, JSON.stringify(l)) : localStorage.removeItem(KEY); return true; } catch (e) { return false; } };
/* one save. { id } when it is in, { later: true } when it is worth sending again, {} when the server will never take it */
export async function sendDuel(url, body, keepalive) {
  let r; try { r = await fetch(url + '/duel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive }); } catch (e) { return { later: true }; }
  if (r.status === 429 || r.status >= 500) return { later: true };
  const j = await r.json().catch(() => null); return j && j.id ? { id: j.id } : r.ok ? { later: true } : {};
}
// what: { body, uid: whose duel, tour: the tournament it won a match of }. False when this browser has no room for it
export function keepDuel(what) {
  let l = [...read(), { ...what, at: Date.now() }].slice(-MAX), s; while (l.length && (s = JSON.stringify(l)).length > SIZE) l = l.slice(1);
  return l.length > 0 && write(l);
}
export const unsent = uid => read().some(x => !x.uid || x.uid === uid);
let busy = null;
/* got(entry, id): the duel is saved now. It is off the list before got runs, so nothing is sent twice. Another account's duels wait for that account */
export function resend(url, uid, got) {
  return busy || (busy = (async () => {
    await null;   // so busy is set before this can finish
    for (const x of read()) { if (x.uid && x.uid !== uid) continue;
      const r = await sendDuel(url, x.body, false); if (r.later) break;
      write(read().filter(y => y.at !== x.at || JSON.stringify(y.body) !== JSON.stringify(x.body)));
      if (r.id) try { await got(x, r.id); } catch (e) { console.error('unsent duel', e); }
    }
  })().finally(() => { busy = null; }));
}
