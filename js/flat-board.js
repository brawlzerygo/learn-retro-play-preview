/* The Simple board: the same table drawn with plain 2D pictures, for browsers that refuse 3D graphics and for weak devices (Zack, 2027-01-01).
   It stands in for the three.js renderer: table.js and boards.js keep every position, move and picture, and this draws what they hold, flat.
   The board itself (floor and mat) is drawn once and kept; each frame copies it and puts the cards on top. No lighting or board effects. */
const PT = { x: 0, y: 0 };
export class FlatRenderer {
  constructor(canvas, solid) {
    this.flat = true; this.domElement = canvas; this.solid = solid; this.g = canvas.getContext('2d', { alpha: !solid }); this.dpr = 1; this.w = canvas.width; this.h = canvas.height;
    this.shadowMap = { enabled: false, autoUpdate: false, needsUpdate: false }; this.capabilities = { getMaxAnisotropy: () => 1 }; this.info = { render: { calls: 0 }, memory: {} }; this.small = new WeakMap(); this.prints = new WeakMap(); this.bg = null; this.key = '';
  }
  getContext() { return null; } setClearColor() {} initTexture() {} compile() {} forceContextLoss() {} dispose() { this.bg = null; this.again = null; clearTimeout(this.sharp); }
  setPixelRatio(d) { this.dpr = d; } setSize(w, h) { this.w = w; this.h = h; this.domElement.width = Math.round(w * this.dpr); this.domElement.height = Math.round(h * this.dpr); this.key = ''; }
  // a world point to canvas pixels
  at(x, y, z) { const m = this.M, w = m[3] * x + m[7] * y + m[11] * z + m[15], W = this.domElement.width, H = this.domElement.height; return { x: ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w + 1) / 2 * W, y: (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w) / 2 * H }; }
  // a picture lying flat on the table, one line of pixels at a time, so the far side comes out narrower exactly as in 3D
  lay(g, o) {
    const im = o.material.map && o.material.map.image, q = o.geometry.parameters, p = q.radius ? { width: q.radius * 2, height: q.radius * 2 } : q, e = o.matrixWorld.elements, cx = e[12], y = e[13], cz = e[14], hw = p.width / 2 * o.scale.x, hh = p.height / 2 * o.scale.y, x0 = cx - hw, x1 = cx + hw, z0 = cz - hh, z1 = cz + hh, m = this.M, H = this.domElement.height, W = this.domElement.width;
    const top = Math.max(0, Math.floor(this.at(cx, y, z0).y)), end = Math.min(H, Math.ceil(this.at(cx, y, z1).y)), n = o.material.map ? Math.max(1, Math.round(o.material.map.repeat.x)) : 1; g.globalAlpha = o.material.opacity;
    if (!im || !im.width) { const a = this.at(x0, y, z0), b = this.at(x1, y, z0), c = this.at(x1, y, z1), d = this.at(x0, y, z1); g.fillStyle = '#' + o.material.color.getHexString(); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y); g.fill(); g.globalAlpha = 1; return; }
    const zAt = sy => { const ny = 1 - sy / H * 2; return (ny * (m[7] * y + m[15]) - m[5] * y - m[13]) / (m[9] - ny * m[11]); };
    for (let sy = top; sy < end; sy++) {
      const za = Math.max(z0, zAt(sy)), zb = Math.min(z1, zAt(sy + 1)); if (zb <= za) continue;
      const sv = (za - z0) / (z1 - z0) * im.height, sh = Math.max(0.5, (zb - za) / (z1 - z0) * im.height), L = this.at(x0, y, za).x, R = this.at(x1, y, za).x, t = (R - L) / n;
      for (let k = 0; k < n; k++) { const a = L + t * k; if (a > W || a + t < 0) continue; if ((k - (n - 1) / 2) % 2) { g.save(); g.translate(a + t, 0); g.scale(-1, 1); g.drawImage(im, 0, sv, im.width, sh, 0, sy, t + 0.5, 1); g.restore(); } else g.drawImage(im, 0, sv, im.width, sh, a, sy, t + 0.5, 1); } }
    g.globalAlpha = 1;
  }
  // a rarity's own look (border, name and art), painted once per card picture; its moving light is js/prints/finish.js's, laid over the board as in 3D
  print(im, r) { const paint = r && im && im.width > 200 && window.lrPrints && window.lrPrints.paint; if (!paint) return im; let m = this.prints.get(im); if (!m) this.prints.set(im, m = {}); return m[r] ||= this.deep(paint(im, r, false), r); }
  // the 3D board's shader sets foil art against a darker ground: the art multiplied by itself gives the same depth
  deep(c, r) { const g = c.getContext && c.getContext('2d'); if (!g) return c; const x = c.width * 0.115, y = c.height * 0.18, w = c.width * 0.77, h = c.height * 0.53, t = document.createElement('canvas'); t.width = Math.round(w); t.height = Math.round(h); t.getContext('2d').drawImage(c, x, y, w, h, 0, 0, t.width, t.height);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'multiply'; g.globalAlpha = r === 4 ? 0.85 : 0.4; g.drawImage(t, x, y, w, h); g.restore(); return c; }
  // a card picture shrunk once to about the size it shows at: sharper, and far cheaper to draw every frame
  fit(im, px) { const need = Math.min(im.width, Math.ceil(px / 24) * 24); let s = this.small.get(im); if (s && s.width >= need && s.width <= need * 1.7) return s;
    s = document.createElement('canvas'); s.width = need; s.height = Math.round(need * im.height / im.width); let src = im, w = im.width, h = im.height;
    while (w > need * 2) { const c = document.createElement('canvas'); c.width = w >> 1; c.height = h >> 1; c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); src = c; w = c.width; h = c.height; }
    const g = s.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, need, s.height); this.small.set(im, s); return s; }
  put(e, x, y, z) { PT.x = e[0] * x + e[4] * y + e[8] * z + e[12]; PT.y = e[1] * x + e[5] * y + e[9] * z + e[13]; return this.at(PT.x, PT.y, e[2] * x + e[6] * y + e[10] * z + e[14]); }
  path(g, L) { g.beginPath(); L.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.closePath(); }
  card(g, o) {
    const e = o.matrixWorld.elements, q = o.geometry.parameters, hx = q.width / 2, hy = q.height / 2, hz = q.depth / 2, up = e[5] > 0, s = up ? 1 : -1, mat = o.material[up ? 2 : 3] || o.material[2], im = this.print(mat.map && mat.map.image, mat.userData.foil);
    const P = (u, v) => this.put(e, s * (u - 0.5) * 2 * hx, s * hy, (v - 0.5) * 2 * hz), a = P(0, 0), b = P(1, 0), c = P(1, 1), d = P(0, 1), wide = Math.hypot(b.x - a.x, b.y - a.y); if (wide < 2) return;
    const k = this.domElement.width / this.w; g.globalAlpha = mat.opacity; g.fillStyle = 'rgba(0,0,0,.42)'; this.path(g, [a, b, c, d].map(p => ({ x: p.x + 2 * k, y: p.y + 4 * k }))); g.fill();
    if (!im || !im.width) { g.fillStyle = '#2a211b'; this.path(g, [a, b, c, d]); g.fill(); g.globalAlpha = 1; return; }
    const t = this.fit(im, Math.max(wide, Math.hypot(d.x - c.x, d.y - c.y))), N = Math.hypot(d.x - a.x, d.y - a.y) > 60 * k ? 8 : 4, th = t.height / N;
    for (let i = 0; i < N; i++) { const l = P(0, i / N), r = P(1, i / N), m = P(0, (i + 1) / N); g.setTransform((r.x - l.x) / t.width, (r.y - l.y) / t.width, (m.x - l.x) / th, (m.y - l.y) / th, l.x, l.y); const more = i < N - 1 ? 1 : 0; g.drawImage(t, 0, i * th, t.width, th + more, 0, 0, t.width, th + more); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  }
  glow(g, o) { const u = o.material.uniforms, e = o.matrixWorld.elements, hx = u.uHalf.value.x, hy = u.uHalf.value.y, k = this.domElement.width / this.w, L = [[-hx, hy], [hx, hy], [hx, -hy], [-hx, -hy]].map(([x, y]) => this.put(e, x, y, 0)), col = '#' + u.uColor.value.getHexString(), a = Math.min(1, u.uAmp.value);
    g.lineJoin = 'round'; g.strokeStyle = col; g.globalAlpha = 0.3 * a; g.lineWidth = 11 * k; this.path(g, L); g.stroke(); g.globalAlpha = a; g.lineWidth = 4 * k; g.stroke(); if (u.uFill.value) { g.globalAlpha = 0.16 * a; g.fillStyle = col; g.fill(); } g.globalAlpha = 1; }
  render(scene, cam) {
    scene.updateMatrixWorld(); const pm = cam.projectionMatrix.elements, vm = cam.matrixWorldInverse.elements, M = this.M = new Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let i = 0; i < 4; i++) s += pm[i * 4 + r] * vm[c * 4 + i]; M[c * 4 + r] = s; }
    const back = [], cards = [], halos = [], marks = []; let key = '';
    scene.traverseVisible(o => { if (!o.isMesh) return; const m = o.material; if (Array.isArray(m)) cards.push(o); else if (m.uniforms) { if (m.uniforms.uHalf) halos.push(o); } else if (o.geometry.type === 'PlaneGeometry' && m.blending !== 2 && o.renderOrder <= -2 || o.geometry.type === 'CircleGeometry' && m.map && Math.abs(o.rotation.x + Math.PI / 2) < 0.01) { back.push(o); key += '|' + o.id + (m.map ? ':' + m.map.id + '.' + m.map.version : '') + m.color.getHex(); } else if (m.map && o.geometry.type === 'PlaneGeometry' && m.blending !== 2 && Math.abs(o.rotation.x + Math.PI / 2) < 0.01 && o.position.y > 0.003) marks.push(o); });
    const c = this.domElement, g = this.g;
    /* the camera is moving (battle zoom): slide and stretch the picture already drawn, which is exact for a zoom, and draw it sharp again once the camera rests */
    const mk = M.map(x => x.toFixed(4)).join(), still = mk === this.lastM; this.lastM = mk; let fit = null;
    if (this.bg && key === this.key && mk !== this.laidM && !still) { const a = this.at(-3, 0, 0), b = this.at(3, 0, 0), q = this.at(0, 0, 2); this.M = this.laid; const a0 = this.at(-3, 0, 0), b0 = this.at(3, 0, 0), q0 = this.at(0, 0, 2); this.M = M;
      const kx = (b.x - a.x) / (b0.x - a0.x), ky = (q.y - a.y) / (q0.y - a0.y); if (Math.abs(kx - ky) < 0.01) fit = [kx, ky, a.x - a0.x * kx, a.y - a0.y * ky]; clearTimeout(this.sharp); this.sharp = setTimeout(() => this.again && this.again(), 140); }
    if (!fit && (key !== this.key || !this.bg || mk !== this.laidM)) { this.key = key; this.laidM = mk; this.laid = M; const b = this.bg = this.bg || document.createElement('canvas'); b.width = c.width; b.height = c.height; const bg = b.getContext('2d'); if (this.solid) { bg.fillStyle = '#05060a'; bg.fillRect(0, 0, b.width, b.height); } for (const o of back.sort((x, y) => x.renderOrder - y.renderOrder)) this.lay(bg, o); }
    if (!this.solid) g.clearRect(0, 0, c.width, c.height); if (fit) { if (this.solid) { g.fillStyle = '#05060a'; g.fillRect(0, 0, c.width, c.height); } g.setTransform(fit[0], 0, 0, fit[1], fit[2], fit[3]); g.drawImage(this.bg, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0); } else g.drawImage(this.bg, 0, 0);
    for (const o of marks) this.lay(g, o); for (const o of halos) this.glow(g, o); for (const o of cards.sort((x, y) => x.matrixWorld.elements[13] - y.matrixWorld.elements[13])) this.card(g, o); this.info.render.calls = back.length + cards.length; scene.onAfterRender(this, scene, cam);
  }
}
