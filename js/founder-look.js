/* How the Founder is drawn (approved picture 2026-12-22). Loaded before the screens, which pass a player with fdr: 1 (set by the accounts server only,
   js/founder.js). Attributes, not classes: Friends, Online and the player pages put a prefix on every class name. css/founder.css has the looks. */
(function () {
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  self.lrFdr = {
    // is this browser signed in to the marked account? js/account.js keeps lrplay:fdr (that account's id) in step with /me
    on() { const u = get('lrplay:fdr'); if (!u) return false; try { return JSON.parse(get('lrplay:acct')).uid === u; } catch (e) { return false; } },
    // html: the name, already escaped. A long name shortens before the mark does
    name: (p, html) => p && p.fdr ? `<span data-fdn><span>${html}</span><img src="assets/logo-t4.png" alt=""></span>` : p && (p.nc === 'g' || p.nc === 'p') ? `<span data-rkn="${p.nc}">${html}</span>` : html,   // nc: gold after a Legend season, purple after a Master one (js/ranked.js)
    // this player's own marks, for screens that draw you
    me() { const c = !this.on() && self.lrRkMine && self.lrRkMine(); return { fdr: this.on() ? 1 : 0, ...(c && c.nc ? { nc: c.nc } : {}) }; },
    title: big => `<span data-fdt${big ? '="shine"' : ''}>Founder</span>`, chip: '<span data-fd1>1 of 1</span>',
    // attributes and inside of a round picture of s px
    ring: s => `data-fda="${s < 60 ? 's' : 'l'}"`, pic: st => `<i${st ? ` style="${st}"` : ''}></i>`,
  };
})();
