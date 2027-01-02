/* Learn Retro Play: the 3D table (three.js). The backdrop is a Blender render; this draws the cards on it with a camera that
 matches the render exactly (assets/scenes/<scene>-camera.json), so a card here sits where the mat is in the picture.
 Coordinates: board units as in Blender (x right, y away from you, z up), converted with B(). Side 1 is you, -1 the computer. */
import { scanId } from './alternate-art.js?v=1277&b=1798868486';
import * as THREE from '../vendor/three.module.min.js';
import { FlatRenderer } from './flat-board.js?v=1277&b=1798868486';

// Always upload the original decoded scan. Some browsers lose the scan when
// transferring a painted 2D canvas into WebGL, leaving only the tint. Use one
// shared shader for all ranks, no intermediate canvas, readback or extra pass.
function boardFinish(material, rank) {
  if (!Number.isInteger(rank) || rank < 1 || rank > 4) return;
  material.userData.foil = rank;
  material.customProgramCacheKey = () => 'lr-board-foil-1';
  material.onBeforeCompile = shader => {
    const slot = '#include <map_fragment>';
    const output = '#include <opaque_fragment>';
    if (!shader.fragmentShader.includes(slot) || !shader.fragmentShader.includes(output)) return;
    shader.uniforms.lrRank = { value: rank };
    shader.fragmentShader = 'uniform float lrRank;\n' + shader.fragmentShader.replace(slot, `
      #include <map_fragment>
      #ifdef USE_MAP
        vec2 lrUV = vec2(vMapUv.x, 1.0 - vMapUv.y);
        vec2 lrPx = lrUV * vec2(421.,614.);
        vec3 lrScan = diffuseColor.rgb;
        float lrGrey = dot(lrScan, vec3(.2126,.7152,.0722));
        vec3 lrTone = lrRank < 1.5 ? vec3(.08,.70,.61) :
                      lrRank < 2.5 ? vec3(.46,.14,.95) :
                      lrRank < 3.5 ? vec3(.98,.28,.66) : vec3(.72,.83,.96);
        float lrEdge = min(min(lrPx.x,421.-lrPx.x),min(lrPx.y,614.-lrPx.y));
        if (lrEdge < 14.) {
          // Legendary prism on the rim alone. Use the same scan for all ranks.
          if (lrRank > 2.5 && lrRank < 3.5) {
            float hue = dot(lrUV,vec2(.65,1.35))-.04;
            vec3 tri = abs(fract(hue+vec3(0.,.667,.333))*6.-3.);
            lrTone = .14 + .86*clamp(tri-1.,0.,1.);
          }
          float gleam = abs(fract(lrUV.x*.9 + lrUV.y*.8) - .5);
          diffuseColor.rgb = mix(lrTone*.32,lrTone,1.-gleam*1.7);
          diffuseColor.rgb += vec3(.55)*(1.-smoothstep(0.,.09,gleam));
        } else if (lrPx.x >= 49. && lrPx.x < 372. && lrPx.y >= 111. && lrPx.y < 434.) {
          // Modulate scan detail. Even at peak foil strength a black texel
          // stays black, and a missing scan can never become a colored tile.
          float lrBand = abs(lrUV.x + lrUV.y - .94);
          float lrPower = lrRank < 1.5 ? .12 + .32*lrBand : .28;
          if (lrRank > 3.5) {
            diffuseColor.rgb = vec3(lrGrey*(1.13 + .28*lrBand));
          } else {
            if (lrRank > 2.5) lrTone = mix(lrTone,vec3(.09,.85,.99),lrUV.x);
            diffuseColor.rgb = lrScan*(1.-lrPower) + lrPower*lrGrey*lrTone*1.65;
          }
        } else if (lrRank > 1.5 && lrPx.x >= 29. && lrPx.x < 348. && lrPx.y >= 33. && lrPx.y < 64.) {
          // Tint only neutral ink with a contrasting local edge. Never
          // replace the background of the title strip, even on dark cards.
          vec3 nearInk = texture2D(map, vMapUv + vec2(.005,.003)).rgb;
          float edge = smoothstep(.045,.21,length(nearInk-lrScan));
          float neutral = 1.-smoothstep(.035,.18,max(lrScan.r,max(lrScan.g,lrScan.b))-min(lrScan.r,min(lrScan.g,lrScan.b)));
          vec3 ink = lrRank < 2.5 ? vec3(1.,.64,.06) : lrTone;
          diffuseColor.rgb = mix(lrScan,ink,edge*neutral*.9);
        }
      #endif
    `).replace(output, `
      #ifdef USE_MAP
        // The warm board lights must not recolor the ghost artwork.
        if (lrRank > 3.5 && lrPx.x >= 49. && lrPx.x < 372. && lrPx.y >= 111. && lrPx.y < 434.) {
          outgoingLight = vec3(dot(outgoingLight,vec3(.2126,.7152,.0722)));
        }
      #endif
      #include <opaque_fragment>
    `);
  };
}

const B = (x, y, z = 0) => new THREE.Vector3(x, z, -y);
const ease = { out: k => 1 - Math.pow(1 - k, 3), inOut: k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, lin: k => k,
  quint: k => 1 - Math.pow(1 - k, 5), sine: k => -(Math.cos(Math.PI * k) - 1) / 2, in: k => k * k * k,
  back: k => { const c = 1.4; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); } };

// Only for effects that own both resources. Cards and zone planes share theirs.
function blockTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const box = (a, r) => { x.beginPath(); x.moveTo(a + r, a); x.arcTo(256 - a, a, 256 - a, 256 - a, r); x.arcTo(256 - a, 256 - a, a, 256 - a, r); x.arcTo(a, 256 - a, a, a, r); x.arcTo(a, a, 256 - a, a, r); x.closePath(); };
  box(6, 18); x.fillStyle = 'rgba(12,6,5,.74)'; x.fill(); box(10, 15); x.strokeStyle = 'rgba(214,70,48,.85)'; x.lineWidth = 7; x.stroke();
  x.lineCap = 'round'; for (const [w, col] of [[30, 'rgba(12,6,5,.9)'], [18, '#d64630']]) { x.lineWidth = w; x.strokeStyle = col; x.beginPath(); x.moveTo(82, 82); x.lineTo(174, 174); x.moveTo(174, 82); x.lineTo(82, 174); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function releaseEffect(scene, mesh) {
  scene.remove(mesh);
  mesh.geometry.dispose();
  mesh.material.dispose();
}

// Keep BoxGeometry's normals and winding. All edges share one material,
// so submit them together. Slots 2 and 3 stay compatible with flips and FX.
const MAT_H = 0.009;   // one Xyz Material's thickness in the stack
export function cardGeometry(width, height, depth, pile = false) {
  const geo = new THREE.BoxGeometry(width, height, depth);
  const index = geo.index.array, original = index.slice();
  const groups = geo.groups.slice();
  // Rotate only the underside UVs so the pile and face-down cards can
  // use the same texture (including custom sleeves) without a second upload.
  if (!pile) {
    const uv = geo.attributes.uv;
    const bottom = groups[3];
    for (const i of new Set(original.subarray(bottom.start, bottom.start + bottom.count)))
      uv.setXY(i, 1 - uv.getX(i), 1 - uv.getY(i));
  }
  geo.clearGroups();
  let cursor = 0;
  for (const face of (pile ? [0, 1, 4, 5, 3, 2] : [0, 1, 4, 5, 2, 3])) {
    const { start, count } = groups[face];
    index.set(original.subarray(start, start + count), cursor);
    cursor += count;
  }
  const edges = pile ? 30 : 24;
  geo.addGroup(0, edges, 0);
  geo.addGroup(edges, 6, 2);
  if (!pile) geo.addGroup(edges + 6, 6, 3);
  return geo;
}

export class Table {
  constructor(canvas, cam, opts = {}) {
    this.cam = cam; this.speed = 1; this.tokenArt = opts.tokenArt || {}; this.tokenTile = opts.tokenTile || null; this.nameTile = opts.nameTile || null; this.layout = opts.layout || null;   // a board's own zone layout (boards.js)
    // the view: the canvas's size on the stage and where it sits (desktop 1920x1080 at 0,0; the phone layout draws the upright
    // render at the phone's width and moves it up on short phones). project() and pointer picks work in stage pixels.
    this.V = Object.assign({ w: 1920, h: 1080, ox: 0, oy: 0, dpr: Math.min(2, window.devicePixelRatio || 1) }, opts.view || {});
    this.sx = opts.shift || 0;   // computers: the board sits this many stage pixels right of center, beside the card pane. The camera does it, so picks and project() follow
    // the light board (a player's report R-1267, Dec 5: a phone kept dropping the board's graphics and then refused new ones): after a drop
    // on a phone the board comes back with no shadows, edge smoothing or extra texture filtering, a fraction of the memory. Phones keep the
    // usual 1.5x sharpness (1x on a 3x screen read as a blurred field: a player's report, Dec 23, 2026); 1x only if the light board drops too (lite 2)
    this.still = !!opts.still; this.lite = !!opts.lite; if (this.lite) this.V.dpr = opts.phone && +opts.lite !== 2 ? Math.min(this.V.dpr, 1.5) : 1;
    const b = cam.board; Object.assign(this, { CW: b.CW, CH: b.CH, G: b.G, MID: b.MID });
    this.GPAD = 0.16;   // how far the card glow reaches past the card
    this.DEF_S = 1;
    const portrait = this.layout && this.layout.metrics;
    this.PS = portrait ? portrait.pile : opts.phone ? 0.62 : 1;
    this.SQZ = portrait ? 1 : opts.phone ? 0.87 : 1.025;
    this.COLX = i => (i - 3) * (this.CW + this.G);
    this.ROW_M = -(this.MID / 2 + this.CH / 2); this.ROW_S = this.ROW_M - (this.CH + this.G);

    // phones (Zack, 2026-11-25: the phone ran hot): no forced high-power GPU, a smaller shadow map, and frames only when something changes (loop)
    this.phone = !!opts.phone;
    // Keep artwork sampling and CSS coordinates intact. Limit the phone
    // framebuffer only. Large tablets use their existing view. 2x, not 1.5x: the board looked blurry beside the sharp cards and words (R-3254; Zack, 2027-01-01). Lighter boards keep 1.5x
    if (this.phone && !this.lite && !this.V.fw && this.V.w<600)
      this.V.dpr=Math.min(this.V.dpr,2);
    // computers: a solid canvas that keeps its last picture. A see-through canvas drawn only when something changes showed blank strips
    // across the board in Chrome on some PCs, about once a second, with or without the zoom (a player's Discord report, 2026-12-04;
    // R-1127, R-1155). Every board draws its own floor over the whole frame, so nothing behind the canvas needs to show through.
    const solid = !this.phone;
    // (three.js always asks the browser for a see-through canvas, so the solid one is made here and handed to it; null falls back)
    const context = solid && !opts.flat ? canvas.getContext('webgl2', { alpha: false, antialias: !this.lite, depth: true, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: this.lite ? 'default' : 'high-performance' }) : null;
    this.flat = !!opts.flat;   // the Simple board: no 3D graphics (flat-board.js)
    const r = this.renderer = opts.flat ? new FlatRenderer(canvas, solid) : new THREE.WebGLRenderer({ canvas, context: context || undefined, antialias: !this.lite, alpha: !solid, preserveDrawingBuffer: solid, powerPreference: this.phone || this.lite ? 'default' : 'high-performance' });   // lite: a try after a miss asks for less (R-2930)
    if (solid) r.setClearColor(0x05060a, 1);
    /* computers (a player's report I-1451, Dec 9: a MacBook Air ran hot in duels): the 1920x1080 stage is scaled to the window, so a 2x screen
     drew 3840x2160 for a board shown at about 2900 pixels wide. Draw at the pixels the board really covers on screen (never above 2x), the
     same sharpness for ~40% less GPU work on every frame; a window resize re-fits it */
    if (r.flat) r.again = () => { if (!this.dead) this.wake(); };
    if (!this.phone && !opts.view && (!this.lite || this.flat && +opts.lite !== 2)) { this.fitDpr = () => { const w = canvas.getBoundingClientRect().width; if (!w) return; const d = Math.max(1, Math.min(this.flat ? 1.5 : 2, w * (window.devicePixelRatio || 1) / this.V.w)); if (Math.abs(d - this.V.dpr) < 0.02) return; this.V.dpr = d; this.renderer.setPixelRatio(d); this.renderer.setSize(this.V.w, this.V.h, false); this.renderer.shadowMap.needsUpdate = true; this.wake(); };
      this.onResize = () => { clearTimeout(this.rsT); this.rsT = setTimeout(() => { if (!this.dead) this.fitDpr(); }, 150); }; addEventListener('resize', this.onResize); }
    r.setPixelRatio(this.V.dpr); r.setSize(this.V.w, this.V.h, false);
    r.outputColorSpace = THREE.SRGBColorSpace; r.shadowMap.enabled = !this.lite; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
    this.scene = new THREE.Scene();
    // the Blender camera: lens over a 36 mm sensor, fitted to the width
    const hfov = 2 * Math.atan(cam.sensor / 2 / cam.lens), vfov = 2 * Math.atan(Math.tan(hfov / 2) * (this.V.fh || this.V.h) / (this.V.fw || this.V.w));   // fw: the render's own width when the view is wider (upright tablets: the table extends to the sides)
    this.camera = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(vfov), this.V.w / (this.V.fh || this.V.h), 0.05, 100);
    const [lx, ly, lz] = cam.loc, [tx, ty, tz] = cam.target;
    this.camera.position.copy(B(lx, ly, lz)); this.camera.up.set(0, 1, 0); this.camera.lookAt(B(tx, ty, tz)); this.camera.updateMatrixWorld();

    // light that matches the lamp-lit render: warm key from above, soft fill
    this.scene.add(new THREE.HemisphereLight(0xfff1e0, 0x3a2a20, 1.55));
    const key = new THREE.DirectionalLight(0xffe2c2, 1.35); key.position.copy(B(0.6, -1.2, 7)); key.target.position.copy(B(0, 0, 0));
    key.castShadow = true; key.shadow.mapSize.set(this.phone ? 512 : 2048, this.phone ? 512 : 2048); const sc = key.shadow.camera; sc.left = -4; sc.right = 4; sc.top = 4; sc.bottom = -4; sc.near = 1; sc.far = 14;
    key.shadow.radius = 5; key.shadow.bias = -0.0008; this.scene.add(key, key.target);
    // The transparent shadow catcher shares the occupied-zone lights' plane.
    // Test against solid cards, but never occlude the coplanar light textures.
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: 0.42, depthWrite: false }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = 0.001; ground.receiveShadow = true; this.scene.add(ground);

    this.loader = new THREE.TextureLoader(); this.tex = new Map();
    // draw on demand: anything that changes the scene marks it dirty (adds, removes, a texture arriving, any table method that isn't a read)
    this.hot = 0; this.wake = () => { const now = performance.now(); this.dirty=true; this.hot=now; this.act = now; if (this.calm) this.setCalm(false); this.resume(); };
    /* idle duels draw nothing (a player's report I-1451, Dec 9: a MacBook Air ran hot in duels). The frame loop stops asking for frames
     when nothing moves and nothing shimmers, and any change wakes it (resume). After a short pause with no change, clicks, keys or touches
     the duel goes calm: glows and lit zones hold their last picture and the duel screen's looping CSS (dust, lamp, hand glows) pauses
     where it is (data-lrcalm, css/site.css); the first input picks every one up again from where it stopped */
    this.act = performance.now(); this.calm = false;
    this.idleDelay = 2500;
    this.glowTime = this.glowAt = this.act;
    this.onInput = () => { this.act = performance.now(); if (this.calm) { this.setCalm(false); this.resume(); } };
    for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(ev, this.onInput, { passive: true, capture: true });
    /* a board image the graphics driver dropped or damaged is painted again (players' reports, 2026-12-03, web: dark bands and lines across
     the board that stayed until something moved): redraw at once when the context comes back, and once a second while idle on computers */
    // a context the browser never gives back (phones under memory pressure: the field turned all white, a player's report R-1138, 2026-12-04)
    // asks the game to build a fresh table after 2.5 s
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; setTimeout(() => { if (this.lost && !this.dead) dispatchEvent(new CustomEvent('lr:gllost')); }, 2500); }, false);
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.renderer.shadowMap.needsUpdate = true; this.wake(); this.hot = performance.now() + 1500; }, false);
    { const sa = this.scene.add.bind(this.scene), sr = this.scene.remove.bind(this.scene); this.scene.add = (...a) => { this.wake(); return sa(...a); }; this.scene.remove = (...a) => { this.wake(); return sr(...a); }; }
    { const ld = this.loader.load.bind(this.loader); this.loader.load = (u, ok, pr, er) => ld(u, t => { this.wake(); if (ok) ok(t); }, pr, er); }
    // canvasHidden runs every idle frame: if it woke the table, one lit glow kept it drawing at 60 fps with shadows (2026-11-26 audit)
    const READS = new Set(['constructor', 'url', 'slot', 'pileTop', 'screenToWorld', 'ndc', 'project', 'cardScreen', 'where', 'has', 'loop', 'step', 'wait', 'bindPointer', 'dispose', 'canvasHidden', 'pose', 'resume', 'setCalm', 'draw']);
    for (const k of Object.getOwnPropertyNames(Table.prototype)) if (!READS.has(k) && typeof this[k] === 'function') { const f = this[k]; this[k] = function (...a) { this.wake(); return f.apply(this, a); }; }
    this.cardGeo = cardGeometry(this.CW, 0.008, this.CH);
    this.pileGeo = cardGeometry(this.CW, 1, this.CH, true);
    this.edgeMat = new THREE.MeshLambertMaterial({ color: 0x0c0a09 });
    this.backMat = this.faceMat('back');   // pile tops
    this.backMats = [this.backMat, this.backMat]; this.sideMats = [null, null]; this.xMats = [null, null]; this.xSide = [null, null];   // xMats: the Extra Deck's own sleeve, null when it wears the Main Deck's (a player's idea, 2026-12-31). sideMats: a sleeve's second picture for a card lying sideways (1.98)
    this.cards = new Map(); this.matHost = new Map(); this.matLast = new Map();       // u -> {g (pivot group), m (mesh), id, up, def, side}
    this.piles = new Map();       // 'side:kind' -> {m, n, top}
    this.zones = [];              // highlight planes
    this.glows = new Map();       // u -> halo mesh
    this.pileGlows = new Map();   // 'side:kind' -> halo mesh on a pile with a card you can use
    this.rings = [];
    this.fx = [];
    this.tweens = [];
    this.ray = new THREE.Raycaster(); this.ptr = new THREE.Vector2();
    this.onHover = () => {}; this.onClick = () => {}; this.onFrame = () => {};
    this.buildZones();
    this.loop = this.loop.bind(this); this.asleep = false; requestAnimationFrame(this.loop);
    this.lastFrame = performance.now();
    // The fallback clock keeps tweens advancing when frames stall. Once the
    // table sleeps, only desktop needs a timer for driver recovery.
    this.watch = () => {
      if (this.dead) return;
      const now = performance.now();
      if (this.tweens.length && now - this.lastFrame > 250) this.step(now);
      // a sleeping loop still repaints once a second on computers (graphics drivers that drop the picture, 2026-12-03), and the duel goes calm
      if (this.asleep && !this.phone && now - (this.lastDraw || 0) >= 999 && !this.canvasHidden()) this.draw(now);
      if (this.fitDpr && now - (this.fitAt || 0) > 2000 && !this.canvasHidden()) { this.fitAt = now; this.fitDpr(); }   // the canvas may still be hidden when the table is built
      if (!this.calm && now - this.act > this.idleDelay && now >= this.hot && !this.tweens.length) this.setCalm(true);
      if (this.asleep && this.calm && !this.sleepClock) {
        clearInterval(this.tick);
        this.sleepClock = true;
        this.tick = this.phone ? null : setInterval(this.watch, 1000);
      }
    };
    this.tick = setInterval(this.watch, 100);
    if (this.fitDpr) this.fitDpr();
    this.zoomView(1);
    this.onVis = () => { if (document.hidden) for (const tw of this.tweens.splice(0)) { tw.fn(1); tw.res(); } }; document.addEventListener('visibilitychange', this.onVis);
  }

  /* ---------- textures and meshes ---------- */
  url(id) { if (id === 'back') return 'img/back.webp'; if (typeof id === 'string' && id.startsWith('sleeve:')) return id.slice(7); if (typeof id === 'string' && this.tokenArt[id]) return `img/${this.tokenArt[id][0]}.webp`; if (typeof id === 'string' && id.startsWith('tok-') && self.TOKEN_IMG && self.TOKEN_IMG.has(+id.slice(4))) return `img/tok/${id.slice(4)}.webp`; if (typeof id === 'string' && id.startsWith('tok-') && this.tokenTile) return this.tokenTile(id); return self.tenguFace?.(id) || `img/${id}.webp`; }
  /* card pictures that never arrive (players' reports of black cards, R-1094, R-1247 and others, mostly phones): a picture used to load
     once with no retry, and a failed one stayed black for the whole visit, every copy of that card. Now the card shows its back until the
     picture arrives, a failed load is tried again 3 times (a fresh address each time, past any cached failure), and a picture that still
     fails is dropped from the cache so the card's next appearance tries again */
  faceMat(id) {
    id = scanId(id); // texture cache only, c.id stays format-specific
    if (this.tex.has(id)) return this.tex.get(id);
    const ph = id !== 'back' && this.backMat && this.backMat.map;
    const m = new THREE.MeshLambertMaterial(ph ? { map: ph } : { color: 0x2a211b }); this.tex.set(id, m);
    m.userData.ready = new Promise(res => { m.userData.done = res; });   // settles when the picture arrives or gives up (flip waits on it)
    const foil=window.lrPrints && typeof id==='string' && id.startsWith('foil/') ? id.split('/') : null;
    const url = this.url(foil ? +foil[1] : id), alt = (u, n) => n && !/^(data|blob):/.test(u) ? u + (u.includes('?') ? '&' : '?') + 'r=' + n : u;
    // a load with no answer in 8 seconds gets a fresh one beside it; the first in wins (R-2493, 2026-12-25; the hand's pictures do the same in game.js)
    // after the quick tries it goes on every 12 seconds while a card on the table wears it (R-2484: cards stayed as card backs until the app was reopened)
    const worn = () => { let hit = false; this.scene.traverse(o => { if (o.material === m || Array.isArray(o.material) && o.material.includes(m)) hit = true; }); return hit; };
    const later = n => { m.userData.done(); if (n < 40 && worn()) setTimeout(() => { if (!m.userData.gone && !m.userData.ok) go(n + 1); }, 12000); else if (this.tex.get(id) === m) this.tex.delete(id); };   // given up: the next time the card is drawn it loads again
    const go = n => { let moved = false; const slow = /^(data|blob):/.test(url) ? 0 : setTimeout(() => { if (moved || m.userData.ok || m.userData.gone) return; moved = true; if (n < 3) go(n + 1); else later(n); }, 8000);
      this.loader.load(alt(url, n), t => { clearTimeout(slow);
      if (m.userData.gone || m.userData.ok) { t.dispose(); return; }
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = this.lite ? 1 : this.renderer.capabilities.getMaxAnisotropy();
      if (foil) boardFinish(m, +foil[2]);
      if (!ph) m.color.set(0xffffff); if (m.userData.tile) { m.userData.tile.dispose(); m.userData.tile = null; } m.map = t; m.needsUpdate = true; m.userData.ok = true; this.wake();
      try { this.renderer.initTexture(t); } catch (e) {}   // sent to the GPU now, so the frame that first shows it doesn't stall mid-flip
      m.userData.done();
    }, undefined, () => { clearTimeout(slow); if (moved || m.userData.ok) return; moved = true;
      if (m.userData.gone) { m.userData.done(); return; }
      if (n < 3 && !/^(data|blob):/.test(url)) setTimeout(() => go(n + 1), [900, 2500, 6000][n]);
      else if (/^(data|blob):/.test(url)) { m.userData.done(); if (this.tex.get(id) === m) this.tex.delete(id); } else later(n);
    }); };
    /* no picture yet after half a second: the face shows the card's name, as the hand does. It wore the card back until then, so on a slow connection every
       face-up card, the GY and the banished pile looked face-down (a player's report, 2026-12-28). Guard: tools/test_board_names.mjs */
    const tile = ph && this.nameTile && !String(id).startsWith('sleeve:') && !/^(data|blob):/.test(url) ? foil ? foil[1] : id : null;
    if (tile != null) setTimeout(() => { if (m.userData.ok || m.userData.gone || this.dead) return; const u = this.nameTile(tile); if (!u) return;
      this.loader.load(u, t => { if (m.userData.ok || m.userData.gone) { t.dispose(); return; } t.colorSpace = THREE.SRGBColorSpace; m.userData.tile = m.map = t; m.needsUpdate = true; }); }, 500);
    go(0); return m;
  }
  /* lets go of the card pictures nothing on the table still shows (Zack, 2026-12-05: "leaner and lighter so crashes are limited"): the
     table lives for the whole visit, and before this every picture it had ever shown stayed in graphics memory, about 1.4 MB a card, so
     a few duels with different decks held hundreds of MB, which on a phone is the same memory the page runs in. Run when a duel's field
     is cleared; a card that comes back loads again from the browser's cache. */
  pruneTex() { const live = new Set(); this.scene.traverse(o => { const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []; for (const m of ms) live.add(m); });
    for (const [id, m] of this.tex) if (!live.has(m) && id !== 'back' && !this.backMats.includes(m) && !this.sideMats.includes(m) && !this.xMats.includes(m) && !this.xSide.includes(m)) { m.userData.gone = true; if (m.map && m.map !== (this.backMat && this.backMat.map)) m.map.dispose(); m.dispose(); this.tex.delete(id); } }   // the card back's picture is shared as the stand-in: never let it go
  /* your sleeve (1.95; Zack, 2026-12-12: picked in Collection > Sleeves, "your card back in duels"): side 0's face-down cards, Deck and
     Extra Deck show it; the opponent keeps the normal back. url null puts the normal back back. */
  setSleeve(url, side = 1, sideUrl = null) { const k = side === 1 ? 0 : 1;   // table sides: 1 is you, -1 the opponent
    this.backMats[k] = !url || url === 'img/back.webp' ? this.backMat : this.faceMat('sleeve:' + url); this.sideMats[k] = sideUrl ? this.faceMat('sleeve:' + sideUrl) : null;
    for (const c of this.cards.values()) if ((c.oside || c.side) === side) this.dressBack(c);   // by owner (I-1887)
    for (const p of this.piles.values()) if (p.m.userData.pile.side === side && p.top == null) p.m.material[2] = this.pileBack(p.m.userData.pile);
  }
  setExtraSleeve(url, side = 1, sideUrl = null) { const k = side === 1 ? 0 : 1;   // url null: the same as the Main Deck
    this.xMats[k] = !url ? null : url === 'img/back.webp' ? this.backMat : this.faceMat('sleeve:' + url); this.xSide[k] = url && sideUrl ? this.faceMat('sleeve:' + sideUrl) : null;
    for (const c of this.cards.values()) if (c.x && (c.oside || c.side) === side) this.dressBack(c);
    for (const p of this.piles.values()) { const u = p.m.userData.pile; if (u.side === side && u.kind === 'extra' && p.top == null) p.m.material[2] = this.pileBack(u); }
  }
  pileBack({ side, kind }) { const k = side === 1 ? 0 : 1; return kind === 'extra' && this.xMats[k] || this.backMats[k]; }
  // a card's back: its owner's sleeve, or that sleeve's sideways picture while it lies in Defense Position
  dressBack(c) { const k = (c.oside || c.side) === 1 ? 0 : 1, x = c.x && this.xMats[k], b = x ? c.def && this.xSide[k] || x : c.def && this.sideMats[k] || this.backMats[k]; c.m.material[3] = b; if (c.id == null) c.m.material[2] = b; }
  makeCard(id, up, side) {
    const face = id != null ? this.faceMat(id) : (this.backMats ? this.backMats[side === 1 ? 0 : 1] : this.backMat);
    // BoxGeometry faces: +x, -x, +y (top), -y (bottom), +z, -z
    const m = new THREE.Mesh(this.cardGeo, [this.edgeMat, this.edgeMat, face, this.backMats[side === 1 ? 0 : 1]]);
    m.castShadow = true; m.rotation.z = up ? 0 : Math.PI;
    const g = new THREE.Group(); g.add(m); this.scene.add(g); return { g, m };
  }
  setFace(c, id) { if (id == null || c.id === id) return; c.id = id; c.m.material[2] = this.faceMat(id); }

  /* ---------- where things are ---------- */
  slot(side, zone, i) {
    const s = side, C = this.COLX, M = this.ROW_M, S = this.ROW_S;
    const at = this.layout ? this.layout(zone, i, s) : { m: [C(i + 1), M], st: [C(i + 1), S], fz: [C(0), M], extra: [C(0), S], gy: [C(6), M], deck: [C(6), S], ban: [C(6) + this.CW + this.G + 0.08, M] }[zone];   // Banished a little closer to the GY (Zack, 2026-12-17: less overlap with the card panel); was + 0.2
    return B(at[0] * s, at[1] * s, 0.006);
  }
  pileTop(side, kind) { const p = this.piles.get(side + ':' + kind); const v = this.slot(side, kind); v.y = (p ? p.h : 0) + 0.008; return v; }
  screenToWorld(x, y, height = 1.2) {
    this.ndc(x, y); this.ray.setFromCamera(this.ptr, this.camera);
    const t = (height - this.ray.ray.origin.y) / this.ray.ray.direction.y; return this.ray.ray.origin.clone().add(this.ray.ray.direction.clone().multiplyScalar(t));
  }
  ndc(x, y) { const V = this.V; this.ptr.set((x - V.ox) / V.w * 2 - 1, -((y - V.oy) / V.h) * 2 + 1); }
  project(v) { const p = v.clone().project(this.camera), V = this.V; return { x: V.ox + (p.x + 1) / 2 * V.w, y: V.oy + (1 - p.y) / 2 * V.h }; }
  setView(o) { const resize = (o.w && o.w !== this.V.w) || (o.h && o.h !== this.V.h); Object.assign(this.V, o, { dpr: this.V.dpr }); if (resize) { this.renderer.setSize(this.V.w, this.V.h, false); this.camera.aspect = this.V.w / (this.V.fh || this.V.h); this.camera.updateProjectionMatrix(); } this.zoomView(this.zv || 1); }   // the same shape, so the camera stays
  cardScreen(u, edge = 0) { const c = this.cards.get(u); if (!c) return null; const v = c.g.position.clone(); if (edge) v.add(new THREE.Vector3(0, 0, edge * (c.def ? this.CW : this.CH) / 2)); return this.project(v); }

  /* ---------- tweens ---------- */
  tween(dur, fn, e = ease.out) {
    dur = dur * this.speed;
    // a hidden tab gets no animation frames: finish at once so the duel never stalls in the background
    // a table thrown away (lost graphics, rotation, a board change) finishes too: its loop is gone, so a tween left waiting froze the duel (R-1153)
    return new Promise(res => { if (dur < 8 || document.hidden || this.dead) { fn(1); res(); return; } this.tweens.push({ t0: performance.now(), dur, fn, e, res }); });
  }
  wait(ms) { return this.tween(ms, () => {}); }
  // moves a card group to a pose along a lifted arc
  async glide(c, pos, rotY, up, dur = 420, lift = 0.5, o = {}) {
    const p0 = c.g.position.clone(), r0 = c.g.rotation.y, z0 = c.m.rotation.z, z1 = up ? 0 : Math.PI, s0 = c.g.scale.x, s1 = c.base || 1;
    let dr = rotY - r0; while (dr > Math.PI) dr -= 2 * Math.PI; while (dr < -Math.PI) dr += 2 * Math.PI;
    const peak = o.peak || 0.42;  // where the arc is highest (0..1)
    await this.tween(dur, k => {
      const m = o.smooth ? ease.inOut(k) : ease.sine(k);
      c.g.position.lerpVectors(p0, pos, m);
      const h = k < peak ? Math.sin(Math.PI / 2 * k / peak) : Math.cos(Math.PI / 2 * (k - peak) / (1 - peak));
      c.g.position.y += h * lift;
      c.g.rotation.y = r0 + dr * ease.inOut(Math.min(1, k * (o.smooth ? 1 : 1.15)));
      { const sc = s0 + (s1 - s0) * ease.inOut(k); c.g.scale.set(sc, 1, sc); }
      c.m.rotation.z = z0 + (z1 - z0) * ease.inOut(Math.min(1, Math.max(0, (k - 0.1) / 0.7)));
      if (o.tilt) c.g.rotation.x = Math.sin(Math.PI * k) * o.tilt;
    }, ease.lin);
    c.g.position.copy(pos); c.g.rotation.y = rotY; c.m.rotation.z = z1; c.g.rotation.x = 0;
    if (o.settle !== false) await this.settle(c, o.settle || 0.06);
  }
  // a small landing: the card touches down and eases flat (no jump in size)
  settle(c, amt = 0.06) {
    const y = c.g.position.y, b = c.base || 1;
    return this.tween(170, k => { const s = b * (1 + amt * (1 - ease.out(k))); c.g.scale.set(s, 1, s); c.g.position.y = y + 0.03 * (1 - ease.out(k)); }, ease.lin).then(() => { c.g.scale.set(b, 1, b); c.g.position.y = y; });
  }
  pose(side, def) { return (side === 1 ? 0 : Math.PI) + (def ? Math.PI / 2 : 0); }

  /* ---------- field cards ---------- */
  // place or move a field card (zone m/st/fz) for card u; from: a world point to start at when it is new
  async place(u, side, zone, i, o) {
    const pos = this.slot(side, zone, i); pos.y = 0.012;
    let c = this.cards.get(u); const fresh = !c; const def = zone === 'm' && (o.pos === 'def' || (o.pos === 'set' && !o.fdAtk)); const rotY = this.pose(side, def);
    const face = window.lrPrints?.face?.(u,o.id,o.owner??(side===1?0:1)) ?? o.id;
    if (!c) {
      // a face-down card wears its OWNER's sleeve, not its controller's (I-1887, 2026-12-16): o.owner is the game seat (0 you, 1 the opponent)
      const oside = o.owner === 0 ? 1 : o.owner === 1 ? -1 : side;
      const made = this.makeCard(face, false, oside); if (o.over) made.m.position.y = o.over * MAT_H; c = { ...made, id: o.id, up: false, def, side, zone, i, oside };
      this.cards.set(u, c); this.setFace(c, o.id);
      const from = o.from || pos.clone().add(new THREE.Vector3(0, 0.8, 0));
      c.g.position.copy(from); c.g.rotation.y = o.fromRotY != null ? o.fromRotY : rotY; c.m.rotation.z = o.fromUp ? 0 : Math.PI;
      if (o.fromUp == null) c.m.rotation.z = o.up ? 0 : Math.PI;
    }
    if (o.id != null && (c.id !== o.id || (o.up && c.faceKey !== face))) {
      c.id = o.id; c.m.material[2] = this.faceMat(face);
    }
    if (o.id != null) c.faceKey = face;
    if (!c.x && o.id != null && this.extraCard?.(o.id)) { c.x = true; this.dressBack(c); }   // turned face-down later, it still shows the Extra Deck's sleeve, as at a real table
    { const os = o.owner === 0 ? 1 : o.owner === 1 ? -1 : c.oside || side; if (os !== c.oside) { c.oside = os; this.dressBack(c); } }   // a card that changes sides keeps its owner's back
    Object.assign(c, { def, side, zone, i, up: !!o.up, base: zone === 'fz' ? this.PS : def ? this.DEF_S : 1 }); if (this.sideMats[0] || this.sideMats[1] || this.xSide[0] || this.xSide[1]) this.dressBack(c);

    if (typeof face==='string' && face.startsWith('foil/')) window.lrPrints?.track?.(this);
    else window.lrPrints?.material?.(this,c,u,o);
    const set = !o.up;
    if (fresh && o.rise) { const y0 = c.g.position.y; c.g.scale.setScalar(this.PS || 1); await this.tween(260, k => { c.g.position.y = y0 + k * 0.5; }, ease.out); }   // up out of its pile first (2026-12-24)
    await this.glide(c, pos, rotY, !!o.up, o.dur || (set ? 380 : 480), o.lift != null ? o.lift : (set ? 0.3 : 0.6), { peak: set ? 0.4 : 0.45, tilt: set ? 0 : -0.18, settle: set ? 0.03 : 0.06, smooth: true });
  }
  // face-down cards meet in one pile over the middle zone, in a random order from bottom to top. i = -1: their zone is unknown until they are placed again
  async gather(us, side, ms) {
    const L = us.map(u => this.cards.get(u)).filter(Boolean), mid = this.slot(side, 'm', 2);
    for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
    const at = k => { const v = mid.clone(); v.y = 0.45 + k * MAT_H; return v; };
    await Promise.all(L.map((c, k) => { c.i = -1; c.up = false; c.id = null; /* the screen forgets which card this was; your own come back with the board */ return this.glide(c, at(k), this.pose(side, true), false, ms, 0.1, { smooth: true, settle: false }); }));
    // one more mix while they cover each other, so the order they arrived in says nothing either
    const Y = L.map(c => c.g.position.y).sort(() => Math.random() - 0.5); L.forEach((c, k) => { c.g.position.y = Y[k]; });
  }
  /* Xyz Materials (a player's idea, I-2396, 2026-12-24): the materials slide together onto the Xyz Monster's zone, it lands on top of them,
     and they stay under it with their edges showing. They ride on the monster's group, so they move, turn and leave with it. */
  matAt(k, n) { const s = Math.min(0.085, 0.22 / n); return [(n - k) * s * this.CW, k * MAT_H, (n - k) * s * 0.5 * this.CW]; }   // k 0 is the bottom card; they show at the right and the bottom (a player's ask, 2026-12-24)
  async stackMat(u, side, i, k, n) {
    const c = this.cards.get(u); if (!c) return; const at = this.matAt(k, n), pos = this.slot(side, 'm', i); pos.y = 0.012 + at[1]; pos.x += at[0] * side; pos.z += at[2] * side;
    c.def = false; c.base = 1; await this.glide(c, pos, this.pose(side, false), true, 380, 0.25, { smooth: true, settle: 0.02 });
  }
  setMats(u, list) {   // list: [{u, id, face}] from the bottom up
    const c = this.cards.get(u); if (!c) return; const key = list.map(x => x.u + ':' + (x.face ?? x.id)).join(); if ((c.matKey || '') === key) return;
    for (const m of c.mats || []) c.g.remove(m); c.matKey = key; c.mats = []; c.m.position.y = list.length * MAT_H;
    for (const [w, h] of this.matHost) if (h === u) this.matHost.delete(w);
    list.forEach((x, k) => { const old = this.cards.get(x.u); if (old) { this.cards.delete(x.u); this.unglow(x.u); this.scene.remove(old.g); }
      const face = x.face ?? x.id, m = new THREE.Mesh(this.cardGeo, [this.edgeMat, this.edgeMat, face != null ? this.faceMat(face) : this.backMat, this.backMat]);
      m.position.set(...this.matAt(k, list.length)); m.castShadow = true; m.userData.mat = x.u; c.g.add(m); c.mats.push(m); this.matHost.set(x.u, u);
      if (typeof face === 'string' && face.startsWith('foil/')) window.lrPrints?.track?.(this); });
    if (list.length) this.matLast.set(u, this.slot(c.side, 'm', c.i));
    this.wake();
  }
  // a material leaves from under its monster (or from the spot where the monster just was): where it starts, or null if it isn't one
  takeMat(w) {
    const u = this.matHost.get(w); if (u == null) return null; this.matHost.delete(w); const c = this.cards.get(u); if (!c) return this.matLast.get(u)?.clone() || null;
    const i = (c.mats || []).findIndex(m => m.userData.mat === w); if (i < 0) return c.g.position.clone();
    const m = c.mats[i], p = m.getWorldPosition(new THREE.Vector3()); c.g.remove(m); c.mats.splice(i, 1); c.matKey = null; return p;
  }
  // take a card off the field to a point, then remove it
  async remove(u, to, o = {}) {
    const c = this.cards.get(u); if (!c) return; this.cards.delete(u); this.unglow(u);
    if (to) await this.glide(c, to, o.rotY != null ? o.rotY : c.g.rotation.y, o.up != null ? o.up : c.up, o.dur || 420, 0.45, { settle: false, peak: 0.4 });
    this.scene.remove(c.g);
  }
  // a card that only passes over the table (Deck to hand, hand to GY...)
  async fly(id, from, to, o = {}) {
    const c = this.makeCard(id, o.up !== false && id != null, o.side); c.g.position.copy(from); c.g.rotation.y = o.rotY || 0;
    const card = { ...c, up: o.up !== false && id != null };
    await this.glide(card, to, o.rotY || 0, o.toUp != null ? o.toUp : card.up, o.dur || 400, o.lift != null ? o.lift : 0.4, { settle: false, peak: 0.45 });
    this.scene.remove(c.g);
  }
  /* flipping face-up (Zack, 2026-12-09: "flipping cards in game has a lag/delay"): a Set card of the computer's never had its picture
     loaded (its name was hidden), so the face only started loading when the flip swapped it in, halfway through; the card landed showing
     its back and the face popped in late (about 170 ms late on a 150 ms connection). Now the picture starts loading as the flip starts, and
     if it still isn't there when the card stands on its edge, the card holds there (at most 300 ms) until it is, so the face shows as it
     turns over. A picture already loaded changes nothing. */
  async flip(u, id, up = true, ms = 190) {   // ms: half the turn
    const c = this.cards.get(u); if (!c) return; const z0 = c.m.rotation.z, z1 = up ? 0 : Math.PI, y0 = c.g.position.y;
    const face = up && id != null ? (window.lrPrints?.face?.(u,id,c.oside===1?0:1) ?? id) : null;
    const fm = face != null && c.faceKey !== face ? this.faceMat(face) : null;   // starts the picture loading now
    const pose = k => { c.m.rotation.z = z0 + (z1 - z0) * ease.inOut(k); if (!c.ride) c.g.position.y = y0 + Math.sin(Math.PI * k) * 0.32; };
    await this.tween(ms, k => pose(k / 2), ease.lin);
    if (fm && !fm.userData.ok && fm.userData.ready && !document.hidden && !this.dead) {
      let held = true; this.tween(300, () => { if (held) pose(0.5); }, ease.lin);   // keeps the card up on its edge while a position turn runs alongside
      await Promise.race([fm.userData.ready, new Promise(r => setTimeout(r, 300 * this.speed))]); held = false; }
    if (typeof face==='string' && face.startsWith('foil/')) window.lrPrints?.track?.(this);
    if (fm) { c.id=id; c.faceKey=face; c.m.material[2]=fm; }
    await this.tween(ms, k => pose(0.5 + k / 2), ease.lin);
    c.up = up; if (c.ride) return; c.g.position.y = y0; await this.settle(c, 0.03);
  }
  async turnTo(u, def) {
    const c = this.cards.get(u); if (!c) return; const r0 = c.g.rotation.y, r1 = this.pose(c.side, def);
    // the size follows the position too: a Defense card lies at DEF_S, so a card turned to Attack grows back to full size
    // (a player's report, 2026-12-03: Ally of Justice Catastor stayed small in Attack Position after a position change)
    const s0 = c.g.scale.x, s1 = def ? this.DEF_S : 1; c.base = s1;
    const y0 = c.g.position.y; await this.tween(320, k => { c.g.rotation.y = r0 + (r1 - r0) * ease.inOut(k); c.g.position.y = y0 + Math.sin(Math.PI * k) * 0.08; const sc = s0 + (s1 - s0) * ease.inOut(k); c.g.scale.set(sc, 1, sc); }, ease.lin); c.g.position.y = y0; c.g.scale.set(s1, 1, s1); c.def = def; if (this.sideMats[0] || this.sideMats[1] || this.xSide[0] || this.xSide[1]) this.dressBack(c);
  }
  // where a direct attack aims: straight ahead of the attacker, over the opponent's Spell/Trap row in the same column. It used the
  // middle of a 1920x1080 screen, so attacks flew diagonally, and on phones (a 390-point stage) far off to the right (R-1140, 2026-12-03)
  directAt(u) { const c = this.cards.get(u); if (!c) return null; const z = this.slot(-c.side, 'st', 2).z; return new THREE.Vector3(c.g.position.x, 0.3, z); }
  async lunge(u, to, o = {}) {   // o.strike(ms): called as the strike starts, with its length, so the hit sound and flash land on contact
    // the attacker turns so its top edge points at the target, then strikes front first (Zack, 2026-11-30: "want the front of the card to
    // attack the front of whatever card its attacking"); yaw first, then the pitch in the card's own frame
    const c = this.cards.get(u); if (!c) return; const p0 = c.g.position.clone(), ord = c.g.rotation.order, y0 = c.g.rotation.y; c.g.rotation.order = 'YXZ';
    const dir = to.clone().sub(p0); dir.y = 0; const back = p0.clone().sub(dir.clone().normalize().multiplyScalar(0.18)); back.y = 0.45;
    const hit = p0.clone().add(dir.clone().multiplyScalar(0.82)); hit.y = 0.25;
    let dy = Math.atan2(-dir.x, -dir.z) - y0; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; if (c.def) dy = 0;
    await this.tween(240, k => { c.g.position.lerpVectors(p0, back, k); c.g.rotation.y = y0 + dy * k; c.g.rotation.x = -0.35 * k; }, ease.out);          // turn and wind up
    if (o.strike) o.strike(170 * this.speed);
    await this.tween(170, k => { c.g.position.lerpVectors(back, hit, k); c.g.rotation.x = -0.35 + 0.55 * k; }, ease.in);                                   // strike
    this.burst(to, 0xffe0b8, 1.1); if (this.board) this.board.hit(to); this.shakeCam(0.06);
    await this.tween(320, k => { c.g.position.lerpVectors(hit, p0, k); c.g.rotation.x = 0.2 * (1 - k); c.g.rotation.y = y0 + dy * (1 - k); }, ease.quint); // recoil home
    c.g.position.copy(p0); c.g.rotation.x = 0; c.g.rotation.z = 0; c.g.rotation.y = y0; c.g.rotation.order = ord;
  }
  // a card leaving the field without being destroyed: it lifts and fades out where it is (then it is in its pile)
  // the card leaves the table at once: duel-motion.js draws the rest of its trip
  lift(u) { const c = this.cards.get(u); if (!c) return; this.cards.delete(u); this.unglow(u); this.scene.remove(c.g); }
  async vanish(u) {
    const c = this.cards.get(u); if (!c) return; this.cards.delete(u); this.unglow(u); const p0 = c.g.position.clone(), s0 = c.g.scale.x;
    const mats = [].concat(c.m.material).map(m => { const o = m.clone(); o.transparent = true; return o; }); c.m.material = mats;
    await this.tween(200, k => { c.g.position.y = p0.y + k * 0.12; c.g.scale.setScalar(s0 * (1 - 0.15 * k)); for (const m of mats) m.opacity = 1 - k; }, ease.out);
    mats.forEach(m => m.dispose());
    this.scene.remove(c.g);
  }
  /* banished from the field (Zack, 2026-12-24): a small dark rift opens under the card, the card turns and sinks into it, and it closes */
  softTex(kind) { const K = this.soft ||= {}; if (K[kind]) return K[kind]; const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 126);
    for (const [at, col] of kind === 'rift' ? [[0, 'rgba(6,3,14,1)'], [.56, 'rgba(14,7,34,.96)'], [.68, 'rgba(110,80,255,.8)'], [.73, 'rgba(200,186,255,.7)'], [.8, 'rgba(110,80,255,.32)'], [1, 'rgba(90,60,220,0)']] : [[0, 'rgba(240,222,190,0)'], [.62, 'rgba(240,222,190,0)'], [.8, 'rgba(240,222,190,.75)'], [1, 'rgba(240,222,190,0)']]) g.addColorStop(at, col);
    x.fillStyle = g; x.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return K[kind] = t; }
  disc(kind, pos, size, y) { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: this.softTex(kind), transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(pos.x, y, pos.z); this.scene.add(m); return m; }
  async rift(u) {
    const c = this.cards.get(u); if (!c) return; this.cards.delete(u); this.unglow(u); const p = c.g.position.clone(), r0 = c.g.rotation.y, s0 = c.g.scale.x, m = this.disc('rift', p, this.CH * 1.55, 0.009);
    await this.tween(600, k => { const o = k < .3 ? ease.out(k / .3) : k > .78 ? 1 - ease.in((k - .78) / .22) : 1, q = ease.in(Math.min(1, Math.max(0, (k - .14) / .62))), h = Math.sin(Math.PI * Math.min(1, k / .5)) * .12;
      m.scale.set(Math.max(.001, o), Math.max(.001, o * .86), 1); m.rotation.z = k * 1.2; c.g.position.y = p.y + h * (1 - q) + .004; c.g.rotation.y = r0 + q * 1.5; c.g.scale.setScalar(Math.max(.001, s0 * (1 - q))); }, ease.lin);
    this.scene.remove(c.g); releaseEffect(this.scene, m);
  }
  // a heavy landing: a ring of dust rolls out from under the card, and the table gives a little
  thud(pos) { const m = this.disc('dust', pos, this.CH * 1.5, 0.007); this.shakeCam(0.05); return this.tween(420, k => { const s = .7 + ease.out(k) * 1.15; m.scale.set(s, s, 1); m.material.opacity = 1 - k; }, ease.lin).then(() => releaseEffect(this.scene, m)); }
  where(u) { const c = this.cards.get(u); return c ? c.g.position.clone() : null; }
  has(u) { return this.cards.has(u); }
  clearField(keep) { if (!keep.size) this.blockZones([]); for (const [u, c] of this.cards) if (!keep.has(u)) { this.scene.remove(c.g); this.cards.delete(u); this.unglow(u); } }

  /* ---------- piles: Deck, Extra, GY, banished ---------- */
  setPile(side, kind, n, topId) {
    const k = side + ':' + kind; let p = this.piles.get(k);
    if (!p) {
      const m = new THREE.Mesh(this.pileGeo, [this.edgeMat, this.edgeMat, this.pileBack({ side, kind })]);
      m.scale.x = m.scale.z = this.PS; m.castShadow = true; m.rotation.y = side === 1 ? 0 : Math.PI; m.userData.pile = { side, kind }; this.scene.add(m); p = { m, n: -1, top: undefined, h: 0 }; this.piles.set(k, p);
    }
    const h = n ? Math.max(0.006, Math.min(n, 60) * 0.0036) : 0;
    p.m.visible = n > 0; p.m.scale.y = Math.max(h, 0.0001); const pos = this.slot(side, kind); p.m.position.set(pos.x, h / 2 + 0.002, pos.z); p.h = h;
    if (typeof topId==='string' && topId.startsWith('foil/')) window.lrPrints?.track?.(this);   // its shine keeps moving on top of the pile
    if (p.top !== topId) { p.top = topId; p.m.material[2] = topId != null ? this.faceMat(topId) : this.pileBack({ side, kind }); }
    p.n = n;
  }

  /* ---------- highlights ---------- */
  buildZones() {
    this.GPAD = this.GPAD || 0.16;
    const geo = new THREE.PlaneGeometry(this.CH + 2 * this.GPAD, this.CH + 2 * this.GPAD);
    for (const side of [1, -1]) for (const zone of ['m', 'st']) for (let i = 0; i < 5; i++) {
      const mat = this.glowMat(0x72ffe1, 0.2);
      mat.uniforms.uHalf.value.x = this.CH / 2;
      const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.copy(this.slot(side, zone, i)); m.position.y = 0.004;
      m.userData.zone = { side, zone, i }; m.visible = false; this.scene.add(m); this.zones.push(m);
    }
  }
  lightZones(list) { // [{side, zone, i}]
    for (const z of this.zones) { const d = z.userData.zone; z.visible = !!list.find(l => l.side === d.side && l.zone === d.zone && l.i === d.i); }
  }
  /* zones a card has blocked (Ojama King; a player's idea, 2026-12-25): a dark tile with a red X, flat on the zone, until the engine frees it.
     It holds still, so it never keeps the loop awake */
  blockZones(list) { // [{side, zone, i}]
    const want = new Set(list.map(l => l.side + ':' + l.zone + ':' + l.i)); this.blocks = this.blocks || new Map();
    for (const [k, m] of this.blocks) if (!want.has(k)) { releaseEffect(this.scene, m); this.blocks.delete(k); this.wake(); }
    for (const l of list) { const k = l.side + ':' + l.zone + ':' + l.i; if (this.blocks.has(k)) continue;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(this.CH, Math.abs(this.slot(l.side, l.zone, 1).x - this.slot(l.side, l.zone, 0).x) * 0.97), this.CH), new THREE.MeshBasicMaterial({ map: this.blockTex || (this.blockTex = blockTexture()), transparent: true, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.copy(this.slot(l.side, l.zone, l.i)); m.position.y = 0.0035; this.scene.add(m); this.blocks.set(k, m); this.wake(); }
  }
  // the card glow (Zack, 2026-11-24: "soup that up and make it pretty"): a soft bloom around the card, a bright rim on its edge,
  // and a light that travels around the border; the color fades toward white in the moving highlight. One shader for cards and zones.
  glowMat(color, fill = 0) {
    const c = new THREE.Color(color);
    return new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uColor: { value: c }, uHalf: { value: new THREE.Vector2(this.CW / 2, this.CH / 2) }, uPad: { value: this.GPAD }, uFill: { value: fill }, uAmp: { value: 1 } },
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform float uTime, uPad, uFill, uAmp; uniform vec3 uColor; uniform vec2 uHalf; varying vec2 vP;
        float sdBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
        void main(){
          float d = sdBox(vP, uHalf, 0.03);
          float bloom = exp(-max(d, 0.0) / 0.06) * smoothstep(uPad, uPad * 0.55, d) * smoothstep(-0.012, 0.0, d);
          float rim = smoothstep(0.016, 0.0, abs(d - 0.004));
          float ang = atan(vP.y / uHalf.y, vP.x / uHalf.x);
          float sweep = pow(0.5 + 0.5 * cos(ang - uTime * 1.9), 14.0) + 0.6 * pow(0.5 + 0.5 * cos(ang - uTime * 1.9 + 3.14159), 18.0);
          float breathe = 0.82 + 0.18 * sin(uTime * 2.6);
          float inside = d < 0.0 ? uFill * (0.55 + 0.45 * breathe) * (0.35 + 0.65 * smoothstep(-0.12, 0.0, d)) : 0.0;
          vec3 col = mix(uColor, vec3(1.0, 0.97, 0.9), clamp(sweep * rim * 0.9, 0.0, 1.0));
          float a = (bloom * 0.85 * breathe + rim * (0.65 + 0.35 * breathe) + sweep * (rim * 1.2 + bloom * 0.5)) * uAmp + inside;
          gl_FragColor = vec4(col * a, a);
        }`,
    });
  }
  glow(u, color = 0xff7a30, amp = 1) {   // amp: how strong; cards you can pick for a cost or effect glow brighter (R-1170, Dec 4)
    const c = this.cards.get(u); if (!c) return; if (this.glows.has(u)) { const g = this.glows.get(u); g.material.uniforms.uColor.value.setHex(color); g.userData.amp = amp; return; }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(this.CW + 2 * this.GPAD, this.CH + 2 * this.GPAD), this.glowMat(color));
    m.rotation.x = -Math.PI / 2; m.userData.halo = u; m.userData.t0 = performance.now(); m.userData.amp = amp; this.scene.add(m); this.glows.set(u, m);
  }
  unglow(u) { const m = this.glows.get(u); if (m) { releaseEffect(this.scene, m); this.glows.delete(u); } }
  unglowAll() { for (const u of [...this.glows.keys()]) this.unglow(u); for (const m of this.pileGlows.values()) releaseEffect(this.scene, m); this.pileGlows.clear(); }
  // the card glow around a whole pile, on top of its stack
  glowPile(side, kind, color = 0x74ffe1) {
    const k = side + ':' + kind; if (this.pileGlows.has(k)) { this.pileGlows.get(k).material.uniforms.uColor.value.setHex(color); return; }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(this.CW + 2 * this.GPAD, this.CH + 2 * this.GPAD), this.glowMat(color, 0.35));
    m.rotation.x = -Math.PI / 2; m.scale.setScalar(this.PS < 1 ? this.PS * 1.08 : this.PS); m.userData.pileGlow = k; m.userData.t0 = performance.now(); m.visible = false; this.scene.add(m); this.pileGlows.set(k, m);
  }
  ringOn(u, color) {
    const c = this.cards.get(u); if (!c) return;
    // the card's own outline glow in the actor's color (orange you, blue the computer), fading within 0.9 s; it replaced a white torus
    // ring that read as a stray circle (game-design's duel batch 2a, 2026-12-02)
    const m = new THREE.Mesh(new THREE.PlaneGeometry(this.CW + 2 * this.GPAD, this.CH + 2 * this.GPAD), this.glowMat(color));
    m.rotation.x = -Math.PI / 2; m.userData.follow = u; m.userData.t0 = performance.now(); this.scene.add(m); this.rings.push(m);
  }
  ringsOff() { for (const m of this.rings) releaseEffect(this.scene, m); this.rings = []; }

  /* ---------- effects ---------- */
  burst(pos, color = 0xff9a50, size = 1) {
    if (document.documentElement?.classList.contains('calmDuel')) return;
    const geo = new THREE.RingGeometry(0.05, 0.12, 48);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.copy(pos); m.position.y = 0.03; if (!this.board) this.scene.add(m);   // a board reacts on its own floor instead of a ring (boards.js)
    const flash = new THREE.PointLight(color, 6 * size, 3.5); flash.position.copy(pos).add(new THREE.Vector3(0, 0.6, 0)); this.scene.add(flash);
    this.tween(520, k => { const s = 1 + k * 9 * size; m.scale.set(s, s, s); m.material.opacity = 1 - k; flash.intensity = 6 * size * (1 - k); }).then(() => { releaseEffect(this.scene, m); this.scene.remove(flash); });
  }
  pillar(pos, color = 0xffb070) {
    if (document.documentElement?.classList.contains('calmDuel')) return; // a column of light for big summons
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 3.2, 40, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.copy(pos); m.position.y = 1.6; this.scene.add(m);
    this.tween(900, k => { m.material.opacity = Math.sin(Math.PI * k) * 0.45; m.scale.set(1 - k * .4, 1, 1 - k * .4); }).then(() => releaseEffect(this.scene, m));
  }
  async shatter(u) { // a destroyed card: a flash and it sinks away
    const c = this.cards.get(u); if (!c) return; const p = c.g.position.clone(); this.burst(p, 0xff5a3c, 0.8);
    await this.tween(260, k => { c.g.scale.setScalar(1 + k * 0.08); c.g.position.y = p.y + k * 0.15; });
  }
  shakeCam(a = 0.04) {
    if (document.documentElement?.classList.contains('calmDuel')) return Promise.resolve();
    const base = this.camera.position.clone();
    this.tween(300, k => { const d = (1 - k) * a; this.camera.position.set(base.x + (Math.random() - .5) * d, base.y + (Math.random() - .5) * d, base.z); }, ease.lin).then(() => { this.camera.position.copy(base); });
  }

  /* ---------- pointer ---------- */
  bindPointer(el, toStage) {
    const pick = e => {
      const p = toStage(e); this.ndc(p.x, p.y); this.ray.setFromCamera(this.ptr, this.camera);
      const objs = [...[...this.cards.values()].filter(c => !c.ghost).map(c => c.m), ...[...this.piles.values()].map(p => p.m), ...this.zones.filter(z => z.visible)];
      // while you pick a target, a tap goes to the pickable card whose middle is nearest the finger (within about a card's width),
      // so a tap near the edge of a card never lands on its neighbour (Zack, 2026-11-24)
      if (this.prefer && this.prefer.size) {
        let best = null, bd = Infinity; const lim = 0.7 * Math.abs(this.project(new THREE.Vector3(this.CW, 0, 0)).x - this.project(new THREE.Vector3(0, 0, 0)).x);
        for (const u of this.prefer) { const c = this.cards.get(u); if (!c) continue; const q = this.project(c.g.position); const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; best = u; } }
        if (best != null && bd <= lim) return { u: best };
      }
      const hit = this.ray.intersectObjects(objs, false)[0];
      if (!hit && this.layout && this.layout.metrics) {
        // Extend only into empty space. A card or selectable zone always wins.
        for (const { m, n } of this.piles.values()) {
          if (!n || !m.visible || m.userData.pile.kind === 'ban') continue;
          const q = this.project(m.position);
          if (Math.abs(q.x - p.x) <= 18 && Math.abs(q.y - p.y) <= 20) return { pile: m.userData.pile };
        }
      }
      if (!hit) return null;
      const o = hit.object; if (o.userData.zone) return { zone: o.userData.zone };
      if (o.userData.pile) return { pile: o.userData.pile };
      for (const [u, c] of this.cards) if (c.m === o) return { u };
      return null;
    };
    this.pickAt = pick;   // the game's finger drag asks what's under a point
    el.addEventListener('pointermove', e => this.onHover(pick(e), e));
    // a touch has no hover: the finger going down shows the card the same way a mouse over it would (Zack, 2026-11-24: touch)
    el.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') this.onHover(pick(e), e); });
    el.addEventListener('click', e => this.onClick(pick(e), e));
  }

  // tweens advance here; a fallback clock calls it too when the browser stops sending frames (a background tab or window)
  step(now) { if (!this.tweens.length) return; for (const tw of [...this.tweens]) { const k = Math.min(1, (now - tw.t0) / tw.dur); tw.fn(tw.e(k)); if (k >= 1) { this.tweens.splice(this.tweens.indexOf(tw), 1); tw.res(); } } }
  // offsetParent can force a layout, so the answer is kept for half a second
  canvasHidden() { if (document.hidden) return true; const now = performance.now(); if (now - (this.hidAt || 0) > 500) { const c = this.renderer.domElement; this.hidAt = now; this.hid = !c.isConnected || c.offsetParent === null; } return this.hid; }
  // a rebuilt table (rotating a phone, changing the board) frees the old one: no listener keeps it alive, and its GPU memory goes at once
  // draws now and reads the picture back: true when it's one flat color, so no board was painted (R-2754)
  blank() {
    if (this.flat || this.dead || this.lost || document.hidden || this.renderer.domElement.offsetParent === null) return false;
    const g = this.renderer.getContext(), c = this.renderer.domElement; if (g.isContextLost()) return false;
    this.draw(performance.now()); const h = c.height, px = new Uint8Array(h * 4); let a = null;
    for (const x of [0.3, 0.5, 0.7]) { g.readPixels(Math.floor(c.width * x), 0, 1, h, g.RGBA, g.UNSIGNED_BYTE, px); a = a || px.slice(0, 4);
      for (let i = 0; i < px.length; i++) if (Math.abs(px[i] - a[i & 3]) > 6) return false; }
    return true; }
  dispose() { this.clearFoils?.(); this.dead = true; clearInterval(this.tick); for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart']) removeEventListener(ev, this.onInput, { capture: true }); if (this.onResize) removeEventListener('resize', this.onResize); this.setCalm(false); for (const tw of this.tweens.splice(0)) { try { tw.fn(1); } catch (e) {} tw.res(); } document.removeEventListener('visibilitychange', this.onVis); this.renderer.dispose(); this.renderer.forceContextLoss(); }
  // the Small hand setting (game-design QoL, Dec 4): the view zooms in by z around the height fraction a (the middle band stays put),
  // so the field cards grow into the room the smaller hand leaves. Picking and projecting use the same camera, so they follow
  zoomView(z = 1, a = 0.43) {
    this.zv = z; z *= this.SQZ; const W = this.V.w, H = this.V.fh || this.V.h, more = this.V.h / H;   // more: the canvas runs on below the framed picture (very short phones)
    if (z === 1 && !this.sx && more === 1) this.camera.clearViewOffset(); else { const w = W / z, h = H / z; this.camera.setViewOffset(W, H, (W - w) / 2 - this.sx / z, a * (H - h), w, h * more); }
    this.camera.updateMatrixWorld(); this.wake();
  }
  // the frame loop sleeps when nothing moves (see wake): this starts it again
  resume() {
    if (!this.asleep || this.dead) return;
    if (this.sleepClock) {
      clearInterval(this.tick);
      this.sleepClock = false;
      this.tick = setInterval(this.watch, 100);
    }
    this.asleep = false;
    requestAnimationFrame(this.loop);
  }
  // the target trail (#trail) and the attack arrows (#arrows) are left out on purpose: they keep moving while they are up (Zack, 2026-12-24)
  setCalm(on) { if (on === this.calm) return; this.calm = on;
    if (!on) this.glowAt = performance.now();
    const targets=on ? '#s-duel .fx-amb,#s-duel .hc,#s-duel .dial,#s-duel .ct,#s-duel .banb,#s-duel .ticker' : '[data-lrcalm]';
    for (const node of document.querySelectorAll(targets)) node.toggleAttribute('data-lrcalm',on); }
  loop(t) {
    if (this.dead) return;
    const now = performance.now(); this.lastFrame = now;
    if (this.tweens.length) this.dirty=true; // include the final pose when step removes a tween
    this.step(now);
    // nothing moving: skip the frame. Glows, rings and lit zones only shimmer, so they draw at 30 fps (20 on phones) without the shadow pass;
    // once calm they hold still, and with nothing to draw the loop stops asking for frames until something wakes it
    const busy = this.dirty || now < this.hot || this.tweens.length, ambient = !this.calm && !this.still && (this.glows.size || this.pileGlows.size || this.rings.length || this.zones.some(z => z.visible));
    if (!busy && !ambient) { this.asleep = true; return; }
    requestAnimationFrame(this.loop);
    // (the clock check comes before canvasHidden, whose offsetParent read can force a layout: once per shimmer frame, not every frame)
    // Use the frame timestamp so small callback delays don't skip a shimmer frame.
    if (!busy && (t + 0.5 < this.nextShimmer || this.canvasHidden())) return;
    this.nextShimmer = t + 1000 / (this.phone ? 20 : 30);
    this.dirty=false;
    this.draw(now, busy);
  }
  draw(now, busy) {
    this.lastDraw = now;
    // Ease to rest over the last 400 ms. Desktop recovery redraws must repeat
    // the exact same glow phase. Gameplay tweens and ring expiry use real time.
    if (!this.calm) {
      const rate = busy ? 1 : Math.max(0, Math.min(1, (this.act + this.idleDelay - now) / 400));
      this.glowTime += Math.min(64, Math.max(0, now - this.glowAt)) * rate;
      this.glowAt = now;
    }
    const T = this.glowTime / 1000; for (const z of this.zones) if (z.visible) z.material.uniforms.uTime.value = T + z.userData.zone.i * 0.7;
    for (const [k, m] of this.pileGlows) { const p = this.piles.get(k); m.visible = !!(p && p.n > 0); if (!m.visible) continue; m.position.set(p.m.position.x, p.h + 0.006, p.m.position.z); m.material.uniforms.uTime.value = T; m.material.uniforms.uAmp.value = Math.min(1, (now - m.userData.t0) / 220) * (this.PS < 1 ? 2.6 : 1.5); }
    for (const [u, m] of this.glows) { const c = this.cards.get(u); if (!c) continue; m.position.set(c.g.position.x, 0.005, c.g.position.z); m.rotation.z = c.def ? Math.PI / 2 : 0; m.scale.setScalar(c.g.scale.x); m.material.uniforms.uTime.value = T + (u % 7) * 0.9; m.material.uniforms.uAmp.value = Math.min(1, (now - m.userData.t0) / 220) * (m.userData.amp || 1); }
    for (const m of this.rings.length ? [...this.rings] : this.rings) { const c = this.cards.get(m.userData.follow), k = (now - m.userData.t0) / 900;
      if (!c || k >= 1) { releaseEffect(this.scene, m); this.rings.splice(this.rings.indexOf(m), 1); continue; }
      m.position.set(c.g.position.x, 0.006, c.g.position.z); m.rotation.z = c.def ? Math.PI / 2 : 0; m.scale.setScalar(c.g.scale.x);
      m.material.uniforms.uTime.value = T; m.material.uniforms.uAmp.value = 1.25 * (1 - k * k); }
    this.onFrame();
    // the Cinematic push (fx.js): a crop of the camera's view, the same picture as scaling the image about that point. Scaling the WebGL
    // canvas with CSS made Chrome drop parts of the board (black bands, cards gone) whenever the letterbox bars came on (a player's report
    // R-1155, 2026-12-04, likely R-1127/R-1134 too); the DOM overlays keep their CSS zoom and project() stays unzoomed, so they line up
    let cam = this.camera; const k = this.zk || 1;
    if (Math.abs(k - 1) > 1e-4) { const vc = this.zcam || (this.zcam = this.camera.clone()), V = this.V, cx = this.zp.x - V.ox, cy = this.zp.y - V.oy;
      vc.copy(this.camera); const o = this.camera.view && this.camera.view.enabled ? this.camera.view : { offsetX: 0, offsetY: 0, width: V.w, height: V.h }, r = 1 - 1 / k;   // on top of the view the board already has
      vc.setViewOffset(V.w, V.fh || V.h, o.offsetX + cx * r * o.width / V.w, o.offsetY + cy * r * o.height / V.h, o.width / k, o.height / k); vc.updateMatrixWorld(); cam = vc; }
    if (this.onZoom && (k !== this.zkDrawn)) { this.zkDrawn = k; this.onZoom(k, this.zp); }
    // The lamp is fixed. A phase marker, floor effect or glow can move
    // without changing the shadow of any card. Compare only visible casters.
    const map=this.renderer.shadowMap;
    if (busy && map.enabled) {
      const poses=this.shadowPoses || (this.shadowPoses=new WeakMap());
      let count=0;
      const order=this.shadowOrder || (this.shadowOrder=[]);
      this.scene.traverseVisible(obj=>{
        if (!obj.castShadow || !obj.isMesh) return;
        if(order[count]!==obj.id) map.needsUpdate=true;
        order[count++]=obj.id;
        obj.updateWorldMatrix(true,false);
        const prev=poses.get(obj);
        if (!prev) { poses.set(obj,obj.matrixWorld.clone()); map.needsUpdate=true; }
        else if (!prev.equals(obj.matrixWorld)) { prev.copy(obj.matrixWorld); map.needsUpdate=true; }
      });
      if (count!==this.shadowCount) map.needsUpdate=true;
      this.shadowCount=count;
    }
    this.renderer.render(this.scene, cam);
  }
  // zoom the view to k about stage point pt (null keeps the last point), over ms real milliseconds
  zoom(pt, k = 1, ms = 500, e = 'out') {
    if (pt) this.zp = { x: pt.x, y: pt.y }; if (!this.zp) return Promise.resolve(); const k0 = this.zk || 1;
    return this.tween(ms / (this.speed || 1), t => { this.zk = k0 + (k - k0) * t; }, ease[e] || ease.out);
  }
}
