// Reviewed artwork pairs. A print ID is never substituted in a deck, replay or engine action.
// The first image is the Edison default. GOAT and PC already use the second scan.
export const artworks = [
  ['Vorse Raider',14898066,14898067],
  ['Winged Kuriboh',57116033,57116034],
  ['Launcher Spider',87322377,87322378],
  ['Spellbinding Circle',18807109,18807108],
  // Append reviewed scan IDs to these rows only once both full and thumbnail files exist.
  ['Blue-Eyes White Dragon',89631139], ['Dark Magician',46986414],
  ['Dark Magician Girl',38033121], ['Stardust Dragon',44508094], ['Black Rose Dragon',73580471]
];
export const artLab = typeof location !== 'undefined' && ['localhost','127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('artlab');
const key = 'lr-art-study-v1';
const choices = new Map();
export function loadStudy() {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
  const state = { credit:0, copies:{}, preferred:{} };
  if (Number.isSafeInteger(saved?.credit) && saved.credit>=0) state.credit=saved.credit;
  for (const [,base,...alts] of artworks) {
    if (!alts.length) continue;
    const pick=saved?.preferred?.[base];
    if (pick===base || alts.includes(pick)) state.preferred[base]=pick;
  }
  for (const [k,n] of Object.entries(saved?.copies||{})) {
    if (/^\d+:[1-4]$/.test(k) && Number.isInteger(n) && n>0 && n<=3) state.copies[k]=n;
  }
  return state;
}
function apply(state) {
  choices.clear();
  for(const [,base,...alts] of artworks) {
    const pick=state.preferred[base];
    if (pick) for(const id of [base,...alts]) choices.set(id,pick);
  }
}
export function saveStudy(state) {
  if(!artLab)return false;
  try { localStorage.setItem(key,JSON.stringify(state)); } catch { return false; }
  apply(state);
  return true;
}
if(artLab) apply(loadStudy());
export function scanId(id) {
  return choices.size && (typeof id==='number'||typeof id==='string') ? choices.get(Number(id)) ?? id : id;
}
