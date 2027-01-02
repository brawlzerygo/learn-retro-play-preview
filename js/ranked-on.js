/* THE RANKED SWITCH, and the season calendar. The game and the accounts server both read this file, so one edit turns ranked on in both.
   '' = off. '2027-02' = on from February 1, Season 1 starts that day and every season lasts two calendar months.
   '2026-12-30+2027-01' = the same calendar from January 1, but Season 1 already opens on December 30.
   '2027-01-20/3' = a test: starts that day, every season lasts 3 days. A date still ahead keeps ranked off until midnight that day (Chicago). */
export const RANKED = { live: '2026-12-30+2027-01', preview: '2026-12-12/14' };
// the formats with a ranked ladder: Goat and Edison at launch (Zack, 2026-12-30: "we should launch with only those two"). The others are added here later; the
// screens and both servers follow this list. Once ranked is live only add to it: a format taken out loses its ladder
export const RANKED_FORMATS = ['goat', 'edison'];
export const whereOf = host => /^preview-/.test(host || '') ? 'preview' : 'live';

// midnight in Chicago on that day (6:00 or 5:00 UTC)
const midnight = (y, m, d) => { const t = Date.UTC(y, m - 1, d, 6); return t - (+new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hourCycle: 'h23' }).format(t)) * 36e5; };
// season n of a switch: { n, starts, ends } in ms, or null when the switch is off or unreadable
export function season(spec, n) {
  let m = /^(\d{4})-(\d\d)$/.exec(spec || '');
  if (m) { const at = k => { const x = +m[1] * 12 + +m[2] - 1 + k * 2; return midnight(Math.floor(x / 12), x % 12 + 1, 1); }; return { n, starts: at(n - 1), ends: at(n) }; }
  // '2026-12-30+2027-01': Season 1 opens early, on that day, and still ends with the calendar's first season (March 1); every later season is the calendar's own
  m = /^(\d{4})-(\d\d)-(\d\d)\+(\d{4}-\d\d)$/.exec(spec || ''); if (m) { const s = season(m[4], n); return s && n === 1 ? { ...s, starts: Math.min(s.starts, midnight(+m[1], +m[2], +m[3])) } : s; }
  m = /^(\d{4})-(\d\d)-(\d\d)\/(\d{1,3})$/.exec(spec || ''); if (!m || !+m[4]) return null;
  const a = midnight(+m[1], +m[2], +m[3]), len = +m[4] * 864e5; return { n, starts: a + (n - 1) * len, ends: a + n * len };
}
// the season running at a moment; null when ranked is off or hasn't started
export function seasonAt(spec, t) {
  const one = season(spec, 1); if (!one || t < one.starts) return null;
  for (let n = Math.max(1, Math.floor((t - one.starts) / ((one.ends - one.starts) * 1.06)));; n++) { const s = season(spec, n); if (t < s.ends) return s; }
}
// how many seasons have their sleeves and boards drawn (assets/ranked/season, assets/boardtex/season<n>-*). A later season shows the last drawn set until its own is in
export const SEASON_ART = 1, seasonArt = n => Math.min(+n || 1, SEASON_ART);
export const seasonTitle = id => { const m = /^season(\d+)-([0-6])$/.exec(id || ''); return m ? `Season ${m[1]} ${['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Master', 'Legend'][m[2]]}` : ''; };
