/* The game's small notices (Zack, 2026-12-31: "I like the look of in the header, but I like the corner card function. So let's combine those two"). A slim dark
   panel that slides in at the bottom right on computers and above the menu bar on phones. Three kinds: an unlock with its pictures and "See them",
   something that worked (green check) and a problem (red mark, what to do on a second line). Everything else shows its words alone.
   js/game.js toast() places it; css/notice.css draws it. The Gauntlet keeps its own style. Test: tools/test_notices.mjs */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const BAD = /^(Couldn.t|Could not|Can.t|Unable|Storage full|Connection problem|No local space|Your browser blocked|Something went wrong|That (file|board) is)|try again|didn.t (go through|download)|could not (be|load)|unavailable|can.t (be|reach|explain)/i;
const OK = /^(Saved|Sent|Added|Removed|Imported|Invite sent|Request sent|Link copied|List copied|Username (copied|changed)|Signed in|Deck picture set|Picture set|Folder .+ made|Plan (saved|applied)|Renamed|Wearing|Using the|Received|Hand (sorted|shuffled)|Sorted|Starred|Copy made|Your rarities are back|Replay data saved)|\b(copied|friends now|is unblocked|added to [^.]+|removed from [^.]+|moved to [^.]+)\.?$/;
/* the kind is read from the English words, before they are translated */
export const kindOf = t => BAD.test(t) ? 'bad' : OK.test(t) ? 'ok' : '';
const svg = d => `<svg class="ntI" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`, ICON = { ok: svg('M5 12.5l4.5 4.5L19 7.5'), bad: svg('M12 4.5v9.5M12 19v.01') };
/* t: the words, or { pics, title, sub, see, go } for an unlock */
export function fill(d, t, close) {
  const tr = s => self.lrTr ? self.lrTr(s) : s; d.classList.add('nt'); d.setAttribute('role', 'status');
  if (typeof t === 'object') { d.classList.add('got');
    d.innerHTML = `<span class="ntP">${t.pics.slice(0, 3).map(u => `<img src="${esc(u)}" alt="">`).join('')}</span><span class="ntT"><b>${esc(t.title)}</b> <small>${esc(t.sub)}</small></span><button type="button" class="ntG">${esc(t.see)}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>`;
    d.querySelector('.ntG').onclick = e => { e.stopPropagation(); close(); t.go(); }; return; }
  const en = String(t), k = kindOf(en), s = String(tr(en)); if (k) d.classList.add(k);
  /* a short first sentence is the headline and the rest goes under it; the whole notice is translated first, so the split never reaches the word lists */
  const m = /^([^.!?]{2,44}[.!?])\s+(\S[\s\S]*)$/.exec(s), p = m && !/\d\.$/.test(m[1]) ? [m[1], m[2]] : [s];
  if (p.length < 2 && s.length > 46) d.classList.add('long');
  d.innerHTML = (ICON[k] || '') + `<span class="ntT" data-noi18n><b>${(p[1] || !d.classList.contains('long')) && p[0].endsWith('.') ? esc(p[0].slice(0, -1)) + '<i>.</i>' : esc(p[0])}</b>${p[1] ? ` <small>${esc(p[1])}</small>` : ''}</span>`;
}
