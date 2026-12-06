// Learn Retro Play: the refreshed look's background (visual-design, 2026-12-06). Loaded only with css/skin.css (see index.html).
// Swaps each menu's faded monsters for the "TV tube" background: the same monsters, as art, behind scanlines.
(function () {
  const build = () => document.querySelectorAll('.menubg').forEach(m => {
    const ids = [...m.querySelectorAll('.rwm img')].map(i => (i.getAttribute('src') || '').match(/(\d+)\.webp/)?.[1]).filter(Boolean).slice(0, 3);
    const old = m.querySelector('.xbg'); if (old && old.dataset.ids === ids.join()) return; if (old) old.remove();
    const d = document.createElement('div'); d.className = 'xbg' + (document.documentElement.classList.contains('m') ? ' mm' : '');
    d.dataset.ids = ids.join(); d.innerHTML = ids.map((a, i) => `<div class="fm fm${i}" style="background-image:url(assets/art/${a}.webp)"></div>`).join('') + '<div class="ov"></div><div class="vg"></div>';
    m.prepend(d);
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
  new MutationObserver(build).observe(document.documentElement, { childList: true, subtree: true });
})();
