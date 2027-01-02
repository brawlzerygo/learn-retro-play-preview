/* THE SHADOW REALM SWITCH (Zack, 2026-12-27: "built on preview and behind an on/off switch", released after ranked).
   One word turns it on or off in each place. Off, the Gauntlet opens straight to Classic, as it did before, and the realm boards are not in any list.
   Off with the Road to Nationals on, the choice of mode still shows, with the Shadow Realm gray and COMING SOON (Zack, 2026-12-28).
   The preview shows what the next release shows; ?shadow opens the Shadow Realm there. Local work: ?adventure turns it on. Neither does anything on the live site. */
export const ADVENTURE = { live: true, preview: true };
export const adventureOn = (host, search) => /^preview-/.test(host || '') ? ADVENTURE.preview || /[?&]shadow\b/.test(search || '') : /^(localhost|127\.0\.0\.1|\[::1\])$/.test(host || '') ? /[?&]adventure\b/.test(search || '') || ADVENTURE.live : ADVENTURE.live;
export const ADVENTURE_ON = adventureOn(self.location?.hostname, self.location?.search);
/* the realms' own duel rules (js/adventure.js duelStart). They reach a duel only from the Shadow Realm itself (gx.sr) with the switch on. A tournament's
   gx.hide is the opponent's hidden name, and it once turned on the realm rule called hide in every tournament duel (2026-12-28). */
export const SR_RULES = ['light', 'ward', 'tomb', 'rise', 'cast', 'toon', 'gust', 'hide', 'grass'];
export const srRules = (gx, on = ADVENTURE_ON) => on && gx && gx.sr === 1 ? Object.fromEntries(SR_RULES.filter(k => gx[k]).map(k => [k, 1])) : {};
