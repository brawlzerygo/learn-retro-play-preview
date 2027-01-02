/* The menu songs and the window that picks them: Settings > Sound > Menu songs (Zack, 2026-12-24: "give people the options to select which ones they
   want/dont want"; mock-up mockups/menu-songs). One theme, dark orchestral with a touch of Egypt; each is named after a card, and the name is all the list shows (Zack, same day). The files keep plain numbers. */
export const SONGS = ['The Sanctuary in the Sky', 'Temple of the Kings', 'Necrovalley', 'Book of Moon', 'Guardian Sphinx', 'Pyramid of Light', 'Solemn Judgment', 'A Legendary Ocean', "Pharaoh's Treasure", 'Royal Decree', 'The Dark Door', 'Swords of Revealing Light', 'Royal Magical Library', 'Dust Tornado']
  .map((name, i) => ({ id: 'm6_menu' + String(i + 1).padStart(2, '0'), name }));
/* the five menu songs from before 1.99.1 (a player's ask, I-2520; Zack, 2026-12-25: "we can add the old tracks as additional options"): off until a player
   turns one on. The saved list holds the songs turned off, so an old one that is on is saved as '+' and its id */
const OLD = [['m3_bgm01hero', 'A Hero Emerges'], ['m3_bgm06adventure1', 'United We Stand'], ['m3_bgm00hero', 'The Warrior Returning Alive'], ['m3_bgm04town0', 'Secret Village of the Spellcasters'], ['m3_bgm05castle1', 'Castle of Dark Illusions']].map(([id, name]) => ({ id, name, old: true }));   // named after cards like the rest, close to each song's own title (Hero, Adventure, Hero, Town, Castle)
SONGS.push(...OLD);
export const songsOff = L => { const l = Array.isArray(L) ? L : []; return SONGS.filter(s => s.old ? !l.includes('+' + s.id) : l.includes(s.id)).map(s => s.id); };
const known = songsOff, packed = off => SONGS.flatMap(s => s.old ? off.has(s.id) ? [] : ['+' + s.id] : off.has(s.id) ? [s.id] : []);
export const songsLabel = off => { const n = known(off).length; return !n ? `All ${SONGS.length} songs` : n === SONGS.length ? 'Off' : `${SONGS.length - n} of ${SONGS.length} songs`; };

/* o: { S (the sound module), mobile, off (ids turned off), save(off), silent() (true when the music can't be heard), say(text), closed() } */
export function songPicker(o) {
  const { S } = o, off = new Set(known(o.off)), back = document.activeElement, v = document.createElement('div'); let on = null;
  v.className = 'songv' + (o.mobile ? ' m' : ''); v.innerHTML = `<div class="songs" role="dialog" aria-modal="true" aria-labelledby="songT">${o.mobile ? '<i class="songg"></i>' : ''}<header><h3 id="songT">Menu songs</h3><em aria-live="polite"></em></header>
    <div class="songl">${SONGS.map(s => `${s === OLD[0] ? '<h4 class="songh">Old menu music</h4>' : ''}<div class="song" data-id="${s.id}"><button class="songp" type="button" data-play><svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg></button><label><span>${s.name}</span><input type="checkbox" aria-label="${s.name}"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5.5 5.5L20 6.5"/></svg></i></label></div>`).join('')}</div>
    <footer><button type="button" data-all>Turn all on</button><button type="button" class="p" data-done>Done</button></footer></div>`;
  const draw = () => { v.querySelector('em').textContent = `${SONGS.length - off.size} of ${SONGS.length} on`; v.querySelector('[data-all]').disabled = !off.size;
    for (const r of v.querySelectorAll('.song')) { const id = r.dataset.id, s = SONGS.find(x => x.id === id), p = on === id, b = r.querySelector('.songp'); r.classList.toggle('off', off.has(id)); r.classList.toggle('pl', p); r.querySelector('input').checked = !off.has(id);
      b.setAttribute('aria-label', (p ? 'Stop ' : 'Play ') + s.name); b.querySelector('path').setAttribute('d', p ? 'M5 3h5v18H5zM14 3h5v18h-5z' : 'M6 3l15 9-15 9z'); } };
  const keep = () => { const L = packed(off); o.save(L); S.setMenuSongs(L); draw(); };
  const hear = id => { on = on === id ? null : id; if (on && o.silent()) { on = null; o.say('Turn the sound and music on to hear a song.'); } S.previewSong(on); draw(); };
  const close = () => { if (v.classList.contains('out')) return; document.removeEventListener('keydown', key, true); if (on) S.previewSong(null); v.classList.add('out'); v.inert = true; setTimeout(() => { v.remove(); o.closed(back); }, 170); };
  const key = e => { e.stopImmediatePropagation(); if (e.key === 'Escape') { e.preventDefault(); return close(); } if (e.key !== 'Tab') return;
    const L = [...v.querySelectorAll('button:not(:disabled),input')], i = L.indexOf(document.activeElement), n = e.shiftKey ? i - 1 : i + 1; if (n < 0 || n >= L.length || i < 0) { e.preventDefault(); L[n < 0 ? L.length - 1 : 0].focus(); } };
  v.addEventListener('click', e => { if (e.target === v || e.target.closest('[data-done]')) { S.play('click'); return close(); } if (e.target.closest('[data-all]')) { S.play('click'); off.clear(); return keep(); } if (e.target.closest('[data-play]')) hear(e.target.closest('.song').dataset.id); });
  v.addEventListener('change', e => { const id = e.target.closest('.song').dataset.id; e.target.checked ? off.delete(id) : off.add(id); S.play('toggle'); keep(); });
  const go = () => { if (document.hidden && on) { on = null; S.previewSong(null); draw(); } }; document.addEventListener('visibilitychange', go);
  document.body.append(v); draw(); document.addEventListener('keydown', key, true); S.play('open'); v.querySelector('[data-done]').focus({ preventScroll: true });
}

/* Settings > Sound > Sound pack (Zack, 2026-12-28): the same window as the menu songs, one pack on at a time. o: { S, mobile, id, save(id), silent(), say(text), closed() } */
export function packPicker(o) {
  const { S } = o, back = document.activeElement, v = document.createElement('div'); let id = S.packOf(o.id).id, on = null, stop = null;
  v.className = 'songv packv' + (o.mobile ? ' m' : ''); v.innerHTML = `<div class="songs" role="dialog" aria-modal="true" aria-labelledby="packT">${o.mobile ? '<i class="songg"></i>' : ''}<header><h3 id="packT">Sound pack</h3></header>
    <div class="songl" role="radiogroup" aria-labelledby="packT">${S.PACKS.map(k => `<div class="song" data-id="${k.id}"><button class="songp" type="button" data-play><svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg></button><label><span>${k.name}<small>${k.about}</small></span><input type="radio" name="sfxpack" aria-label="${k.name}"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5.5 5.5L20 6.5"/></svg></i></label></div>`).join('')}</div>
    <footer><button type="button" class="p" data-done>Done</button></footer></div>`;
  const draw = () => { for (const r of v.querySelectorAll('.song')) { const k = S.packOf(r.dataset.id), p = on === k.id, b = r.querySelector('.songp'); r.classList.toggle('pl', p); r.querySelector('input').checked = id === k.id;
    b.setAttribute('aria-label', (p ? 'Stop ' : 'Play ') + k.name); b.querySelector('path').setAttribute('d', p ? 'M5 3h5v18H5zM14 3h5v18h-5z' : 'M6 3l15 9-15 9z'); } };
  const quiet = () => { if (stop) stop(); stop = on = null; };
  const hear = k => { const same = on === k; quiet(); if (!same) { if (o.silent()) o.say('Turn the sound and sound effects on to hear a pack.'); else { on = k; stop = S.previewPack(k, () => { if (on === k) { on = stop = null; draw(); } }); } } draw(); };
  const close = () => { if (v.classList.contains('out')) return; document.removeEventListener('keydown', key, true); document.removeEventListener('visibilitychange', hide); quiet(); v.classList.add('out'); v.inert = true; setTimeout(() => { v.remove(); o.closed(back); }, 170); };
  const key = e => { e.stopImmediatePropagation(); if (e.key === 'Escape') { e.preventDefault(); return close(); } if (e.key !== 'Tab') return;
    const L = [...v.querySelectorAll('button,input:checked')], i = L.indexOf(document.activeElement), n = e.shiftKey ? i - 1 : i + 1; if (n < 0 || n >= L.length || i < 0) { e.preventDefault(); L[n < 0 ? L.length - 1 : 0].focus(); } };
  const hide = () => { if (document.hidden && on) { quiet(); draw(); } }; document.addEventListener('visibilitychange', hide);
  v.addEventListener('click', e => { if (e.target === v || e.target.closest('[data-done]')) { S.play('click'); return close(); } if (e.target.closest('[data-play]')) hear(e.target.closest('.song').dataset.id); });
  v.addEventListener('change', e => { id = e.target.closest('.song').dataset.id; S.setPack(id); o.save(id); S.play('toggle'); draw(); });
  document.body.append(v); draw(); document.addEventListener('keydown', key, true); S.play('open'); v.querySelector('[data-done]').focus({ preventScroll: true });
}
