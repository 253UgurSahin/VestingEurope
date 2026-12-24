'use strict';
/* ================= Commandant: opbouw (troepen maken, bouwen, onderzoek) ================= */
/* Eén inkomen (productie per dag) en één knop: de verdeling (ECO) over troepen, bouw en onderzoek.
   · G.rq = [{k, a, p, x}] : troepen in de maak, a = leger waar ze heen gaan (leeg: het kleinste), p = productie erin, x = door de generaal gekozen.
   · G.bq = [{k, p, pr, x}]: bouwprojecten in provincie p: fabriek, wegen, bunker, radar of vliegveld.
   · G.bank : wat overblijft (hooguit een maand inkomen), wordt vanzelf uitgegeven zodra er iets in de rij staat.
   Elk ding heeft een minimale bouwtijd, dus een groot land maakt meer tegelijk in plaats van alles sneller. Is de rij leeg, dan vult
   de generaal hem aan (uit te zetten). ecoDay draait vanuit economy(), de schermen staan in 13d. */
const ECO = {leger:[0.8, 0.12, 0.08, 'leger', 'Army'], mix:[0.6, 0.25, 0.15, 'balk', 'Mixed'], bouw:[0.35, 0.5, 0.15, 'fab', 'Growth'], lab:[0.45, 0.2, 0.35, 'tech', 'Research']};
const RQ_D = {inf:10, art:14, mot:14, tank:18, mar:16, para:16, aa:12, fi:14, cas:16, bo:20, dd:12, sub:12, cr:22, bb:45, rocket:14, nuke:60};
const rqDur = k => (RQ_D[k] || 12)/(BAT[k] ? DIVF : 1);   // minstens zoveel dagen per stuk
const RQ_KOP = {leger:'Land', fi:'Air', vloot:'Sea', rocket:'Rockets'};
const RQ_G = [['leger', ['inf', 'art', 'tank', 'mot', 'mar', 'para', 'aa']], ['fi', ['fi', 'cas', 'bo']], ['vloot', ['dd', 'sub', 'cr', 'bb']], ['rocket', ['rocket', 'nuke']]];
const RQ_MAX = 120, BQ_MAX = 40;
const BLD = {fab:{nm:'Factory', d:22, ic:'fab', o3:'fabriek', tip:'+0.9 production per day'}, weg:{nm:'Roads', d:8, ic:'prov', o3:'weg', tip:'Faster movement and more supply'},
  bun:{nm:'Bunker', d:10, ic:'bunker', o3:'bunker2', tip:'+20% defence per level'}, rad:{nm:'Radar', d:14, ic:'aa', o3:'radar', tip:'Sees offensives sooner, fighters nearby +15%'},
  veld:{nm:'Airfield', d:16, ic:'fi', o3:'vliegveld', tip:'Room for 3 extra wings'}};
const rqKind = k => SHIPC[k] ? 'ship' : ITEMS[k] ? ITEMS[k].kind : null;
const rqCost = k => SHIPC[k] || itemCost(G.player, k);
const rqName = k => NSHIP[k] ? NSHIP[k][0] : AIR[k] ? AIR[k].name : BAT[k] ? BAT[k].name : k === 'rocket' ? 'Rocket' : k === 'nuke' ? 'Nuclear bomb' : ITEMS[k] ? ITEMS[k].name : k;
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
  const me = G.player, kd = rqKind(k); if(G.rq.length >= RQ_MAX) return 'queue full';
  if(kd === 'ship' && !navCoast(me).length) return 'no coast';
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
  if(kd === 'unit'){ const loc = spawnLoc(me, 'unit'); if(!loc) return; if(it.v && (UCNT[me] || 0) >= armyCap(me)){ const o = ruilUit(); if(o){ G.units = G.units.filter(q => q !== o); UBY[me] = (UBY[me] || []).filter(q => q !== o); UCNT[me]--; } } const u = spawn(me, it.k, loc), a = rqArmy(it); if(a){ a.ids.push(u.id); ARMYOF.set(u.id, a); } fx(loc, 'spawn'); UCNT[me] = (UCNT[me] || 0) + 1; sfx('build'); toast(rqName(it.k) + ' ready' + (a ? ' → ' + a.nm : ''), 'good', 'rq' + it.k); }
  else if(kd === 'ship'){ navAddShip(it.k); sfx('build'); toast(NSHIP[it.k][0] + ' ready', 'good', 'rq' + it.k); }
  else { complete(me, it.k); if(kd === 'air') ACNT[me] = (ACNT[me] || 0) + 1; }
}
// waarom wacht dit item? 'cap' legerlimiet, 'air' vliegvelden vol, anders ''
function rqWait(it, ex){
  const me = G.player, kd = rqKind(it.k); if(it.v && ruilUit()) return ''; if(kd === 'unit') return (UCNT[me] || 0) + (ex || 0) >= armyCap(me) ? 'cap' : ''; if(kd === 'air') return (ACNT[me] || 0) + (ex || 0) >= airCap(me) ? 'air' : ''; return '';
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
/* De generaal vult de rij aan: land, lucht, zee en raketten krijgen elk hun deel van de productie (deelKies, 05-ai.js), en er staat altijd genoeg in de
   maak om het hele inkomen (en wat er gespaard is) te gebruiken. Is het leger vol, dan groeien luchtmacht, vloot en raketten door, en wordt
   gewone infanterie vervangen door pantser, artillerie, mariniers en parachutisten (x.v). */
const landMix = (rijk, kust, overzee, eAir, krap) => ({inf:krap ? .46 : .34, art:.2, tank:rijk >= 5 ? .19 : .06, mot:rijk >= 5 ? .1 : .04, aa:eAir > 2 ? .07 : rijk >= 5 ? .03 : 0, mar:!kust ? 0 : overzee ? .17 : rijk >= 5 ? .05 : 0, para:rijk >= 5 ? .06 : .03});
// de zwakste gewone infanteriedivisie die niets te doen heeft: die maakt plaats voor iets beters
const ruilUit = () => { let b = null; for(const u of UBY[G.player] || []) if(u.t === 'inf' && !u.att && !u.path.length && !u.man && !u.hold && !u.home && !ADJ[u.loc].some(n => atWar(G.player, G.ctrl[n])) && (!b || u.hp + (u.ent || 0) < b.hp + (b.ent || 0))) b = u; return b; };
function rqAuto(){
  const me = G.player, n = nat(me), war = enemiesOf(me), inc = Math.max(.1, G.incN || n.ppd), pot = inc*(ECO[G.eco] || ECO.mix)[0] + (G.bank || 0)/15, tempo = k => rqCost(k)/rqDur(k);
  let bezig = 0, m = 0; for(const x of G.rq) if(!x.w){ bezig += tempo(x.k); m++; } if(m >= 2 && bezig >= pot || G.rq.length >= RQ_MAX - 30) return;
  const cnt = Object.assign({}, UT[me] || {}), w = Object.assign({fi:0, cas:0, bo:0}, AT[me] || {}); let nu = UCNT[me] || 0, na = ACNT[me] || 0, ro = n.ro || 0, ruil = 0;
  for(const x of G.rq){ const kd = rqKind(x.k); if(kd === 'unit'){ cnt[x.k] = (cnt[x.k] || 0) + 1; if(x.v){ cnt.inf--; ruil++; } else nu++; } else if(kd === 'air'){ w[x.k]++; na++; } else if(kd === 'rocket') ro++; }
  let eAir = 0; for(const e of war) eAir += ACNT[e] || 0;
  const cap = armyCap(me), acap = airCap(me), kust = navCoast(me).length > 0, overzee = zeeDoelen().some(expLos) || war.length > 0 && owned(me).some(p => ADJ[p].some(q => SEA.has(ek(p, q)) && atWar(me, G.ctrl[q])));
  const S = n.deel ||= {}, V0 = vlootNu(G.rq), krap = deelKrap(me), zee = G.navy && kust && !krap ? navDoel() : null, vol = nu >= .85*cap, ruim = !krap && (vol || (G.bank || 0) > 8*inc), want = landMix(n.ppd, kust, overzee, eAir, krap);
  const roMax = n.ppd < 5 || nu < .5*cap ? 0 : clamp(Math.round(n.ppd/(war.length ? 5 : 9)), 1, 15), zeeMax = zee ? Math.max(zee.d, ruim ? 1.4*zee.d + 1.2*n.ppd : 0) : 0;
  for(let i = 0; i < 14 && (m < 2 || bezig < pot); i++){
    const T = airTarget(me, nu, war, eAir, Math.max(CN[me].f || 1, n.ppd >= 7 ? 4 : n.ppd >= 5 ? 3 : 1)); if(ruim){ T.fi = Math.max(T.fi, Math.round(.5*acap)); if(n.ppd >= 4){ T.cas = Math.max(T.cas, Math.round(.28*acap)); T.bo = Math.max(T.bo, Math.round(.22*acap)); } }
    let lucht = null, kort = 0; if(na < acap) for(const k in T){ const v = (T[k] - w[k])/Math.max(1, T[k]); if(v > kort + (k === 'fi' ? 0 : .15)){ kort = v; lucht = k; } }
    let land = null, bd = -1; for(const k in want){ const d = want[k] ? (want[k] - (cnt[k] || 0)/Math.max(1, nu))/Math.sqrt(want[k]) : -1; if(d > bd){ bd = d; land = k; } }
    const wissel = nu >= cap && ruim && ruil < Math.max(3, inc/25) && land !== 'inf' && bd > .02 && !!ruilUit();
    const L = nu < cap || wissel ? ['land'] : []; if(!L.length || nu >= deelMin(cap)){ if(lucht) L.push('lucht'); if(zee && shipPow(V0) < zeeMax) L.push('zee'); if(ro < roMax){ L.push('raket'); S.raket ??= -1; } } if(!L.length) break;
    const wat = deelKies(S, L); let k;
    if(wat === 'land'){ k = land; cnt[k] = (cnt[k] || 0) + 1; if(nu >= cap){ ruil++; cnt.inf--; } else nu++; } else if(wat === 'lucht'){ k = lucht; w[k]++; na++; } else if(wat === 'raket'){ k = 'rocket'; ro++; } else { k = schipKies(V0); V0[k]++; }
    deelGeef(S, wat, rqCost(k), wat === 'zee' && zee.slag ? DEEL.slag : wat === 'lucht' && krap ? DEEL.krap : wat === 'lucht' && w.fi*2 < T.fi ? DEEL.nood : 0);
    const it = {k, a:null, p:0, x:1}; if(wat === 'land' && wissel && nu >= cap) it.v = 1; G.rq.push(it); bezig += tempo(k); m++;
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
  sfx('build'); if(!(b.x && b.k === 'weg')) toast(BLD[b.k].nm + ' ready: ' + plek(p) + (b.k === 'weg' || b.k === 'bun' ? ' level ' + (b.k === 'weg' ? infLv(p) : G.forts[p]) : ''), 'good', 'bld' + b.k);
}
const bldBest = k => {   // de beste plek voor dit gebouw (knop 'zoek zelf een plek')
  const me = G.player; if(k === 'fab'){ let b = null, bs = -1e9; for(const p of owned(me)) if(bldOk('fab', p)){ const s = yieldOf(p)*10 - (ADJ[p].some(n => atWar(me, G.ctrl[n])) ? 6 : 0) + Math.min(3, slotFree(p))*0.3; if(s > bs){ bs = s; b = p; } } return b; }
  let b = null, bs = -1e9; const war = enemiesOf(me).length > 0, aim = new Set((G.armies || []).flatMap(a => a.plan.k === 'att' ? a.plan.A || [] : Object.keys(a.sec || {})));
  for(const p of owned(me)){ if(!bldOk(k, p)) continue; let edge = 0; for(const n of ADJ[p]) if(G.ctrl[n] !== me && !friendly(me, G.ctrl[n])) edge += war ? atWar(me, G.ctrl[n]) ? 1.5 : 0.1 : 0.6; let s = 0;
    if(k === 'weg') s = (edge*1.5 + (aim.has(p) ? 3 : 0) + (SLOTS[p] || 0)*0.3) * (5 - infLv(p)); else if(k === 'bun') s = edge ? edge + starOf(p) - 0.8*(G.forts[p] || 0) + (offAct().some(o => o.rt && o.rt[0] === p) ? 6 : 0) : -9;
    else if(k === 'rad') s = radarAt(p) ? -9 : edge*2 + starOf(p); else s = (SLOTS[p] || 0) - edge*2; if(s > bs){ bs = s; b = p; } }
  return b;
};
/* De generaal bouwt: fabrieken en wegen, bunkers waar gevaar is, radar langs de grens en een vliegveld als de luchtmacht vol is. Ook hier staat er
   genoeg in de rij om het bouwgeld op te maken. */
const BQ_D = {fab:1, weg:.35, bun:.3, rad:.15, veld:.25};
const gevaar = p => ADJ[p].reduce((s, q) => { const o = G.ctrl[q], me = G.player; return o === me || !G.nations[o] || friendly(me, o) ? s : s + (atWar(me, o) ? 2 : G.aiJust && G.aiJust[o] != null ? 2 : dipNoAttack(o, me) ? 0 : armyPow(o) > .6*armyPow(me) ? 1 : 0); }, 0);
function bqAuto(){
  const me = G.player, n = nat(me), inc = Math.max(.1, G.incN || n.ppd), pot = inc*(ECO[G.eco] || ECO.mix)[1] + (G.bank || 0)/30, S = n.deelB ||= {}, tempo = b => bldCost(b.k, b.p)/BLD[b.k].d;
  let bezig = 0; for(const b of G.bq) bezig += tempo(b); if(G.bq.length >= 2 && bezig >= pot || G.bq.length >= BQ_MAX - 10) return;
  const nee = new Set(), af = {}; for(const k in S) if(!BQ_D[k]) delete S[k];
  for(let i = 0; i < 16 && (G.bq.length < 2 || bezig < pot); i++){
    const L = Object.keys(BQ_D).filter(k => !nee.has(k)); if(!L.length) break; const k = L.reduce((a, b) => (S[b] || 0) < (S[a] || 0) ? b : a), p = bldBest(k);
    const ok = p && (af[k] || 0) < 4 && (k === 'fab' || (k === 'weg' ? infLv(p) < (n.ppd > 25 ? 5 : 4) : k === 'veld' ? (ACNT[me] || 0) >= airCap(me) - 2 && !G.bq.some(b => b.k === 'veld') : k === 'rad' ? !radarAt(p) && !G.bq.some(b => b.k === 'rad' && distKm(b.p, p) < 450) && gevaar(p) > 0 : gevaar(p) > 0));
    if(!ok){ nee.add(k); continue; } const b = {k, p, pr:0, x:1}; G.bq.push(b); af[k] = (af[k] || 0) + 1; bezig += tempo(b); S[k] = (S[k] || 0) + bldCost(k, p)/BQ_D[k];
  }
  const m = Math.min(...Object.keys(BQ_D).filter(k => !nee.has(k)).map(k => S[k] || 0)); if(Number.isFinite(m)) for(const k in S) S[k] = nee.has(k) ? 0 : S[k] - m;   // wat nu niet nodig is, spaart geen achterstand op
}
// staat p onder een eigen radarpost (450 km)?
function radarAt(p){ if(!G.bld) return false; for(const q in G.bld) if(G.bld[q].rad && G.ctrl[q] === G.player && distKm(p, q) <= 450) return true; return false; }
const veldN = c => { if(!G.bld || c !== G.player) return 0; let n = 0; for(const q in G.bld) if(G.bld[q].veld && G.ctrl[q] === c) n++; return n; };

/* ---- onderzoek: acht richtingen met elk drie niveaus, twee plaatsen (drie vanaf 20 fabrieken) ----
   De verdeling (ECO) bepaalt de snelheid. De generaal kiest het volgende onderwerp, tenzij je dat uitzet. */
const RES = {inf:['Weapons', 'Infantry and artillery +12%', 'inf'], arm:['Armour', 'Armour and motorised +15%', 'tank'], air:['Aviation', 'Aircraft +15%', 'fi'], nav:['Fleet', 'Fleets +10%', 'bb'],
  ind:['Industry', 'Production +5%', 'fabriek'], log:['Logistics', 'Recovery +20%', 'mot'], rad:['Radar', 'Offensives visible 2 days sooner, aircraft over sea +15%', 'radar'], doc:['Doctrine', 'All armies +3%, preparation 10% faster', 'hoofdstad']};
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
    toast('Research complete: ' + RES[x.k][0] + ' ' + RES_R[resLv(x.k)], 'good', 'res' + x.k);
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
