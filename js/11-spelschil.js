'use strict';
/* ================= spelschil: topbalk, hoofdmenu, landkeuze, logboek, sneltoetsen, legerpaneel ================= */
// extra silhouetten voor de schil (zelfde 24×24-raster als SIL, dus ook via ic() te gebruiken)
Object.assign(SIL, {
  boek:  {p:'M5 2.5h12.5A1.5 1.5 0 0 1 19 4v14.5H6.6a1.1 1.1 0 0 0 0 2.2H19V22H6.4A2.9 2.9 0 0 1 3.5 19.1V4A1.5 1.5 0 0 1 5 2.5z', d:'M7.5 6h8v1.6h-8zM7.5 9.4h8V11h-8z'},
  wiel:  {p:'M10.4 1.6h3.2l.5 2.6 1.9.8 2.2-1.5 2.3 2.3-1.5 2.2.8 1.9 2.6.5v3.2l-2.6.5-.8 1.9 1.5 2.2-2.3 2.3-2.2-1.5-1.9.8-.5 2.6h-3.2l-.5-2.6-1.9-.8-2.2 1.5-2.3-2.3 1.5-2.2-.8-1.9-2.6-.5v-3.2l2.6-.5.8-1.9-1.5-2.2 2.3-2.3 2.2 1.5 1.9-.8z', d:'M12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 1 0 0-6.8z'},
  deur:  {p:'M4 3h10v2.5H6.5v13H14V21H4zM14.5 7.5 20 12l-5.5 4.5v-3H9.5v-3h5z'},
  huis:  {p:'M12 3 2.5 11.5h2.7V21h5.3v-6h3v6h5.3v-9.5h2.7z'},
  alarm: {p:'M12 2.2a6.6 6.6 0 0 0-6.6 6.6v5.4L3.2 17.6h17.6l-2.2-3.4V8.8A6.6 6.6 0 0 0 12 2.2zM9.4 19.2a2.7 2.7 0 0 0 5.2 0z'},
  samen: {p:'M2.5 4h3l5 5.6V20h3V9.6l5-5.6h3v2.6l-4.8 5.2V22h-9.4V11.8L2.5 6.6z'},
  wissel:{p:'M4 7.2h11.5V3.5L21.5 9l-6 5.5v-3.7H4zM20 16.8H8.5v3.7L2.5 15l3-2.7v2.3H20z'},
  plus:  {p:'M10.2 3h3.6v7.2H21v3.6h-7.2V21h-3.6v-7.2H3v-3.6h7.2z'},
  wereld:{p:'M12 2.4a9.6 9.6 0 1 0 0 19.2 9.6 9.6 0 0 0 0-19.2z', d:'M4.6 9.6c1.6-.9 3-.2 4.3 1.2.9 1 .3 2-.6 2.9-.9.9-.3 2.6-1.5 3.1C5 15.6 4 12.8 4.6 9.6zM12.6 5c2.4-.3 4.4.7 5.7 2.4-.9 1-2.2.7-2.9 1.7-.6 1 .5 1.8 1.6 1.9 1.2.1 2 .9 1.8 2.2-.4 2.2-1.9 4-4 5-1-1.2-.1-2.5-.9-3.7-.7-1-2-1.3-2-2.7 0-1.5 1.6-1.9 1.5-3.2-.1-1.3-1.5-1.9-.8-3.6z'},
  balk:  {p:'M3 13h4.6v8H3zM9.7 8h4.6v13H9.7zM16.4 3H21v18h-4.6z'},
  kist:  {p:'M2.5 6.5h19V20h-19zM8 3h8v3.5h-2.2V5h-3.6v1.5H8z', d:'M10.4 10h3.2v5h-3.2z'},
  deel:  {p:'M11 2h2v7.2l6.4 6.4V12h2v7h-7v-2h3.6L12 11l-5.6 6H10v2H3v-7h2v3.6L11 9.2z'},
  prul:  {p:'M9 2.5h6l.8 2H20v2H4v-2h4.2zM5.6 8h12.8l-1 13.5H6.6z', d:'M9.2 10.5h1.6v8H9.2zM13.2 10.5h1.6v8h-1.6z'},
  oog:   {p:'M12 5c5 0 8.6 3.6 10 7-1.4 3.4-5 7-10 7S3.4 15.4 2 12c1.4-3.4 5-7 10-7z', d:'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 1 0 0-7z'},
  schijf:{p:'M4 3h13l3 3v15H4z', d:'M7 3h8v5H7zM7 13h10v6H7z'},
  scherm:{p:'M3 3h7v2.4H5.4V10H3zM14 3h7v7h-2.4V5.4H14zM3 14h2.4v4.6H10V21H3zM18.6 14H21v7h-7v-2.4h4.6z'},
  beker: {p:'M7 3h10v2h3.5v3.2a4.3 4.3 0 0 1-4 4.3A5.2 5.2 0 0 1 13 15.4V18h3.5v3h-9v-3H11v-2.6a5.2 5.2 0 0 1-3.5-2.9 4.3 4.3 0 0 1-4-4.3V5H7z', d:'M5.4 7v1.2c0 1 .7 1.9 1.6 2.2V7zM17 7v3.4c.9-.3 1.6-1.2 1.6-2.2V7z'},
  toets: {p:'M2 6h20v12H2z', d:'M4.5 8.5h2v2h-2zM8 8.5h2v2H8zM11.5 8.5h2v2h-2zM15 8.5h2v2h-2zM18 8.5h1.5v2H18zM4.5 12h2v2h-2zM8 12h2v2H8zM11.5 12h2v2h-2zM15 12h4.5v2H15zM7 15.2h10v1.5H7z'},
  speel: {p:'M8 5v14l11-7z'},
  pijl:  {p:'M3 10.2h10.5V5.5L21.5 12l-8 6.5v-4.7H3z'}
});
const LOGO = cls => '<svg class="' + cls + '" viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" d="M12 50V26h8v-8h6v8h12v-8h6v8h8v24z"/><path class="icd" d="M28 50V38h8v12z"/></svg>';
const phead = (icon, t, close) => '<div class="tabs ptl"><span class="tab on">' + ic(icon) + '<span>' + t + '</span></span>' + close + '</div>';

/* ---- logboek: elke melding met dag en soort; bewaard in G.log (begrensd), dus ook in het opgeslagen spel ---- */
const LOG_MAX = 200;
const LOG_SKIP = new Set(['sel', 'bad', 'mute', 'beslis', 'pts', 'odds', 'lag', 'err', 'save', 'fs', 'hud']);   // bedieningsfeedback: geen nieuws
const LOG_KEEP = /oorlog|vrede|wapenstilstand|capitul|verdrag|coalitie|landen in|luchtlanding|raket|sabotage|blitz|mobilisatie|bunker|bondgeno|doorgang|lend-lease|geschonken|kern/i;
const LOG_CAT = {dip:['Oorlog en vrede', 'oorlog'], front:['Front', 'zwaard'], prod:['Productie', 'fab'], info:['Overig', 'info']};
// grote gebeurtenissen: een banier midden in beeld in plaats van een gewone melding
const BIG = [
  [/verklaart jou de oorlog|sluit zich aan tegen jou|^Je bent in oorlog met/, 'Oorlog', 'war'],
  [/^(Coalitie tegen jou|De coalitie valt aan)|vormen een coalitie tegen jou$/, 'Coalitie', 'war'],
  [/capituleert: beslis/, 'Overgave', 'good'],
  [/^(Vrede getekend|Vrede met|Witte vrede|Wapenstilstand met)/, 'Vrede', 'good'],
  [/is volledig veroverd door jou/, 'Veroverd', 'good'],
  [/^Je capituleert/, 'Capitulatie', 'war'],
  [/^Onderscheiding:/, 'Onderscheiding', 'good'],
  [/^Doel behaald:/, 'Doel behaald', 'good']
];
function logCat(msg, key){
  if(key && /^(cap|lost|kia|airloss|rebase|ls)/.test(key) && key !== 'cap-me') return 'front';
  if(/geïntegreerd|gereed|ontwikkeld/i.test(msg)) return 'prod';
  if(/oorlog|vrede|wapenstilstand|capitul|coalitie|rechtvaardigt|verdrag|veroverd|overgave/i.test(msg)) return 'dip';
  if((key && /^(nuke|nkw)/.test(key)) || /werpt een kernbom|kernaanval|sabotage|raket/i.test(msg)) return 'front';   // vóór 'fabriek': de schade aan de industrie maakt er geen productienieuws van
  if(/fabriek/i.test(msg)) return 'prod';
  if(/ingenomen|verloren|gesneuveld|omsingeld|neergeschoten|landing|landen in|bunkerlinie|generaal|troepen|afgesneden|noodtoestand|raket|sabotage/i.test(msg)) return 'front';
  return 'info';
}
// waar gaat de melding over? Bij oorlog en vrede het eerst genoemde (andere) land, anders de eerst genoemde provincie: daar springt het logboek heen
function logRef(msg, cat){
  const at = (n, min) => { if(n.length < min) return -1; const i = msg.indexOf(n); if(i < 0) return -1; const a = msg[i - 1], z = msg[i + n.length]; return (a && /\p{L}/u.test(a)) || (z && /\p{L}/u.test(z)) ? -1 : i; };
  let bp = null, pi = 1e9, pl = 0, bc = null, ci = 1e9, cl = 0;
  for(const p of PIDS){ const n = plek(p), i = at(n, 4); if(i >= 0 && (i < pi || (i === pi && n.length > pl))){ bp = p; pi = i; pl = n.length; } }
  for(const c of CIDS){ if(c === G.player) continue; const n = CN[c].name, i = at(n, 3); if(i >= 0 && (i < ci || (i === ci && n.length > cl))){ bc = c; ci = i; cl = n.length; } }
  if(bp && (!bc || cat !== 'dip')) return {p:bp};
  return bc ? {c:bc} : {};
}
let newsSig = '';
function logAdd(msg, kind, key){
  if(!G || !msg) return false;
  const big = BIG.find(b => b[0].test(msg));
  if(NET.rol === 'gast'){ if(big && SET.banner === true && fxjBigOk(big[1])){ showBanner(big[1], msg, kind || big[2]); return true; } return false; }   // het logboek komt van de gastheer
  const byUser = !!window.event;   // melding als direct gevolg van een klik of toets (geen spelgebeurtenis uit de simulatie)
  const skip = (key && LOG_SKIP.has(key)) || (byUser && !big && kind !== 'war' && !LOG_KEEP.test(msg));
  if(!skip){
    const L = G.log ||= [], d = Math.floor(G.day), last = L[L.length - 1];
    if(key && last && last.y === key && d - last.d <= 3 && (last.m === msg || (key === 'cap' && /^\d/.test(msg)))){ last.m = msg; last.d = d; }   // alleen een echte teller ("3 provincies ingenomen") of dezelfde tekst werkt de vorige regel bij; een andere melding met dezelfde sleutel krijgt een eigen regel (met haar eigen sprongdoel)
    else {
      const e = {d, k:kind || '', t:logCat(msg, key), m:msg}, r = logRef(msg, e.t);
      if(key) e.y = key;
      if(r.p) e.p = r.p; else if(r.c) e.c = r.c;
      L.push(e); if(L.length > LOG_MAX) L.splice(0, L.length - LOG_MAX);
      G.logN = (G.logN || 0) + 1;
    }
    newsSig = null;
  }
  if(big && SET.banner === true && fxjBigOk(big[1])){ showBanner(big[1], msg, kind || big[2]); return true; }
  return false;
}
function jumpTo(p){ const [x, y] = P[p].a, m = Math.max(60, 420 / KM); fitBox(x - m, y - m, x + m, y + m, 1); }
function logJump(e){
  if(e.p && P[e.p]){ jumpTo(e.p); if(G && !G.over && !UI.target){ clearSel(); UI.info = e.p; UI.confirm = null; } }
  else if(e.c && CN[e.c]){ if(G && owned(e.c).length) fitCountry(e.c); else jumpTo(CN[e.c].cap); }
  else return;
  if(cw() < 900) UI.sheet = null;   // op een smal scherm ligt het paneel over de kaart
  stripSig = null;
}
const logRowH = (e, i, same) => '<button class="lrow ' + (e.k || '') + (e.p || e.c ? ' go' : '') + '" data-li="' + i + '"' + (e.p || e.c ? ' title="Toon op de kaart"' : ' tabindex="-1"') + '><i' + (same ? ' class="same"' : '') + '>dag ' + e.d + '</i>'
  + ic((LOG_CAT[e.t] || LOG_CAT.info)[1]) + '<span>' + esc(e.m) + '</span>' + (e.p || e.c ? '<em>' + ic('doel') + '</em>' : '<em></em>') + '</button>';
function renderNews(){
  const L = G.log || [], e = L[L.length - 1], el = $('news');
  const h = e ? ic((LOG_CAT[e.t] || LOG_CAT.info)[1]) + '<i>dag ' + e.d + '</i><span>' + esc(e.m) + '</span>' : '<i>Logboek</i><span>Nog geen nieuws van het front</span>';
  if(h === newsSig || drukt(el)) return;
  const fresh = newsSig !== '' && !!e;
  newsSig = h; el.innerHTML = h; el.className = (e ? e.k : '') + (fresh ? ' fresh' : '');
  el.title = 'Laatste melding · klik voor het logboek (L)';
}
let bannerT = 0;
function showBanner(head, msg, kind){ fxjMoment(head, msg, kind); }   // groot moment in plaats van de oude banier (blok effecten en spelgevoel)
function hideBanner(){ fxjMClear(); const el = $('banner'); clearTimeout(bannerT); el.classList.remove('on'); el.hidden = true; }
$('banner').addEventListener('click', () => { const L = G && G.log, e = L && L[L.length - 1]; hideBanner(); if(e){ logJump(e); renderAll(); } });

/* ---- trend in de topbalk: steekproeven om de 5 dagen, het pijltje vergelijkt met ruim een maand geleden ---- */
let TREND = [];   // [dag, productie, divisies, steun, provincies]
function trendTick(){
  const me = G.player, d = Math.floor(G.day), last = TREND[TREND.length - 1];
  if(last && d < last[0]) TREND = [];
  else if(last && d - last[0] < 5) return;
  TREND.push([d, nat(me).ppd, UCNT[me] || 0, nat(me).ws, owned(me).length]); if(TREND.length > 9) TREND.shift();
}
function trendH(i, v, eps){ const s = TREND[0]; if(!s || !G || G.day - s[0] < 10) return ''; const dv = v - s[i]; return Math.abs(dv) < eps ? '' : '<i class="tr ' + (dv > 0 ? 'up' : 'dn') + '">' + (dv > 0 ? '▲' : '▼') + '</i>'; }

/* ---- waarschuwingen (rechtsboven onder de wachtrij) en legergroepen ---- */
function alertsOf(){
  const me = G.player, n = nat(me), out = olKnop();
  const D = dreiging(); if(D.l.length) out.push({ic:'verbond', cls:'war', n:D.go != null ? D.go : null, dots:D.l.map(colorOf), c:D.l[0], t:vbTip(D) + '\nKlik: toon het eerste land'});
  for(const [x, d] of D.los) out.push({ic:'oorlog', cls:'war', n:d || null, dot:colorOf(x), c:x, t:cname(x) + ' bereidt een oorlog tegen je voor' + (d ? ' (nog ' + d + ' dagen)' : '') + '\nKlik: toon het land'});
  for(const x in G.wg || {}) if(G.wg[x] >= G.day && CN[x] && alive(x) && !atWar(me, x)) out.push({ic:'vrede', cls:'ok', dot:colorOf(x), c:x, t:'Oorlogsdoel tegen ' + cname(x) + ' is klaar: nog ' + Math.ceil(G.wg[x] - G.day) + ' dagen geldig\nKlik: toon het land'});
  const mM = meterOf(me); if(mM >= 0.5) out.push({ic:'vlag', cls:'war', go:'info', t:'Je overgavemeter staat op ' + pct(mM) + '%: bij 100% moet je capituleren of doorvechten'});
  const oos = (UBY[me] || []).filter(u => SUP[u.loc] === 0);
  if(oos.length) out.push({ic:'prov', cls:'warn', n:oos.length, ids:oos.map(u => u.id), t:oos.length + (oos.length === 1 ? ' divisie is' : ' divisies zijn') + ' afgesneden van de aanvoer: ze vechten op 65% en slijten\nKlik: selecteer ze'});
  let crowd = 0, cp = null; for(const p in G.over2 || {}) if(G.over2[p] && G.ctrl[p] === me){ crowd++; cp ||= p; }
  if(crowd) out.push({ic:'leger', cls:'warn', n:crowd, p:cp, t:'Te veel troepen in ' + crowd + (crowd === 1 ? ' provincie' : ' provincies') + ': meer dan de aanvoer aankan, ze slijten en herstellen niet\nKlik: toon de provincie'});
  if(!stratOn() && n.q.some(q => q.wait)) out.push({ic:'fab', cls:'warn', go:'prod', t:'De productie wacht: legerlimiet of luchtmachtlimiet bereikt, of geen bouwplek vrij'});
  if(n.cp >= 95) out.push({ic:'bevel', cls:'ok', go:'spec', t:'Bevelpunten vol: gebruik een speciale actie (A)'});
  if(stratOn()) out.push(...stratAlerts());
  return out;
}
let alSig = '';
function renderAlerts(){
  const host = $('alerts');
  if(!G || G.over){ if(alSig !== ''){ alSig = ''; host.innerHTML = ''; } return; }
  const al = alertsOf(), gr = G.groups || {};
  let h = al.map((a, i) => '<button class="al ' + a.cls + '" data-al="' + i + '" data-tip="' + esc(a.t) + '" aria-label="' + esc(a.t.split('\n')[0]) + '">' + ic(a.ic) + (a.n ? '<b>' + a.n + '</b>' : '') + (a.dots ? '<span class="aldots">' + a.dots.slice(0, 4).map(k => '<span class="cdot" style="background:' + k + '"></span>').join('') + '</span>' : a.dot ? '<span class="cdot" style="background:' + a.dot + '"></span>' : '') + '</button>').join('');
  for(let k = 1; k <= 9; k++){
    if(!gr[k]) continue;
    const ids = gr[k].filter(id => unitById(id));
    if(!ids.length){ delete gr[k]; continue; }
    if(ids.length !== gr[k].length) gr[k] = ids;
    const on = ids.length === UI.sel.size && ids.every(id => UI.sel.has(id));
    h += '<button class="al grp' + (on ? ' on' : '') + '" data-grp="' + k + '" data-tip="Legergroep ' + k + ': ' + ids.length + (ids.length === 1 ? ' divisie' : ' divisies') + '\nKlik = selecteren, nogmaals = ernaartoe · Alt+' + k + '" aria-label="Legergroep ' + k + '"><i>' + k + '</i><b>' + ids.length + '</b></button>';
  }
  if(h !== alSig && drukt(host)) return;   // UI.alerts hoort bij de knoppen die er staan
  UI.alerts = al; if(h === alSig) return;
  alSig = h; vulIn(host, h);
}
$('alerts').addEventListener('click', e => {
  if(!G || G.over) return;
  const g = e.target.closest('[data-grp]'), b = e.target.closest('[data-al]');
  if(g){ groupPick(+g.dataset.grp); return; }
  const a = b && (UI.alerts || [])[+b.dataset.al]; if(!a) return;
  sfx('tap'); if(stratOn() && !a.cmd && !a.go) opKaart();
  if(a.cmd){ cmdDo(a.cmd); sheetSig = ''; AB.psig = ''; }
  else if(a.go){ UI.sheet = a.go; sheetSig = ''; }
  else if(a.ids){ UI.sel = new Set(a.ids.filter(id => unitById(id))); UI.selAir = new Set(); UI.info = null; UI.target = null; fitSel(); }
  else if(a.p){ jumpTo(a.p); clearSel(); UI.info = a.p; UI.confirm = null; }
  else if(a.c){ fitCountry(a.c); const p = owned(a.c).includes(CN[a.c].cap) ? CN[a.c].cap : owned(a.c)[0]; if(p){ clearSel(); UI.info = p; UI.confirm = null; } }
  stripSig = null; renderAll();
});
function groupSave(k){
  const ids = [...UI.sel].filter(id => unitById(id)); if(!ids.length) return;
  (G.groups ||= {})[k] = ids; alSig = null; stripSig = null; sfx('order');
  toast('Legergroep ' + k + ' opgeslagen: ' + ids.length + (ids.length === 1 ? ' divisie' : ' divisies') + (isTouch ? '' : ' · Alt+' + k + ' selecteert haar weer'), 'good', 'hud');
  renderAll();
}
function groupPick(k){
  const us = ((G.groups || {})[k] || []).map(unitById).filter(u => u && u.c === G.player);
  if(!us.length){ toast('Legergroep ' + k + ' is leeg: selecteer troepen en druk Shift+' + k, '', 'hud'); return; }
  const same = us.length === UI.sel.size && us.every(u => UI.sel.has(u.id));
  UI.sel = new Set(us.map(u => u.id)); UI.selAir = new Set(); UI.info = null; UI.target = null;
  if(same) fitSel();
  sfx('tap'); stripSig = null; renderAll();
}
function fitSel(){
  const us = [...UI.sel].map(unitById).filter(Boolean); if(!us.length) return;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for(const u of us){ const [x, y] = P[u.loc].a; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const m = Math.max(60, 340 / KM); fitBox(x0 - m, y0 - m, x1 + m, y1 + m, 1.05);
}

/* ---- legerpaneel: de selectie per divisiesoort (aantal, sterkte, toestand) met alle bevelen ---- */
const disbOk = us => !!(UI.disb && us.length && UI.disb.n === us.length && UI.disb.id === us[0].id && performance.now() - UI.disb.t < 5000);
function armyPanelH(){
  const me = G.player, n = nat(me), us = [...UI.sel].map(unitById).filter(u => u && u.c === me);
  if(!us.length){ UI.sel = new Set(); return ''; }
  const cnt = {}, hpT = {}, st = {}, locs = new Set();
  let hp = 0, atk = 0, def = 0, nMove = 0, nAtt = 0, nDug = 0, nOos = 0, nMan = 0, dest = null, oneDest = true;
  for(const u of us){
    cnt[u.t] = (cnt[u.t] || 0) + 1; hpT[u.t] = (hpT[u.t] || 0) + u.hp; hp += u.hp; locs.add(u.loc);
    const s = st[u.t] ||= {att:0, mov:0, dug:0, oos:0};
    if(u.att){ s.att++; nAtt++; }
    else if(u.path.length){ s.mov++; nMove++; const d = u.path[u.path.length - 1]; if(dest == null) dest = d; else if(dest !== d) oneDest = false; }
    else if((u.ent || 0) >= 6){ s.dug++; nDug++; }
    if(SUP[u.loc] === 0){ s.oos++; nOos++; }
    if(u.man) nMan++;
    atk += atkPlain(u); def += defPlain(u, u.loc);
  }
  hp = Math.round(hp / us.length);
  const types = UTYPES.filter(t => cnt[t]), multi = types.length > 1, moving = nMove + nAtt > 0;
  const paras = us.filter(u => u.t === 'para'), paraReady = paras.filter(u => !u.att && !u.path.length && (u.dropCd || 0) <= G.day);
  const where = locs.size === 1 ? esc(plek([...locs][0])) : locs.size + ' provincies';
  const gk = Object.keys(G.groups || {}).find(k => { const g = G.groups[k]; return g.length === us.length && g.every(id => UI.sel.has(id)); });
  const mcl = v => v > 60 ? 'ok' : v > 30 ? 'warn' : 'hot';
  const chip = (cls, icon, v, tip) => '<span class="chip2' + (cls ? ' ' + cls : '') + '" title="' + tip + '">' + ic(icon) + v + '</span>';
  const kb = k => '<kbd>' + k + '</kbd>';
  let h = '<div class="aph"><span class="apt">' + ic('leger') + '<b>' + (gk ? 'Legergroep ' + gk : 'Selectie') + '</b><em>' + us.length + (us.length === 1 ? ' divisie' : ' divisies') + ' · ' + where + '</em></span>'
    + '<span class="aps" title="Gemiddelde sterkte van de selectie">' + meter(hp, 100, mcl(hp)) + '<b>' + hp + '%</b></span>'
    + '<span class="aps" title="Aanvalskracht van de selectie">' + ic('zwaard') + '<b>' + NF.format(Math.round(atk)) + '</b></span>'
    + '<span class="aps" title="Verdedigingskracht op de huidige plek (met ingraven en bunkers)">' + ic('schild') + '<b>' + NF.format(Math.round(def)) + '</b></span>'
    + '<button class="xclose" data-act="clear" aria-label="Deselecteren" title="Deselecteren (Esc)">×</button></div><div class="apl">';
  for(const t of types){
    const s = st[t], thp = Math.round(hpT[t] / cnt[t]), nm = BAT[t].name;
    h += '<div class="apr"><button class="apu" data-act="only:' + t + '"' + (multi ? ' title="Alleen ' + nm.toLowerCase() + ' selecteren"' : ' disabled') + '>' + ic(t) + '<span>' + nm + '</span><b>' + cnt[t] + '</b></button>'
      + '<span class="apm" title="Sterkte ' + thp + '%">' + meter(thp, 100, mcl(thp)) + '</span><span class="aps2">'
      + (s.att ? chip('hot', 'zwaard', s.att, 'In de aanval') : '') + (s.mov ? chip('', 'pijl', s.mov, 'Onderweg') : '')
      + (s.dug ? chip('good', 'bunker', s.dug, 'Ingegraven: extra verdediging') : '') + (s.oos ? chip('oos', 'prov', s.oos, 'Afgesneden van de aanvoer: vecht op 65% en slijt') : '')
      + (!s.att && !s.mov && !s.dug && !s.oos ? '<span class="mut">paraat</span>' : '') + '</span>'
      + (multi ? '<button class="apx" data-act="tt:' + t + '" title="' + nm + ' uit de selectie halen" aria-label="' + nm + ' uit de selectie halen">×</button>' : '<span></span>') + '</div>';
  }
  const stat = [];
  if(nAtt) stat.push('<span class="warc">' + nAtt + ' in de aanval</span>');
  if(nMove) stat.push(nMove + ' onderweg' + (oneDest && dest ? ' naar ' + esc(plek(dest)) : ''));
  if(nDug) stat.push(nDug + ' ingegraven');
  if(nOos) stat.push('<span class="oosc" style="margin:0">' + nOos + ' afgesneden</span>');
  { const nHold = us.filter(u => u.hold).length; if(nHold) stat.push(nHold + (nHold === 1 ? ' houdt positie' : ' houden positie')); }
  if(n.auto) stat.push(nMan ? nMan + ' op jouw bevel' : 'onder de generaal');
  h += '</div><div class="apst">' + (UI.hintN < 4 ? '<span class="hint2">' + ic('zwaard') + (isTouch ? 'Tik of sleep naar een doel' : 'Klik, rechtsklik of sleep naar een doel') + '</span>' : '') + '<span>' + (stat.join(' · ') || 'Paraat: wacht op je bevel') + '</span></div><div class="acts apb">';
  h += '<button class="btn sm" data-act="halt"' + (moving ? '' : ' disabled') + ' title="Halt: stop en houd deze positie. Wie stilstaat graaft zich in (tot +20% verdediging)">' + ic('stop') + 'Halt' + kb('H') + '</button>';
  h += '<button class="btn sm" data-act="front" title="Verdeel deze troepen over je frontprovincies">' + ic('schild') + 'Front' + kb('F') + '</button>';
  if(n.auto) h += '<button class="btn sm' + (us.length && us.every(u => u.hold) ? ' on' : '') + '" data-act="hold" title="Positie houden: deze divisies blijven hier staan, ook met de generaal aan, tot je ze een nieuw bevel geeft of teruggeeft aan de generaal">' + ic('schild') + 'Positie</button>';
  if(n.auto && (nMan || us.some(u => u.hold))) h += '<button class="btn sm" data-act="toai" title="Laat de auto-generaal deze troepen weer besturen">' + ic('gen') + 'Generaal' + kb('G') + '</button>';
  if(paras.length){
    const cd = paras.reduce((m, u) => Math.max(m, (u.dropCd || 0) - G.day), 0), war = enemiesOf(me).length;
    h += paraReady.length && war ? '<button class="btn sm pri" data-act="drop" title="Luchtlanding: kies daarna een gemarkeerde provincie">' + ic('para') + 'Landing</button>'
      : '<button class="btn sm" disabled title="' + (!war ? 'Luchtlanding kan alleen in oorlog' : 'Weer klaar over ' + Math.ceil(cd) + ' dagen') + '">' + ic('para') + (!war ? 'Landing' : Math.ceil(cd) + ' d') + '</button>';
  }
  h += '<button class="btn sm" data-act="split"' + (us.length > 1 ? '' : ' disabled') + ' title="Splits: de helft van elke soort blijft geselecteerd">' + ic('deel') + 'Splits</button>';
  h += '<button class="btn sm" data-act="center" title="Kaart naar de selectie">' + ic('doel') + 'Toon' + kb('C') + '</button>';
  if(stratOn()) h += '<span class="aolbl">' + ic('leger') + 'In leger</span>' + G.armies.slice(0, 6).map(a => '<button class="btn sm aob" data-act="sto:' + a.id + '" style="--ac:' + a.col + '" title="Zet deze divisies in ' + esc(a.nm) + '"><i class="abno">' + legNr(a) + '</i></button>').join('') + '<button class="btn sm" data-act="snew" title="Nieuw leger van deze divisies, met een eigen generaal">+ Leger</button>';
  else h += '<button class="btn sm" data-act="selview" title="Selecteer al je divisies die nu in beeld zijn">' + ic('oog') + 'In beeld' + kb('V') + '</button>';
  if(!stratOn()) h += '<button class="btn sm" data-act="grp"' + (gk ? ' disabled' : '') + ' title="Sla deze selectie op als legergroep (Shift+1…9). Alt+cijfer of de knop rechtsboven selecteert haar weer">' + ic('leger') + (gk ? 'Groep ' + gk : 'Groep +') + '</button>';
  h += '<button class="btn sm' + (disbOk(us) ? ' war' : '') + '" data-act="disband" title="Ontbinden: deze divisies verdwijnen voorgoed en maken ruimte onder je legerlimiet">' + ic('prul') + (disbOk(us) ? 'Bevestig: ' + us.length + ' weg' : 'Ontbind') + '</button>';
  return h + '</div>';
}
// de nieuwe bevelen van het legerpaneel; geeft false terug voor wat de contextstrook zelf al afhandelt (halt, front, generaal, landing)
function armyAct(a){
  if(!G || G.over || !a) return false;
  const me = G.player, us = [...UI.sel].map(unitById).filter(u => u && u.c === me);
  if(a.startsWith('only:')){ const ids = us.filter(u => u.t === a.slice(5)).map(u => u.id); if(ids.length) UI.sel = new Set(ids); return true; }
  if(a === 'split'){
    const s = us.slice().sort((x, y) => UTYPES.indexOf(x.t) - UTYPES.indexOf(y.t) || y.hp - x.hp || x.id - y.id);
    if(s.length > 1) UI.sel = new Set(s.filter((_, i) => i % 2 === 0).map(u => u.id));
    return true;
  }
  if(a === 'hold'){ const on = !us.every(u => u.hold); for(const u of us){ if(u.air) continue; u.hold = on; if(on){ u.path = []; u.att = null; u.prog = 0; u.g = null; u.man = false; } } toast(on ? 'Positie houden: de generaal laat deze divisies staan' : 'Deze divisies vallen weer onder de generaal', 'good', 'hud'); return true; }
  if(a === 'center'){ fitSel(); return true; }
  if(a === 'selview'){
    const ids = []; for(const g of Object.values(GROUPS)) if(g.c === me && g.sx >= 0 && g.sx <= cw() && g.sy >= 0 && g.sy <= chh()) ids.push(...g.ids);
    if(ids.length){ UI.sel = new Set(ids); UI.selAir = new Set(); UI.info = null; UI.target = null; toast(ids.length + (ids.length === 1 ? ' divisie' : ' divisies') + ' in beeld geselecteerd', 'good', 'sel'); }
    else toast('Geen eigen divisies in beeld', '', 'hud');
    return true;
  }
  if(a === 'grp'){ const gr = G.groups ||= {}; let k = 1; while(k < 9 && gr[k] && gr[k].some(id => unitById(id))) k++; groupSave(k); return true; }
  if(a === 'disband'){
    if(disbOk(us)){
      let n = act('weg', us.map(u => u.id)); if(n === 'net') n = us.length; clearSel(); UI.disb = null; overDirty = true;   // 'net': als gast online, de gastheer voert het zo uit
      toast(n + (n === 1 ? ' divisie ontbonden' : ' divisies ontbonden'), '', 'hud');
    } else if(us.length) UI.disb = {n:us.length, id:us[0].id, t:performance.now()};
    return true;
  }
  return false;
}

/* ---- instellingen (gedeeld door het hoofdmenu en het menu in het spel) en het sneltoetsenoverzicht ---- */
function applyUiScale(){
  const v = SET.ui || 1;
  document.documentElement.style.fontSize = v === 1 ? '' : 'calc(' + v + ' * clamp(13px, calc(0.55vmin + 8.2px), 22px))';
  measure(); baseDirty = true; overDirty = true;
}
function settingsH(){
  const sc = SET.ui || 1, chk = (attr, k, on, l, tip) => '<label' + (tip ? ' title="' + tip + '"' : '') + '><input type="checkbox" ' + attr + '="' + k + '"' + (on ? ' checked' : '') + '> ' + l + '</label>';
  return '<div class="setrow">' + chk('data-set', 'sound', SET.sound, 'Geluid') + chk('data-set', 'music', SET.music, 'Muziek')
    + '<label class="vol">' + ic('steun') + '<input type="range" min="0" max="1" step="0.05" value="' + SET.vol + '" data-set="vol" aria-label="Volume"></label>'
    + chk('data-set', 'cb', SET.cb, 'Kleurenblind', 'Dikke grenzen en patronen op de kaart')
    + chk('data-set2', 'land', SET.land !== false, 'Landschap', 'Akkers, bossen en bergen als je inzoomt')
    + chk('data-set2', 'o3', SET.o3 !== false, '3D-figuren', 'Steden, troepen en schepen als figuren op de kaart')
    + chk('data-set2', 'nato', SET.nato !== false, 'NAVO-tekens', 'Kaders met een kruis in plaats van plaatjes, zoals op een stafkaart')
    + chk('data-set2', 'fx', SET.fx !== false, 'Effecten', 'Rijden, vechten en explosies op de kaart, confetti en schudden')
    + chk('data-set2', 'fxmore', SET.fxmore === true, 'Extra effecten', 'Ook bij andere landen: golven, rook en sporen. Kost meer rekenkracht.')
    + chk('data-set2', 'banner', SET.banner === true, 'Grote meldingen', 'Midden in beeld bij oorlog en verovering')
    + chk('data-set2', 'tips', SET.tips !== false, 'Uitleg', 'Tekstballon bij aanwijzen of vasthouden')
    + '</div><div class="gord"><span class="gl">Interface</span><span class="gsegs">' + [[0.9, 'Klein'], [1, 'Normaal'], [1.12, 'Groot']].map(([v, l]) => '<button class="gseg' + (sc === v ? ' on' : '') + '" data-ui="' + v + '">' + l + '</button>').join('') + '</span></div>' + ezSetH()   // + speelstijl Eenvoudig / Volledig
    + '<p class="help bron">Kaart: <a href="https://www.naturalearthdata.com" target="_blank" rel="noopener">Natural Earth</a> · steden: <a href="https://www.geonames.org" target="_blank" rel="noopener">GeoNames</a> (CC BY 4.0)</p>';   // de licentie van GeoNames vraagt om de naam
}
// wijzigingen in de instellingen; all = ook de bestaande sleutels (in het paneel doet de eigen luisteraar van het vel die al)
function setChange(i, all){
  if(i.dataset.set2){ SET[i.dataset.set2] = i.checked; saveSettings(); if(SET.tips === false) $('tip2').hidden = true; if(i.dataset.set2 === 'nato' || i.dataset.set2 === 'o3' || i.dataset.set2 === 'land'){ overDirty = true; baseDirty = true; sheetSig = ''; stripSig = null; } return true; }
  const k = i.dataset.set; if(!k || !all) return false;
  if(k === 'sound'){ setSound(i.checked); if(i.checked){ audioInit(); sfx('tap'); } }
  else if(k === 'music'){ audioInit(); setMusic(i.checked); }
  else if(k === 'vol'){ audioInit(); setVol(+i.value); sfx('tap'); }
  else if(k === 'cb'){ SET.cb = i.checked; saveSettings(); allFills(); baseDirty = true; }
  return true;
}
const KEYS = [
  ['Spatie', 'Pauze / verder'], ['1 – 4', 'Snelheid kiezen'], ['+ / −', 'Sneller / langzamer'],
  ['P', 'Productie'], ['A', 'Speciale acties'], ['D', 'Diplomatie'], ['O', 'Overzicht'], ['L', 'Logboek'],
  ['Esc', 'Annuleren, paneel sluiten, deselecteren; anders het menu'],
  ['Home', 'Naar je eigen land'], ['Pijltjes', 'Kaart schuiven'], ['Scrollwiel', 'In- en uitzoomen'], ['Tab', 'Volgend gevecht of frontstuk (Shift = vorige)'],
  ['Klik', 'Stapel of provincie kiezen'], ['Rechtsklik', 'Bevel: ga naar of val aan'], ['Shift+klik', 'Stapel toevoegen aan de selectie'], ['Shift+slepen', 'Kader selecteren'],
  ['Shift+1 … 9', 'Selectie opslaan als legergroep (Ctrl kan ook)'], ['Alt+1 … 9', 'Legergroep selecteren, nogmaals = ernaartoe'],
  ['H', 'Selectie: halt'], ['F', 'Selectie: verdeel over het front'], ['G', 'Selectie: terug naar de generaal'], ['C', 'Kaart naar de selectie'], ['V', 'Selecteer alles in beeld'],
  ['5 – 9', 'Kaartmodus: politiek, terrein, aanvoer, diplomatie, industrie'], ['M', 'Geluid aan / uit'], ['?', 'Dit overzicht']
];
const KEYS_CMD = [
  ['Spatie', 'Pauze / verder'], ['1 – 4', 'Snelheid'], ['Shift+1 … 9', 'Leger kiezen'], ['Klik op vijand', 'Gekozen leger valt aan'], ['Slepen', 'Leger naar een doel (rechtsklik kan ook)'],
  ['T', 'Leger: aanval, kies het doel'], ['Enter', 'Leger: aanval nu starten'], ['F', 'Leger: verdedigen'], ['G', 'Leger: vrij, de generaal beslist'], ['H', 'Leger: stop'], ['C', 'Kaart naar het leger'], ['N', 'Volgend gevecht'],
  ['P', 'Troepen'], ['B', 'Opbouw'], ['A', 'Acties'], ['D', 'Wereld'], ['O', 'Overzicht'], ['L', 'Logboek'],
  ['Home', 'Naar je eigen land'], ['Pijltjes', 'Kaart schuiven'], ['5 – 9', 'Kaartmodus'], ['M', 'Geluid aan / uit'], ['Esc', 'Sluiten, of het menu'], ['?', 'Dit overzicht']
];
const isCmd = () => !SET.easy && SET.strat;   // speelstijl Commandant, ook als er nog geen spel loopt
const keysH = () => '<div class="kcols">' + [0, 1].map(col => '<div class="khelp">' + (isCmd() ? KEYS_CMD : KEYS).filter(k => k[0] !== 'D' || document.querySelector('[data-sheet="dip"]')).filter((_, i, a) => (i < Math.ceil(a.length / 2)) === (col === 0)).map(([k, t]) => '<kbd>' + k + '</kbd><span>' + t + '</span>').join('') + '</div>').join('') + '</div>';
function renderKeys(){
  const el = $('keys');
  if(!UI.keys){ el.hidden = true; el.innerHTML = ''; return; }
  const how = UI.keys === 'how', X = '<button class="xclose" data-k="x" aria-label="Sluiten">×</button>';
  el.innerHTML = '<div class="kpanel glass' + (how ? ' how' : '') + '">' + phead(how ? 'info' : 'toets', how ? 'Uitleg' : 'Sneltoetsen', X) + (how ? howH() + (isTouch ? '' : '<div class="foot"><button type="button" class="btn" data-k="keys">' + ic('toets') + 'Sneltoetsen</button></div>') : keysH()) + '</div>';
  el.hidden = false;
}
$('keys').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if(e.target === $('keys') || b){ sfx('tap'); UI.keys = !!b && b.dataset.k === 'keys'; renderKeys(); } });
function fullScreen(){ try{ if(document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); }catch(e){} }

/* ---- eigen vellen in het paneel: logboek en menu ---- */
let hudK = null;
function hudSheet(el){
  const k = UI.sheet; if(k !== 'log' && k !== 'set'){ hudK = null; return false; }
  const X = '<button class="xclose" data-tab="" aria-label="Sluiten">×</button>', kop = (i, t) => stratOn() ? headH(i, t) : phead(i, t, X);
  let h;
  if(k === 'log'){
    const L = G.log || [], f = UI.logF || 'all', cnt = {all:L.length}; for(const e of L) cnt[e.t] = (cnt[e.t] || 0) + 1;
    h = kop('boek', 'Logboek') + '<div class="gsegs logf">' + [['all', 'Alles']].concat(Object.keys(LOG_CAT).map(c => [c, LOG_CAT[c][0]])).map(([c, l]) => '<button class="gseg' + (f === c ? ' on' : '') + '" data-lf="' + c + '">' + l + '<i>' + (cnt[c] || 0) + '</i></button>').join('') + '</div>';
    const rows = []; let pd = -1;
    for(let i = L.length - 1; i >= 0 && rows.length < 120; i--){ const e = L[i]; if(f !== 'all' && e.t !== f) continue; rows.push(logRowH(e, i, e.d === pd)); pd = e.d; }
    h += rows.length ? '<div class="logl">' + rows.join('') + '</div>' : '<div class="blk empty">' + ic('boek') + '<span>' + (L.length ? 'Geen meldingen van deze soort.' : 'Nog niets te melden. Oorlog en vrede, veroveringen, verliezen en productie komen hier te staan.') + '</span></div>';
    h += '<div class="foot" style="align-items:center"><span class="mut" style="font-size:.78rem;flex:1 1 12rem">Klik een regel om er op de kaart heen te gaan.</span>' + (L.length ? '<button class="btn sm" data-h="logclr">' + ic('prul') + 'Wissen</button>' : '') + '</div>';
  } else {
    const hb = (a, icon, t, cls) => '<button class="btn' + (cls ? ' ' + cls : '') + '" data-h="' + a + '">' + ic(icon) + t + '</button>';
    h = kop('wiel', 'Menu') + '<div class="mgrid">'
      + hb('resume', 'speel', 'Verder') + (stratOn() ? hb('ol', 'duo', 'Samen spelen', NET.rol ? 'pri' : '') : '') + (NET.rol === 'gast' ? '' : hb('save', 'schijf', 'Opslaan') + hb('export', 'pijl', 'Als bestand'))
      + hb('keys', 'toets', 'Toetsen') + hb('intro', 'info', 'Uitleg')
      + hb('home', 'huis', 'Mijn land') + hb('full', 'scherm', 'Schermvullend')
      + (NET.rol === 'gast' ? '' : UI.confirm === 'new' ? hb('new', 'vlag', NET.rol ? 'Zeker? Je vriend valt weg' : 'Zeker?', 'war') : hb('new', 'vlag', 'Nieuw spel'))
      + (UI.confirm === 'menu' ? hb('menu', 'deur', NET.rol === 'gast' ? 'Zeker?' : NET.rol ? 'Zeker? Je vriend valt weg' : 'Zeker? Spel is weg', 'war') : hb('menu', 'deur', 'Hoofdmenu')) + '</div>'
      + (saveFailed ? '<p class="help warc" style="margin:.2rem 0 0">Opslaan lukt niet (opslag vol of geblokkeerd in privémodus). Ga je naar het hoofdmenu of sluit je dit venster, dan is dit spel weg.</p>'
        : '<p class="help" style="margin:.2rem 0 0">' + (NET.rol === 'gast' ? 'Het spel wordt bij ' + esc(netNaam(1)) + ' opgeslagen.' : 'Je spel wordt vanzelf opgeslagen.') + '</p>')
      + '<div class="sec">' + ic('wiel') + 'Instellingen</div>' + settingsH();
  }
  if(h === sheetSig || drukt(el)) return true;
  sheetSig = h;
  const st = hudK === k ? el.scrollTop : 0;
  vulIn(el, h); fuxTitles(el); el.hidden = false; el.scrollTop = st; hudK = k;
  return true;
}
function hudAct(a){
  if(a === 'logclr'){ G.log = []; newsSig = null; }
  else if(a === 'resume'){ UI.sheet = null; } else if(a === 'ol'){ UI.sheet = 'ol'; if(!NET.rol) netKan(); }
  else if(a === 'save'){ if(autosave(true)) toast('Spel opgeslagen', 'good', 'hud'); }
  else if(a === 'export'){ exportGame(); }   // mislukt: autosave meldt het zelf, elke keer
  else if(a === 'keys'){ UI.keys = true; renderKeys(); }
  else if(a === 'intro' && stratOn()){ UI.keys = 'how'; renderKeys(); }
  else if(a === 'intro'){ UI.intro = 1; UI.sheet = null; G.paused = true; stripSig = null; }
  else if(a === 'home'){ fitCountry(G.player); if(cw() < 900) UI.sheet = null; }
  else if(a === 'full'){ fullScreen(); }
  else if(a === 'new'){ if(UI.confirm === 'new'){ UI.confirm = null; toPick(); return; } UI.confirm = 'new'; }
  else if(a === 'menu'){
    if(UI.confirm !== 'menu' && NET.rol && !G.over && (NET.rol === 'gast' || netAnder().length)){ UI.confirm = 'menu'; return; }   // je vriend speelt nog mee
    if((UI.confirm !== 'menu' || NET.rol === 'gastheer') && !G.over && !autosave(true) && UI.confirm !== 'menu'){ UI.confirm = 'menu'; return; }   // opslaan lukt niet: eerst bevestigen, anders is het spel zonder waarschuwing weg
    UI.confirm = null; UI.menuPage = 'main'; toPick(true); return;   // (al opgeslagen, dus niet via toMenu: dat zou de reservekopie overschrijven)
  }
}
$('sheet').addEventListener('click', e => {
  if(!G) return;
  const lf = e.target.closest('[data-lf]'), li = e.target.closest('[data-li]'), hb = e.target.closest('[data-h]'), ui = e.target.closest('[data-ui]');
  if(lf) UI.logF = lf.dataset.lf;
  else if(li){ const en = (G.log || [])[+li.dataset.li]; if(en) logJump(en); }
  else if(hb) hudAct(hb.dataset.h);
  else if(ui){ SET.ui = +ui.dataset.ui; saveSettings(); applyUiScale(); }
  else return;
  sheetSig = ''; renderAll();
});
$('sheet').addEventListener('change', e => { const i = e.target.closest('[data-set2]'); if(i){ setChange(i, false); sheetSig = ''; } });

/* ---- hoofdmenu: Doorgaan, Nieuw spel, Uitdaging, Records, Instellingen, Hoe werkt het ---- */
let menuSig = null, menuSave;   // menuSave: samenvatting van het opgeslagen spel (één keer lezen per bezoek aan het menu)
function saveInfo(){
  if(menuSave !== undefined) return menuSave;
  const s = readSave(), g = s && s.G;
  menuSave = g && g.v === 5 && g.player && !g.over && MAPS[s.map] ? {c:g.player, day:g.day, map:s.map, diff:g.diff, name:((CACHE[s.map] && CACHE[s.map].countries[g.player]) || {}).name || s.name || fxeNames()[s.map + ':' + g.player] || g.player.toUpperCase()} : null;
  return menuSave;
}
function bestList(){
  let b = {}; try{ b = JSON.parse(localStorage.getItem('ve_best') || '{}'); }catch(e){}
  return Object.keys(b).map(k => { const [m, c] = k.split(':'); return {m, c, s:b[k], name:m === MAPNAME && CN[c] ? CN[c].name : ((CACHE[m] && CACHE[m].countries[c]) || {}).name || fxeNames()[k] || c.toUpperCase()}; }).filter(x => MAPS[x.m] && x.s > 0).sort((x, y) => y.s - x.s);
}
const mbig = (k, pic, t, sub, cls) => '<button type="button" class="mb' + (cls ? ' ' + cls : '') + '" data-m="' + k + '">' + pic + '<span><b>' + t + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span></button>';
const mtil = (k, icon, t, tip, n, cls) => '<button type="button" class="mti' + (cls ? ' ' + cls : '') + '" data-m="' + k + '" title="' + esc(tip) + '">' + ic(icon) + '<small>' + t + '</small>' + (n ? '<em>' + n + '</em>' : '') + '</button>';
const HOW = [
  ['vlag', '<b>Win</b> door het afgesproken deel van de kaart te beheersen; er is geen tijdslimiet.'],
  ['fab', '<b>Productie</b> (P): fabrieken bouwen divisies, vliegtuigen, onderzoek en nieuwe fabrieken. Een lege wachtrij is verspilling.'],
  ['leger', '<b>Leger</b>: klik een stapel en klik, rechtsklik of sleep naar een doel. De <b>auto-generaal</b> regelt front, aanval en productie; jouw bevelen gaan voor. Bijsturen of uitzetten doe je in Overzicht.'],
  ['vloot', '<b>Vloot</b>: landen over zee kan alleen waar jij minstens de helft van de zee beheerst. Klik je vloot en dan een zee om hem te sturen; anders kiest de admiraal zelf.'],
  ['vrede', '<b>Oorlog</b>: klik een buitenlandse provincie. Rechtvaardig eerst (30 dagen) voor halve agressie, of val bij verrassing aan.'],
  ['ster', '<b>Sterren</b>: neem steden in tot de overgavemeter van de vijand vol is. Dan kies je: vredesconferentie of doorvechten.'],
  ['verbond', '<b>Coalitie</b>: groei je hard of val je vaak aan, dan sluiten bange buren zich tegen jou aaneen. Val je er één aan, dan helpen de anderen. Een verdrag met een lid haalt dat land eruit.'],
  ['bevel', '<b>Acties</b> (A): bevelpunten voor raketten, sabotage, blitz, mobilisatie en bunkers.'],
  ['boek', '<b>Logboek</b> (L): alles wat er gebeurt, per dag. Klik een regel om er op de kaart heen te gaan.']
];
const EZ_HOW = [['prov', '<b>Tik op een land</b> op de kaart: aanvallen, een verdrag of een bondgenoot.'], ['gen', '<b>Je generaal</b> stuurt het leger en laat steeds de beste zet zien. Eén tik en hij voert hem uit.'],
  ['speel', '<b>Start</b> laat de tijd lopen, Pauze zet hem stil.'], ['fab', '<b>Productie</b> loopt vanzelf. Je kunt altijd iets extra bestellen.'], ['ster', '<b>Win</b>: breid uit tot de balk bovenaan vol is.']];
const HOW_ALL = [['vrede', '<b>Oorlog</b>: rechtvaardig hem eerst (30 dagen), dan zijn je buren half zo boos.'], ['verbond', '<b>Coalitie</b>: wie hard groeit maakt buren bang. Samen vormen ze een coalitie: val je er één aan, dan helpen de anderen. Een verdrag met een lid haalt dat land eruit.']];
const howH = () => '<div class="rules">' + (SET.easy ? EZ_HOW.concat(HOW_ALL) : SET.strat ? CMD_HOW.concat(HOW_ALL) : HOW).map(([i, t]) => '<p>' + ic(i) + '<span>' + t + '</span></p>').join('') + '</div>';
function renderMenu(mode){
  const el = $('menu');
  if(mode !== 'menu'){ if(!el.hidden){ el.hidden = true; menuSig = null; menuSave = undefined; } return; }
  const pg = UI.menuPage || 'main', back = '<div class="foot"><button class="btn" data-m="main">' + ic('deur') + 'Terug</button></div>';
  const X = '<button class="xclose" data-m="main" aria-label="Terug naar het hoofdmenu" title="Terug (Esc)">×</button>';
  let h = '<div class="mhead">' + LOGO('mlg') + '<div class="mt"><b>Vesting Europa</b><span>Grand strategy · 1936</span><small class="mpromise" title="Geen aankopen. Je spel blijft op dit apparaat">Gratis · geen account · geen advertenties</small></div></div><div class="mpanel glass">';
  if(pg === 'rec'){
    const bests = bestList(), a = achGet(), got = ACH.filter(z => a[z.id]).length;
    let nd = 0; try{ nd = Object.keys(JSON.parse(localStorage.getItem('ve_daily') || '{}')).length; }catch(e){}
    h += phead('beker', 'Records', X) + '<div class="mpage"><div class="sec">' + ic('medaille') + 'Beste scores<span class="sr">' + bests.length + (bests.length === 1 ? ' land' : ' landen') + '</span></div>'
      + (bests.length ? bests.slice(0, 8).map((b, i) => '<div class="rrow"><span class="num">' + (i + 1) + '</span><span class="wn">' + esc(b.name) + ' <span class="mut">· ' + MAPS[b.m].name + '</span></span><span class="medal m-' + rankOf(b.s).split(' ')[0].toLowerCase() + '" title="' + rankOf(b.s) + '">' + ic('medaille') + '<b>' + b.s + '</b></span></div>').join('')
        : '<div class="empty">' + ic('info') + '<span>Nog geen scores. Na een overwinning of capitulatie staat je beste score per land hier.</span></div>')
      + '<div class="sec">' + ic('tijd') + 'Uitdagingen van de dag<span class="sr">' + nd + ' voltooid</span></div>'
      + '<div class="sec">' + ic('ster') + 'Onderscheidingen<span class="sr">' + got + '/' + ACH.length + '</span></div><div class="achs">'
      + ACH.map(z => '<div class="arow2' + (a[z.id] ? ' got' : '') + '">' + ic(z.ic) + '<span><b>' + z.t + '</b><small>' + z.d + (a[z.id] ? ' · ' + a[z.id] : '') + '</small></span></div>').join('') + '</div></div>' + back;
  } else if(pg === 'set'){
    h += phead('wiel', 'Instellingen', X) + settingsH() + '<div class="foot"><button class="btn" data-m="main">' + ic('deur') + 'Terug</button><button class="btn" data-m="full">' + ic('scherm') + 'Volledig scherm</button></div>';
  } else if(pg === 'how'){
    h += phead('info', 'Uitleg', X) + '<div class="stls">' + STIJL.map(([v, f, t]) => '<button type="button" class="stl plat' + (styleOf() === v ? ' on' : '') + '" data-ezmode="' + v + '">' + figH(f) + '<b>' + t + '</b></button>').join('') + '</div>' + howH()
      + '<div class="foot"><button class="btn" data-m="main">' + ic('deur') + 'Terug</button><button class="btn" data-m="keys">' + ic('toets') + 'Sneltoetsen</button></div>';
  } else if(pg === 'online'){ h += olMenuH(X, back);
  } else {
    const sv = saveInfo(), dl = dailyOf(), dd = dailyDone(), a = achGet(), got = ACH.filter(z => a[z.id]).length, bests = bestList();
    figInit();
    h += '<nav class="mbtns" aria-label="Hoofdmenu">'
      + (sv ? mbig('resume', '<span class="hflag big" style="--c:' + (sv.map === MAPNAME && CN[sv.c] ? colorOf(sv.c) : 'var(--accent)') + '"></span>', 'Doorgaan', esc(sv.name) + ' · ' + fmtDate(sv.day) + ' · ' + (DIFF[sv.diff] || DIFF[1]).name, 'pri') : '')
      + mbig('new', figH('tank'), 'Nieuw spel', '', sv ? '' : 'pri') + mbig('online', figH('wereld'), 'Online', 'Samen spelen met een code')
      + '</nav><div class="mtis">' + mtil('daily', dd ? 'check' : 'tijd', 'Uitdaging', 'Uitdaging van vandaag: ' + dl.name + ' · ' + MAPS[dl.map].name + ' · ' + DIFF[dl.diff].name + (dd ? ' · voltooid' : ''), '', dd ? 'done' : '')
      + mtil('rec', 'beker', 'Records', got + ' van ' + ACH.length + ' onderscheidingen' + (bests.length ? ' · beste score ' + bests[0].s : ''), got || '')
      + mtil('file', 'schijf', 'Laden', 'Een spel laden dat je als bestand hebt bewaard') + mtil('set', 'wiel', 'Opties', 'Geluid, muziek, weergave en speelstijl') + mtil('how', 'info', 'Uitleg', 'De regels in het kort en alle sneltoetsen') + '</div>';
  }
  h += '</div>';
  if(h === menuSig || drukt(el)) return;
  menuSig = h; el.innerHTML = h; el.hidden = false; if(pg === 'online') olVul(el);
}
async function pickDaily(){
  const dl = dailyOf();
  if(MAPNAME !== dl.map) await switchMap(dl.map);
  if(G || UI.err) return;
  UI.menuPage = 'pick'; UI.diff = dl.diff; UI.pick = dl.c; UI.dailyKey = dl.key; pickFit(dl.c); pickFitted = dl.c; stripSig = null; renderAll();
}
$('menu').addEventListener('click', async e => {
  const ui = e.target.closest('[data-ui]'), b = e.target.closest('[data-m]');
  if(ui){ sfx('tap'); SET.ui = +ui.dataset.ui; saveSettings(); applyUiScale(); menuSig = null; renderAll(); return; }
  if(!b) return;
  sfx('tap');
  const k = b.dataset.m; OL.straks = false;
  if(k.startsWith('ol') || k === 'online'){ if(await olMenu(k)) return; }
  if(NET.rol && !G){ netStop(); OL.bezig = ''; }   // nog aan het verbinden: terug = stoppen
  if(k === 'resume'){ menuSave = undefined; loadSaved(); return; }
  if(k === 'file'){ $('importFile').click(); return; }
  if(k === 'daily'){ await pickDaily(); return; }
  if(k === 'new'){ UI.menuPage = 'pick'; UI.dailyKey = null; }
  else if(k === 'keys'){ UI.keys = true; renderKeys(); }
  else if(k === 'full') fullScreen();
  else UI.menuPage = k;
  menuSig = null; renderAll();
});
$('menu').addEventListener('change', e => { const i = e.target.closest('[data-set],[data-set2]'); if(i){ setChange(i, true); menuSig = null; } });

/* ---- landkeuze: de landkaart met sterkte, buren, niveau en kaart, en de grote Speel-knop ---- */
// eigen spel: jouw voordeel en de sterkte van de computerlanden
function pickExtraH(){
  if(UI.dailyKey) return '';
  const R = (t, tip, k, L) => '<div class="gord"><span class="gl" title="' + tip + '">' + t + '</span><span class="gsegs">' + [-1, 0, 1].map(v => '<button type="button" class="gseg' + (UI.opt[k] === v ? ' on' : '') + '" data-po="' + k + ':' + v + '">' + L[v] + '</button>').join('') + '</span></div>';
  return R('Voordeel', 'Bovenop het niveau: jouw productie, legerlimiet en gevechtskracht', 'help', OPT_HELP) + R('Tegenstand', 'Productie van de computerlanden', 'ai', OPT_AI)
    + (UI.opt.help > 0 || UI.opt.ai < 0 ? '<p class="help mut">Zo telt je score niet voor de records.</p>' : '');
}
let pickSig = null, RANKC = null, pickFitted = null;
function powRank(){
  if(!RANKC || RANKC.m !== MAPNAME){
    const o = CIDS.slice().sort((a, b) => CN[b].f - CN[a].f);
    RANKC = {m:MAPNAME, o, i:Object.fromEntries(o.map((c, i) => [c, i])), maxP:Math.max(...CIDS.map(c => CPROV[c].length)), maxPop:Math.max(...CIDS.map(c => CN[c].pop))};
  }
  return RANKC;
}
// startleger zoals newGame het opbouwt (zelfde formule; alleen voor de weergave)
function startDivs(c){ const f = CN[c].f, pe = popE(c), ex = Math.floor(DIVF*f/6) + Math.floor(DIVF*f/5) + Math.floor(DIVF*f/7); return Math.max(1, Math.round(DIVF*(pe/9 + f*0.25)), Math.round(0.6 * capRaw(pe, f)) - ex) + ex; }
const startWings = c => { const f = CN[c].f; return Math.min(6, Math.floor(f/3)) + Math.min(4, Math.floor(f/7)) + Math.min(4, Math.floor(f/6)); };
function pickNbrs(c){ const s = new Set(); for(const p of PIDS) if(ownerNow(p) === c) for(const n of ADJ[p]){ const o = ownerNow(n); if(o !== c && !LONG.has(ek(p, n))) s.add(o); } return [...s].sort((a, b) => CN[b].f - CN[a].f); }
// rangstrepen: niveau 1 tot 4
const CHV = n => '<svg class="chv" viewBox="0 0 24 24" aria-hidden="true">' + Array.from({length:n}, (_, i) => '<path d="M4.5 ' + (12 + 2.6 + (n - 1)*2.6 - i*5.2) + 'l7.5-5 7.5 5"/>').join('') + '</svg>';
const LV_CMD = ['De generaal wint bijna alles zelf', 'Kleine oorlogen wint de generaal, grote win jij', 'Sterkere vijanden: jouw plannen maken het verschil', 'De generaal houdt alleen stand: aanvallen doe jij'];
const LV_EZ = ['Rustig beginnen', 'Een eerlijke strijd', 'Sterkere vijanden', 'Alleen voor kenners'];
const STIJL = [[1, 'inf', 'Eenvoudig', 'Jij kiest, de generaal doet de rest'], [2, 'tank', 'Commandant', 'Jij maakt de plannen voor je legers']];
/* één landkaart voor alle speelstijlen: land, speelstijl, niveau, Speel. De rest zit onder Meer */
function renderPick(mode){
  const el = $('pickcard');
  if(mode !== 'pick'){ if(!el.hidden){ el.hidden = true; pickSig = null; } return; }
  if(SET.easy && !UI.ezDiff){ UI.ezDiff = 1; if(!UI.dailyKey) UI.diff = 0; }   // Eenvoudig begint op Makkelijk
  figInit();
  const R = powRank(), c = UI.pick && CN[UI.pick] ? UI.pick : null, dl = dailyOf(), daily = UI.dailyKey === dl.key && dl.map === MAPNAME && dl.c === c, st = styleOf(), fabs = x => Math.round(CN[x].f / FAB_ADD), kl = k => ['g', 'y', 'r', 'r'][k];
  const X = (k, t) => '<button type="button" class="xclose" data-pk="' + k + '" aria-label="' + t + '" title="' + t + ' (Esc)">×</button>', dot = k => '<i class="ldot ' + kl(k) + '"></i>';
  const S = (icon, v, tip) => '<span title="' + tip + '">' + ic(icon) + '<b>' + v + '</b></span>', sg = (on, attr, t, tip) => '<button type="button" class="gseg' + (on ? ' on' : '') + '" aria-pressed="' + on + '" ' + attr + (tip ? ' title="' + tip + '"' : '') + '>' + t + '</button>';
  let h;
  if(!c){
    h = '<div class="pkh">' + ic('vlag') + '<span class="hn"><b>Kies je land</b><small>Tik op de kaart, of kies er een</small></span>' + X('back', 'Terug naar het hoofdmenu') + '</div><div class="recs">'
      + ezRecs().map((x, i) => x ? '<button type="button" class="rec" data-pc="' + x + '"><span class="hflag big" style="--c:' + colorOf(x) + '"></span><b>' + esc(cname(x)) + '</b><small>' + dot(i) + ['Makkelijk', 'Gemiddeld', 'Uitdaging'][i] + '</small></button>' : '').join('') + '</div>';
  } else {
    const rk = R.i[c] + 1, N = CIDS.length, chn = chanceOf(c, UI.diff), best = bestOf(MAPNAME, c, UI.dailyKey ? 1936 : UI.year), tier = rk <= Math.max(5, Math.round(N * 0.12)) ? 'Grootmacht' : rk <= Math.round(N * 0.4) ? 'Middelgroot' : 'Klein land';
    h = '<div class="pkh"><span class="hflag big" style="--c:' + colorOf(c) + '"></span><span class="hn"><b>' + esc(cname(c)) + '</b><small title="' + esc('Kans: ' + chn.lab + '. ' + chn.why) + '">' + dot(chn.k) + chn.lab + ' · ' + tier + '</small></span>' + X('none', 'Ander land kiezen') + '</div>'
      + '<div class="pst">' + S('prov', CPROV[c].length, 'Provincies') + S('fab', fabs(c), 'Fabrieken') + S('leger', startDivs(c), 'Divisies') + S('fi', startWings(c), 'Eskaders') + (best ? S('medaille', best, 'Je record met dit land: ' + rankOf(best)) : '') + '</div>'
      + (daily ? '<div class="alert own">' + ic('tijd') + '<span><b>Uitdaging van vandaag</b> · ' + DIFF[dl.diff].name + '</span></div>' : '');
  }
  h += OL.straks && st === 2 ? '<div class="alert own">' + ic('duo') + '<span><b>Samen spelen</b> · je krijgt een code zodra het spel begint</span></div>' : '<div class="stls" role="group" aria-label="Speelstijl">' + STIJL.map(([v, f, t, d]) => '<button type="button" class="stl' + (st === v ? ' on' : '') + '" data-ezmode="' + v + '" aria-pressed="' + (st === v) + '">' + figH(f) + '<b>' + t + '</b><small>' + d + '</small></button>').join('') + '</div>'
    + '<div class="nvs" role="group" aria-label="Niveau">' + DIFF.map((d, i) => '<button type="button" class="nv l' + i + (UI.diff === i ? ' on' : '') + '" data-pd="' + i + '" aria-pressed="' + (UI.diff === i) + '" title="' + esc(d.desc) + '">' + CHV(i + 1) + '<small>' + d.name + '</small></button>').join('') + '</div>'
    + '<p class="nvt">' + (st === 1 ? LV_EZ : LV_CMD)[UI.diff] + '</p>'
    + '<div class="pmap"><span class="gsegs">' + Object.keys(MAPS).map(m => sg(MAPNAME === m, 'data-pm="' + m + '"', MAPS[m].name)).join('') + '</span>' + (MAPNAME === 'europe' && !UI.dailyKey ? '<span class="gsegs">' + [1936, 1939].map(y => sg(UI.year === y, 'data-py="' + y + '"', y, y === 1939 ? 'Na de Anschluss, München en de inname van Albanië (grenzen bij benadering)' : '')).join('') + '</span>' : '')
    + '<button type="button" class="gseg more' + (UI.pkMore ? ' on' : '') + '" data-pk="meer" aria-expanded="' + !!UI.pkMore + '">' + ic('wiel') + 'Meer</button></div>';
  if(UI.pkMore){
    const nb = c ? pickNbrs(c) : [], f0 = c ? CN[c].f : 0, rel = x => CN[x].f > f0 * 1.25 ? 2 : CN[x].f < f0 * 0.8 ? 0 : 1;
    h += '<div class="pmo">' + pickExtraH() + '<div class="gord"><span class="gl" title="De oude panelen: je regelt alles zelf in lijsten, de generaal stuurt het leger">Klassiek</span><span class="gsegs">' + sg(st === 0, 'data-ezmode="' + (st === 0 ? 2 : 0) + '"', st === 0 ? 'Aan' : 'Uit') + '</span></div>'
      + (nb.length ? '<div class="pnb" title="Groen: zwakker dan jij. Rood: sterker">' + nb.slice(0, 12).map(x => '<button type="button" class="pkc" data-pc="' + x + '">' + dot(rel(x)) + '<span class="wn">' + esc(cname(x)) + '</span></button>').join('') + '</div>' : '') + (c ? '<div class="pkinfo">' + pickInfoH(c, UI.diff) + '</div>' : '') + '<p class="help pdesc">' + esc(DIFF[UI.diff].name + ': ' + DIFF[UI.diff].desc) + '</p></div>';
  }
  h += c ? '<button type="button" class="btn pri wide pgo" data-pk="start">' + ic('speel') + 'Speel</button>' : '<div class="foot"><button type="button" class="btn sm" data-pk="rnd" title="Een willekeurig land">' + ic('doel') + 'Verras me</button><button type="button" class="btn sm" data-pk="daily" title="Elke dag hetzelfde land en niveau voor iedereen">' + ic('tijd') + 'Uitdaging</button></div>';
  if(h === pickSig || drukt(el)) return;
  const keep = pickSig !== null && el.dataset.c === (c || '');
  pickSig = h; const top = el.scrollTop; el.innerHTML = h; el.hidden = false; el.dataset.c = c || ''; el.scrollTop = keep ? top : 0;
  // nieuw land gekozen op de kaart: zorg dat het niet achter de landkaart ligt
  if(c && !keep && c !== pickFitted && (cw() < 900 || toScreen(P[CN[c].cap].a[0], P[CN[c].cap].a[1])[0] > cw() - el.offsetWidth - 40)) pickFit(c);
  pickFitted = c;
}
// het gekozen land in het vrije deel van het scherm zetten: links van de landkaart (breed scherm) of erboven (smal)
function pickFit(c){
  fitCountry(c);
  const el = $('pickcard'), t = TW ? TW.to : V;
  if(cw() >= 900){ const wd = el.offsetWidth || 26*REM; t.k *= clamp(cw() / (cw() - wd - 24), 1, 1.3); t.cx += wd/2 * t.k; }
  else { const hd = Math.min(el.offsetHeight || 0.6*chh(), 0.64*chh()); t.k *= 1.9; t.cy += hd/2 * t.k; }
  if(!TW){ clampView(); applyView(); baseDirty = true; }
}
function startGame(){
  const c = UI.pick; if(G || !c || !CN[c]) return;
  const dl = dailyOf(), daily = UI.dailyKey === dl.key && dl.c === c && dl.map === MAPNAME && UI.diff === dl.diff;
  UI.pick = null; UI.dailyKey = null;
  newGame(c, UI.diff, daily ? null : UI.opt, daily ? 1936 : UI.year); if(daily) G.daily = dl.key;
  if(SET.strat && !SET.easy) G.paused = true;   // Commandant: eerst je plan maken, dan pas de tijd starten
  veilFlash(cname(c), DIFF[UI.diff].name + ' · ' + MAPS[MAPNAME].name);
  onGameLoaded(true); netOpenStraks();
}
$('pickcard').addEventListener('click', async e => {
  const b = e.target.closest('button'); if(!b || G) return;
  sfx('tap');
  const d = b.dataset;
  if(d.pm){ if(d.pm !== MAPNAME){ UI.dailyKey = null; await switchMap(d.pm); } }
  else if(d.pd != null) UI.diff = +d.pd;
  else if(d.po){ const [k, v] = d.po.split(':'); UI.opt[k] = +v; }
  else if(d.py){ UI.year = +d.py; UI.dailyKey = null; if(UI.pick){ UI.pick = ownerNow(CPROV[UI.pick][0]); pickFit(UI.pick); pickFitted = UI.pick; } allFills(); labelsDirty = true; mapDirty = true; baseDirty = true; }
  else if(d.pc){ UI.pick = d.pc; pickFit(d.pc); pickFitted = d.pc; }
  else if(d.pk === 'start'){ startGame(); return; }
  else if(d.pk === 'back'){ UI.pick = null; UI.dailyKey = null; UI.menuPage = 'main'; }
  else if(d.pk === 'none'){ UI.pick = null; UI.dailyKey = null; }
  else if(d.pk === 'meer') UI.pkMore = !UI.pkMore;
  else if(d.pk === 'rnd'){ const c = CIDS[Math.floor(Math.random() * CIDS.length)]; UI.pick = c; pickFit(c); pickFitted = c; }
  else if(d.pk === 'daily'){ await pickDaily(); return; }
  pickSig = null; stripSig = null; renderAll();
});
// laad- en overgangsscherm: bij het laden van een kaart, en kort bij de start van een spel (dan vangt het geen klikken af)
let veilHold = 0;
function veilFlash(t, sub){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const v = $('veil'); v.querySelector('b').textContent = t; $('veilT').textContent = sub;
  v.classList.add('on', 'thru'); veilHold = performance.now() + 650;
  setTimeout(() => { if(performance.now() >= veilHold - 20 && hudMode() !== 'load') v.classList.remove('on'); }, 660);
}

/* ---- de schil bijwerken: stand van het scherm, topbalk, waarschuwingen, menu's (aangeroepen vanuit renderBar) ---- */
let hudG = null, natSig = '', lastMode;
// de hele kaart in het vrije deel van het scherm: naast het hoofdmenu of de landkaart (breed), of erboven (smal)
function homeFit(mode, instant){
  const wide = cw() >= 900, k = kFit();
  const dx = !wide ? 0 : mode === 'menu' ? -0.16 * cw() * k : 0.13 * cw() * k, dy = wide ? 10 : (mode === 'menu' ? 0.2 : 0.22) * chh() * k;
  tweenView(W/2 + dx, H/2 + dy, k, instant);
}
function hudMode(){ return UI.err ? 'err' : (UI.loading || !DATA) ? 'load' : !G ? (UI.pick || UI.menuPage === 'pick' ? 'pick' : 'menu') : G.over ? 'over' : 'game'; }
function renderHud(){
  if(!G && UI.pick && UI.menuPage !== 'pick') UI.menuPage = 'pick';   // direct een land aangeklikt vanuit het hoofdmenu
  const mode = hudMode(), b = document.body, v = $('veil');
  if(b.dataset.mode !== mode) b.dataset.mode = mode;
  if(mode !== lastMode){ if((mode === 'menu' || mode === 'pick') && !UI.pick) homeFit(mode, lastMode === 'load' || lastMode === undefined); lastMode = mode; }
  if(mode === 'load'){ if(!v.classList.contains('on') || v.classList.contains('thru')){ v.querySelector('b').textContent = 'Vesting Europa'; $('veilT').textContent = 'Kaart laden…'; v.classList.remove('thru'); v.classList.add('on'); } }
  else if(performance.now() >= veilHold) v.classList.remove('on');
  const paused = !!(G && G.paused && !G.over), ptag = paused && !cardBlock() && !UI.intro && !UI.winShown;
  b.classList.toggle('paused', paused); b.classList.toggle('ptag', ptag); b.classList.toggle('has-sheet', !!(G && UI.sheet && !G.over));
  b.classList.toggle('has-card', !!(G && (G.over || (G.won && UI.winShown) || (cardBlock() && G.cards[0].k !== 'conf'))));   // beslissing of eindkaart: de kaart dimt
  $('pausetag').hidden = !ptag;
  $('hud').hidden = !G;
  $('hero').hidden = !(mode === 'pick' && !UI.pick);
  if(tipEl && !tipEl.isConnected){   // het aangewezen element is opnieuw getekend: de uitleg blijft staan bij zijn opvolger
    const at = document.elementFromPoint(tipX, tipY), el = at && at.closest ? at.closest('[title],[data-tip]') : null;
    tipEl = el; clearTimeout(tipTm); $('tip2').hidden = true;
    if(el && SET.tips !== false && (isTouch || tipMag())){ if(el.title){ el.dataset.tip = el.title; el.removeAttribute('title'); } tipShow(el); }
  }
  if(G){
    if(G !== hudG){ hudG = G; TREND = []; UI.logSeen = G.logN || 0; UI.logF = 'all'; UI.tabI = -1; natSig = ''; newsSig = ''; alSig = null; }
    const me = G.player, h = '<span class="hflag" style="--c:' + colorOf(me) + '"></span><span class="hn"><b>' + esc(cname(me)) + '</b><small>' + DIFF[G.diff].name + (G.assisted ? ' (eigen spel)' : '') + ' · ' + MAPS[MAPNAME].name + '</small></span>';
    if(h !== natSig){ natSig = h; $('hudNat').innerHTML = h; $('hudNat').title = 'Overzicht van ' + cname(me) + ' (O)'; }
    if(!G.over){ trendTick(); renderNews(); }
    if(UI.sheet === 'log') UI.logSeen = G.logN || 0;
    const un = (G.logN || 0) - (UI.logSeen || 0), bd = $('logBadge'), bt = un > 9 ? '9+' : '' + un;
    bd.hidden = un <= 0; if(bd.textContent !== bt) bd.textContent = bt;
  } else hudG = null;
  ezHud(mode);   // eenvoudige stand: eigen balk, knoppen, adviseur en bladen
  renderAlerts(); renderMenu(mode); renderPick(mode);
}

/* ---- sneltoetsen ---- */
const HKEY = {p:'prod', b:'build', a:'spec', d:'dip', o:'info', l:'log'};
function setSpeed(v){ if(!G || G.over) return; act('tempo', v); renderBar(); }
function stripClick(act){ const b = $('strip').querySelector('[data-act="' + act + '"]'); if(b && !b.disabled) b.click(); }
// Tab: naar het volgende gevecht; zijn er geen gevechten, dan langs het front
function nextFront(dir){
  const me = G.player;
  let ps = [...new Set((G.battles || []).filter(b => b.att === me || b.def === me).map(b => b.t))], what = 'Gevecht bij ';
  if(!ps.length){
    const fr = owned(me).filter(p => ADJ[p].some(n => G.ctrl[n] !== me && atWar(me, G.ctrl[n]))), stp = Math.max(1, Math.ceil(fr.length / 8));
    ps = fr.filter((_, i) => i % stp === 0); what = 'Front bij ';
  }
  if(!ps.length){ toast('Geen gevechten en geen front: je bent nergens in oorlog', '', 'hud'); return; }
  UI.tabI = ((((UI.tabI ?? -1) + dir) % ps.length) + ps.length) % ps.length;
  const p = ps[UI.tabI]; jumpTo(p);
  toast(what + plek(p) + ' (' + (UI.tabI + 1) + '/' + ps.length + ')', '', 'hud');
}
function hudKey(e){
  const tg = e.target, tn = tg && tg.tagName;
  if((e.key === ' ' || e.key === 'Enter') && tg && tg.closest && tg.closest('button,a,summary,[role="button"]') && !(stratOn() && !tg.matches(':focus-visible'))) return;   // spatie en Enter drukken de knop met focus in, niet de pauze (Commandant: alleen als je er met Tab op staat, niet na een muisklik)
  if(tn === 'TEXTAREA' || tn === 'SELECT' || (tn === 'INPUT' && !/^(checkbox|range|radio|button)$/.test(tg.type))) return;
  const k = e.key, lk = k.length === 1 ? k.toLowerCase() : k;
  if(tn === 'INPUT' && (k === ' ' || k === 'Home' || k === 'End' || k.startsWith('Arrow'))) return;   // schuifje en vinkje bedienen
  if(UI.keys){ if(k === 'Escape' || k === '?'){ e.preventDefault(); UI.keys = false; renderKeys(); } return; }
  if(k === '?'){ e.preventDefault(); UI.keys = true; renderKeys(); return; }
  if(!G){   // hoofdmenu en landkeuze
    if(e.ctrlKey || e.metaKey || e.altKey) return;
    if(k === 'Escape'){
      if(UI.pick){ UI.pick = null; UI.dailyKey = null; } else if(UI.menuPage && UI.menuPage !== 'main') UI.menuPage = 'main'; else return;
      sfx('tap'); menuSig = null; pickSig = null; stripSig = null; renderAll();
    }
    else if(k === 'Enter' && UI.pick && hudMode() === 'pick' && tn !== 'BUTTON'){ e.preventDefault(); startGame(); }
    return;
  }
  if(G.over) return;
  if(SET.easy && ezKey(e, lk, tn)) return;   // eenvoudige stand: eigen toetsen
  const dg = /^(?:Digit|Numpad)([1-9])$/.exec(e.code || '');
  if(stratOn() && cmdKey(e, dg, lk)) return;   // Commandant: legers kiezen en opdrachten geven
  if(dg && e.altKey && !e.ctrlKey && !e.metaKey){ e.preventDefault(); groupPick(+dg[1]); return; }
  if(dg && (e.shiftKey || e.ctrlKey) && !e.altKey && !e.metaKey){ if(UI.sel.size){ e.preventDefault(); groupSave(+dg[1]); } return; }
  if(e.ctrlKey || e.metaKey || e.altKey) return;   // sneltoetsen van de browser met rust laten
  if(e.code === 'Space'){ e.preventDefault(); if(tn === 'BUTTON') tg.blur(); togglePause(); }
  else if(k >= '1' && k <= '4'){ act('tempo', +k); if(!cardBlock() && !UI.intro && !UI.winShown) act('pauze', false); renderBar(); }   // achter het eindverslag of de Snelstart loopt het spel niet
  else if(k === '+' || k === '='){ setSpeed(G.speed + 1); }
  else if(k === '-' || k === '_'){ setSpeed(G.speed - 1); }
  else if(k === 'Escape'){
    if(UI.target) UI.target = null;
    else if(UI.sheet){ UI.sheet = null; UI.editT = null; UI.armAct = null; }
    else if(UI.sel.size || UI.selAir.size || UI.info || UI.off || UI.seaz != null){ clearSel(); UI.info = null; UI.off = null; UI.seaz = null; UI.confirm = null; }
    else if(UI.army || UI.fleet || UI.airp) selArmy(null);
    else if(!cardBlock() && !UI.intro && !UI.winShown) UI.sheet = 'set';
    sheetSig = ''; stripSig = null; renderAll();
  }
  else if(lk === 'm'){ const on = !(SET.sound || SET.music); setSound(on); setMusic(on); sheetSig = ''; toast(on ? 'Geluid aan' : 'Geluid uit', '', 'mute'); }
  else if(HKEY[lk]){
    const s = HKEY[lk]; if(!document.querySelector('#bar [data-sheet="' + s + '"]') || (s === 'build' && !stratOn())) return;
    sfx('tap'); UI.sheet = UI.sheet === s ? null : s; UI.target = null; UI.editT = null; UI.armAct = null; sheetSig = ''; renderAll();
  }
  else if(k === 'Home'){ e.preventDefault(); fitCountry(G.player); }
  else if(k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown'){
    if(tn === 'INPUT') return;
    e.preventDefault(); TW = null;
    const st = 90 * V.k * (e.shiftKey ? 3 : 1);
    V.cx += (k === 'ArrowLeft' ? -st : k === 'ArrowRight' ? st : 0); V.cy += (k === 'ArrowUp' ? -st : k === 'ArrowDown' ? st : 0); lastWheel = performance.now();   // telt als slepen: niet bij elke toetsherhaling de hele kaart opnieuw tekenen
    clampView(); applyView(); hideTip();
  }
  else if(k === 'Tab' && stratOn()) return;   // Commandant: Tab loopt langs de knoppen, N gaat naar het volgende gevecht
  else if(lk === 'n' && stratOn()) nextFront(e.shiftKey ? -1 : 1);
  else if(k === 'Tab'){ e.preventDefault(); if(tn === 'BUTTON') tg.blur(); nextFront(e.shiftKey ? -1 : 1); }
  else if(lk === 'v'){ armyAct('selview'); stripSig = null; renderAll(); }
  else if(UI.sel.size && lk === 'h') stripClick('halt');
  else if(UI.sel.size && lk === 'f') stripClick('front');
  else if(UI.sel.size && lk === 'g') stripClick('toai');
  else if(UI.sel.size && lk === 'c') fitSel();
}

/* ---- uitleg bij aanwijzen in spelstijl: elk title-attribuut (ook van andere panelen) en data-tip ---- */
let tipEl = null, tipTm = 0, tipX = 0, tipY = 0, tipNa = null;   // tipNa: hier is net geklikt; de uitleg blijft weg tot de muis echt ergens anders is (anders ligt hij over wat je net opende)
const tipMag = () => { if(tipNa && Math.hypot(tipX - tipNa[0], tipY - tipNa[1]) < 26) return false; tipNa = null; return true; };
function tipShow(el){
  const t = el.dataset.tip, tp = $('tip2'); if(!t) return;
  tp.textContent = t; tp.hidden = false;
  const r = el.getBoundingClientRect(), w = tp.offsetWidth, hh = tp.offsetHeight;
  let y = r.bottom + 8; if(y + hh > innerHeight - 8) y = r.top - hh - 8;
  tp.style.left = clamp(r.left + r.width/2 - w/2, 8, Math.max(8, innerWidth - w - 8)) + 'px'; tp.style.top = Math.max(8, y) + 'px';
}
if(!isTouch){
  document.addEventListener('mouseover', e => {
    const el = e.target.closest ? e.target.closest('[title],[data-tip]') : null;
    tipX = e.clientX; tipY = e.clientY;
    if(el === tipEl) return;
    if(el && tipEl && !tipEl.isConnected && el.dataset.cmd && el.dataset.cmd === tipEl.dataset.cmd){ tipEl = el; if(!$('tip2').hidden) tipShow(el); return; }   // zelfde knop, net opnieuw getekend: de uitleg blijft staan
    clearTimeout(tipTm); $('tip2').hidden = true; tipEl = el;
    if(!el || SET.tips === false || !tipMag()) return;
    if(el.title){ el.dataset.tip = el.title; el.removeAttribute('title'); }
    tipTm = setTimeout(() => { if(tipEl && tipEl.isConnected) tipShow(tipEl); }, 300);
  });
  addEventListener('mousemove', e => { tipX = e.clientX; tipY = e.clientY; }, {passive:true});
  addEventListener('pointerdown', e => { clearTimeout(tipTm); $('tip2').hidden = true; tipEl = null; tipNa = [e.clientX, e.clientY]; }, true);
  addEventListener('wheel', () => { clearTimeout(tipTm); $('tip2').hidden = true; }, {passive:true, capture:true});
}

if(isTouch){   // aanraakscherm: een knop even vasthouden laat de uitleg zien (en drukt hem niet in)
  let hold = null, held = false, hx = 0, hy = 0, neer = 0; const off = () => { clearTimeout(hold); hold = null; };
  addEventListener('pointerdown', e => { off(); held = false; neer = e.timeStamp; if(!$('tip2').hidden) $('tip2').hidden = true; const el = e.target.closest ? e.target.closest('[data-tip],[title]') : null; if(!el || SET.tips === false) return; hx = e.clientX; hy = e.clientY;
    hold = setTimeout(() => { if(!el.isConnected) return; if(el.title){ el.dataset.tip = el.title; el.removeAttribute('title'); } tipShow(el); held = true; try{ navigator.vibrate && navigator.vibrate(8); }catch(_){} }, 420); }, true);
  addEventListener('pointermove', e => { if(hold && Math.hypot(e.clientX - hx, e.clientY - hy) > 10) off(); }, {passive:true, capture:true});
  addEventListener('pointerup', e => { off(); if(held && e.timeStamp - neer < 400){ held = false; $('tip2').hidden = true; } }, true);   // het spel haperde even, maar de vinger was al los: dat was gewoon een tik
  addEventListener('pointercancel', off, true);
  addEventListener('click', e => { if(held){ held = false; e.preventDefault(); e.stopPropagation(); } }, true);
  addEventListener('contextmenu', e => { if(e.target.closest && e.target.closest('[data-tip]')) e.preventDefault(); });
}

/* ---- opbouw: bestaande bedieningselementen verhuizen naar de topbalk, sneltoetsletters op de knoppen ---- */
{
  const hud = $('hud'), ck = $('clock'), HKL = {prod:'P', build:'B', spec:'A', dip:'D', info:'O', log:'L', set:'Esc'};
  hud.insertBefore($('status'), $('news')); hud.insertBefore($('warBtn'), $('news'));
  ck.prepend($('playBtn')); ck.insertBefore($('speedBtn'), $('spdUp')); ck.append($('date'));
  $('dock').prepend($('pausetag'));
  // twee eigen knoppen achteraan in de knoppenbalk: Logboek en Menu (hier aangemaakt, zodat de HTML van de balk ongemoeid blijft)
  $('bar').insertAdjacentHTML('beforeend', '<button class="ib wl" data-sheet="log" type="button" aria-label="Logboek"><svg class="ic" viewBox="0 0 24 24"><path fill="currentColor" d="M5 2.5h12.5A1.5 1.5 0 0 1 19 4v14.5H6.6a1.1 1.1 0 0 0 0 2.2H19V22H6.4A2.9 2.9 0 0 1 3.5 19.1V4A1.5 1.5 0 0 1 5 2.5z"/><path class="icd" d="M7.5 6h8v1.6h-8zM7.5 9.4h8V11h-8z"/></svg><span class="lbl">Logboek</span><i class="badge" id="logBadge" hidden></i></button>'
    + '<button class="ib wl" data-sheet="set" type="button" aria-label="Menu en instellingen"><svg class="ic" viewBox="0 0 24 24"><path fill="currentColor" d="M10.4 1.6h3.2l.5 2.6 1.9.8 2.2-1.5 2.3 2.3-1.5 2.2.8 1.9 2.6.5v3.2l-2.6.5-.8 1.9 1.5 2.2-2.3 2.3-2.2-1.5-1.9.8-.5 2.6h-3.2l-.5-2.6-1.9-.8-2.2 1.5-2.3-2.3 1.5-2.2-.8-1.9-2.6-.5v-3.2l2.6-.5.8-1.9-1.5-2.2 2.3-2.3 2.2 1.5 1.9-.8z"/><path class="icd" d="M12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 1 0 0-6.8z"/></svg><span class="lbl">Menu</span></button>');
  for(const k of ['log', 'set']) document.querySelector('#bar [data-sheet="' + k + '"]').addEventListener('click', () => { if(!G) return; UI.sheet = UI.sheet === k ? null : k; UI.target = null; sheetSig = ''; renderAll(); });
  for(const b of document.querySelectorAll('#bar [data-sheet]')){
    const k = HKL[b.dataset.sheet]; if(!k) continue;
    b.insertAdjacentHTML('beforeend', '<kbd class="hk">' + k + '</kbd>'); b.title = (b.getAttribute('aria-label') || '') + ' (' + k + ')';
  }
  $('speedBtn').title = 'Snelheid (1–4, + en −)'; $('spdDn').title = 'Langzamer (−)'; $('spdUp').title = 'Sneller (+)';
  $('spdDn').addEventListener('click', () => setSpeed(G ? G.speed - 1 : 1));
  $('spdUp').addEventListener('click', () => setSpeed(G ? G.speed + 1 : 1));
  $('hudNat').addEventListener('click', () => { if(!G) return; UI.sheet = UI.sheet === 'info' ? null : 'info'; sheetSig = ''; renderAll(); });
  $('news').addEventListener('click', () => { if(!G || G.over) return; UI.sheet = UI.sheet === 'log' ? null : 'log'; sheetSig = ''; renderAll(); });
  $('pausetag').addEventListener('click', () => { sfx('tap'); togglePause(); renderAll(); });
  for(const id of ['hud', 'bar']) $(id).addEventListener('click', e => { if(e.target.closest('button')) sfx('tap'); });
  if(SET.ui && SET.ui !== 1) applyUiScale();
}
