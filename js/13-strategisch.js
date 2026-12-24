'use strict';
/* ================= strategische stand: legers met generaals, fronten en slagplannen ================= */
/* Zoals in Hearts of Iron: je divisies zitten in legers. Elk leger heeft een generaal (vaardigheid 1-5, één eigenschap, ervaring),
   een houding (aanval, evenwicht, verdediging), een front (het land waartegen het vecht of zich opstelt) en eventueel een slagplan:
   een doelprovincie waar de aanval naartoe gaat. De generaal-AI voert elk leger apart uit. Nieuwe divisies gaan naar het kleinste leger. */
let ARMYOF = new Map();
const GEN_NM = ['Ashford', 'Barlow', 'Beckett', 'Calloway', 'Carver', 'Cole', 'Drummond', 'Ellison', 'Fairfax', 'Falkner', 'Garrison', 'Hale', 'Harlan', 'Hawthorne', 'Holloway', 'Kincaid', 'Langford', 'Lockhart', 'Marlowe', 'Mercer', 'Merrick', 'Norwood', 'Pemberton', 'Prescott', 'Radcliffe', 'Ramsey', 'Redfern', 'Rowland', 'Sheridan', 'Stanton', 'Sterling', 'Thorne', 'Vance', 'Wakefield', 'Whitlock', 'Winslow', 'Murphy', 'Kelly', 'Walsh', 'Hughes', 'Grant', 'Sinclair'];
const GEN_TR = {off:['Offensive', '+10% attack', 'zwaard'], def:['Defender', '+10% defence', 'schild'], pan:['Armour leader', 'armour and motorised +12% attack', 'tank'], log:['Logistician', 'recovery +50%, less wear', 'prov'], ber:['Mountaineer', '+15% in mountains and hills', 'berg']};
const GEN_RK = ['Colonel', 'Major general', 'Lieutenant general', 'General', 'Field marshal'];
const ARMY_COL = ['#D6B35C', '#8FB0C8', '#C77B5A', '#9BBF6A', '#B48AC8', '#D0C08A', '#7FB8A8', '#C88A8A', '#6E8FD6', '#E39A4E', '#5FB0D8', '#E2809F'];
const stratOn = () => !!(G && G.armies);
// een generaal uit de lijst. Het toeval hangt af van de stand (G.gk telt mee), zodat samen spelen bij iedereen dezelfde oplevert.
// nieuw: een leger dat je zelf opricht begint op niveau 1 (anders kun je gratis legers oprichten tot er een goede bij zit)
const LEGERS_MAX = 12;   // zoveel legers passen in beeld; ook voor vloten
const rangNr = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');   // 1st, 2nd, 3rd, 11th
const mix = n => { n = Math.imul(n ^ n >>> 15, 0x2C1B3C6D); n = Math.imul(n ^ n >>> 12, 0x297A2D39); return (n ^ n >>> 15) >>> 0; };
function stratGen(nieuw){
  G.gk = (G.gk || 0) + 1; const used = new Set((G.armies || []).map(a => a.gen.nm)), pool = GEN_NM.filter(n => !used.has(n)), k = mix((G.aid || 0)*7919 + G.nid*31 + G.day*17 + G.gk*104729);
  const nm = pool.length ? pool[k % pool.length] : 'Reserve', tk = Object.keys(GEN_TR), r = (k >>> 8) % 6;
  return {nm, sk:nieuw || r < 3 ? 1 : r < 5 ? 2 : 3, tr:tk[(k >>> 12) % tk.length], xp:0};
}
function stratNewArmy(ids, nieuw){ G.aid = (G.aid || 0) + 1; return {id:NET.tmp || G.aid, nm:rangNr(G.aid) + ' Army', gen:stratGen(nieuw), ids:ids.slice(), plan:{k:G.legZelf ? 'zelf' : 'vrij'}, col:ARMY_COL.find(c => !(G.armies || []).some(a => a.col === c)) || ARMY_COL[(G.aid - 1) % ARMY_COL.length]}; }
function stratInit(){
  if(!G) return;
  cmdSane();
  const me = G.player;
  if(!G.armies.length){   // begin: twee legers, verdeeld van west naar oost
    const us = G.units.filter(u => u.c === me).sort((a, b) => P[a.loc].a[0] - P[b.loc].a[0]), h = Math.ceil(us.length / 2);
    G.armies.push(stratNewArmy(us.slice(0, h).map(u => u.id)));
    if(us.length >= 6) G.armies.push(stratNewArmy(us.slice(h).map(u => u.id)));
  }
  const n = nat(me); if(!n.auto){ n.auto = true; for(const u of G.units) if(u.c === me){ u.man = false; u.g = null; } }
  navInit(); resInit(); infraInit(); ecoInit(); G.off ||= [];
  if(!G.cmd0){ G.cmd0 = 1; genCfg().act = G.diff < 2; }   // op Moeilijk en Zwaar zet jij de speciale acties in (knop in het scherm Acties)
  stratSync(); opIndex();
}
function stratSync(){
  if(!G || !G.armies) return;
  const me = G.player, mineU = new Map(); for(const u of G.units) if(u.c === me) mineU.set(u.id, u);
  const seen = new Set();
  for(const a of G.armies) a.ids = a.ids.filter(id => { if(!mineU.has(id) || seen.has(id)) return false; seen.add(id); return true; });
  if(!G.armies.length) G.armies.push(stratNewArmy([]));
  for(const [id] of mineU) if(!seen.has(id)){ let m = G.armies[0]; for(const a of G.armies) if(a.ids.length < m.ids.length) m = a; m.ids.push(id); }
  ARMYOF = new Map(); for(const a of G.armies) for(const id of a.ids) ARMYOF.set(id, a);
  for(const a of G.armies) planClean(a);
}
// gevechtswaarde: vaardigheid +3% per niveau, eigenschap erbovenop
function genMul(u, att, p){
  const o = att && OPOF.size ? OPOF.get(u.id) : null; let m = o ? 1 + opBonus(o) : 1;   // een voorbereide aanval slaat harder toe (ook die van de vijand)
  const a = u.c === G.player ? ARMYOF.get(u.id) : null; if(!a) return m;
  const g = a.gen; m += 0.03 * g.sk + 0.03 * resLv('doc');
  if(att && g.tr === 'off') m += 0.1;
  if(!att && g.tr === 'def') m += 0.1;
  if(!att && a.plan && a.plan.k === 'def') m += OP_DEF;
  if(att && g.tr === 'pan' && (u.t === 'tank' || u.t === 'mot')) m += 0.12;
  if(g.tr === 'ber' && p && (TER[p] === 'm' || TER[p] === 'h')) m += 0.15;
  return m;
}
/* ---- marine, in elke speelstijl ----
   De zee is verdeeld in zeegebieden (zeeroutes die dicht bij elkaar liggen). Elk land heeft een vloot (torpedobootjagers, kruisers,
   slagschepen, onderzeeboten); jouw schepen zitten in vloten met een admiraal. Wie in een zeegebied sterker is (schepen plus vliegtuigen
   in de buurt), heeft overwicht: landingen en oversteken daar gaan beter (of slechter). Onderzeeboten vallen konvooien aan en kosten
   de vijand productie; torpedobootjagers beschermen ze. Zonder ingrijpen kiest elke admiraal zelf zijn zeegebied en taak. */
const NSHIP = {dd:['Destroyers', 14, 1, 'Fast and cheap; protects convoys against submarines'], cr:['Cruisers', 34, 2.5, 'Medium; the core of a fleet'], bb:['Battleships', 90, 6, 'Heavy and expensive; decides naval battles'], sub:['Submarines', 12, 1.5, 'Attacks convoys; costs the enemy production']};
const ADM_TR = {agr:['Aggressive', '+15% in naval battles', 'zwaard'], kon:['Convoy hunter', 'submarines +40%', 'sub'], esc:['Escort leader', 'convoy protection +60%', 'schild'], vuur:['Fire support', 'landings in his sea zone +8%', 'mar']};
const NMODE = {auto:['Auto', 'The admiral chooses the sea zone and task', 'gen'], sup:['Supremacy', 'Fights for the sea zone: covers landings and crossings', 'zwaard'], raid:['Convoys', 'Submarines attack enemy convoys', 'sub'], esc:['Escort', 'Protects your own convoys in all your sea zones', 'schild']};
const ADM_NM = ['Aldridge', 'Bancroft', 'Collins', 'Denham', 'Fletcher', 'Hargrave', 'Hastings', 'Kingsley', 'Lennox', 'Montague', 'Seymour', 'Whitmore'];
const NAV_MUL = {ru:0.7, tr:0.8, gb:3, gbr:3, usa:2.4, jpn:2.6, fr:1.5, fra:1.5, it:1.4, ita:1.4, de:0.7, deu:0.7, su:0.6, rus:0.6, nl:1.3, nld:1.3, es:0.9, esp:0.9};
// de namen van de zeeën, in de volgorde waarin navZones ze maakt. Verandert de kaart en klopt het aantal niet meer, dan heet een zee naar de landen eromheen
const ZEENM = {
  europe:'Norwegian Sea|English Channel|North Sea|Baltic Sea|Gulf of Finland|Tyrrhenian Sea|Irish Sea|Ionian Sea|Ligurian Sea|Aegean Sea|Dardanelles|Balearic Sea|Strait of Otranto|Adriatic Sea|Black Sea|Levantine Sea|Gulf of Bothnia|Eastern Black Sea|Sea of the Hebrides',
  world:'Cabinda Coast|Ionian Sea|Strait of Hormuz|Persian Gulf|Río de la Plata|Strait of Magellan|Bahama Sea|Sulu Sea|Gulf of Saint Lawrence|Lincoln Sea|Baffin Bay|Gulf of Tonkin|Taiwan Strait|Lake Constance|Chilean Coast|Ivory Coast|Gulf of Guinea|Venezuelan Coast|Mosquito Coast|Windward Passage|Yucatán Channel|Levantine Sea|Baltic Sea|Strait of Aden|Alboran Sea|Red Sea|Gulf of Finland|Gulf of Bothnia|Fiji Sea|English Channel|Ligurian Sea|Irish Sea|Eastern Black Sea|Senegal Coast|Aegean Sea|Guyana Coast|Flores Sea|Bali Strait|Sunda Strait|Molucca Sea|Strait of Malacca|Java Sea|Palk Strait|Shatt al-Arab|Tsushima Strait|Tsugaru Strait|Gulf of Martaban|Mauritanian Coast|Gulf of Fonseca|Cook Strait|Bay of Plenty|Gulf of Oman|Mindanao Sea|Visayan Sea|Bismarck Sea|Bougainville Sea|Sea of Azov|White Sea|Strait of Tartary|Bering Sea|Southern Red Sea|Solomon Sea|Gulf of Thailand|Trinidad Coast|Zanzibar Channel|Apalachee Bay|Vanuatu Sea|Samoa Sea|Angolan Coast|Northern Tasman Sea|Western Coral Sea|Tasman Sea|Southern Tasman Sea|Central Tasman Sea|Gulf of Papua|Torres Strait|Coral Sea|Timor Sea|Southern Ocean|Eastern Timor Sea|Arafura Sea|Bay of Bengal|Black Sea|Sargasso Sea|Gulf of Honduras|Brazilian Coast|Southern South China Sea|Oregon Coast|Labrador Sea|Luzon Strait|East China Sea|Yellow Sea|Paracel Islands|South China Sea|Spratly Islands|Peruvian Coast|Caribbean Sea|Gulf of Panama|Northern Mozambique Channel|Tanzanian Coast|Cape Verde Sea|Denmark Strait|Greenland Sea|Irminger Sea|Balearic Sea|Strait of Gibraltar|North Fiji Sea|Eastern Solomon Sea|New Caledonia Sea|Eastern Coral Sea|North Sea|Libyan Sea|Jamaica Sea|Indian Ocean off Broome|Andaman Sea|Eastern Indian Ocean|Makassar Strait|Western Java Sea|Arabian Sea|Sea of Japan|Philippine Sea|Northern Sea of Japan|Sea off Cambodia|Gulf of Sidra|Mascarene Sea|Mozambique Channel|Southern Mozambique Channel|Gulf of Mexico|Southern Bay of Bengal|Natal Coast|Norfolk Sea|Southern Norfolk Sea|Louisiade Sea|Northern Red Sea|Gulf of Aden|Bay of Campeche|Northwest Atlantic|Karimata Strait|Ceram Sea|Cape Verde Islands|Bass Strait|North Atlantic|South Atlantic|Pacific Ocean|Argentine Sea|Hudson Strait|Gulf of Maine|Bohai Sea|Guinean Coast|Gulf of California|Barents Sea|Eastern Pacific|Cenderawasih Bay'};
let NZ = null, NZ_MAP = null, NZOF = new Map(), NZNEAR = {}, ZP = null;
const shipPow = s => (s.dd || 0) * 1 + (s.cr || 0) * 2.5 + (s.bb || 0) * 6 + (s.sub || 0) * 1.5;
const shipN = s => (s.dd || 0) + (s.cr || 0) + (s.bb || 0) + (s.sub || 0);
function navZones(){
  if(NZ && NZ_MAP === MAPNAME) return NZ;
  NZ_MAP = MAPNAME; NZ = []; NZOF = new Map(); NZNEAR = {}; ZP = null;
  const R = 430 / KM;
  ROUTES.forEach((r, i) => {
    if(!SEA.has(ek(r[0], r[1]))) return;
    const mx = (r[2] + r[4]) / 2, my = (r[3] + r[5]) / 2;
    let z = null, bd = R; for(const q of NZ){ const d = Math.hypot(q.x - mx, q.y - my); if(d < bd){ bd = d; z = q; } }
    if(!z){ z = {id:NZ.length, x:mx, y:my, n:0, r:[], cs:{}, ps:new Set()}; NZ.push(z); }
    z.x = (z.x * z.n + mx) / (z.n + 1); z.y = (z.y * z.n + my) / (z.n + 1); z.n++; z.r.push(i);
    for(const p of [r[0], r[1]]){ z.ps.add(p); z.cs[P[p].c] = (z.cs[P[p].c] || 0) + 1; }
    NZOF.set(ek(r[0], r[1]), z.id);
  });
  const eigen = (ZEENM[MAPNAME] || '').split('|');
  for(const z of NZ) z.nm = eigen.length === NZ.length ? eigen[z.id] : 'Sea near ' + Object.entries(z.cs).sort((a, b) => b[1] - a[1]).slice(0, 2).map(e => CN[e[0]] ? cname(e[0]) : e[0]).join(' and ');
  return NZ;
}
// zeegebied het dichtst bij een provincie (voor vliegtuigen), binnen 650 km
function navNear(p){
  if(p in NZNEAR) return NZNEAR[p];
  const a = P[p].a; let best = -1, bd = 650 / KM; for(const z of navZones()){ const d = Math.hypot(z.x - a[0], z.y - a[1]); if(d < bd){ bd = d; best = z.id; } }
  return NZNEAR[p] = best;
}
const navCoast = c => navZones().filter(z => { for(const p of z.ps) if(G.ctrl[p] === c) return true; return false; });
// hoe sterk moet jouw vloot zijn? In vrede bijna zo sterk als de grootste vloot in jouw zeegebieden (verder weg telt half), binnen wat je land kan dragen.
// Vijanden, en landen waar je een oorlogsdoel of een aanvalsplan tegen hebt, tellen samen: daar wil je overwicht. {d:kracht, slag:is er zo'n land?}
function navDoel(){
  const me = G.player, mz = navCoast(me); if(!G.navy || !mz.length) return {d:0, slag:false};
  const tegen = new Set(enemiesOf(me)); if(G.just) tegen.add(G.just.c); if(prepOf(me)) tegen.add(prepOf(me)); if(stratOn()) for(const a of G.armies) if(a.plan && a.plan.k === 'att' && a.plan.goal) tegen.add(G.ctrl[a.plan.goal]);
  let samen = 0, buur = 0; for(const c in G.navy){ if(!alive(c)) continue; const s = shipPow(G.navy[c]); if(tegen.has(c)) samen += s; else if(!friendly(me, c)) buur = Math.max(buur, s*(mz.some(z => { for(const p of z.ps) if(G.ctrl[p] === c) return true; return false; }) ? 0.8 : 0.5)); }
  return {d:Math.max(Math.min(buur, 4*nat(me).ppd), 1.2*samen), slag:samen > 0.5};
}
// welk schip nu? een vloot is vooral torpedobootjagers met wat kruisers en onderzeeboten; slagschepen alleen voor een land met veel industrie
const schipKies = V => V.dd < 2*V.cr + 2 ? 'dd' : V.sub < V.dd*0.6 ? 'sub' : nat(G.player).ppd >= 6 && V.bb < V.cr*(nat(G.player).ppd >= 20 ? 0.6 : 0.4) - 0.5 ? 'bb' : 'cr';
// jouw schepen, met wat er in deze rij in de maak is
function vlootNu(rij){ const V = {dd:0, sub:0, cr:0, bb:0}; for(const f of G.fleets || []) for(const t in V) V[t] += f.ships[t] || 0; for(const x of rij || []) if(V[x.k] != null) V[x.k]++; return V; }
function navAdm(){
  const used = new Set((G.fleets || []).map(f => f.adm.nm)), pool = ADM_NM.filter(n => !used.has(n)), k = (G.fid || 0) * 5 + G.day + G.nid;
  const nm = pool.length ? pool[k % pool.length] : 'Reserve', tk = Object.keys(ADM_TR);
  return {nm, sk:1 + (k % 3), tr:tk[(k * 7 + nm.length) % tk.length], xp:0};
}
function navNewFleet(ships, mode){ G.fid = (G.fid || 0) + 1; return {id:NET.tmp || G.fid, nm:rangNr(G.fid) + ' Fleet', adm:navAdm(), ships:Object.assign({dd:0, cr:0, bb:0, sub:0}, ships), mode:mode || (G.vlootZelf ? 'sup' : 'auto'), zone:null, col:'#8FB0C8'}; }
function navInit(){
  if(G.navy) return;
  navZones(); G.navy = {}; G.raid = {}; G.fleets = [];
  for(const c in G.nations){
    if(!alive(c) || !navCoast(c).length) continue;
    const f = Math.max(1, CN[c].f || 1), m = NAV_MUL[c] || 0.8;
    const s = {dd:Math.round(f * 0.5 * m), cr:Math.round(f * 0.2 * m), bb:Math.round(f * 0.06 * m), sub:Math.round(f * 0.25 * m)};
    if(c === G.player){
      G.fleets.push(navNewFleet({dd:s.dd, cr:s.cr, bb:s.bb}, 'auto'));
      if(s.sub >= 1){ const u = navNewFleet({sub:s.sub}, 'auto'); u.nm = 'Submarine Force'; G.fleets.push(u); }
    } else G.navy[c] = s;
  }
  navStuur(navCalc()); ZP = null;   // meteen de zee op, ook als het spel nog op pauze staat
}
// kracht per zeegebied per land (schepen + vliegtuigen in de buurt), en de konvooi-cijfers
function navCalc(){
  const Z = navZones(), zp = Z.map(() => ({})), zr = Z.map(() => ({})), zd = Z.map(() => ({}));
  const zw = {}, zc = {};   // zeegebieden van een land, en hoeveel kustprovincies het daaraan heeft
  const cp = new Set(); for(const z of Z) for(const p of z.ps){ const o = G.ctrl[p]; if(o){ ((zw[o] ||= new Set())).add(z.id); if(!cp.has(p)){ cp.add(p); zc[o] = (zc[o] || 0) + 1; } } }
  for(const c in G.navy){
    const s = G.navy[c], zs = zw[c]; if(!zs || !zs.size) continue;
    const ws = [...zs].map(id => { let w = 1; for(const p of Z[id].ps){ const o = G.ctrl[p]; if(o !== c && atWar(c, o)){ w = 4; break; } } return [id, w]; });
    const tot = ws.reduce((t, x) => t + x[1], 0), pw = shipPow(s);
    for(const [id, w] of ws){ const sh = w / tot; zp[id][c] = (zp[id][c] || 0) + pw * sh; zr[id][c] = (zr[id][c] || 0) + (s.sub || 0) * 1.5 * sh; zd[id][c] = (zd[id][c] || 0) + (s.dd || 0) * sh; }
  }
  const me = G.player, mz = zw[me] ? [...zw[me]] : [];
  for(const f of G.fleets || []){
    const pw = shipPow(f.ships) * (1 + 0.04 * f.adm.sk + 0.1 * resLv('nav')) * (f.adm.tr === 'agr' ? 1.15 : 1), z = f.zone;
    if(f.mode === 'esc' || (f.mode === 'auto' && f.task === 'esc')){ for(const id of mz){ zp[id][me] = (zp[id][me] || 0) + pw * 0.3 / mz.length; zd[id][me] = (zd[id][me] || 0) + (f.ships.dd || 0) * 2 * (f.adm.tr === 'esc' ? 1.6 : 1) / mz.length; } continue; }
    if(z == null || !Z[z]) continue;
    const raid = f.mode === 'raid' || (f.mode === 'auto' && f.task === 'raid');
    zp[z][me] = (zp[z][me] || 0) + pw * (raid ? 0.4 : 1);
    if(raid) zr[z][me] = (zr[z][me] || 0) + (f.ships.sub || 0) * 1.5 * (f.adm.tr === 'kon' ? 1.4 : 1);
    zd[z][me] = (zd[z][me] || 0) + (f.ships.dd || 0);
  }
  const am = (G.airMode === 'zee' ? 2.2 : G.airMode === 'leger' ? 0.3 : 1) * (1 + 0.15 * resLv('rad'));   // jouw luchtmacht: taak zee telt dubbel boven zee, taak leger nauwelijks
  for(const w of G.air){ const id = navNear(w.base); if(id < 0) continue; zp[id][w.c] = (zp[id][w.c] || 0) + w.hp / 100 * (w.t === 'fi' ? 0.6 : w.t === 'cas' ? 1 : 1.2) * (w.c === me ? am : 1); }
  return ZP = {zp, zr, zd, zw, zc};
}
// overwicht van de kant van a tegen x in zeegebied z (0..1), of null als er niemand is
function navSup(a, x, z){
  if(!ZP) navCalc(); const zp = ZP.zp[z]; if(!zp) return null;
  let A = 0, X = 0; for(const n in zp){ if(n === a || (atWar(n, x) && !atWar(n, a))) A += zp[n]; else if(n === x || (atWar(n, a) && !atWar(n, x))) X += zp[n]; }
  return A + X < 0.5 ? null : A / (A + X);
}
// landing of oversteek: onder 50% overwicht strandt ze; daarboven tot +15%
function navMul(a, from, t){
  if(!G.navy) return 1;
  const z = NZOF.get(ek(from, t)); if(z == null) return 1;
  const s = navSup(a, G.ctrl[t], z); if(s == null) return 1;
  if(s < 0.5) return zeeKlein(a, G.ctrl[t]) ? 0.9 : 0.12;   // zonder overwicht: de landing strandt
  let m = 0.85 + 0.3 * s;   // met overwicht: gewoon, tot +15% bij volledige beheersing
  if(a === G.player && (G.fleets || []).some(f => f.zone === z && f.adm.tr === 'vuur')) m *= 1.08;
  return m;
}
const navRaid = c => G.raid ? (G.raid[c] || 0) : 0;
function navAddShip(t){
  const me = G.player; G.fleets ||= [];
  let f = t === 'sub' ? G.fleets.find(x => (x.ships.sub || 0) >= shipN(x.ships) * 0.6) : G.fleets.find(x => (x.ships.sub || 0) < shipN(x.ships) * 0.6 || !shipN(x.ships));
  if(!f){ f = navNewFleet({}, 'auto'); if(t === 'sub') f.nm = 'Submarine Force'; G.fleets.push(f); toast(f.nm + ' formed under admiral ' + f.adm.nm, 'good', 'fleet'); }
  f.ships[t] = (f.ships[t] || 0) + 1;
}
// admiraals (taak Auto): onderzeeboten op konvooien, de rest waar de vijand is of waar een leger overzee moet. Bereid je een aanval voor, dan ligt de vloot er al
function navStuur(calc){
  const Z = navZones(), me = G.player, myZ = calc.zw[me] ? [...calc.zw[me]] : [], taken = {}, straks = prepOf(me);
  const goals = new Set((stratOn() ? G.armies : []).map(a => a.plan && a.plan.k === 'att' ? a.plan.goal : null).filter(Boolean)), gOwn = new Set([...goals].map(p => G.ctrl[p]).filter(o => o && atWar(me, o)));
  for(const f of G.fleets){
    if(f.mode !== 'auto'){ f.task = f.mode; continue; }
    const subs = (f.ships.sub || 0) >= shipN(f.ships) * 0.6;
    let best = null, bs = 0;
    for(const z of Z){
      let ownC = 0, enC = 0, enP = 0, goal = 0;
      for(const p of z.ps){ const o = G.ctrl[p]; if(o === me) ownC++; else if(atWar(me, o)){ enC++; if(goals.has(p) || gOwn.has(o)) goal = 1; } else if(o === straks) goal = 1; }
      for(const n in calc.zp[z.id]) if(atWar(me, n)) enP += calc.zp[z.id][n];
      if(!ownC && !(subs && enC)) continue;
      let s = subs ? enC * 2 / (1 + (Object.entries(calc.zd[z.id]).filter(([n]) => atWar(me, n)).reduce((t, x) => t + x[1], 0))) : (enC ? 2 + enC + enP * 0.3 : 0) + goal * 10 + ownC * 0.05;
      s /= 1 + (taken[z.id] || 0);
      if(s > bs){ bs = s; best = z.id; }
    }
    if(best == null) best = myZ[0] ?? null;
    f.zone = best; f.task = subs ? 'raid' : 'sup'; if(best != null) taken[best] = (taken[best] || 0) + 1;
  }
}
// elke twee dagen: admiraals kiezen, zeeslagen, konvooien, scheepsbouw van de computerlanden
function navTick(){
  const Z = navZones(), me = G.player;
  for(const c in G.navy) if(!alive(c)) delete G.navy[c];
  navStuur(navCalc()); const calc = navCalc(), hier = new Set(G.fleets.map(f => f.zone)), R = (G.navR ||= {}), S = (G.navS ||= [0, 0]);   // gezonken schepen [van jou, van de vijand]: R per zeegebied sinds de vorige melding, S in totaal
  // zeeslagen
  const loss = {}, myLoss = {};
  Z.forEach((z, id) => {
    const zp = calc.zp[id], ns = Object.keys(zp).filter(n => zp[n] > 0.05); if(ns.length < 2) return;
    for(const c of ns){
      let E = 0; for(const x of ns) if(atWar(c, x)) E += zp[x];
      if(!E) continue;
      const fr = 0.03 * E / (E + zp[c]);
      if(c === me){ myLoss[id] = fr; } else if(G.navy[c]){ const tot = shipPow(G.navy[c]) || 1, own = Math.min(1, zp[c] / tot); loss[c] = (loss[c] || 0) + fr * own; if(hier.has(id) && atWar(c, me)){ const v = fr*own*shipN(G.navy[c]); (R[id] ||= [0, 0])[1] += v; S[1] += v; } }
      if(c === me){ const T = (G.navT ||= {}); if(T[id] == null || G.day - T[id] > 25){ T[id] = G.day; zeeBericht(id, R); } }
    }
  });
  const K = {dd:1.2, cr:1, bb:0.6, sub:0.8};
  for(const c in loss){ const s = G.navy[c]; for(const t in K) s[t] = Math.max(0, (s[t] || 0) * (1 - Math.min(0.5, loss[c]) * K[t])); }
  for(const f of G.fleets){
    const fr = myLoss[f.zone]; if(!fr || f.mode === 'esc' || f.task === 'esc') continue;
    const hide = f.task === 'raid' ? 0.4 : 1;   // onderzeeboten op konvooijacht ontlopen de grote slag
    const n0 = shipN(f.ships); for(const t in K) f.ships[t] = Math.max(0, (f.ships[t] || 0) * (1 - fr * hide * K[t]));
    { const v = n0 - shipN(f.ships); (R[f.zone] ||= [0, 0])[0] += v; S[0] += v; }
    f.adm.xp += 2; if(f.adm.sk < 5 && f.adm.xp >= 40 * f.adm.sk){ f.adm.xp = 0; f.adm.sk++; toast(f.nm + ': admiral ' + f.adm.nm + ' promoted', 'good', 'promo' + f.id); }
  }
  G.fleets = G.fleets.filter(f => { const rest = shipN(f.ships); if(rest >= 0.3) return true; S[0] += rest; toast(f.nm + ' has been destroyed', 'war', 'sunk' + f.id); if(UI.fleet === f.id) UI.fleet = null; return false; });
  // konvooien: onderzeeboten van de vijand in je zeegebieden tegen je escorte
  for(const c in G.nations){
    if(!alive(c)) continue;
    const zs = calc.zw[c]; if(!zs || !enemiesOf(c).length){ if(G.raid[c]) G.raid[c] *= 0.8; continue; }
    let R = 0, E = 0; for(const id of zs){ for(const n in calc.zr[id]) if(atWar(c, n)) R += calc.zr[id][n]; E += calc.zd[id][c] || 0; }
    const dep = clamp(2 * FFAC * (calc.zc[c] || 0) / Math.max(1, owned(c).length), 0.15, 1);   // hoe afhankelijk van de zee: eilanden en kustlanden het meest
    const tgt = Math.min(0.3, 0.04 * R / (1 + 0.15 * E)) * dep;
    G.raid[c] = (G.raid[c] || 0) * 0.7 + tgt * 0.3;
    if(R > 0 && E > 0 && G.navy){   // escorte jaagt op onderzeeboten
      const fr = 0.02 * E / (E + R);
      for(const n of enemiesOf(c)){ if(G.navy[n]){ if(c === me) S[1] += (G.navy[n].sub || 0)*fr; G.navy[n].sub = Math.max(0, (G.navy[n].sub || 0) * (1 - fr)); } else if(n === me) for(const f of G.fleets) if(f.task === 'raid'){ S[0] += (f.ships.sub || 0)*fr; f.ships.sub *= 1 - fr; } }
    }
  }
  // scheepsbouw van de computerlanden: een klein deel van de productie gaat naar de werven
  for(const c in G.navy){
    const n = nat(c); n.yard = (n.yard || 0) + n.ppd * 2 * (enemiesOf(c).length ? 0.05 : 0.03) * (NAV_MUL[c] || 0.8);
    const s = G.navy[c], pick = s.dd < s.cr * 2.5 ? 'dd' : s.sub < s.dd * 0.5 ? 'sub' : s.bb < s.cr * 0.3 && (CN[c].f || 0) >= 5 ? 'bb' : 'cr';
    if(n.yard >= NSHIP[pick][1]){ n.yard -= NSHIP[pick][1]; s[pick] = (s[pick] || 0) + 1; }
  }
  ZP = null;
  const mm = mapMode(); if(mm === 'zee' || mm === 'air'){ modeFills(); baseDirty = true; MM.full = true; }
}
// bericht van een zeeslag: de eerste keer dat hij begint, daarna (hooguit eens per 25 dagen) wat er gezonken is
function zeeBericht(id, R){
  const nm = navZones()[id].nm.replace('Sea near ', ''), r = R[id], a = r ? Math.round(r[0]) : 0, b = r ? Math.round(r[1]) : 0; if(!G.fleets.some(f => f.zone === id)) return; const sch = n => n === 1 ? '1 ship' : n + ' ships';
  if(!a && !b){ toast('Naval battle, ' + nm + ': your fleet fights for the sea', 'war', 'zee' + id); return; }
  delete R[id]; toast('Naval battle, ' + nm + ': ' + (b ? sch(b) + ' of the enemy sunk' : 'no enemy ship sunk') + ', ' + (a ? 'you lose ' + sch(a) : 'you lose nothing'), b >= a ? 'good' : 'war', 'zee' + id);
}
// heb je straks genoeg schepen om bij land c te landen? Schatting van je deel van de zee (0..1) als heel je vloot daarheen gaat; null = er is geen zeeroute
function zeeKans(c){
  if(!G.navy) return null; const me = G.player, zs = new Set(); for(const p of owned(me)) for(const q of seaNb(p)) if(G.ctrl[q] === c){ const z = NZOF.get(ek(p, q)); if(z != null) zs.add(z); }
  if(!zs.size) return null; if(!ZP) navCalc(); const V = shipPow(vlootNu()), X = G.navy[c] ? shipPow(G.navy[c]) : 0, n = ZP.zw[c] ? ZP.zw[c].size : 1, x = X*4/(4*zs.size + Math.max(0, n - zs.size));   // de vijand verdeelt zijn vloot, met de nadruk op waar jij zit
  return V + x < 0.5 ? 1 : V/(V + x);
}
// vijanden die je alleen over zee kunt bereiken, terwijl je daar nergens kunt landen: eerst de zee winnen
function zeeDicht(){
  const me = G.player, uit = []; if(!G.navy || dipHosts(me).length) return uit;
  for(const e of enemiesOf(me)){ let dicht = false, open = false; for(const p of owned(e)){ for(const q of ADJ[p]) if(G.ctrl[q] === me){ if(SEA.has(ek(p, q)) && navBlock(me, q, p)) dicht = true; else open = true; } if(open) break; } if(dicht && !open) uit.push(e); }
  return uit;
}
// de sterkste vijandelijke vloot in een zeegebied: {c, t = grootste schip, n = hoeveel schepen daar ongeveer zijn, r = hoe sterk jij er bent}
function zeeVijand(id){
  const zp = ZP.zp[id], me = G.player; let c = null, X = 0; for(const n in zp) if(zp[n] > 0.05 && atWar(me, n)){ X += zp[n]; if(G.navy[n] && shipN(G.navy[n]) >= 0.5 && (!c || zp[n] > zp[c])) c = n; }
  if(!c) return null; const s = G.navy[c], d = Math.min(1, zp[c] / Math.max(0.01, shipPow(s)));
  return {c, t:['bb', 'cr', 'dd', 'sub'].find(q => s[q]*d >= 0.5) || 'dd', n:Math.max(1, Math.round(shipN(s)*d)), r:(zp[me] || 0) / ((zp[me] || 0) + X)};
}
// kaart: per betwist zeegebied een balk met het overwicht; jouw vloten als schepen die er rondvaren, en vechten als er een vijandelijke vloot is
function drawFleets(ctx, u1){
  if(!G.navy) return;
  if(!ZP) navCalc();
  navGrid(); drawSeaNames(fgAan() ? octx : ctx, u1);   // onder de schepen
  const Z = navZones(), me = G.player, en = enemiesOf(me), ver = kz(V.k) > BWVER, zm = mapMode() === 'zee', mijn = new Set(G.fleets.map(f => f.zone));
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '600 ' + (10*u1).toFixed(1) + 'px ' + FONT_UI;
  if(en.length) for(const z of Z){   // wie is er de baas? Uitgezoomd alleen waar je zelf een vloot hebt, als strookje onder het plaatje
    if(ver && !zm && !mijn.has(z.id)) continue; let A = 0, X = 0; const zp = ZP.zp[z.id];
    for(const n in zp){ if(n === me || (!atWar(n, me) && en.some(e => atWar(n, e)))) A += zp[n]; else if(atWar(n, me)) X += zp[n]; }
    if(!X || A + X < 0.5) continue;
    const s = A / (A + X), [x, y] = toScreen(z.lx ?? z.x, z.ly ?? z.y), w = (ver ? 34 : 44)*u1, h = (ver ? 3 : 4)*u1, t = y + (ver ? 13.5 : 10)*u1;
    ctx.fillStyle = 'rgba(10,10,6,.8)'; ctx.fillRect(x - w/2 - 1, t - 1, w + 2, h + 2);
    ctx.fillStyle = '#B9472F'; ctx.fillRect(x - w/2, t, w, h); ctx.fillStyle = '#93AC59'; ctx.fillRect(x - w/2, t, w*s, h);
  }
  if(en.length){   // oversteken: groen = je hebt overwicht (landing kan), rood = niet
    ctx.lineWidth = 1.9*u1; ctx.setLineDash([5*u1, 5*u1]);
    for(const z of Z){
      let A = 0, X = 0; const zp = ZP.zp[z.id]; for(const n in zp){ if(n === me || (!atWar(n, me) && en.some(e => atWar(n, e)))) A += zp[n]; else if(atWar(n, me)) X += zp[n]; }
      const enC = [...z.ps].some(p => atWar(me, G.ctrl[p])); if(!enC || A + X < 0.5) continue;
      ctx.strokeStyle = A / (A + X) >= 0.5 ? 'rgba(160,190,95,.8)' : 'rgba(215,84,62,.8)';
      const geo = routeGeo(); for(const i of z.r){ const r = geo[i], a = toScreen(r.x1, r.y1), b = toScreen(r.x2, r.y2), c = toScreen(r.cx, r.cy); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(c[0], c[1], b[0], b[1]); ctx.stroke(); }   // over de route zelf, dus geen tweede lijn ernaast
    }
    ctx.setLineDash([]);
  }
  const at = {}, o3 = o3on(), gl = fgAan(), fig = o3 && kz(V.k) < BWVER && (gl || FG.stand !== 1 && bwLaad(BWV)), e = bwE(), s1 = u1*(V.k > 1.6 ? .9 : 1), groot = s => ['bb', 'cr', 'dd', 'sub'].find(q => s[q] >= 0.5) || 'dd';
  for(const f of G.fleets){
    if(f.zone == null || !Z[f.zone]) continue;
    const z = Z[f.zone], k = at[z.id] = (at[z.id] || 0) + 1, zx = z.lx ?? z.x, zy = z.ly ?? z.y, [x0, y0] = toScreen(zx, zy), n = Math.max(1, Math.round(shipN(f.ships))), sel = UI.fleet === f.id;
    if(o3){   // het grootste schip van de vloot vaart rondjes in zijn zeegebied, met het aantal schepen eronder. Uitgezoomd: alleen het plaatje
      const t = groot(f.ships), col = o3col(me), w = o3plw({n}, !fig), vij = f.task !== 'esc' && k === 1 ? zeeVijand(z.id) : null; let x = x0 + (k - 1)*(w*s1 + 5), y = y0 + 4*u1, py = y - 7*s1;
      if(fig){
        const bx = zx + ((k - 1)*62 - (vij ? 9 : 0))*e*V.k, by = zy + (vij ? 21 : 6)*e*V.k, s = bwVaar('v' + f.id, bx, by, f.id*2.1), mee = f.ships.dd + f.ships.cr > 3 && t !== 'sub', c = Math.cos(s.a), q = Math.sin(s.a); [x, y] = s.z; py = y + 11*e;
        if(sel) o3kies(gl ? octx : ctx, x, y, 29*e); const S = [[t, 0, 0]]; if(mee) S.push(['dd', (-34*c + 13*q)*e, (-34*q - 13*c)*.75*e]); S.sort((a, b) => a[2] - b[2]);
        const vx = zx + 9*e*V.k, vy = zy - 19*e*V.k, vf = f.id*2.1 - .12;   // in een zeeslag varen de linies naast elkaar op, dan kunnen alle torens schieten
        if(gl) FG.vloot.push({z:z.id, r:vij && vij.r, S:S.map((o, i) => ({id:'v' + f.id, tx:bx, ty:by, fase:f.id*2.1, t:o[0], col, na:o[1] ? 34 : 0, op:o[1] ? 13 : 0, i})), vij:vij && {id:'x' + z.id, tx:vx, ty:vy, fase:vf, t:vij.t, col:o3col(vij.c), na:0, op:0, i:0}});   // de grafische kaart tekent ze
        else S.forEach(o => { if(!bwSchip(ctx, s, o[0], col, o[1], o[2], o[0] === t ? 0 : 1)) overDirty = true; });
        if(vij){ const v = bwVaar('x' + z.id, vx, vy, vf); if(!gl){ if(!bwSchip(ctx, v, vij.t, o3col(vij.c), 0, 0, 0)) overDirty = true; strijdZee(PEN2.op(ctx), z.id, S.map(o => [x + o[1], y + o[2]]), [v.z], vij.r); } o3plaatje(ctx, v.z[0], v.z[1] - 22*e - 17*s1, s1, {w:o3plw(vij), foe:true, vak:o3col(vij.c), n:vij.n, hp:100}); }
      }
      o3plaatje(ctx, x, py, s1, {w, kies:sel, vak:col, sil:fig ? '' : t, n, hp:100}); const b = Math.max(w*s1/2 + 3, isTouch ? 17 : 0, fig ? 24*e : 0);
      HITS.push({kind:'fleet', key:f.id, x0:x - b, x1:x + b, y0:fig ? y - 16*e : py - 3, y1:py + 17*s1});
      continue;
    }
    const x = x0 + (k - 1) * 34*u1, y = y0 - 4*u1, w = 32*u1, h = 15*u1;
    ctx.fillStyle = sel ? '#C9A44A' : '#1E2A36'; ctx.strokeStyle = 'rgba(10,10,6,.9)'; ctx.lineWidth = 1.5;
    ctx.fillRect(x - w/2, y - h/2, w, h); ctx.strokeRect(x - w/2, y - h/2, w, h);
    ctx.fillStyle = sel ? '#1E1806' : '#D8E2EA'; ctx.fillText((f.task === 'raid' ? '▾' : '⚓') + ' ' + n, x, y + 0.5);
  }
  // ligt er een vijandelijke vloot voor je kust waar jij niets hebt? Die zie je ook
  if(o3 && en.length) for(const z of Z){
    if(mijn.has(z.id) || !(ZP.zw[me] && ZP.zw[me].has(z.id))) continue; const v = zeeVijand(z.id); if(!v) continue; const zx = z.lx ?? z.x, zy = z.ly ?? z.y, col = o3col(v.c); let [x, y] = toScreen(zx, zy);
    if(fig){ const fs = z.id*1.7, s = bwVaar('x' + z.id, zx, zy, fs); if(gl) FG.vloot.push({z:z.id, r:null, S:[{id:'x' + z.id, tx:zx, ty:zy, fase:fs, t:v.t, col, na:0, op:0, i:0}], vij:null}); else if(!bwSchip(ctx, s, v.t, col, 0, 0, 0)) overDirty = true; [x, y] = s.z; y += 11*e; } else y -= 3*s1;
    o3plaatje(ctx, x, y, s1, {w:o3plw(v, !fig), foe:true, vak:col, sil:fig ? '' : v.t, n:v.n, hp:100});
  }
  ctx.restore();
}
/* ---- strategische stand: zelf besturen, overwicht als voorwaarde, waarschuwingen van de generaal ---- */
// zee: aanvallen over zee (landing) kan alleen met minstens 50% overwicht in dat zeegebied (zoals in Hearts of Iron)
// kan land c niet van from naar t oversteken, omdat de vijand daar de zee beheerst? (zonder tekst: dit wordt vaak gevraagd)
function navDicht(c, from, t){
  if(!G.navy || !SEA.has(ek(from, t))) return false; const z = NZOF.get(ek(from, t)); if(z == null) return false;
  const s = navSup(c, G.ctrl[t], z); return s != null && s < 0.5 && !zeeKlein(c, G.ctrl[t]);
}
// een vloot die minstens vier keer zo groot is vaart gewoon mee met de landing, ook als hij nu ergens anders ligt
const zeeKlein = (c, x) => c === G.player && !!G.fleets && G.fleets.reduce((s, f) => s + shipPow(f.ships), 0) >= 4*(G.navy[x] ? shipPow(G.navy[x]) : 0);
function navBlock(c, from, t){
  if(!G.navy) return '';
  const z = NZOF.get(ek(from, t)); if(z == null) return '';
  const s = navSup(c, G.ctrl[t], z);
  return s != null && s < 0.5 && !zeeKlein(c, G.ctrl[t]) ? 'Landing at ' + plek(t) + ' is not possible: sea supremacy ' + Math.round(s * 100) + '% in ' + navZones()[z].nm + ' (50% needed). Send a fleet or build ships.' : '';
}
// lucht: parachutisten springen alleen waar jouw jagers sterker zijn dan die van de vijand
function paraAir(c, p){
  const o = G.ctrl[p], fe = cover(o, p, 'fi'), fo = cover(c, p, 'fi');
  return fo > fe || (fe === 0 && airSupGlobal(c, o) > 0.5);
}
// de generaal kijkt of plannen kunnen; zo niet: waarschuwen (eens per maand) en het in het legerpaneel laten staan
function stratWarn(){
  const me = G.player, T = (G.warnT ||= {});
  const say = (k, msg) => { if((T[k] || -99) + 30 <= G.day){ T[k] = G.day; toast(msg, 'war', k); } };
  if(!stratOn()) return;
  for(const a of G.armies || []) if(a.plan.k === 'att' && a.plan.why === 'zee') say('nw' + a.id, a.nm + ': win the sea first. Send a fleet or build ships');
  if(G.armies.some(x => x.plan.k === 'vrij')){ const d = zeeDicht(); if(d.length) say('nz', 'Landing in ' + cname(d[0]) + ' is not possible yet: their fleet is stronger. Build ships or send your fleet'); }
  const paras = (UBY[me] || []).filter(u => u.t === 'para');
  if(paras.length && enemiesOf(me).length){
    const fr = frontier(me, 3), any = fr.some(p => atWar(me, G.ctrl[p]) && paraAir(me, p));
    if(!any) say('pa', 'Paratroopers are waiting: no air superiority anywhere. Build fighters');
  }
}

/* ---- strategische stand: zeegebieden als vlakken op het water, kaartmodi Zee en Lucht, kaartje van een zeegebied ----
   Het water wordt in een rooster verdeeld: elk zeevakje hoort bij het dichtstbijzijnde zeegebied (binnen 650 km). Zo krijgt elk
   gebied een eigen vlak met een grens, een naam op het water en een kleur naar wie er het overwicht heeft. */
let NZG = null;
function navGrid(){
  if(NZG && NZG.map === MAPNAME && NZG.d === DATA) return NZG;
  const Z = navZones(), gw = MAPNAME === 'world' ? 1400 : 900, sc = gw / W, gh = Math.ceil(H * sc);
  const c = document.createElement('canvas'); c.width = gw; c.height = gh; const x = c.getContext('2d');
  x.setTransform(sc, 0, 0, sc, 0, 0); x.fillStyle = '#000'; for(const p of PIDS) x.fill(PATH[p], 'evenodd'); if(BACK) x.fill(BACK, 'evenodd');
  const d = x.getImageData(0, 0, gw, gh).data, id = new Int16Array(gw * gh).fill(-1), R = 650 / KM, acc = Z.map(() => [0, 0, 0]);
  const bx = Z.map(z => [z.x - R, z.x + R, z.y - R, z.y + R]);
  for(let j = 0; j < gh; j++){ const my = (j + 0.5) / sc;
    for(let i = 0; i < gw; i++){ const k = j * gw + i; if(d[k * 4 + 3] > 90) continue; const mx = (i + 0.5) / sc; let b = -1, bd = R;
      for(let q = 0; q < Z.length; q++){ const B = bx[q]; if(mx < B[0] || mx > B[1] || my < B[2] || my > B[3]) continue; const dd = Math.hypot(Z[q].x - mx, Z[q].y - my); if(dd < bd){ bd = dd; b = q; } }
      id[k] = b; if(b >= 0){ acc[b][0] += mx; acc[b][1] += my; acc[b][2]++; } } }
  // het punt van elk gebied dat het verst van land en buren ligt (en niet te ver van het midden): daar liggen de vloten en staat de naam
  const dist = new Uint16Array(gw * gh);
  for(let k = 0; k < id.length; k++){ if(id[k] < 0) continue; const i = k % gw, a = i && id[k-1] === id[k] ? dist[k-1] : 0, b = k >= gw && id[k-gw] === id[k] ? dist[k-gw] : 0; dist[k] = Math.min(a, b) + 1; }
  for(let k = id.length - 1; k >= 0; k--){ if(id[k] < 0) continue; const i = k % gw, a = i < gw - 1 && id[k+1] === id[k] ? dist[k+1] : 0, b = k + gw < id.length && id[k+gw] === id[k] ? dist[k+gw] : 0; dist[k] = Math.min(dist[k], a + 1, b + 1); }
  const best = Z.map(() => [-1e9, -1]);
  for(let k = 0; k < id.length; k++){ const v = id[k]; if(v < 0 || dist[k] < 2 && best[v][1] >= 0) continue; const a = acc[v], dx = (k % gw)/sc - a[0]/a[2], dy = Math.floor(k / gw)/sc - a[1]/a[2], q = dist[k] - Math.hypot(dx, dy)*sc*0.3; if(q > best[v][0]) best[v] = [q, k]; }
  for(const z of Z){ const b = best[z.id][1]; z.cells = acc[z.id][2]; z.lx = b < 0 ? z.x : (b % gw + 0.5)/sc; z.ly = b < 0 ? z.y : (Math.floor(b / gw) + 0.5)/sc; }
  NZG = {map:MAPNAME, d:DATA, gw, gh, sc, id, cv:document.createElement('canvas'), sig:'', lijn:navLines(id, gw, gh, sc)}; NZG.cv.width = gw; NZG.cv.height = gh;
  return NZG;
}
// de grenzen tussen zeegebieden als vloeiende lijnen: vakjesranden aan elkaar rijgen en gladstrijken
function navLines(id, gw, gh, sc){
  const at = new Map(), W1 = gw + 1, add = (a, b) => { let q = at.get(a); if(!q) at.set(a, q = []); q.push(b); q = at.get(b); if(!q) at.set(b, q = []); q.push(a); };
  for(let k = 0; k < id.length; k++){ const v = id[k]; if(v < 0) continue; const i = k % gw, j = (k - i)/gw; if(i < gw - 1 && id[k+1] >= 0 && id[k+1] !== v) add(j*W1 + i + 1, (j + 1)*W1 + i + 1); if(j < gh - 1 && id[k+gw] >= 0 && id[k+gw] !== v) add((j + 1)*W1 + i, (j + 1)*W1 + i + 1); }
  const out = new Path2D(), seen = new Set(), ek2 = (a, b) => a < b ? a*4e6 + b : b*4e6 + a;
  const loop = (a, b) => { const L = [a, b]; seen.add(ek2(a, b)); for(;;){ const c = L[L.length-1], n = at.get(c); if(n.length !== 2) break; const d = n[0] === L[L.length-2] ? n[1] : n[0]; if(seen.has(ek2(c, d))) break; seen.add(ek2(c, d)); L.push(d); } return L; };
  const draw = L => { if(L.length < 8) return; const x = L.map(c => c % W1), y = L.map(c => Math.floor(c / W1)), n = L.length, R = 9; for(let i = 0; i < n; i += i + 4 < n ? 4 : Math.max(1, n - 1 - i)){ const r = Math.min(R, i, n - 1 - i); let a = 0, b = 0; for(let q = i - r; q <= i + r; q++){ a += x[q]; b += y[q]; } a /= (2*r + 1)*sc; b /= (2*r + 1)*sc; i ? out.lineTo(a, b) : out.moveTo(a, b); } };
  for(const pass of [0, 1]) for(const [a, n] of at){ if(!pass && n.length === 2) continue; for(const b of n) if(!seen.has(ek2(a, b))) draw(loop(a, b)); }
  return out;
}
const seaAt = (mx, my) => { const g = navGrid(), i = Math.floor(mx * g.sc), j = Math.floor(my * g.sc); return i < 0 || j < 0 || i >= g.gw || j >= g.gh ? -1 : g.id[j * g.gw + i]; };
// zijden in een zeegebied: jij plus wie met jouw vijanden vecht, tegen je vijanden
function seaSides(id){
  if(!ZP) navCalc();
  const me = G.player, en = enemiesOf(me), zp = ZP.zp[id] || {}; let A = 0, X = 0, N = 0;
  for(const n in zp){ if(n === me || (!atWar(n, me) && en.some(e => atWar(n, e)))) A += zp[n]; else if(atWar(n, me)) X += zp[n]; else N += zp[n]; }
  return {A, X, N};
}
function navPaint(){
  const g = navGrid(), Z = navZones(), zm = mapMode() === 'zee';
  const col = Z.map((z, i) => {
    if(!zm) return [0, 0, 0, 0];   // gewone kaart: alleen de grenzen tussen de gebieden
    const {A, X, N} = seaSides(z.id);
    if(A + X < 0.5) return [0, 0, 0, 0];   // geen oorlog op dit water: niet kleuren
    const s = A / (A + X); return s >= 0.5 ? [110, 165, 85, Math.round(55 + 60 * s)] : [190, 70, 55, Math.round(55 + 60 * (1 - s))];
  });
  const sig = (zm ? 'z' : 'p') + col.map(c => c.join(',')).join('|'); if(sig === g.sig) return g.cv; g.sig = sig;
  const x = g.cv.getContext('2d'), im = x.createImageData(g.gw, g.gh), o = im.data, id = g.id;
  for(let k = 0; k < id.length; k++){
    const v = id[k]; if(v < 0) continue;
    const c = col[v]; o[k*4] = c[0]; o[k*4+1] = c[1]; o[k*4+2] = c[2]; o[k*4+3] = c[3];
  }
  x.putImageData(im, 0, 0); return g.cv;
}
// in renderBase, direct na de zee (de kaart staat dan in kaartcoördinaten)
function drawSeaZones(ctx){
  if(!G || !G.navy) return;
  const zm = mapMode() === 'zee', px = Q/ctx.getTransform().a; ctx.save();
  if(zm){ ctx.imageSmoothingEnabled = true; ctx.drawImage(navPaint(), 0, 0, W, H); }
  ctx.strokeStyle = zm ? 'rgba(225,232,220,.5)' : 'rgba(225,232,220,.17)'; ctx.lineWidth = 1.3*px; ctx.setLineDash([7*px, 6*px]); ctx.lineJoin = 'round'; ctx.stroke(navGrid().lijn); ctx.restore();
}
// namen op het water (bovenlaag)
function drawSeaNames(ctx, u1){
  const Z = navZones(), zm = mapMode() === 'zee';
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const g = navGrid(), taken = [];
  for(const z of [...Z].sort((a, b) => (b.cells || 0) - (a.cells || 0))){
    const rad = Math.sqrt((z.cells || 0) / Math.PI) / g.sc / V.k;   // straal van het gebied op het scherm
    if(rad < (zm ? 34 : 60)) continue;
    const [x, y] = toScreen(z.lx, z.ly); if(x < -80 || y < -40 || x > CW + 80 || y > CH + 40) continue;
    const nm = z.nm.replace('Sea near ', '').toUpperCase();
    ctx.font = 'italic 500 ' + (10.5*u1).toFixed(1) + 'px ' + FONT_UI; const tw = ctx.measureText(nm).width / 2 + 6, r = [x - tw, y - 28*u1, x + tw, y];
    if(taken.some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) continue; taken.push(r);
    ctx.font = 'italic 500 ' + (10.5*u1).toFixed(1) + 'px ' + FONT_UI; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(10,14,14,.7)'; ctx.fillStyle = zm ? '#EDEBDD' : 'rgba(200,215,210,.75)';
    ctx.strokeText(nm, x, y - 20*u1); ctx.fillText(nm, x, y - 20*u1);
    if(zm){ const {A, X} = seaSides(z.id); if(A + X >= 0.5){ const t = Math.round(100 * A / (A + X)) + '%'; ctx.font = '700 ' + (12*u1).toFixed(1) + 'px ' + FONT_UI; ctx.strokeText(t, x, y - 8*u1); ctx.fillStyle = A / (A + X) >= 0.5 ? '#B8D88A' : '#F09A86'; ctx.fillText(t, x, y - 8*u1); } }
  }
  ctx.restore();
}
// kaartje van een zeegebied: wie is er sterk, waar zijn je vloten, en stuur er een vloot heen
function seaCardH(id){   // tik op zee: wie heeft hier de baas, en welke vloot stuur je erheen?
  const me = G.player, z = navZones()[id]; if(!z) return ''; if(!ZP) navCalc();
  const {A, X} = seaSides(id), s = A + X >= 0.5 ? A/(A + X) : null, zp = ZP.zp[id] || {}, pw = Object.entries(zp).filter(e => e[1] >= 0.3).sort((x, y) => y[1] - x[1]).slice(0, 4);
  const fl = (G.fleets || []).filter(f => shipN(f.ships) >= 0.5);
  return '<div class="ih"><i class="fig fi0">' + ic('vloot') + '</i><span class="ihn"><b>' + esc(z.nm.replace('Sea near ', '')) + '</b><small>sea zone</small></span><span class="chips">'
    + (s == null ? '' : chipT('schild', Math.round(100*s) + '%', 'Control of the sea: you and your partners against your enemies\nLandings over this sea are possible from 50%', s >= 0.5 ? 'good' : 'hot'))
    + pw.map(([n, v]) => '<span class="chip2' + (atWar(me, n) ? ' hot' : '') + '" data-tip="Ships and aircraft of ' + esc(cname(n)) + ' nearby"><i class="cdot" style="background:' + colorOf(n) + '"></i>' + Math.round(v) + '</span>').join('')
    + '</span><button class="xclose" data-cmd="nosea" aria-label="Close">×</button></div><div class="ia">'
    + (fl.length ? '<span class="cg"' + tipA('Which fleet sails here?') + '>' + ic('pijl') + fl.slice(0, 6).map(f => '<button type="button" class="ach' + (f.zone === id && f.mode !== 'esc' ? ' on' : '') + '" data-cmd="fz:' + f.id + ':' + id + '" style="--ac:' + f.col + '"' + tipA(f.nm + ': ' + Math.round(shipN(f.ships)) + ' ships') + '>' + figH(fleetFig(f), 'mini') + '<b>' + Math.round(shipN(f.ships)) + '</b></button>').join('') + '</span>'
      : '<span class="cpt mut">No fleet</span>') + cbtn('sheet:prod', 'plus', 'Build ships') + '</div>';
}
// kaartmodus Lucht: groen waar jouw jagers sterker zijn (parachutisten kunnen springen), rood waar die van de vijand dat zijn
function airFill(p, c, j){
  const me = G.player, en = enemiesOf(me);
  if(c !== me && !atWar(me, c)) return shade('#3A3D38', j*0.4);
  let fo = cover(me, p, 'fi'), fe = 0; for(const e of en) fe = Math.max(fe, cover(e, p, 'fi'));
  if(fo + fe < 0.05) return shade(c === me ? '#4A5045' : '#55443E', j*0.4);
  const t = clamp((fo - fe) / Math.max(1, fo + fe), -1, 1);
  return shade(t > 0 ? mixHex('#4E6B3A', '#9BD06A', t) : mixHex('#6B3A33', '#E2735E', -t), j*0.3);
}

