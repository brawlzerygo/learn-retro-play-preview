/* Tablet taps (a player's report, 2026-12-01: on an iPad, choosing Normal Summon or tapping a lit zone did nothing; a laptop worked).
   iPad Safari drops the click of a tap when that tap's hover changed the page (a hover style or the card panel), so the button or
   zone never hears it. On tablets only, every short tap is watched: if Safari's own click doesn't arrive, one is sent to the same
   spot a moment later. A tap is never counted twice, phones keep their own handling, and a mouse or trackpad is never touched.
   An unfolded iPhone reports its folded screen (457x678) while its window is 951x535, so it was left out and its taps on a lit zone did nothing
   (a player's report, R-2875, 2026-12-28): the window counts too, by the same rule as SMIN in js/game.js. Guard: tools/test_tap_hover.mjs */
(() => {
  const coarse = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches);
  if (!coarse || /[?&]phone\b/.test(location.search)) return;
  const big = () => { const s = Math.min(screen.width, screen.height), w = Math.min(innerWidth, innerHeight, document.documentElement.clientWidth || 1e9); return (w > s * 1.6 ? s : Math.max(s, w)) >= 520; };   // asked at each tap: it can be unfolded mid-game
  let down = null;
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch') down = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId }; }, true);
  addEventListener('pointercancel', () => { down = null; }, true);
  addEventListener('pointerup', e => {
    if (e.pointerType !== 'touch' || !down || down.id !== e.pointerId || !big()) return;
    const d = down; down = null;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12 || e.timeStamp - d.t > 600) return;   // a drag, a scroll or a long press
    const x = e.clientX, y = e.clientY, tgt = document.elementFromPoint(x, y);
    if (!tgt || tgt.closest('input, textarea, select, label, a[href]')) return;   // the browser handles these itself
    let got = false; const mark = ev => { if (ev.isTrusted) got = true; };
    addEventListener('click', mark, true);
    setTimeout(() => {
      removeEventListener('click', mark, true);
      if (got || !tgt.isConnected) return;
      tgt.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y, view: window }));
    }, 320);
  }, true);
})();
