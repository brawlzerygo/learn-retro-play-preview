/* The Deck Builder's tabs, deck bar, dropdowns and New deck prompt on computers and tablets (approved picture play/mockups/deck-bar, "A: Outlined",
   2026-12-22). The prompt is also the phone's. game.js owns every action; this file only draws and says which one was picked. */
import { ddKey, bindRanks, dismissRanks } from './rankSelect.js?v=1277&b=1798868486';
const use = i => `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${i}"/></svg>`;
const DOWN = '<svg class="dkv" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
const TABS = [['build', 'Build'], ['mine', 'My decks', 'bMine'], ['favs', 'Favorites', 'bFav'], ['lists', 'Deck lists']];   // the order Zack asked for (2027-01-01)

export const tabsHtml = view => TABS.map(([k, l, id]) => `<button type="button"${id ? ` id="${id}"` : ''} data-bv="${k}" class="${view === k ? 'on' : ''}">${l}</button>`).join('')
  + `<button type="button" class="new" data-newdeck>${use('plus')}New deck</button>`;

// what each dropdown on the deck bar holds; null is a line
export const GROUPS = {
  deck: () => [['dup', 'copy', 'Duplicate'], ['ren', 'pencil', 'Rename'], ['desc', 'info', 'Description'], ['pic', 'image', 'Deck picture'], null, ['clr', 'eraser', 'Clear all cards'], ['del', 'trash', 'Delete deck', 1]],
  practice: c => [['hand', 'hand', 'Test hand'], ['odds', 'chart', 'Hand odds'], ['stats', 'chart', 'Deck stats'], ['plan', 'copy', 'Side practice'], ['consider', 'list', `Considering · ${c.ideas}`]],
  run: () => [['stats', 'chart', 'Deck stats'], ['odds', 'chart', 'Hand odds'], ['hand', 'hand', 'Test hand']],   // the Gauntlet's own
  history: () => [['changes', 'list', 'Changes since save'], ['history', 'undo', 'Revisions'], ['compare', 'copy', 'Compare decks']],
  share: c => [['share', 'share2', 'Share deck'], ['imp', 'upload', 'Import a list'], ['exp', 'download', 'Export text or .ydk'], ...c.buy],
};
export const barHtml = ({ undo, redo, saved }) => {
  const b = (at, i, l, dd) => `<button type="button" ${at}${dd ? ' aria-haspopup="menu" aria-expanded="false"' : ''}>${use(i)}<span>${l}</span>${dd ? DOWN : ''}</button>`;
  return b('data-tool="add"', 'plus', 'Add card') + b('data-tool="sort" title="Sort the deck and the card search"', 'sort', 'Sort')
    + b('data-dm="deck" id="bMenu"', 'list', 'Deck', 1) + b('data-tool="look"', 'sparkle', 'Look') + b('data-dm="practice"', 'chart', 'Practice', 1) + b('data-dm="history"', 'undo', 'History', 1) + b('data-dm="share"', 'share2', 'Share', 1)
    + `<button type="button" class="i" id="bUndo" title="Undo (Ctrl+Z)" aria-label="Undo" ${undo ? '' : 'disabled'}>${use('undo')}</button><button type="button" class="i" id="bRedo" title="Redo (Ctrl+Shift+Z)" aria-label="Redo" ${redo ? '' : 'disabled'}>${use('redo2')}</button>`
    + `<button type="button" class="sv" id="bSave">${saved ? 'Saved' : 'Save'}</button>`;
};
// the Gauntlet's own bar: only what a run's deck needs
export const gxBarHtml = ({ undo, redo, ok }) => `<button type="button" data-tool="sort" title="Sort the deck and the Binder">${use('sort')}<span>Sort</span></button><button type="button" data-dm="practice" aria-haspopup="menu" aria-expanded="false">${use('chart')}<span>Stats</span>${DOWN}</button>`
  + `<button type="button" class="i" id="bUndo" title="Undo (Ctrl+Z)" aria-label="Undo" ${undo ? '' : 'disabled'}>${use('undo')}</button><button type="button" class="i" id="bRedo" title="Redo (Ctrl+Shift+Z)" aria-label="Redo" ${redo ? '' : 'disabled'}>${use('redo2')}</button>`
  + `<button type="button" class="sv${ok ? '' : ' wait'}" id="bSave">Done</button>`;
export const dropHtml = (which, label, value) => `<button type="button" class="dkdd" data-dd="${which}" aria-haspopup="menu" aria-expanded="false"><small>${label}</small><span>${value}</span>${DOWN}</button>`;

/* one dropdown at a time, under the button that opened it. rows: [key, icon, label, red] or null, or [key, null, label] with `on` for a pick list */
let open = null;
export function closeDrop(focus) { if (!open) return; const { m, b, key, off } = open; open = null; document.removeEventListener('keydown', key, true); document.removeEventListener('pointerdown', off, true); m.remove(); b.classList.remove('dopen'); b.setAttribute('aria-expanded', 'false'); if (focus && b.isConnected) b.focus({ preventScroll: true }); }
export function openDrop({ host, stage, scale, b, rows, on, pick }) {
  if (open && open.b === b) { closeDrop(); return; } closeDrop();
  const m = document.createElement('div'); m.id = 'dkMenu'; m.className = 'dkdrop'; m.setAttribute('role', 'menu');
  m.innerHTML = rows.map(r => !r ? '<hr>' : `<button type="button" role="${on === undefined ? 'menuitem' : 'menuitemradio'}"${on === undefined ? '' : ` aria-checked="${r[0] === on}"`} data-a="${r[0]}" class="${r[3] ? 'red' : ''}${r[0] === on ? ' sel' : ''}">${r[1] ? use(r[1]) : ''}<span>${r[2]}</span>${r[0] === on ? use('check') : ''}</button>`).join('');
  host.appendChild(m); const s = host.getBoundingClientRect(), r = b.getBoundingClientRect(), k = scale();   // from the screen it sits in: on wide windows that starts left of the stage
  if (on !== undefined) Object.assign(m.style, { minWidth: r.width / k + 'px', width: 'max-content' });
  m.style.left = Math.max(8, Math.min((r.left - s.left) / k, s.width / k - m.offsetWidth - 8)) + 'px'; m.style.top = ((r.bottom - s.top) / k + 7) + 'px';
  b.classList.add('dopen'); b.setAttribute('aria-expanded', 'true');
  const items = [...m.querySelectorAll('button')];
  const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); return closeDrop(true); } if (e.key === 'Tab') return closeDrop();
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; e.preventDefault(); e.stopImmediatePropagation(); const i = items.indexOf(document.activeElement), n = items.length; items[e.key === 'ArrowDown' ? (i + 1) % n : i < 0 ? n - 1 : (i - 1 + n) % n].focus({ preventScroll: true }); };
  const off = e => { if (!m.contains(e.target) && !b.contains(e.target)) closeDrop(); };
  document.addEventListener('keydown', key, true); document.addEventListener('pointerdown', off, true); open = { m, b, key, off };
  m.onclick = e => { const x = e.target.closest('[data-a]'); if (!x) return; closeDrop(); pick(x.dataset.a); };
}

/* New deck: a Format and a Banlist drop-down, then from scratch or from a deck. No format is picked for you, so the two ways to start stay dimmed
   until one is (Zack, 2026-12-22). A window on computers, a sheet from the bottom on phones. Resolves to { how: 'scratch' | 'copy', fmt, nb } or null */
/* `into` is the folder open in My decks on phones ({ root, folder }): one more row, on by default, that puts the new deck in it. A folder belongs to
   one format, so the row turns off when another format is picked. */
export function newDeckPrompt({ stage, formats, phone, phoneSheet, into }) {
  return new Promise(res => {
    const v = document.createElement('div'); v.className = 'veil ndv'; const p = document.createElement('div'); p.className = 'ndp' + (phone ? ' mob' : ''); p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true'); p.setAttribute('aria-label', 'New deck');
    const t = (a, i, h, d) => `<button type="button" class="t" data-n="${a}" disabled><em>${use(i)}</em><b>${h}</b><p>${d}</p></button>`;
    p.innerHTML = `<div class="hd"><h3>New deck</h3><button type="button" data-n="" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div><div class="pz ndd${phone ? ' pzm' : ''}"></div>${into ? `<button type="button" class="ndi" role="switch" aria-checked="true" data-into>${use('folder')}<span><b></b><small></small></span><i></i></button>` : ''}<div class="two">${t('scratch', 'plus', 'Start from scratch', 'An empty deck.')}${t('copy', 'copy', 'Start from a deck', 'Copy one of yours or a prebuilt one, then change it.')}</div>`;
    const back = document.activeElement; stage.append(v, p); let out = false, fmt = null, nb = false;
    const dds = p.querySelector('.ndd'), paint = () => { dds.innerHTML = ddKey('ndfmt', 'Format', fmt || '', [...(fmt ? [] : [['', 'Choose a format']]), ...formats]) + ddKey('ndnb', 'Banlist', nb ? 'nb' : 'std', [['std', 'Standard'], ['nb', 'No banlist']]);
      if (!fmt) dds.querySelector('template').content.firstElementChild.remove(); };   // "Choose a format" is only the empty state, never a choice
    paint();
    const done = a => { if (out) return; out = true; dismissRanks(); document.removeEventListener('keydown', key, true); v.remove(); p.remove(); if (!a && back && back.isConnected) back.focus({ preventScroll: true }); res(typeof a === 'string' && a && fmt ? { how: a, fmt, nb, folder: into && into.root === fmt && p.querySelector('[data-into]').getAttribute('aria-checked') === 'true' ? into.folder : undefined } : null); };
    if (into) { p.querySelector('.ndi b').textContent = `Put it in ${into.folder}`; p.querySelector('.ndi small').textContent = `${(formats.find(x => x[0] === into.root) || [])[1]} folder`; }
    const key = e => { if (document.querySelector('#rankOptions')) return; if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); done(); } else if (e.key === 'Tab') { const f = [...p.querySelectorAll('button:not(:disabled)')], i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); } };
    document.addEventListener('keydown', key, true); v.onclick = () => done(); if (phone) phoneSheet(p, () => done());
    p.addEventListener('click', e => { const b = e.target.closest('[data-n]'), i = e.target.closest('[data-into]'); if (b) return done(b.dataset.n); if (i) i.setAttribute('aria-checked', String(i.getAttribute('aria-checked') !== 'true')); });
    bindRanks(p, (k, val) => { if (k === 'ndnb') nb = val === 'nb'; else fmt = val; paint(); if (!fmt) return;
      p.querySelectorAll('.t').forEach(o => { o.disabled = false; }); if (into) p.querySelector('[data-into]').disabled = fmt !== into.root;
      p.querySelector('[data-n=scratch] p').textContent = `An empty ${formats.find(x => x[0] === fmt)[1]} deck${nb ? ' with no banlist' : ''}.`; });
    if (!phone) p.querySelector('[data-filter-key]').focus({ preventScroll: true });
  });
}
