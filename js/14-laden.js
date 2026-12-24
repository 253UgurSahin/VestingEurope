'use strict';
/* ================= laden, opslaan, wisselen ================= */
async function switchMap(name, force){
  if(MAPNAME === name && !force && DATA) return;
  UI.loading = true; UI.pick = null; stripSig = null; renderAll();
  try{
    await loadMap(name);
    UI.loading = false; UI.err = null;
    G = null; allFills(); fitAll(true);
  }catch(err){
    UI.loading = false; UI.err = String(err.message || err);
  }
  stripSig = null; renderAll();
}
let saveFailed = false, lastSave = -1e9, lastBak = -1e9;
function autosave(manual){   // geeft terug of het gelukt is
  if(!G || G.over || NET.rol === 'gast') return false;   // als gast: het spel is van de gastheer
  menuSave = undefined;
  try{
    const now = performance.now(); lastSave = now;
    if(manual || now - lastBak > 180000){ const cur = localStorage.getItem(SAVE_KEY); if(cur){ localStorage.setItem(SAVE_KEY + '.bak', cur); lastBak = now; } }   // vorige versie als reserve, hooguit om de drie minuten
    localStorage.setItem(SAVE_KEY, JSON.stringify({map:MAPNAME, name:CN[G.player].name, G}));   // name: het hoofdmenu kent de landnaam ook als deze kaart nog niet geladen is
    saveFailed = false;
    return true;
  }catch(e){
    if(!saveFailed || manual){ saveFailed = true; sheetSig = ''; toast('Opslaan lukt niet (opslag vol of geblokkeerd in privémodus): je voortgang blijft alleen in dit venster', 'war', 'save'); }
    return false;
  }
}
// welk soort waarde hoort in welk veld? Iets anders in een bestand (beschadigd of aangepast) valt weg: het spel begint dat onderdeel dan opnieuw
const G_OBJ = 'fac dmg forts hold wars peaceCd ae wg aiJust aggr stats kill wlast cardCd start rel relB relM pact access ally prot protD dipCd navy raid res infra bld gen fs ez over2 airEng navT ovT warnT intD shock truce tr ends fdm'.split(' ');
const G_LST = 'air battles tmpl cards obj lend armies off weak fleets rq bq log newAch bond'.split(' ');
function soortSchoon(g){
  const isO = v => !!v && typeof v === 'object' && !Array.isArray(v);
  for(const k of G_OBJ) if(g[k] !== undefined && !isO(g[k])) delete g[k]; for(const k of G_LST) if(g[k] !== undefined) Array.isArray(g[k]) ? g[k] = g[k].filter(x => k === 'tmpl' || k === 'newAch' ? x != null : isO(x)) : delete g[k];
  if(g.obj) g.obj = g.obj.filter(o => hasK(DOELLOON, o.k) && (o.c == null || hasK(CN, o.c))); if(g.cards) g.cards = g.cards.filter(c => typeof c.k === 'string' && (c.e == null || hasK(CN, c.e)) && (c.p == null || hasK(P, c.p)));
  g.hold ||= {}; g.peaceCd ||= {}; if(g.stats) for(const k of ['lost', 'caps', 'coal', 'wins', ...Object.keys(g.stats)]) if(!Number.isFinite(g.stats[k])) g.stats[k] = 0;
  for(const k of ['ae', 'wg', 'aiJust', 'rel', 'relB', 'relM', 'pact', 'access', 'ally', 'prot', 'protD']) if(g[k]) for(const c in g[k]){ const v = g[k][c]; if(!hasK(CN, c) || !(k === 'relM' ? isO(v) : k === 'prot' ? hasK(CN, v) : Number.isFinite(v))) delete g[k][c]; }   // per land: een getal (dag of houding), behalve de redenen (relM) en de beschermheer (prot)
  const okT = t => isO(t) && hasK(CN, t.by) && Number.isFinite(t.day);   // vredesverdragen: per verliezer de laatste, met de vorige erachter
  if(g.tr) for(const c in g.tr){ if(!hasK(CN, c) || !okT(g.tr[c])){ delete g.tr[c]; continue; } for(let t = g.tr[c]; t; t = t.prev) if(t.prev !== undefined && !okT(t.prev)) delete t.prev; }
  const lid = new Set(); if(g.bond) g.bond = g.bond.filter(b => { if(!hasK(CN, b.t) || !Array.isArray(b.l)) return false; b.l = b.l.filter(x => hasK(CN, x) && x !== b.t && x !== g.player && !lid.has(x) && lid.add(x)); if(!Number.isFinite(b.go)) b.go = null; if(!Number.isFinite(b.rust)) b.rust = 0; return b.l.length > 1; });   // coalities: elk land in hooguit één
  if(!Number.isInteger(g.diff) || !DIFF[g.diff]) g.diff = 1; if(g.just && (!isO(g.just) || !hasK(CN, g.just.c))) g.just = null; if(g.over != null && typeof g.over !== 'string') g.over = null;
  for(const c of CIDS){ const n = g.nations[c]; for(const [k, d] of [['capB', 8], ['mobil', 0], ['cp', 25], ['ro', 0], ['blitz', -1], ['ppd', 0]]) if(!Number.isFinite(n[k])) n[k] = d; if(!Array.isArray(n.q)) n.q = []; n.q = n.q.filter(isO); if(!isO(n.cd)) n.cd = {}; if(!isO(n.tech)) n.tech = {}; for(const k of ['inf', 'arm', 'air']) if(!Number.isFinite(n.tech[k])) n.tech[k] = 0;
    if(n.plan !== undefined && !(isO(n.plan) && hasK(CN, n.plan.x) && n.plan.x !== c && Number.isFinite(n.plan.go))) delete n.plan; if(n.foc !== undefined && !(isO(n.foc) && (n.foc.x == null || hasK(CN, n.foc.x)) && Number.isFinite(n.foc.d))) delete n.foc; if(n.kar !== undefined && !hasK(KAR, n.kar)) delete n.kar; }   // oorlogsplan, vijand van de maand en karakter (05b-strategie.js)
}
// is dit een bruikbaar opgeslagen spel voor de geladen kaart? Repareert kleine gebreken, weigert kapotte data
function validSave(s){
  if(!s || typeof s !== 'object' || !s.G || typeof s.G !== 'object' || s.G.v !== 5 || !MAPS[s.map]) return false;
  const g = s.G;
  cleanStrings(g);   // tekst uit een bestand komt later in de pagina: geen HTML-tekens, geen __proto__
  g.year = g.year === 1939 && s.map === 'europe' ? 1939 : 1936;
  g.opt = {help:optClean(g.opt && g.opt.help), ai:optClean(g.opt && g.opt.ai)}; g.assisted = g.opt.help > 0 || g.opt.ai < 0;
  if(!g.ctrl || !g.nations || !Array.isArray(g.units) || !CN[g.player]) return false;
  if(!PIDS.every(p => p in g.ctrl && CN[g.ctrl[p]])) return false;
  if(!CIDS.every(c => g.nations[c] && typeof g.nations[c] === 'object')) return false;
  if(!Number.isFinite(g.day) || g.day < 0) return false;
  soortSchoon(g);
  g.units = g.units.filter(u => u && hasK(P, u.loc) && hasK(CN, u.c) && Number.isFinite(u.hp) && (u.tp in ITEMS || FIXT[u.tp] || !u.tp));
  g.air = Array.isArray(g.air) ? g.air.filter(w => w && hasK(P, w.base) && hasK(CN, w.c) && hasK(AIR, w.t)) : []; for(const w of g.air){ if(w.zone != null && !hasK(P, w.zone)) w.zone = null; if(!hasK(P, w.z)) w.z = w.base; if(!(w.hp > 0 && w.hp <= 100)) w.hp = 100; }
  for(const u of g.units){ if(!(u.hp > 0 && u.hp <= 100)) u.hp = clamp(u.hp || 100, 1, 100); if(!Array.isArray(u.path)) u.path = []; if(!Number.isFinite(u.prog)) u.prog = 0; }
  g.fac ||= {}; g.dmg ||= {}; g.forts ||= {}; g.wars ||= {}; g.battles = []; g.frac = Number.isFinite(g.frac) ? g.frac : 0;
  for(const p of PIDS) if(!Number.isFinite(g.fac[p])) g.fac[p] = 0;
  for(const k of Object.keys(g.wars)){ const [a, b] = k.split('|'); if(!CN[a] || !CN[b] || a === b) delete g.wars[k]; }
  if(!Number.isFinite(g.nid)) g.nid = g.units.reduce((m, u) => Math.max(m, u.id || 0), 0) + 1;
  if(!Number.isFinite(g.speed) || g.speed < 1 || g.speed > 4) g.speed = 1;
  return true;
}
// tekst uit een bewaard of geladen spel komt later als HTML in de pagina (namen, doelen, land-id's): haal de tekens weg waarmee je
// er elementen van kunt maken, en de sleutel __proto__. Zo kan een bestand van een ander geen HTML of prototype-vervuiling inbrengen.
function cleanStrings(o, depth){
  if(!o || typeof o !== 'object' || (depth || 0) > 12) return;
  for(const k of Object.keys(o)){
    if(k === '__proto__' || k === 'constructor' || k === 'prototype'){ delete o[k]; continue; }
    const v = o[k];
    if(typeof v === 'string'){ if(/[<>"`]/.test(v)) o[k] = v.replace(/[<>"`]/g, ''); }
    else if(v && typeof v === 'object') cleanStrings(v, (depth || 0) + 1);
  }
}
/* een spel als bestand bewaren en weer laden (voor als de browser zijn gegevens wist, of op een ander apparaat) */
function exportGame(){
  if(!G) return;
  try{
    const name = 'vesting-europa-' + G.player + '-dag' + Math.floor(G.day) + '.json';
    const body = JSON.stringify({app:'vesting-europa', format:1, exported:new Date().toISOString(), map:MAPNAME, G});
    const url = URL.createObjectURL(new Blob([body], {type:'application/json'}));
    const a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    toast('Spel bewaard als bestand: ' + name, 'good', 'exp');
  }catch(e){ toast('Bewaren als bestand lukt niet in deze browser', 'war', 'exp'); }
}
async function importGameFile(file){
  if(!file) return;
  if(file.size > 20 * 1024 * 1024){ toast('Dit bestand is te groot voor een spel van Vesting Europa', 'war', 'imp'); return; }
  let o;
  try{ o = JSON.parse(await file.text()); }catch(e){ toast('Dit bestand is geen geldig spelbestand', 'war', 'imp'); return; }
  if(!o || o.app !== 'vesting-europa' || !o.G || typeof o.G !== 'object' || !MAPS[o.map]){ toast('Dit bestand is geen spel van Vesting Europa', 'war', 'imp'); return; }
  if(o.G.v !== 5){ toast('Dit spel komt van een andere versie van Vesting Europa en kan niet worden geladen', 'war', 'imp'); return; }
  UI.menuPage = 'main'; menuSig = null;
  await loadSaved({map:o.map, G:o.G});
  if(G) autosave();   // meteen ook in deze browser bewaren
}
$('importFile').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; importGameFile(f); });
// vanuit de dagelijkse gang van zaken: op echte tijd begrensd, want op hoge snelheid vliegen de dagen voorbij
function autosaveIdle(){ if(performance.now() - lastSave < 20000) return; lastSave = performance.now(); if(window.requestIdleCallback) requestIdleCallback(() => autosave(), {timeout:2000}); else setTimeout(autosave, 0); }
/* een spel van vóór de fijnere kaart (324 of 1576 provincies): elke oude provincie is nu een groepje nieuwe, zie <kaart>-oud.json. Land, fabrieken,
   bunkers en verdragen verhuizen mee; ieder land krijgt naar verhouding meer divisies (DIVF), net als in een nieuw spel. Wat onderweg of in voorbereiding was
   begint opnieuw. Geeft true als er iets is overgezet; past het spel niet bij de tabel, dan beslist validSave. */
async function verhuis(s){
  const g = s.G; if(!g.ctrl || typeof g.ctrl !== 'object' || PIDS.every(p => hasK(g.ctrl, p))) return false;
  const r = await fetch(MAPS[s.map].file.replace('.json', '-oud.json')); if(!r.ok) return false;
  const T = (await r.json()).p, oud = Object.keys(T), isO = v => !!v && typeof v === 'object' && !Array.isArray(v), arr = v => Array.isArray(v) ? v.filter(isO) : [];
  if(!oud.every(o => hasK(g.ctrl, o)) || Object.keys(g.ctrl).length !== oud.length || !isO(g.nations)) return false;   // nog ouder, of kapot
  const van = {}, gr = {}, kop = o => hasK(gr, o) ? gr[o][0] : null; for(const o of oud) for(const p of T[o]) if(!(p in van)){ van[p] = o; (gr[o] ||= []).push(p); }
  if(!PIDS.every(p => van[p])) return false; for(const o in gr) gr[o].sort((a, b) => SW[b] - SW[a] || P[b].ar - P[a].ar);   // de stad voorop
  const per = m => { const n = {}; if(isO(m)) for(const p of PIDS) if(hasK(m, van[p])) n[p] = m[van[p]]; return n; }, w = p => Math.sqrt(P[p].ar || 1)*STER_W[STAR[p]], fac = isO(g.fac) ? g.fac : {};
  for(const k of ['ctrl', 'dmg', 'forts', 'hold', 'rad', 'infra', 'shock', 'intD']) if(g[k]) g[k] = per(g[k]);
  g.fac = {}; for(const o in gr){ const t = gr[o].reduce((s, p) => s + w(p), 0); for(const p of gr[o]) g.fac[p] = (+fac[o] || 0)*w(p)/t; }
  if(isO(g.bld)){ const n = {}; for(const o in g.bld) if(kop(o)) n[kop(o)] = g.bld[o]; g.bld = n; }
  // divisies: verdeeld over het groepje, met er naar verhouding divisies bij
  const at = {}, rest = {}, bij = new Map(), zet = u => { const L = gr[u.loc], i = at[u.loc] = (at[u.loc] ?? -1) + 1; return L[i % L.length]; }, us = [];
  g.nid = Math.max(Number.isFinite(g.nid) ? g.nid : 0, 1 + arr(g.units).reduce((m, u) => Math.max(m, u.id || 0), 0));
  for(const u of arr(g.units)){
    if(!hasK(gr, u.loc)) continue; const n = Object.assign({}, u, {path:[], att:null, prog:0, air:false, g:null, man:false}); us.push(Object.assign(n, {loc:zet(u)}));
    rest[u.c] = (rest[u.c] || 0) + DIVF - 1; for(; rest[u.c] >= 1; rest[u.c]--){ const id = g.nid++; us.push(Object.assign({}, n, {id, loc:zet(u)})); bij.set(u.id, (bij.get(u.id) || []).concat(id)); }
  }
  g.units = us; for(const a of arr(g.air)){ a.base = kop(a.base); a.zone = null; a.z = a.base; }
  for(const c in g.nations){ const n = g.nations[c]; if(!isO(n)) continue; if(Array.isArray(n.base)) n.base = n.base.flatMap(o => hasK(gr, o) ? gr[o] : []); if(Number.isFinite(n.capX)) n.capX = Math.round(n.capX*DIVF); if(Array.isArray(n.q)) for(const q of n.q) if(isO(q) && q.at) q.at = kop(q.at) || undefined; delete n.nkAim; }
  for(const a of arr(g.armies)){
    if(Array.isArray(a.ids)) a.ids = a.ids.flatMap(id => [id, ...(bij.get(id) || [])]); const o = isO(a.plan) ? a.plan : {}, d = kop(o.k === 'def' ? o.at : o.goal); delete a.sec; delete a.ord;
    a.plan = o.k === 'att' && d ? {k:'att', goal:d, st:'prep', pr:0} : o.k === 'def' ? {k:'def', at:d} : {k:'vrij'};
  }
  g.bq = arr(g.bq).map(b => Object.assign(b, {p:kop(b.p)})).filter(b => b.p); for(const f of arr(g.fleets)) f.zone = null; if(isO(g.gen)) g.gen.goal = kop(g.gen.goal); if(isO(g.kill)) for(const k in g.kill) g.kill[k] = Math.round(g.kill[k]*DIVF);
  for(const k of ['cards', 'off', 'weak', 'battles']) g[k] = []; for(const k of ['ovT', 'over2', 'fdm', 'navT']) g[k] = {}; delete g.intN;
  return true;
}
async function loadSaved(s0){
  const s = s0 || readSave();
  if(!s || !s.G || s.G.v !== 5 || !MAPS[s.map]){ toast('Opgeslagen spel kon niet worden geladen', 'war'); return; }
  try{
    UI.loading = true; renderAll();
    await loadMap(s.map);
    const over = await verhuis(s).catch(() => false);
    UI.loading = false;
    if(!validSave(s)){ toast('Dit opgeslagen spel hoort bij een oude ' + MAPS[s.map].name.toLowerCase() + 'kaart of is beschadigd en kan niet worden geladen', 'war', 'beslis'); renderAll(); return; }
    const prevG = G;
    G = s.G; G.paused = true;
    // kaartverbindingen kunnen veranderd zijn: routes die niet meer bestaan worden geschrapt
    for(const u of G.units || []){
      let ok = true, x = u.loc;
      for(const nx of u.path || []){ if(!ADJ[x] || !ADJ[x].includes(nx)){ ok = false; break; } x = nx; }
      if(!ok){ u.path = []; u.prog = 0; }
      if(u.att && !(ADJ[u.loc] || []).includes(u.att) && !u.air) u.att = null;
    }
    try{ if(over) economy(true); onGameLoaded(true); if(!s0) netHervat(); if(over) toast('Je spel is overgezet naar de nieuwe kaart met ' + PIDS.length + ' provincies', 'good', 'beslis'); }
    catch(err){ G = prevG; onError(err, 'laden'); if(G) onGameLoaded(false); else { allFills(); fitAll(); renderAll(); } }
  }catch(err){ UI.loading = false; toast('Opgeslagen spel kon niet worden geladen', 'war'); renderAll(); }
}
function clearToasts(){ $('toasts').innerHTML = ''; hideBanner(); }
function toMenu(){ if(G && !G.over) autosave(); UI.menuPage = 'main'; toPick(true); }   // terug naar het hoofdmenu (het spel is opgeslagen: Doorgaan)
function toPick(menu){
  netStop();   // wie teruggaat naar het menu verlaat ook de kamer
  clearToasts();
  if(menu !== true) UI.menuPage = 'pick';
  G = null; UI.pick = null; UI.sheet = null; UI.target = null; UI.info = null; UI.confirm = null; UI.winShown = false; clearSel();
  UI.mapMode = 'pol'; menuSave = undefined;   // de kaartmodus hoort bij het spel: menu, landkeuze en een nieuw spel beginnen in Politiek
  allFills(); fitAll(); stripSig = null; renderAll();
}
function onGameLoaded(focus){
  clearToasts(); warsChanged(); ownDirty = true; POWC = null; AIRBY = null; ZP = null;
  clearSel(); UI.info = null; UI.target = null; UI.sheet = null; UI.confirm = null; UI.winShown = false; UI.army = UI.fleet = UI.off = UI.rqA = UI.seaz = null; UI.airp = false;
  RZ = ZONE_KM / KM; computeSupply(true); polInit(); buildIdx();   // eenheid-indexen meteen opbouwen: limieten en tellers kloppen ook vóór de eerste dagtik
  allFills(); stripSig = null; sheetSig = '';
  if(focus) fitCountry(G.player);
  if(!SET.strat && !SET.easy && G.day === 0 && !G.kl0){ G.kl0 = 1; nat(G.player).auto = true; }   // Klassiek: ook hier begint de generaal aan; zet je hem uit (Overzicht), dan blijft hij uit
  if(!SET.strat || SET.easy){ navSane(); navInit(); }   // de vloot vaart in elke speelstijl
  if(SET.strat && !SET.easy) stratInit();   // vóór het tekenen: de schermen lezen de legers en de rij
  renderAll();
  if(ezLoaded()) return;   // eenvoudige stand: generaal aan, uitleg bij het eerste spel
  if(G.day === 0 && !stratOn()) toast('Welkom in ' + cname(G.player) + '. Begin met de eerste stappen onderaan', '');
}
addEventListener('visibilitychange', () => { if(document.hidden) autosave(); });
addEventListener('pagehide', () => autosave());
