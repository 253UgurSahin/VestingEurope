'use strict';
/* ================= spelregels ================= */
const UTYPES = ['inf','mot','tank','art','mar','para','aa'];
const ROLE_TXT = {inf:'Front houden', mot:'Snel doorstoten', tank:'Zware aanval', art:'Vuursteun bij aanval', mar:'Aanvallen over zee', para:'Luchtlanding', aa:'Tegen vliegtuigen',
  fi:'Luchtoverwicht', cas:'Steunt gevechten', bo:'Bombardeert industrie', fab:'Alles sneller bouwen', rocket:'Munitie raketaanval',
  t_inf:'+12% infanterie e.a.', t_arm:'+15% pantser & gemot.', t_air:'+15% luchtmacht'};
const UDESC = {inf:'goedkoop, sterk in verdediging', mot:'snel, voor doorbraken', tank:'+60% aanval in open terrein, zwak in bergen en steden', art:'tot +120% tegen bunkers, steden, heuvels en ingegraven troepen',
  mar:'landen zonder straf (gewone troepen −40%)', para:'luchtlanding: verrast verdedigers of snijdt hun aanvoer af', aa:'neemt de vijandelijke luchtsteun weg'};
const AIR = {
  fi: {name:'Jagers',        pp:120, range:750,  desc:'luchtoverwicht boven hun zone'},
  cas:{name:'Grondaanval',   pp:140, range:550,  desc:'steunen gevechten in hun zone'},
  bo: {name:'Bommenwerpers', pp:170, range:1400, desc:'bombarderen industrie in hun zone'}
};
const ZONE_KM = 280, PARA_KM = 480;
const ITEMS = {};
/* ---- divisies bestaan uit bataljons (sterk versimpelde HOI4-divisies) ---- */
const BAT = {
  inf: {name:'Infanterie',    a:1.3, d:2.8, s:30, pp:12, tech:'inf'},
  mot: {name:'Gemotoriseerd', a:1.7, d:2.3, s:55, pp:20, tech:'arm'},
  tank:{name:'Pantser',       a:4.6, d:2.0, s:52, pp:34, tech:'arm'},
  art: {name:'Artillerie',    a:3.6, d:1.3, s:26, pp:18, tech:'inf'},
  mar: {name:'Mariniers',     a:2.0, d:2.3, s:30, pp:20, tech:'inf'},
  para:{name:'Parachutisten', a:2.3, d:2.0, s:30, pp:24, tech:'inf'},
  aa:  {name:'Luchtafweer',   a:0.7, d:2.0, s:50, pp:15, tech:'inf'}
};
const BDESC = {inf:'houdt het front, goedkoop', mot:'snel; in bergen en steden zwak zoals pantser', tank:'tot +60% aanval in open terrein, zwak in bergen, moeras en steden', art:'tot +120% tegen bunkers, steden, heuvels, bergen en ingraven', mar:'landen zonder straf (anderen −40%)', para:'landt achter de linie: verrast (−25%) of snijdt aanvoer af', aa:'per bataljon −5% vijandelijke luchtsteun'};
// vaste ontwerpen (gebruikt door de AI; mariniers en para's ook door jou)
const FIXT = {
  inf: {name:'Infanterie 7-2',    comp:{inf:7, art:2}},
  mot: {name:'Gemotoriseerd 6-2', comp:{mot:6, tank:2}},
  tank:{name:'Pantser 5-4',       comp:{tank:5, mot:3, aa:1}},
  art: {name:'Artillerie 4-5',    comp:{inf:4, art:5}},
  mar: {name:'Mariniers 7-2',     comp:{mar:7, art:2}},
  para:{name:'Para 8',            comp:{para:8}},
  aa:  {name:'Luchtafweer 4-5',   comp:{inf:4, aa:5}},
  mil: {name:'Militie',           comp:{inf:4}, t:'inf'}   // noodtoestand: gratis, licht
};
const totBat = comp => Object.values(comp).reduce((x, y) => x + y, 0);
function domOf(comp){ let best = 'inf', bn = -1; for(const k of UTYPES) if((comp[k] || 0) > bn){ bn = comp[k] || 0; best = k; } return best; }
function autoName(comp){ const d = domOf(comp), rest = totBat(comp) - comp[d]; return BAT[d].name + ' ' + comp[d] + (rest ? '-' + rest : ''); }
const defTmpl = () => [ {name:'Infanterie 7-2', comp:{inf:7, art:2}}, {name:'Pantser 5-4', comp:{tank:5, mot:3, aa:1}}, {name:'Infanterie 5-2', comp:{inf:5, aa:2}} ];
const compByKey = tp => tp[0] === 'p' && tp.length <= 3 ? (G.tmpl[+tp.slice(1)] || G.tmpl[0]).comp : FIXT[tp].comp;
const compOf = u => compByKey(u.tp);
const domOfKey = tp => tp[0] === 'p' && tp.length <= 3 ? domOf(compByKey(tp)) : (FIXT[tp] && FIXT[tp].t) || tp;
function tplCost(tp){ const c = compByKey(tp); let t2 = 0; for(const k in c) t2 += BAT[k].pp * c[k]; return Math.round(t2/DIVF); }
// divisiestats per land (met techniek), gecachet; leeggemaakt per dag en bij ontwerp- of techwijziging
let TPC = {};
function tstat(c, tp){
  const m = (TPC[c] ||= {});
  if(m[tp]) return m[tp];
  const comp = compByKey(tp), t = nat(c).tech;
  let ai2 = 0, ar = 0, di = 0, dr = 0, sp = 999;
  for(const k in comp){
    const b2 = BAT[k], n2 = comp[k];
    if(b2.tech === 'arm'){ ar += b2.a*n2; dr += b2.d*n2; } else { ai2 += b2.a*n2; di += b2.d*n2; }
    sp = Math.min(sp, b2.s);
  }
  const tot = totBat(comp) || 1, fq = k => (comp[k] || 0) / tot;
  return m[tp] = { a: ai2*(1 + 0.12*t.inf) + ar*(1 + 0.15*t.arm), d: di*(1 + 0.12*t.inf) + dr*(1 + 0.15*t.arm), s: sp === 999 ? 30 : sp,
    fr: {arm: fq('tank') + fq('mot'), tank: fq('tank'), art: fq('art'), aa: fq('aa'), mar: fq('mar'), para: fq('para')} };
}
for(const t of UTYPES) ITEMS[t] = {name:FIXT[t].name, get pp(){ return tplCost(t); }, kind:'unit'};
for(const i2 of [0, 1, 2]) ITEMS['p' + i2] = {kind:'unit', get name(){ return G && G.tmpl ? G.tmpl[i2].name : 'Ontwerp'; }, get pp(){ return tplCost('p' + i2); }};
for(const t in AIR) ITEMS[t] = {name:AIR[t].name, pp:AIR[t].pp, kind:'air'};
ITEMS.rocket = {name:'Raket', pp:150, kind:'rocket'};
ITEMS.fab = {name:'Fabriek', pp:200, kind:'fab'};
const SHIPC = {dd:24, sub:20, cr:55, bb:140}, SCHIP = {dd:'Torpedobootjager', sub:'Onderzeeboot', cr:'Kruiser', bb:'Slagschip'};   // schepen: wat ze kosten (de marine zelf staat in 13)
for(const t in SHIPC) ITEMS[t] = {name:SCHIP[t], pp:SHIPC[t], kind:'ship'};
ITEMS.nuke = {name:'Kernbom', pp:1200, kind:'nuke'};   // kan pas na het atoomproject (zie het blok kernwapen)
const FAB_ADD = 1.5;   // één fabriek = 1,5 capaciteit = +0,9 productie per dag
/* ---- bouwplekken (zoals HOI4): elke provincie heeft een vast aantal plekken voor fabrieken.
   Platteland 1, stad 3, hoofdstad of wereldstad 6; in een land met weinig maar grote provincies naar verhouding meer.
   Vol = verder groeien kan alleen met nieuw land. ---- */
let SLOTS = {};
const SLOT_W = [0, 1, 3, 6];
function initSlots(){
  SLOTS = {};
  for(const c of CIDS){
    let w = 0; for(const p of CPROV[c]) w += SLOT_W[STAR[p]];
    const n0 = CN[c].n0 || CPROV[c].length, k = Math.max(1, (3*(CN[c].s0 || 2*n0) - n0)/w);   // samen minstens wat het land op de oude kaart had
    for(const p of CPROV[c]) SLOTS[p] = Math.min(10, Math.round(k*SLOT_W[STAR[p]]));
  }
}
const facN = p => (G.fac[p] || 0) / FAB_ADD;                     // aantal fabrieken in een provincie
const slotFree = p => Math.max(0, (SLOTS[p] || 0) - facN(p)) || 0;
const FAB_MIN = 0.05;   // ook een restje plek telt: de fabriek vult de plek dan helemaal
const slotSpots = p => { const f = slotFree(p); return f < FAB_MIN ? 0 : Math.ceil(f - FAB_MIN); };   // hoeveel fabrieken er nog bij kunnen
// veroverd land: eerst bezet (weinig opbrengst), na een jaar zonder oorlog met de oude eigenaar geïntegreerd
const INTEG = 365;
const integDays = c => c === G.player ? (D().integ || INTEG) : INTEG;
const heldSince = p => (G.hold || {})[p] ?? -1e9;
// de speler: de duur ligt vast vanaf de verovering (G.intD[p] = [dag van inname, duur], zie setCtrl); de bonus voor kleine landen slinkt, maar verlengt lopende of voltooide
// integratie niet meer. Een gast bij samen spelen leest alleen: de spelstand is van de gastheer
const integNeed = p => { const c = G.ctrl[p]; if(c !== G.player) return INTEG; const h = heldSince(p), e = G.intD && G.intD[p]; if(e && e[0] === h) return e[1]; const d = integDays(c); if(NET.rol !== 'gast') (G.intD ||= {})[p] = [h, d]; return d; };
const integ0 = p => { const c = G.ctrl[p], o = P[p].c; return o !== c && G.day - heldSince(p) >= integNeed(p) && !atWar(c, o); };
// per dag gecachet (bezit en oorlogen veranderen zelden binnen een dag; bij verandering wordt de cache geleegd)
let INTC = {day:-1, v:-1, w:-1, m:{}};
const integ = p => { if(INTC.day !== G.day || INTC.v !== CTRLV || INTC.w !== WARV || INTC.g !== G) INTC = {day:G.day, v:CTRLV, w:WARV, g:G, m:{}}; let r = INTC.m[p]; if(r === undefined) r = INTC.m[p] = integ0(p); return r; };
const yieldOf = p => P[p].c === G.ctrl[p] ? 1 : integ(p) ? 0.75 : 0.4;   // fabrieksopbrengst
const manOf = p => P[p].c === G.ctrl[p] ? 1 : integ(p) ? 0.7 : 0.3;      // mankracht
const provState = p => P[p].c === G.ctrl[p] ? 'kern' : integ(p) ? 'geïntegreerd' : 'bezet';
function integLeft(p){ const c = G.ctrl[p], o = P[p].c; if(o === c || integ(p)) return 0; return atWar(c, o) ? -1 : Math.max(1, Math.ceil(integNeed(p) - (G.day - heldSince(p)))); }
// waar komt een nieuwe fabriek? De beste vrije plek: eigen land eerst, liefst niet aan het front
function fabSpots(c){
  const res = {};   // plekken die al door de wachtrij zijn geclaimd
  let loose = 0;
  for(const q of nat(c).q) if(q.k === 'fab'){ if(q.at) res[q.at] = (res[q.at] || 0) + 1; else loose++; }
  let free = 0;   // per provincie tellen zoals een fabriek echt geplaatst wordt (vanaf een halve plek)
  for(const p of owned(c)) free += Math.max(0, slotSpots(p) - (res[p] || 0));
  return free - loose;
}
function bestFab(c, skip){
  let best = null, bs = -1e9;
  for(const p of owned(c)){
    const fr = slotFree(p); if(fr < FAB_MIN || p === skip) continue;
    const front = ADJ[p].some(n => G.ctrl[n] !== c && atWar(c, G.ctrl[n]));
    const sc = yieldOf(p)*10 + (front ? -6 : 0) + (SUP[p] === 0 ? -20 : 0) + (fr >= 0.95 ? 4 : 0) + Math.min(fr, 3)*0.3 + (CN[c].cap === p ? 0.5 : 0);
    if(sc > bs){ bs = sc; best = p; }
  }
  return best;
}
let FTC = {day:-1, m:{}};
function facTot(c){ if(FTC.day !== G.day || FTC.g !== G) FTC = {day:G.day, g:G, m:{}}; const v = FTC.m[c]; if(v != null) return v; let t = 0; for(const p of owned(c)) t += facN(p) * yieldOf(p); return FTC.m[c] = t; }
function slotTot(c){ let u = 0, t = 0; for(const p of owned(c)){ u += facN(p); t += SLOTS[p] || 0; } return [u, t]; }
// luchtmacht: vliegtuigen hebben fabrieken nodig
function airCap(c){ return Math.round((4 + facTot(c)*0.8) * (c === G.player ? (D().meCap || 1) : 1) * ((nat(c).demil || 0) > G.day ? 0.5 : 1)) + (stratOn() ? 3*veldN(c) : 0); }
ITEMS.t_inf = {name:'Wapens', pp:250, kind:'tech', tech:'inf'};
ITEMS.t_arm = {name:'Pantserstaal', pp:300, kind:'tech', tech:'arm'};
ITEMS.t_air = {name:'Luchtvaart', pp:280, kind:'tech', tech:'air'};
const SPECIALS = {
  rocket:{name:'Raketaanval',    cp:10, cd:4,   km:1500, desc:'Kost één raket. Zware schade aan divisies, verwoest industrie.'},
  sabot: {name:'Sabotage',       cp:25, cd:30,  km:900,  desc:'Legt de industrie van een vijandelijke provincie 60 dagen half stil.'},
  blitz: {name:'Blitzoffensief', cp:50, cd:80,           desc:'+35% aanvalskracht voor al je divisies, 15 dagen lang.'},
  mobil: {name:'Mobilisatie',    cp:30, cd:200,          desc:'Legerlimiet 180 dagen lang +30%: meer divisies tegelijk.'},
  bunker:{name:'Bunkerlinie',    get cp(){ return Math.round(20/FFAC); }, cd:0,            desc:'Eigen provincie: +20% verdediging per niveau, maximaal 3.'},
  nuke:  {name:'Kernaanval',     cp:60, cd:150,          desc:'Kost één kernbom. Een bommenwerper brengt hem naar een vijandelijke provincie binnen 1400 km van zijn basis. Vernietigt de meeste divisies daar, verwoest de industrie en besmet de provincie. De hele wereld schrikt.'}
};
// moeilijkheid: alle AI-voordelen staan open en bloot in het startmenu
const DIFF = [
  // pp/need/coal/grace/decl/thr: de AI · prey/fear: hoeveel sterker een land wil zijn voor het jou aanvalt, en als je te groot wordt (de rest van de computerstrategie staat in 05b-strategie.js)
  // me*: jouw land (productie, legerlimiet, gevechtskracht) · ae: hoe snel buren schrikken · win: deel van de kaart voor de overwinning · nood: om de hoeveel dagen er reservisten komen als het misgaat (noodTick)
  {name:'Makkelijk', pp:0.6, need:1.7, coal:0.08, grace:420, decl:0.35, thr:95, mePp:1.5, meCap:1.8, meCbt:1.5, aiCap:0.8, meSurr:0.35, integ:180, occ:0.5, ae:0.5, win:0.3, prey:2.6, fear:2.2, nood:45, desc:'Jij +50% productie, +80% leger, +50% gevechtskracht, gratis reservisten als je vijanden sterker zijn, veroverd land na een half jaar geïntegreerd · AI −40% productie, −20% leger, zelden een coalitie · winnen: 30% van Europa, 9% van de wereld'},
  {name:'Normaal',   pp:1.0,  need:1.3, coal:0.3,  grace:150, decl:1,   thr:55, mePp:1.1,  meCap:1.2, meCbt:1.1,  meSurr:0.1, integ:270, occ:0.35, ae:1,   win:0.5, prey:1.6, fear:1.2, desc:'Jij +10% productie en gevechtskracht, +20% leger · coalities als je hard groeit of bij 55 agressie · winnen: helft van Europa, 15% van de wereld'},
  {name:'Moeilijk',  pp:1.25, need:1.2, coal:0.45, grace:90,  decl:1.3, thr:48, mePp:1,    meCap:1,   meCbt:1,    ae:1.15, win:0.6, prey:1.4, fear:1.1, desc:'AI +25% productie · grotere coalities, ook bij 48 agressie · winnen: 60% van Europa, 18% van de wereld'},
  {name:'Zwaar',     pp:1.5,  need:1.1, coal:0.6,  grace:45,  decl:1.6, thr:40, mePp:1,    meCap:1,   meCbt:1,    ae:1.3, win:0.75, prey:1.25, fear:1, desc:'AI +50% productie · grote coalities, ook bij 40 agressie · winnen: driekwart van Europa, 23% van de wereld'}
];
const ROMAN = ['I','II','III','IV'];
const DPS = [0, 1.1, 2.4, 5.2, 10.5];
const START = Date.UTC(1936, 0, 1);
const MONTHS = ['jan','feb','mrt','apr','mei','jun','jul','aug','sep','okt','nov','dec'];
const NF = new Intl.NumberFormat('nl-NL', {maximumFractionDigits:1});
const SAVE_KEY = 'vesting-europa-v5';
const isTouch = matchMedia('(hover: none)').matches;

/* ================= hulpfuncties ================= */
const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
const rnd = (a,b) => a + Math.random()*(b-a);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// tijd = dagen sinds het begin (geen kalender: het jaartal doet er niet toe)
function fmtDate(day){ const d = Math.floor(day); return 'dag ' + d + (d >= 365 ? ' · jaar ' + (Math.floor(d / 365) + 1) : ''); }
const fmtDay = day => 'Dag ' + Math.floor(day) + (day >= 365 ? ' · jaar ' + (Math.floor(day / 365) + 1) : '');
function hex2rgb(h){ const n = parseInt(h.slice(1),16); return [n>>16&255, n>>8&255, n&255]; }
function shade(hex, t){
  const [r,g,b] = hex2rgb(hex);
  const f = t < 0 ? x => x*(1+t) : x => x + (255-x)*t;
  return '#' + [r,g,b].map(x => Math.round(clamp(f(x),0,255)).toString(16).padStart(2,'0')).join('');
}
const dist = (p,q) => Math.hypot(P[p].a[0]-P[q].a[0], P[p].a[1]-P[q].a[1]);
const distKm = (p,q) => dist(p,q) * KM;
const popE = c => Math.min(CN[c].pop, 160);
const colorOf = c => CN[c].col;
const cname = c => CN[c].name;

/* ================= spelstand ================= */
let G = null;
const NET = {rol:null, door:0, set:null, tmp:0};   // samen online spelen (zie 15b): rol = null, 'gastheer' of 'gast'; door = de gast wiens bevel nu wordt uitgevoerd; tmp = voorlopig nummer voor een leger of vloot die een gast maakt
let STIL = false;   // geen geluid, meldingen of effecten: een bevel dat al te zien was wordt nog een keer toegepast
const UI = { hintN:(()=>{ try{ return +localStorage.getItem('ve_hint_sel') || 0; }catch(e){ return 0; } })(), sel:new Set(), selAir:new Set(), info:null, target:null, sheet:null, pick:null, confirm:null, winShown:false, loading:false, err:null, diff:1 , opt:{help:0, ai:0}, year:1936};
let IDX = {};
const wk = ek;
// vijanden per land, opnieuw opgebouwd zodra oorlogen veranderen
let ENS = null, ENL = null;
function warCache(){
  ENS = {}; ENL = {};
  for(const k in G.wars){ const i = k.indexOf('|'), a = k.slice(0, i), b = k.slice(i+1); (ENS[a] ||= new Set()).add(b); (ENS[b] ||= new Set()).add(a); }
  for(const c in ENS) ENL[c] = [...ENS[c]].filter(x => G.nations[x] && G.nations[x].alive);
}
let WARV = 0;
const warsChanged = () => { ENS = null; ENL = null; WARV++; };
const atWar = (a,b) => { if(a === b) return false; if(!ENS) warCache(); const s = ENS[a]; return !!s && s.has(b); };
const nat = c => G.nations[c];
const alive = c => G.nations[c].alive;
const NOEN = [];
const enemiesOf = c => { if(!ENL) warCache(); return ENL[c] || NOEN; };
let OWN = {}, ownDirty = true, NB = {}, NBDAY = -1;
function owned(c){
  if(ownDirty){ OWN = {}; for(const x of CIDS) OWN[x] = []; for(const p of PIDS) OWN[G.ctrl[p]].push(p); ownDirty = false; NBDAY = -1; }
  return OWN[c] || [];
}
const isAI = c => c !== G.player;
let DC = {g:null, day:-1, d:-1, o:null, ud:0};   // moeilijkheid van vandaag, inclusief de bonus voor kleine landen (zie dCalc)
const D = () => DC.g === G && DC.day === G.day && DC.d === G.diff ? DC.o : dCalc();

// eigen spel: bovenop het niveau kies je jouw voordeel (geen, standaard, groot) en hoe sterk de computerlanden zijn (zwakker, standaard, sterker)
const OPT_HELP = {'-1':'Geen', '0':'Standaard', '1':'Groot'}, OPT_AI = {'-1':'Zwakker', '0':'Standaard', '1':'Sterker'};
const optClean = v => (v === 1 || v === -1) ? v : 0;
function optDiff(b){
  const o = G && G.opt; if(!o || (!o.help && !o.ai)) return b;
  const d = Object.assign({}, b);
  if(o.help < 0){ d.mePp = 1; d.meCap = 1; d.meCbt = 1; d.nood = 0; }
  else if(o.help > 0){ d.mePp = (b.mePp || 1) + 0.3; d.meCap = (b.meCap || 1) + 0.3; d.meCbt = (b.meCbt || 1) + 0.2; }
  if(o.ai) d.pp = b.pp * (o.ai > 0 ? 1.25 : 0.8);
  return d;
}
// startjaren op de Europakaart. 1939: Oostenrijk (Anschluss 1938), Tsjechië (München 1938 en Praag 1939; Slowakije blijft apart) en
// Albanië (1939) zijn opgegaan in Duitsland en Italië. Grenzen bij benadering: de kaart heeft één provincie-indeling.
const SCEN = {1939:{europe:{at:'de', cz:'de', al:'it'}}};
const annexedIn = year => (SCEN[year] && SCEN[year][MAPNAME]) || {};
const ownerNow = p => G ? G.ctrl[p] : (annexedIn(UI.year)[P[p].c] || P[p].c);   // wie bezit p nu: in het spel G.ctrl, op het startscherm volgens het gekozen jaar
const bestKey = (m, c, y) => m + ':' + c + (y === 1939 ? '@1939' : '');           // een spel vanaf 1939 heeft zijn eigen record
function newGame(player, diff, opt, year){
  const o0 = {help:optClean(opt && opt.help), ai:optClean(opt && opt.ai)};
  const yr = year === 1939 && MAPNAME === 'europe' ? 1939 : 1936, ann = annexedIn(yr);
  ownDirty = true; warsChanged(); POWC = null; AIRBY = null;
  G = { v:5, map:MAPNAME, diff, year:yr, opt:o0, assisted:o0.help > 0 || o0.ai < 0, day:0, frac:0, speed:1, paused:false, player, over:null, won:false,
        ctrl:{}, fac:{}, dmg:{}, forts:{}, hold:{}, wars:{}, nations:{}, units:[], air:[], nid:1, battles:[], peaceCd:{}, rally:'cap' };
  for(const p of PIDS) G.ctrl[p] = ann[P[p].c] || P[p].c;
  for(const c of CIDS){
    const f = CN[c].f, provs = CPROV[c], cap = CN[c].cap, fw = p => Math.sqrt(P[p].ar || 1)*STER_W[STAR[p]];   // de meeste fabrieken staan in en om de steden
    const ws = provs.reduce((s,p) => s + fw(p), 0);
    for(const p of provs) G.fac[p] = (p === cap ? f*0.2 : 0) + f*0.8*fw(p)/ws;
    G.nations[c] = { alive:true, capB:8, mobil:0, cp:25, q:[], ro:0, tech:{inf:0,arm:0,air:0}, cd:{}, blitz:-1, auto:false, ppd:0 };
  }
  for(const c of CIDS){
    const f = CN[c].f, pe = popE(c);
    const provs = CPROV[c];
    // langs de grens, het land rond: met minder divisies dan grensprovincies staan ze op gelijke afstand in plaats van allemaal aan één kant
    const [mx, my] = opAt(provs.map(p => ({loc:p}))), hoek = p => Math.atan2(P[p].a[1] - my, P[p].a[0] - mx);
    const border = provs.filter(p => ADJ[p].some(n => P[n].c !== c)).sort((a, b) => hoek(a) - hoek(b));
    const order = border.length ? border.concat(provs.filter(p => !border.includes(p))) : provs;
    // startleger: ruim de helft van wat het land op de been kan houden, zodat ook kleine landen een echt front kunnen vormen
    const nArt = Math.floor(DIVF*f/6), nTank = Math.floor(DIVF*f/5), nMot = Math.floor(DIVF*f/7);
    const start = Math.round(0.6 * capRaw(pe, f));
    const nInf = Math.max(1, Math.round(DIVF*(pe/9 + f*0.25)), start - nArt - nTank - nMot);
    const own = ann[c] || c, st = Math.max(1, border.length/(nInf + nArt)), zet = k => order[Math.floor(k*st) % order.length];   // own: een opgegaan land, zijn leger is nu van de nieuwe eigenaar
    for(let i=0; i<nInf; i++) spawn(own, 'inf', zet(i));
    for(let i=0; i<nArt; i++) spawn(own, 'art', zet(nInf + i));
    for(let i=0; i<nTank; i++) spawn(own, 'tank', CN[c].cap);
    for(let i=0; i<nMot; i++) spawn(own, 'mot', CN[c].cap);
    for(let i=0; i<Math.min(6, Math.floor(f/3)); i++) spawnAir(own, 'fi', CN[c].cap);
    for(let i=0; i<Math.min(4, Math.floor(f/7)); i++) spawnAir(own, 'cas', CN[c].cap);
    for(let i=0; i<Math.min(4, Math.floor(f/6)); i++) spawnAir(own, 'bo', CN[c].cap);
  }
  for(const c in ann){ const n = G.nations[c]; n.alive = false; n.q = []; }
  economy(true);
  ownDirty = true; polInit();
}
function spawn(c, tp, loc, hp){ const u = {id:G.nid++, c, tp, t:domOfKey(tp), hp:hp||100, loc, path:[], prog:0, att:null, air:false, dropCd:0}; G.units.push(u); return u; }
function spawnAir(c, t, base){ const w = {id:G.nid++, c, t, base, zone:null, z:base, hp:100}; G.air.push(w); if(AIRBY) (AIRBY[c] ||= []).push(w); return w; }
let UMAP = null, UMAPsrc = null, UMAPlen = -1, UMAPnid = -1;
function unitById(id){
  if(UMAPsrc !== G.units || UMAPlen !== G.units.length || UMAPnid !== G.nid){ UMAP = new Map(); for(const u of G.units) UMAP.set(u.id, u); UMAPsrc = G.units; UMAPlen = G.units.length; UMAPnid = G.nid; }
  return UMAP.get(id) || null;
}
function airById(id){ for(const w of G.air) if(w.id === id) return w; return null; }
// nieuwe troepen: in de hoofdstad zolang daar aanvoer is, anders in de dichtstbijzijnde eigen provincie met ruimte
function stackAt(c){ const m = {}; for(const u of (UFULL && UFULL.c === c ? UFULL.l : UBY[c]) || G.units.filter(v => v.c === c)){ const k = u.path.length ? u.path[u.path.length - 1] : u.loc; m[k] = (m[k] || 0) + 1; } return m; }
function spawnLoc(c, kind){
  const cap = CN[c].cap;
  const start = G.ctrl[cap] === c ? cap : (CPROV[c].find(p => G.ctrl[p] === c) || PIDS.find(p => G.ctrl[p] === c) || null);
  if(!start || kind === 'air' || !G.units) return start;
  const st = stackAt(c), seen = new Set([start]), q = [start];
  for(let i = 0; i < q.length && i < 400; i++){
    const x = q[i];
    if((st[x] || 0) < supCap(x, c) && SUP[x] !== 0) return x;
    for(const n of ADJ[x]) if(!seen.has(n) && G.ctrl[n] === c){ seen.add(n); q.push(n); }
  }
  return start;
}
/* te veel troepen op één plek (bijv. alles net gebouwd in de hoofdstad): wie niets te doen heeft, schuift door naar de
   dichtstbijzijnde eigen provincie met aanvoer over. Troepen die jij zelf ergens neerzette, blijven staan. */
const FRONT_MUL = 1.5;   // aan het front mag het anderhalf keer zo vol: de buren voeden mee
function decongest(c){
  const mine = UBY[c] || []; if(!mine.length) return 0;
  const st = stackAt(c), over = [];
  const isF = k => ADJ[k].some(n => atWar(c, G.ctrl[n]));
  const lim = k => isF(k) ? Math.floor(supCap(k, c) * FRONT_MUL) + 1 : Math.floor(supCap(k, c));   // aan het front één divisie speling (anders schuift er elke beurt iets heen en weer)
  for(const k in st) if(G.ctrl[k] === c && st[k] > lim(k)) over.push(k);
  if(!over.length) return 0;
  let moved = 0;
  for(const p of over){
    let ex = st[p] - lim(p);
    // wie weg mag: gewonden eerst (die herstellen hier toch niet), dan wie niets doet. Aanvallers en jouw eigen bevelen blijven
    const idle = mine.filter(u => u.loc === p && !u.path.length && !u.att && !(c === G.player && (u.man || u.hold)) && u.t !== 'para').sort((a, b) => b.hp - a.hp);
    if(!idle.length) continue;
    const seen = new Map([[p, null]]), q = [p], spots = [];
    for(let i = 0; i < q.length && spots.length < ex; i++){
      const x = q[i];
      if(x !== p && SUP[x] !== 0 && !(G.tr && inDmz(x))){ const room = lim(x) - (st[x] || 0); for(let r = 0; r < room && spots.length < ex + 8; r++) spots.push(x); }
      for(const n of ADJ[x]) if(!seen.has(n) && G.ctrl[n] === c && !LONG.has(ek(x, n))){ seen.set(n, x); q.push(n); }
    }
    const send = (u, x) => { const path = []; let y = x; while(y !== p){ path.unshift(y); y = seen.get(y); } u.path = path; u.prog = 0; st[x] = (st[x] || 0) + 1; st[p]--; ex--; moved++; };
    while(ex > 0 && idle.length && spots.length){
      const u = idle.pop();   // laagste hp eerst
      let i = 0;
      if(u.hp < 50){ const j = spots.findIndex(x => !isF(x)); if(j >= 0) i = j; }   // gewonden liever naar een rustige plek
      send(u, spots.splice(i, 1)[0]);
    }
  }
  return moved;
}
let UCNT = {}, ACNT = {};
let UBY = {}, UT = {}, AT = {}, POWC = null, AIRBY = null;
let UFULL = null;   // {c, l}: het hele leger van c, terwijl UBY[c] even maar een deel is (zie 13b): de ruimte per provincie telt iedereen
function buildIdx(){
  IDX = {}; UCNT = {}; UBY = {}; UT = {}; AT = {}; ACNT = {}; POWC = null; AIRBY = {};
  computeSupply();
  for(const u of G.units){
    (IDX[u.loc] ||= []).push(u); if(!(u.gst && dipGuest(u))) (UBY[u.c] ||= []).push(u);   // gst: staat op jouw bevel in bevriend land, de generaal blijft eraf
    UCNT[u.c] = (UCNT[u.c]||0) + 1; if(u.home) UCNT[u.home] = (UCNT[u.home]||0) + 1;   // uitgeleende divisies tellen ook mee voor de limiet van de eigenaar
    const t = UT[u.c] ||= {}; t[u.t] = (t[u.t]||0) + 1;
  }
  for(const w of G.air){
    ACNT[w.c] = (ACNT[w.c]||0) + 1; (AIRBY[w.c] ||= []).push(w);
    const t = AT[w.c] ||= {}; t[w.t] = (t[w.t]||0) + 1;
  }
}
const defendersAt = (p, att) => { const o = G.ctrl[p]; return (IDX[p] || []).filter(v => v.c === o || (friendly(v.c, o) && (!att || atWar(v.c, att)))); };   // + bevriende troepen (diplomatie); att = wie aanvalt
const defNow = p => G.units.filter(v => v.loc === p && (v.c === G.ctrl[p] || friendly(v.c, G.ctrl[p])));     // actueel, voor de interface

/* ================= gevechtswaarden ================= */
const supMul = u => SUP[u.loc] === 0 ? 0.65 : 1;
/* ---- bevoorrading: verbonden via eigen gebied met je kernland? Zo niet: zwakker, geen herstel, slijtage ---- */
let SUP = {}, OOSP = [];
let CTRLV = 0, SUPV = -1;   // versie van wie wat bezit: bevoorrading hoeft pas opnieuw als die verandert
function computeSupply(force){
  if(!force && SUPV === CTRLV) return;
  SUPV = CTRLV;
  SUP = {}; OOSP = []; const q = [];
  for(const p of PIDS){ const c = G.ctrl[p]; if(P[p].c === c){ SUP[p] = 1; q.push(p); } else SUP[p] = 0; }
  for(let i = 0; i < q.length; i++){ const x = q[i], c = G.ctrl[x]; for(const n of ADJ[x]) if(SUP[n] === 0 && (G.ctrl[n] === c || friendly(G.ctrl[n], c))){ SUP[n] = 1; q.push(n); } }
  for(const p of PIDS) if(SUP[p] === 0 && alive(G.ctrl[p])) OOSP.push(p);
  overDirty = true;
}
/* ---- legerlimiet: hoeveel divisies je land tegelijk op de been kan houden ---- */
function manCap(pe){ const e = Math.min(pe, 300) + 0.15*Math.max(0, pe - 300); return 4 + 2.2*Math.sqrt(e) + 0.05*e; }
const capRaw = (pe, pp) => DIVF*(manCap(pe) + 0.3*pp/FAB_ADD);   // mankracht en een beetje industrie (begrensd door de bouwplekken)
function armyCap(c){ const n = nat(c), me = c === G.player; return Math.round((((n.capB || 8) * (n.ws == null ? 1 : wsMul(c)) * ((n.mobil || 0) > G.day ? 1.3 : 1) + (n.capX || 0)) * (me ? (D().meCap || 1) : (D().aiCap || 1)) + (me ? D().udCap || 0 : 0)) * ((n.demil || 0) > G.day ? 0.5 : 1)); }   // udCap: vaste bonus voor kleine landen
function unitsQueued(c){ return nat(c).q.filter(q => (ITEMS[q.k] || {}).kind === 'unit').length; }
const meB = c => c === G.player ? (D().meCbt || 1) : 1;   // hulp voor de speler op lagere niveaus
const atkPlain = u => tstat(u.c, u.tp).a * u.hp/100 * supMul(u) * meB(u.c) * genMul(u, true, u.loc);
const defPlain = (u,p) => tstat(u.c, u.tp).d * u.hp/100 * supMul(u) * meB(u.c) * genMul(u, false, p) * (1 + 0.2*(G.forts[p]||0)) * (1 + (u.ent||0)/100) * 1.3 * (STAR[p] >= 2 && (G.nations[u.c].lsT || 0) > G.day ? 1.2 : 1) * (u.c === G.player ? homeDef(p) : 1);
/* ---- terrein & rivieren: de aanvaller betaalt (pantser extra in bergen, moeras en steden) ---- */
const TER_NM = {m:'bergen', h:'heuvels', d:'woestijn', w:'moeras'};
/* ---- rollen: wat een divisie kan, volgt uit haar bataljons (de ontwerper doet er dus toe) ----
   pantser: +60% aanval in open terrein bij een volle pantserdivisie, maar zwak in bergen, moeras en steden
   artillerie: kraakt bunkers, steden, heuvels, bergen en ingegraven troepen (tot +120%)
   mariniers: landen vrijwel zonder straf · luchtafweer: neemt de vijandelijke luchtsteun weg */
const FR0 = {arm:0, tank:0, art:0.22, aa:0, mar:0, para:0};
const frOf = u => u.tp ? tstat(u.c, u.tp).fr : FR0;
let FORTC = {day:-1, m:{}};
function fortOf(t){   // is het doel versterkt? (bunker, stad, heuvels/bergen of ingegraven verdedigers)
  if(FORTC.day !== G.day) FORTC = {day:G.day, m:{}};
  let v = FORTC.m[t]; if(v !== undefined) return v;
  v = !!(G.forts[t] || CAPS.has(t) || TER[t] === 'm' || TER[t] === 'h');
  if(!v){ let e = 0, n = 0; for(const d of IDX[t] || []) if(d.c === G.ctrl[t]){ e += d.ent || 0; n++; } v = n > 0 && e/n >= 6; }
  return FORTC.m[t] = v;
}
function atkMods(u, from, t){
  let m = 1; const tr = TER[t], fr = frOf(u), arm = fr.arm, city = CAPS.has(t);
  if(tr === 'm') m *= 0.6 - 0.25*arm;
  else if(tr === 'h') m *= 0.85 - 0.2*arm;
  else if(tr === 'w') m *= 0.8 - 0.3*arm;
  else if(tr === 'd') m *= 1 + 0.15*arm;
  if(city) m *= 0.85 - 0.2*arm;
  if(!tr && !city) m *= 1 + 0.6*fr.tank;                                  // open terrein: pantser breekt door
  if(fr.art && G.ctrl && fortOf(t)) m *= 1 + 1.2*fr.art;                   // artillerie tegen stellingen
  const r = from && !u.air ? RIV[ek(from, t)] : 0;
  if(r) m *= r === 2 ? 0.65 + 0.25*fr.mar : 0.8;
  return m;
}
// aanval over zee: gewone troepen −40% (oceaanoversteek −55%), mariniers vrijwel zonder straf
function seaMul(u, from, t){
  if(!from || u.air || !SEA.has(ek(from, t))) return 1;
  const mf = frOf(u).mar;
  return (LONG.has(ek(from, t)) ? 0.45 + 0.65*mf : 0.6 + 0.5*mf) * (G.ctrl[t] === G.player ? coastDef(t) : 1) * navMul(u.c, from, t);
}
/* ---- frontbreedte (zoals HOI4): per gevecht vechten maar zoveel divisies tegelijk; de rest is reserve en valt in
   als de voorste linie breekt. ---- */
const widthOf = t => { const tr = TER[t]; let w = tr === 'm' || tr === 'w' ? 8 : tr === 'h' ? 10 : 12; if(CAPS.has(t)) w = Math.min(w, 10); return w; };
const uWid = (u, from, t) => 1;
function frontPick(list, W){   // list: [unit, kracht, breedte] → de sterkste die passen
  list.sort((a, b) => b[1] - a[1]);
  const f = []; let w = 0;
  for(const x of list){ if(w + x[2] > W) continue; f.push(x); w += x[2]; if(w >= W) break; }
  return f;
}
/* ---- aanvoer: hoeveel divisies een provincie kan voeden. Meer = slijtage en geen herstel.
   Eigen land 6 + 3 per ster (+4 hoofdstad), bezet land 4 + 2 per ster; bergen, woestijn en moeras −2.
   Een provincie mag de vrije aanvoer van eigen buurprovincies over land voor de helft meegebruiken. ---- */
// zeeoverwicht: havens tegenover een veel zwakkere vijand overzee worden over zee bevoorraad (×2), zodat een landingsleger
// zich kan verzamelen. Alleen voor de sterkste partij: de verdediger van een eiland krijgt dit niet.
let PORTC = {day:-1, m:{}};
// buren over zee, per provincie één keer uitgezocht (de meeste provincies hebben er geen: dan zijn we meteen klaar)
let SEAN = {}, SEAN_D = null;
function seaNb(p){ if(SEAN_D !== DATA){ SEAN = {}; SEAN_D = DATA; } return SEAN[p] ||= ADJ[p].filter(n => SEA.has(ek(p, n))); }
function portW(p, c){
  const sn = seaNb(p); if(!sn.length) return false;
  if(PORTC.day !== G.day || PORTC.g !== G || PORTC.v !== WARV) PORTC = {day:G.day, g:G, v:WARV, m:{}};
  const k = p + c; let v = PORTC.m[k]; if(v !== undefined) return v;
  v = false; for(const n of sn) if(atWar(c, G.ctrl[n]) && armyPow(c) >= 1.5 * armyPow(G.ctrl[n])){ v = true; break; }
  return PORTC.m[k] = v;
}
let SUPCC = {day:-1, m:{}};
function supCap(p, c){
  if(SUPCC.day !== G.day || SUPCC.g !== G || SUPCC.v !== WARV || SUPCC.c !== CTRLV) SUPCC = {day:G.day, g:G, v:WARV, c:CTRLV, m:{}};
  const k = p + c; let r = SUPCC.m[k]; if(r === undefined) r = SUPCC.m[k] = supCap0(p, c); return r;
}
function supCap0(p, c){
  const st = STAR[p] || 1, tr = TER[p];
  const v = P[p].c === c ? 6 + 3*st + (CN[c] && CN[c].cap === p ? 4 : 0) : integ(p) && G.ctrl[p] === c ? 5 + 3*st : 4 + 2*st;
  return Math.max(3, v - (tr === 'm' || tr === 'd' || tr === 'w' ? 2 : 0)) * (portW(p, c) ? 2 : 1) * (radLeft(p) ? 0.5 : 1) * infSup(p);
}
// verdeel n divisies naar gewicht over provincies, zonder de aanvoer te overschrijden (wat niet past blijft achter)
function capFill(c, wts, n, mul){
  const out = new Map(); let left = n, open = new Map(wts);
  for(let k = 0; k < 5 && left > 0.5 && open.size; k++){
    let W = 0; for(const v of open.values()) W += v;
    if(W <= 0) break;
    let used = 0;
    for(const [p, v] of [...open]){
      const cap = supCap(p, c) * (mul || 1), cur = out.get(p) || 0, add = Math.min(left * v / W, cap - cur);
      out.set(p, cur + add); used += add;
      if(cur + add >= cap - 0.01) open.delete(p);
    }
    left -= used;
  }
  return out;
}
// voorspelling: verhouding + de belangrijkste factoren, voor sleep-label, tooltip en melding
function battleOdds(us, t){
  let a = 0, base = 0, seaN = 0, marN = 0, artB = false, tankB = 0;
  const W = widthOf(t), al = [];
  for(const u of us){
    const i = u.path.indexOf(t), from = i > 0 ? u.path[i-1] : (i === 0 ? u.loc : (ADJ[u.loc].includes(t) ? u.loc : null));
    const sea = seaMul(u, from, t), fr = frOf(u);
    if(sea < 1 || (from && SEA.has(ek(from, t)))){ seaN++; if(fr.mar >= 0.5) marN++; }
    if(fr.art >= 0.2 && fortOf(t)) artB = true;
    if(fr.tank >= 0.3 && !TER[t] && !CAPS.has(t)) tankB++;
    al.push([u, atkPlain(u) * sea * atkMods(u, from, t), uWid(u, from, t), atkPlain(u)]);
  }
  const fa = frontPick(al, W);
  for(const x of fa){ a += x[1]; base += x[3]; }
  if(us.length && nat(us[0].c).blitz > G.day) a *= 1.35;   // telt net als in het echte gevecht mee
  const ds = defNow(t), shk = G.shock && G.shock[t] > G.day;
  const fd = frontPick(ds.map(v => [v, defPlain(v, t) * (shk ? 0.75 : 1), 1]), W);
  let d = fd.reduce((s2, x) => s2 + x[1], 0);
  const tags = [], aT = a;
  // luchtsteun en luchtafweer tellen mee, net als in het echte gevecht
  if(us.length && ds.length){
    const me2 = us[0].c, own2 = G.ctrl[t];
    const aaD = fd.reduce((s2, x) => s2 + (compOf(x[0]).aa || 0), 0)/5, aaA = fa.reduce((s2, x) => s2 + (compOf(x[0]).aa || 0), 0)/5;
    const amA = airMul(me2, own2, t, aaD), amD = airMul(own2, me2, t, aaA);
    a *= amA; d *= amD;
    const air = amA / amD; if(air >= 1.08) tags.push('luchtsteun +' + Math.round(100*(air - 1)) + '%'); else if(air <= 0.92) tags.push('vijandelijke luchtmacht −' + Math.round(100*(1 - air)) + '%');
  }
  if(seaN) tags.push(marN === seaN ? 'landing: mariniers' : 'landing −' + Math.round(100*(1 - (fa.length ? fa.reduce((s2, x) => s2 + seaMul(x[0], x[0].path.indexOf(t) > 0 ? x[0].path[x[0].path.indexOf(t)-1] : x[0].loc, t), 0) / fa.length : 0.5))) + '%');
  if(al.length > fa.length || ds.length > W) tags.push('breedte ' + W + (al.length > fa.length ? ' (' + (al.length - fa.length) + ' reserve)' : ''));
  if(artB) tags.push('artillerie +');
  if(us.length && nat(us[0].c).blitz > G.day) tags.push('blitz +35%');
  if(shk && ds.length) tags.push('uitgeput −25%');
  if(tankB) tags.push('pantser +');
  if(base > 0 && aT < base*0.97 && (TER[t] && TER[t] !== 'd' || CAPS.has(t) || us.some(u => { const i = u.path.indexOf(t), f = i > 0 ? u.path[i-1] : u.loc; return RIV[ek(f, t)]; }))){
    const tr = TER[t]; if(tr && tr !== 'd') tags.push(TER_NM[tr]);
    if(CAPS.has(t)) tags.push('stad');
    if(us.some(u => { const i = u.path.indexOf(t), f = i > 0 ? u.path[i-1] : u.loc; return RIV[ek(f, t)]; })) tags.push('rivier');
    tags[tags.length - 1] += ' ' + Math.round(100*(aT/base - 1)) + '%';
  }
  if(G.forts[t]) tags.push('bunker +' + 20*G.forts[t] + '%');
  const ent = ds.length ? ds.reduce((s2, v) => s2 + (v.ent || 0), 0) / ds.length : 0;
  if(ent >= 3) tags.push('ingegraven +' + Math.round(ent) + '%');
  const r = d > 0 ? a / d : Infinity;
  return {r, n:ds.length, tags, verdict: !ds.length ? 'onverdedigd' : r >= 2 ? 'verpletterend' : r >= 1.3 ? 'overmacht' : r >= 0.85 ? 'goede kans' : r >= 0.55 ? 'riskant' : 'kansloos'};
}
 // voorspelling voor de huidige selectie naar provincie p (gecachet: padzoeken is niet gratis)
let oddsCache = {k:null, v:null};
function selOdds(p){
  const k = p + '|' + [...UI.sel].join(',') + '|' + G.day;
  if(oddsCache.k === k) return oddsCache.v;
  const routes = {};
  const us = [...UI.sel].map(unitById).filter(Boolean).map(u => ({...u, path: u.loc === p ? [] : (routes[u.loc] ??= (findPath(u.c, u.loc, p, true) || []))}));
  return (oddsCache = {k, v: battleOdds(us, p)}).v;
}
const oddsTxt = o => !o.n ? 'onverdedigd' : NF.format(o.r) + '× ' + o.verdict + (o.tags.length ? ' · ' + o.tags.join(', ') : '');
function airPowTotal(c){ let s = 0; const a = nat(c).tech.air; for(const w of G.air) if(w.c === c) s += w.hp/100 * (w.t === 'fi' ? 1 : 0.6) * (1 + 0.15*a); return s; }
function armyPow(c){
  if(!POWC){
    POWC = {};
    for(const u of G.units){ const ts = tstat(u.c, u.tp); POWC[u.c] = (POWC[u.c]||0) + (ts.a + ts.d)/2 * u.hp/100; }
    for(const w of G.air) POWC[w.c] = (POWC[w.c]||0) + w.hp/100 * (w.t === 'fi' ? 1 : 0.6) * (1 + 0.15*nat(w.c).tech.air) * 3;
  }
  return POWC[c] || 0;
}
function itemCost(c,k){ const it = ITEMS[k]; return it.kind === 'tech' ? it.pp * (nat(c).tech[it.tech] + 1) : it.pp; }
function airSupGlobal(a,b){ let fa = 0, fb = 0; for(const w of G.air) if(w.t === 'fi'){ if(w.c === a) fa += w.hp; else if(w.c === b) fb += w.hp; } return fa+fb > 0 ? fa/(fa+fb) : 0.5; }
let RZ = 60;
function cover(c, p, t){
  let s = 0;
  const list = AIRBY ? (AIRBY[c] || []) : G.air;
  for(const w of list) if(w.c === c && w.t === t && !w.dead && w.hp > 0 && dist(w.z, p) <= RZ) s += Math.min(100, w.hp)/100;
  return s * (1 + 0.15*nat(c).tech.air) * (s && t === 'fi' && c === G.player && stratOn() && radarAt(p) ? 1.15 : 1);   // radarpost: jagers zijn eerder in de lucht
}
function airMul(a, b, p, aaEnemy){
  const fa = cover(a, p, 'fi'), fb = cover(b, p, 'fi');
  const sup = fa+fb > 0 ? fa/(fa+fb) : 0.5;
  const cas = cover(a, p, 'cas') * Math.max(0.25, 1 - 0.25*aaEnemy);
  return 0.85 + 0.3*sup + Math.min(0.5, cas*0.15*(0.4 + 0.6*sup));
}
