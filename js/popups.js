/* Puts the dark pop-up look (css/popups.css) on the menu screens' windows as they open: before the first paint, and never in a duel or in Gauntlet,
   whose menus keep their own look. Only the kinds listed here change; any other window keeps its own styles. */
const stage = document.querySelector('#stage');
const KINDS = '.relnotes,.cfdlg,.repdlg,.ndlg,.snote,.kpick,.acct';
new MutationObserver(list => { if (['duel', 'gauntlet'].includes(stage.dataset.scr)) return;
  for (const m of list) for (const p of m.addedNodes) { if (p.nodeType !== 1 || !p.matches('.pn.dlg,.dlg.pn') || p.matches('.slDuel,.xv-bdlg,.acct.menu,.acct.off')) continue;
    const text = p.querySelector(':scope > .tinp') && !p.matches('.ndlg');
    if (text) p.classList.add('asktx'); if (text || p.matches(KINDS) || p.querySelector(':scope > .askq')) p.classList.add('rfd'); }
}).observe(stage, { childList: true });
