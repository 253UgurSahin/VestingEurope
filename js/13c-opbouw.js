'use strict';
/* ================= Commandant: opbouw (troepen maken, bouwen, onderzoek) ================= */
/* Eén inkomen (productie per dag) en één knop: de verdeling (ECO) over troepen, bouw en onderzoek.
   · G.rq = [{k, a, p, x}] : troepen in de maak, a = leger waar ze heen gaan (leeg: het kleinste), p = productie erin, x = door de generaal gekozen.
   · G.bq = [{k, p, pr, x}]: bouwprojecten in provincie p: fabriek, wegen, bunker, radar of vliegveld.
   · G.bank : wat overblijft (hooguit een maand inkomen), wordt vanzelf uitgegeven zodra er iets in de rij staat.
   Elk ding heeft een minimale bouwtijd, dus een groot land maakt meer tegelijk in plaats van alles sneller. Is de rij leeg, dan vult
   de generaal hem aan (uit te zetten). ecoDay draait vanuit economy(), de schermen staan in 13d. */
const ECO = {leger:[0.8, 0.12, 0.08, 'leger', 'Leger'], mix:[0.6, 0.25, 0.15, 'balk', 'Gemengd'], bouw:[0.35, 0.5, 0.15, 'fab', 'Opbouw'], lab:[0.45, 0.2, 0.35, 'tech', 'Onderzoek']};
const RQ_D = {inf:10, art:14, mot:14, tank:18, mar:16, para:16, aa:12, fi:14, cas:16, bo:20, dd:12, sub:12, cr:22, bb:45, rocket:14, nuke:60};
const rqDur = k => (RQ_D[k] || 12)/(BAT[k] ? DIVF : 1);   // minstens zoveel dagen per stuk
const RQ_G = [['leger', ['inf', 'art', 'tank', 'mot', 'mar', 'para', 'aa']], ['fi', ['fi', 'cas', 'bo']], ['vloot', ['dd', 'sub', 'cr', 'bb']], ['rocket', ['rocket', 'nuke']]];
const SHIPC = {dd:24, sub:20, cr:55, bb:140}, RQ_MAX = 40, BQ_MAX = 40;
const BLD = {fab:{nm:'Fabriek', d:22, ic:'fab', o3:'fabriek', tip:'+0,9 productie per dag'}, weg:{nm:'Wegen', d:8, ic:'prov', o3:'weg', tip:'Sneller rijden en meer aanvoer'},
  bun:{nm:'Bunker', d:10, ic:'bunker', o3:'bunker2', tip:'+20% verdediging per niveau'}, rad:{nm:'Radar', d:14, ic:'aa', o3:'radar', tip:'Ziet offensieven eerder, jagers in de buurt +15%'},
  veld:{nm:'Vliegveld', d:16, ic:'fi', o3:'vliegveld', tip:'Plaats voor 3 eskaders extra'}};
const rqKind = k => SHIPC[k] ? 'ship' : ITEMS[k] ? ITEMS[k].kind : null;
const rqCost = k => SHIPC[k] || itemCost(G.player, k);
const rqName = k => NSHIP[k] ? NSHIP[k][0] : AIR[k] ? AIR[k].name : BAT[k] ? BAT[k].name : k === 'rocket' ? 'Raket' : k === 'nuke' ? 'Kernbom' : ITEMS[k] ? ITEMS[k].name : k;
const facCount = () => Math.max(1, Math.round(slotTot(G.player)[0]));
// spel van een oudere versie of net een andere speelstijl gespeeld: wat er in de maak was, blijft in de maak (onderzoek loopt hier anders: dat werk gaat naar de spaarpot)
function ecoUitRij(n){
  const me = G.player; for(const q of n.q || []){ const kd = ITEMS[q.k] && ITEMS[q.k].kind, p = kd === 'fab' ? q.at || bestFab(me) : null; if(p && G.bq.length < BQ_MAX) G.bq.push({k:'fab', p, pr:q.p || 0}); else if(kd && kd !== 'fab' && kd !== 'tech' && G.rq.length < RQ_MAX) G.rq.push({k:kd === 'unit' ? domOfKey(q.k) : q.k, a:null, p:q.p || 0}); else G.bank = Math.min(bankMax(), (G.bank || 0) + (q.p || 0)); }
  n.q = [];
}
function ecoInit(){
  const me = G.player, n = nat(me); if(G.rq){ if(n.q && n.q.length) ecoUitRij(n); return; }
  G.eco = 'mix'; G.rq = []; G.bq = []; G.bank = G.bank || 0; G.bld ||= {}; ecoUitRij(n);
  for(const t of G.train || []) G.rq.push({k:domOfKey(t.tp), a:null, p:itemCost(me, domOfKey(t.tp)) * clamp(1 - t.d/20, 0, 0.95)});
  for(const b of G.ib || []) if(P[b.p]) G.bq.push({k:'weg', p:b.p, pr:b.pr || 0});
  for(const k of ['lines', 'stock', 'train', 'short', 'ib', 'prodT']) delete G[k];
}
/* ---- troepen ---- */
// kan dit nu besteld worden? '' of de reden (kort, voor op de knop)
function rqWhy(k){
  const me = G.player, kd = rqKind(k); if(G.rq.length >= RQ_MAX) return 'rij vol';
  if(kd === 'ship' && !navCoast(me).length) return 'geen kust';
  if(kd === 'nuke' && !(nat(me).atom && nat(me).atom.done)) return 'atoomproject';
  return '';
}
const rqCnt = kd => G.rq.filter(x => rqKind(x.k) === kd).length;
function rqAdd(k, a, n){
  let r = 0; for(let i = 0; i < (n || 1); i++){ if(rqWhy(k)) break; const j = G.rq.findIndex(x => x.x && !x.p); const it = {k, a:a || null, p:0}; j >= 0 ? G.rq.splice(j, 0, it) : G.rq.push(it); r++; } return r;   // jouw bestelling gaat voor wat de generaal bedacht
}
function rqDel(i){ const it = G.rq[i]; if(!it) return; G.bank = Math.min(bankMax(), (G.bank || 0) + (it.p || 0)*0.8); G.rq.splice(i, 1); }
const bankMax = () => 30 * Math.max(1, nat(G.player).ppd);
function rqArmy(it){ let a = it.a && armyBy(it.a); if(!a) for(const x of G.armies) if(!a || x.ids.length < a.ids.length) a = x; return a; }
function rqDone(it){
  const me = G.player, n = nat(me), kd = rqKind(it.k);
  if(kd === 'unit'){ const loc = spawnLoc(me, 'unit'); if(!loc) return; const u = spawn(me, it.k, loc), a = rqArmy(it); if(a){ a.ids.push(u.id); ARMYOF.set(u.id, a); } fx(loc, 'spawn'); UCNT[me] = (UCNT[me] || 0) + 1; sfx('build'); toast(rqName(it.k) + ' klaar' + (a ? ' → ' + a.nm : ''), 'good', 'rq' + it.k); }
  else if(kd === 'ship'){ navAddShip(it.k); sfx('build'); toast(NSHIP[it.k][0] + ' klaar', 'good', 'rq' + it.k); }
  else { complete(me, it.k); if(kd === 'air') ACNT[me] = (ACNT[me] || 0) + 1; }
}
// waarom wacht dit item? 'cap' legerlimiet, 'air' vliegvelden vol, anders ''
function rqWait(it, ex){
  const me = G.player, kd = rqKind(it.k); if(kd === 'unit') return (UCNT[me] || 0) + (ex || 0) >= armyCap(me) ? 'cap' : ''; if(kd === 'air') return (ACNT[me] || 0) + (ex || 0) >= airCap(me) ? 'air' : ''; return '';
}
/* ---- per dag: het inkomen verdelen ---- */
function ecoDay(n){
  ecoInit(); const me = G.player, E = ECO[G.eco] || ECO.mix, inc = n.ppd * (1 - navRaid(me)) * (1 + 0.05*resLv('ind'));
  if(G.prodAuto !== false) rqAuto(); if(G.bldAuto !== false) bqAuto();
  let pot = inc*E[0] + (G.bank || 0), un = 0, ai = 0;
  for(const it of G.rq.slice()){
    const kd = rqKind(it.k), cost = rqCost(it.k), wait = rqWait(it, kd === 'unit' ? un : ai); if(kd === 'unit') un++; else if(kd === 'air') ai++;   // plaatsen tellen in volgorde van de rij
    it.w = wait; if(wait && it.p >= cost*0.5) continue;   // vol: half afgebouwd laten wachten, de productie gaat naar de volgende
    if(it.p < cost && pot > 0){ const v = Math.min(pot, cost/rqDur(it.k), cost - it.p); it.p += v; pot -= v; }
    if(it.p >= cost - 1e-6 && !wait){ G.rq.splice(G.rq.indexOf(it), 1); if(kd === 'unit') un--; else if(kd === 'air') ai--; rqDone(it); }
  }
  pot += inc*E[1];
  G.bq = G.bq.filter(b => { if(G.ctrl[b.p] !== me) return false; if(bldFits(b.k, b.p)) return true; pot += b.pr || 0; return false; });   // past hier niet meer: het werk gaat naar de rest
  for(const b of G.bq.slice()){ if(pot <= 0) break; const c = bldCost(b.k, b.p), v = Math.min(pot, c/BLD[b.k].d, c - b.pr); b.pr += v; pot -= v; if(b.pr >= c - 1e-6){ G.bq.splice(G.bq.indexOf(b), 1); bldDone(b); } }
  let r = inc*E[2]; const ex = Math.min(pot, inc*0.25); if(G.res && G.res.slots.length){ r += ex; pot -= ex; }   // wat overblijft versnelt het onderzoek een beetje
  if(G.res) G.res.sp = clamp(0.6 + 2.4 * r/Math.max(0.1, inc), 0.6, 1.8);
  G.bank = clamp(pot, 0, bankMax()); G.incN = inc;
}
const stratEconomy = n => { ecoDay(n); return 0; };
const stratHeal = (u, amt) => { if(!stratOn() || u.c !== G.player) return amt; const a = ARMYOF.get(u.id); return amt * (1 + 0.2*resLv('log')) * (a && a.gen.tr === 'log' ? 1.5 : 1); };
// hoeveel dagen nog, met het huidige inkomen (ruwe schatting voor de ring op de knop)
function rqDays(it){ const c = rqCost(it.k), inc = Math.max(0.1, (G.incN || nat(G.player).ppd) * (ECO[G.eco] || ECO.mix)[0]); let before = 0; for(const x of G.rq){ if(x === it) break; if(!x.w) before += rqCost(x.k) - x.p; } return Math.max(1, Math.ceil(Math.max((c - it.p)/c*rqDur(it.k), (before + c - it.p - (G.bank || 0))/inc))); }
// de generaal vult aan: land, lucht en zee krijgen elk hun deel (deelKies, 05-ai.js)
function rqAuto(){
  const me = G.player, war = enemiesOf(me), f = CN[me].f || 1; if(G.rq.filter(x => !x.w).length >= 2) return;
  const cnt = Object.assign({}, UT[me] || {}), w = Object.assign({fi:0, cas:0, bo:0}, AT[me] || {}); let nu = UCNT[me] || 0, na = ACNT[me] || 0;
  for(const x of G.rq){ const kd = rqKind(x.k); if(kd === 'unit'){ cnt[x.k] = (cnt[x.k] || 0) + 1; nu++; } else if(kd === 'air'){ w[x.k]++; na++; } }
  let eAir = 0; for(const e of war) eAir += ACNT[e] || 0;
  const sea = war.length > 0 && owned(me).some(p => ADJ[p].some(n => SEA.has(ek(p, n)) && atWar(me, G.ctrl[n])));
  const S = nat(me).deel ||= {}, V0 = {dd:0, sub:0, cr:0, bb:0}, krap = deelKrap(me), zee = G.navy && !krap ? navDoel() : null; if(zee){ for(const F of G.fleets) for(const t in V0) V0[t] += F.ships[t] || 0; for(const x of G.rq) if(V0[x.k] != null) V0[x.k]++; }
  for(let i = 0; i < 2 && G.rq.filter(x => !x.w).length < 2; i++){
    let k = null; const T = airTarget(me, nu, war, eAir, f), wantAir = na < airCap(me) ? w.fi < T.fi ? 'fi' : w.cas < T.cas ? 'cas' : w.bo < T.bo ? 'bo' : null : null;
    const L = nu < armyCap(me) ? ['land'] : []; if(!L.length || nu >= deelMin(armyCap(me))){ if(wantAir) L.push('lucht'); if(zee && shipPow(V0) < zee.d) L.push('zee'); } if(!L.length) break;
    const wat = deelKies(S, L);
    if(wat === 'land'){
      const want = {inf:0.42, art:0.2, tank:f >= 3 ? 0.16 : 0.04, mot:f >= 4 ? 0.09 : 0.03, aa:eAir > 2 ? 0.06 : 0.02, mar:sea ? 0.12 : 0, para:f >= 5 ? 0.05 : 0}; let bd = -1; for(const t in want){ const d = want[t] - (cnt[t] || 0)/Math.max(1, nu); if(d > bd){ bd = d; k = t; } }
      cnt[k] = (cnt[k] || 0) + 1; nu++;
    } else if(wat === 'lucht'){ k = wantAir; w[k]++; na++; }
    else { k = V0.dd < 2*V0.cr + 2 ? 'dd' : V0.sub < V0.dd*0.6 ? 'sub' : nat(me).ppd >= 7 && V0.bb < V0.cr*0.3 - 0.5 ? 'bb' : 'cr'; V0[k]++; }
    deelGeef(S, wat, rqCost(k), wat === 'zee' && zee.slag ? DEEL.slag : wat === 'lucht' && krap ? DEEL.krap : wat === 'lucht' && w.fi*2 < T.fi ? DEEL.nood : 0); G.rq.push({k, a:null, p:0, x:1});
  }
}
/* ---- bouwen ---- */
const bldHas = (p, k) => !!(G.bld && G.bld[p] && G.bld[p][k]);
const bldCost = (k, p) => k === 'fab' ? itemCost(G.player, 'fab') : k === 'weg' ? infCost(p) : k === 'bun' ? Math.round((70 + 30*(G.forts[p] || 0))/FFAC) : k === 'rad' ? 110 : 130;
const bldFits = (k, p) => k === 'fab' ? slotFree(p) >= FAB_MIN : k === 'weg' ? infLv(p) < 5 : k === 'bun' ? (G.forts[p] || 0) < 3 : !bldHas(p, k);
function bldOk(k, p){   // mag hier (nog) zo'n gebouw komen?
  if(G.ctrl[p] !== G.player || G.bq.length >= BQ_MAX || !bldFits(k, p)) return false; const q = G.bq.filter(b => b.p === p && b.k === k).length;
  return k === 'fab' ? slotSpots(p) > q : !q;
}
function bldAdd(k, p){ if(!bldOk(k, p)) return false; const j = G.bq.findIndex(b => b.x && !b.pr), it = {k, p, pr:0}; j >= 0 ? G.bq.splice(j, 0, it) : G.bq.push(it); return true; }
function bldDel(i){ const b = G.bq[i]; if(!b) return; G.bank = Math.min(bankMax(), (G.bank || 0) + (b.pr || 0)*0.8); G.bq.splice(i, 1); }
function bldDone(b){
  const me = G.player, p = b.p;
  if(b.k === 'fab'){ complete(me, 'fab', p); return; }
  if(b.k === 'weg'){ G.infra[p] = Math.min(5, infLv(p) + 1); if(mapMode() === 'inf'){ FILL[p] = modeFill('inf', p, G.ctrl[p]); DIRTYP.add(p); } }
  else if(b.k === 'bun'){ G.forts[p] = Math.min(3, (G.forts[p] || 0) + 1); fx(p, 'bunker'); }
  else (G.bld[p] ||= {})[b.k] = 1;
  sfx('build'); if(!(b.x && b.k === 'weg')) toast(BLD[b.k].nm + ' klaar: ' + plek(p) + (b.k === 'weg' || b.k === 'bun' ? ' niveau ' + (b.k === 'weg' ? infLv(p) : G.forts[p]) : ''), 'good', 'bld' + b.k);
}
const bldBest = k => {   // de beste plek voor dit gebouw (knop 'zoek zelf een plek')
  const me = G.player; if(k === 'fab'){ let b = null, bs = -1e9; for(const p of owned(me)) if(bldOk('fab', p)){ const s = yieldOf(p)*10 - (ADJ[p].some(n => atWar(me, G.ctrl[n])) ? 6 : 0) + Math.min(3, slotFree(p))*0.3; if(s > bs){ bs = s; b = p; } } return b; }
  let b = null, bs = -1e9; const war = enemiesOf(me).length > 0, aim = new Set((G.armies || []).flatMap(a => a.plan.k === 'att' ? a.plan.A || [] : Object.keys(a.sec || {})));
  for(const p of owned(me)){ if(!bldOk(k, p)) continue; let edge = 0; for(const n of ADJ[p]) if(G.ctrl[n] !== me && !friendly(me, G.ctrl[n])) edge += war ? atWar(me, G.ctrl[n]) ? 1.5 : 0.1 : 0.6; let s = 0;
    if(k === 'weg') s = (edge*1.5 + (aim.has(p) ? 3 : 0) + (SLOTS[p] || 0)*0.3) * (5 - infLv(p)); else if(k === 'bun') s = edge ? edge + starOf(p) - 0.8*(G.forts[p] || 0) + (offAct().some(o => o.rt && o.rt[0] === p) ? 6 : 0) : -9;
    else if(k === 'rad') s = radarAt(p) ? -9 : edge*2 + starOf(p); else s = (SLOTS[p] || 0) - edge*2; if(s > bs){ bs = s; b = p; } }
  return b;
};
function bqAuto(){   // de generaal: om en om een fabriek en wegen naar het front
  if(G.bq.length >= 2) return; const me = G.player;
  if(!G.bq.some(b => b.k === 'fab')){ const p = bldBest('fab'); if(p) G.bq.push({k:'fab', p, pr:0, x:1}); }
  if(!G.bq.some(b => b.k === 'weg')){ const p = bldBest('weg'); if(p && infLv(p) < 4) G.bq.push({k:'weg', p, pr:0, x:1}); }
}
// staat p onder een eigen radarpost (450 km)?
function radarAt(p){ if(!G.bld) return false; for(const q in G.bld) if(G.bld[q].rad && G.ctrl[q] === G.player && distKm(p, q) <= 450) return true; return false; }
const veldN = c => { if(!G.bld || c !== G.player) return 0; let n = 0; for(const q in G.bld) if(G.bld[q].veld && G.ctrl[q] === c) n++; return n; };

/* ---- onderzoek: acht richtingen met elk drie niveaus, twee plaatsen (drie vanaf 20 fabrieken) ----
   De verdeling (ECO) bepaalt de snelheid. De generaal kiest het volgende onderwerp, tenzij je dat uitzet. */
const RES = {inf:['Wapens', 'Infanterie en artillerie +12%', 'inf'], arm:['Pantser', 'Pantser en gemotoriseerd +15%', 'tank'], air:['Luchtvaart', 'Vliegtuigen +15%', 'fi'], nav:['Vloot', 'Vloten +10%', 'bb'],
  ind:['Industrie', 'Productie +5%', 'fabriek'], log:['Logistiek', 'Herstel +20%', 'mot'], rad:['Radar', 'Offensieven 2 dagen eerder in beeld, vliegtuigen boven zee +15%', 'radar'], doc:['Doctrine', 'Alle legers +3%, voorbereiden 10% sneller', 'hoofdstad']};
const RES_D = 70, RES_R = ['', 'I', 'II', 'III'];   // dagen voor niveau 1; daarna langer
const resLv = k => !G || !G.res ? 0 : (k === 'inf' || k === 'arm' || k === 'air') ? (nat(G.player).tech[k] || 0) : (G.res.lv[k] || 0);
const resSlots = () => facCount() >= 20 ? 3 : 2;
const resDays = k => Math.round(RES_D * (1 + 0.6 * resLv(k)));
const resSp = () => G.res && G.res.sp || 1;
function resInit(){ G.res ||= {lv:{}, slots:[]}; }
function resCan(k){ return resLv(k) < 3 && !G.res.slots.some(x => x.k === k); }
function resStart(k){   // wat eerder voor iets anders moest wijken, gaat verder waar het gebleven was
  if(!resCan(k) || G.res.slots.length >= resSlots()) return false; const t = resDays(k), old = G.res.keep || {}, d = old[k] > 0 ? Math.min(t, old[k]) : t; delete old[k]; G.res.slots.push({k, d, t}); return true;
}
// jouw keuze gaat voor: is alles bezet, dan wijkt wat de generaal koos (de voortgang blijft bewaard)
function resPick(k){
  if(!resCan(k)) return false; const old = (G.res.keep ||= {});
  while(G.res.slots.length >= resSlots()){ const i = G.res.slots.findIndex(x => x.x), j = i >= 0 ? i : G.res.slots.length - 1, o = G.res.slots[j]; old[o.k] = o.d; G.res.slots.splice(j, 1); }   // meer dan één als je fabrieken en dus een plaats kwijt bent
  return resStart(k);
}
function resTick(){
  const me = G.player, sp = resSp(); for(const x of G.res.slots) x.d -= sp;
  for(const x of G.res.slots.filter(x => x.d <= 0)){
    if(x.k === 'inf' || x.k === 'arm' || x.k === 'air'){ const n = nat(me); n.tech[x.k] = Math.min(3, (n.tech[x.k] || 0) + 1); TPC[me] = null; } else G.res.lv[x.k] = (G.res.lv[x.k] || 0) + 1;
    toast('Onderzoek klaar: ' + RES[x.k][0] + ' ' + RES_R[resLv(x.k)], 'good', 'res' + x.k);
  }
  G.res.slots = G.res.slots.filter(x => x.d > 0);
  if(G.resAuto !== false && G.res.slots.length < resSlots()){   // de generaal kiest: wat nu het meest helpt
    const war = enemiesOf(me).length > 0, sea = !!G.navy && navDoel().slag, n0 = G.res.slots.length;
    const pr = ['ind', 'inf', war ? 'doc' : 'arm', 'arm', sea ? 'nav' : 'log', 'air', 'log', sea ? 'rad' : 'doc', 'nav', 'rad', 'doc'];
    for(const k of pr){ if(G.res.slots.length >= resSlots()) break; if(resCan(k) && resLv(k) <= Math.min(...pr.map(resLv)) + 1) resStart(k); }
    for(const k of pr){ if(G.res.slots.length >= resSlots()) break; resStart(k); }
    for(let i = n0; i < G.res.slots.length; i++) G.res.slots[i].x = 1;
  }
}

/* ---- wegen: elke provincie heeft niveau 1 tot 5. Hoe hoger, hoe sneller divisies er rijden en hoe meer aanvoer er past ---- */
const INF_COL = ['#2A2A26', '#5A3426', '#8A5A2E', '#A68E3C', '#7EA04A', '#4FB873'];
const infLv = p => G && G.infra ? (G.infra[p] ?? 2) : 2;
const infCost = p => Math.round(30 * (infLv(p) + 1) / FFAC);
const infMove = p => G && G.infra ? 0.8 + 0.08 * infLv(p) : 1;   // niveau 1: −12%, niveau 5: +20%
const infSup = p => G && G.infra ? 0.7 + 0.15 * infLv(p) : 1;    // niveau 2: gewoon, niveau 5: +45%
function infraInit(){
  if(G.infra) return; G.infra = {};
  for(const p of PIDS){
    let l = 2; if(CAPS.has(p)) l += 2; if((SLOTS[p] || 0) >= 3) l++;
    if(TER[p] === 'm' || TER[p] === 'd' || TER[p] === 'w') l--;
    if(((CN[P[p].c] || {}).f || 0) >= 6) l++;
    G.infra[p] = clamp(l, 1, 5);
  }
}
