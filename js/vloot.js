'use strict';
/* ================= de vloot =================
   De zee is verdeeld in gebieden (europe-zee.json en world-zee.json, gemaakt met tools/zeegebieden.js). Schepen liggen in een gebied
   en varen naar een gebied ernaast. Wie een gebied beheerst (60% van de zeemacht van de landen die daar met elkaar in oorlog zijn):
   - houdt vijandelijke troepen tegen en landt zelf met minder straf, op elke vijandelijke kust aan dat gebied
   - blokkeert de fabrieken aan die kust en voorziet zijn eigen landingstroepen van aanvoer
   Zonder schepen op zee geldt alles zoals het zonder vloot was. */
const SHIP = {
  sub:{name:'Onderzeeboot',     pl:'onderzeeboten',     pp:110, days:4, pow:1,   strong:'slagschepen',      desc:'sterk tegen slagschepen; blokkeert ook zonder de zee te beheersen, op halve kracht'},
  dd: {name:'Torpedobootjager', pl:'torpedobootjagers', pp:150, days:3, pow:1.4, strong:'onderzeeboten',    desc:'sterk tegen onderzeeboten; het snelste schip'},
  bb: {name:'Slagschip',        pl:'slagschepen',       pp:340, days:5, pow:3.1, strong:'torpedobootjagers', desc:'sterk tegen torpedobootjagers; beschiet de kust: +10% per schip in gevechten aan zee, hoogstens +20%'}
};
const SKEYS = ['bb', 'dd', 'sub'];
const SHOT = {sub:{sub:.6, dd:.6, bb:1.8}, dd:{sub:1.8, dd:1, bb:.6}, bb:{sub:.6, dd:1.8, bb:1}};   // steen, papier, schaar
const SEA_WIN = 0.6, SEA_DMG = 5, BLOCK_MAX = 0.25;
for(const t in SHIP) ITEMS[t] = {name:SHIP[t].name, pp:SHIP[t].pp, kind:'sea'};
Object.assign(ROLE_TXT, {sub:'Blokkeert de vijand', dd:'Jaagt op onderzeeboten', bb:'Beheerst zee en kust'});

/* ---- wie ligt waar? Opnieuw geteld zodra er iets verandert (SEAV) ---- */
let ZIX = null, SEAV = 0, SST = {}, SSTK = null;
const seaTouch = () => { ZIX = null; SEAV++; };
const shipPow = w => SHIP[w.t].pow * w.hp/100 * meB(w.c);
function zoneIx(){
  if(ZIX && ZIX.s === G.sea && ZIX.l === G.sea.length) return ZIX;
  const z = {}, n = {};
  for(const w of G.sea){
    n[w.c] = (n[w.c] || 0) + 1; if(w.port) continue;   // in de haven: telt niet mee op zee
    const e = (z[w.z] ||= {})[w.c] ||= {p:0, n:0, sub:0, dd:0, bb:0}; e.p += shipPow(w); e.n++; e[w.t] += w.hp/100;
  }
  return ZIX = {s:G.sea, l:G.sea.length, z, n};
}
const seaCount = c => zoneIx().n[c] || 0;
// de krachten in gebied z, gezien vanuit land c: eigen kant (met wie dezelfde vijand bevecht) en vijanden
function seaBal(c, z){
  const e = zoneIx().z[z]; let me = 0, foe = 0; if(!e) return [0, 0];
  const ens = enemiesOf(c);
  for(const k in e){ if(k === c) me += e[k].p; else if(atWar(c, k)) foe += e[k].p; else if(ens.some(x => atWar(x, k))) me += e[k].p; }
  return [me, foe];
}
// 'me' = jouw kant beheerst het gebied, 'foe' = de vijand, 'mix' = betwist, '' = leeg of vrede
function seaSt(c, z){
  if(!enemiesOf(c).length) return '';
  if(!SSTK || SSTK.g !== G || SSTK.v !== SEAV || SSTK.w !== WARV || SSTK.n !== G.sea.length){ SST = {}; SSTK = {g:G, v:SEAV, w:WARV, n:G.sea.length}; }
  const k = c + ' ' + z; let r = SST[k]; if(r !== undefined) return r;
  const [me, foe] = seaBal(c, z), t = me + foe;
  return SST[k] = !t ? '' : me >= SEA_WIN*t ? 'me' : foe >= SEA_WIN*t ? 'foe' : 'mix';
}
// gebieden waar de vijand van c de baas is
function seaBlk(c){
  if(!enemiesOf(c).length) return NOZ;
  seaSt(c, ''); const k = '*' + c; let r = SST[k]; if(r) return r;
  r = new Set(); for(const z in zoneIx().z) if(seaSt(c, z) === 'foe') r.add(z);
  return SST[k] = r.size ? r : NOZ;
}
const NOZ = new Set();
const coastOf = p => COAST[p] || NOEN;
const ownCoast = (c, z) => (ZC[z] || NOEN).filter(p => G.ctrl[p] === c);
let CZC = {};   // per land, geldig tot er een provincie wisselt of een dag voorbij is
function coastZones(c){
  if(CZC.g !== G || CZC.v !== CTRLV || CZC.d !== G.day) CZC = {g:G, v:CTRLV, d:G.day, m:{}};
  let m = CZC.m[c]; if(m) return m;
  m = CZC.m[c] = {}; for(const p of owned(c)) for(const z of coastOf(p)) m[z] = (m[z] || 0) + 1 + (G.fac[p] || 0); return m;
}
// welke landen hebben een vloot, en hoe sterk? Voor de bouwplannen, opnieuw geteld als er iets verandert
let FPC = {};
function fleetPow(){
  if(FPC.g === G && FPC.v === SEAV && FPC.d === G.day && FPC.n === G.sea.length) return FPC.m; const m = {};
  for(const w of G.sea){ const e = m[w.c] ||= {p:0, sub:0}; e.p += shipPow(w); if(w.t === 'sub') e.sub++; }
  FPC = {g:G, v:SEAV, d:G.day, n:G.sea.length, m}; return m;
}
// thuishaven: het gebied met de meeste eigen kust en fabrieken, liefst niet onder de neus van de vijand
function homeZone(c){ const m = coastZones(c); let b = null, bs = -1; for(const z in m){ const s = m[z] * (seaSt(c, z) === 'foe' ? .3 : 1); if(s > bs){ bs = s; b = z; } } return b; }
// hoeveel schepen kan een land onderhouden? Alleen met eigen kust
function seaCap(c){ if(!owned(c).some(p => COAST[p])) return 0; return Math.max(1, Math.round((2 + facTot(c)*0.5) * (c === G.player ? (D().meCap || 1) : 1))); }

/* ---- oversteken ---- */
const seaStep = (a, b) => SEA.has(ek(a, b)) || !ADJ[a].includes(b);   // over een zeeroute, of een landing op een kust zonder route
const longStep = (a, b) => ADJ[a].includes(b) ? LONG.has(ek(a, b)) : distKm(a, b) > 500;
const stepZones = (a, b) => SROUTE[ek(a, b)] || coastOf(a).filter(z => coastOf(b).includes(z));
// mag c over deze grens? Over land altijd; over zee niet als de vijand dat water beheerst
function crossOk(c, a, b){ const blk = seaBlk(c); if(!blk.size) return true; const z = SROUTE[ek(a, b)]; return !z || !z.some(x => blk.has(x)); }
// landen (of overvaren) zonder zeeroute: van een eigen kust met aanvoer naar een kust aan hetzelfde gebied, als jij dat gebied beheerst
function landLink(c, a, b){
  if(a === b || G.ctrl[a] !== c || !COAST[a] || !COAST[b] || SUP[a] === 0 || !enemiesOf(c).length) return null;
  for(const z of COAST[a]) if(COAST[b].includes(z) && seaSt(c, z) === 'me') return z;
  return null;
}
const stepOk = (c, a, b) => ADJ[a].includes(b) ? crossOk(c, a, b) : !!landLink(c, a, b);
function seaLinks(c, a){
  if(G.ctrl[a] !== c || !COAST[a] || SUP[a] === 0 || !enemiesOf(c).length) return NOEN;
  let r = NOEN; for(const z of COAST[a]) if(seaSt(c, z) === 'me') r = r.concat(ZC[z].filter(q => q !== a && !ADJ[a].includes(q)));
  return r;
}
const hasLinks = c => enemiesOf(c).length > 0 && Object.keys(zoneIx().z).some(z => seaSt(c, z) === 'me');
const seaBonus = (c, a, b) => { const z = stepZones(a, b); return z.length && z.every(x => seaSt(c, x) === 'me') ? .2 : 0; };   // zeemacht dekt de oversteek
// kan een van beide landen op de kust van de ander landen? (dan is er toch een front)
const seaContact = (a, b) => Object.keys(zoneIx().z).some(z => (seaSt(a, z) === 'me' || seaSt(b, z) === 'me') && ownCoast(a, z).length && ownCoast(b, z).length);

/* ---- gevolgen aan land ---- */
// blokkade: welk deel van de fabrieken in p staat stil (hoogstens een kwart; onderzeeboten zonder zeemacht de helft daarvan)
function blockade(p){
  const c = G.ctrl[p], zs = COAST[p]; if(!zs || !enemiesOf(c).length) return 0;
  let r = 0; const ix = zoneIx().z;
  for(const z of zs){
    const e = ix[z]; if(!e) continue;
    if(seaSt(c, z) === 'foe') r = Math.max(r, BLOCK_MAX * Math.min(1, seaBal(c, z)[1] / 4));
    else { let s = 0; for(const k in e) if(atWar(c, k)) s += e[k].sub; r = Math.max(r, BLOCK_MAX/2 * Math.min(1, s / 4)); }
  }
  return r;
}
// slagschepen van c helpen in gevechten om kustprovincie p
function shore(c, p){
  const zs = COAST[p]; if(!zs) return 0; const ix = zoneIx().z; let r = 0;
  for(const z of zs){ const e = ix[z] && ix[z][c]; if(e && e.bb && seaSt(c, z) !== 'foe') r += .1*e.bb; }
  return Math.min(.2, r);
}

/* ---- schepen: bouwen, varen, vechten ---- */
function spawnShip(c, t, z, port){ const w = {id:G.nid++, c, t, z, path:[], prog:0, hp:100, port:!!port}; G.sea.push(w); seaTouch(); return w; }
const shipById = id => G.sea.find(w => w.id === id) || null;
// beginvloot: naar industrie en kust
function startFleet(c, own){
  const provs = CPROV[c], cs = provs.filter(p => COAST[p]).length, f = CN[c].f; if(!cs || f < 1.5) return;
  const n = clamp(Math.round((2 + f/FAB_ADD*0.5) * Math.sqrt(cs / provs.length) * 0.85), 1, 12), m = {};
  for(const p of provs) for(const z of coastOf(p)) m[z] = (m[z] || 0) + 1;
  const z = Object.keys(m).sort((a, b) => m[b] - m[a])[0], order = f >= 6 ? ['dd', 'bb', 'sub', 'dd', 'sub', 'bb'] : ['dd', 'sub', 'dd', 'sub', 'dd', 'sub'];
  for(let i = 0; i < n; i++) spawnShip(own, order[i % 6], z);
}
function zonePath(from, to){
  if(from === to) return []; const prev = {[from]:null}, q = [from];
  for(let i = 0; i < q.length; i++) for(const n in ZONES[q[i]].nb) if(!(n in prev)){ prev[n] = q[i]; if(n === to){ const path = []; let y = n; while(y !== from){ path.unshift(y); y = prev[y]; } return path; } q.push(n); }
  return null;
}
// vaar naar gebied z; hv = daar de haven in. Geeft false als het niet kan
function sail(w, z, hv){
  const path = zonePath(w.z, z); if(!path) return false;
  if(hv && !ownCoast(w.c, z).length) return false;
  if(path[0] !== w.path[0]) w.prog = 0;
  w.path = path; w.hv = hv ? 1 : 0; w.port = !!hv && !path.length; seaTouch(); return true;
}
function havenZone(w){   // dichtstbijzijnde gebied met eigen kust, liefst niet door de vijand beheerst
  let b = null, bs = 1e9; for(const z in coastZones(w.c)){ const p = zonePath(w.z, z); if(!p) continue; const s = p.length + (z !== w.z && seaSt(w.c, z) === 'foe' ? 3 : 0); if(s < bs){ bs = s; b = z; } }
  return b;
}
function seaTick(){
  if(!G.sea.length){ if(G.seaOn){ G.seaOn = 0; computeSupply(true); seaNews(); } return; }
  for(const w of G.sea){
    w.eng = false;
    if(w.path.length){ w.port = false; w.prog++; if(w.prog >= SHIP[w.t].days){ w.z = w.path.shift(); w.prog = 0; if(!w.path.length && w.hv && ownCoast(w.c, w.z).length) w.port = true; } }
    if(w.port && !ownCoast(w.c, w.z).length) w.port = false;   // de kust is verloren: naar buiten
  }
  const by = {}, dmg = new Map(); for(const w of G.sea) if(!w.port) (by[w.z] ||= []).push(w);
  for(const z in by) for(const a of by[z]){
    const E = by[z].filter(b => atWar(a.c, b.c)); if(!E.length) continue;
    a.eng = true;
    for(const b of E) dmg.set(b, (dmg.get(b) || 0) + shipPow(a) * SHOT[a.t][b.t] / E.length / SHIP[b.t].pow / meB(b.c) * SEA_DMG * rnd(.7, 1.3));
  }
  for(const [w, d] of dmg) w.hp -= d;
  for(const w of G.sea){
    if(w.hp <= 0){
      w.dead = true; const n = nat(w.c); n.ws = clamp(n.ws - .5*SHIP[w.t].pow, 0, 100); fxAt(ZONES[w.z].x, ZONES[w.z].y);
      const me = G.player; if(w.c === me){ G.stats.ships = (G.stats.ships || 0) + 1; UI.selSea.delete(w.id); toast(SHIP[w.t].name + ' gezonken: ' + ZONES[w.z].n, 'war', 'sunk'); } else if(atWar(me, w.c) && by[w.z].some(x => x.c === me)) toast(SHIP[w.t].name + ' van ' + cname(w.c) + ' tot zinken gebracht: ' + ZONES[w.z].n, 'good', 'sunk2');
    } else if(!w.eng && w.hp < 100 && (w.port || ownCoast(w.c, w.z).some(p => SUP[p] !== 0))) w.hp = Math.min(100, w.hp + (w.port ? 5 : 2.5));   // herstel aan eigen kust, in de haven sneller
  }
  if(G.sea.some(w => w.dead)) G.sea = G.sea.filter(w => !w.dead);
  seaTouch(); G.seaOn = 1;
  if(Object.keys(G.wars).length) computeSupply(true);   // een andere baas op zee: andere aanvoer over zee
  seaNews();
}
// melding als een zee van baas wisselt (alleen gebieden waar je kust of schepen hebt)
function seaNews(){
  const me = G.player, o = G.sst || {}, n = {}, mine = {...coastZones(me)}; let ch = false;
  for(const w of G.sea) if(w.c === me) mine[w.z] ||= 1;
  for(const z in ZONES){
    const s = seaSt(me, z); if(s) n[z] = s; if((o[z] || '') === s) continue; ch = true;
    if(!mine[z] || (G.seaT ||= {})[z] > G.day) continue;
    if(s === 'me' && zoneFoes(me, z)) toast('Je beheerst nu: ' + ZONES[z].n + '. Je troepen kunnen er landen en vijandelijke fabrieken aan die kust leveren minder', 'good', 'sea' + z);
    else if(s === 'foe') toast('De vijand beheerst nu: ' + ZONES[z].n + '. Oversteken kan er niet en je fabrieken aan die kust leveren minder', 'war', 'sea' + z);
    else continue;
    G.seaT[z] = G.day + 20;
  }
  G.sst = n; if(ch) baseDirty = true;
}
const zoneFoes = (c, z) => (ZC[z] || NOEN).some(p => atWar(c, G.ctrl[p]));   // ligt hier een vijandelijke kust?

/* ---- bevelen van de speler ---- */
const selShips = () => [...UI.selSea].map(shipById).filter(Boolean);
function orderSea(z){
  const ws = selShips(); let ok = 0; for(const w of ws){ w.man = true; if(sail(w, z)) ok++; }
  if(ok){ sfx('order'); const w = ws[0]; toast(w.path.length ? 'Vloot vaart naar: ' + ZONES[z].n + ' (' + w.path.length*SHIP[w.t].days + ' dagen)' : 'Vloot patrouilleert: ' + ZONES[z].n, 'good', 'vaar'); }
  else if(ws.length) toast('Over water is er geen route naar: ' + ZONES[z].n, 'war', 'bad');
  renderAll();
}
function orderPort(){
  let ok = 0; for(const w of selShips()){ const z = havenZone(w); if(z && sail(w, z, true)){ w.man = true; ok++; } }
  toast(ok ? 'Naar de haven: daar zijn schepen veilig en herstellen ze sneller, maar ze beheersen de zee niet' : 'Geen eigen haven bereikbaar', ok ? 'good' : 'war', 'vaar'); renderAll();
}
function selFleet(z, add){ const ids = G.sea.filter(w => w.c === G.player && w.z === z).map(w => w.id); if(!ids.length) return false; UI.sel = new Set(); UI.selAir = new Set(); UI.selSea = new Set(add ? [...UI.selSea, ...ids] : ids); UI.info = null; UI.zone = null; return true; }
// toets V: langs je vloten
function nextFleet(){
  const zs = [...new Set(G.sea.filter(w => w.c === G.player).map(w => w.z))].sort(), cur = selShips()[0]; if(!zs.length){ toast('Je hebt nog geen schepen. Bouw ze bij Productie, Marine', '', 'vaar'); return; }
  const z = zs[(cur ? zs.indexOf(cur.z) + 1 : 0) % zs.length]; selFleet(z); tweenView(ZONES[z].x, ZONES[z].y, V.k); renderAll();
}

/* ================= de generaal en de computerlanden ter zee ================= */
// hoeveel schepen wil een land? Genoeg voor de vijanden (in oorlog) of het sterkste andere land (in vrede) aan dezelfde zeeën
function seaGoal(c){
  const cap = seaCap(c); if(!cap) return null;
  const war = enemiesOf(c).length > 0, mine = Object.keys(coastZones(c)), F = fleetPow(); let foe = 0, fs = 0;
  for(const x of war ? enemiesOf(c) : Object.keys(F)){
    const e = F[x]; if(!e || x === c) continue; const m = coastZones(x), near = mine.some(z => m[z]);
    if(war){ const k = near ? 1 : .7; foe += k*e.p; fs += k*e.sub; } else if(near && e.p > foe){ foe = e.p; fs = e.sub; }
  }
  const f = facTot(c), n = clamp(Math.ceil(foe * (war ? 1.25 : 1) / 1.6), Math.min(cap, f >= 2 ? 2 : 1), cap);
  const bb = f >= 4 ? Math.max(n >= 4 ? 1 : 0, Math.floor(n*.3)) : 0, s = Math.floor((n - bb) * (fs > foe/2 ? .3 : .5));
  return {n, sea:{bb, dd:n - bb - s, sub:s}};
}
/* de vloot als één vuist: de belangrijkste zee die we aankunnen, wat over is naar de volgende. Te zwak: de haven in, tot er versterking is;
   onderzeeboten gaan dan alleen op pad waar geen torpedobootjagers varen. Gewonden herstellen in de haven. */
function aiSea(c){
  const all = G.sea.filter(w => w.c === c && !(c === G.player && w.man)); if(!all.length) return;
  if(!enemiesOf(c).length){ const h = homeZone(c); if(h) for(const w of all){ w.port = false; if(w.z !== h && !w.path.length) sail(w, h); } return; }
  const free = []; for(const w of all){ if(w.hp < 45 || (w.hv && w.hp < 85)){ if(!w.hv){ const z = havenZone(w); if(z) sail(w, z, true); } } else free.push(w); }
  if(!free.length) return;
  const ix = zoneIx().z, foeAt = {}; for(const w of G.sea) if(atWar(c, w.c)) foeAt[w.z] = (foeAt[w.z] || 0) + shipPow(w) * (w.port ? .5 : 1);
  const mine = coastZones(c), hops = {}, start = free[0].z; { const q = [start]; hops[start] = 0; for(let i = 0; i < q.length; i++) for(const n in ZONES[q[i]].nb) if(!(n in hops)){ hops[n] = hops[q[i]] + 1; q.push(n); } }
  const cand = [];
  for(const z in hops){
    if(hops[z] > (MAPNAME === 'world' ? 5 : 4)) continue;
    let v = 0; for(const p of ZC[z]){ const o = G.ctrl[p]; if(o === c) v += .5*(G.fac[p] || 0) + .2 + (foeAt[z] ? 1 : 0); else if(atWar(c, o)) v += (G.fac[p] || 0) + .4; }
    if(!v) continue; let f = foeAt[z] || 0; for(const n in ZONES[z].nb) f += .3*(foeAt[n] || 0);
    cand.push({z, f, v: v * (mine[z] && zoneFoes(c, z) ? 1.6 : 1) / (1 + .3*hops[z])});   // eigen kust én vijandelijke kust: hier kun je landen
  }
  cand.sort((a, b) => b.v - a.v);
  let left = free, first = null, k = 0;
  for(const q of cand){
    if(!left.length || k >= 3) break;
    const pow = left.reduce((s, w) => s + shipPow(w), 0), here = left.some(w => w.z === q.z && !w.port); if(pow < q.f * (here ? .8 : 1.1 + .1*hops[q.z])) continue;
    left = left.slice().sort((a, b) => (b.z === q.z) - (a.z === q.z) || (b.path.at(-1) === q.z) - (a.path.at(-1) === q.z) || SHIP[b.t].pow - SHIP[a.t].pow || a.id - b.id);
    let got = 0, i = 0; const need = 1.6*q.f + 2; while(i < left.length && got < need) got += shipPow(left[i++]);
    for(const w of left.slice(0, i)) if(w.path.at(-1) !== q.z && (w.z !== q.z || w.path.length || w.port)) sail(w, q.z);
    left = left.slice(i); first ||= q.z; k++;
  }
  if(first){ for(const w of left) if(w.path.at(-1) !== first && (w.z !== first || w.path.length || w.port)) sail(w, first); return; }
  // te zwak: onderzeeboten op rooftocht waar het kan, de rest de haven in
  const raid = cand.find(q => ZC[q.z].some(p => atWar(c, G.ctrl[p]) && G.fac[p]) && !Object.keys(ix[q.z] || {}).some(x => atWar(c, x) && ix[q.z][x].dd > .3));
  for(const w of left){ if(w.t === 'sub' && raid){ if(w.path.at(-1) !== raid.z && (w.z !== raid.z || w.port)) sail(w, raid.z); } else if(!w.hv){ const z = havenZone(w); if(z) sail(w, z, true); } }
}
// kusten waar de vijand kan landen: grote steden krijgen een wacht (gewichten zoals watchBorders)
function coastWatch(c, own, w){ const blk = seaBlk(c); if(blk.size) for(const p of own) if(STAR[p] >= 2 && !w.has(p) && coastOf(p).some(z => blk.has(z))) w.set(p, .3*STAR[p]); return w; }
/* landen: bij vijanden die over land (of een vrije zeeroute) niet te bereiken zijn. Eerst een groep verzamelen in de haven, dan in één keer over;
   een bruggenhoofd krijgt versterking zolang de zee van ons is. Geeft de divisies terug die hiervoor gereserveerd zijn. */
function aiLand(c, mine){
  const held = new Set(); for(const u of mine) if(u.zl > G.day) held.add(u);
  const Z = Object.keys(zoneIx().z).filter(z => seaSt(c, z) === 'me' && zoneFoes(c, z) && ownCoast(c, z).some(p => SUP[p] !== 0)); if(!Z.length){ for(const u of held) u.zl = 0; return NOZ; }
  const own = owned(c), cap = G.ctrl[CN[c].cap] === c ? CN[c].cap : own.slice().sort((a, b) => (G.fac[b] || 0) - (G.fac[a] || 0))[0];
  const home = new Set([cap]), q = [cap]; for(let i = 0; i < q.length; i++) for(const n of ADJ[q[i]]) if(!home.has(n) && G.ctrl[n] === c && crossOk(c, q[i], n)){ home.add(n); q.push(n); }
  const contact = new Set(), front = new Set(); for(const p of own) for(const n of ADJ[p]) if(atWar(c, G.ctrl[n]) && crossOk(c, p, n)){ front.add(p); if(home.has(p)) contact.add(G.ctrl[n]); }
  let budget = Math.round(mine.length * (contact.size ? .2 : .55)) - mine.filter(u => held.has(u) || !home.has(u.loc)).length;   // wie al overzee is, telt mee: thuis blijft altijd een leger
  const free = mine.filter(u => !held.has(u) && !u.att && !u.path.length && u.hp >= 65 && u.t !== 'para' && home.has(u.loc) && !(front.has(u.loc) && contact.size)).sort((a, b) => frOf(b).mar - frOf(a).mar || b.hp - a.hp);
  const send = (u, port, to) => { const path = u.loc === port ? [] : findPath(c, u.loc, port, false); if(!path) return false; if(to) path.push(to); u.path = path; u.prog = 0; u.zl = G.day + 25; held.add(u); budget--; return true; };
  const ports = z => ownCoast(c, z).filter(p => home.has(p) && SUP[p] !== 0), dst = stackAt(c);
  const nearest = (ps, t) => ps.slice().sort((a, b) => dist(a, t) - dist(b, t))[0];
  // 1) bruggenhoofden versterken
  const heads = own.filter(p => !home.has(p) && front.has(p) && coastOf(p).some(z => Z.includes(z)));
  for(const b of heads){
    const z = coastOf(b).find(x => Z.includes(x)), ps = ports(z); if(!ps.length) continue; let room = Math.floor(supCap(b, c)*FRONT_MUL) - (dst[b] || 0);
    while(room > 0 && budget > 0 && free.length){ const u = free.shift(); if(send(u, nearest(ps, u.loc), b)) room--; }
  }
  if(c === G.player && genCfg().mode === 'def') return held;
  // 2) een nieuwe landing: de beste kust van een vijand waar we nog geen front mee hebben
  const busy = new Set(); for(const p of heads) for(const n of ADJ[p]) if(atWar(c, G.ctrl[n])) busy.add(G.ctrl[n]);
  // alleen tegen wie we aankunnen: het hele leger telt, want na de landing komt de rest eropaf. Vecht hij al elders, dan mag het met minder
  const able = {}, my = armyPow(c), can = e => able[e] ??= my >= armyPow(e) * (enemiesOf(e).some(x => x !== c && neighbors(e).includes(x)) ? .55 : .9);
  let best = null, bs = 0;
  for(const z of Z){ const ps = ports(z); if(!ps.length) continue;
    for(const t of ZC[z]){ const e = G.ctrl[t]; if(!atWar(c, e) || contact.has(e) || busy.has(e) || !can(e)) continue;
      const ds = defendersAt(t), d = ds.reduce((s, v) => s + defPlain(v, t), 0) * (1 + shore(e, t)); let r = 0; for(const n of ADJ[t]) if(G.ctrl[n] === e && !SEA.has(ek(t, n))) for(const v of defendersAt(n)) r += atkPlain(v);
      const s = (STAR[t] + .3*(G.fac[t] || 0)) * (TER[t] === 'm' ? .6 : 1) / (1 + d/12 + r/20) * (c === G.player && genCfg().focus === e ? 3 : 1); if(s > bs){ bs = s; best = {z, t, d, r, ps}; } } }
  if(!best) return held;
  const {z, t, d, r, ps} = best, at = new Set(ps);
  const ready = mine.filter(u => at.has(u.loc) && !u.att && !u.path.length && u.hp >= 60 && u.t !== 'para' && landLink(c, u.loc, t)).map(u => [u, atkPlain(u) * seaMul(u, u.loc, t) * atkMods(u, u.loc, t) * (1 + shore(c, t))]).sort((a, b) => b[1] - a[1]).slice(0, widthOf(t) + 2);
  const A = ready.reduce((s, x) => s + x[1], 0), H = ready.reduce((s, x) => s + defPlain(x[0], t)*.8, 0), need = 1.35*d;
  if(ready.length >= 3 && A >= need && H*1.6 >= r){
    const g = G.nid++; for(const [u] of ready){ if(d) u.att = t; else u.path = [t]; u.prog = 0; u.g = g; u.zl = G.day + 25; held.add(u); }
    if(c === G.player) toast('Generaal: ' + ready.length + ' divisies steken over naar ' + P[t].n, 'good', 'landing'); else if(G.ctrl[t] === G.player) toast(cname(c) + ' landt bij ' + P[t].n + '!', 'war', 'landing');
    return held;
  }
  // nog niet genoeg: verzamelen in de haven het dichtst bij het doel, tot die vol zit; dan de volgende
  const one = Math.max(.5, A / Math.max(1, ready.length) || 4), want = clamp(Math.ceil(Math.max(need / one, r / 12, 4)) + 1, 4, widthOf(t) + 2); let miss = want - ready.length;
  for(const u of held) if(u.path.length && at.has(u.path.at(-1))) miss--;
  for(const p of ps.slice().sort((a, b) => dist(a, t) - dist(b, t)).slice(0, 4)){
    let room = Math.floor(supCap(p, c)) - (dst[p] || 0); while(room > 0 && miss > 0 && budget > 0 && free.length){ const u = free.shift(); if(at.has(u.loc)) { u.zl = G.day + 25; held.add(u); budget--; continue; } if(send(u, p)){ room--; miss--; } }
  }
  return held;
}
/* ---- vooruitblik: hoe staat het op zee als je land t nu aanvalt? Telt de hele vloten, want die varen naar elkaar toe ---- */
function seaForecast(t, help, hot){
  const me = G.player, a = coastZones(me), b = coastZones(t), sh = Object.keys(a).filter(z => b[z]).sort((x, y) => a[y] + b[y] - a[x] - b[x]); if(!Object.keys(b).length) return null;
  const s = cs => G.sea.reduce((v, w) => v + (cs.includes(w.c) ? shipPow(w) : 0), 0), mine = s([me, ...help]), foe = s([t, ...hot]), tot = mine + foe; if(!tot && !sh.length) return null;
  return {z:sh[0] || null, n:sh.length, mine, foe, st: !tot ? '' : mine >= SEA_WIN*tot ? 'me' : foe >= SEA_WIN*tot ? 'foe' : 'mix', cross: owned(me).some(p => ADJ[p].some(n => G.ctrl[n] === t && SEA.has(ek(p, n)))), land: owned(me).some(p => ADJ[p].some(n => G.ctrl[n] === t && !SEA.has(ek(p, n))))};
}

/* ================= op de kaart ================= */
const POWF = v => NF.format(Math.round(v*10)/10);
// wie is hier de baas? Voor de naam op zee, de tooltip en het paneel
function zoneTxt(z){
  const me = G.player, s = seaSt(me, z), [a, b] = seaBal(me, z);
  if(!s) return null;
  let top = null, tp = 0; const e = zoneIx().z[z] || {}; for(const k in e) if(atWar(me, k) && e[k].p > tp){ tp = e[k].p; top = k; }
  return s === 'me' ? {cls:'good', t:'jij beheerst: ' + POWF(a) + ' tegen ' + POWF(b)} : s === 'foe' ? {cls:'bad', t:cname(top) + ' beheerst: ' + POWF(b) + ' tegen ' + POWF(a)} : {cls:'', t:'betwist: ' + POWF(a) + ' tegen ' + POWF(b)};
}
function zoneAt(clientX, clientY){
  if(!DATA) return null; const [x, y] = toMap(clientX, clientY);
  if(hitCtx.isPointInPath(BACK, x, y, 'evenodd')) return null;
  for(const z in ZONES) if(hitCtx.isPointInPath(ZONES[z].path ||= new Path2D(ZONES[z].d), x, y, 'evenodd')) return z;
  return null;
}
// in de kaartbuffer, vóór het land: kleur van de baas (alleen in oorlog) en de grenzen tussen gebieden
function drawSeaBase(ctx, px){
  const war = G && enemiesOf(G.player).length;
  ctx.save(); ctx.beginPath(); ctx.rect(3, 3, W - 6, H - 6); ctx.clip();   // geen stippellijn langs de rand van de kaart
  ctx.lineWidth = .8*px; ctx.setLineDash([3*px, 4*px]); ctx.strokeStyle = 'rgba(140,185,220,.2)';
  for(const id in ZONES){ const z = ZONES[id], q = z.path ||= new Path2D(z.d), s = war ? seaSt(G.player, id) : '';
    if(s === 'me' || s === 'foe'){ ctx.fillStyle = s === 'me' ? 'rgba(80,190,100,.2)' : 'rgba(224,66,44,.19)'; ctx.fill(q, 'evenodd'); }
    ctx.stroke(q); }
  ctx.restore();
}
function drawSeaNames(ctx, bw, bh){
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const u = REM/16;
  for(const id in ZONES){ const z = ZONES[id], b = z.box ||= bboxOf(z.d), w = (b[2] - b[0]) / V.k; if(w < 170*u) continue;
    const x = (z.x - V.cx)/V.k + bw/2, y = (z.y - V.cy)/V.k + bh/2, fs = clamp(w/22, 9.5, 15)*u; if(x < -90 || y < -30 || x > bw + 90 || y > bh + 30) continue;
    const t = G ? zoneTxt(id) : null, line = (s, yy, f, c) => { ctx.font = f + 'px ' + FONT_UI; ctx.lineWidth = 3*u; ctx.strokeStyle = 'rgba(6,12,17,.75)'; ctx.strokeText(s, x, yy); ctx.fillStyle = c; ctx.fillText(s, x, yy); };
    line(z.n.toUpperCase(), y - 30*u, '600 ' + fs.toFixed(1), 'rgba(158,192,218,.72)');
    if(t) line(t.t, y - 30*u + fs*1.1, '600 ' + (fs*.9).toFixed(1), t.cls === 'good' ? '#A6EC9B' : t.cls ? '#FFA391' : '#E8C98E'); }
}
// punt op een vaarroute, f van 0 tot 1 (null in de lijst = sprong over de rand van de kaart)
function laneAt(l, f){
  let L = l.L; if(!L){ L = [0]; for(let i = 1; i < l.length; i++) L.push(L[i-1] + (l[i] && l[i-1] ? Math.hypot(l[i][0] - l[i-1][0], l[i][1] - l[i-1][1]) : 0)); l.L = L; }
  const d = f*L[L.length-1]; let i = 1; while(i < l.length - 1 && (L[i] < d || !l[i] || !l[i-1])) i++;
  const a = l[i-1] || l[i], b = l[i] || a, t = L[i] > L[i-1] ? clamp((d - L[i-1])/(L[i] - L[i-1]), 0, 1) : 1; return [a[0] + (b[0] - a[0])*t, a[1] + (b[1] - a[1])*t, b[0] < a[0]];
}
let SGROUPS = {};
function seaGroups(){
  const me = G.player, g = {};
  for(const w of G.sea){
    if(w.c !== me && !atWar(me, w.c)) continue;
    if(w.port && w.c !== me) continue;
    const nx = w.path[0], key = w.c + ':' + w.z + (nx ? '>' + nx + SHIP[w.t].days + w.prog : w.port ? '#' : ''), q = g[key] ||= {key, c:w.c, z:w.z, nx, port:w.port, n:0, hp:0, ty:{}, ids:[], sel:false, s:w};
    q.n++; q.hp += w.hp; q.ty[w.t] = (q.ty[w.t] || 0) + 1; q.ids.push(w.id); if(w.eng) q.eng = true; if(UI.selSea.has(w.id)) q.sel = true;
  }
  const slot = {};
  for(const q of Object.values(g).sort((a, b) => (b.c === me) - (a.c === me))){
    const z = ZONES[q.z]; q.types = SKEYS.filter(t => q.ty[t]); q.w = 8 + 29*q.types.length + (q.port ? 13 : 0);
    if(q.nx){ [q.x, q.y] = laneAt(z.nb[q.nx], Math.min(1, (q.s.prog + G.frac) / SHIP[q.s.t].days)); q.dy = 0; }
    else if(q.port){ const p = ownCoast(q.c, q.z).sort((a, b) => (G.fac[b] || 0) - (G.fac[a] || 0))[0], l = p && HAV[p] && HAV[p][q.z]; [q.x, q.y] = l ? l[l.length-1] : [z.x, z.y]; q.dy = 0; }
    else { const k = slot[q.z] = (slot[q.z] || 0) + 1; q.x = z.x; q.y = z.y; q.dy = 6 + (k - 1)*28; }
  }
  return g;
}
function drawFleets(ctx, place, overlap, u1, onScreen){
  const me = G.player; SGROUPS = seaGroups(); const L = Object.values(SGROUPS).sort((a, b) => a.sel - b.sel);
  // geselecteerd: waar kun je heen, en de koers
  const sel = selShips();
  if(sel.length){
    const line = l => { ctx.beginPath(); let pen = false; for(const q of l){ if(!q){ pen = false; continue; } const s = toScreen(q[0], q[1]); pen ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]); pen = true; } ctx.stroke(); };
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; const z0 = sel[0].z;
    ctx.strokeStyle = 'rgba(190,220,240,.45)'; ctx.lineWidth = 1.4; ctx.setLineDash([2, 6]);
    for(const n in ZONES[z0].nb){ line(ZONES[z0].nb[n]); const [x, y] = toScreen(ZONES[n].x, ZONES[n].y); ctx.setLineDash([]); ctx.beginPath(); ctx.arc(x, y, 6*u1, 0, 7); ctx.stroke(); ctx.setLineDash([2, 6]); }
    ctx.setLineDash([9, 4]); ctx.strokeStyle = shade(colorOf(me), .5); ctx.lineWidth = 2.6;
    if(sel[0].path.length){ let a = z0; for(const n of sel[0].path){ line(ZONES[a].nb[n]); a = n; } const [x, y] = toScreen(ZONES[a].x, ZONES[a].y); ctx.setLineDash([]); ctx.beginPath(); ctx.arc(x, y, 7*u1, 0, 7); ctx.stroke(); }
    ctx.setLineDash([]);
  }
  for(const g of L){
    [g.sx, g.sy] = toScreen(g.x, g.y); g.sy += g.dy*u1; if(!onScreen(g.sx, g.sy, 80)) continue;
    for(let k = 0; k < 6; k++){ const h = overlap(g); if(!h) break; g.sy = h.sy + 26*u1; } place(g);
    const foe = g.c !== me, hp = g.hp/g.n, col = plateCol(g.c), x0 = -g.w/2;
    ctx.save(); ctx.translate(g.sx, g.sy); ctx.scale(u1, u1); if(g.port && !g.sel) ctx.globalAlpha = .8;
    rrect(ctx, x0 - .5, -10, g.w + 1, 23, 11.5); ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.fill();
    rrect(ctx, x0, -11, g.w, 22, 11); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = g.sel ? 2.4 : foe ? 1.8 : 1.2; ctx.strokeStyle = g.sel ? '#fff' : foe ? '#E0533D' : 'rgba(190,220,240,.75)'; ctx.stroke();
    ctx.font = '700 12.5px ' + FONT_UI; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; let x = x0 + 5;
    if(g.port){ drawSil(ctx, 'mar', x + 6, 0, 13, col); x += 13; }
    for(const t of g.types){ drawSil(ctx, t, x + 9, 0, 18, col); ctx.fillStyle = '#fff'; ctx.fillText(String(g.ty[t]), x + 19.5, 1); x += 29; }
    if(hp < 97){ rrect(ctx, x0 + 8, 12.5, g.w - 16, 3, 1.5); ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fill(); rrect(ctx, x0 + 8, 12.5, (g.w - 16)*hp/100, 3, 1.5); ctx.fillStyle = hpCol(hp); ctx.fill(); }
    if(g.eng){ ctx.beginPath(); ctx.arc(x0 + g.w, -9, 6.5, 0, 7); ctx.fillStyle = '#10171D'; ctx.fill(); ctx.strokeStyle = '#E3A23C'; ctx.lineWidth = 1.2; ctx.stroke(); drawSil(ctx, 'oorlog', x0 + g.w, -9, 9, '#10171D'); }
    ctx.restore(); ctx.textAlign = 'center';
    HITS.push({kind:'sea', key:g.key, x0:g.sx - (g.w/2 + 4)*u1, x1:g.sx + (g.w/2 + 4)*u1, y0:g.sy - 15*u1, y1:g.sy + 16*u1});
  }
}
// van dichtbij: een steiger bij elke haven (in de kaartbuffer)
function drawPiers(at, vis){
  for(const p of vis){ const h = HAV[p]; if(!h) continue; const z = COAST[p][0], l = h[z]; if(!l) continue; const e = l[l.length-1], c = lifeOf(p).city, a = Math.atan2(c[1] - e[1], c[0] - e[0]);
    at(e[0], e[1], lifeZ(V.k), ctx => { ctx.rotate(a); ctx.strokeStyle = 'rgba(12,16,18,.8)'; ctx.lineWidth = 4.4; ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(10, 0); ctx.moveTo(-2, -5); ctx.lineTo(-2, 5); ctx.stroke(); ctx.strokeStyle = '#A98B62'; ctx.lineWidth = 2.6; ctx.stroke(); }); }
}
// en de schepen zelf: ze varen tussen het midden van hun gebied en de havens, of liggen aan de steiger
function drawShips(ctx, z, onScreen){
  const ix = {};
  for(const w of G.sea){
    let x, y, left = false;
    if(w.path.length) [x, y, left] = laneAt(ZONES[w.z].nb[w.path[0]], Math.min(1, (w.prog + G.frac)/SHIP[w.t].days));
    else {
      let hs = ownCoast(w.c, w.z); if(!hs.length) hs = ZC[w.z]; hs = hs.filter(p => HAV[p] && HAV[p][w.z]); if(!hs.length) continue;
      const i = ix[w.c + w.z] = (ix[w.c + w.z] ?? -1) + 1, l = HAV[hs[(i*3 + w.id) % hs.length]][w.z];
      if(w.port){ [x, y] = l[l.length-1]; x += (i % 3 - 1)*5/KM; }
      else { laneAt(l, 0); const f = (LT*9/KM/Math.max(1, l.L[l.L.length-1]) + (w.id % 17)/8.5) % 2; [x, y, left] = laneAt(l, f > 1 ? 2 - f : f); if(f > 1) left = !left; }
    }
    const [sx, sy] = toScreen(x, y); if(!onScreen(sx, sy, 40)) continue;
    const s = (w.t === 'bb' ? 34 : w.t === 'dd' ? 27 : 23)*z, dir = left ? -1 : 1;
    ctx.strokeStyle = 'rgba(214,232,244,.5)'; ctx.lineWidth = 1.3*z; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(sx - dir*s*.46, sy + 2*z); ctx.lineTo(sx + dir*s*.4, sy + 2*z);
    if(!w.port){ ctx.moveTo(sx - dir*s*.52, sy + 4.4*z); ctx.lineTo(sx - dir*s*.95, sy + 5*z); } ctx.stroke();
    const q = silPath(w.t); ctx.save(); ctx.translate(sx, sy); ctx.scale(dir*s/24, s/24); ctx.translate(-12, -16.5); ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(8,12,15,.85)'; ctx.lineWidth = 2.4; ctx.stroke(q.p); ctx.fillStyle = shade(colorOf(w.c), .5); ctx.fill(q.p); ctx.restore();
    if(w.eng && (LT*1.7 + w.id*.37) % 1 < .2){ ctx.fillStyle = '#FFD27A'; ctx.beginPath(); ctx.arc(sx + dir*s*.4, sy - s*.18, 2.4*z, 0, 7); ctx.fill(); }
  }
}
/* ---- panelen ---- */
const seaMark = z => { const t = zoneTxt(z); return t ? '<span class="' + (t.cls === 'good' ? 'okc' : t.cls ? 'warc' : 'mut') + '">' + esc(t.t) + '</span>' : ''; };
function fleetStripH(){
  const ws = selShips(), cnt = {}; for(const w of ws) cnt[w.t] = (cnt[w.t] || 0) + 1; const w = ws[0], z = ZONES[w.z], hp = Math.round(ws.reduce((s, x) => s + x.hp, 0)/ws.length), ty = SKEYS.filter(t => cnt[t]);
  let h = '<div class="sel"><span class="sb"><b>' + ws.length + (ws.length === 1 ? ' schip' : ' schepen') + '</b>' + meter(hp, 100, hp > 60 ? 'ok' : hp > 30 ? 'warn' : 'hot') + '</span><span class="chips">'
    + ty.map(t => '<button class="uchip" data-act="st:' + t + '"' + (ty.length > 1 ? ' title="' + SHIP[t].name + ' uit de selectie halen"' : ' disabled title="' + SHIP[t].name + '"') + '>' + ic(t) + '<b>' + cnt[t] + '</b>' + (ty.length > 1 ? '<i>×</i>' : '') + '</button>').join('')
    + '<span class="chip2">' + ic('doel') + esc(z.n) + (w.path.length ? ' › ' + esc(ZONES[w.path.at(-1)].n) : w.port ? ' · in de haven' : '') + '</span>' + seaMark(w.z) + '</span>'
    + '<span class="hint2">' + (isTouch ? 'Tik een zeegebied of kies:' : 'Klik een zeegebied of kies:') + '</span></div><div class="acts">';
  const nb = Object.keys(z.nb); h += nb.slice(0, 6).map(n => '<button class="btn sm" data-act="sail:' + n + '">' + esc(ZONES[n].n) + '</button>').join('');
  if(!nb.length) h += '<span class="chip2">' + ic('info') + 'deze zee heeft geen uitweg</span>';
  if(havenZone(w)) h += '<button class="btn sm" data-act="' + (ws.every(x => x.port) ? 'sail:' + w.z : 'seaport') + '" title="In de haven is je vloot veilig en herstelt sneller, maar beheerst ze de zee niet">' + ic('mar') + (ws.every(x => x.port) ? 'Uitvaren' : 'Haven') + '</button>';
  if(nat(G.player).auto && genCfg().sea && ws.some(x => x.man)) h += '<button class="btn sm" data-act="seaai" title="Laat de auto-generaal deze schepen weer besturen">' + ic('gen') + 'Generaal</button>';
  return h + '<button class="btn sm pri" data-act="clear">' + ic('check') + 'Klaar</button></div>';
}
function zoneStripH(z){
  const e = zoneIx().z[z] || {}, me = G.player, cs = Object.keys(e).sort((a, b) => e[b].p - e[a].p), mine = G.sea.some(w => w.c === me && w.z === z);
  return '<div class="sel"><span class="sb"><b>' + esc(ZONES[z].n) + '</b>' + seaMark(z) + '</span><span class="chips">'
    + (cs.length ? cs.slice(0, 5).map(c => '<span class="chip2' + (atWar(me, c) ? ' hot' : '') + '" title="Zeemacht van ' + esc(cname(c)) + ': schepen, met tussen haakjes de kracht"><span class="cdot" style="background:' + colorOf(c) + '"></span>' + esc(cname(c)) + ' ' + e[c].n + ' (' + POWF(e[c].p) + ')</span>').join('') : '<span class="chip2">geen schepen op zee</span>') + '</span></div><div class="acts">'
    + (mine ? '<button class="btn sm pri" data-act="fleet:' + z + '">' + ic('dd') + 'Mijn vloot hier</button>' : '') + '<button class="btn sm ghost" data-act="clear" aria-label="Sluiten">×</button></div>';
}
// overzicht: elke zee waar je kust of schepen hebt
function seaListH(){
  const me = G.player, m = {...coastZones(me)}; for(const w of G.sea) if(w.c === me) m[w.z] ||= 0; const zs = Object.keys(m).sort((a, b) => m[b] - m[a]); if(!zs.length) return null;
  const cnt = {}; for(const w of G.sea) if(w.c === me) cnt[w.z] = (cnt[w.z] || 0) + 1;
  let lost = 0; for(const p of owned(me)) lost += blockade(p) * (G.fac[p] || 0) * yieldOf(p) * .6;
  return '<div class="blk">' + zs.slice(0, 8).map(z => '<button class="zrow" data-zone="' + z + '"><span class="wn">' + esc(ZONES[z].n) + '</span>' + (seaMark(z) || '<span class="mut">' + (enemiesOf(me).length ? 'leeg' : 'vrede') + '</span>') + '<span class="num" title="Jouw schepen hier">' + ic('dd') + (cnt[z] || 0) + '</span></button>').join('')
    + (lost >= .05 ? '<div class="empty bad">' + ic('agr') + '<span>Blokkade: −' + NF.format(lost) + ' productie per dag</span></div>' : '') + '<p class="help" style="margin:.4rem 0 0">Beheersen = 60% van de zeemacht. Dan kun je landen op elke vijandelijke kust aan die zee, en komt de vijand er niet over.</p></div>';
}
