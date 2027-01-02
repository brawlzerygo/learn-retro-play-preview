/* The Rift moves on the start screen (Zack, 2026-12-24: "lets animate the chaos background, just to move on the menu"). The picture itself streams slowly
   along its own curves: the graphics chip slides it by a small map of which way the light runs (assets/welcome/flow-*.png, tools/build_rift_flow.py), two copies
   half a cycle apart blending into each other, so it never jumps. 30 pictures a second, nothing at all once the menu is open. No graphics chip, or reduced motion: the still picture. */
const VS = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;varying vec2 v;uniform sampler2D a,f;uniform float t,r;
void main(){vec2 d=(texture2D(f,v).rg*255.-128.)/127.;d.y*=r;float x=fract(t),y=fract(t+.5);
gl_FragColor=vec4(mix(texture2D(a,v-d*(x-.5)*.085).rgb,texture2D(a,v-d*(y-.5)*.085).rgb,abs(2.*x-1.)),1.);}`;
const CYCLE = 11;   // seconds for one slide

/* img: the loaded picture; map: the loaded flow map; showing(): false = hold still for now, nothing is drawn (asked four times a second). Returns { el, still(): a plain copy of what shows now, stop() } or null when it can't run */
// rest: after this many ms with no touch, key or mouse the picture slows to a stop and nothing is drawn until the player is back (battery, 2026-12-31). 0 = never
export function riftFlow(img, map, max = 1920, showing = null, rest = 0) {
  const c = document.createElement('canvas'), k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); c.className = 'wflow';
  let g; try { g = c.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); } catch (e) {} if (!g) return null;
  const sh = (t, s) => { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); return o; }, p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) return null;
  g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); const at = g.getAttribLocation(p, 'p'); g.enableVertexAttribArray(at); g.vertexAttribPointer(at, 2, g.FLOAT, false, 0, 0);
  g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE);
  try { [img, map].forEach((m, i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, m); for (const [q, z] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, q, z); }); } catch (e) { return null; }
  const u = n => g.getUniformLocation(p, n), T = u('t'); g.uniform1i(u('a'), 0); g.uniform1i(u('f'), 1); g.uniform1f(u('r'), c.width / c.height); g.viewport(0, 0, c.width, c.height);
  let raf = 0, hold = 0, last = 0, clock = 0, on = true; const draw = () => { g.uniform1f(T, clock / CYCLE); g.drawArrays(g.TRIANGLES, 0, 3); };
  const tick = now => { if (!on) return; if (showing && !showing()) { raf = 0; hold = setTimeout(() => tick(performance.now()), 250); return; } raf = requestAnimationFrame(tick); const d = now - last; if (d < 31) return; 
    const go = !rest || now - used < rest ? 1 : 0; pace = go ? Math.min(1, pace + d / 700) : pace - d / 1500; if (pace <= 0) { pace = 0; cancelAnimationFrame(raf); raf = 0; asleep = true; return; }
    clock += Math.min(d, 100) / 1000 * pace; last = now; draw(); };
  let used = performance.now(), pace = 1, asleep = false; const EV = rest ? ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchstart'] : [];
  const back = () => { used = performance.now(); if (asleep && on) { asleep = false; last = used - 31; tick(used); } }, off = () => { on = false; clearTimeout(hold); cancelAnimationFrame(raf); for (const e of EV) removeEventListener(e, back, true); };
  for (const e of EV) addEventListener(e, back, { passive: true, capture: true });
  c.addEventListener('webglcontextlost', () => { off(); c.remove(); });   // the still picture is right behind it
  draw(); raf = requestAnimationFrame(tick);
  return { el: c, still() { draw(); const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; o.className = 'wflow'; o.getContext('2d').drawImage(c, 0, 0); return o; }, stop: off, free() { off(); c.remove(); g.getExtension('WEBGL_lose_context')?.loseContext(); } };
}
