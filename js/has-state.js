/* What is on screen right now, as markers the styles can read: data-hb on <html> and <body>, data-hs on #stage, data-hd on #s-duel and the open screen.
   It replaces :has() on those elements. With :has() there, every arrow, flying card or line of text that came or went made the browser work out the
   styles of the whole page again: 120 times in 28 seconds of a duel, 84% of the style work (measured 2027-01-01 after players' reports of lag).
   In css: body:is([data-hb~=duel],#_._) instead of body:has(#s-duel.on). The second half never matches; it keeps the rule exactly as strong as before.
   A new marker: add its name and selector below. Guard: tools/test_has_state.mjs. Loaded as a plain script, before the game, so the first picture is right */
(() => {
  const B = {
  "screen-skd-skd2": ".screen.on:is(.skd,.skd2,.skd3,.skrun):not(.pedit)",
  "duel": "#s-duel.on",
  "stage-pfon-m": "#stage.pfon:not(.m) #s-profile.screen",
  "results": "#s-results.skd2.on",
  "deck3": "#s-deck.skd3.on",
  "settings": "#s-settings.on",
  "stage-ml": "#stage.ml",
  "screen-skd-pedit": ".screen.on.skd:not(.pedit):not(#s-title)",
  "screen-skrun": ".screen.skrun.on",
  "screen-skrun-pools": ".screen.skrun.on[data-step=pools]",
  "random-skrun-fmt": "#s-random.skrun.on[data-step=fmt]",
  "screen-skd-pedit2": ".screen.skd.on:not(.pedit)",
  "practice-skd-pedit": "#s-practice.skd.on:not(.pedit)",
  "stage-pn-dlg": "#stage .pn.dlg,#stage .veil" }, S = {
  "settings": "#s-settings.on",
  "gauntlet": "#s-gauntlet.on",
  "ghd": ".ghd",
  "layer-bf-ph-layer": "#layer .bf-ph,#layer .bf-tn,#layer .bf-bg,#layer .bf-res:not(.bf-set)",
  "layer-bf-ph-layer2": "#layer .bf-ph,#layer .bf-tn,#layer .bf-nm,#layer .bf-bg,#layer .bf-res:not(.bf-set)",
  "inspect": "#inspect:not(.hidden)",
  "lrcards-lc-inspector": "#lrCards .lc-inspector:not([hidden])",
  "settings-deck": ":is(#s-settings,#s-deck).on",
  "pickpop-out": "#pickPop:not(.out)",
  "deck-title-pick": ":is(#s-deck,#s-title,#s-pick,#s-mode,#s-match,#s-format,#s-settings).on",
  "home": "#s-title.on",
  "build-profile-player": ":is(#s-build,#s-profile,#s-player,#s-ranks,#s-stats,#s-coll,#s-skills,#s-online,#s-friends,#s-practice).on,#s-trade.on .hero",
  "build-profile-player2": ":is(#s-build,#s-profile,#s-player,#s-ranks,#s-stats,#s-coll,#s-skills,#s-online,#s-friends,#s-practice,#s-random,#s-draft,#s-sealed,#s-trade).on",
  "gstop": "#s-gstop",
  "acctk-cnr": ".acctk.cnr:not([hidden])",
  "gback": "#gBack.on",
  "tfull": "#tFull[hidden]",
  "tpause": "#tPause:not([hidden])",
  "pd": ":scope>#pd:not([hidden])",
  "build": "#s-build.on",
  "gauntlet-rd": "#s-gauntlet.on .rd",
  "gauntlet-rd-rst": "#s-gauntlet.on .rd .rst",
  "screen-duel-build": ".screen.on:not(#s-duel):not(#s-build):not(#s-load)",
  "layer-banner2-layer": "#layer .banner2, #layer .fx.cutin2, #layer .fx.turnc",
  "sfpanel": "#sfPanel",
  "pauseplate": "#pausePlate",
  "logp": "#logp",
  "fx-namecard-layer": ".fx.namecard, #layer .banner2, #layer .fx.cutin2, #layer .fx.turnc",
  "duel-prompt-idle": "#s-duel #prompt:not(.idle):not(.wait):not(.hidden)",
  "duel-chainp": "#s-duel .chainp:not(.hidden)",
  "stwait": "#stWait",
  "layer-phb": "#layer .phb",
  "pick-mode-format": ":is(#s-pick.on,#s-mode.on,#s-format.on,#s-match.on,#s-random.on:not([data-step=done]),#s-draft.on[data-step=pools],#s-sealed.on[data-step=pools])",
  "screen-duel-tbar": ".screen.on:not(#s-duel) .tbar",
  "tourn-setup": "#s-tourn.on[data-step=setup]" }, D = {
  "layer-veil-pkv": "#layer>.veil.pkv",
  "onx-onhud-o-dkx": ".onx.onhud .o-dkx",
  "tools-temote-fc-key": ".tools>:is(#tEmote:not([hidden]),.fc-key)",
  "tools-tchat-fc-key": ".tools>#tChat.fc-key",
  "respond": ".amenu.respond",
  "menu": ".pn.amenu",
  "restart": ":scope> .restart:not([hidden])" };
  const html = document.documentElement, body = document.body, stage = document.getElementById('stage'), duel = document.getElementById('s-duel');
  const LB = Object.entries(B), LS = Object.entries(S), LD = Object.entries(D); let open = null;
  const put = (el, key, list) => { let v = ''; for (const [n, q] of list) if (el.querySelector(q)) v += (v ? ' ' : '') + n; if (el.dataset[key] !== v) el.dataset[key] = v; return v; };
  // sync(): call it after changing the screen when the next line measures something; every other change is picked up by the watcher before the next picture
  const sync = () => {
    const v = put(body, 'hb', LB); if (html.dataset.hb !== v) html.dataset.hb = v; put(stage, 'hs', LS); put(duel, 'hd', LD);
    const on = stage.querySelector('.screen.on'); if (open && open !== on && open !== duel) delete open.dataset.hd; open = on; if (on && on !== duel) put(on, 'hd', LD); };
  const matters = r => { if (r.type !== 'childList') return true; for (const n of r.addedNodes) if (n.nodeType === 1) return true; for (const n of r.removedNodes) if (n.nodeType === 1) return true; return false; };
  const eye = new MutationObserver(rs => { if (rs.some(matters)) sync(); });
  eye.observe(body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden', 'data-step', 'id'] });
  sync(); self.lrHas = { sync, B, S, D };
})();
