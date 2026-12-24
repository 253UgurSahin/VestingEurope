'use strict';
/* ================= spelschil: topbalk, hoofdmenu, landkeuze, logboek, sneltoetsen, legerpaneel ================= */
// extra silhouetten voor de schil (zelfde 24×24-raster als SIL, dus ook via ic() te gebruiken)
Object.assign(SIL, {
  meer:  {p:'M5 8.2 12 15.2 19 8.2l1.6 1.6L12 18.4 3.4 9.8z'}, min:{p:'M5 15.8 12 8.8l7 7 1.6-1.6L12 5.6 3.4 14.2z'},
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
const LOG_KEEP = /\bwar\b|peace|ceasefire|truce|capitul|surrender|treaty|\bpact\b|coalition|landing in|air drop|rocket|sabotage|blitz|mobilis|bunker|alliance|\bally\b|access|support for|given to|nuclear/i;
const LOG_CAT = {dip:['War and peace', 'oorlog'], front:['Front', 'zwaard'], prod:['Production', 'fab'], info:['Other', 'info']};
// grote gebeurtenissen: een banier midden in beeld in plaats van een gewone melding
const BIG = [
  [/declares war on you$|joins the war against you$|^You are at war with/, 'War', 'war'],
  [/^(Coalition against you|The coalition attacks)|forms? a coalition against you$/, 'Coalition', 'war'],
  [/capitulates: decide/, 'Surrender', 'good'],
  [/^(Peace signed|Peace with|White peace|Ceasefire with)/, 'Peace', 'good'],
  [/is fully conquered by you/, 'Conquered', 'good'],
  [/^You capitulate/, 'Capitulation', 'war'],
  [/^Achievement:/, 'Achievement', 'good'],
  [/^Goal reached:/, 'Goal reached', 'good']
];
function logCat(msg, key){
  if(key && /^(cap|lost|kia|airloss|rebase|ls)/.test(key) && key !== 'cap-me') return 'front';
  if(/integrated|\bready\b|developed|Research complete/i.test(msg)) return 'prod';
  if(/\bwar\b|peace|ceasefire|truce|capitul|coalition|justifying|treaty|\bpact\b|alliance|fully conquered/i.test(msg)) return 'dip';
  if((key && /^(nuke|nkw)/.test(key)) || /nuclear (bomb|strike)|sabotage|rocket/i.test(msg)) return 'front';   // vóór 'fabriek': de schade aan de industrie maakt er geen productienieuws van
  if(/factory|factories/i.test(msg)) return 'prod';
  if(/captured|\blost\b|destroyed|encircled|shot down|landing|air drop|bunker line|general|troops|surrender|cut off|state of emergency|offensive|rocket|sabotage/i.test(msg)) return 'front';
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
const logRowH = (e, i, same) => '<button class="lrow ' + (e.k || '') + (e.p || e.c ? ' go' : '') + '" data-li="' + i + '"' + (e.p || e.c ? ' title="Show on the map"' : ' tabindex="-1"') + '><i' + (same ? ' class="same"' : '') + '>day ' + e.d + '</i>'
  + ic((LOG_CAT[e.t] || LOG_CAT.info)[1]) + '<span>' + esc(e.m) + '</span>' + (e.p || e.c ? '<em>' + ic('doel') + '</em>' : '<em></em>') + '</button>';
function renderNews(){
  const L = G.log || [], e = L[L.length - 1], el = $('news');
  const h = e ? ic((LOG_CAT[e.t] || LOG_CAT.info)[1]) + '<i>day ' + e.d + '</i><span>' + esc(e.m) + '</span>' : '<i>Log</i><span>No news from the front yet</span>';
  if(h === newsSig || drukt(el)) return;
  const fresh = newsSig !== '' && !!e;
  newsSig = h; el.innerHTML = h; el.className = (e ? e.k : '') + (fresh ? ' fresh' : '');
  el.title = 'Latest message · click for the log (L)';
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
  const D = dreiging(); if(D.l.length) out.push({ic:'verbond', cls:'war', n:D.go != null ? D.go : null, dots:D.l.map(colorOf), c:D.l[0], t:vbTip(D) + '\nClick: show the first country'});
  for(const [x, d] of D.los) out.push({ic:'oorlog', cls:'war', n:d || null, dot:colorOf(x), c:x, t:cname(x) + ' is preparing a war against you' + (d ? ' (' + d + ' days left)' : '') + '\nClick: show the country'});
  if(rustNog()) out.push({ic:'schild', cls:'ok', n:rustNog(), t:'Recovery time: for ' + rustNog() + ' more days nobody attacks you\nIf you attack, that ends'});
  for(const x in G.wg || {}) if(G.wg[x] >= G.day && CN[x] && alive(x) && !atWar(me, x)) out.push({ic:'vrede', cls:'ok', dot:colorOf(x), c:x, t:'War goal against ' + cname(x) + ' is ready: valid for ' + Math.ceil(G.wg[x] - G.day) + ' more days\nClick: show the country'});
  const mM = meterOf(me); if(mM >= 0.5) out.push({ic:'vlag', cls:'war', go:'info', t:'Your surrender meter is at ' + pct(mM) + '%: at 100% you must capitulate or fight on'});
  const oos = (UBY[me] || []).filter(u => SUP[u.loc] === 0);
  if(oos.length) out.push({ic:'prov', cls:'warn', n:oos.length, ids:oos.map(u => u.id), t:oos.length + (oos.length === 1 ? ' division is' : ' divisions are') + ' cut off from supply: fighting at 65% and wearing down\nClick: select them'});
  let crowd = 0, cp = null; for(const p in G.over2 || {}) if(G.over2[p] && G.ctrl[p] === me){ crowd++; cp ||= p; }
  if(crowd) out.push({ic:'leger', cls:'warn', n:crowd, p:cp, t:'Too many troops in ' + crowd + (crowd === 1 ? ' province' : ' provinces') + ': more than supply can handle, they wear down and don’t recover\nClick: show the province'});
  if(n.cp >= 95) out.push({ic:'bevel', cls:'ok', go:'spec', t:'Command points full: use a special action (A)'});
  if(stratOn()) out.push(...stratAlerts());
  return out;
}
let alSig = '';
function renderAlerts(){
  const host = $('alerts');
  if(!G || G.over){ if(alSig !== ''){ alSig = ''; host.innerHTML = ''; } return; }
  const al = alertsOf();
  let h = al.map((a, i) => '<button class="al ' + a.cls + '" data-al="' + i + '" data-tip="' + esc(a.t) + '" aria-label="' + esc(a.t.split('\n')[0]) + '">' + ic(a.ic) + (a.n ? '<b>' + a.n + '</b>' : '') + (a.dots ? '<span class="aldots">' + a.dots.slice(0, 4).map(k => '<span class="cdot" style="background:' + k + '"></span>').join('') + '</span>' : a.dot ? '<span class="cdot" style="background:' + a.dot + '"></span>' : '') + '</button>').join('');
  if(h !== alSig && drukt(host)) return;   // UI.alerts hoort bij de knoppen die er staan
  UI.alerts = al; if(h === alSig) return;
  alSig = h; vulIn(host, h);
}
$('alerts').addEventListener('click', e => {
  if(!G || G.over) return;
  const b = e.target.closest('[data-al]');
  const a = b && (UI.alerts || [])[+b.dataset.al]; if(!a) return;
  sfx('tap'); if(stratOn() && !a.cmd && !a.go) opKaart();
  if(a.cmd){ cmdDo(a.cmd); sheetSig = ''; AB.psig = ''; }
  else if(a.go){ UI.sheet = a.go; sheetSig = ''; }
  else if(a.ids){ UI.sel = new Set(a.ids.filter(id => unitById(id))); UI.selAir = new Set(); UI.info = null; UI.target = null; fitSel(); }
  else if(a.p){ jumpTo(a.p); clearSel(); UI.info = a.p; UI.confirm = null; }
  else if(a.c){ fitCountry(a.c); const p = owned(a.c).includes(CN[a.c].cap) ? CN[a.c].cap : owned(a.c)[0]; if(p){ clearSel(); UI.info = p; UI.confirm = null; } }
  stripSig = null; renderAll();
});
function fitSel(){
  const us = [...UI.sel].map(unitById).filter(Boolean); if(!us.length) return;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for(const u of us){ const [x, y] = P[u.loc].a; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const m = Math.max(60, 340 / KM); fitBox(x0 - m, y0 - m, x1 + m, y1 + m, 1.05);
}

/* ---- legerpaneel: de selectie per divisiesoort (aantal, sterkte, toestand) met alle bevelen ---- */
const disbOk = us => !!(UI.disb && us.length && UI.disb.n === us.length && UI.disb.id === us[0].id && performance.now() - UI.disb.t < 5000);
// de nieuwe bevelen van het legerpaneel; geeft false terug voor wat de contextstrook zelf al afhandelt (halt, front, generaal, landing)
function armyAct(a){
  if(!G || G.over || !a) return false;
  const me = G.player, us = [...UI.sel].map(unitById).filter(u => u && u.c === me);
  if(a === 'alhier' || /^(een|only):/.test(a)) UI.gaf = false;
  if(a.startsWith('only:')){ const ids = us.filter(u => u.t === a.slice(5)).map(u => u.id); if(ids.length) UI.sel = new Set(ids); return true; }
  if(a.startsWith('een:') || a === 'alhier'){   // divisies één voor één: eerst alleen deze, daarna erbij of eraf
    const l = new Set(us.map(u => u.loc)), hier = G.units.filter(u => u.c === me && l.has(u.loc)).map(u => u.id), id = +a.slice(4);
    if(a === 'alhier') UI.sel = new Set(hier); else if(!hier.includes(id)) return true;
    else if(hier.every(x => UI.sel.has(x))) UI.sel = new Set([id]); else if(!UI.sel.has(id)) UI.sel.add(id); else if(UI.sel.size > 1) UI.sel.delete(id);
    return true;
  }
  if(a === 'split'){
    const s = us.slice().sort((x, y) => UTYPES.indexOf(x.t) - UTYPES.indexOf(y.t) || y.hp - x.hp || x.id - y.id);
    if(s.length > 1) UI.sel = new Set(s.filter((_, i) => i % 2 === 0).map(u => u.id));
    return true;
  }
  if(a === 'hold'){ const on = !us.every(u => u.hold); for(const u of us){ if(u.air) continue; u.hold = on; if(on){ u.path = []; u.att = null; u.prog = 0; u.g = null; u.man = false; } } toast(on ? 'Hold position: the general leaves these divisions where they are' : 'These divisions are back under the general', 'good', 'hud'); return true; }
  if(a === 'center'){ fitSel(); return true; }
  if(a === 'selview'){
    const ids = []; for(const g of Object.values(GROUPS)) if(g.c === me && g.sx >= 0 && g.sx <= cw() && g.sy >= 0 && g.sy <= chh()) ids.push(...g.ids);
    if(ids.length){ UI.sel = new Set(ids); UI.selAir = new Set(); UI.info = null; UI.target = null; toast(ids.length + (ids.length === 1 ? ' division' : ' divisions') + ' on screen selected', 'good', 'sel'); }
    else toast('None of your divisions on screen', '', 'hud');
    return true;
  }
  if(a === 'disband'){
    if(disbOk(us)){
      let n = act('weg', us.map(u => u.id)); if(n === 'net') n = us.length; clearSel(); UI.disb = null; overDirty = true;   // 'net': als gast online, de gastheer voert het zo uit
      toast(n + (n === 1 ? ' division disbanded' : ' divisions disbanded'), '', 'hud');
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
  return '<div class="setrow">' + chk('data-set', 'sound', SET.sound, 'Sound') + chk('data-set', 'music', SET.music, 'Music')
    + '<label class="vol">Volume <input type="range" min="0" max="1" step="0.05" value="' + SET.vol + '" data-set="vol" aria-label="Volume"></label>'
    + '</div><div class="gord"><span class="gl">Size of buttons and text</span><span class="gsegs">' + [[0.9, 'Small'], [1, 'Normal'], [1.12, 'Large']].map(([v, l]) => '<button class="gseg' + (sc === v ? ' on' : '') + '" data-ui="' + v + '">' + l + '</button>').join('') + '</span></div>'
    + det('beeld', ic('oog') + 'Display', '<div class="setrow">' + chk('data-set', 'cb', SET.cb, 'Colour blind', 'Thick borders and patterns on the map')
    + chk('data-set2', 'land', SET.land !== false, 'Landscape', 'Fields, forests and mountains when you zoom in')
    + chk('data-set2', 'o3', SET.o3 !== false, '3D figures', 'Cities, troops and ships as figures on the map')
    + chk('data-set2', 'nato', SET.nato !== false, 'NATO symbols', 'Boxes with a cross instead of pictures, like on a staff map')
    + chk('data-set2', 'fx', SET.fx !== false, 'Effects', 'Driving, fighting and explosions on the map, confetti and shaking')
    + chk('data-set2', 'fxmore', SET.fxmore === true, 'Extra effects', 'Also in other countries: waves, smoke and trails. Uses more power.')
    + chk('data-set2', 'banner', SET.banner === true, 'Big messages', 'Centre of the screen for war and conquest')
    + chk('data-set2', 'tips', SET.tips !== false, 'Help on buttons', 'Tooltip on hover or long press') + '</div>')
    + '<p class="help bron">Map: <a href="https://www.naturalearthdata.com" target="_blank" rel="noopener">Natural Earth</a> · cities: <a href="https://www.geonames.org" target="_blank" rel="noopener">GeoNames</a> (CC BY 4.0)</p>';   // de licentie van GeoNames vraagt om de naam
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
  ['Space', 'Pause / resume'], ['1 – 4', 'Speed'], ['Shift+1 … 9', 'Choose an army'], ['Click on troops', 'That group; once more: the whole army'], ['Click on the map', 'Selected troops move there or attack'], ['Drag', 'A figure to its target (right-click works too)'], ['Shift+click', 'Add a group'], ['Shift+drag', 'Box around your troops'],
  ['T', 'Army: attack, choose the target'], ['Enter', 'Army: start the attack now'], ['F', 'Army: defend'], ['G', 'General: what does he do for you? With an army selected: he takes over'], ['H', 'Army: stop'], ['C', 'Map to the army'], ['N', 'Next battle'],
  ['P', 'Troops'], ['B', 'Build'], ['A', 'Actions'], ['D', 'Diplomacy'], ['O', 'Overview'], ['L', 'Log'],
  ['Home', 'To your own country'], ['Arrows', 'Move the map'], ['5 – 9', 'Map mode'], ['M', 'Sound on / off'], ['Esc', 'Close, or the menu'], ['?', 'This overview']
];
const keysH = () => '<div class="kcols">' + [0, 1].map(col => '<div class="khelp">' + KEYS.filter(k => k[0] !== 'D' || document.querySelector('[data-sheet="dip"]')).filter((_, i, a) => (i < Math.ceil(a.length / 2)) === (col === 0)).map(([k, t]) => '<kbd>' + k + '</kbd><span>' + t + '</span>').join('') + '</div>').join('') + '</div>';
function renderKeys(){
  const el = $('keys');
  if(!UI.keys){ el.hidden = true; el.innerHTML = ''; return; }
  const how = UI.keys === 'how', X = '<button class="xclose" data-k="x" aria-label="Close">×</button>';
  el.innerHTML = '<div class="kpanel glass' + (how ? ' how' : '') + '">' + phead(how ? 'info' : 'toets', how ? 'How to play' : 'Shortcuts', X) + (how ? howH() + (isTouch ? '' : '<div class="foot"><button type="button" class="btn" data-k="keys">' + ic('toets') + 'Shortcuts</button></div>') : keysH()) + '</div>';
  el.hidden = false;
}
$('keys').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if(e.target === $('keys') || b){ sfx('tap'); UI.keys = !!b && b.dataset.k === 'keys'; renderKeys(); } });
function fullScreen(){ try{ if(document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); }catch(e){} }

/* ---- eigen vellen in het paneel: logboek en menu ---- */
let hudK = null;
function hudSheet(el){
  const k = UI.sheet; if(k !== 'log' && k !== 'set'){ hudK = null; return false; }
  const kop = headH;
  let h;
  if(k === 'log'){
    const L = G.log || [], f = UI.logF || 'all', cnt = {all:L.length}; for(const e of L) cnt[e.t] = (cnt[e.t] || 0) + 1;
    h = kop('boek', 'Log') + '<div class="gsegs logf">' + [['all', 'All']].concat(Object.keys(LOG_CAT).map(c => [c, LOG_CAT[c][0]])).map(([c, l]) => '<button class="gseg' + (f === c ? ' on' : '') + '" data-lf="' + c + '">' + l + '<i>' + (cnt[c] || 0) + '</i></button>').join('') + '</div>';
    const rows = []; let pd = -1;
    for(let i = L.length - 1; i >= 0 && rows.length < 120; i--){ const e = L[i]; if(f !== 'all' && e.t !== f) continue; rows.push(logRowH(e, i, e.d === pd)); pd = e.d; }
    h += rows.length ? '<div class="logl">' + rows.join('') + '</div>' : '<div class="blk empty">' + ic('boek') + '<span>' + (L.length ? 'No messages of this kind.' : 'Nothing to report yet. War and peace, conquests, losses and production will appear here.') + '</span></div>';
    h += '<div class="foot" style="align-items:center"><span class="mut" style="font-size:.78rem;flex:1 1 12rem">Click a line to go there on the map.</span>' + (L.length ? '<button class="btn sm" data-h="logclr">' + ic('prul') + 'Clear</button>' : '') + '</div>';
  } else {
    const hb = (a, icon, t, cls) => '<button class="btn' + (cls ? ' ' + cls : '') + '" data-h="' + a + '">' + ic(icon) + t + '</button>';
    h = kop('wiel', 'Menu') + '<div class="mgrid">'
      + hb('resume', 'speel', 'Resume') + (stratOn() ? hb('ol', 'duo', 'Play together', NET.rol ? 'pri' : '') : '') + (NET.rol === 'gast' ? '' : hb('save', 'schijf', 'Save') + hb('export', 'pijl', 'As a file'))
      + hb('keys', 'toets', 'Keys') + hb('intro', 'info', 'How to play')
      + hb('home', 'huis', 'My country') + hb('full', 'scherm', 'Full screen')
      + (NET.rol === 'gast' ? '' : UI.confirm === 'new' ? hb('new', 'vlag', NET.rol ? 'Sure? Your friend drops out' : 'Sure?', 'war') : hb('new', 'vlag', 'New game'))
      + (UI.confirm === 'menu' ? hb('menu', 'deur', NET.rol === 'gast' ? 'Sure?' : NET.rol ? 'Sure? Your friend drops out' : 'Sure? Game is lost', 'war') : hb('menu', 'deur', 'Main menu')) + '</div>'
      + (saveFailed ? '<p class="help warc" style="margin:.2rem 0 0">Saving fails (storage full or blocked in private mode). If you go to the main menu or close this window, this game is lost.</p>'
        : '<p class="help" style="margin:.2rem 0 0">' + (NET.rol === 'gast' ? 'The game is saved with ' + esc(netNaam(1)) + '.' : 'Your game is saved automatically.') + '</p>')
      + '<div class="sec">' + ic('wiel') + 'Settings</div>' + settingsH();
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
  else if(a === 'save'){ if(autosave(true)) toast('Game saved', 'good', 'hud'); }
  else if(a === 'export'){ exportGame(); }   // mislukt: autosave meldt het zelf, elke keer
  else if(a === 'keys'){ UI.keys = true; renderKeys(); }
  else if(a === 'intro'){ UI.keys = 'how'; renderKeys(); }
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
  menuSave = g && g.v === 5 && g.player && !g.over && MAPS[s.map] ? {c:g.player, day:g.day, map:s.map, diff:g.diff, name:((CACHE[s.map] && CACHE[s.map].countries[g.player]) || {}).name || g.en && s.name || fxeNames()[s.map + ':' + g.player] || g.player.toUpperCase()} : null;
  return menuSave;
}
function bestList(){
  let b = {}; try{ b = JSON.parse(localStorage.getItem('ve_best') || '{}'); }catch(e){}
  return Object.keys(b).map(k => { const [m, c] = k.split(':'); return {m, c, s:b[k], name:m === MAPNAME && CN[c] ? CN[c].name : ((CACHE[m] && CACHE[m].countries[c]) || {}).name || fxeNames()[k] || c.toUpperCase()}; }).filter(x => MAPS[x.m] && x.s > 0).sort((x, y) => y.s - x.s);
}
const mbig = (k, pic, t, sub, cls) => '<button type="button" class="mb' + (cls ? ' ' + cls : '') + '" data-m="' + k + '">' + pic + '<span><b>' + t + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span></button>';
const mtil = (k, icon, t, tip, n, cls) => '<button type="button" class="mti' + (cls ? ' ' + cls : '') + '" data-m="' + k + '" title="' + esc(tip) + '">' + ic(icon) + '<small>' + t + '</small>' + (n ? '<em>' + n + '</em>' : '') + '</button>';
const HOW_ALL = [['vrede', '<b>War</b>: justify it first (30 days), then your neighbours are half as angry.'], ['verbond', '<b>Coalition</b>: growing fast scares your neighbours. Together they form a coalition: attack one and the others help. A treaty with a member takes that country out.']];
const howH = () => '<div class="rules">' + CMD_HOW.concat(HOW_ALL).map(([i, t]) => '<p>' + ic(i) + '<span>' + t + '</span></p>').join('') + '</div>';
function renderMenu(mode){
  const el = $('menu');
  if(mode !== 'menu'){ if(!el.hidden){ el.hidden = true; menuSig = null; menuSave = undefined; } return; }
  const pg = UI.menuPage || 'main', back = '<div class="foot"><button class="btn" data-m="main">' + ic('deur') + 'Back</button></div>';
  const X = '<button class="xclose" data-m="main" aria-label="Back to the main menu" title="Back (Esc)">×</button>';
  let h = '<div class="mhead">' + LOGO('mlg') + '<div class="mt"><b>Iron Meridian</b><span>Grand strategy · 1936</span><small class="mpromise" title="No purchases. Your game stays on this device">Free · no account · no ads</small></div></div><div class="mpanel glass">';
  if(pg === 'rec'){
    const bests = bestList(), a = achGet(), got = ACH.filter(z => a[z.id]).length;
    let nd = 0; try{ nd = Object.keys(JSON.parse(localStorage.getItem('ve_daily') || '{}')).length; }catch(e){}
    h += phead('beker', 'Records', X) + '<div class="mpage"><div class="sec">' + ic('medaille') + 'Best scores<span class="sr">' + bests.length + (bests.length === 1 ? ' country' : ' countries') + '</span></div>'
      + (bests.length ? bests.slice(0, 8).map((b, i) => '<div class="rrow"><span class="num">' + (i + 1) + '</span><span class="wn">' + esc(b.name) + ' <span class="mut">· ' + MAPS[b.m].name + '</span></span><span class="medal m-' + rankOf(b.s).split(' ')[0].toLowerCase() + '" title="' + rankOf(b.s) + '">' + ic('medaille') + '<b>' + b.s + '</b></span></div>').join('')
        : '<div class="empty">' + ic('info') + '<span>No scores yet. After a victory or capitulation your best score per country appears here.</span></div>')
      + '<div class="sec">' + ic('tijd') + 'Daily challenges<span class="sr">' + nd + ' completed</span></div><div class="sec">'
      + '<div class="sec">' + ic('ster') + 'Achievements<span class="sr">' + got + '/' + ACH.length + '</span></div><div class="achs">'
      + ACH.map(z => '<div class="arow2' + (a[z.id] ? ' got' : '') + '">' + ic(z.ic) + '<span><b>' + z.t + '</b><small>' + z.d + (a[z.id] ? ' · ' + a[z.id] : '') + '</small></span></div>').join('') + '</div></div>' + back;
  } else if(pg === 'set'){
    h += phead('wiel', 'Settings', X) + settingsH() + '<div class="foot"><button class="btn" data-m="main">' + ic('deur') + 'Back</button><button class="btn" data-m="full">' + ic('scherm') + 'Full screen</button></div>';
  } else if(pg === 'how'){
    h += phead('info', 'How to play', X) + howH()
      + '<div class="foot"><button class="btn" data-m="main">' + ic('deur') + 'Back</button><button class="btn" data-m="keys">' + ic('toets') + 'Shortcuts</button></div>';
  } else if(pg === 'online'){ h += olMenuH(X, back);
  } else {
    const sv = saveInfo(), dl = dailyOf(), dd = dailyDone(), a = achGet(), got = ACH.filter(z => a[z.id]).length, bests = bestList();
    figInit();
    h += '<nav class="mbtns" aria-label="Main menu">'
      + (sv ? mbig('resume', '<span class="hflag big" style="--c:' + (sv.map === MAPNAME && CN[sv.c] ? colorOf(sv.c) : 'var(--accent)') + '"></span>', 'Continue', esc(sv.name) + ' · ' + fmtDate(sv.day) + ' · ' + (DIFF[sv.diff] || DIFF[1]).name, 'pri') : '')
      + mbig('new', figH('tank'), 'New game', '', sv ? '' : 'pri') + mbig('online', figH('wereld'), 'Online', 'Play together with a code')
      + '</nav><div class="mtis">' + mtil('daily', dd ? 'check' : 'tijd', 'Challenge', 'Today’s challenge: ' + dl.name + ' · ' + MAPS[dl.map].name + ' · ' + DIFF[dl.diff].name + (dd ? ' · completed' : ''), '', dd ? 'done' : '')
      + mtil('rec', 'beker', 'Records', got + ' of ' + ACH.length + ' achievements' + (bests.length ? ' · best score ' + bests[0].s : ''), got || '')
      + mtil('file', 'schijf', 'Load', 'Load a game you saved as a file') + mtil('set', 'wiel', 'Options', 'Sound, music and display') + mtil('how', 'info', 'How to play', 'The rules in short and all shortcuts') + '</div>';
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
  return R('Advantage', 'On top of the level: your production, army limit and combat strength', 'help', OPT_HELP) + R('Opposition', 'Production of the computer countries', 'ai', OPT_AI)
    + (UI.opt.help > 0 || UI.opt.ai < 0 ? '<p class="help mut">Like this your score does not count for the records.</p>' : '');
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
const LV_CMD = ['The general wins almost everything on his own', 'The general wins small wars, you win the big ones', 'Stronger enemies: your plans make the difference', 'The general only holds the line: attacking is up to you'];
// drie aanraders: het sterkste land dat op dit niveau makkelijk, gemiddeld en moeilijk is
let AANR = null;
function aanraders(){
  const k = MAPNAME + ':' + UI.diff;
  if(AANR && AANR.k === k) return AANR.v;
  const v = [null, null, null];
  for(const c of powRank().o){ const i = Math.min(2, chanceOf(c, UI.diff).k); if(!v[i]) v[i] = c; if(v[0] && v[1] && v[2]) break; }
  AANR = {k, v};
  return v;
}
/* de landkaart: land, niveau, Speel. De rest zit onder Meer */
function renderPick(mode){
  const el = $('pickcard');
  if(mode !== 'pick'){ if(!el.hidden){ el.hidden = true; pickSig = null; } return; }
  figInit();
  const R = powRank(), c = UI.pick && CN[UI.pick] ? UI.pick : null, dl = dailyOf(), daily = UI.dailyKey === dl.key && dl.map === MAPNAME && dl.c === c, fabs = x => Math.round(CN[x].f / FAB_ADD), kl = k => ['g', 'y', 'r', 'r'][k];
  const X = (k, t) => '<button type="button" class="xclose" data-pk="' + k + '" aria-label="' + t + '" title="' + t + ' (Esc)">×</button>', dot = k => '<i class="ldot ' + kl(k) + '"></i>';
  const S = (icon, v, tip) => '<span title="' + tip + '">' + ic(icon) + '<b>' + v + '</b></span>', sg = (on, attr, t, tip) => '<button type="button" class="gseg' + (on ? ' on' : '') + '" aria-pressed="' + on + '" ' + attr + (tip ? ' title="' + tip + '"' : '') + '>' + t + '</button>';
  let h;
  if(!c){
    h = '<div class="pkh">' + ic('vlag') + '<span class="hn"><b>Choose your country</b><small>Tap the map, or pick one</small></span>' + X('back', 'Back to the main menu') + '</div><div class="recs">'
      + aanraders().map((x, i) => x ? '<button type="button" class="rec" data-pc="' + x + '"><span class="hflag big" style="--c:' + colorOf(x) + '"></span><b>' + esc(cname(x)) + '</b><small>' + dot(i) + ['Easy', 'Medium', 'Challenge'][i] + '</small></button>' : '').join('') + '</div>';
  } else {
    const rk = R.i[c] + 1, N = CIDS.length, chn = chanceOf(c, UI.diff), best = bestOf(MAPNAME, c, UI.dailyKey ? 1936 : UI.year), tier = rk <= Math.max(5, Math.round(N * 0.12)) ? 'Great power' : rk <= Math.round(N * 0.4) ? 'Medium power' : 'Small country';
    h = '<div class="pkh"><span class="hflag big" style="--c:' + colorOf(c) + '"></span><span class="hn"><b>' + esc(cname(c)) + '</b><small title="' + esc('Odds: ' + chn.lab + '. ' + chn.why) + '">' + dot(chn.k) + chn.lab + ' · ' + tier + '</small></span>' + X('none', 'Choose another country') + '</div>'
      + '<div class="pst">' + S('prov', CPROV[c].length, 'Provinces') + S('fab', fabs(c), 'Factories') + S('leger', startDivs(c), 'Divisions') + S('fi', startWings(c), 'Wings') + (best ? S('medaille', best, 'Your record with this country: ' + rankOf(best)) : '') + '</div>'
      + (daily ? '<div class="alert own">' + ic('tijd') + '<span><b>Today’s challenge</b> · ' + DIFF[dl.diff].name + '</span></div>' : '');
  }
  h += (OL.straks ? '<div class="alert own">' + ic('duo') + '<span><b>Play together</b> · you get a code as soon as the game starts</span></div>' : '')
    + '<div class="nvs" role="group" aria-label="Level">' + DIFF.map((d, i) => '<button type="button" class="nv l' + i + (UI.diff === i ? ' on' : '') + '" data-pd="' + i + '" aria-pressed="' + (UI.diff === i) + '" title="' + esc(d.desc) + '">' + CHV(i + 1) + '<small>' + d.name + '</small></button>').join('') + '</div>'
    + '<p class="nvt">' + LV_CMD[UI.diff] + '</p>'
    + '<div class="pmap"><span class="gsegs">' + Object.keys(MAPS).map(m => sg(MAPNAME === m, 'data-pm="' + m + '"', MAPS[m].name)).join('') + '</span>' + (MAPNAME === 'europe' && !UI.dailyKey ? '<span class="gsegs">' + [1936, 1939].map(y => sg(UI.year === y, 'data-py="' + y + '"', y, y === 1939 ? 'After the Anschluss, Munich and the annexation of Albania (approximate borders)' : '')).join('') + '</span>' : '')
    + '<button type="button" class="gseg more' + (UI.pkMore ? ' on' : '') + '" data-pk="meer" aria-expanded="' + !!UI.pkMore + '">' + ic('wiel') + 'More</button></div>';
  if(UI.pkMore){
    const nb = c ? pickNbrs(c) : [], f0 = c ? CN[c].f : 0, rel = x => CN[x].f > f0 * 1.25 ? 2 : CN[x].f < f0 * 0.8 ? 0 : 1;
    h += '<div class="pmo">' + pickExtraH() + ''
      + (nb.length ? '<div class="pnb" title="Green: weaker than you. Red: stronger">' + nb.slice(0, 12).map(x => '<button type="button" class="pkc" data-pc="' + x + '">' + dot(rel(x)) + '<span class="wn">' + esc(cname(x)) + '</span></button>').join('') + '</div>' : '') + (c ? '<div class="pkinfo">' + pickInfoH(c, UI.diff) + '</div>' : '') + '<p class="help pdesc">' + esc(DIFF[UI.diff].name + ': ' + DIFF[UI.diff].desc) + '</p></div>';
  }
  h += c ? '<button type="button" class="btn pri wide pgo" data-pk="start">' + ic('speel') + 'Play</button>' : '<div class="foot"><button type="button" class="btn sm" data-pk="rnd" title="A random country">' + ic('doel') + 'Surprise me</button><button type="button" class="btn sm" data-pk="daily" title="Every day the same country and level for everyone">' + ic('tijd') + 'Challenge</button></div>';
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
  G.paused = true;   // eerst je plan maken, dan pas de tijd starten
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
  if(mode === 'load'){ if(!v.classList.contains('on') || v.classList.contains('thru')){ v.querySelector('b').textContent = 'Iron Meridian'; $('veilT').textContent = 'Loading map…'; v.classList.remove('thru'); v.classList.add('on'); } }
  else if(performance.now() >= veilHold) v.classList.remove('on');
  const paused = !!(G && G.paused && !G.over), ptag = paused && !cardBlock() && !UI.winShown;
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
    const me = G.player, h = '<span class="hflag" style="--c:' + colorOf(me) + '"></span><span class="hn"><b>' + esc(cname(me)) + '</b><small>' + DIFF[G.diff].name + (G.assisted ? ' (own game)' : '') + ' · ' + MAPS[MAPNAME].name + '</small></span>';
    if(h !== natSig){ natSig = h; $('hudNat').innerHTML = h; $('hudNat').title = 'Overview of ' + cname(me) + ' (O)'; }
    if(!G.over){ trendTick(); renderNews(); }
    if(UI.sheet === 'log') UI.logSeen = G.logN || 0;
    const un = (G.logN || 0) - (UI.logSeen || 0), bd = $('logBadge'), bt = un > 9 ? '9+' : '' + un;
    bd.hidden = un <= 0; if(bd.textContent !== bt) bd.textContent = bt;
    const nd = aanbod().length, db = $('dipBadge'); db.hidden = !nd; if(db.textContent !== '' + nd) db.textContent = nd;
  } else hudG = null;
  renderAlerts(); renderMenu(mode); renderPick(mode);
}

/* ---- sneltoetsen ---- */
const HKEY = {g:'auto', p:'prod', b:'build', a:'spec', d:'dip', o:'info', l:'log'};
function setSpeed(v){ if(!G || G.over) return; act('tempo', v); renderBar(); }
function stripClick(act){ const b = $('strip').querySelector('[data-act="' + act + '"],[data-cmd="' + act + '"]'); if(b && !b.disabled) b.click(); }
// Tab: naar het volgende gevecht; zijn er geen gevechten, dan langs het front
function nextFront(dir){
  const me = G.player;
  let ps = [...new Set((G.battles || []).filter(b => b.att === me || b.def === me).map(b => b.t))], what = 'Battle at ';
  if(!ps.length){
    const fr = owned(me).filter(p => ADJ[p].some(n => G.ctrl[n] !== me && atWar(me, G.ctrl[n]))), stp = Math.max(1, Math.ceil(fr.length / 8));
    ps = fr.filter((_, i) => i % stp === 0); what = 'Front at ';
  }
  if(!ps.length){ toast('No battles and no front: you are not at war anywhere', '', 'hud'); return; }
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
  const dg = /^(?:Digit|Numpad)([1-9])$/.exec(e.code || '');
  if(stratOn() && cmdKey(e, dg, lk)) return;   // Commandant: legers kiezen en opdrachten geven
  if(e.ctrlKey || e.metaKey || e.altKey) return;   // sneltoetsen van de browser met rust laten
  if(e.code === 'Space'){ e.preventDefault(); if(tn === 'BUTTON') tg.blur(); togglePause(); }
  else if(k >= '1' && k <= '4'){ act('tempo', +k); if(!cardBlock() && !UI.winShown) act('pauze', false); renderBar(); }   // achter het eindverslag of de Snelstart loopt het spel niet
  else if(k === '+' || k === '='){ setSpeed(G.speed + 1); }
  else if(k === '-' || k === '_'){ setSpeed(G.speed - 1); }
  else if(k === 'Escape'){
    if(UI.target || UI.kader){ UI.target = null; UI.kader = false; }
    else if(UI.sheet){ UI.sheet = null; UI.armAct = null; }
    else if(UI.sel.size || UI.selAir.size || UI.info || UI.off || UI.seaz != null){ clearSel(); UI.info = null; UI.off = null; UI.seaz = null; UI.confirm = null; }
    else if(UI.army || UI.fleet || UI.airp) selArmy(null);
    else if(!cardBlock() && !UI.winShown) UI.sheet = 'set';
    sheetSig = ''; stripSig = null; renderAll();
  }
  else if(lk === 'm'){ const on = !(SET.sound || SET.music); setSound(on); setMusic(on); sheetSig = ''; toast(on ? 'Sound on' : 'Sound off', '', 'mute'); }
  else if(HKEY[lk] && !(lk === 'g' && UI.sel.size)){
    const s = HKEY[lk]; if(!document.querySelector('#bar [data-sheet="' + s + '"]')) return;
    sfx('tap'); UI.sheet = UI.sheet === s ? null : s; UI.target = null; UI.armAct = null; sheetSig = ''; renderAll();
  }
  else if(k === 'Home'){ e.preventDefault(); fitCountry(G.player); }
  else if(k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown'){
    if(tn === 'INPUT') return;
    e.preventDefault(); TW = null;
    const st = 90 * V.k * (e.shiftKey ? 3 : 1);
    V.cx += (k === 'ArrowLeft' ? -st : k === 'ArrowRight' ? st : 0); V.cy += (k === 'ArrowUp' ? -st : k === 'ArrowDown' ? st : 0); lastWheel = performance.now();   // telt als slepen: niet bij elke toetsherhaling de hele kaart opnieuw tekenen
    clampView(); applyView(); hideTip();
  }
  else if(k === 'Tab') return;   // Commandant: Tab loopt langs de knoppen, N gaat naar het volgende gevecht
  else if(lk === 'n') nextFront(e.shiftKey ? -1 : 1);
  else if(UI.sel.size && lk === 'h') stripClick('halt');
  else if(UI.sel.size && lk === 'g') stripClick('vrijsel');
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
  const hud = $('hud'), ck = $('clock'), HKL = {auto:'G', prod:'P', build:'B', spec:'A', dip:'D', info:'O', log:'L', set:'Esc'};
  hud.insertBefore($('status'), $('news')); hud.insertBefore($('warBtn'), $('news'));
  ck.prepend($('playBtn')); ck.append($('speedBtn')); ck.append($('date'));
  $('speedBtn').insertAdjacentHTML('afterend', '<span id="spds" role="group" aria-label="Speed">' + [1, 2, 3, 4].map(v => '<button type="button" data-spd="' + v + '" title="Speed ' + v + ' (' + v + ')">' + v + '×</button>').join('') + '</span>');
  $('spds').addEventListener('click', e => { const b = e.target.closest('[data-spd]'); if(b) setSpeed(+b.dataset.spd); });
  $('dock').prepend($('pausetag'));
  // twee eigen knoppen achteraan in de knoppenbalk: Logboek en Menu (hier aangemaakt, zodat de HTML van de balk ongemoeid blijft)
  $('bar').insertAdjacentHTML('beforeend', '<button class="ib wl" data-sheet="log" type="button" aria-label="Log"><svg class="ic" viewBox="0 0 24 24"><path fill="currentColor" d="M5 2.5h12.5A1.5 1.5 0 0 1 19 4v14.5H6.6a1.1 1.1 0 0 0 0 2.2H19V22H6.4A2.9 2.9 0 0 1 3.5 19.1V4A1.5 1.5 0 0 1 5 2.5z"/><path class="icd" d="M7.5 6h8v1.6h-8zM7.5 9.4h8V11h-8z"/></svg><span class="lbl">Log</span><i class="badge" id="logBadge" hidden></i></button>'
    + '<button class="ib wl" data-sheet="set" type="button" aria-label="Menu and settings"><svg class="ic" viewBox="0 0 24 24"><path fill="currentColor" d="M10.4 1.6h3.2l.5 2.6 1.9.8 2.2-1.5 2.3 2.3-1.5 2.2.8 1.9 2.6.5v3.2l-2.6.5-.8 1.9 1.5 2.2-2.3 2.3-2.2-1.5-1.9.8-.5 2.6h-3.2l-.5-2.6-1.9-.8-2.2 1.5-2.3-2.3 1.5-2.2-.8-1.9-2.6-.5v-3.2l2.6-.5.8-1.9-1.5-2.2 2.3-2.3 2.2 1.5 1.9-.8z"/><path class="icd" d="M12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 1 0 0-6.8z"/></svg><span class="lbl">Menu</span></button>');
  for(const k of ['log', 'set']) document.querySelector('#bar [data-sheet="' + k + '"]').addEventListener('click', () => { if(!G) return; UI.sheet = UI.sheet === k ? null : k; UI.target = null; sheetSig = ''; renderAll(); });
  for(const b of document.querySelectorAll('#bar [data-sheet]')){
    const k = HKL[b.dataset.sheet]; if(!k) continue;
    b.insertAdjacentHTML('beforeend', '<kbd class="hk">' + k + '</kbd>'); b.title = (b.getAttribute('aria-label') || '') + ' (' + k + ')';
  }
  $('speedBtn').title = 'Speed: tap to go faster';
  $('hudNat').addEventListener('click', () => { if(!G) return; UI.sheet = UI.sheet === 'info' ? null : 'info'; sheetSig = ''; renderAll(); });
  $('news').addEventListener('click', () => { if(!G || G.over) return; UI.sheet = UI.sheet === 'log' ? null : 'log'; sheetSig = ''; renderAll(); });
  $('pausetag').addEventListener('click', () => { sfx('tap'); togglePause(); renderAll(); });
  for(const id of ['hud', 'bar']) $(id).addEventListener('click', e => { if(e.target.closest('button')) sfx('tap'); });
  if(SET.ui && SET.ui !== 1) applyUiScale();
}
