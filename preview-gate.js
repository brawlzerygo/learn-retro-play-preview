/* Preview password screen (Zack, 2026-11-29: "require a password on the preview site so not anybody can just open it
   up and see what we're working on. just a page level password is fine").
   Preview sites only: build/assemble.mjs --preview copies this file to /preview-gate.js and loads it first in every
   page's <head>; live builds never get it. The game's preview reuses the same file.
   Only the password's SHA-256 hash is here, never the password. The right password is remembered in this browser
   (localStorage), so it is asked once per browser. It keeps casual visitors out; it is not real security, because the
   preview repos are public and their files can still be read on GitHub.
   To change the password, replace HASH with the new password's SHA-256 (lowercase hex). */
(function () {
  var HASH = 'f6da76970546ded2eea9a32489ddb715eb860b328f27acb6c4819e0df15bae6b';
  var KEY = 'lr:previewgate';
  try { if (localStorage.getItem(KEY) === HASH) return; } catch (e) {}
  var root = document.documentElement;
  root.classList.add('lrgated');

  var css = '' +
    'html.lrgated,html.lrgated body{overflow:hidden!important;background:#17120f!important}' +
    'html.lrgated body>*:not(#lrgate){display:none!important}' +
    '#lrgate{position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;padding:20px;background:#17120f;' +
    'font-family:"Space Grotesk",Verdana,sans-serif;color:#f3ead9;-webkit-text-size-adjust:100%}' +
    '#lrgate *{box-sizing:border-box}' +
    '#lrgate .lg-box{width:min(380px,100%);background:#221b16;border:1px solid #4a3c31;border-radius:10px;overflow:hidden}' +
    '#lrgate .lg-stripes{height:9px;background:linear-gradient(#ff5b1f 0 3px,transparent 3px 6px,#f59e0b 6px 9px)}' +
    '#lrgate .lg-in{padding:24px 22px 22px;display:grid;gap:12px}' +
    '#lrgate .lg-logo{display:flex;align-items:center;gap:.26em;font-weight:700;font-size:26px;letter-spacing:.01em;line-height:1}' +
    '#lrgate .lg-logo img{width:1.02em;height:1.02em}' +
    '#lrgate .lg-logo b{font-weight:700}#lrgate .lg-logo span{color:#ff5b1f}' +
    '#lrgate .lg-tag{font-family:"Space Mono",ui-monospace,monospace;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#f59e0b}' +
    '#lrgate p{margin:0;color:#a89c8d;font-size:15px;line-height:1.45}' +
    '#lrgate label{font-family:"Space Mono",ui-monospace,monospace;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#f3ead9;margin-top:4px}' +
    '#lrgate input{width:100%;height:46px;border:1px solid #4a3c31;border-radius:6px;background:#100c0a;color:#f3ead9;' +
    'padding:0 12px;font:16px "Space Grotesk",Verdana,sans-serif;outline:none}' +
    '#lrgate input:focus{border-color:#ff5b1f;box-shadow:0 0 0 3px rgba(255,91,31,.25)}' +
    '#lrgate button{height:46px;border:0;border-radius:7px;background:#ff5b1f;color:#140a04;font:700 16px "Space Grotesk",Verdana,sans-serif;' +
    'cursor:pointer;box-shadow:0 5px 0 #7c2a08;margin-bottom:5px;transition:transform .08s,box-shadow .08s}' +
    '#lrgate button:active{transform:translateY(4px);box-shadow:0 1px 0 #7c2a08}' +
    '#lrgate .lg-err{min-height:1.3em;color:#ff7a3d;font-size:14px}' +
    '@media (prefers-reduced-motion:reduce){#lrgate button{transition:none}}';
  var st = document.createElement('style');
  st.id = 'lrgate-css';
  st.textContent = css;
  (document.head || root).appendChild(st);
  var fl = document.createElement('link');
  fl.rel = 'stylesheet';
  fl.href = 'https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;700&family=Space+Mono:wght@400;700&display=swap';
  (document.head || root).appendChild(fl);

  function hex(buf) {
    return Array.prototype.map.call(new Uint8Array(buf), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
  }
  // Browsers only offer crypto.subtle on https. While a preview is served over plain http (a new custom domain waits
  // for its certificate), a small built-in SHA-256 gives the same result.
  function sha256hex(str) {
    var bytes = new TextEncoder().encode(str);
    if (window.crypto && crypto.subtle && window.isSecureContext) {
      return crypto.subtle.digest('SHA-256', bytes).then(hex);
    }
    return Promise.resolve(sha256js(bytes));
  }
  function sha256js(msg) {
    var K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,
      0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,
      0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,
      0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,
      0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    var H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    var l = msg.length, n = ((l + 9 + 63) >> 6) << 6, b = new Uint8Array(n), w = new Array(64), i, j;
    b.set(msg); b[l] = 0x80;
    var bits = l * 8; b[n - 4] = bits >>> 24; b[n - 3] = (bits >>> 16) & 255; b[n - 2] = (bits >>> 8) & 255; b[n - 1] = bits & 255;
    b[n - 5] = Math.floor(l / 0x20000000) & 255;
    function r(x, c) { return (x >>> c) | (x << (32 - c)); }
    for (i = 0; i < n; i += 64) {
      for (j = 0; j < 16; j++) w[j] = (b[i + 4 * j] << 24) | (b[i + 4 * j + 1] << 16) | (b[i + 4 * j + 2] << 8) | b[i + 4 * j + 3];
      for (j = 16; j < 64; j++) {
        var s0 = r(w[j - 15], 7) ^ r(w[j - 15], 18) ^ (w[j - 15] >>> 3), s1 = r(w[j - 2], 17) ^ r(w[j - 2], 19) ^ (w[j - 2] >>> 10);
        w[j] = (w[j - 16] + s0 + w[j - 7] + s1) | 0;
      }
      var a = H[0], c2 = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (j = 0; j < 64; j++) {
        var t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[j] + w[j]) | 0;
        var t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & c2) ^ (a & c) ^ (c2 & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = c2; c2 = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + c2) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    return H.map(function (x) { return ('0000000' + (x >>> 0).toString(16)).slice(-8); }).join('');
  }
  function show() {
    if (document.getElementById('lrgate')) return;
    var f = document.createElement('form');
    f.id = 'lrgate';
    f.setAttribute('autocomplete', 'on');
    f.innerHTML =
      '<div class="lg-box"><div class="lg-stripes"></div><div class="lg-in">' +
      '<div class="lg-logo"><img src="assets/logo-t4.png" alt="" onerror="this.remove()"><b>LEARN<span>RETRO</span></b></div>' +
      '<div class="lg-tag">Preview</div>' +
      '<p>This is the preview site, where new work is checked before it goes live. Enter the password to open it.</p>' +
      '<label for="lrgate-pw">Password</label>' +
      '<input id="lrgate-pw" name="password" type="password" autocomplete="current-password" autocapitalize="off" spellcheck="false">' +
      '<button type="submit">Open preview</button>' +
      '<p class="lg-err" role="alert"></p></div></div>';
    document.body.appendChild(f);
    var pw = f.querySelector('#lrgate-pw');
    try { pw.focus(); } catch (e) {}
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      sha256hex(pw.value).then(function (h) {
        if (h === HASH) {
          try { localStorage.setItem(KEY, HASH); } catch (e) {}
          root.classList.remove('lrgated');
          f.remove();
          window.dispatchEvent(new Event('resize'));
        } else {
          f.querySelector('.lg-err').textContent = 'That password is not right.';
          pw.select();
        }
      });
    });
  }
  if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
})();
