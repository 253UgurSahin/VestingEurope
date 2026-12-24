'use strict';
/* ================= Commandant: per leger één opdracht ================= */
/* Commandant: zo speel je. Elk leger heeft precies één opdracht, a.plan:
   · verdedigen {k:'def', at}  : het leger verdeelt zich over een stuk van de grens, graaft zich dieper in en neemt verloren grond terug.
   · aanvallen  {k:'att', goal}: verzamelen aan de grens, voorbereiden (tot +40% aanval), dan doorstoten langs de route naar het doel.
     st 'prep' of 'go', pr = voorbereiding 0..1, m = vaart 1..0, rt = de vijandelijke provincies tot en met het doel, A = verzamelplaats.
     Extra's die de speler erbij zet: bz (blitz), pa (parachutisten), ro (raket), wait (wacht op mijn teken).
   · zelf       {k:'zelf'}     : jij stuurt de divisies, het leger doet uit zichzelf niets.
   · vrij       {k:'vrij'}     : de generaal beslist zelf, zonder bonus. Alle vrije legers samen zijn één leger voor aiArmy.
   Vijandelijke landen werken met dezelfde regels: G.off bevat hun aangekondigde offensieven (offDay).
   De rest van het spel roept alleen aan: cmdDay, offDay, genMul (13), entMax, drawPlans en de knoppen in 13d. */
const OP_B = 0.4, OP_D = 18, OP_R = 1/10;      // volle voorbereiding: +40% aanval · een offensief van de vijand duurt 18 dagen · per dag 1/10 voorbereid
const OP_VAART = [10, 14, 8];                  // zo lang houdt jouw aanval vaart: 10 dagen, +14 bij volle voorbereiding, +8 bij een blitz (dan komt hij ook verder)
const OP_RAIL = 1.6, OP_MOM = 12, OP_NU = 2.6; // met een opdracht per spoor: 1,6 keer zo snel door eigen gebied · na een zege 12 dagen lang half voorbereid beginnen · bij zoveel overmacht meteen gaan
const OP_DEF = 0.25;                           // een leger met de opdracht verdedigen: +25% verdediging, los van het ingraven
const DEF_GEN = {mode:'def', need:1.6};       // verdedigen zonder eigen plek: de generaal houdt het hele front en pakt alleen eigen grond terug
const OP_BZ = 0.2, OP_BZV = 1.5, OP_BZCP = 25; // blitz voor één leger: +20% aanval en anderhalf keer zo snel, kost 25 bevelpunten
const OP_AIB = [0, 0.15, 0.25, 0.35], OFF_EVERY = [0, 60, 42, 30], OFF_PREP = 12, OFF_WARN = [0, 12, 10, 8];   // offensieven van de vijand per niveau
// de vrije generaal per niveau: Makkelijk en Normaal veroveren vanzelf, op Moeilijk pakt hij alleen wat voor het grijpen ligt, op Zwaar houdt hij de linie
const VRIJ = [{mode:'bal', need:1.3}, {mode:'bal', need:1.5}, {mode:'bal', need:2.8}, {mode:'def', need:2.2}];
let GRP = null, FRONT_SKIP = null, OPOF = new Map();   // GRP: alleen deze divisies zijn voor de generaal · FRONT_SKIP: dit stuk front houdt een leger met een opdracht · OPOF: divisie → operatie

/* ---- hulpjes ---- */
const armyU = a => a.ids.map(unitById).filter(Boolean);
const armyBy = id => (G.armies || []).find(a => a.id === id) || null, legNr = a => a.id < 1e6 ? a.id : parseInt(a.nm, 10) || '+';   // legNr: een leger dat een gast net maakt heeft heel even een voorlopig nummer (15b)
const uDest = u => u.path.length ? u.path[u.path.length - 1] : u.loc;
const opFree = u => !u.att && !u.path.length && !u.man && !u.hold && !u.gst && u.t !== 'para';
const opAt = us => { let x = 0, y = 0; for(const u of us){ const a = P[u.loc].a; x += a[0]; y += a[1]; } return us.length ? [x/us.length, y/us.length] : null; };
const hpush = (h, k, v) => { h.push([k, v]); let i = h.length - 1; while(i > 0){ const j = (i - 1) >> 1; if(h[j][0] <= h[i][0]) break; [h[i], h[j]] = [h[j], h[i]]; i = j; } };
const hpop = h => { const t = h[0], l = h.pop(); if(h.length){ h[0] = l; let i = 0; for(;;){ const a = 2*i + 1, b = a + 1; let m = i; if(a < h.length && h[a][0] < h[m][0]) m = a; if(b < h.length && h[b][0] < h[m][0]) m = b; if(m === i) break; [h[i], h[m]] = [h[m], h[i]]; i = m; } } return t; };
/* Kans dat een aanval zijn doel haalt voordat de vaart eruit is. Gemeten in 1607 uitgespeelde aanvallen op alle niveaus en nagekeken met 761 andere: zegt de kaart 70%, dan
   lukt het ook ongeveer 7 van de 10 keer. r = kracht tegen de eerste provincie, q = kracht tegen alles wat de vijand op en rond de route heeft,
   n = provincies te gaan, pr = voorbereiding (0..1), bz = blitz, zee = zo vaak moet het leger een zee over (opZee). Verander je de regels van een
   aanval of het tempo van de legers, meet dan opnieuw (tests/commandant.test.js bewaakt het). */
const opKans = (r, q, n, pr, bz, zee) => 1/(1 + Math.exp(-(2.07 + 0.82*Math.log(clamp(1.4*r, 0.165, 4)) + 1.37*Math.log(clamp(1.4*q, 0.1, 4)) - (n - 1)/FFAC - 1.2*(1 - pr) + (bz ? 0.9 : 0) - 1.3*(zee || 0))));
const opZee = (van, rt) => { let z = van.length && van.every(p => SEA.has(ek(p, rt[0]))) ? 1 : 0; for(let i = 1; i < rt.length; i++) if(SEA.has(ek(rt[i - 1], rt[i]))) z++; return z; };   // van = de verzamelplaats
const OP_RING = [1, 0.7, 0.4, 0.2];   // wat 0, 1, 2 of 3 provincies van de route af staat, telt zo zwaar mee
function opRond(us, rt){
  if(!us.length) return 0;
  const me = us[0].c, e = G.ctrl[rt[rt.length - 1]], seen = new Set(rt); let F = rt, d = 0, a = 0;
  OP_RING.forEach((w, k) => {
    for(const p of F) for(const u of IDX[p] || []) if(u.c !== me && !friendly(me, u.c) && (u.c === e || atWar(me, u.c) || friendly(e, u.c))) d += w*defPlain(u, p);
    if(k < 3){ const N = []; for(const p of F) for(const q of ADJ[p]) if(!seen.has(q)){ seen.add(q); N.push(q); } F = N; }
  });
  for(const u of us) a += atkPlain(u);
  return a/Math.max(1, d);
}
const oddPct = k => Math.round(100*k), oddCls = k => k >= 0.7 ? 'g' : k >= 0.45 ? 'y' : 'r';

/* ---- bonus van een lopende operatie (via genMul in atkPlain, dus overal: gevecht, voorspelling en kaart) ---- */
const opDuur = o => o.c !== G.player ? OP_D : OP_VAART[0] + OP_VAART[1]*(o.pr0 || 0) + (o.bz === 2 ? OP_VAART[2] : 0);   // hoeveel dagen vaart zit er in deze aanval?
const opBonus = o => o.st !== 'go' || !(o.m > 0) ? 0 : (o.c === G.player ? OP_B : OP_AIB[G.diff] || 0) * o.pr * (0.35 + 0.65*o.m) + (o.bz === 2 ? OP_BZ : 0);
// ingraven: gewoon tot 20%, een leger met de opdracht verdedigen tot 35% (een verdediger 45%) en twee keer zo snel
const isZelf = u => { if(!ARMYOF.size || u.c !== G.player) return false; const a = ARMYOF.get(u.id); return !!(a && a.plan && a.plan.k === 'zelf'); };   // dit leger bestuur jij: niemand anders verplaatst het
const isDef = u => { if(!ARMYOF.size || u.c !== G.player || !stratOn()) return null; const a = ARMYOF.get(u.id); return a && a.plan && a.plan.k === 'def' ? a : null; };
// geordend terugtrekken: een leger op Verdedig wijkt op tijd, andere troepen blijven staan tot ze bijna op zijn
const fallAt = u => isDef(u) ? 40 : 20;
function entUp(u){ const a = isDef(u); u.ent = a ? Math.max(u.ent || 0, Math.min(a.gen.tr === 'def' ? 45 : 35, (u.ent || 0) + 2)) : Math.max(Math.min(u.ent || 0, 45), Math.min(20, (u.ent || 0) + 1)); }
// een leger met een opdracht reist per spoor door eigen gebied
const opMove = (u, nx) => { if(u.c !== G.player || !ARMYOF.size || !stratOn()) return 1; const lg = u.path.length, vlot = G.ctrl[nx] === u.c && G.ctrl[u.loc] === u.c && !u.man ? lg > 14 ? 6 : lg > 8 ? 3 : 1 : 1; if(EXPS.has(u.id)) return Math.max(3, vlot); if(vlot > 1) return vlot;   // verre verplaatsingen door eigen land gaan per trein en schip
  const a = ARMYOF.get(u.id), o = a && a.plan; if(!o || o.k === 'vrij' || o.k === 'zelf' || SEA.has(ek(u.loc, nx))) return 1; const v = o.st === 'go' && o.bz === 2 ? OP_BZV : 1; return G.ctrl[nx] === u.c && G.ctrl[u.loc] === u.c ? Math.max(OP_RAIL, v) : v; };
function opIndex(){
  OPOF = new Map(); if(!stratOn()) return;
  for(const a of G.armies) if(a.plan && a.plan.k === 'att'){ a.plan.c = G.player; for(const id of a.ids) OPOF.set(id, a.plan); }
  for(const o of G.off || []) for(const id of o.ids) OPOF.set(id, o);
}

/* ---- welk gebied kan een leger bereiken? Een stuk land achter een neutraal land hoort er niet bij (dezelfde regel als sendTo) ---- */
let KOMP = {k:'', g:null, m:new Map()};
function kompVan(c){   // provincie → nummer van het aaneengesloten gebied waar c doorheen mag (eigen en bevriend, ook over zee)
  const k = MAPNAME + '|' + CTRLV + '|' + DIPV + '|' + G.day; if(KOMP.k !== k || KOMP.g !== G) KOMP = {k, g:G, m:new Map()}; let K = KOMP.m.get(c); if(K) return K;
  K = new Map(); let n = 0; for(const p of PIDS){ if(K.has(p) || !dipBase(c, p)) continue; const q = [p]; K.set(p, ++n); for(let i = 0; i < q.length; i++) for(const x of ADJ[q[i]]) if(!K.has(x) && dipBase(c, x)){ K.set(x, n); q.push(x); } }
  KOMP.m.set(c, K); return K;
}
function kompUs(us){   // het gebied waar de meeste van deze troepen staan (en elk ander gebied met minstens een derde ervan)
  const K = kompVan(us[0].c), n = new Map(), ok = new Set(); let b = 0, bn = 0; for(const u of us){ const k = K.get(u.loc); if(k) n.set(k, (n.get(k) || 0) + 1); }
  for(const [k, v] of n) if(v > bn){ bn = v; b = k; } for(const [k, v] of n) if(k === b || v*3 >= us.length) ok.add(k); return p => ok.has(K.get(p));
}
/* ---- de route: van het doel terug naar ons gebied, langs zo min mogelijk vijanden, bergen, rivieren en water ----
   us: wie er gaan (dan telt alleen een begin dat zij kunnen bereiken, liefst dichtbij); null = van overal */
function opRoute(c, goal, us, prev){
  const T = G.ctrl[goal]; if(!T || T === c) return null; const at = us && opAt(us), kan = us && us.length ? kompUs(us) : null;
  const foe = n => { const o = G.ctrl[n]; return o === T || atWar(c, o); }, own = n => { const o = G.ctrl[n]; return o === c || friendly(c, o); };
  const dd = new Map([[goal, 0]]), nx = new Map(), done = new Set(), H = [[0, goal]], pv = new Set(prev || []), HC = new Map();
  const ref = Math.max(20, 5 * (tstat(c, 'inf').a + tstat(c, 'art').a));   // vijf gemengde paren: een flinke aanvalsstapel
  const hold = n => { let v = HC.get(n); if(v !== undefined) return v; const tr = TER[n]; v = (tr === 'm' ? 1.5 : tr === 'h' ? 0.6 : tr === 'w' ? 0.8 : 0) + (CAPS.has(n) ? 0.5 : 0) + 0.4*(G.forts[n] || 0); let d = 0; for(const u of IDX[n] || []) if(u.c !== c && !friendly(c, u.c)) d += defPlain(u, n); v += Math.min(6, 1.6*d/ref); HC.set(n, v); return v; };
  let best = null, bc = Infinity;
  while(H.length){
    const [d, x] = hpop(H); if(d >= bc) break; if(done.has(x)) continue; done.add(x);
    for(const n of ADJ[x]){
      if(done.has(n)) continue; const mine = own(n); if(!mine && !foe(n)) continue;
      const e = ek(n, x), sea = SEA.has(e); let w = 1/FFAC + dist(n, x)*KM/400 + (sea ? LONG.has(e) ? 5 : 2.5 : 0) + (RIV[e] ? 0.4 : 0) + hold(x);
      if(sea && mine && G.navy && navBlock(c, n, x)) w += 14;   // eerst de zee winnen
      if(pv.has(x)) w *= 0.75;                                  // liever bij de oude route blijven dan heen en weer
      const nd = d + w;
      if(mine){ if(kan && !kan(n)) continue; const tot = nd + (at ? Math.hypot(P[n].a[0] - at[0], P[n].a[1] - at[1])*KM/260 : 0); if(tot < bc){ bc = tot; best = [n, x]; } }
      else if(nd < (dd.get(n) ?? Infinity)){ dd.set(n, nd); nx.set(n, x); hpush(H, nd, n); }
    }
  }
  if(!best) return null;
  const path = []; for(let x = best[1]; x !== undefined; x = nx.get(x)) path.push(x);
  return {from:best[0], path, cost:bc};
}
// verzamelplaats voor een aanval op t: onze provincies ernaast (A) en de tweede linie erachter (B)
function opStage(c, t, us){
  const land = [], sea = [], kan = us && us.length ? kompUs(us) : null;
  for(const p of ADJ[t]) if(dipBase(c, p, G.ctrl[t]) && (!kan || kan(p))) (SEA.has(ek(p, t)) ? sea : land).push(p);
  let A = land; if(!A.length){ const ok = sea.filter(p => !G.navy || !navBlock(c, p, t)); A = ok.length ? ok : sea; }
  const B = new Set(); for(const p of A) for(const n of ADJ[p]) if(G.ctrl[n] === c && !A.includes(n) && !SEA.has(ek(p, n)) && SUP[n] !== 0) B.add(n);
  return {A, B:[...B]};
}

/* ---- troepen verdelen ---- */
// n divisies over de provincies van W (gewicht), binnen de ruimte die er is; hele aantallen, grootste rest eerst
function shareOut(W, cap, n){
  const out = new Map(); let left = n, open = [...W.keys()].filter(p => cap.get(p) > 0); for(const p of open) out.set(p, 0);
  for(let k = 0; k < 6 && left > 0 && open.length; k++){
    let s = 0; for(const p of open) s += W.get(p); if(s <= 0) break;
    const L = open.map(p => { const x = left*W.get(p)/s, r = cap.get(p) - out.get(p), f = Math.min(r, Math.floor(x)); return [p, f, x - f, r]; });
    let used = 0; for(const q of L){ out.set(q[0], out.get(q[0]) + q[1]); used += q[1]; }
    L.sort((a, b) => b[2] - a[2]); for(const q of L) if(used < left && q[3] > q[1]){ out.set(q[0], out.get(q[0]) + 1); used++; }
    left -= used; open = open.filter(p => cap.get(p) > out.get(p)); if(!used) break;
  }
  return out;
}
// ruimte in provincie p voor deze troepen: wat de aanvoer aankan min wat er van andere legers staat (of heen gaat)
const roomMul = (c, p) => ADJ[p].some(n => atWar(c, G.ctrl[n])) ? FRONT_MUL : 1;   // aan het front mag het voller; elders schuift decongest wie te veel is weer weg
function roomFor(c, us, ps){
  const st = stackAt(c), own = new Set(us.map(u => u.id)), m = new Map(ps.map(p => [p, 0]));
  for(const u of us) if(own.has(u.id)){ const d = uDest(u); if(m.has(d)) m.set(d, m.get(d) + 1); }
  const r = new Map(); for(const p of ps) r.set(p, Math.max(0, Math.floor(supCap(p, c)*roomMul(c, p)) - ((st[p] || 0) - m.get(p)))); return r;
}
// breng deze troepen naar de gewenste verdeling (want: provincie → aantal). Wie al goed staat, blijft staan: lopen kost ingraven.
// rustig: alleen verschuiven als ergens echt te weinig man staat
function fillTo(c, us, want, hpMin, rustig, spoed){
  const need = new Map(want), ok = u => opFree(u) && u.hp >= (hpMin || 50);   // gewonden herstellen eerst
  for(const u of us){ const d = uDest(u); if(need.has(d)) need.set(d, need.get(d) - 1); }
  const over = new Map([...need].map(([p, v]) => [p, Math.max(0, -v)])), buiten = us.filter(u => ok(u) && !want.has(u.loc)), schuif = [];
  let n = buiten.length ? sendTo(c, buiten, need) : 0;
  if(rustig) for(const [p, v] of need) if(!(spoed && spoed.has(p)) && v > 0 && v < want.get(p) && v < Math.max(1.5, want.get(p)*0.4)) need.set(p, 0);
  for(const u of us) if(want.has(u.loc) && over.get(u.loc) >= 1 && ok(u)){ schuif.push(u); over.set(u.loc, over.get(u.loc) - 1); }
  if(schuif.length) n += sendTo(c, schuif, need) || 0;
  return n;
}
// verzamelen voor de aanval: eerste linie vol, de rest in de tweede. Geeft terug welk deel op zijn plek staat
function opGather(c, us, S){
  if(!us.length) return 0;
  const rA = roomFor(c, us, S.A), want = shareOut(rA, rA, us.length); let n = 0; for(const v of want.values()) n += v;
  if(n < us.length && S.B.length){ const rB = roomFor(c, us, S.B); for(const [p, v] of shareOut(rB, rB, us.length - n)) want.set(p, v); }
  let tot = 0; for(const v of want.values()) tot += v;
  fillTo(c, us, want, 45);
  let here = 0; for(const u of us){ if(want.has(u.loc)) here++; if(G.ctrl[u.loc] !== c) u.exp = G.day; }   // exp: te gast voor deze aanval, dus niet na een paar dagen naar huis (dipGuestsHome)
  return tot ? Math.min(1, here/Math.min(us.length, tot)) : 0;
}

/* ---- aanvallen ---- */
const opPw = (u, f, t) => atkPlain(u) * (nat(u.c).blitz > G.day ? 1.35 : 1) * seaMul(u, f, t) * atkMods(u, f, t);
// hoe sterk staat provincie t (tegen c): de voorste linie, met lucht, uitputting en reserves
function opDef(c, t){
  const ds = defendersAt(t, c), W = widthOf(t), sh = G.shock && G.shock[t] > G.day ? 0.75 : 1; if(!ds.length) return {d:0, n:0, W};
  let d = 0; for(const x of frontPick(ds.map(v => [v, defPlain(v, t)*sh, 1]), W)) d += x[1];
  if(ds.length > W) d *= 1 + 0.04*Math.min(10, ds.length - W);
  const o = G.ctrl[t]; return {d:d * airMul(o, c, t, 0)/Math.max(0.4, airMul(c, o, t, 0)), n:ds.length, W};
}
// val t aan met wie ernaast staat. need: vereiste verhouding · full: alles wat in het front past, anders tot 2:1. Geeft terug hoeveel er gaan
function opHit(c, t, us, need, used, full){
  const D0 = opDef(c, t), cs = [];
  for(const u of us){
    if(used.has(u) || !ADJ[u.loc].includes(t) || !dipBase(c, u.loc, G.ctrl[t])) continue;
    const sea = SEA.has(ek(u.loc, t)); if(D0.n && u.t === 'aa' || sea && (u.t === 'art' || G.navy && navBlock(c, u.loc, t))) continue;
    cs.push([u, opPw(u, u.loc, t)]);
  }
  if(!cs.length) return 0;
  if(!D0.n){   // niemand thuis: bezetten, de snelste voorop
    let k = 0; for(const u of UBY[c] || []) if(!u.att && u.path[0] === t) k++;
    const lim = full ? Math.min(Math.max(2, Math.floor(supCap(t, c)*FRONT_MUL)), Math.max(1, Math.ceil(cs.length*0.7))) : 1; let n = 0;
    cs.sort((a, b) => tstat(c, b[0].tp).s - tstat(c, a[0].tp).s || b[0].hp - a[0].hp);
    for(const [u] of cs){ if(k + n >= lim) break; u.path = [t]; u.prog = 0; used.add(u); n++; }
    return n || (k ? 0.5 : 0);
  }
  let eng = 0, n0 = 0; for(const u of UBY[c] || []) if(u.att === t){ eng += opPw(u, u.loc, t); n0++; }
  cs.sort((a, b) => b[1] - a[1]);
  const lan = clamp(Math.min(D0.n, D0.W)/Math.max(1, Math.min(cs.length + n0, D0.W)), 0.4, 1); let tot = eng; for(const x of cs.slice(0, Math.max(0, D0.W - n0))) tot += x[1];
  if(tot < D0.d*need*lan || !n0 && cs.every(x => x[0].t === 'art')) return n0 ? 0.5 : 0;
  let got = eng, k = 0; for(const [u, v] of cs){ if(n0 + k >= D0.W + 3 || !full && got >= D0.d*2.2) break; u.att = t; u.path = []; u.prog = 0; used.add(u); got += v; k++; }
  return k || 0.5;
}
// één dag van een lopende aanval: hoofdstoot langs de route, flanken verbreden, de rest sluit aan. Geeft 'win', 'weg', 'vast', 'op' of ''
function opStep(o, us){
  const c = o.c; if(G.ctrl[o.goal] === c) return 'win';
  const R = opRoute(c, o.goal, us, o.rt); if(!R) return 'weg';
  const T = R.path[0]; o.rt = R.path; o.d = (o.d || 0) + 1; o.m = Math.max(0, (o.m || 0) - 1/opDuur(o));
  if(!atWar(c, G.ctrl[T])) return 'weg';
  const S = opStage(c, T, us); o.A = S.A;
  const by = new Map(); for(const u of us) if(!u.att && !u.path.length){ const l = by.get(u.loc); l ? l.push(u) : by.set(u.loc, [u]); }
  const foeAt = (p, skip) => { let s = 0; for(const n of ADJ[p]) if(n !== skip && atWar(c, G.ctrl[n])) for(const v of defendersAt(n, c)) s += atkPlain(v) * (SEA.has(ek(p, n)) ? 0.5 : 1); return s; };
  const live = [];
  for(const [p, l] of by){
    const fr = ADJ[p].some(n => atWar(c, G.ctrl[n])), fit = l.filter(u => u.hp >= 45);
    // gewonden een stap terug, als er genoeg anderen staan
    if(fr && fit.length >= 2){ const b = ADJ[p].find(n => G.ctrl[n] === c && !SEA.has(ek(p, n)) && SUP[n] !== 0 && !ADJ[n].some(q => atWar(c, G.ctrl[q]))); if(b) for(const u of l) if(u.hp < 38 && opFree(u)){ u.path = [b]; u.prog = 0; } }
    // wie blijft staan: een of twee man tegen wat er behalve het doel nog naast ligt
    let g = fr && l.length >= 3 && foeAt(p, T) > 8 ? l.length >= 9 ? 2 : 1 : 0; fit.sort((a, b) => (tstat(c, a.tp).d - tstat(c, a.tp).a) - (tstat(c, b.tp).d - tstat(c, b.tp).a));
    for(const u of fit){ if(!opFree(u)) continue; live.push(u); } while(g-- > 0 && live.length && live[live.length - 1].loc === p) live.pop();
  }
  const used = new Set(), bold = o.m > 0.3;
  let act = opHit(c, T, live, bold ? 0.78 : 0.95, used, true);
  // flanken: wat overblijft pakt lege of zwakke buren van ons gebied, zodat de gang breder wordt
  const side = new Map(); for(const u of live) if(!used.has(u)) for(const n of ADJ[u.loc]) if(n !== T && atWar(c, G.ctrl[n]) && !side.has(n)) side.set(n, opDef(c, n).d);
  for(const [n] of [...side].sort((a, b) => a[1] - b[1]).slice(0, 8)) act = Math.max(act, opHit(c, n, live, o.rt.includes(n) ? 0.9 : 1.15, used, false));
  opGather(c, us, S);
  if(!act) act = us.some(u => u.att || u.path.length && atWar(c, G.ctrl[u.path[u.path.length - 1]])) ? 1 : 0;
  o.sk = act ? 0 : (o.sk || 0) + 1;
  return o.sk >= 9 ? 'vast' : o.m <= 0 && (!act || o.d > opDuur(o) + 8) ? 'op' : '';
}

/* ---- jouw legers: elke dag de opdracht uitvoeren ---- */
const planSet = (a, p) => { a.plan = p; for(const id of a.ids){ const u = unitById(id); if(u){ u.man = false; u.hold = false; } } a.ord = null; if(p.k === 'att') p.c = G.player; DEFS = null; opIndex(); };
/* De voorbereiding hoort bij de divisies: komen er n andere bij, dan zakt het leger naar het gemiddelde (som = hun eigen voorbereiding opgeteld).
   Anders laat je één divisie oefenen en krijgt de rest de bonus cadeau. */
const opPr = id => { const a = ARMYOF.get(id), o = a && a.plan; return o && o.k === 'att' ? o.pr || 0 : 0; };
function opMeng(a, n, som){
  const o = a.plan, oud = a.ids.length - n; if(n <= 0) return; if(n > oud) a.mom = 0; if(!o || o.k !== 'att') return;
  o.pr = clamp((oud*(o.pr || 0) + (som || 0))/a.ids.length, 0, 1); if(oud <= 0) opLeeg(o);
}
const opLeeg = o => { if(o.st === 'go'){ o.st = 'prep'; o.bz = 0; } o.m = 0; };   // een leeg leger verliest zijn vaart
/* Een bewaard, geladen of (online) ontvangen spel kan oude of kapotte gegevens bevatten. Alles wat Commandant leest wordt hier één keer
   nagekeken: onbekende soorten, provincies en landen verdwijnen, getallen die geen getal zijn krijgen hun beginwaarde. */
const hasK = (o, k) => (typeof k === 'string' || typeof k === 'number') && Object.prototype.hasOwnProperty.call(o, k);
const saneH = (() => {
  const num = (v, d, lo, hi) => Number.isFinite(v) ? clamp(v, lo, hi) : d, arr = v => Array.isArray(v) ? v : [], isO = v => !!v && typeof v === 'object' && !Array.isArray(v), obj = v => isO(v) ? v : {};
  const hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d;
  const boss = (g, T) => { g = obj(g); g.nm = String(g.nm || 'Reserve').slice(0, 40); g.sk = Math.round(num(g.sk, 1, 1, 5)); if(!hasK(T, g.tr)) g.tr = Object.keys(T)[0]; g.xp = num(g.xp, 0, 0, 1e6); return g; };
  const uniq = L => { const s = new Set(); return L.filter(x => isO(x) && Number.isFinite(x.id) && !s.has(x.id) && s.add(x.id)); };
  return {num, arr, isO, obj, hex, boss, uniq};
})();
const engNaam = n => String(n).slice(0, 40).replace(/^(\d+)e (Leger|Vloot)$/, (_, k, w) => rangNr(+k) + (w === 'Vloot' ? ' Fleet' : ' Army')).replace(/^Onderzeedienst$/, 'Submarine Force');   // namen uit een spel van vóór de Engelse versie
function navSane(){   // alleen de marine: in elke speelstijl
  const {num, arr, isO, obj, hex, boss, uniq} = saneH;
  if(G.fleets != null){
    const nz = navZones().length; G.fleets = uniq(arr(G.fleets)); G.fid = G.fleets.reduce((m, f) => Math.max(m, f.id), num(G.fid, 0, 0, 1e9));
    for(const f of G.fleets){ f.nm = engNaam(f.nm || rangNr(f.id) + ' Fleet'); f.adm = boss(f.adm, ADM_TR); f.col = hex(f.col, '#8FB0C8'); const s = obj(f.ships); f.ships = {}; for(const t in NSHIP) f.ships[t] = num(s[t], 0, 0, 999); if(!hasK(NMODE, f.mode)) f.mode = 'auto'; if(!hasK(NMODE, f.task)) delete f.task; if(!Number.isInteger(f.zone) || f.zone < 0 || f.zone >= nz) f.zone = null; }
  }
  if(G.navy != null){ const o = obj(G.navy); G.navy = {}; for(const c in o) if(hasK(CN, c)){ const s = obj(o[c]); G.navy[c] = {}; for(const t in NSHIP) G.navy[c][t] = num(s[t], 0, 0, 999); } G.fleets ||= []; const r = obj(G.raid); G.raid = {}; for(const c in r) if(hasK(CN, c)) G.raid[c] = num(r[c], 0, 0, 1); }
  if(G.navS != null) G.navS = [0, 1].map(i => num(arr(G.navS)[i], 0, 0, 1e6)); if(G.navR != null){ const o = obj(G.navR); G.navR = {}; for(const k in o) if(Array.isArray(o[k])) G.navR[k] = [0, 1].map(i => num(o[k][i], 0, 0, 1e6)); }
}
function cmdSane(){
  const {num, arr, isO, obj, hex, boss, uniq} = saneH;
  const prov = p => hasK(P, p), provs = v => arr(v).filter(prov);
  const ids = v => arr(v).filter(Number.isFinite);
  G.armies = uniq(arr(G.armies)); G.aid = G.armies.reduce((m, a) => Math.max(m, a.id), num(G.aid, 0, 0, 1e9)); if(G.gk != null) G.gk = num(G.gk, 0, 0, 1e9);
  G.armies.forEach((a, i) => {
    a.nm = engNaam(a.nm || rangNr(a.id) + ' Army'); a.gen = boss(a.gen, GEN_TR); a.ids = ids(a.ids); a.col = hex(a.col, ARMY_COL[i % ARMY_COL.length]); if(a.mom != null) a.mom = num(a.mom, 0, 0, 1e6);
    if(a.sec != null){ const s = {}; for(const p in obj(a.sec)) if(prov(p)) s[p] = num(a.sec[p], 1, 0, 99); a.sec = s; }
    const o = a.plan; if(o == null) return;
    if(!isO(o) || !hasK(ORD, o.k) || o.k === 'att' && !prov(o.goal)) a.plan = {k:'vrij'};
    else if(o.k === 'def'){ if(!prov(o.at)) o.at = null; }
    else if(o.k === 'att'){ o.st = o.st === 'go' ? 'go' : 'prep'; o.pr = num(o.pr, 0, 0, 1); if(o.st === 'go'){ o.m = num(o.m, 0.5, 0, 1); o.pr0 = num(o.pr0, o.pr, 0, 1); } o.A = provs(o.A); o.rt = provs(o.rt); if(!o.rt.length){ o.rt = null; o.st = 'prep'; } }
  });
  navSane();
  G.zee = arr(G.zee).filter(r => Array.isArray(r) && prov(r[0]) && prov(r[1]) && r[0] !== r[1]).slice(0, 60).map(r => [r[0], r[1]]);   // zeeroutes en landingen (05d)
  const E = obj(G.exp); G.exp = {};
  for(const x in E) if(hasK(CN, x) && isO(E[x])){ const o = E[x]; G.exp[x] = {c:G.player, k:'att', goal:prov(o.goal) ? o.goal : null, st:'prep', pr:0, m:0, ids:ids(o.ids), n:num(o.n, 0, 0, 4), d0:num(o.d0, G.day, 0, 1e7), ...(o.twee ? {twee:1} : {}), ...(o.told ? {told:1} : {})}; }
  const dd = obj(G.dipDoel); G.dipDoel = {}; for(const c in dd) if(hasK(CN, c) && ['pact', 'access', 'ally'].includes(dd[c])) G.dipDoel[c] = dd[c];
  if(G.rq != null){
    G.rq = arr(G.rq).filter(x => isO(x) && hasK(RQ_D, x.k)).slice(0, RQ_MAX); for(const x of G.rq){ x.p = num(x.p, 0, 0, 1e5); if(!Number.isFinite(x.a)) x.a = null; }
    G.bq = arr(G.bq).filter(b => isO(b) && hasK(BLD, b.k) && prov(b.p)).slice(0, BQ_MAX); for(const b of G.bq) b.pr = num(b.pr, 0, 0, 1e5);
    const h = obj(G.bld); G.bld = {}; for(const p in h) if(prov(p) && isO(h[p])) G.bld[p] = h[p]; if(!hasK(ECO, G.eco)) G.eco = 'mix'; G.bank = num(G.bank, 0, 0, 1e5);
  }
  if(G.res != null){ const r = obj(G.res), lv = obj(r.lv), kp = obj(r.keep); r.lv = {}; if(r.keep != null) r.keep = {}; for(const k in RES){ if(lv[k]) r.lv[k] = Math.round(num(lv[k], 0, 0, 3)); if(kp[k]) r.keep[k] = num(kp[k], 60, 0, 999); } r.slots = arr(r.slots).filter(s => isO(s) && hasK(RES, s.k)).slice(0, 4); for(const s of r.slots){ s.t = num(s.t, 60, 1, 999); s.d = num(s.d, s.t, 0, s.t); } if(r.sp != null) r.sp = num(r.sp, 0, 0, 1e5); G.res = r; }
  if(G.infra != null){ const o = obj(G.infra); G.infra = {}; for(const p of PIDS) G.infra[p] = num(o[p], 2, 1, 5); }
  G.off = uniq(arr(G.off)).filter(o => hasK(CN, o.c) && prov(o.goal)); for(const o of G.off){ o.ids = ids(o.ids); o.A = provs(o.A); o.rt = provs(o.rt); if(!o.rt.length) o.rt = [o.goal]; o.k = 'att'; o.st = o.st === 'go' ? 'go' : 'prep'; for(const k of ['pr', 'm', 'd0', 'dgo', 'see']) o[k] = num(o[k], 0, 0, 1e6); }
  G.weak = arr(G.weak).filter(w => isO(w) && hasK(CN, w.c) && Number.isFinite(w.t)); for(const w of G.weak) w.ps = provs(w.ps);
  if(G.airMode != null && !hasK(AMODE, G.airMode)) G.airMode = 'auto'; if(G.fs != null && !isO(G.fs)) G.fs = {};
}
function planClean(a){   // spel van een oudere versie: houding, front en slagplan worden een opdracht
  if(a.plan) return;
  const g = a.goal && P[a.goal] && G.ctrl[a.goal] !== G.player ? a.goal : null;
  a.plan = a.ctl === 'zelf' && a.ord && G.ctrl[a.ord] === G.player ? {k:'def', at:a.ord} : g ? {k:'att', goal:g, st:'prep', pr:0} : a.mode === 'def' ? {k:'def', at:null} : {k:'vrij'};
  for(const k of ['ctl', 'ord', 'goal', 'front', 'mode', 'warn']) delete a[k];
}
function cmdDay(){
  const me = G.player; stratSync(); opIndex(); DEFS = null;
  for(const id of ARMYOF.keys()){ const u = unitById(id); if(u && u.man && !u.path.length && !u.att && !u.hold) u.man = false; }   // jouw losse bevel is uitgevoerd: terug naar de opdracht van het leger
  const vrij = [], def = [], all = G.armies.every(a => !a.ids.length || a.plan.k === 'att');
  for(const a of G.armies){
    const us = armyU(a); if(!us.length){ if(a.plan.k === 'att'){ a.plan.pr = 0; opLeeg(a.plan); } continue; }
    if(a.plan.k === 'def' && a.plan.at){ if((G.day + a.id) % 2 === 0 || !a.sec || G.battles.some(b => b.def === me && b.t in a.sec)) defRun(a, us); }   // onder vuur: elke dag bijsturen
    else if(a.plan.k === 'att') attRun(a, us, all);
    else if(a.plan.k !== 'zelf') for(const u of us) if(!(u.gst && dipGuest(u))) (a.plan.k === 'def' ? def : vrij).push(u);
  }
  if(def.length){ if(G.day % 2) genRun(def, DEF_GEN); secAll(); }
  if(vrij.length){ const X = expDag(vrij); EXPX = new Set(X.doel); EXPA = X.alle; try{ if(X.los.length && G.day % 2 === 0) genRun(X.los, VRIJ[G.diff] || VRIJ[1]); } finally { EXPX = null; EXPA = false; } }   // landingen overzee eerst, dan het gewone front
  if(G.day % 4 === 0) armyTidy();
  armyXp();
}
let EXPX = null, EXPA = false;   // landen die een landingsleger voor zijn rekening neemt; EXPA: dat zijn ze allemaal
// een groep legers samen onder de generaal van altijd, met het front dat niet al door een ander leger met een opdracht gehouden wordt
function genRun(us, cfg){
  us.sort((a, b) => a.id - b.id);   // vaste volgorde: anders krijgen divisies na het herschikken van de legers steeds een andere plek en lopen ze heen en weer
  const me = G.player, saveU = UBY[me], saveG = G.gen, ids = new Set(us.map(u => u.id));
  const skip = new Set(); for(const a of G.armies){ if(!a.ids.length || ids.has(a.ids[0])) continue; if(a.plan.k === 'def') for(const p in a.sec || {}) if(a.sec[p] >= 0.7) skip.add(p); if(a.plan.k === 'att') for(const p of a.plan.A || []) if((IDX[p] || []).filter(u => ARMYOF.get(u.id) === a).length >= 3) skip.add(p); if(a.plan.k === 'zelf') for(const u of armyU(a)) if((IDX[u.loc] || []).filter(x => ARMYOF.get(x.id) === a).length >= 3) skip.add(u.loc); }
  if(EXPX && EXPX.size) for(const p of owned(me)){ let v = false, a = false; for(const n of ADJ[p]) if(atWar(me, G.ctrl[n])) EXPX.has(G.ctrl[n]) ? v = true : a = true; if(v && !a) skip.add(p); }   // daar is het landingsleger mee bezig
  try{
    UFULL = {c:me, l:saveU || []}; UBY[me] = us; GRP = ids; FRONT_SKIP = skip.size ? skip : null;
    G.gen = Object.assign({}, genCfg(), {goal:null}, cfg);
    aiArmy(me);
  } finally { UBY[me] = saveU; G.gen = saveG; GRP = null; FRONT_SKIP = null; UFULL = null; }
}
// legers blijven bij elkaar: gelijke divisies van twee legers met dezelfde opdracht wisselen van leger als dat voor allebei dichterbij is (niemand hoeft te lopen)
/* legers indelen: hooguit zo'n 26 divisies per leger. Wordt een leger van de generaal te groot, dan gaat de helft (naar ligging) in een nieuw leger; een leger
   dat hij zelf oprichtte en dat bijna leeg is gaat op in het dichtstbijzijnde. Legers die jij maakte of een opdracht gaf, laat hij met rust */
const LEG_VOL = 26;
function armyOrg(){
  if(NET.rol === 'gast') return; const vrij = () => G.armies.filter(a => a.plan.k === 'vrij');
  for(let i = 0; i < 4 && G.armies.length < LEGERS_MAX; i++){
    const g = vrij().sort((a, b) => b.ids.length - a.ids.length)[0]; if(!g || g.ids.length <= LEG_VOL*1.5) break;
    const us = armyU(g).filter(u => P[u.loc]); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for(const u of us){ const q = P[u.loc].a; x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    const as = x1 - x0 >= y1 - y0 ? 0 : 1, soort = {}; us.sort((a, b) => P[a.loc].a[as] - P[b.loc].a[as] || a.id - b.id); for(const u of us) (soort[u.t] ||= []).push(u);
    const mee = []; for(const t in soort) mee.push(...soort[t].slice(Math.ceil(soort[t].length/2)));   // van elke soort de helft: elk leger houdt een goede mix
    const ids = new Set(mee.map(u => u.id)), n = stratNewArmy([...ids]); n.x = 1; g.ids = g.ids.filter(id => !ids.has(id)); G.armies.push(n); for(const id of ids) ARMYOF.set(id, n);
  }
  const L = vrij(), k = L.filter(a => a.x && a.ids.length < 5).sort((a, b) => a.ids.length - b.ids.length)[0];
  if(k && L.length > 1 && L.some(a => a !== k && a.ids.length <= LEG_VOL)){
    const at = opAt(armyU(k)); let b = null, bd = Infinity; for(const a of L){ if(a === k || a.ids.length > LEG_VOL) continue; const q = opAt(armyU(a)), d = at && q ? Math.hypot(at[0] - q[0], at[1] - q[1]) : a.ids.length; if(d < bd){ bd = d; b = a; } }
    if(b){ b.ids.push(...k.ids); for(const id of k.ids) ARMYOF.set(id, b); G.armies = G.armies.filter(a => a !== k); if(UI.army === k.id) UI.army = b.id; }
  }
}
function armyTidy(){ armyOrg();  tidyGrp(G.armies.filter(a => a.plan.k === 'vrij' && a.ids.length > 1)); tidyGrp(G.armies.filter(a => a.plan.k === 'def' && !a.plan.at && a.ids.length > 1)); stratSync(); }
function tidyGrp(L){
  if(L.length < 2) return;
  const at = new Map(L.map(a => [a, opAt(armyU(a))])), far = (u, a) => { const q = at.get(a), p = P[u.loc].a; return Math.hypot(p[0] - q[0], p[1] - q[1])*KM; };
  for(let i = 0; i < L.length; i++) for(let j = i + 1; j < L.length; j++){
    const A = L[i], B = L[j], ua = armyU(A), ub = armyU(B);
    for(const t of UTYPES){
      const x = ua.filter(u => u.t === t).map(u => [u, far(u, A) - far(u, B)]).sort((p, q) => q[1] - p[1]), y = ub.filter(u => u.t === t).map(u => [u, far(u, B) - far(u, A)]).sort((p, q) => q[1] - p[1]);
      for(let k = 0; k < Math.min(x.length, y.length, 6); k++){ if(x[k][1] + y[k][1] < 140) break; const a = x[k][0].id, b = y[k][0].id; A.ids[A.ids.indexOf(a)] = b; B.ids[B.ids.indexOf(b)] = a; }
    }
  }
}
function armyXp(){   // wie vecht, leert; bij genoeg ervaring een bevordering
  if(G.day % 2) return;
  const me = G.player, fought = new Set();
  for(const b of G.battles){ if(b.def === me) for(const u of IDX[b.t] || []) if(u.c === me && ARMYOF.has(u.id)) fought.add(ARMYOF.get(u.id)); if(b.att === me) for(const u of UBY[me] || []) if(u.att === b.t && ARMYOF.has(u.id)) fought.add(ARMYOF.get(u.id)); }
  for(const a of fought) genXp(a, 2);
}
function genXp(a, v){ const g = a.gen; g.xp += v; if(g.sk < 5 && g.xp >= 40*g.sk){ g.xp = 0; g.sk++; toast(a.nm + ': ' + g.nm + ' promoted to ' + GEN_RK[g.sk - 1], 'good', 'promo' + a.id); } }

/* ---- verdedigen: een stuk van de grens, verdeeld naar dreiging ---- */
const defK = n => clamp(Math.round(n/2.5*FFAC/DIVF), 1, stap(12));   // zoveel provincies houdt een leger van n divisies
let DEFS = null;   // leger → provincies, voor alle legers op Verdedig samen verdeeld
const defEdge = (p, war) => ADJ[p].some(x => war ? atWar(G.player, G.ctrl[x]) : G.ctrl[x] !== G.player && !friendly(G.player, G.ctrl[x]) && !LONG.has(ek(p, x)));
// van een punt uit de dichtstbijzijnde grensprovincies, hooguit K, liefst die nog niemand houdt
function defNear(at, K, edge, taken){
  const me = G.player, out = [], seen = new Set([at]), H = [[0, at]];
  while(H.length && out.length < K){
    const [d, x] = hpop(H); if(d > 0 && out.length && d > 9) break;
    if(edge.has(x) && (x === at || !taken.has(x))) out.push(x);
    for(const y of ADJ[x]) if(!seen.has(y) && G.ctrl[y] === me && !SEA.has(ek(x, y))){ seen.add(y); hpush(H, Math.hypot(P[y].a[0] - P[at].a[0], P[y].a[1] - P[at].a[1])*KM/200, y); }
  }
  if(!out.length || starOf(at) >= 3 && !out.includes(at) && K >= 2) out.push(at);   // een grote stad achter het front krijgt zelf ook een bezetting
  return out;
}
// legers met een eigen plek: elk zijn stuk grens, niemand dubbel
function defAssign(){
  const me = G.player, war = enemiesOf(me).length > 0, taken = new Set(), own = owned(me), edge = new Set(own.filter(p => defEdge(p, war))); DEFS = new Map();
  const near = q => { let b = null, bd = Infinity; for(const p of own){ const d = Math.hypot(P[p].a[0] - q[0], P[p].a[1] - q[1]); if(d < bd){ bd = d; b = p; } } return b; };
  for(const a of G.armies) if(a.ids.length && a.plan.k === 'def' && a.plan.at && P[a.plan.at]){ const at = G.ctrl[a.plan.at] === me ? a.plan.at : near(P[a.plan.at].a); if(!at) continue; const S = defNear(at, defK(a.ids.length), edge, taken); DEFS.set(a.id, S); for(const p of S) taken.add(p); }
}
// hoe goed staat een provincie: eigen verdediging tegen de dreiging (1 = houdt stand); de kaart en het paneel tonen dit
const defHold = (p, t) => { const me = G.player; let d = 0; for(const u of IDX[p] || []) if((u.c === me || friendly(u.c, me)) && !u.path.length) d += defPlain(u, p); return Math.round(100 * (t > 1 ? Math.min(3, d/t) : 3))/100; };
// de andere verdedigende legers houden samen het front: elke grensprovincie hoort bij het leger dat er de meeste divisies heeft
function secAll(){
  const me = G.player, war = enemiesOf(me).length > 0, L = new Set(G.armies.filter(a => a.plan.k === 'def' && !a.plan.at && a.ids.length)); if(!L.size) return; for(const a of L) a.sec = {};
  for(const p of owned(me)){
    if(!(IDX[p] || []).length || !defEdge(p, war)) continue; const n = new Map(); for(const u of IDX[p]){ const a = u.c === me ? ARMYOF.get(u.id) : null; if(a && L.has(a)) n.set(a, (n.get(a) || 0) + 1); }
    let b = null, k = 0; for(const [a, v] of n) if(v > k){ k = v; b = a; } if(b) b.sec[p] = defHold(p, war ? defThreat(p) : 0);
  }
}
// dreiging per provincie van de sector: de aanvalskracht ertegenover. Wie al ergens anders vecht, telt daar en hier nauwelijks
function defThreat(p){
  const me = G.player; let t = 0; for(const n of ADJ[p]) if(atWar(me, G.ctrl[n])) for(const v of defendersAt(n, me)) t += atkPlain(v) * (v.att === p ? 1.5 : v.att ? 0.2 : 1) * (SEA.has(ek(p, n)) ? 0.4 : 1);
  for(const o of G.off || []) if(offSeen(o) && o.rt && (o.rt[0] === p || o.goal === p)){ let s = 0; for(const id of o.ids){ const u = unitById(id); if(u) s += atkPlain(u); } t = Math.max(t, s * (o.rt[0] === p ? 1.2 : 0.7)); }
  return t;
}
function defRun(a, us){
  if(!DEFS || !DEFS.has(a.id)) defAssign(); const me = G.player, S = (DEFS.get(a.id) || []).filter(p => G.ctrl[p] === me); if(!S.length) return; a.plan.why = S.some(kompUs(us)) ? '' : 'weg';
  const war = enemiesOf(me).length > 0, fire = new Set(); for(const b of G.battles) if(b.def === me) fire.add(b.t);
  const wb = war ? null : watchBorders(me, owned(me)).w, W = new Map(), thr = new Map(); let mx = 1;
  for(const p of S){ const t = war ? defThreat(p) : 0; thr.set(p, t); mx = Math.max(mx, t); }
  for(const p of S) W.set(p, war ? (0.18*mx + thr.get(p)) * (fire.has(p) ? 1.5 : 1) * (1 + 0.12*(starOf(p) - 1)) + 0.5 : 1 + 0.4*(starOf(p) - 1) + 3*(wb.get(p) || 0));
  const land = us.filter(u => u.t !== 'para'), room = roomFor(me, land, S); for(const [p, v] of room) room.set(p, Math.min(v, widthOf(p) + 2));
  const want = shareOut(W, room, land.length); let left = land.length; for(const v of want.values()) left -= v;
  if(left > 0){   // het front is vol: de rest staat klaar in de tweede linie, achter de zwaarst bedreigde plekken
    const B = new Map(); for(const p of S) for(const n of ADJ[p]) if(G.ctrl[n] === me && !want.has(n) && !SEA.has(ek(p, n)) && SUP[n] !== 0) B.set(n, (B.get(n) || 0) + W.get(p));
    if(B.size) for(const [p, v] of shareOut(B, roomFor(me, land, [...B.keys()]), left)) want.set(p, v);
  }
  const used = new Set();
  if(war){   // verloren grond terugnemen als dat goed kan; per provincie blijft minstens de helft staan
    const free = [], left = new Map(); for(const u of land) if(opFree(u) && u.hp >= 55) left.set(u.loc, (left.get(u.loc) || 0) + 1);
    const cnt = new Map(); for(const u of land) if(opFree(u) && u.hp >= 55){ const k = cnt.get(u.loc) || 0; if(k < Math.floor(left.get(u.loc)*0.6)){ free.push(u); cnt.set(u.loc, k + 1); } }
    const lost = new Set(); for(const p of S) for(const n of ADJ[p]) if(atWar(me, G.ctrl[n]) && (P[n].c === me || (G.lost || {})[n] > G.day - 60)) lost.add(n);
    for(const n of lost) opHit(me, n, free, 1.2, used, false);
    // gewonden een stap terug
    for(const p of S){ const l = (IDX[p] || []).filter(u => ARMYOF.get(u.id) === a && !u.att && !u.path.length); if(l.filter(u => u.hp >= 60).length < 2) continue; const b = ADJ[p].find(n => G.ctrl[n] === me && !SEA.has(ek(p, n)) && SUP[n] !== 0 && !ADJ[n].some(q => atWar(me, G.ctrl[q]))); if(b) for(const u of l) if(u.hp < 40 && opFree(u)){ u.path = [b]; u.prog = 0; } }
  }
  fillTo(me, land, want, 60, true, fire);
  a.sec = {}; for(const p of S) a.sec[p] = defHold(p, thr.get(p));
}
// de opdracht is net gegeven: meteen beginnen, niet pas morgen
function defGo(a){
  buildIdx(); if(a.plan.at) return defRun(a, armyU(a));
  const us = []; for(const b of G.armies) if(b.plan.k === 'def' && !b.plan.at) for(const u of armyU(b)) if(!(u.gst && dipGuest(u))) us.push(u);
  if(us.length) genRun(us, DEF_GEN); secAll();
}
const secMin = a => { let m = 3, q = null; for(const p in a.sec || {}) if(a.sec[p] < m){ m = a.sec[p]; q = p; } return [m, q]; };

/* ---- aanvallen: verzamelen, voorbereiden, gaan ---- */
const opFit = us => us.filter(u => u.t !== 'para');
// de weg naar het doel en de verzamelplaats opnieuw bepalen (o.why: waarom het nu niet kan)
function attWeg(a, fit){
  const me = G.player, o = a.plan, R = opRoute(me, o.goal, fit, o.rt); if(!R){ o.rt = null; o.A = []; o.at = 0; o.why = 'weg'; return null; }
  const T = R.path[0], S = opStage(me, T, fit); o.rt = R.path; o.A = S.A; o.why = SEA.has(ek(R.from, T)) && G.navy && navBlock(me, R.from, T) ? 'zee' : ''; return S;
}
// het doel is net gekozen of verzet: het leger gaat meteen op weg. De voorbereiding telt pas als er een dag voorbij is, dus op pauze doelen vergelijken kost niets en levert niets op
function attNu(a){
  const me = G.player, o = a.plan, us = armyU(a), fit = opFit(us); if(!fit.length){ o.why = us.length ? 'para' : ''; return; }
  const S = attWeg(a, fit); if(!S) return;
  if(o.st === 'go'){ if(atWar(me, G.ctrl[o.rt[0]])) return; o.pr = Math.min(o.pr || 0, 0.25); opLeeg(o); }   // midden in een aanval naar een land waar nog geen oorlog mee is: opnieuw verzamelen
  o.at = opGather(me, fit, S);
}
function attRun(a, us, all){
  const me = G.player, o = a.plan, own = G.ctrl[o.goal];
  if(own === me){ opWon(a); return; }
  if(friendly(me, own)){ planSet(a, {k:'def', at:null}); toast(a.nm + ': the target belongs to a friend, the army defends', '', 'plan' + a.id); return; }
  if(atWar(me, own)){ o.w = 1; o.e = own; }
  else if(o.w){ const g = o.goal, x = o.e; planSet(a, {k:'def', at:null}); if(own !== x) toast(a.nm + ': ' + plek(g) + ' now belongs to ' + cname(own) + '. The army defends', '', 'plan' + a.id); return; }   // de oorlog om dit doel is voorbij: niet eindeloos blijven voorbereiden (een plan van vóór een oorlog blijft wel staan)
  let fit = opFit(us); if(!fit.length){ o.why = 'para'; return; }
  if(all && fit.length >= 6) fit = homeGuard(a, fit);   // geen ander leger om het front te houden: een kwart blijft thuis
  if(o.st === 'go'){
    const r = opStep(o, fit); if(!r) return;
    if(r === 'win'){ opWon(a); return; }
    o.st = 'prep'; o.m = 0; o.bz = 0; o.pr = r === 'vast' ? 0.15 : 0.25; o.last = r;
    toast(a.nm + (r === 'vast' ? ': attack stalled. Prepare again, or choose another target' : r === 'weg' ? ': no route to the target any more' : ': the attack lost its momentum. The army gathers for the next push'), 'war', 'plan' + a.id);
    return;
  }
  const S = attWeg(a, fit); if(!S) return; const T = o.rt[0];
  if(o.pt && o.pt !== T) o.pr *= 0.75; o.pt = T;   // andere plek aan het front dan gisteren: een deel van de voorbereiding is weg
  o.at = opGather(me, fit, S); o.pr = Math.min(1, (o.pr || 0) + (o.at >= 0.25 ? o.at : 0) * opRate(a));
  if(!o.wait && !o.why && atWar(me, G.ctrl[T])){ if(o.pr >= 1) opGo(a); else if(o.at >= 0.6 && o.pr >= 0.15){ const q = opOdds(a); if(q && q.r >= OP_NU) opGo(a); } }   // grote overmacht: niet wachten
}
const opRate = a => OP_R * (1 + 0.1*(a.gen.sk - 1)) * (a.gen.tr === 'off' ? 1.2 : 1) * (1 + 0.1*resLv('doc'));
const opDays = a => { const o = a.plan, r = opRate(a) * Math.max(0.3, o.at || 0); return Math.ceil((1 - (o.pr || 0))/r); };
function homeGuard(a, fit){
  const me = G.player, A = new Set(a.plan.A || []), fr = owned(me).filter(p => !A.has(p) && ADJ[p].some(n => atWar(me, G.ctrl[n]))).map(p => [p, defThreat(p)]).filter(x => x[1] > 4).sort((x, y) => y[1] - x[1]).slice(0, 6);
  if(!fr.length) return fit;
  const k = Math.min(Math.floor(fit.length*0.25), fr.length*3), g = fit.slice().sort((x, y) => (x.t === 'inf' ? 0 : 1) - (y.t === 'inf' ? 0 : 1) || x.id - y.id).slice(0, k), W = new Map(fr);
  fillTo(me, g, shareOut(W, roomFor(me, g, fr.map(x => x[0])), g.length), 50); const gs = new Set(g); return fit.filter(u => !gs.has(u));
}
function opGo(a){   // de aanval begint: eerst de extra's die de speler erbij heeft gezet
  const me = G.player, n = nat(me), o = a.plan, T = o.rt[0];
  if(o.bz){ if(n.cp >= OP_BZCP){ n.cp -= OP_BZCP; o.bz = 2; } else o.bz = 0; }
  if(o.ro){ o.ro = 0; if(n.ro > 0 && ready(me, 'rocket') && validTarget(me, 'rocket', T)) doSpecial(me, 'rocket', T); }
  if(o.pa){ o.pa = 0; paraGo(a); }
  o.st = 'go'; o.m = 1; o.d = 0; o.sk = 0; o.pr0 = o.pr; o.pt = null;
  sfx('attack'); toast(a.nm + ' attacks: ' + plek(o.goal), 'good', 'plan' + a.id); opIndex();
}
// parachutisten: verrassen de verdedigers van het eerste doel, of pakken een lege provincie erachter
const paraOk = () => (UBY[G.player] || G.units.filter(u => u.c === G.player)).filter(u => u.t === 'para' && u.hp > 50 && !u.att && !u.path.length && (u.dropCd || 0) <= G.day);
function paraGo(a){
  buildIdx(); const o = a.plan, ps = paraOk(), T = o.rt[0], B = o.rt[1]; if(!ps.length) return;
  const back = B && atWar(G.player, G.ctrl[B]) && !defendersAt(B, G.player).length ? ps.find(u => canDrop(u, B)) : null; if(back) doDrop(back, B);
  for(const u of ps) if(u !== back && canDrop(u, T)) doDrop(u, T);
}
function opWon(a){
  const g = a.plan.goal; planSet(a, {k:'def', at:g}); a.mom = G.day + OP_MOM; genXp(a, 12); toast(a.nm + ': ' + plek(g) + ' reached! Choose the next target: the army is already half ready', 'good', 'goal' + a.id);
}
// r = verhouding bij de eerste provincie zoals het nu is · k = kans om het doel te halen als je nu gaat (of verder gaat), met wat er al staat · kv = met het hele leger en volle voorbereiding
function opOdds(a){
  const o = a.plan, T = o.rt && o.rt[0]; if(!T) return null;
  const us = opFit(armyU(a)).filter(u => u.hp >= 40), S = o.A || [], near = us.filter(u => S.includes(u.loc) || ADJ[u.loc].some(n => S.includes(n)));
  const L = near.length >= us.length*0.5 ? near : us; if(!L.length) return null;
  const bo = V => battleOdds(V.map(u => ({...u, path:[], loc:S.includes(u.loc) ? u.loc : S[0] || u.loc})), T);
  const b = bo(L), go = o.st === 'go', x = go ? 1 + opBonus(o) : 1, q = opRond(us, o.rt)/x, n = o.rt.length;
  // onderweg telt de vaart die er nog in zit: 10 dagen staat gelijk aan een aanval zonder voorbereiding, 24 aan een volledig voorbereide
  const pr = go ? clamp((o.m*opDuur(o) - OP_VAART[0])/OP_VAART[1], -0.7, 1.3) : o.pr || 0, bz = !go && o.bz, zee = opZee(S, o.rt);
  return {T, r:go ? b.r : b.r*(1 + OP_B*pr + (bz ? OP_BZ : 0)), k:opKans(b.r/x, q, n, pr, bz, zee), kv:go ? 0 : opKans(L.length < us.length ? bo(us).r : b.r, q, n, 1, bz, zee), n:b.n, tags:b.tags};
}

/* ---- offensieven van de vijand: aangekondigd, met een teller, en daarna uitgeput ---- */
const offSeen = o => G.day >= o.see;
const offAct = () => (G.off || []).filter(offSeen);
function offDay(){
  if(!stratOn()) return; G.off ||= []; const me = G.player;
  for(const o of G.off.slice()){
    const us = o.ids.map(unitById).filter(u => u && u.c === o.c);
    if(!alive(o.c) || !atWar(o.c, me) || G.ctrl[o.goal] !== me && G.ctrl[o.goal] !== o.c && !atWar(o.c, G.ctrl[o.goal])){ offEnd(o, 'stil'); continue; }
    if(G.ctrl[o.goal] === o.c){ offEnd(o, 'win'); continue; }
    if(us.length < 3){ offEnd(o, 'op'); continue; }
    if(o.st === 'prep'){
      const R = opRoute(o.c, o.goal, us, o.rt); if(!R || !atWar(o.c, G.ctrl[R.path[0]])){ offEnd(o, 'stil'); continue; }
      o.rt = R.path; const S = opStage(o.c, R.path[0], us); o.A = S.A; o.at = opGather(o.c, us, S); o.pr = Math.min(1, o.pr + o.at*OP_R*1.1);
      if(offSeen(o) && !o.told){ o.told = 1; toast(cname(o.c) + ' is preparing an offensive towards ' + plek(o.goal), 'war', 'off' + o.id); sfx('attack'); }
      if(G.day >= o.dgo && (o.pr >= 0.45 || G.day >= o.dgo + 6)){ if(o.pr < 0.2){ offEnd(o, 'stil'); continue; } o.st = 'go'; o.m = 1; o.d = 0; o.sk = 0; o.see = Math.min(o.see, G.day); toast(cname(o.c) + ' starts the offensive on ' + plek(o.goal), 'war', 'off' + o.id); sfx('attack'); }
    } else { const r = opStep(o, us); if(r) offEnd(o, r === 'win' ? 'win' : 'op'); }
  }
  if(G.diff && G.day % 3 === 0) for(const c of enemiesOf(me)) offPlan(c);
}
// de rest van het vijandelijke leger volgt zijn eigen legerleiding; wie bij een offensief hoort, blijft daarbij
function offRest(c){
  const o = G.off && G.off.length && stratOn() ? G.off.find(x => x.c === c) : null; if(!o) return aiArmy(c);
  const all = UBY[c] || [], ids = new Set(o.ids), rest = all.filter(u => !ids.has(u.id));
  try{ UFULL = {c, l:all}; UBY[c] = rest; GRP = new Set(rest.map(u => u.id)); aiArmy(c); } finally { UBY[c] = all; UFULL = null; GRP = null; }
}
function offEnd(o, why){
  const n = nat(o.c); G.off = G.off.filter(x => x !== o); n.offT = !atWar(o.c, G.player) ? null : G.day + Math.round((OFF_EVERY[G.diff] || 60) * rnd(0.85, 1.2) * (why === 'stil' ? 0.3 : 1));
  if(!offSeen(o)){ opIndex(); return; }
  if(why === 'win') toast(cname(o.c) + ' has reached ' + plek(o.goal), 'war', 'off' + o.id);
  else if(why === 'op'){   // gebroken: de verzamelplaats is twee weken verzwakt, het moment voor een tegenaanval
    const ps = (o.A || []).filter(p => G.ctrl[p] === o.c); for(const p of ps) (G.shock ||= {})[p] = Math.max((G.shock[p] || 0), G.day + 14);
    if(ps.length) (G.weak ||= []).push({c:o.c, ps, t:G.day + 14}); G.stats.held = (G.stats.held || 0) + 1; const cp = nat(G.player); cp.cp = Math.min(100, cp.cp + 10);
    if(!(G.cards || []).some(x => x.k === 'surr' && x.e === o.c)){ toast('Offensive of ' + cname(o.c) + ' broken! They are exhausted: −25% defence for 14 days', 'good', 'off' + o.id); sfx('capbig'); }   // legt het land net de wapens neer, dan is dat het nieuws
  }
  opIndex();
}
function offPlan(c){
  const me = G.player, n = nat(c), lv = G.diff; if(G.off.some(o => o.c === c)) return;
  if(n.offT == null){ n.offT = G.day + Math.round(rnd(14, 26)); return; }   // vers in oorlog: eerst op gang komen
  if(n.offT > G.day || (UCNT[c] || 0) < dvs(6)) return;
  const fr = new Set(); for(const p of owned(c)) for(const q of ADJ[p]) if(G.ctrl[q] === me && !(SEA.has(ek(p, q)) && (LONG.has(ek(p, q)) || G.navy && navBlock(c, p, q)))) fr.add(q);
  if(!fr.size){ n.offT = G.day + 12; return; }
  // doelen: steden en industrie tot drie stappen achter ons front, plus zwakke plekken aan het front zelf
  const hop = new Map([...fr].map(p => [p, 0])), q = [...fr]; for(let i = 0; i < q.length; i++){ const h = hop.get(q[i]); if(h < stap(3)) for(const y of ADJ[q[i]]) if(!hop.has(y) && G.ctrl[y] === me && !SEA.has(ek(q[i], y))){ hop.set(y, h + 1); q.push(y); } }
  const cand = q.map(p => [p, starOf(p)*2 + (CN[me].cap === p ? 2 : 0) + facN(p)*0.25 - hop.get(p)*0.9/FFAC + rnd(0, 1.2)]).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const pool = (UBY[c] || []).filter(u => u.hp >= 50 && !u.att && u.t !== 'para' && u.t !== 'aa'); if(pool.length < dvs(5)){ n.offT = G.day + 8; return; }
  const N = clamp(Math.round(pool.length*(0.3 + 0.08*lv)), dvs(4), dvs(10 + 3*lv)); let best = null, bs = -1e9;
  for(const [g, sc] of cand){
    const R = opRoute(c, g, null); if(!R || R.path.length > stap(5)) continue;
    const K = kompVan(c), kan = pool.filter(u => K.get(u.loc) === K.get(R.from)); if(kan.length < 4) continue; const S = opStage(c, R.path[0], kan); if(!S.A.length) continue; const at = P[S.A[0]].a, us = kan.sort((x, y) => Math.hypot(P[x.loc].a[0] - at[0], P[x.loc].a[1] - at[1]) - Math.hypot(P[y.loc].a[0] - at[0], P[y.loc].a[1] - at[1])).slice(0, N);
    let a = 0; for(const x of frontPick(us.map(u => [u, opPw(u, S.A[0], R.path[0]), 1]), widthOf(R.path[0]))) a += x[1]; const D0 = opDef(c, R.path[0]), r = D0.n ? a*(1 + (OP_AIB[lv] || 0))/D0.d : 3;
    if(r < 0.7) continue; const s = sc - R.cost*0.35 + Math.min(2, r); if(s > bs){ bs = s; best = {g, R, S, us}; }
  }
  if(!best){ n.offT = G.day + 9; return; }
  const near = best.R.path[0], sky = cover(me, near, 'fi') > cover(c, near, 'fi') ? 3 : 0, rad = 2*resLv('rad') + (radarAt(near) ? 4 : 0);   // verkenning: jagers, radaronderzoek en een radarpost geven eerder waarschuwing
  const o = {id:G.nid++, c, k:'att', goal:best.g, st:'prep', pr:0, m:0, rt:best.R.path, A:best.S.A, ids:best.us.map(u => u.id), d0:G.day, dgo:G.day + OFF_PREP, see:G.day + Math.max(0, OFF_PREP - (OFF_WARN[lv] || 8) - sky - rad)};
  G.off.push(o); opIndex();
}
const offLeft = o => o.st === 'go' ? 0 : Math.max(1, Math.ceil(o.dgo - G.day));
// hoe staat onze verdediging ervoor op de plek waar de klap valt? (>1 = houdt waarschijnlijk stand)
function offHold(o){
  const t = o.rt && o.rt[0]; if(!t || G.ctrl[t] !== G.player) return null; const us = o.ids.map(unitById).filter(Boolean); if(!us.length) return null;
  let a = 0; for(const x of frontPick(us.map(u => [u, opPw({...u, loc:(o.A || [])[0] || u.loc}, (o.A || [])[0] || u.loc, t), 1]), widthOf(t))) a += x[1]; a *= o.st === 'go' ? 1 : 1 + (OP_AIB[G.diff] || 0);
  const D0 = opDef(o.c, t); return a > 0 ? D0.d/a : null;
}
// een vijandelijk offensief: het dichtstbijzijnde leger dat niet aanvalt gaat erheen
const offAt = o => o.rt && G.ctrl[o.rt[0]] === G.player ? o.rt[0] : o.goal;   // daar klapt hun aanval op je linie
const offArm = o => { const t = offAt(o); return G.armies.filter(a => a.ids.length && a.plan.k === 'def' && a.plan.at === t); };   // legers die daar al voor gestuurd zijn
function offSend(o){
  const t = offAt(o), al = offArm(o); let best = null, bd = Infinity;
  for(const a of G.armies){ if(!a.ids.length || al.includes(a) || a.plan.k === 'att' && a.plan.st === 'go') continue; const us = armyU(a); if(!us.length || !kompUs(us)(t)) continue; const q = opAt(us), d = Math.hypot(q[0] - P[t].a[0], q[1] - P[t].a[1])*KM * (a.plan.k === 'att' ? 1.6 : 1) - a.ids.length*12; if(d < bd){ bd = d; best = a; } }
  if(!best) return null; planSet(best, {k:'def', at:t}); defGo(best); return best;
}

/* ---- waarschuwingen: stukken front waar niemand staat ---- */
function frontGaps(){
  const me = G.player, r = []; for(const p of owned(me)){ let en = 0; for(const n of ADJ[p]) if(atWar(me, G.ctrl[n]) && !LONG.has(ek(p, n)) && !(SEA.has(ek(p, n)) && G.navy && navBlock(G.ctrl[n], n, p))) en += (IDX[n] || []).length; if(en < 2) continue;
    if(!(IDX[p] || []).some(u => u.c === me || friendly(u.c, me)) && !(UBY[me] || []).some(u => uDest(u) === p)) r.push([p, en*starOf(p)]); }
  return r.sort((a, b) => b[1] - a[1]).map(x => x[0]);
}
