/* How many pixels the clock and the home bar take on a phone, as whole numbers.
   --sat and --sab are formulas on a real phone ("max(59px,10px)"), so reading them as text gave nothing and the Back key sat under the clock (Zack, 2026-12-28).
   A box as tall as the formula is measured instead. */
export function safeArea() {
  const st = document.getElementById('stage'), d = document.createElement('i'), size = n => { d.style.height = `var(${n},0px)`; return d.offsetHeight || 0; };
  d.style.cssText = 'position:absolute;left:0;top:0;width:1px;visibility:hidden;pointer-events:none'; st.append(d); const r = { sat: size('--sat'), sab: size('--sab') }; d.remove(); return r;
}
