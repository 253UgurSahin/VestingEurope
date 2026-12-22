'use strict';
/* ================= politiek: agressie, oorlogsdoelen, oorlogssteun, doelen & score ================= */
const COAL_THR = () => D().thr + (MAPNAME === 'world' ? 5 : 0);
const AE_R = () => MAPNAME === 'world' ? 1500 : 1000;
function polInit(){
  G.ae ||= {}; G.wg ||= {}; G.aiJust ||= {}; G.aggr ||= {}; G.stats ||= {lost:0, caps:0, coal:0, wins:0};
  if(G.just === undefined) G.just = null;
  for(const c of CIDS){ const n = nat(c); if(n.ws == null) n.ws = 60; if(n.capX == null) n.capX = 0; }
  if(!G.tmpl) G.tmpl = defTmpl();
  G.cards ||= []; G.kill ||= {}; G.wlast ||= {}; G.cardCd ||= {};
  for(const c of CIDS){ const n = nat(c); delete n.broken; if(!n.base && n.alive) n.base = enemiesOf(c).length ? [...new Set([...owned(c), ...CPROV[c].filter(p => atWar(c, G.ctrl[p]))])] : owned(c).slice(); }
  if(G.cards.length && !G.paused){ G.paused = true; G.cardPause = true; }
  for(const u of G.units) if(!u.tp){ u.tp = FIXT[u.t] ? u.t : 'inf'; }
  TPC = {};
  if(!G.obj) G.obj = makeObjectives();
  if(G.start == null) G.start = {pp: nat(G.player).ppd, share: owned(G.player).length / PIDS.length};
  dipInit(); aiInit();
}
const maxAE = () => { let m = 0, who = null; for(const x in G.ae) if(alive(x) && x !== G.player && !atWar(x, G.player) && G.ae[x] > m){ m = G.ae[x]; who = x; } return {m, who}; };
const hotCount = t => CIDS.filter(x => x !== G.player && alive(x) && !atWar(x, G.player) && (G.ae[x] || 0) >= t).length;
function addAE(x, v){ if(x === G.player || !alive(x)) return; G.ae[x] = clamp((G.ae[x] || 0) + v * (v > 0 ? (D().ae || 1) : 1), 0, 100); }
// verovering door de speler: buren van het slachtoffer schrikken; meer bij een verrassingsoorlog, minder als jij werd aangevallen
function aeOnCapture(p, prev){
  const me = G.player, w = G.aggr[wk(me, prev)];
  const mult = !w ? 1 : w.a === me ? (w.just ? 0.5 : 1.4) : 0.3;
  // een heel land veroveren kost ~36 agressie bij zijn buren, ongeacht in hoeveel provincies het verdeeld is
  const per = clamp(45 / Math.max(1, CN[prev].n0 || CPROV[prev].length), 1.5, 8) * PW[p];
  const nb = new Set(neighbors(prev));
  for(const x of CIDS){
    if(x === me || x === prev || !alive(x) || atWar(x, me)) continue;
    const add = nb.has(x) ? per : (distKm(CN[x].cap, p) < AE_R() ? per*0.35 : 0);
    if(add) addAE(x, add * mult * 0.4);   // de rest volgt pas als je het gebied in de vrede houdt
  }
}
function coalitionCheck(){
  const thr = COAL_THR(), me = G.player;
  // alleen landen die echt in de buurt liggen (hoofdstad dicht bij jouw gebied) doen mee; maximaal 4
  const mine = owned(me);
  const near = x => { const a = P[CN[x].cap].a; for(const p of mine){ const b = P[p].a; if(Math.hypot(a[0]-b[0], a[1]-b[1])*KM < AE_R()) return true; } return false; };
  const hot = CIDS.filter(x => x !== me && alive(x) && !atWar(x, me) && (G.ae[x] || 0) >= thr && !(G.truce && truceLeft(x, me) > 0) && !dipBound(x) && near(x))
    .sort((a, b) => G.ae[b] - G.ae[a]).slice(0, 4);
  if(hot.length < 3) return;
  bondBoos(hot);   // twintig dagen van tevoren zichtbaar (05b-strategie.js)
}
// oorlogssteun: verdedigen schept eenheid, aanvalsoorlogen en verliezen vreten eraan
function wsTick(){
  for(const c of CIDS){
    const n = nat(c); if(!n.alive) continue;
    const ens = enemiesOf(c);
    let d;
    if(!ens.length) d = (60 - n.ws) * 0.01;
    else {
      let def = false, off = false, first = G.day;
      for(const e of ens){ const k = wk(c, e), w = G.aggr[k]; if(w && w.a === e) def = true; else off = true; if(G.wars[k] < first) first = G.wars[k]; }
      d = (def && n.ws < 70 && !n.ls ? 0.04 : 0) - (off ? 0.05 : 0) - 0.008*ens.length - (G.day - first > 365 ? 0.03 : 0)
        - (n.ls && G.day - n.ls > 20 ? 0.15 : 0);   // na het laatste verzet brokkelt de moed langzaam af
    }
    n.ws = clamp(n.ws + d, 0, 100);
  }
}
const wsMul = c => 0.6 + 0.6*nat(c).ws/100;
// doelen: geven richting en beloning; samen met gebied bepalen ze je score
function makeObjectives(){
  const me = G.player, nb = neighbors(me).filter(alive).sort((a, b) => armyPow(b) - armyPow(a));
  const sh = owned(me).length / PIDS.length;
  const o = [];
  if(nb[0]) o.push({k:'cap', c:nb[0], t:'Neem de hoofdstad van ' + cname(nb[0]) + ' in', r:'+2 fabrieken'});
  o.push({k:'pp', v:+(Math.max(2, nat(me).ppd) * 1.6).toFixed(1), t:'Groei naar ' + NF.format(Math.max(2, nat(me).ppd) * 1.6) + ' productie per dag', r:'Legerlimiet +' + dvs(4)});
  o.push({k:'share', v:Math.min(0.5, Math.max(sh*2.2, sh + 0.04)), t:'Beheers ' + Math.round(100*Math.min(0.5, Math.max(sh*2.2, sh + 0.04))) + '% van de kaart', r:'+50 bevelpunten, +15% oorlogssteun'});
  o.push({k:'win', t:'Win een oorlog: laat een land capituleren of sluit vrede met winst', r:'+20% oorlogssteun'});
  o.push({k:'calm', t:'Drie jaar lang geen coalitie tegen je', r:'+1 fabriek'});
  return o;
}
function addFac(c, n){   // n in capaciteit
  let left = n;
  for(let i = 0; i < 20 && left > 0.01; i++){ const p = bestFab(c); if(!p) break; const a = Math.min(left, slotFree(p)*FAB_ADD); G.fac[p] += a; left -= a; }
  if(left > 0.01){ const cap = CN[c].cap, p = G.ctrl[cap] === c ? cap : owned(c)[0]; if(p) G.fac[p] += left; }
}
function objCheck(){
  const me = G.player, n = nat(me);
  for(const o of G.obj){
    if(o.done || o.fail) continue;
    let ok = false;
    if(o.k === 'cap') ok = G.ctrl[CN[o.c].cap] === me || (!alive(o.c) && CPROV[o.c].some(p => G.ctrl[p] === me));
    else if(o.k === 'pp') ok = n.ppd >= o.v;
    else if(o.k === 'share') ok = owned(me).length / PIDS.length >= o.v;
    else if(o.k === 'win') ok = G.stats.caps + G.stats.wins > 0;
    else if(o.k === 'calm'){ if(G.stats.coal > 0) o.fail = true; else ok = G.day >= 1096; }
    if(!ok) continue;
    o.done = G.day;
    if(o.k === 'cap') addFac(me, 2*FAB_ADD);
    else if(o.k === 'pp') n.capX += dvs(4);
    else if(o.k === 'share'){ n.cp = Math.min(100, n.cp + 50); n.ws = clamp(n.ws + 15, 0, 100); }
    else if(o.k === 'win') n.ws = clamp(n.ws + 20, 0, 100);
    else if(o.k === 'calm') addFac(me, FAB_ADD);
    toast('Doel behaald: ' + o.t + ' · ' + o.r, 'good');
  }
}
function score(){
  if(!G) return 0;
  const me = G.player, sh = owned(me).length / PIDS.length;
  const done = (G.obj || []).filter(o => o.done).length;
  return Math.max(0, Math.round((sh*1500 + done*150 + G.stats.caps*60 + (G.won ? 500 : 0) - G.stats.lost*3 - (G.stats.capd || 0)*150 - (G.over === 'lost' ? 300 : 0)) * udScore(me)));   // klein begonnen = hogere score
}
const rankOf = s => s >= 1400 ? 'Goud' : s >= 800 ? 'Zilver' : s >= 350 ? 'Brons' : 'Geen medaille';
function saveBest(){
  if(G.assisted) return;   // een spel met extra voordeel of zwakkere computerlanden telt niet voor records
  try{
    const b = JSON.parse(localStorage.getItem('ve_best') || '{}'), k = bestKey(MAPNAME, G.player, G.year), s = score();
    if(!b[k] || s > b[k]) b[k] = s;
    localStorage.setItem('ve_best', JSON.stringify(b));
    const nm = fxeNames(); if(nm[k] !== CN[G.player].name){ nm[k] = CN[G.player].name; localStorage.setItem('ve_names', JSON.stringify(nm)); }   // landnaam bij het record (Records toont hem ook als die kaart niet geladen is)
  }catch(e){}
}
const fxeNames = () => { try{ return JSON.parse(localStorage.getItem('ve_names') || '{}') || {}; }catch(e){ return {}; } };
const bestOf = (m, c, y) => { try{ return JSON.parse(localStorage.getItem('ve_best') || '{}')[bestKey(m, c, y)] || 0; }catch(e){ return 0; } };
function gameOver(kind){
  G.over = kind; G.paused = true; saveBest(); shake(); flash(); sfx('lose');
  clearSel(); UI.target = null; UI.sheet = null;
  try{ localStorage.removeItem(SAVE_KEY); localStorage.removeItem(SAVE_KEY + '.bak'); }catch(e){}   // ook de reservekopie: een verloren spel is niet te hervatten
  menuSave = undefined;
  renderAll();
}

/* ================= diplomatie: relaties, verdragen, bondgenoten, doorgang en steun =================
   Alles draait om jou (de speler):
     G.rel[c]    houding van land c tegenover jou, −100…+100 (afgeleid, zie relOf: de redenen staan in het Diplomatie-vel)
     G.pact[c]   niet-aanvalsverdrag: de dag waarop het afloopt
     G.access[c] doorgangsrecht (wederzijds): de dag van tekenen
     G.ally[c]   bondgenootschap: de dag van tekenen (doorgang hoort erbij)
   AI-landen onderling: G.prot[klein] = beschermer (garantie); wie klein aanvalt krijgt de beschermer erbij.
   Steun: G.lend = [{from, to, f, until}] (deel f van de productie van from gaat tot dag until naar to).
   Geleende divisies (expeditieleger) dragen u.home (eigenaar) en u.htp (hun eigen ontwerp); u.gst = staat op jouw bevel
   in bevriend land (de generaal blijft eraf tot je ze teruggeeft).
   Vrede: bondgenoten die voor jou meevochten sluiten vrede zodra jij dat doet (ieder houdt wat hij bezet); een bondgenoot
   die zelf verslagen is of geen front meer heeft, kan eerder apart vrede sluiten. */
const PACT_DAYS = 730, DCP = {imp:15, pact:10, access:10, ally:25, call:20};
const RELM = {verb:'Relaties verbeterd', steun:'Steun van jou', gift:'Geschenken van jou', hulp:'Samen gevochten', breuk:'Je brak een verdrag', opz:'Verdrag opgezegd', weiger:'Hulp geweigerd', oproep:'Meegesleept in jouw oorlog', nee:'Voorstel afgewezen'};
let DIPV = 0, RELC = {day:-1, m:{}};
const isAlly = c => !!(G.ally && G.ally[c]);
const hasPact = c => !!(G.pact && G.pact[c] > G.day);
const hasAccess = c => !!(G.access && G.access[c]);
const dipBound = c => isAlly(c) || hasPact(c);
// bevriend: eigen land, of een bondgenoot / land met doorgangsrecht (altijd tussen jou en een ander land)
function friendly(c, o){
  if(c === o) return true;
  const me = G.player, x = c === me ? o : o === me ? c : null;
  if(!x) return false;
  const a = G.ally, t = G.access;
  return !!((a && a[x]) || (t && t[x]));
}
const canEnter = (c, p) => { const o = G.ctrl[p]; return o === c || friendly(c, o) || atWar(c, o); };
// mag c vanuit provincie p het land van 'own' binnenvallen? Vanuit eigen land altijd, en vanuit het land van een bondgenoot of
// van een land dat je doorgang geeft (doorgangsrecht is juist bedoeld om via dat land aan te vallen).
const dipBase = (c, p, own) => { const o = G.ctrl[p]; return o === c || friendly(c, o); };
// landen waarvan c het grondgebied als uitvalsbasis mag gebruiken (bondgenoten en doorgang; alleen voor de speler bijgehouden)
function dipHosts(c){ if(c !== G.player) return []; const r = []; for(const x of Object.keys(G.ally || {}).concat(Object.keys(G.access || {}))) if(x !== c && G.nations[x] && alive(x) && friendly(c, x) && !atWar(c, x) && !r.includes(x)) r.push(x); return r; }
// eigen provincies plus die van zulke gastlanden
function baseProvs(c){ const hs = dipHosts(c); if(!hs.length) return owned(c); const r = owned(c).slice(); for(const h of hs) for(const p of owned(h)) r.push(p); return r; }
// voor de kaart en de interface: hoe staat land c tegenover jou?
function dipState(c){ const me = G.player; return c === me ? 'self' : atWar(me, c) ? 'war' : isAlly(c) ? 'ally' : hasAccess(c) ? 'access' : hasPact(c) ? 'pact' : 'neutral'; }
function dipInit(){
  G.rel ||= {}; G.relB ||= {}; G.relM ||= {}; G.pact ||= {}; G.access ||= {}; G.ally ||= {}; G.prot ||= {}; G.protD ||= {}; G.dipCd ||= {};
  // opgeslagen spel: alleen landen die op deze kaart bestaan
  for(const m of [G.rel, G.relB, G.relM, G.pact, G.access, G.ally, G.prot, G.protD]) for(const k in m) if(!CN[k] || k === G.player) delete m[k];
  for(const k in G.prot) if(!CN[G.prot[k]]) delete G.prot[k];
  G.lend = Array.isArray(G.lend) ? G.lend.filter(l => l && CN[l.from] && CN[l.to] && l.f > 0) : [];
  for(const u of G.units) if(u.home && !CN[u.home]){ u.home = null; u.htp = null; }
  DIPV++; RELC.day = -1; dipRelAll();
}
function dipRelAll(){ const me = G.player; for(const c of CIDS) if(c !== me && G.nations[c].alive) G.rel[c] = relOf(c).v; }
function dipChanged(){ DIPV++; RELC.day = -1; computeSupply(true); dipRelAll(); baseDirty = true; overDirty = true; sheetSig = ''; stripSig = null; }
function relAdd(c, k, v, cap){
  if(c === G.player || !G.nations[c]) return;
  const m = (G.relM[c] ||= {}), lim = cap || 60;
  m[k] = clamp((m[k] || 0) + v, -lim, lim); if(!m[k]) delete m[k];
  RELC.day = -1;
}
// de houding van c tegenover jou, met de redenen erbij
function relOf(c){
  if(RELC.day !== G.day || RELC.g !== G || RELC.v !== DIPV || RELC.w !== WARV) RELC = {day:G.day, g:G, v:DIPV, w:WARV, m:{}};
  return RELC.m[c] ||= relOf0(c);
}
function relOf0(c){
  const me = G.player, why = [];
  const add = (t, v) => { v = Math.round(v); if(v) why.push([t, v]); };
  const b = G.relB[c] || 0; add(b >= 0 ? 'Langdurige vrede' : 'Recente oorlog', b);
  add('Bang voor jouw agressie', -Math.min(60, 0.8 * (G.ae[c] || 0)));
  let je = 0, jn = null; for(const e of enemiesOf(me)) if(atWar(c, e)){ je++; if(!jn || armyPow(e) > armyPow(jn)) jn = e; }
  if(je) add('Gezamenlijke vijand ' + cname(jn) + (je > 1 ? ' e.a.' : ''), je > 1 ? 25 : 15);
  const g = G.prot[c]; if(g && atWar(me, g)) add('Je vecht tegen hun beschermer ' + cname(g), -25);
  for(const x in G.prot) if(G.prot[x] === c && atWar(me, x)){ add('Je vecht tegen ' + cname(x) + ', dat zij beschermen', -25); break; }
  if((G.just && G.just.c === c) || G.wg[c] >= G.day) add('Je rechtvaardigt een oorlog tegen hen', -25);
  if(isAlly(c)) add('Bondgenootschap', 20);
  if(hasPact(c)) add('Niet-aanvalsverdrag', 10);
  if(hasAccess(c)) add('Doorgangsrecht', 5);
  const m = G.relM[c]; if(m) for(const k in m) add(RELM[k] || k, m[k]);
  let v = 0; for(const w of why) v += w[1];
  return {v: clamp(v, -100, 100), why};
}
// de sterkste buur waar c bang voor is (niet jij, niet zijn beschermer): [land, gewicht] of null
function dipThreat(c){
  const me = G.player, pc = armyPow(c); let best = null, bp = 0;
  for(const h of neighbors(c)){ if(h === me || G.prot[c] === h || isAlly(h) && isAlly(c)) continue; const p = armyPow(h) * (atWar(c, h) ? 3 : 1); if(p > bp){ bp = p; best = h; } }
  if(!best) return null;
  if(atWar(c, best)) return [best, 30];
  return armyPow(best) >= 1.3 * pc ? [best, 20] : null;
}
// zegt de AI ja? Geen dobbelsteen: een optelsom die je in het vel kunt nalezen. Vanaf 0 is het ja.
function dipEval(kind, c, e){
  const me = G.player, r = relOf(c).v, pm = Math.max(1, armyPow(me)), pc = Math.max(1, armyPow(c)), parts = [['Relatie', r]];
  let hard = !alive(c) ? 'bestaat niet meer' : atWar(me, c) ? 'jullie zijn in oorlog' : null;
  const th = dipThreat(c), mine = enemiesOf(me), v0 = bondVan(c), vb = v0 && v0.t === me;
  if(kind === 'pact'){
    parts.push(['Een verdrag kost weinig', 5]);
    if(vb) parts.push(['Zit in een coalitie tegen jou', -10]); else if(G.aiJust[c] != null) hard ||= 'bereidt een oorlog tegen je voor';
    if((G.just && G.just.c === c) || G.wg[c] >= G.day) hard ||= 'je rechtvaardigt zelf een oorlog tegen hen';
    if(pc > 2 * pm) parts.push(['Voelt zich veel sterker dan jij', -25]);
    else if(pm > 1.5 * pc) parts.push(['Zoekt zekerheid tegenover jouw leger', 15]);
    if(th) parts.push(['Heeft de handen vol aan ' + cname(th[0]), 10]);
  } else if(kind === 'access'){
    parts.push(['Vreemde troepen op eigen grond', -15]);
    if(mine.some(x => atWar(c, x))) parts.push(['Jullie vechten tegen dezelfde vijand', 25]);
    if(pm > 3 * pc) parts.push(['Wantrouwt jouw overmacht', -10]);
  } else if(kind === 'ally'){
    parts.push(['Een bondgenootschap is een grote stap', -45]);
    if(vb) hard ||= 'zit in een coalitie tegen jou'; if(G.aiJust[c] != null) hard ||= 'bereidt een oorlog tegen je voor';
    if(th) parts.push([(th[1] >= 30 ? 'In oorlog met ' : 'Vreest ') + cname(th[0]), th[1]]);
    const na = Object.keys(G.ally).length; if(na >= 2) parts.push(['Jij hebt al ' + na + ' bondgenoten', -15 * (na - 1)]);
    if(pm < 0.4 * pc) parts.push(['Jouw leger heeft weinig te bieden', -20]);
    let off = 0, dang = null;
    for(const x of mine){ if(atWar(c, x)) continue; const w = G.aggr[wk(me, x)]; if(w && w.a === me) off++; else if(armyPow(x) > pc) dang = x; if(G.prot[x] === c || G.prot[c] === x) hard ||= 'staat aan de kant van je vijand ' + cname(x); }
    if(off) parts.push(['Wil niet in jouw aanvalsoorlogen belanden', -15]);
    if(dang) parts.push(['Zou meteen tegenover ' + cname(dang) + ' staan', -20]);
    for(const y in G.ally) if(atWar(c, y)) hard ||= 'is in oorlog met je bondgenoot ' + cname(y);
  } else if(kind === 'call'){
    { const w0 = G.aggr[wk(me, e)]; parts.push(w0 && w0.a === me ? ['Het is jouw aanvalsoorlog', -45] : ['Oorlog is geen kleinigheid', -30]); }
    if(!isAlly(c)) hard ||= 'geen bondgenoot';
    if(!alive(e) || !atWar(me, e)) hard ||= 'jij bent niet in oorlog met dat land';
    else if(atWar(c, e)) hard ||= 'vecht al mee';
    else if(G.truce && truceLeft(c, e) > 0) hard ||= 'heeft een bestand met ' + cname(e);
    else if(G.prot[e] === c || G.prot[c] === e) hard ||= 'beschermt ' + cname(e);
    if(!hard){
      parts.push(neighbors(c).includes(e) ? ['Grenst aan ' + cname(e), 15] : ['Geen grens met ' + cname(e), -10]);
      const pe = armyPow(e);
      parts.push(pc >= 0.8 * pe ? ['Kan ' + cname(e) + ' aan', 10] : pc + pm >= pe ? ['Samen zijn jullie sterker', 0] : [cname(e) + ' is te sterk', -20]);
      const nw = enemiesOf(c).length; if(nw) parts.push(['Is al in oorlog', -20 * nw]);
      const w = G.aggr[wk(me, e)]; if(w && w.a !== me) parts.push(['Jij werd aangevallen', 20]);
    }
  } else if(kind === 'ask'){
    parts.push(['Steun kost hun eigen opbouw', -40]);
    if(!mine.length) hard ||= 'je bent niet in oorlog';
    if(isAlly(c)) parts.push(['Bondgenoot', 30]);
    if(mine.some(x => atWar(c, x))) parts.push(['Jullie vechten tegen dezelfde vijand', 15]);
    if(dipNeed()) parts.push(['Je zit in het nauw', 15]);
    if(meterOf(c) >= 0.3) hard ||= 'heeft het zelf te zwaar';
    if(G.lend.some(l => l.from === me && l.to === c)) hard ||= 'jij steunt hen juist';
    if((G.dipCd['ask:' + c] || 0) > G.day) hard ||= 'heeft pas nog geholpen (weer over ' + (G.dipCd['ask:' + c] - G.day) + ' d)';
  }
  let s = 0; for(const p of parts) s += p[1];
  return {ok: !hard && s >= 0, s, hard, parts};
}
// zit jij in het nauw? (dan sturen bondgenoten uit zichzelf steun)
function dipNeed(){ const me = G.player, ens = enemiesOf(me); if(!ens.length) return false; let ep = 0; for(const e of ens) ep += armyPow(e); return meterOf(me) >= 0.2 || ep > 1.3 * armyPow(me); }
// aan wie mag je steun geven: bondgenoten en landen die tegen jouw vijand vechten
const dipCanAid = c => alive(c) && !atWar(G.player, c) && (isAlly(c) || enemiesOf(G.player).some(e => atWar(c, e)));

/* ---- haken in het spel ---- */
// de AI valt niet aan waar een verdrag, garantie of blok het verbiedt of te gevaarlijk maakt
function dipNoAttack(c, x){
  const me = G.player;
  if(c === me) return false;
  if(x === me){
    if(isAlly(c) || hasPact(c)) return true;
    let ap = 0; for(const y in G.ally) if(alive(y) && !(G.truce && truceLeft(y, c) > 0)) ap += armyPow(y);
    return ap > 0 && armyPow(c) < 1.2 * (armyPow(me) + 0.5 * ap);   // jouw bondgenoten schrikken af
  }
  if(isAlly(c) && isAlly(x)) return true;   // jouw bondgenoten vechten niet onderling
  const pr = G.prot;
  if(pr[x] === c || pr[c] === x) return true;
  const g = pr[x];
  if(g && g !== c && alive(g) && !atWar(g, c) && armyPow(c) < 1.3 * (armyPow(x) + armyPow(g))) return true;   // afgeschrikt door de beschermer
  if(isAlly(x) && armyPow(c) < 1.3 * (armyPow(x) + 0.5 * armyPow(me))) return true;   // jouw bondgenoot: jij telt mee
  return false;
}
// vóór een oorlogsverklaring: false = gaat niet door
function dipOnDeclare(a, b, joining){
  const me = G.player;
  if(!G.ally) return true;
  if(b === me && a !== me){ if(isAlly(a) || hasPact(a)) return false; }   // de AI breekt geen verdragen (ze zegt eerst op)
  else if(a === me && dipBound(b)){ if(joining && isAlly(joining)) toast(cname(b) + ' viel je bondgenoot aan: jullie verdrag vervalt', 'war'); else dipBreak(b); }
  else if(a !== me && b !== me && isAlly(a) && isAlly(b)) return false;
  return true;
}
// jij breekt een verdrag: iedereen onthoudt het
function dipBreak(c){
  const me = G.player, n = nat(me), what = isAlly(c) ? 'bondgenootschap' : 'niet-aanvalsverdrag';
  n.ws = clamp(n.ws - 15, 0, 100);
  const nb = new Set([...neighbors(me), ...neighbors(c)]);
  for(const x of CIDS){
    if(x === me || x === c || !alive(x)) continue;
    if(dipBound(x) || hasAccess(x)) relAdd(x, 'breuk', -40);
    else if(nb.has(x)) relAdd(x, 'breuk', -15);
    if(nb.has(x)) addAE(x, 12);
  }
  G.stats.broken = (G.stats.broken || 0) + 1;
  toast('Verdragbreuk: je schendt het ' + what + ' met ' + cname(c) + '. Oorlogssteun −15%, de buren en je verdragspartners wantrouwen je', 'war');
}
// alle banden met c doorsnijden (oorlog): verdragen, steun, geleende troepen; gasten gaan naar huis
function dipDrop(c){
  const me = G.player;
  const had = G.ally[c] || G.pact[c] || G.access[c];
  delete G.ally[c]; delete G.pact[c]; delete G.access[c]; delete G.aiJust[c];
  dipReturn(u => (u.home === me && u.c === c) || (u.home === c && u.c === me));
  if(G.lend.length) G.lend = G.lend.filter(l => !((l.from === me && l.to === c) || (l.from === c && l.to === me)));
  if(G.cards) G.cards = G.cards.filter(cd => !(cd.dip && cd.x === c));
  if(had){ relocate(me); relocate(c); }
  dipChanged();
}
// na een oorlogsverklaring: verdragen vervallen, bondgenoten en beschermers doen mee
function dipWar(a, b, joining){
  const me = G.player;
  if(!G.ally) return;
  if(G.prot[a] === b) delete G.prot[a]; if(G.prot[b] === a) delete G.prot[b];
  if(a === me || b === me) dipDrop(a === me ? b : a);
  if(b === me && joining && joining !== 'coal'){
    // een beschermer komt tussenbeide in jouw aanvalsoorlog: dat is geen aanval op jou. Je bondgenoten doen niet vanzelf mee
    // (te wapen roepen kan, tegen de gewone prijs) en het blijft jouw aanvalsoorlog
    const w0 = G.aggr[wk(me, joining)], w = G.aggr[wk(a, me)];
    if(w && w0 && w0.a === me){ w.a = me; w.just = !!w0.just; }
  } else if(b === me){
    // jij wordt aangevallen: je bondgenoten doen mee
    for(const y of Object.keys(G.ally)) if(alive(y) && y !== a && !atWar(y, a)){ declare(y, a, me); const w = G.aggr[wk(y, a)]; if(w && atWar(y, a)){ w.for = me; relAdd(y, 'hulp', 5, 30); } }
  } else if(a !== me && isAlly(b) && !joining && !atWar(me, a)) dipCard({k:'dipcall', x:b, y:a});   // je bondgenoot wordt aangevallen: hij vraagt je hulp
  else if(a !== me && isAlly(a) && !joining && !atWar(me, b)) toast('Je bondgenoot ' + cname(a) + ' valt ' + cname(b) + ' aan. Meedoen hoeft niet', '', 'allywar');
  if(joining) return;
  // garantie: de beschermer van het slachtoffer springt bij (tegen jou altijd: je ziet het van tevoren staan)
  const g = G.prot[b];
  if(g && g !== a && alive(g) && !atWar(g, a) && !atWar(g, b) && (a === me || Math.random() < 0.7)) declare(g, a, b);
  bondHulp(a, b);
}
// na een vrede van jou: wie voor jou meevocht, sluit ook vrede (ieder houdt wat hij bezet)
function dipOnPeace(a, b){
  const me = G.player;
  if(!G.ally || (a !== me && b !== me)) return;
  const e = a === me ? b : a;
  G.relB[e] = Math.min(G.relB[e] || 0, -30);
  for(const y of Object.keys(G.ally)){
    const w = G.aggr[wk(y, e)];
    if(!w || w.for !== me || !alive(y) || !alive(e) || !atWar(y, e)) continue;
    settle(y, e, occBy(y, e), occBy(e, y));
    toast('Je bondgenoot ' + cname(y) + ' sluit ook vrede met ' + cname(e), 'good', 'allypeace');
  }
  RELC.day = -1;
}
// een bondgenoot die voor jou meevecht, sluit geen aparte vrede zolang hij een front heeft en niet zelf aan de verliezende hand is
function dipHold(a, b){
  const w = G.aggr[wk(a, b)]; if(!w || !w.for) return false;
  const me = G.player, y = isAlly(a) ? a : isAlly(b) ? b : null; if(!y || w.for !== me) return false;
  const e = y === a ? b : a;
  if(!atWar(me, e) || meterOf(y) >= 0.5) return false;
  return frontOf(y).front.some(p => ADJ[p].some(n => G.ctrl[n] === e));   // ook jouw front telt: daar stuurt zijn generaal de divisies heen
}
// wie krijgt een veroverde provincie? Bevrijd kernland van een bondgenoot (of wat hij vóór de oorlog had) gaat terug
function dipCapFor(p, c, prev){
  const A = G.ally; if(!A) return c;
  const me = G.player, o = P[p].c, mine = alive(me) && (nat(me).base || []).includes(p);   // jouw eigen grondgebied (basis) gaat voor op de oorspronkelijke eigenaar
  let to = c;
  if(o === c && !(mine && A[c])) return c;
  if(c === me){
    if(o === me || mine) return c;
    if(A[o] && alive(o) && atWar(o, prev)) to = o;   // alleen teruggeven aan wie zelf nog met de bezetter vecht (anders wordt het een neutraal schild)
    else for(const y in A) if(alive(y) && atWar(y, prev) && (nat(y).base || []).includes(p)){ to = y; break; }
  } else if(A[c] && alive(me) && atWar(me, prev) && (o === me || mine)) to = me;
  if(to !== c){
    if(atWar(c, prev)) (G.wlast ||= {})[wk(c, prev)] = G.day;
    if(c === me){ toast(plek(p) + ' bevrijd voor ' + cname(to), 'good', 'lib'); relAdd(to, 'hulp', 2, 30); sfx('cap'); }
    else toast(cname(c) + ' bevrijdt ' + plek(p) + ' voor jou', 'good', 'lib');
  }
  return to;
}
// een land capituleert of verdwijnt: geleende divisies gaan eerst terug naar hun eigenaar
function dipOnFall(c){
  if(!G.ally || !G.units.some(u => u.home)) return;
  dipReturn(u => u.c === c);
  for(const u of G.units) if(u.home === c){ u.home = null; u.htp = null; }
}
// steun: hoeveel productie gaat er vandaag van wie naar wie (pp = ruwe fabriekscapaciteit per land)
function lendFlows(pp){
  const L = G.lend; if(!L || !L.length) return null;
  const d = {};
  for(const l of L){
    if(!alive(l.from) || !alive(l.to)){ l.amt = 0; continue; }
    const n = nat(l.from), mul = isAI(l.from) ? D().pp : (D().mePp || 1);
    const amt = pp[l.from] * 0.6 * mul * (n.ws != null && n.ws < 20 ? 0.85 : 1) * l.f;
    l.amt = amt; d[l.from] = (d[l.from] || 0) - amt; d[l.to] = (d[l.to] || 0) + amt;
  }
  return d;
}
// staat deze divisie op jouw bevel in bevriend land? Dan blijft de generaal eraf
function dipGuest(u){
  if(u.path.length || u.att) return true;
  if(G.ctrl[u.loc] !== u.c && (u.man || u.hold || !(u.c === G.player && nat(u.c).auto))) return true;   // staat in bevriend land op jouw bevel
  u.gst = false; return false;   // weer thuis, of teruggegeven aan de generaal (Generaal-knop, generaal aangezet): die haalt hem op
}
function dipOrder(u){ const c = u.c; if(G.ctrl[u.loc] !== c || u.path.some(q => G.ctrl[q] !== c && friendly(c, G.ctrl[q]))) u.gst = true; }
// waarom kan een bevel niet? Doel ligt achter een neutraal land met doorgang: dat is geen uitvalsbasis
function dipWhyNot(p){
  const me = G.player, own = G.ctrl[p];
  if(!atWar(me, own)) return '';
  for(const n of ADJ[p]){ const o = G.ctrl[n]; if(o !== me && friendly(me, o) && !atWar(o, own)) return 'Vanuit ' + cname(o) + ' kun je ' + cname(own) + ' niet aanvallen: ' + cname(o) + ' is zelf niet met ' + cname(own) + ' in oorlog'; }
  return '';
}
/* gasten bij een inname: provincie p is zojuist van land c geworden. Divisies die er te gast waren (bondgenoot of doorgang) en
   niet met c in oorlog zijn, verdedigen niet mee; ze trekken zich te voet terug naar een aangrenzende eigen of bevriende
   provincie. Kan dat niet, dan wijken ze uit naar de dichtstbijzijnde eigen provincie. Jij krijgt er een melding van. */
function fxdEvict(p, c){
  const me = G.player;
  if(!G.ally || !(allyN() || Object.keys(G.access).length)) return;   // gasten bestaan alleen met een bondgenoot of doorgangsrecht
  let n = 0, far = 0;
  for(const u of G.units){
    if(u.loc !== p || u.c === c || friendly(u.c, c) || atWar(u.c, c)) continue;
    const adj = ADJ[p].filter(q => !LONG.has(ek(p, q)) && (G.ctrl[q] === u.c || friendly(u.c, G.ctrl[q])));
    let to = adj.find(q => G.ctrl[q] === u.c) || adj[0];
    if(!to){ let bd = Infinity; for(const q of owned(u.c)){ const d2 = dist(p, q); if(d2 < bd){ bd = d2; to = q; } } if(!to) continue; if(u.c === me) far++; }
    u.loc = to; u.path = []; u.att = null; u.air = false; u.prog = 0; u.g = null; u.ent = 0;
    if(u.c === me) n++;
  }
  if(n){ toast(n + (n === 1 ? ' divisie trekt' : ' divisies trekken') + ' zich terug uit ' + plek(p) + ': ' + cname(c) + ' heeft de provincie ingenomen' + (far ? ' (uitgeweken naar eigen gebied)' : '') + '. Gasten verdedigen alleen mee tegen een gezamenlijke vijand', 'war', 'evict'); sfx('lossmin'); }
}

/* ---- troepen overdragen ---- */
function dipPlace(u, c){
  if(G.ctrl[u.loc] === c) return;
  let best = null, bd = Infinity;
  for(const q of owned(c)){ if(SUP[q] === 0) continue; const d2 = dist(u.loc, q); if(d2 < bd){ bd = d2; best = q; } }
  if(!best) best = owned(c)[0];
  if(best) u.loc = best;
}
// een divisie die van eigenaar wisselt (schenken, lenen, teruggeven) hoort niet meer in een legergroep
function fxdUngroup(u){ const gr = G.groups; if(gr) for(const k in gr){ const i = gr[k].indexOf(u.id); if(i >= 0) gr[k].splice(i, 1); } }
function dipGive(us, to, loan){
  let n = 0;
  for(const u of us){
    if(u.home || u.c === to) continue;   // geleende troepen geef je niet door
    if(loan){ u.home = u.c; u.htp = u.tp; }
    u.c = to; fxdUngroup(u); if(to !== G.player && !FIXT[u.tp]) u.tp = FIXT[u.t] ? u.t : 'inf';
    u.t = domOfKey(u.tp); u.path = []; u.att = null; u.air = false; u.prog = 0; u.man = false; u.g = null; u.gst = false; u.ent = 0;
    dipPlace(u, to); UI.sel.delete(u.id); n++;
  }
  if(n){ POWC = null; buildIdx(); }
  return n;
}
// geleende divisies terug naar hun eigenaar
function dipReturn(pred){
  let n = 0;
  for(const u of G.units){
    if(!u.home || !pred(u)) continue;
    const h = u.home; u.home = null;
    if(!alive(h)){ u.htp = null; continue; }
    u.c = h; fxdUngroup(u); if(u.htp) u.tp = u.htp; u.htp = null; u.t = domOfKey(u.tp);
    u.path = []; u.att = null; u.air = false; u.prog = 0; u.man = false; u.g = null; u.gst = false;
    if(h !== G.player || !friendly(h, G.ctrl[u.loc])) dipPlace(u, h);
    UI.sel.delete(u.id); n++;
  }
  if(n){ POWC = null; buildIdx(); }
  return n;
}
// verdrag beëindigen (de straf regelt de aanroeper); gasten gaan terug naar eigen gebied
function dipEnd(kind, c){
  const me = G.player;
  if(kind === 'ally'){ delete G.ally[c]; dipReturn(u => (u.home === me && u.c === c) || (u.home === c && u.c === me)); G.lend = G.lend.filter(l => !(l.from === c && l.to === me)); }
  else if(kind === 'access') delete G.access[c];
  else if(kind === 'pact') delete G.pact[c];
  dipChanged();
  if(friendly(me, c)) return 0;
  let n = 0; for(const u of G.units) if(u.c === me && G.ctrl[u.loc] === c) n++;
  relocate(me); relocate(c); buildIdx();
  if(n) toast(n + (n === 1 ? ' divisie keert' : ' divisies keren') + ' terug uit ' + cname(c), '', 'evict');
  return n;
}

/* ---- dagelijks ---- */
function dipTick(){
  const me = G.player, d = G.day;
  if(!nat(me).alive) return;
  let ch = false;
  for(const c in G.pact) if(G.pact[c] <= d || !alive(c)){ delete G.pact[c]; ch = true; if(alive(c)) toast('Het niet-aanvalsverdrag met ' + cname(c) + ' is afgelopen', '', 'pact' + c); }
  for(const c in G.ally) if(!alive(c) || atWar(me, c)){ delete G.ally[c]; ch = true; }
  for(const c in G.access) if(!alive(c) || atWar(me, c)){ delete G.access[c]; ch = true; }
  if(G.lend.length){
    const n0 = G.lend.length;
    G.lend = G.lend.filter(l => {
      const ok = l.until > d && alive(l.from) && alive(l.to) && !atWar(l.from, l.to);
      if(!ok && l.from === me) toast('Je steun aan ' + cname(l.to) + ' is afgelopen', '', 'lend' + l.to);
      else if(!ok && l.to === me) toast('De steun van ' + cname(l.from) + ' is afgelopen', '', 'lend' + l.from);
      return ok;
    });
    if(G.lend.length !== n0) sheetSig = '';
  }
  if(G.cards.length && G.cards.some(cd => cd.dip && !dipCardOk(cd))){ G.cards = G.cards.filter(cd => !cd.dip || dipCardOk(cd)); cardSig = ''; }
  if(ch) dipChanged();
  if(d % 5 === 0){
    for(const l of G.lend) if(l.from === me) relAdd(l.to, 'steun', 10 * l.f, 40);   // 10% steun: +1 per 5 dagen
    dipRelAll();
  }
  if(d % 10 === 0){
    // tijd heelt: lange vrede bouwt vertrouwen op, oude gebeurtenissen vervagen
    for(const c of CIDS){
      if(c === me || !alive(c) || atWar(me, c)) continue;
      G.relB[c] = Math.min(20, (G.relB[c] || 0) + 1);
      const m = G.relM[c]; if(m){ for(const k in m){ const v = m[k]; m[k] = v > 0 ? Math.max(0, v - 1) : Math.min(0, v + 1.5); if(!m[k]) delete m[k]; } }
    }
    RELC.day = -1;
    dipReview(); dipSupport(); dipExpBack();
  }
  if(d % 30 === 10) dipPropose();
  if(d % 30 === 15) dipBlocs();
  if(d % 3 === 0 && (allyN() || Object.keys(G.access).length)) dipGuestsHome();
}
const allyN = () => Object.keys(G.ally).length;
/* Divisies die zonder bevel in bevriend land staan (teruggetrokken, klaar met een doortocht, of terug van een expeditie)
   lopen naar eigen gebied terug: die van de AI altijd, die van jou alleen als de generaal aan staat. De generaal-AI stuurt
   ze (nog) niet zelf; wie een divisie bewust in bevriend land wil laten staan, zet u.gst. */
function dipGuestsHome(){
  const me = G.player, auto = nat(me).auto;
  for(const u of G.units){
    if(u.gst || u.att || u.path.length || G.ctrl[u.loc] === u.c || (u.exp || -99) >= G.day - 8 || (u.c === me && (!auto || u.man || u.hold)) || !friendly(u.c, G.ctrl[u.loc])) continue;
    if(u.c === me && (enemiesOf(me).length || prepOf(me)) && ADJ[u.loc].some(n => { const o = G.ctrl[n]; return atWar(me, o) || o === prepOf(me); })) continue;   // aan het front of klaar voor de opmars via doorgang of bondgenoot: blijven staan
    const c = u.c, prev = {[u.loc]: null}, q = [u.loc]; let goal = null;
    for(let i = 0; i < q.length && i < 600 && !goal; i++){
      const x = q[i];
      for(const n of ADJ[x]){
        if(n in prev) continue; const o = G.ctrl[n];
        if(o !== c && !friendly(c, o)) continue;
        prev[n] = x; if(o === c){ goal = n; break; } q.push(n);
      }
    }
    if(goal){ const path = []; let y = goal; while(y !== u.loc){ path.unshift(y); y = prev[y]; } u.path = path; u.prog = 0; }
    else dipPlace(u, c);
  }
}
// de AI houdt haar verdragen tegen het licht
function dipReview(){
  const me = G.player, d = G.day, ens = enemiesOf(me);
  for(const c of Object.keys(G.ally)){
    const r = relOf(c).v, co = ens.some(e => atWar(c, e));
    if(r < (co ? -10 : 15)){ G.pact[c] = Math.max(G.pact[c] || 0, d + 90); dipEnd('ally', c); toast(cname(c) + ' zegt het bondgenootschap op: de relatie is te slecht (' + r + ')', 'war'); }
  }
  for(const c of Object.keys(G.access)) if(relOf(c).v < -10){ dipEnd('access', c); toast(cname(c) + ' trekt het doorgangsrecht in: de relatie is te slecht', 'war'); }
  for(const c of Object.keys(G.pact)) if(G.pact[c] > d + 30 && !isAlly(c) && relOf(c).v < -35){ G.pact[c] = d + 30; sheetSig = ''; toast(cname(c) + ' zegt het niet-aanvalsverdrag op: over 30 dagen vervalt het', 'war'); }
}
// bondgenoten helpen jou als je in het nauw zit: industriële steun, en een expeditiekorps als ze zelf geen front hebben
function dipSupport(){
  const me = G.player, d = G.day, cd = G.dipCd;
  if(!dipNeed()) return;
  for(const y of Object.keys(G.ally)){
    if(!alive(y) || meterOf(y) >= 0.3) continue;
    if((cd['sup:' + y] || 0) <= d && !G.lend.some(l => (l.from === y && l.to === me) || (l.from === me && l.to === y))){
      G.lend.push({from:y, to:me, f:0.12, until:d + 90}); cd['sup:' + y] = d + 150; sheetSig = '';
      toast(cname(y) + ' stuurt industriële steun: 12% van zijn productie, 90 dagen lang', 'good', 'sup' + y);
    }
    if((cd['exp:' + y] || 0) <= d) dipSendExp(y);
  }
}
function dipSendExp(y){
  const me = G.player;
  if(owned(y).some(p => ADJ[p].some(n => atWar(y, G.ctrl[n]) && !LONG.has(ek(p, n))))) return 0;   // heeft zelf een front
  const pool = (UBY[y] || G.units.filter(u => u.c === y)).filter(u => !u.att && !u.home && u.hp >= 60 && u.tp !== 'mil');
  if(pool.length < dvs(6)) return 0;
  const k = clamp(Math.round(pool.length * 0.25), 1, dvs(5));
  pool.sort((a, b) => b.hp - a.hp);
  const us = pool.slice(0, k), tgt = rallyTarget(me) || CN[me].cap;
  for(const u of us) u.loc = G.ctrl[tgt] === me ? tgt : u.loc;
  const n = dipGive(us, me, true);
  if(n){ G.dipCd['exp:' + y] = G.day + 240; fx(tgt, 'spawn'); toast(cname(y) + ' stuurt een expeditiekorps: ' + n + (n === 1 ? ' divisie' : ' divisies') + ' onder jouw bevel in ' + plek(tgt) + ' (tot de vrede)', 'good', 'exp' + y); }
  return n;
}
// expeditielegers keren terug als de oorlog voorbij is of het bondgenootschap eindigt
function dipExpBack(){
  const me = G.player;
  if(!G.units.some(u => u.home)) return;
  const mine = {}, theirs = {};
  const n = dipReturn(u => {
    const lender = u.home, borrower = u.c, other = lender === me ? borrower : lender;
    const back = !alive(lender) || !isAlly(other) || !enemiesOf(borrower).length;
    if(back && alive(lender)){ if(lender === me) mine[borrower] = (mine[borrower] || 0) + 1; else theirs[lender] = (theirs[lender] || 0) + 1; }
    return back;
  });
  for(const c in mine) toast('Je expeditieleger keert terug uit ' + cname(c) + ': ' + mine[c] + (mine[c] === 1 ? ' divisie' : ' divisies'), 'good', 'expb' + c);
  for(const c in theirs) toast('Het expeditiekorps van ' + cname(c) + ' keert naar huis terug', '', 'expb' + c);
  if(n) sheetSig = '';
}
// de AI komt zelf met een voorstel of een verzoek (hooguit één per drie maanden)
function dipPropose(){
  const me = G.player, d = G.day, cd = G.dipCd;
  if(d < 60 || cardOpen() || (cd.prop || 0) > d) return;
  for(const y of Object.keys(G.ally)){   // een bondgenoot in nood vraagt steun
    if(alive(y) && enemiesOf(y).length && meterOf(y) >= 0.25 && (cd['req:' + y] || 0) <= d && !G.lend.some(l => l.from === me && l.to === y)){
      cd['req:' + y] = d + 150; cd.prop = d + 60; dipCard({k:'diplend', x:y}); return;
    }
  }
  const cand = new Set(neighbors(me));
  for(const e of enemiesOf(me)) for(const x of enemiesOf(e)) cand.add(x);
  let best = null, bs = -1, kind = null;
  for(const c of cand){
    if(c === me || !alive(c) || atWar(me, c) || (cd['no:' + c] || 0) > d || !dipThreat(c)) continue;
    if(!isAlly(c)){ const ev = dipEval('ally', c); if(ev.ok && ev.s >= 10 && ev.s + 100 > bs){ bs = ev.s + 100; best = c; kind = 'dipally'; } }
    if(!dipBound(c)){ const ev = dipEval('pact', c); if(ev.ok && ev.s >= 25 && ev.s > bs){ bs = ev.s; best = c; kind = 'dippact'; } }
  }
  if(best){ cd.prop = d + (kind === 'dippact' ? 150 : 90); cd['no:' + best] = d + 300; dipCard({k:kind, x:best}); }
}
/* blokken tussen AI-landen, licht gehouden: een klein land dat bang is (voor jou of voor een grote buur) zoekt een
   beschermer. Wie het kleine land aanvalt, krijgt de beschermer erbij. Hooguit drie beschermelingen per land, twee jaar. */
function dipBlocs(){
  const me = G.player, d = G.day, cnt = {}, pr = G.prot;
  for(const x in pr){
    const g = pr[x];
    if(!alive(x) || !alive(g) || atWar(x, g) || (G.protD[x] || 0) <= d){ delete pr[x]; delete G.protD[x]; } else cnt[g] = (cnt[g] || 0) + 1;
  }
  if(d < 30) return;
  let ch = false;
  for(const x of CIDS){
    if(x === me || !alive(x) || pr[x] || isAlly(x) || MAJORS.has(x) || enemiesOf(x).length) continue;
    const nb = neighbors(x); if(nb.length < 2) continue;
    const px = armyPow(x), fearMe = (G.ae[x] || 0) >= 20 && !hasPact(x);
    let pred = null, pp2 = 2 * px;
    for(const h of nb) if(h !== me && armyPow(h) > pp2){ pp2 = armyPow(h); pred = h; }
    if(!fearMe && !(pred && Math.random() < 0.15)) continue;
    let g = null, gp = 1.5 * px;
    for(const h of nb){
      if(h === me || h === pred || pr[h] || atWar(h, x) || (cnt[h] || 0) >= 3 || (fearMe && isAlly(h)) || (G.truce && truceLeft(h, x) > 0)) continue;
      if(armyPow(h) > gp){ gp = armyPow(h); g = h; }
    }
    if(!g) continue;
    pr[x] = g; G.protD[x] = d + 720; cnt[g] = (cnt[g] || 0) + 1; ch = true;
    if(fearMe) toast(cname(x) + ' zoekt uit angst voor jou bescherming bij ' + cname(g) + ': val je ' + cname(x) + ' aan, dan doet ' + cname(g) + ' mee', 'war', 'prot' + x);
    else if(MAPNAME === 'europe' && neighbors(me).includes(x)) toast(cname(x) + ' zoekt bescherming bij ' + cname(g) + ' (bang voor ' + cname(pred) + ')', '', 'prot' + x);
  }
  if(ch){ RELC.day = -1; sheetSig = ''; stripSig = null; baseDirty = true; }
}

/* ---- jouw acties ---- */
function dipDo(k, c, arg){
  const me = G.player, n = nat(me), d = G.day, nm = cname(c), cd = G.dipCd;
  const pay = v => { n.cp -= v; };
  const two = () => { const key = k + ':' + c; if(UI.confirm === key){ UI.confirm = null; return true; } UI.confirm = key; return false; };
  if(atWar(me, c)) return;
  if(k === 'imp'){
    if(n.cp < DCP.imp || (cd['imp:' + c] || 0) > d || ((G.relM[c] || {}).verb || 0) >= 40) return;
    pay(DCP.imp); cd['imp:' + c] = d + 30; relAdd(c, 'verb', 12, 40);
    toast('Gezanten naar ' + nm + ': relatie +12 (nu ' + sgn(relOf(c).v) + ')', 'good', 'dip');
  } else if(k === 'pact'){
    const ev = dipEval('pact', c); if(!ev.ok || n.cp < DCP.pact) return;
    pay(DCP.pact); G.pact[c] = d + PACT_DAYS; aiVriend(c);
    toast('Niet-aanvalsverdrag met ' + nm + ' getekend: twee jaar geen oorlog', 'good', 'dip');
  } else if(k === 'pactx'){
    if(!hasPact(c) || G.pact[c] <= d + 60 || !two()) return;
    G.pact[c] = d + 60; relAdd(c, 'opz', -15);
    toast('Niet-aanvalsverdrag met ' + nm + ' opgezegd: het vervalt over 60 dagen', 'war', 'dip');
  } else if(k === 'access'){
    const ev = dipEval('access', c); if(!ev.ok || n.cp < DCP.access || hasAccess(c)) return;
    pay(DCP.access); G.access[c] = Math.max(1, d);
    toast(nm + ' geeft doorgangsrecht: jullie divisies mogen door elkaars land trekken', 'good', 'dip');
  } else if(k === 'accessx'){
    if(!hasAccess(c) || !two()) return;
    relAdd(c, 'opz', -5); dipEnd('access', c);
    toast('Doorgangsrecht met ' + nm + ' opgezegd', '', 'dip');
  } else if(k === 'ally'){
    const ev = dipEval('ally', c); if(!ev.ok || n.cp < DCP.ally || isAlly(c)) return;
    pay(DCP.ally); dipAlly(c);
    toast('Bondgenootschap met ' + nm + ': wie een van jullie aanvalt, krijgt met beiden te maken', 'good', 'dip');
  } else if(k === 'allyx'){
    if(!isAlly(c) || !two()) return;
    relAdd(c, 'opz', -25); G.pact[c] = Math.max(G.pact[c] || 0, d + 90); dipEnd('ally', c);
    toast('Bondgenootschap met ' + nm + ' opgezegd. Er geldt nog 90 dagen een niet-aanvalsverdrag', 'war', 'dip');
  } else if(k === 'call'){
    const e = arg, ev = dipEval('call', c, e); if(!ev.ok || n.cp < DCP.call) return;
    pay(DCP.call); declare(c, e, me);
    if(atWar(c, e)){ const w = G.aggr[wk(c, e)]; if(w) w.for = me; relAdd(c, 'oproep', -15); }
  } else if(k === 'lend'){
    const f = clamp(+arg || 0, 0, 30) / 100, cur = G.lend.find(l => l.from === me && l.to === c);
    if(!f){ if(cur){ G.lend = G.lend.filter(l => l !== cur); toast('Steun aan ' + nm + ' gestopt', '', 'dip'); } }
    else {
      if(!dipCanAid(c)) return;
      let tot = f; for(const l of G.lend) if(l.from === me && l !== cur) tot += l.f;
      if(tot > 0.5){ toast('Je kunt hooguit de helft van je productie weggeven', 'war', 'dip'); return; }
      if(cur){ cur.f = f; cur.until = d + 90; } else { G.lend.push({from:me, to:c, f, until:d + 90}); relAdd(c, 'steun', 3, 40); }
      toast('Lend-lease aan ' + nm + ': ' + Math.round(100 * f) + '% van je productie, 90 dagen', 'good', 'dip');
    }
    economy(true);
  } else if(k === 'ask'){
    const ev = dipEval('ask', c); if(!ev.ok) return;
    cd['ask:' + c] = d + 180;
    if(!G.lend.some(l => l.from === c && l.to === me)) G.lend.push({from:c, to:me, f:0.1, until:d + 90});
    const ne = isAlly(c) ? dipSendExp(c) : 0;
    toast(nm + ' stuurt steun: 10% van zijn productie, 90 dagen' + (ne ? ', en een expeditiekorps' : ''), 'good', 'dip');
    economy(true);
  } else if(k === 'fab'){
    if(!dipCanAid(c)) return;
    let best = null; for(const p of owned(me)) if(G.fac[p] >= FAB_ADD && (!best || G.fac[p] > G.fac[best])) best = p;
    if(!best || facTot(me) < 4){ toast('Je hebt zelf te weinig fabrieken om er een weg te geven', 'war', 'dip'); return; }
    if(!two()) return;
    G.fac[best] -= FAB_ADD; addFac(c, FAB_ADD); relAdd(c, 'gift', 10, 40); FTC.day = -1;
    toast('Fabriek uit ' + plek(best) + ' geschonken aan ' + nm + ': relatie +10', 'good', 'dip');
    economy(true);
  } else if(k === 'give' || k === 'loan'){
    const us = dipSel(); if(!us.length) return;
    if(k === 'loan' ? !(isAlly(c) && enemiesOf(c).length) : !dipCanAid(c)) return;
    if(k === 'give' && !two()) return;
    const cnt = dipGive(us, c, k === 'loan');
    relAdd(c, k === 'loan' ? 'steun' : 'gift', (k === 'loan' ? 2 : 3) * cnt, 40);
    toast(k === 'loan' ? cnt + (cnt === 1 ? ' divisie' : ' divisies') + ' als expeditieleger naar ' + nm + ': ze komen terug na de oorlog' : cnt + (cnt === 1 ? ' divisie' : ' divisies') + ' geschonken aan ' + nm, 'good', 'dip');
  } else if(k === 'recall'){
    const cnt = dipReturn(u => u.home === me && u.c === c);
    if(cnt) toast('Expeditieleger teruggeroepen uit ' + nm + ': ' + cnt + (cnt === 1 ? ' divisie' : ' divisies'), 'good', 'dip');
  } else if(k === 'dbrk'){
    if(!dipBound(c) || !two()) return;
    declare(me, c);
  }
  dipChanged();
}
function dipAlly(c){ G.ally[c] = Math.max(1, G.day); aiVriend(c); delete G.access[c]; if(G.prot[c]){ delete G.prot[c]; delete G.protD[c]; } dipChanged(); }
// jouw geselecteerde divisies die je kunt weggeven (niet in gevecht, niet zelf geleend)
const dipSel = () => [...UI.sel].map(unitById).filter(u => u && u.c === G.player && !u.att && !u.air && !u.home);

/* ---- beslissingskaarten: verzoeken en voorstellen van de AI ---- */
function dipCard(cd){
  G.cards ||= [];
  if(G.cards.some(x => x.k === cd.k && x.x === cd.x && x.y === cd.y)) return;
  cd.dip = 1; cd.day = G.day; ntfAdd(cd); sfx('card');
  cardSig = '';
}
function dipCardOk(cd){
  const me = G.player, x = cd.x;
  if(!CN[x] || !alive(x) || atWar(me, x)) return false;
  if(cd.k === 'dipcall') return isAlly(x) && CN[cd.y] && alive(cd.y) && atWar(x, cd.y) && !atWar(me, cd.y);
  if(cd.k === 'dipally') return !isAlly(x);
  if(cd.k === 'dippact') return !dipBound(x);
  if(cd.k === 'diplend') return isAlly(x);
  return false;
}
function dipCardH(cd, head, opt){
  const me = G.player, x = cd.x, nm = esc(cname(x)), r = relOf(x).v, pm = Math.max(1, armyPow(me));
  const row = (icon, t, v) => '<div>' + ic(icon) + '<span>' + t + '</span><b>' + v + '</b></div>';
  const th = dipThreat(x), fear = th ? esc(cname(th[0])) : '';
  if(cd.k === 'dipcall'){
    const y = cd.y, ny = esc(cname(y)), pact = hasPact(y);
    return head('schild', nm + ' vraagt je hulp', ny + ' heeft je bondgenoot aangevallen · ' + fmtDate(G.day), '')
      + '<div class="crows">' + row('leger', 'Leger van ' + ny, NF.format(armyPow(y) / pm) + '× het jouwe') + row('leger', 'Leger van ' + nm, NF.format(armyPow(x) / pm) + '× het jouwe') + row('vrede', 'Relatie met ' + nm, sgn(r)) + '</div>'
      + '<div class="copts">' + opt('yes', 'zwaard', 'Kom te hulp', 'Je verklaart ' + ny + ' de oorlog. Verdedigend: geen agressie, geen verlies aan steun' + (pact ? '. Je niet-aanvalsverdrag met ' + ny + ' vervalt' : ''), 'pri')
      + opt('no', 'wit', 'Blijf erbuiten', 'Relatie −30' + (r - 30 < 15 ? ': ' + nm + ' zegt dan het bondgenootschap op' : ''), 'war') + '</div>';
  }
  if(cd.k === 'dipally')
    return head('schild', nm + ' stelt een bondgenootschap voor', (fear ? 'Uit vrees voor ' + fear : 'Jullie relatie is uitstekend') + ' · relatie ' + sgn(r), 'win')
      + '<div class="crows">' + row('leger', 'Leger van ' + nm, NF.format(armyPow(x) / pm) + '× het jouwe') + (th ? row('agr', 'Hun grootste zorg', fear) : '') + '</div>'
      + '<div class="copts">' + opt('yes', 'check', 'Sluit het bondgenootschap', 'Wie een van jullie aanvalt, krijgt met beiden te maken. Doorgang door elkaars land', 'pri')
      + opt('no', 'wit', 'Sla af', 'Relatie −5. Later kun je het zelf voorstellen') + '</div>';
  if(cd.k === 'dippact')
    return head('vrede', nm + ' stelt een niet-aanvalsverdrag voor', (fear ? 'Ze hebben de handen vol aan ' + fear : 'Ze zoeken zekerheid') + ' · relatie ' + sgn(r), '')
      + '<div class="copts">' + opt('yes', 'check', 'Teken', 'Twee jaar geen oorlog tussen jullie. Breken kost je 15% oorlogssteun en het vertrouwen van iedereen', 'pri')
      + opt('no', 'wit', 'Sla af', 'Je houdt je handen vrij') + '</div>';
  if(cd.k === 'diplend'){
    const amt = nat(me).ppd * 0.15;
    return head('fab', nm + ' vraagt om steun', 'Je bondgenoot staat er slecht voor (overgave ' + pct(meterOf(x)) + '%)', '')
      + '<div class="crows">' + row('fab', 'Gevraagd', '15% van je productie · 90 d') + row('tijd', 'Dat kost je', '−' + NF.format(amt) + ' per dag') + '</div>'
      + '<div class="copts">' + opt('yes', 'check', 'Stuur lend-lease', 'Hun fabrieken draaien op jouw staal. De relatie groeit', 'pri')
      + opt('no', 'wit', 'Weiger', 'Relatie −8') + '</div>';
  }
  return '';
}
function dipResolve(cd, choice){
  const me = G.player, x = cd.x, yes = choice === 'yes', d = G.day;
  if(!dipCardOk(cd)) return;
  if(cd.k === 'dipcall'){
    const y = cd.y;
    if(yes){
      declare(me, y, x);
      if(atWar(me, y)){ G.aggr[wk(me, y)] = {a:y, just:true}; relAdd(x, 'hulp', 15, 30); toast('Je komt ' + cname(x) + ' te hulp tegen ' + cname(y), 'good'); }
    } else {
      relAdd(x, 'weiger', -30);
      if(relOf(x).v < 15){ G.pact[x] = Math.max(G.pact[x] || 0, d + 90); dipEnd('ally', x); toast(cname(x) + ' voelt zich in de steek gelaten en zegt het bondgenootschap op', 'war'); }
      else toast(cname(x) + ' is teleurgesteld: relatie −30', 'war');
    }
  } else if(cd.k === 'dipally'){
    if(yes){ dipAlly(x); toast('Bondgenootschap met ' + cname(x) + ' gesloten', 'good'); } else relAdd(x, 'nee', -5);
  } else if(cd.k === 'dippact'){
    if(yes){ G.pact[x] = d + PACT_DAYS; aiVriend(x); toast('Niet-aanvalsverdrag met ' + cname(x) + ' getekend: twee jaar geen oorlog', 'good'); }
  } else if(cd.k === 'diplend'){
    if(yes){
      let tot = 0.15; for(const l of G.lend) if(l.from === me) tot += l.f;
      if(tot <= 0.5){ G.lend.push({from:me, to:x, f:0.15, until:d + 90}); relAdd(x, 'steun', 5, 40); toast('Lend-lease aan ' + cname(x) + ': 15% van je productie, 90 dagen', 'good'); economy(true); }
      else toast('Je geeft al de helft van je productie weg', 'war');
    } else relAdd(x, 'weiger', -8);
  }
  dipChanged();
}

/* ---- interface: vel, contextstrook, tooltip ---- */
const sgn = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(Math.round(v));
const relCls = r => r >= 30 ? 'rg' : r >= 10 ? 'rf' : r > -10 ? 'rn' : r > -35 ? 'rc' : 'rh';
const relWord = r => r >= 60 ? 'hartelijk' : r >= 30 ? 'vriendelijk' : r >= 10 ? 'welwillend' : r > -10 ? 'neutraal' : r > -35 ? 'koel' : 'vijandig';
const relBar = r => '<span class="dpm"><i class="' + (r >= 0 ? 'p' : 'n') + '" style="width:' + Math.min(50, Math.abs(r) / 2) + '%"></i></span>';
const evTip = ev => ev.parts.map(([t, v]) => t + ' ' + sgn(v)).join(' · ') + ' = ' + sgn(ev.s) + (ev.hard ? ' · ' + ev.hard : '') + ' (ja vanaf 0)';
function evWhy(ev){
  if(ev.hard) return 'weigert: ' + ev.hard;
  let w = null; for(const p of ev.parts) if(p[0] !== 'Relatie' && p[1] < 0 && (!w || p[1] < w[1])) w = p;
  return 'weigert: nog ' + Math.ceil(-ev.s) + ' relatie tekort' + (w ? ' (' + w[0].toLowerCase() + ')' : '');
}
function dipTipH(c){ const st = dipState(c); return st === 'ally' ? ' <span class="okc">bondgenoot</span>' : st === 'access' ? ' <span class="okc">doorgang</span>' : st === 'pact' ? ' <span class="mut">· niet-aanvalsverdrag</span>' : ''; }
// compacte rij in de contextstrook van een aangetikt land
function dipStripH(c){
  const me = G.player;
  if(atWar(me, c)) return '';
  const rel = relOf(c), r = rel.v, n = nat(me), d = G.day;
  let h = '<span class="chip2 ' + relCls(r) + '" title="Relatie met jou: ' + esc(rel.why.map(([t, v]) => t + ' ' + sgn(v)).join(' · ') || 'nog geen geschiedenis') + '">' + ic('vrede') + relWord(r) + ' ' + sgn(r) + '</span>';
  if(isAlly(c)) h += '<span class="chip2 good" title="Bondgenoot: jullie verdedigen elkaar en mogen door elkaars land">' + ic('schild') + 'bondgenoot</span>';
  else if(hasAccess(c)) h += '<span class="chip2 good" title="Doorgangsrecht: je divisies mogen door dit land trekken">' + ic('prov') + 'doorgang</span>';
  if(hasPact(c)) h += '<span class="chip2" title="Niet-aanvalsverdrag">' + ic('vrede') + 'pact ' + (G.pact[c] - d) + ' d</span>';
  const g = G.prot[c];
  if(g && alive(g)) h += '<span class="chip2' + (dipBound(g) ? '' : ' hot') + '" title="Val je ' + esc(cname(c)) + ' aan, dan doet ' + esc(cname(g)) + ' mee' + (dipBound(g) ? ' — behalve nu: jullie hebben een verdrag' : '') + '">' + ic('schild') + 'beschermd door ' + esc(cname(g)) + '</span>';
  const cdl = (G.dipCd['imp:' + c] || 0) - d, cap = ((G.relM[c] || {}).verb || 0) >= 40;
  h += '<button class="btn sm" data-dip="imp:' + c + '"' + (cdl > 0 || cap || n.cp < DCP.imp ? ' disabled' : '') + ' title="Relaties verbeteren: +12, kost ' + DCP.imp + ' bevelpunten' + (cdl > 0 ? ' · weer over ' + cdl + ' d' : cap ? ' · maximum bereikt' : '') + '">' + ic('steun') + 'Relatie +12</button>';
  h += '<button class="btn sm" data-dip="sheet:' + c + '" title="Verdragen, bondgenootschap en steun">' + ic('vrede') + 'Diplomatie</button>';
  if(dipBound(c)){ const cf = UI.confirm === 'dbrk:' + c;
    h += '<button class="btn two' + (cf ? ' war' : '') + '" data-dip="dbrk:' + c + '" title="Verdragbreuk: meteen oorlog, −15% oorlogssteun, agressie bij alle buren en het wantrouwen van je verdragspartners.">' + ic('oorlog') + '<span>' + (cf ? 'Bevestig verraad' : isAlly(c) ? 'Verraad bondgenoot' : 'Breek het pact') + '<small>oorlog · −15% steun</small></span></button>'; }
  return h;
}
function dipSheetH(){
  const me = G.player, n = nat(me), d = G.day;
  const nbs = new Set(neighbors(me)), F = UI.dipF || 'nb', S = UI.dipS || 'rel';
  const allies = Object.keys(G.ally).filter(alive), np = Object.keys(G.pact).filter(c => hasPact(c)).length;
  const aid = new Set(); let flow = 0;
  for(const l of G.lend){ if(l.from === me){ flow -= l.amt || 0; aid.add(l.to); } else if(l.to === me){ flow += l.amt || 0; aid.add(l.from); } }
  let h = '<div class="flow2 dph"><span class="fl" title="Bevelpunten: voorstellen en gezanten kosten bevel">' + ic('bevel') + '<b>' + Math.floor(n.cp) + '</b></span>'
    + '<span class="fl" title="Bondgenoten: ' + (allies.map(cname).join(', ') || 'geen') + '">' + ic('schild') + '<b>' + allies.length + '</b><small>bondgeno' + (allies.length === 1 ? 'ot' : 'ten') + '</small></span>'
    + '<span class="fl" title="Niet-aanvalsverdragen">' + ic('vrede') + '<b>' + np + '</b><small>pact' + (np === 1 ? '' : 'en') + '</small></span>'
    + (aid.size ? '<span class="fl" title="Steun (lend-lease): wat je per dag krijgt of weggeeft">' + ic('fab') + '<b>' + (flow >= 0 ? '+' : '−') + NF.format(Math.abs(flow)) + '</b><small>/dag</small></span>' : '') + '</div>';
  const SL = {rel:'relatie', pow:'sterkte', nm:'naam'}, SN = {rel:'pow', pow:'nm', nm:'rel'};
  h += '<div class="gsegs dpf">' + [['nb', 'Buren'], ['tr', 'Verdragen'], ['war', 'Oorlog'], ['all', 'Alle']].map(([k, l]) => '<button class="gseg' + (F === k ? ' on' : '') + '" data-dip="f:' + k + '">' + l + '</button>').join('')
    + '<button class="gseg dps" data-dip="s:' + SN[S] + '" title="Sorteren: buren staan altijd bovenaan">↕ ' + SL[S] + '</button></div>';
  const rows = [];
  for(const c of CIDS){
    if(c === me || !alive(c)) continue;
    const st = dipState(c), nb = nbs.has(c), tr = st === 'ally' || st === 'access' || st === 'pact' || aid.has(c);
    if(c !== UI.dipC && (F === 'nb' ? !(nb || tr || st === 'war') : F === 'tr' ? !tr : F === 'war' ? st !== 'war' : false)) continue;
    rows.push({c, st, nb, tr, r: relOf(c).v, p: armyPow(c), nm: cname(c)});
  }
  rows.sort((a, b) => (b.nb - a.nb) || (S === 'rel' ? b.r - a.r : S === 'pow' ? b.p - a.p : 0) || (a.nm < b.nm ? -1 : a.nm > b.nm ? 1 : 0));
  if(!rows.length) h += '<div class="blk empty" style="margin-top:.5rem">' + ic('vrede') + '<span>' + (F === 'tr' ? 'Nog geen verdragen. Kies Buren en tik een land.' : F === 'war' ? 'Je bent met niemand in oorlog.' : 'Geen landen.') + '</span></div>';
  const MAXR = 60;
  h += '<div class="dplist">';
  for(const o of rows.slice(0, MAXR)){
    const c = o.c, open = UI.dipC === c, st = o.st;
    const tags = (st === 'war' ? '<i class="dpb w">oorlog</i>' : '') + (st === 'ally' ? '<i class="dpb a">bondgenoot</i>' : '') + (hasPact(c) ? '<i class="dpb">pact</i>' : '') + (st === 'access' ? '<i class="dpb a">doorgang</i>' : '')
      + (aid.has(c) ? '<i class="dpb">steun</i>' : '') + (G.prot[c] ? '<i class="dpb" title="Beschermd door ' + esc(cname(G.prot[c])) + '">▲' + esc(cname(G.prot[c]).slice(0, 3)) + '</i>' : '') + (bondVan(c) ? '<i class="dpb' + (bondVan(c).t === me ? ' w' : '') + '" title="' + esc(bondTeken(c)[2]) + '">coalitie</i>' : G.aiJust[c] != null ? '<i class="dpb w">dreigt</i>' : '');
    h += '<button class="dprow' + (open ? ' on' : '') + (o.nb ? '' : ' far') + '" data-dip="open:' + c + '" aria-expanded="' + open + '"><span class="cdot" style="background:' + colorOf(c) + '"></span><span class="wn">' + esc(cname(c)) + '</span><span class="dpt">' + tags + '</span>'
      + (st === 'war' ? '<span class="dpm"></span><span class="num rh">—</span>' : relBar(o.r) + '<span class="num ' + relCls(o.r) + '">' + sgn(o.r) + '</span>') + '</button>';
    if(open) h += dipDetailH(c);
  }
  h += '</div>';
  if(rows.length > MAXR) h += '<p class="help">Nog ' + (rows.length - MAXR) + ' landen: kies een filter, of tik een land op de kaart en dan Diplomatie.</p>';
  const rules = '<div class="rules">'
    + '<p>' + ic('vrede') + '<span><b>Relatie</b> (−100 tot +100): daalt door jouw agressie, verdragbreuk en oorlog tegen hun vrienden; stijgt door lange vrede, een gezamenlijke vijand, gezanten, verdragen en steun. De AI zegt ja zodra de optelsom bij een voorstel op 0 of hoger uitkomt: geen dobbelsteen.</span></p>'
    + '<p>' + ic('vrede') + '<span><b>Niet-aanvalsverdrag</b> (2 jaar): zij vallen jou niet aan en doen niet mee aan een coalitie. Jij kunt het breken, maar dat kost 15% oorlogssteun, agressie bij alle buren en het vertrouwen van je andere partners. Opzeggen kan netjes: 60 dagen.</span></p>'
    + '<p>' + ic('prov') + '<span><b>Doorgangsrecht</b>: jullie divisies mogen door elkaars land trekken en er staan. Je verovert er niets en herstelt er traag (1,5% per dag). Aanvallen vanuit hun land kan alleen op een gezamenlijke vijand: een land waarmee de gastheer zelf in oorlog is. Eindigt het recht, dan keren je troepen terug naar eigen gebied.</span></p>'
    + '<p>' + ic('schild') + '<span><b>Bondgenootschap</b>: wordt een van jullie aangevallen, dan doet de ander mee. Bij jouw aanvalsoorlog kun je een bondgenoot <b>te wapen roepen</b>; of hij komt hangt af van relatie, grens en kracht. Bondgenoten vallen elkaar niet aan, tellen niet mee voor een coalitie, schrikken aanvallers af en mogen door elkaars land. Jouw troepen in hun land verdedigen het mee. Een provincie van je bondgenoot die jij bevrijdt, gaat terug naar hem (en andersom).</span></p>'
    + '<p>' + ic('wit') + '<span><b>Vrede</b>: sluit jij vrede, dan doen de bondgenoten die voor jou meevochten dat ook; ieder houdt wat hij bezet. Een bondgenoot die zelf verslagen wordt of geen front meer heeft, kan eerder apart vrede sluiten. Wat een bondgenoot verovert, houdt hij zelf.</span></p>'
    + '<p>' + ic('fab') + '<span><b>Steun</b> aan een bondgenoot of aan wie tegen jouw vijand vecht: lend-lease (10–30% van je productie, 90 dagen), een fabriek, of divisies: uitlenen als expeditieleger (komt terug na de oorlog) of schenken. Zit jij in het nauw, dan sturen bondgenoten jou steun. Alles verbetert de relatie.</span></p>'
    + '<p>' + ic('agr') + '<span><b>Bescherming</b>: kleine landen die bang zijn (voor jou of een grote buur) zoeken een beschermer. Val je zo’n land aan, dan doet de beschermer mee, tenzij hij een verdrag met jou heeft.</span></p></div>';
  h += det('diphow', ic('info') + 'Hoe werkt diplomatie?', rules, false);
  return h;
}
// uitgeklapt land: redenen van de relatie en alle acties met kosten en het antwoord van de AI
function dipDetailH(c){
  const me = G.player, n = nat(me), d = G.day, rel = relOf(c), st = dipState(c), nm = esc(cname(c));
  const pm = Math.max(1, armyPow(me)), cd = G.dipCd;
  const prs = []; for(const x in G.prot) if(G.prot[x] === c && alive(x)) prs.push(cname(x));
  const th = dipThreat(c);
  let h = '<div class="dpd"><div class="dpc">'
    + '<span class="chip2 ' + relCls(rel.v) + '">' + ic('vrede') + relWord(rel.v) + ' ' + sgn(rel.v) + '</span>'
    + '<span class="chip2" title="Hun leger vergeleken met het jouwe">' + ic('leger') + NF.format(armyPow(c) / pm) + '× jij</span>'
    + (G.prot[c] ? '<span class="chip2' + (dipBound(G.prot[c]) ? '' : ' hot') + '" title="Val je ' + nm + ' aan, dan doet de beschermer mee' + (dipBound(G.prot[c]) ? ' (nu niet: jullie hebben een verdrag)' : '') + '">' + ic('schild') + 'beschermd door ' + esc(cname(G.prot[c])) + '</span>' : '')
    + (prs.length ? '<span class="chip2" title="Val je deze landen aan, dan doet ' + nm + ' mee">' + ic('schild') + 'beschermt ' + esc(prs.join(', ')) + '</span>' : '')
    + (th ? '<span class="chip2" title="Hun grootste zorg: maakt een bondgenootschap met jou aantrekkelijker">' + ic('agr') + (th[1] >= 30 ? 'in oorlog met ' : 'vreest ') + esc(cname(th[0])) + '</span>' : '')
    + (bondVan(c) ? '<span class="chip2 ' + bondTeken(c)[3] + '" title="' + esc(bondTeken(c)[2]) + '">' + ic('verbond') + 'coalitie ' + esc(bondTeken(c)[1]) + '</span>' : '')
    + (G.aiJust[c] != null && !(bondVan(c) && bondVan(c).t === me) ? '<span class="chip2 hot">' + ic('oorlog') + 'bereidt oorlog voor</span>' : '')
    + '<span class="chip2" title="' + esc(karTeken(c)[2]) + '">' + ic(karTeken(c)[0]) + karTeken(c)[1].toLowerCase() + '</span>'
    + '<button class="btn sm" data-dip="go:' + c + '" title="Toon op de kaart">' + ic('prov') + 'Kaart</button></div>';
  h += '<div class="dpw">' + (rel.why.length ? rel.why.map(([t, v]) => '<span><i>' + esc(t) + '</i><b class="' + (v > 0 ? 'okc' : 'warc') + '">' + sgn(v) + '</b></span>').join('') : '<span><i>Nog geen geschiedenis met elkaar</i><b>0</b></span>') + '</div>';
  if(st === 'war') return h + '<p class="help">In oorlog: diplomatie kan pas weer na de vrede. Onderhandelen doe je in Overzicht, onder Oorlogen.</p></div>';
  const B = (k, icon, t, sub, dis, cls, tip) => '<button class="btn two' + (cls ? ' ' + cls : '') + '" data-dip="' + k.replace('#', c) + '"' + (dis ? ' disabled' : '') + (tip ? ' title="' + esc(tip) + '"' : '') + '>' + ic(icon) + '<span>' + t + '<small>' + sub + '</small></span></button>';
  const evB = (kind, k, icon, t, e) => { const ev = dipEval(kind, c, e), cost = DCP[kind] || 0; return B(k, icon, t, ev.ok ? (n.cp < cost ? 'te weinig bevel (' + cost + ')' : 'zegt ja' + (cost ? ' · ' + cost + ' bevel' : '')) : evWhy(ev), !ev.ok || n.cp < cost, '', evTip(ev)); };
  const cf = k => UI.confirm === k + ':' + c;
  h += '<div class="dpa">';
  // relatie
  { const cdl = (cd['imp:' + c] || 0) - d, cap = ((G.relM[c] || {}).verb || 0) >= 40;
    h += B('imp:#', 'steun', 'Relaties verbeteren', cdl > 0 ? 'gezanten onderweg · weer over ' + cdl + ' d' : cap ? 'meer kunnen gezanten niet doen' : '+12 · ' + DCP.imp + ' bevel', cdl > 0 || cap || n.cp < DCP.imp); }
  // verdragen
  if(hasPact(c)){ const left = G.pact[c] - d;
    h += '<span class="dps2">' + ic('vrede') + 'Niet-aanvalsverdrag<small>nog ' + left + ' d</small></span>';
    if(left < 180) h += evB('pact', 'pact:#', 'vrede', 'Verdrag verlengen');
    if(!isAlly(c)) h += B('pactx:#', 'wit', cf('pactx') ? 'Bevestig opzeggen' : 'Verdrag opzeggen', left <= 60 ? 'loopt al af' : 'vervalt na 60 d · relatie −15', left <= 60, cf('pactx') ? 'war' : '');
  } else if(!isAlly(c)) h += evB('pact', 'pact:#', 'vrede', 'Niet-aanvalsverdrag');
  if(isAlly(c)){
    h += '<span class="dps2 ok">' + ic('schild') + 'Bondgenoot<small>sinds ' + fmtDate(G.ally[c]) + ' · doorgang inbegrepen</small></span>';
    for(const e of enemiesOf(me)) if(!atWar(c, e)) h += evB('call', 'call:#:' + e, 'zwaard', 'Roep te wapen: ' + esc(cname(e)), e);
    h += B('allyx:#', 'wit', cf('allyx') ? 'Bevestig opzeggen' : 'Bondgenootschap opzeggen', 'relatie −25 · daarna 90 d pact', false, cf('allyx') ? 'war' : '');
  } else {
    if(hasAccess(c)) h += '<span class="dps2 ok">' + ic('prov') + 'Doorgangsrecht<small>sinds ' + fmtDate(G.access[c]) + '</small></span>' + B('accessx:#', 'wit', cf('accessx') ? 'Bevestig opzeggen' : 'Doorgang opzeggen', 'troepen keren terug · relatie −5', false, cf('accessx') ? 'war' : '');
    else h += evB('access', 'access:#', 'prov', 'Doorgangsrecht');
    h += evB('ally', 'ally:#', 'schild', 'Bondgenootschap');
  }
  h += '</div>';
  // steun
  const can = dipCanAid(c), cur = G.lend.find(l => l.from === me && l.to === c), inc = G.lend.find(l => l.from === c && l.to === me);
  h += '<div class="dpsub">' + ic('fab') + 'Steun' + (can ? '' : '<small>alleen aan bondgenoten en aan wie tegen jouw vijand vecht</small>') + '</div>';
  if(inc) h += '<div class="alert own">' + ic('fab') + '<span>' + nm + ' steunt jou: <b>+' + NF.format(inc.amt || 0) + '</b> productie per dag</span><span class="num">' + (inc.until - d) + ' d</span></div>';
  if(cur) h += '<div class="alert own">' + ic('fab') + '<span>Jij geeft ' + Math.round(100 * cur.f) + '%: <b>−' + NF.format(cur.amt || 0) + '</b> per dag voor jou, hun productie nu ' + NF.format(nat(c).ppd) + '</span><span class="num">' + (cur.until - d) + ' d</span></div>';
  h += '<div class="dpl"><span class="dpll">Lend-lease<small>deel van je productie, 90 d</small></span>' + [10, 20, 30].map(f => '<button class="gseg' + (cur && Math.round(100 * cur.f) === f ? ' on' : '') + '" data-dip="lend:' + c + ':' + f + '"' + (can ? '' : ' disabled') + ' title="' + f + '% van je productie (nu ' + NF.format(n.ppd + (cur ? cur.amt || 0 : 0)) + ' per dag) gaat 90 dagen naar ' + nm + '">' + f + '%</button>').join('')
    + (cur ? '<button class="gseg" data-dip="lend:' + c + ':0">stop</button>' : '') + '</div>';
  h += '<div class="dpa">';
  { const ev = dipEval('ask', c); h += B('ask:#', 'fab', 'Vraag om steun', ev.ok ? 'zegt ja: 10% van hun productie, 90 d' : evWhy(ev), !ev.ok, '', evTip(ev)); }
  h += B('fab:#', 'fab', cf('fab') ? 'Bevestig: fabriek weg' : 'Schenk een fabriek', 'relatie +10 · jij −' + NF.format(FAB_ADD * 0.6) + ' per dag', !can, cf('fab') ? 'war' : '');
  const ns = dipSel().length, out = G.units.filter(u => u.home === me && u.c === c).length, inn = G.units.filter(u => u.home === c && u.c === me).length;
  const loanOk = isAlly(c) && enemiesOf(c).length > 0;
  h += B('loan:#', 'leger', 'Leen ' + (ns || '') + ' divisie' + (ns === 1 ? '' : 's') + ' uit', !ns ? 'selecteer eerst divisies op de kaart' : !isAlly(c) ? 'alleen aan een bondgenoot' : !loanOk ? 'ze zijn niet in oorlog' : 'expeditieleger: terug na de oorlog', !ns || !loanOk);
  h += B('give:#', 'leger', cf('give') ? 'Bevestig: ' + ns + ' weggeven' : 'Schenk ' + (ns || '') + ' divisie' + (ns === 1 ? '' : 's'), !ns ? 'selecteer eerst divisies op de kaart' : 'voorgoed · relatie +3 per divisie', !ns || !can, cf('give') ? 'war' : '');
  if(out) h += B('recall:#', 'leger', 'Roep expeditieleger terug', out + (out === 1 ? ' divisie' : ' divisies') + ' van jou bij ' + nm, false);
  h += '</div>';
  if(inn) h += '<div class="alert own">' + ic('leger') + '<span>Expeditiekorps van ' + nm + ' onder jouw bevel</span><span class="num">' + inn + '</span></div>';
  return h + '</div>';
}
const DIP2 = new Set(['pactx', 'accessx', 'allyx', 'fab', 'give', 'dbrk']);
function dipAct(a){
  const [k, c, arg] = a.split(':');
  if(k === 'f'){ UI.dipF = c; UI.dipC = null; return; }
  if(k === 's'){ UI.dipS = c; return; }
  if(!CN[c] || c === G.player || !alive(c)) return;
  if(k === 'open'){ UI.dipC = UI.dipC === c ? null : c; UI.confirm = null; return; }
  if(k === 'sheet'){ UI.sheet = 'dip'; UI.dipC = c; UI.target = null; UI.confirm = null; UI.info = null; setTimeout(() => { const r = $('sheet').querySelector('.dprow.on'); if(r) r.scrollIntoView({block:'nearest'}); }, 0); return; }
  if(k === 'go'){ fitCountry(c); return; }
  const key = k + ':' + c; if(DIP2.has(k)){ if(UI.confirm !== key){ UI.confirm = key; return; } } UI.confirm = null;   // twee keer tikken bij iets wat je niet terugdraait
  act('dip', k, c, arg, k === 'give' || k === 'loan' ? [...UI.sel] : null);
}
function dipClick(e){
  const b = e.target.closest('[data-dip]'); if(!b || b.disabled || !G || G.over) return;
  if(b.getAttribute('aria-disabled') === 'true'){ const t = (b.dataset.tip || '').split('\n')[0]; if(t) toast(t, 'war', 'bad'); return; }   // tegel in Commandant: zeg waarom het niet kan
  sfx('tap'); dipAct(b.dataset.dip);
  stripSig = null; sheetSig = ''; renderAll();
}
$('sheet').addEventListener('click', dipClick);
$('strip').addEventListener('click', dipClick);

/* ================= meta: onderscheidingen, dagelijkse uitdaging, records ================= */
const ACH = [
  {id:'cap1',   t:'Eerste verovering',     d:'Neem een provincie in',                        ic:'vlag'},
  {id:'win1',   t:'Veldheer',              d:'Laat een land capituleren of win een vrede',  ic:'ster'},
  {id:'army50', t:'Massaleger',            d:'Heb 50 divisies tegelijk op de been',         ic:'leger'},
  {id:'ind50',  t:'Industrieel',           d:'Beheer 50 fabrieken',                          ic:'fab'},
  {id:'calm',   t:'Diplomaat',             d:'Drie jaar zonder coalitie tegen je',           ic:'vrede'},
  {id:'winE',   t:'Overwinning',           d:'Win een spel (elk niveau)',                    ic:'medaille'},
  {id:'total',  t:'Totale overwinning',    d:'Verover alles: geen ander land meer over',      ic:'ster'},
  {id:'winN',   t:'Strateeg',              d:'Win op Normaal of hoger',                      ic:'medaille'},
  {id:'winH',   t:'Meester',               d:'Win op Moeilijk of Zwaar',                     ic:'medaille'},
  {id:'small',  t:'David',                 d:'Win met een land van hoogstens 6 provincies',  ic:'schild'},
  {id:'world',  t:'Wereldmacht',           d:'Win op de wereldkaart',                        ic:'prov'},
  {id:'daily',  t:'Dagtaak',               d:'Voltooi een uitdaging van de dag',             ic:'tijd'},
  {id:'island', t:'Landing',               d:'Neem een provincie in via een zeeroute',       ic:'mar'}
];
const achGet = () => { try{ return JSON.parse(localStorage.getItem('ve_ach') || '{}'); }catch(e){ return {}; } };
function achAward(id){
  const a = achGet(); if(a[id]) return false;
  a[id] = new Date().toISOString().slice(0, 10);
  try{ localStorage.setItem('ve_ach', JSON.stringify(a)); }catch(e){}
  const x = ACH.find(z => z.id === id);
  if(x){ toast('Onderscheiding: ' + x.t + ' · ' + x.d, 'good', 'ach'); sfx('ach'); (G.newAch ||= []).push(id); }
  return true;
}
function achCheck(){
  if(!G || !G.player || !nat(G.player).alive) return;
  const me = G.player, a = achGet();
  if(!a.cap1 && owned(me).some(p => P[p].c !== me)) achAward('cap1');
  if(!a.win1 && G.stats.caps + G.stats.wins > 0) achAward('win1');
  if(!a.army50 && (UCNT[me] || 0) >= 50) achAward('army50');
  if(!a.ind50 && facTot(me) >= 50) achAward('ind50');
  if(!a.calm && G.day >= 1096 && !G.stats.coal) achAward('calm');
}
function achOnWin(){
  const me = G.player, start = CPROV[me].length;
  achAward('winE');
  if(G.diff >= 1 && !G.assisted) achAward('winN');
  if(G.diff >= 2 && !G.assisted) achAward('winH');
  if(start <= 6) achAward('small');
  if(MAPNAME === 'world') achAward('world');
  if(G.daily){ achAward('daily'); try{ const d = JSON.parse(localStorage.getItem('ve_daily') || '{}'); d[G.daily] = Math.max(d[G.daily] || 0, score()); localStorage.setItem('ve_daily', JSON.stringify(d)); }catch(e){} }
}
// uitdaging van de dag: voor iedereen hetzelfde land en niveau, bepaald door de datum
const DAILY_POOL = {
  europe:[['nl','Nederland'],['pl','Polen'],['se','Zweden'],['ro','Roemenië'],['es','Spanje'],['it','Italië'],['gb','Ver. Koninkrijk'],['fr','Frankrijk'],['de','Duitsland'],['cz','Tsjechië'],['hu','Hongarije'],['gr','Griekenland'],['pt','Portugal'],['be','België'],['dk','Denemarken'],['fi','Finland'],['no','Noorwegen'],['at','Oostenrijk'],['ua','Oekraïne'],['rs','Servië']],
  world:[['tur','Turkije'],['bra','Brazilië'],['jpn','Japan'],['egy','Egypte'],['idn','Indonesië'],['arg','Argentinië'],['mex','Mexico'],['ind','India'],['zaf','Zuid-Afrika'],['irn','Iran'],['kor','Zuid-Korea'],['vnm','Vietnam'],['aus','Australië'],['can','Canada'],['esp','Spanje'],['pol','Polen']]
};
function dailyOf(){
  const d = new Date(), key = d.toISOString().slice(0, 10);
  let h = 0; for(const ch of key) h = (h*31 + ch.charCodeAt(0)) >>> 0;
  const map = (h >> 3) % 3 === 0 ? 'world' : 'europe', pool = DAILY_POOL[map];
  const [c, name] = pool[h % pool.length];
  return {key, map, c, name, diff: 1 + ((h >> 8) % 2)};   // Normaal of Moeilijk
}
const dailyDone = () => { try{ return !!JSON.parse(localStorage.getItem('ve_daily') || '{}')[dailyOf().key]; }catch(e){ return false; } };
