/* Tablet taps (a player's report, 2026-12-01: on an iPad, choosing Normal Summon or tapping a lit zone did nothing; a laptop worked).
   iPad Safari drops the click of a tap when that tap's hover changed the page (a hover style or the card panel), so the button or
   zone never hears it. On tablets only, every short tap is watched: if Safari's own click doesn't arrive, one is sent to the same
   spot a moment later. A tap is never counted twice, phones keep their own handling, and a mouse or trackpad is never touched. */
(() => {
  const coarse = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches);
  if (!coarse || Math.min(screen.width, screen.height) < 520 || /[?&]phone\b/.test(location.search)) return;
  let down = null;
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch') down = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId }; }, true);
  addEventListener('pointercancel', () => { down = null; }, true);
  addEventListener('pointerup', e => {
    if (e.pointerType !== 'touch' || !down || down.id !== e.pointerId) return;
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
