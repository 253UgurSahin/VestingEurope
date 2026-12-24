'use strict';
/* ================= oorlog overzee =================
   De kaart kent maar een paar zeeroutes per eiland (Samoa: alleen naar Hawaï). Vecht je met een land waar geen weg naartoe is, dan komt er een
   zeeroute bij vanaf jouw dichtstbijzijnde kust: G.zee = [[van, naar], ...]. Zo'n route is een gewone lange zeeroute (ADJ, SEA en LONG), dus lopen,
   landen en bevoorraden werken vanzelf. Na een verovering blijft hij, anders is het eiland afgesneden.
   De generaal stuurt zelf een landingsleger naar een zwakker land overzee: G.exp[land] = {goal, ids, st, ...}, een aanval zoals die van een leger (opStep, 13b). */
let ZEEX = [], ZEEXS = '';
const zeeIs = (a, b) => ZEEX.some(l => l[0] === a && l[1] === b || l[0] === b && l[1] === a);
function zeeZet(L){   // precies deze extra routes liggen er nu
  L = (Array.isArray(L) ? L : []).filter(l => Array.isArray(l) && hasK(P, l[0]) && hasK(P, l[1]) && l[0] !== l[1]).slice(0, 60); const s = MAPNAME + JSON.stringify(L);
  if(s === ZEEXS) return false; zeeWis(); ZEEXS = s; navZones();
  for(const [a, b] of L){ if(ADJ[a].includes(b)) continue; ADJ[a] = ADJ[a].concat(b); ADJ[b] = ADJ[b].concat(a); const k = ek(a, b), z = navNear(b); SEA.add(k); LONG.add(k); if(z >= 0) NZOF.set(k, z); ZEEX.push([a, b, MAPNAME]); }
  zeeVers(); return true;
}
function zeeWis(){ for(const [a, b, m] of ZEEX){ if(m !== MAPNAME) continue; ADJ[a] = ADJ[a].filter(q => q !== b); ADJ[b] = ADJ[b].filter(q => q !== a); const k = ek(a, b); SEA.delete(k); LONG.delete(k); NZOF.delete(k); } ZEEX = []; ZEEXS = ''; }
function zeeVers(){ SEAN_D = null; NBDAY = -1; KOMP.k = ''; PORTC.day = -1; if(G) computeSupply(true); overDirty = true; }
// kustprovincies van land c: waar al een zeeroute begint. Heeft een kustland er geen, dan zoeken we open zee vanaf zijn provincies
let KUST = {m:null, x:new Set(), z:new Map()};
function zeeKust(p){
  if(KUST.m !== DATA){ KUST = {m:DATA, x:new Set(), z:new Map()}; for(const r of ROUTES) if(SEA.has(ek(r[0], r[1]))) KUST.x.add(r[0]).add(r[1]); }
  return KUST.x.has(p);
}
function zeeOpen(p){   // twintig stappen rechtdoor over water?
  let v = KUST.z.get(p); if(v !== undefined) return v; v = false; const [x, y] = P[p].a, B = BBOX[p], r = Math.hypot(B[2] - B[0], B[3] - B[1])*.6 + 3, st = 80/KM;
  for(let i = 0; i < 16 && !v; i++){ const c = Math.cos(i*Math.PI/8), s = Math.sin(i*Math.PI/8); let ok = true; for(let k = 0; k < 20 && ok; k++){ const X = x + c*(r + k*st), Y = y + s*(r + k*st); if(X < 0 || Y < 0 || X > W || Y > H || isLand(X, Y, true)) ok = false; } v = ok; }
  KUST.z.set(p, v); return v;
}
function zeeHavens(l){ const h = l.filter(zeeKust); return h.length ? h : l.filter(zeeOpen); }
// naar welke landen moet er een weg zijn? Je vijanden, en waar je een aanval tegen voorbereidt
function zeeDoelen(){
  const me = G.player, s = new Set(enemiesOf(me)); if(G.just) s.add(G.just.c); const pr = prepOf(me); if(pr) s.add(pr); for(const a of G.armies || []) if(a.plan && a.plan.k === 'att' && a.plan.goal) s.add(G.ctrl[a.plan.goal]);
  s.delete(me); return [...s].filter(x => CN[x] && alive(x) && !friendly(me, x));
}
function zeeHoofd(){   // de provincies die vanaf je hoofdstad te bereiken zijn (of vanaf je grootste stuk land)
  const me = G.player, K = kompVan(me), own = owned(me); let k = K.get(CN[me].cap); if(G.ctrl[CN[me].cap] !== me){ const n = new Map(); for(const p of own) n.set(K.get(p), (n.get(K.get(p)) || 0) + 1); k = [...n].sort((a, b) => b[1] - a[1])[0]; k = k && k[0]; }
  return p => K.get(p) === k;
}
// hoe ver staan de dichtstbijzijnde tien divisies van elke haven? Inschepen doe je waar het leger al is
function zeeNabij(van){
  const us = (UBY[G.player] || []).map(u => P[u.loc].a), m = new Map(); for(const p of van){ const a = P[p].a, d = us.map(q => Math.hypot(q[0] - a[0], q[1] - a[1])).sort((x, y) => x - y).slice(0, 10); m.set(p, d.length ? d[d.length - 1] : 0); } return m;
}
function zeeDag(){
  if(!G || !alive(G.player)) return; const me = G.player, L0 = G.zee || [], doel = new Set(zeeDoelen());
  const L = L0.filter(([a, b]) => G.ctrl[a] === me && (G.ctrl[b] === me || doel.has(G.ctrl[b])));   // bezet, of nog steeds een doel
  zeeZet(L); let hoofd = zeeHoofd(), bij = 0;
  const nieuw = ps => {   // de kortste oversteek van ons hoofdland naar een van deze provincies
    const van = zeeHavens(owned(me).filter(hoofd)), naar = zeeHavens(ps); let b = null, bd = Infinity; const nabij = zeeNabij(van);
    for(const q of naar) for(const p of van){ const d = (dist(p, q)*.6 + nabij.get(p) + 400/KM) * (P[p].c === me ? 1 : 1.15) * (G.ctrl[q] === me ? 1 : 1 + .35*(IDX[q] || []).length);   // liever een strand waar weinig staat
      if(d < bd){ bd = d; b = [p, q]; } }
    if(b){ L.push(b); zeeZet(L); bij++; hoofd = zeeHoofd(); }
  };
  for(const x of doel) if(!owned(x).some(p => ADJ[p].some(n => hoofd(n) && dipBase(me, n, x)))) nieuw(owned(x));
  for(const [, b] of L0) if(G.ctrl[b] === me && !hoofd(b)) nieuw([b]);   // een veroverd eiland waarvan de haven thuis verloren ging
  G.zee = L; zeeZet(L); return bij;
}

// het strand met de minste verdedigers van land x, als dat duidelijk zwakker is dan t: daar komt een tweede route heen
function zeeAnders(x, t){
  const me = G.player, hoofd = zeeHoofd(), van = zeeHavens(owned(me).filter(hoofd)), nu = opDef(me, t).d; let b = null, bd = nu*.7;
  for(const q of zeeHavens(owned(x))){ if(ADJ[q].some(n => G.ctrl[n] === me)) continue; const d = opDef(me, q).d; if(d < bd){ bd = d; b = q; } } if(!b || !van.length) return false;
  const nb = zeeNabij(van), sc = y => dist(y, b)*.6 + nb.get(y), p = van.reduce((m, y) => sc(y) < sc(m) ? y : m); (G.zee ||= []).push([p, b]); return zeeZet(G.zee);
}

/* ---- landingen: de generaal stuurt zelf een leger naar een zwakker land dat alleen over zee te bereiken is ---- */
const EXP_OVER = 1.4;   // zoveel keer sterker dan zij moeten we zijn
// een klein land overzee: schepen en vliegtuigen van een veel groter land helpen de landing (gebruikt door seaMul en navDicht)
let OVMC = {d:-1, m:{}};
function overmacht(c, x){ if(!G || c !== G.player || !G.nations[x]) return 0; if(OVMC.d !== G.day || OVMC.g !== G) OVMC = {d:G.day, g:G, m:{}}; return OVMC.m[x] ??= clamp((armyPow(c)/Math.max(.1, armyPow(x)) - 1.5)/2.5, 0, 1); }   // 0 bij anderhalf keer zo sterk, 1 vanaf vier keer
const expLos = x => !owned(x).some(p => ADJ[p].some(n => !SEA.has(ek(p, n)) && dipBase(G.player, n, x)));   // geen landgrens met ons
const expWil = x => atWar(G.player, x) && expLos(x) && armyPow(G.player) >= EXP_OVER*armyPow(x);
let EXPS = new Set();   // wie er bij een landingsleger hoort
function expDoel(x, us){   // de stad met de meeste sterren die het makkelijkst te bereiken is
  let b = null, bs = -1e9; for(const p of owned(x).sort((p, q) => starOf(q) - starOf(p)).slice(0, 8)){ const R = opRoute(G.player, p, us, null); if(!R) continue; const s = 2*starOf(p) - R.cost*.5; if(s > bs){ bs = s; b = p; } } return b;
}
/* Zijn er veel meer divisies dan er aan het front passen, dan opent de generaal een tweede front: een landing op een zwak bewaakt strand van een vijand
   waar we ook over land tegen vechten (o.twee). Wie daarvoor in aanmerking komt: gezonde divisies die ver van het front stilstaan */
const expStil = vrij => { if(vrij.length < 30) return []; const me = G.player, nb = p => ADJ[p].some(n => atWar(me, G.ctrl[n])); return vrij.filter(u => opFree(u) && u.hp >= 70 && !nb(u.loc)); };
function expTwee(stil){
  const me = G.player; if(stil.length < 16 || G.day % 5) return []; const E = G.exp, nu = Object.keys(E).filter(x => E[x].twee).length; if(nu >= Math.min(3, stil.length/16)) return [];
  return enemiesOf(me).filter(x => !E[x] && !expWil(x) && armyPow(me) > EXP_OVER*armyPow(x) && G.day - (G.wars[wk(me, x)] || 0) > 12 && owned(x).length > 5 && expStrand(x)).sort((a, b) => armyPow(b) - armyPow(a)).slice(0, 1);
}
function expStrand(x){   // het zwakst bewaakte strand dat niet al aan ons gebied grenst, liefst bij een stad
  const me = G.player; let b = null, bs = Infinity; for(const p of zeeHavens(owned(x))){ if(ADJ[p].some(n => G.ctrl[n] === me && !SEA.has(ek(p, n)))) continue; const s = opDef(me, p).d - 12*starOf(p); if(s < bs){ bs = s; b = p; } }
  if(!b) return null; if(ADJ[b].some(n => G.ctrl[n] === me && !navDicht(me, n, b))) return b; const van = zeeHavens(owned(me).filter(zeeHoofd())); if(!van.length) return null;
  const nb = zeeNabij(van), sc = y => dist(y, b)*.6 + nb.get(y), p = van.reduce((m, y) => sc(y) < sc(m) ? y : m); (G.zee ||= []).push([p, b]); zeeZet(G.zee); return b;
}
// vrij: de divisies waar de generaal over gaat. Geeft terug wie hij voor het gewone front overhoudt
function expDag(vrij){
  const me = G.player, E = (G.exp ||= {}), stil = expStil(vrij); for(const x in E) if(!CN[x] || !alive(x) || !expWil(x) && !(E[x].twee && atWar(me, x) && G.day - E[x].d0 < 150)) delete E[x];
  const doel = enemiesOf(me).filter(expWil), twee = expTwee(stil), rest = enemiesOf(me).length - doel.length, mag = new Map(vrij.map(u => [u.id, u])), bezet = new Set();
  for(const x of doel) (E[x] ||= {c:me, k:'att', goal:null, st:'prep', pr:0, m:0, ids:[], n:0, d0:G.day});
  for(const x of twee) (E[x] ||= {c:me, k:'att', goal:null, st:'prep', pr:0, m:0, ids:[], n:0, d0:G.day, twee:1});
  for(const x in E){ E[x].ids = E[x].ids.filter(id => mag.has(id)); for(const id of E[x].ids) bezet.add(id); }
  let over = Math.floor(vrij.length*(rest ? .35 : .8)) - bezet.size;
  for(const x of doel.slice().sort((a, b) => armyPow(a) - armyPow(b)).concat(Object.keys(E).filter(x => E[x].twee && !doel.includes(x)))){
    const o = E[x]; let us = o.ids.map(id => mag.get(id)); if(!o.goal || G.ctrl[o.goal] !== x) o.goal = o.twee && !us.length ? expStrand(x) : expDoel(x, us.length ? us : null); if(!o.goal) continue;
    const R = opRoute(me, o.goal, us.length ? us : null, o.rt); if(!R) continue; const T = R.path[0], D0 = opDef(me, T), W0 = widthOf(T), haven = P[R.from].a;
    // hoeveel: genoeg voor een duidelijke overmacht, en wat erbij als een eerdere landing vastliep
    const pool = (o.twee ? stil : vrij).filter(u => !bezet.has(u.id) && opFree(u) && u.hp >= 60 && u.t !== 'art' && u.t !== 'aa' && u.t !== 'para').map(u => [u, (u.t === 'mar' ? 3 : 1)*opPw(u, R.from, T)/(1 + Math.hypot(P[u.loc].a[0] - haven[0], P[u.loc].a[1] - haven[1])*KM/800)]).sort((a, b) => b[1] - a[1]);
    const gem = us.concat(pool.slice(0, 6).map(q => q[0])), av = gem.length ? gem.reduce((s, u) => s + opPw(u, R.from, T), 0)/gem.length : 0; if(!av) continue;
    const wil = clamp(Math.ceil(D0.d*(1.7 + .5*o.n)/av) + 1, 3, W0 + 4); while(us.length < wil && over > 0 && pool.length){ const u = pool.shift()[0]; us.push(u); o.ids.push(u.id); bezet.add(u.id); over--; }
    if(us.length < 2) continue;
    if(o.st === 'go'){ const r = opStep(o, us); if(r === 'win') o.goal = null; else if(r){ o.st = 'prep'; o.t0 = G.day; if(r !== 'weg') o.n = Math.min(4, o.n + 1); } continue; }
    o.t0 ??= G.day; o.rt = R.path; const S = opStage(me, T, us); o.A = S.A; o.at = opGather(me, us, S); if(!S.A.length) continue;
    let a = 0; for(const q of frontPick(us.filter(u => S.A.includes(u.loc)).map(u => [u, opPw(u, u.loc, T), 1]), W0)) a += q[1];
    if(a && (a >= D0.d*1.5 || G.day - o.t0 > 25 && a >= D0.d*.8)){ o.st = 'go'; o.m = 1; o.d = 0; o.sk = 0; if(!o.told){ o.told = 1; toast(us.length + ' divisions are landing in ' + cname(x), 'good', 'exp' + x); } opStep(o, us); }
    else if(G.day - o.t0 > 30 && zeeAnders(x, T)){ o.t0 = G.day; o.goal = o.rt = null; o.n = Math.min(4, o.n + 1); }   // hier komen we er niet door: een ander strand proberen
  }
  EXPS = bezet; return {los:vrij.filter(u => !bezet.has(u.id)), alle:!rest && doel.length > 0, doel};
}
// de extra routes van de huidige oorlog als stippellijn op de kaart
function zeeTeken(ctx, u1){
  if(!ZEEX.length || !G) return; ctx.save(); ctx.lineWidth = 1.8*u1; ctx.setLineDash([3*u1, 6*u1]); ctx.strokeStyle = 'rgba(240,194,75,.75)'; ctx.beginPath();
  for(const [a, b] of ZEEX){ if(!atWar(G.player, G.ctrl[b])) continue; const p = toScreen(...P[a].a), q = toScreen(...P[b].a), dx = q[0] - p[0], dy = q[1] - p[1]; ctx.moveTo(p[0], p[1]); ctx.quadraticCurveTo((p[0] + q[0])/2 + dy*.12, (p[1] + q[1])/2 - Math.abs(dx)*.12, q[0], q[1]); }
  ctx.stroke(); ctx.restore();
}
