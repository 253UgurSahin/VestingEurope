'use strict';
/* ================= tijd ================= */
const TICK_MS = 14;   // hoeveel ms per beeld de simulatie maximaal mag gebruiken
let LAGT = 0;
function advance(d){
  if(G.frac >= 1.5){ d = 0; LAGT += 1; if(LAGT === 90) toast('Je toestel houdt deze snelheid niet bij: het spel loopt wat trager dan aangegeven', '', 'lag'); } else LAGT = 0;   // achterstand: eerst inhalen, geen nieuwe tijd erbij
  if(d) moveUnits(d);
  G.frac += d;
  const t0 = performance.now();
  while(G.frac >= 1 && !G.over){ G.frac -= 1; G.day++; dailyTick(); if(performance.now() - t0 > TICK_MS) break; }
}
function uSpeed(u, nx){
  let sp = tstat(u.c, u.tp).s / KM * TM * (u.hp < 50 ? 0.8 : 1) * (G.ctrl[nx] === u.c ? 1 : friendly(u.c, G.ctrl[nx]) ? 0.85 : 0.45) * (SUP[u.loc] === 0 ? 0.8 : 1) * infMove(nx) * opMove(u, nx);
  if(SEA.has(ek(u.loc, nx))) sp *= (u.t === 'mar' ? 1 : 0.6);
  return sp;
}
let FORM = {day:-1}, PATHV = 0, MVC = new WeakMap();   // MVC: tempo per eenheid voor de huidige stap
function moveUnits(d, kijk){   // kijk: alleen laten zien (gast online), niets beslissen
  const occ = {}, occF = {};   // occF: bevriende troepen te gast (verdedigen mee tegen wie met hen in oorlog is)
  for(const u of G.units){ const o = G.ctrl[u.loc]; if(u.c === o) occ[u.loc] = (occ[u.loc]||0) + 1; else if(friendly(u.c, o)) (occF[u.loc] ||= []).push(u.c); }
  // formaties: eenheden met hetzelfde bevel op dezelfde stap lopen samen, in het tempo van de traagste
  if(FORM.day !== G.day || FORM.v !== PATHV || FORM.n !== G.units.length){
    const form = {}, pend = {};
    for(const u of G.units){
      if(!u.g || u.att || !u.path.length) continue;
      const k = u.g + '|' + u.loc + '|' + u.path[0], sp = uSpeed(u, u.path[0]);
      if(!(k in form) || sp < form[k]) form[k] = sp;
      for(let i = 1; i < u.path.length; i++){ const q = u.path[i]; pend[u.g + '|' + q] = (pend[u.g + '|' + q] || 0) + 1; }
    }
    FORM = {day:G.day, v:PATHV, n:G.units.length, form, pend};
  }
  const form = FORM.form, pend = FORM.pend;
  for(const u of G.units){
    if(u.att || !u.path.length) continue;
    const nx = u.path[0];
    if(!ADJ[u.loc].includes(nx)){ if(!kijk) u.path = []; u.prog = 0; continue; }
    const own = G.ctrl[nx];
    if(own !== u.c && !friendly(u.c, own)){
      if(kijk){ if(occ[nx]) continue; } else
      if(!atWar(u.c, own) || !dipBase(u.c, u.loc, own)){ u.path = []; u.prog = 0; continue; }   // geen oorlog, of geen uitvalsbasis (neutraal doorgangsland)
      if(!kijk && navDicht(u.c, u.loc, nx)){ u.path = []; u.prog = 0; u.g = null; continue; }   // de vijand beheerst deze zee: niemand komt aan land, ook niet als de kust leeg is
      if(!kijk && (occ[nx] || (occF[nx] && occF[nx].some(f => atWar(u.c, f))))){
        // de route liep door eigen gebied dat onderweg verloren ging: niet blind aanvallen, de generaal plant opnieuw
        if(!u.man){ u.path = []; u.prog = 0; u.g = null; continue; }
        // samen aanvallen: wacht (max 6 dagen) op de rest van het bevel dat nog onderweg is
        if(u.g && pend[u.g + '|' + nx] && G.day - (u.wt ?? (u.wt = G.day)) < 6) continue;
        u.att = nx; u.prog = 0; u.wt = null; continue;
      }
    }
    let mc = MVC.get(u);
    if(!mc || mc.d !== G.day || mc.l !== u.loc || mc.n !== nx || mc.v !== FORM.v){
      const sp = u.g ? (form[u.g + '|' + u.loc + '|' + nx] ?? uSpeed(u, nx)) : uSpeed(u, nx);
      mc = {d:G.day, l:u.loc, n:nx, v:FORM.v, step: sp / Math.max(8, SEA.has(ek(u.loc, nx)) ? Math.min(70, dist(u.loc, nx)) : dist(u.loc, nx))}; MVC.set(u, mc);
    }
    u.ent = 0;
    u.prog += d * mc.step; if(kijk){ u.prog = Math.min(0.98, u.prog); continue; }
    if(u.prog >= 1){
      u.vl = u.loc; u.vd = G.day; u.prog = 0; u.loc = nx; u.path.shift(); if(!u.path.length){ u.g = null; if(!u.gst) u.man = false; }   // gst: op jouw bevel in bevriend land, dat blijft zo tot je ze teruggeeft
      if(G.ctrl[nx] !== u.c && !friendly(u.c, G.ctrl[nx])) capture(nx, u.c);
    }
  }
}
let capToast = {n:0, t:0}, lostToast = {n:0, t:0, aan:new Set()};
function capture(p, c){
  const prev = G.ctrl[p];
  c = dipCapFor(p, c, prev);   // bevrijde provincie van een bondgenoot gaat terug naar die bondgenoot
  setCtrl(p, c);
  fxdEvict(p, c);   // gasten (bondgenoot/doorgang) die niet met de veroveraar in oorlog zijn, trekken zich terug
  fxjCap(p, c, prev);   // effect: provincie licht op, vlaggetje, +1 of −1
  if(c === G.player) fx(p, 'cap'); else if(prev === G.player) fx(p, 'loss');
  if(G.nations[prev]){
    const st = SW[p];
    if(baseOf(prev).includes(p)) nat(prev).ws = clamp(nat(prev).ws - 0.8*st, 0, 100);   // Warschau kwijt doet meer pijn dan een stuk bos
    nat(c).ws = clamp(nat(c).ws + 0.2*st, 0, 100);
    if(atWar(c, prev)) (G.wlast ||= {})[wk(c, prev)] = G.day;
  }
  if(c === G.player && G.nations[prev]) aeOnCapture(p, prev);
  if(c === G.player){
    const now = performance.now();
    capToast.n = now - capToast.t < 1800 ? capToast.n + 1 : 1; capToast.t = now;
    toast(capToast.n > 1 ? capToast.n + ' provincies ingenomen' : plek(p) + ' ingenomen', 'good', 'cap');
  } else if(prev === G.player){
    const now = performance.now(); if(now - lostToast.t >= 4000) lostToast = {n:0, t:0, aan:new Set()}; const n = ++lostToast.n; lostToast.t = now; lostToast.aan.add(c);
    toast((n > 2 ? n + ' provincies' : plek(p)) + ' verloren' + (n > 2 && lostToast.aan.size > 1 ? '' : ' aan ' + cname(c)), 'war', STAR[p] >= 2 || n > 2 ? 'lost' : 'lostl');   // één dorp minder staat alleen in het logboek
    if(CN[G.player].cap === p){ shake(); flash(); sfx('loss'); } else sfx('lossmin');
  }
  if(c === G.player){ sfx(STAR[p] >= 2 ? 'capbig' : 'cap'); if(G.nations[prev] && (IDX[p] || []).concat(G.units.filter(u => u.c === c && u.att === p)).some(u => u.c === c && SEA.has(ek(u.loc, p)))) achAward('island'); }
}
function dailyTick(){
  RZ = ZONE_KM / KM;
  economy(false);
  wsTick();
  if(G.just && G.day >= G.just.until){ G.wg[G.just.c] = G.day + 180; toast('Oorlogsdoel tegen ' + cname(G.just.c) + ' klaar: 180 dagen geldig', 'good'); G.just = null; }
  if(G.day % 5 === 0){ coalitionCheck(); bondTick(); objCheck(); achCheck(); }
  if(G.day % 10 === 0){ const me = G.player, war = enemiesOf(me).some(e => (G.aggr[wk(me, e)] || {}).a === me); for(const x in G.ae) G.ae[x] = Math.max(0, G.ae[x] - (war ? 1.5 : 3)); }
  buildIdx();
  airTick();
  battles();
  encircleTick();
  if(G.navy && G.day % 2 === 0) navTick();   // marine, in elke speelstijl
  if(G.navy && G.day % 5 === 0) stratWarn();   // de generaal waarschuwt als iets niet kan
  if(G.res && stratOn() && alive(G.player)) resTick();   // strategische stand: onderzoek
  warEnds();
  if(G.over) return;
  peaceTick();   // lopende verdragen (ontwapening, herstel, grensstrook), atoomprojecten en kerndreiging
  buildIdx();
  drukDag(); gebDag();   // rust na een oorlog, en gebeurtenissen met een keuze
  offDay();   // Commandant: aangekondigde offensieven van de vijand
  CIDS.forEach((c, i) => {
    if(!alive(c)) return;
    const n = nat(c);
    if(c === G.player){
      const gc = genCfg();
      if(stratOn()) cmdDay();   // Commandant: elk leger voert zijn opdracht uit
      else if(n.auto && (G.day + i) % 2 === 0){ if(gc.prod && n.q.length < 2) aiProduce(c); aiArmy(c); }
      if((G.day + i) % 4 === 0) decongest(c);   // zonder generaal alleen troepen zonder bevel van jou (net gebouwd)
      if(n.auto && gc.act && (G.day + i) % 3 === 0 && n.cp >= 55) aiSpecials(c);   // houdt 25+ bevel over voor oorlogsdoelen
      if(n.auto && gc.air && (G.day + i) % 2 === 0) aiAir(c);
      return;
    }
    if((G.day + i) % 2 === 0){ if(!n.total && ((G.day + i) % 4 === 0 || enemiesOf(c).length)) aiProduce(c); if(MAPNAME !== 'world' || (G.day + i) % 8 === 0 || enemiesOf(c).length) offRest(c); if((G.day + i) % 6 === 0) decongest(c); }
    if((G.day + i) % 2 === 0) aiAir(c);
    if((G.day + i) % 3 === 0) aiSpecials(c);
    if((G.day + i*5) % 20 === 0 || n.plan && G.day >= n.plan.go) aiDeclare(c);
  });
  if(G.day % 10 === 0) aiEnds();
  dipTick();
  // gestrande troepen (land dat bij een vrede of conferentie van eigenaar wisselde): terug naar eigen gebied
  { const st = new Set(); for(const u of G.units) if(G.ctrl[u.loc] !== u.c && !u.att && !friendly(u.c, G.ctrl[u.loc])) st.add(u.c); for(const c of st) relocate(c); }
  if(G.day % 5 === 2) aiCards();
  if(G.day % (MAPNAME === 'world' ? 30 : 10) === 0) autosaveIdle();
}

/* ================= economie ================= */
function economy(initOnly){
  const pp = {}, pe = {};
  for(const c of CIDS){ pp[c] = 0; pe[c] = 0; }
  for(const p of PIDS){
    const c = G.ctrl[p], home = P[p].c === c;
    const y = home ? 1 : integ(p) ? 0.75 : 0.4;
    pp[c] += G.fac[p] * y * ((G.dmg[p]||0) > G.day ? 0.5 : 1) * (G.rad && G.rad[p] > G.day ? 0.5 : 1);
    pe[c] += PPOP[p] * (home ? 1 : y === 0.75 ? 0.7 : c === G.player ? (D().occ || 0.3) : 0.3);       // mankracht: bezet land levert weinig, geïntegreerd land veel
  }
  const LL = lendFlows(pp);   // steun (lend-lease): deel van de productie gaat naar een ander land
  if(G.tr) tribFlow(pp);   // herstelbetalingen en vazallen: een deel van de productie gaat naar de winnaar
  for(const c of CIDS){
    const n = nat(c);
    if(!n.alive) continue;
    const mul = isAI(c) ? D().pp : (D().mePp || 1);
    n.ppd = pp[c] * 0.6 * mul * (n.ws != null && n.ws < 20 ? 0.85 : 1);
    if(c === G.player) n.ppd += D().udPp || 0;   // bonus voor kleine landen: een vast bedrag per dag
    if(LL && LL[c]) n.ppd = Math.max(0, n.ppd + LL[c]);
    if(n.atom && n.atom.on && !initOnly && fxeAtomRun(c, n)) n.ppd -= atomDrain(c, n);   // atoomproject: slokt een deel van de productie op
    // legerlimiet = mankracht (bevolking), niet fabrieken: nieuw land en integratie maken je leger groter
    n.man = pe[c]; n.capB = capRaw(pe[c], pp[c]);
    if(initOnly) continue;
    n.cp = Math.min(100, n.cp + 0.5);
    let head = n.q[0];
    // geen bouwplek meer voor een fabriek in de wachtrij: schrappen (de voortgang gaat naar het volgende item), niet blijven wachten
    while(head && head.k === 'fab' && !(head.at && G.ctrl[head.at] === c && slotFree(head.at) >= FAB_MIN) && !bestFab(c)){
      n.q.shift(); const nx = n.q[0];
      if(nx && head.p) nx.p = Math.min(itemCost(c, nx.k), (nx.p || 0) + head.p);
      if(c === G.player) toast('Fabriek geschrapt: geen bouwplek vrij. Verover of integreer land voor nieuwe plekken' + (head.p && nx ? ' · de voortgang gaat naar het volgende item' : ''), 'war', 'noslot');
      head = n.q[0];
    }
    const amt = c === G.player && stratOn() ? stratEconomy(n) : n.ppd * (1 - navRaid(c));   // konvooiverlies door onderzeeboten (strategische stand)   // strategische stand: alleen het civiele deel gaat naar de wachtrij
    if(head){
      const it = ITEMS[head.k], cost = itemCost(c, head.k);
      head.p = Math.min(cost, head.p + amt);
      head.wait = false;
      if(head.p >= cost){
        if(it.kind === 'unit' && (UCNT[c] || 0) >= armyCap(c)) head.wait = 'cap';
        else if(it.kind === 'air' && (ACNT[c] || 0) >= airCap(c)) head.wait = 'air';
        else if(it.kind === 'fab' && !(head.at && G.ctrl[head.at] === c && slotFree(head.at) >= FAB_MIN) && !bestFab(c)) head.wait = 'slot';
        else { n.q.shift(); complete(c, head.k, head.at); if(it.kind === 'unit') UCNT[c] = (UCNT[c] || 0) + 1; else if(it.kind === 'air') ACNT[c] = (ACNT[c] || 0) + 1; }
      }
    }
  }
  if(initOnly) return;
  // melding als veroverd land geïntegreerd raakt (meer mankracht en fabrieksopbrengst)
  if(G.day % 10 === 0 && G.player && nat(G.player).alive){
    let ni = 0; for(const p of owned(G.player)) if(P[p].c !== G.player && integ(p)) ni++;
    if(G.intN != null && ni > G.intN) toast((ni - G.intN) + ' veroverde provincie' + (ni - G.intN === 1 ? '' : 's') + ' geïntegreerd: meer mankracht (legerlimiet ' + armyCap(G.player) + ') en fabrieken op 75%', 'good');
    G.intN = ni;
  }
  const contested = new Set();
  for(const u of G.units) if(u.att) contested.add(u.att);
  computeSupply();
  const stack = {}, parked = {};
  for(const u of G.units) if(G.ctrl[u.loc] === u.c){ const k = u.loc; const mv = u.path.length && !u.att; stack[k] = (stack[k] || 0) + (mv ? 0.5 : 1); if(!mv) parked[k] = (parked[k] || 0) + 1; }   // op doortocht: half zo zwaar
  const over = {};
  for(const k in stack){
    const c = G.ctrl[k]; let cap = supCap(k, c);
    if(stack[k] <= cap) continue;
    for(const n of ADJ[k]) if(G.ctrl[n] === c && !SEA.has(ek(k, n))) cap += 0.5 * Math.max(0, supCap(n, c) - (stack[n] || 0));
    if(stack[k] > cap) over[k] = 1.5 * (stack[k] - cap) / stack[k] * (ADJ[k].some(n => atWar(c, G.ctrl[n])) ? 0.5 : 1);   // aan het front gaat de aanvoer voor
  }
  G.over2 = over;
  // waarschuwing voor jou: te veel troepen op één plek (één keer per provincie per 30 dagen)
  if(G.day % 5 === 0 && G.player){ const me = G.player, ov = (G.ovT ||= {}), auto = nat(me).auto; let n = 0;
    for(const k in over){ if(G.ctrl[k] !== me || (ov[k] || 0) > G.day || n >= 2 || (parked[k] || 0) <= supCap(k, me)) continue;
      // met de generaal aan: alleen melden als het jouw eigen bevelen zijn die daar staan (de rest spreidt hij zelf)
      if(auto && !(IDX[k] || []).some(u => u.c === me && u.man && !u.path.length)) continue;
      ov[k] = G.day + 30; n++;
      toast('Te veel troepen in ' + plek(k) + ': ' + parked[k] + ' divisies, aanvoer voor ' + supCap(k, me) + '. Ze slijten en herstellen niet; ' + (auto ? 'geef ze aan de generaal (Generaal-knop) of verspreid ze' : 'verspreid ze'), 'war', 'over' + k); } }
  for(const u of G.units){
    if(!(u.hp <= 100)) u.hp = 100;
    const ov = over[u.loc];
    if(ov && G.ctrl[u.loc] === u.c){ if(u.hp > 35) u.hp = Math.max(35, u.hp - ov); if(!u.path.length && !u.att) entUp(u); continue; }   // te veel troepen: slijtage, geen herstel
    if(!u.path.length && !u.att){ if(!contested.has(u.loc)) entUp(u); } else u.ent = 0;   // ingraven: +1% verdediging per dag stilstaan (niet onder vuur)
    if(SUP[u.loc] === 0){ if(u.hp > 30) u.hp = Math.max(30, u.hp - 1.5); continue; }   // afgesneden: slijtage
    if(u.att || u.hp >= 100 || contested.has(u.loc)) continue;
    if(G.ctrl[u.loc] !== u.c){ if(!ov && friendly(u.c, G.ctrl[u.loc])) u.hp = Math.min(100, u.hp + 1.5); continue; }   // te gast in bevriend land: traag herstel
    if((u.enc || 0) > 10) continue;   // ingesloten: geen herstel (zie encircleTick)
    u.hp = Math.min(100, u.hp + stratHeal(u, P[u.loc].c === u.c ? 4 : 2.5));                       // bevoorraad: herstel (strategische stand: kost uitrusting)
  }
}
function complete(c, k, at){
  const n = nat(c), it = ITEMS[k];
  let where = '';
  const loc = spawnLoc(c, it.kind);
  if(it.kind === 'unit' && loc){
    const u = spawn(c, k, loc);
    where = ' · ' + plek(loc);
    if(c === G.player){
      fx(loc, 'spawn');
      if(G.rally === 'front'){
        const dest = rallyTarget(c);
        if(dest && dest !== loc){ const path = findPath(c, loc, dest, false); if(path){ u.path = path; where = ' · op weg naar ' + plek(dest); } }
      }
    }
  } else if(it.kind === 'air' && loc){
    spawnAir(c, k, loc); where = ' · basis ' + plek(loc);
    if(c === G.player) fx(loc, 'spawn');
  } else if(k === 'rocket') n.ro++;
  else if(k === 'nuke') n.nk = (n.nk || 0) + 1;
  else if(k === 'fab'){
    const tgt = at && G.ctrl[at] === c && slotFree(at) >= FAB_MIN ? at : bestFab(c);
    if(tgt){ const add = Math.min(1, slotFree(tgt)); G.fac[tgt] += FAB_ADD*add; where = ' · ' + plek(tgt) + ' (' + NF.format(facN(tgt)) + '/' + SLOTS[tgt] + ' plekken, +' + NF.format(FAB_ADD*add*0.6*yieldOf(tgt)) + ' productie per dag)'; }
    if(tgt) fxjBuilt(c, 'fab', tgt);
  }
  else if(it.kind === 'ship'){ if(c === G.player) navAddShip(k); }
  else if(it.kind === 'tech'){ n.tech[it.tech] = Math.min(3, n.tech[it.tech] + 1); TPC[c] = null; }
  if(c === G.player){
    sfx('build');
    const msg = it.kind === 'tech' ? it.name + ' ' + ROMAN[n.tech[it.tech]] + ' ontwikkeld'
      : it.kind === 'air' ? it.name + ' gereed' + where
      : it.kind === 'fab' ? 'Nieuwe fabriek' + where
      : it.kind === 'rocket' ? 'Raket gereed (' + n.ro + ' op voorraad)'
      : it.kind === 'nuke' ? 'Kernbom gereed (' + n.nk + ' op voorraad). Inzetten via Acties → Kernaanval'
      : it.name + ' gereed' + where;
    toast(msg, 'good');
  }
}
function rallyTarget(c){
  const own = owned(c);
  const war = own.filter(p => ADJ[p].some(n => atWar(c, G.ctrl[n])));
  const pool = war.length ? war : own.filter(p => ADJ[p].some(n => G.ctrl[n] !== c));
  if(!pool.length) return null;
  const cnt = {};
  for(const u of G.units) if(u.c === c){ const k = u.path.length ? u.path[u.path.length-1] : u.loc; cnt[k] = (cnt[k]||0) + 1; }
  let best = null, bs = Infinity;
  for(const p of pool){
    let threat = 1;
    for(const n of ADJ[p]) if(G.ctrl[n] !== c && (war.length ? atWar(c, G.ctrl[n]) : true)) threat += (IDX[n]||[]).filter(v => v.c === G.ctrl[n]).length;
    const s = (cnt[p]||0) / threat;
    if(s < bs){ bs = s; best = p; }
  }
  return best;
}

/* ================= luchtmacht ================= */
function airTick(){
  for(const w of G.air){
    if(G.ctrl[w.base] !== w.c){
      const nb = spawnLoc(w.c, "air");
      if(nb){ w.base = nb; w.zone = null; if(w.c === G.player) toast(AIR[w.t].name + ': basis verloren, uitgeweken naar ' + plek(nb), 'war', 'rebase'); }
      else { w.dead = true; continue; }
    }
    w.z = (w.zone && distKm(w.base, w.zone) <= AIR[w.t].range) ? w.zone : w.base;
    w.eng = false;
  }
  const ws = G.air.filter(w => !w.dead);
  const byC = {};
  for(const w of ws) (byC[w.c] ||= []).push(w);
  for(const a of ws){
    if(a.t !== 'fi' || a.hp <= 0) continue;
    const m = 3.4 * a.hp/100 * (1 + 0.15*nat(a.c).tech.air);
    for(const e of enemiesOf(a.c)) for(const b of (byC[e] || [])){
      if(dist(a.z, b.z) > 2*RZ) continue;
      if(b.hp <= 0) continue;
      b.hp -= m * (b.t === 'fi' ? 1 : 1.5); a.eng = b.eng = true;
    }
  }
  const strikers = ws.filter(w => w.t !== 'fi' && enemiesOf(w.c).length);
  if(strikers.length) for(const u of G.units){
    const na = compOf(u).aa || 0;
    if(!na) continue;
    for(const w of strikers) if(atWar(w.c, u.c) && dist(w.z, u.loc) <= RZ){ w.hp -= 0.5*na; w.eng = true; }
  }
  for(const w of ws){
    if(w.t !== 'bo' || w.hp <= 0 || !atWar(w.c, G.ctrl[w.z])) continue;
    G.dmg[w.z] = Math.max(G.dmg[w.z]||0, G.day + 5);
    { const v = G.ctrl[w.z]; if(G.nations[v]) nat(v).ws = clamp(nat(v).ws - 0.03, 0, 100); }
    for(const d of defendersAt(w.z)) d.hp = Math.min(d.hp, Math.max(5, d.hp - 1.5*w.hp/100));
    if(Math.random() < 0.03) G.fac[w.z] = Math.max(0, G.fac[w.z] - 0.1);
    w.eng = true;
  }
  for(const w of ws){
    if(w.hp <= 0){
      w.dead = true;
      if(w.c === G.player) toast('Eskader ' + AIR[w.t].name.toLowerCase() + ' neergeschoten boven ' + plek(w.z), 'war', 'airloss');
      UI.selAir.delete(w.id);
    } else if(!w.eng && w.hp < 100) w.hp = Math.min(100, w.hp + 2.5);
  }
  if(G.air.some(w => w.dead)) G.air = G.air.filter(w => !w.dead);
}
function orderAir(p){
  const {ok, reb, far} = act('vlieg', [...UI.selAir], p) || {};
  if(reb) toast('Basis verplaatst naar ' + plek(p), 'good');
  else if(ok) toast('Missiezone: ' + plek(p), 'good');
  if(far && !ok && !reb) toast('Buiten bereik. Tik een eigen provincie dichterbij om de basis te verplaatsen', 'war', 'bad');
  renderAll();
}

/* ================= gevechten ================= */
let PREVB = {};
function battles(){
  const by = {};
  for(const u of G.units){
    if(!u.att) continue;
    const t = u.att, own = G.ctrl[t];
    if(own === u.c || friendly(u.c, own)){ u.att = null; u.air = false; continue; }
    if(!atWar(u.c, own) || !dipBase(u.c, u.loc, own) || (!u.air && !ADJ[u.loc].includes(t))){ u.att = null; u.air = false; u.path = []; continue; }
    (by[t] ||= []).push(u);
  }
  G.battles = [];
  for(const t in by){
    const atts = by[t], own = G.ctrl[t];
    const main = atts[0].c;
    const defs = defendersAt(t, main);
    if(!defs.length){
      for(const a of atts){
        if(a.air){ capture(t, a.c); a.loc = t; a.att = null; a.air = false; a.path = []; continue; }
        a.att = null; if(a.path[0] !== t) a.path = [t]; a.prog = 0.6;
      }
      continue;
    }
    // frontbreedte: alleen de voorste linie vecht (de sterkste die passen), de rest staat klaar
    const W = widthOf(t);
    const fA = frontPick(atts.map(a => [a, atkPlain(a) * (nat(a.c).blitz > G.day ? 1.35 : 1) * seaMul(a, a.loc, t) * atkMods(a, a.loc, t), uWid(a, a.loc, t)]), W);
    const fD = frontPick(defs.map(d => [d, defPlain(d, t) * ((G.shock && G.shock[t] > G.day) ? 0.75 : 1), 1]), W);
    const aaD = fD.reduce((s2, x) => s2 + (compOf(x[0]).aa || 0), 0)/5, aaA = fA.reduce((s2, x) => s2 + (compOf(x[0]).aa || 0), 0)/5;
    const amA = airMul(main, own, t, aaD), amD = airMul(own, main, t, aaA);
    let aPow = 0, dPow = 0, dAtk = 0, artF = 0;
    for(const x of fA){ aPow += x[1] * amA; artF += frOf(x[0]).art; }
    for(const x of fD){ dPow += x[1] * amD; dAtk += atkPlain(x[0]) * amD; }
    // verdediging blokkeert (hoe sterker de stelling, hoe minder er doorkomt), maar terugschieten doen ze met hun aanvalskracht
    const ratio = aPow / Math.max(1e-6, dPow), block = Math.pow(clamp(ratio, 0.2, 1.4), 0.7), ret = Math.pow(clamp(1 / ratio, 0.6, 2.2), 0.3);   // sterke stelling: minder schade erin, iets meer eruit
    // grote overmacht (2:1) voelt als zekere winst: dan ook duidelijk minder eigen verlies
    const crush = ratio >= 2 ? 0.5 : ratio >= 1.4 ? 0.8 : 1;
    const toDef = Math.max(0, aPow * 0.42 * block * rnd(0.8, 1.2)), toAtt = Math.max(0, dAtk * 0.36 * ret * rnd(0.8, 1.2) * crush);
    for(const x of fD) x[0].hp -= toDef / fD.length;
    for(const x of fA) x[0].hp -= toAtt / fA.length;
    // onder vuur: ingraven brokkelt af, en artillerie sloopt de bunkers
    for(const d of defs) d.ent = Math.max(0, (d.ent || 0) - 3);
    if(G.forts[t]){ const fd = (G.fdm ||= {}); fd[t] = (fd[t] || 0) + 0.02 + 0.25 * artF / Math.max(1, fA.length); if(fd[t] >= 1){ fd[t] = 0; G.forts[t]--; if(main === G.player || own === G.player) toast('Bunkerlinie bij ' + plek(t) + ' kapotgeschoten (nog niveau ' + G.forts[t] + ')', own === G.player ? 'war' : 'good'); if(!G.forts[t]) delete G.forts[t]; } }
    for(const a of atts){
      if(a.hp <= 0){ a.dead = true; kill(own, a.c); if(a.c === G.player){ G.stats.lost++; toast('Divisie gesneuveld bij ' + plek(t), 'war', 'kia'); } }
      else if(a.hp < 20){ a.att = null; a.air = false; a.path = []; }
    }
    let held = 0;
    for(const d of defs){
      if(d.hp <= 0){ d.dead = true; kill(main, d.c); if(d.c === G.player) G.stats.lost++; continue; }
      if(d.hp < fallAt(d)){
        const opts = ADJ[t].filter(n => G.ctrl[n] === d.c && !by[n]);
        const fall = opts.length ? opts : ADJ[t].filter(n => G.ctrl[n] === d.c);
        if(!fall.length) for(const n of ADJ[t]) if(G.ctrl[n] !== d.c && friendly(d.c, G.ctrl[n]) && !LONG.has(ek(t, n))) fall.push(n);   // geen eigen land meer: uitwijken naar bevriend gebied
        if(fall.length){ const w = wijk(d, fall); d.loc = w[0]; d.path = w.slice(1); d.prog = 0; d.att = null; }
        else { d.dead = true; kill(main, d.c); if(d.c === G.player){ G.stats.lost++; toast('Divisie omsingeld in ' + plek(t), 'war', 'kia'); } }
        continue;
      }
      held++;
    }
    const live = atts.filter(a => !a.dead && a.att === t);
    if(!held && live.length){
      const best = live.reduce((x,y) => y.hp > x.hp ? y : x);
      capture(t, best.c);
      // alleen wat de aanvoer aankan trekt de provincie in (de generaal en de AI); de rest blijft staan als reserve. Jouw eigen bevel gaat altijd mee
      const mv = live.filter(a => a.c === best.c).sort((x, y) => (y.man ? 1 : 0) - (x.man ? 1 : 0) || (y.path[0] === t) - (x.path[0] === t) || y.hp - x.hp);
      const lim = Math.max(4, Math.floor(supCap(t, best.c) * FRONT_MUL)); let k = 0;
      for(const a of live){
        if(a.c !== best.c){ a.att = null; a.air = false; continue; }
      }
      for(const a of mv){
        a.att = null; a.air = false;
        if(a.man || k < lim){ a.loc = t; a.prog = 0; if(a.path[0] === t) a.path.shift(); k++; }
        else { a.path = []; a.prog = 0; }
      }
    } else if(live.length){
      G.battles.push({t, from:live[0].loc, att:main, def:own, r: aPow/(aPow + dPow), air:live.some(a => a.air), w:W, fa:fA.length, fd:fD.length, ra:live.length - fA.length, rd:Math.max(0, held - fD.length)});
    }
  }
  if(G.player && G.battles.some(b => (b.att === G.player || b.def === G.player) && !PREVB[b.t])) sfx('battle');
  PREVB = {}; for(const b of G.battles) PREVB[b.t] = 1;
  if(G.units.some(u => u.dead)){
    G.units = G.units.filter(u => !u.dead);
    for(const id of [...UI.sel]) if(!unitById(id)) UI.sel.delete(id);
  }
}
// waarheen trekt een geslagen divisie zich terug? Liefst naar een plek zonder vijand ernaast, en op een fijne kaart loopt ze daarna nog een provincie door: de
// provincies zijn er kleiner, en anders staat de achtervolger er de volgende dag alweer
function wijk(d, fall){
  const eng = p => ADJ[p].reduce((s, n) => s + (atWar(d.c, G.ctrl[n]) ? 1 + (IDX[n] || []).length : 0), 0), a = fall.slice().sort((x, y) => eng(x) - eng(y) || (IDX[x] || []).length - (IDX[y] || []).length)[0], r = [a];
  for(let i = 1, p = a; i < stap(1); i++){ const v = ADJ[p].filter(n => G.ctrl[n] === d.c && n !== d.loc && !r.includes(n) && !SEA.has(ek(p, n)) && !eng(n)).sort((x, y) => (IDX[x] || []).length - (IDX[y] || []).length)[0]; if(!v) break; r.push(p = v); }
  return r;
}
// verloren divisies tellen voor de oorlogspunten van de winnaar en drukken de steun van de verliezer
function kill(k, v){ const key = k + '>' + v; (G.kill ||= {})[key] = (G.kill[key] || 0) + 1; const n = G.nations[v]; if(n) n.ws = clamp(n.ws - 10 / Math.max(10*DIVF, armyCap(v)), 0, 100); }
function canDrop(u, p){
  return u.t === 'para' && !u.att && !u.path.length && (u.dropCd||0) <= G.day && atWar(u.c, G.ctrl[p]) && distKm(u.loc, p) <= PARA_KM && dipBase(u.c, u.loc, G.ctrl[p]) && (!stratOn() || paraAir(u.c, p));   // ook door de lucht: een neutraal doorgangsland is geen uitvalsbasis
}
function doDrop(u, p){
  u.dropCd = G.day + 30;
  const fe = cover(G.ctrl[p], p, 'fi'), fo = cover(u.c, p, 'fi');
  const sup = fe + fo > 0 ? fe/(fe + fo) : 0;
  u.hp = Math.max(25, u.hp - 30*sup);
  buildIdx();
  if(!defendersAt(p).length){
    const before = OOSP.length; capture(p, u.c); u.loc = p; u.path = []; u.att = null;
    computeSupply(true);
    const cut = OOSP.filter(q => atWar(u.c, G.ctrl[q])).length;
    if(u.c === G.player && cut) toast('Luchtlanding: ' + cut + ' vijandelijke provincie' + (cut === 1 ? '' : 's') + ' afgesneden van de aanvoer', 'good');
  }
  else {
    u.att = p; u.air = true; u.path = [];
    for(const d of defendersAt(p)) d.ent = 0;
    (G.shock ||= {})[p] = G.day + 10;
    if(u.c === G.player) toast('Luchtlanding bij ' + plek(p) + ': verdedigers verrast, 10 dagen −25%', 'good');
  }
  fx(p, 'para');
}

/* ================= oorlogsverloop: sterren, overgavemeter, laatste verzet, overgave en vrede ================= */
// Elke provincie heeft 1 tot 3 sterren: hoofdstad en wereldsteden 3, grote steden 2, de rest 1 (starOf). Wat ze samen waard zijn staat in SW (starSum):
// een stad telt drie keer zo zwaar als platteland. Hoe meer daarvan een land kwijt is, hoe voller zijn overgavemeter. Lage oorlogssteun vult hem sneller.
const TRUCE = 365;
const truceLeft = (a, b) => Math.max(0, ((G.truce || {})[wk(a, b)] || 0) - G.day);
const starOf = p => STAR[p] || 1;
const starSum = ps => { let s = 0; for(const p of ps) s += SW[p]; return s; };
// het grondgebied waarmee een land de oorlog in ging; in vrede gewoon wat het nu heeft
function baseOf(c){ const n = nat(c); return n.base && n.base.length ? n.base : owned(c); }
function baseTick(){ for(const c of CIDS){ const n = nat(c); if(n.alive && !enemiesOf(c).length) n.base = owned(c).slice(); } }
const surrLim = c => 0.5 + 0.3 * clamp(nat(c).ws, 0, 100) / 100 + (c === G.player ? (D().meSurr || 0) : 0);   // 50% bij geen steun, 80% bij volle steun; jij houdt het op lagere niveaus langer vol
// het hart van een land: het samenhangende stuk (over land en korte zeeroutes) met de hoofdstad;
// overzees gebied telt voor een vijfde, anders kan een land met verre eilanden nooit capituleren
const MAINC = new WeakMap();
function mainW(c){
  const b = baseOf(c), hit = MAINC.get(b);
  if(hit && hit.n === b.length) return hit;
  const inB = new Set(b), seen = new Set(), cap = CN[c].cap;
  let best = null, bs = -1;
  for(const p of b){
    if(seen.has(p)) continue;
    const comp = [p]; seen.add(p);
    for(let i = 0; i < comp.length; i++) for(const n of ADJ[comp[i]]) if(inB.has(n) && !seen.has(n)){ seen.add(n); comp.push(n); }
    const sc = comp.includes(cap) ? Infinity : starSum(comp);
    if(sc > bs){ bs = sc; best = comp; }
  }
  const main = new Set(best || []), w = new Float64Array(b.length); let tot = 0;
  for(let i = 0; i < b.length; i++){ w[i] = SW[b[i]] * (main.has(b[i]) ? 1 : 0.2); tot += w[i]; }
  const res = {n: b.length, w, tot};
  MAINC.set(b, res);
  return res;
}
let METC = {day:-1, m:{}};
function meterOf(c){
  if(METC.day !== G.day || METC.v !== CTRLV || METC.w !== WARV || METC.g !== G) METC = {day:G.day, v:CTRLV, w:WARV, g:G, m:{}};
  let r = METC.m[c]; if(r === undefined) r = METC.m[c] = meterOf0(c); return r;
}
function meterOf0(c){
  if(!G.nations[c] || !alive(c) || !enemiesOf(c).length) return 0;
  const b = baseOf(c), m = mainW(c);
  let lost = 0;
  for(let i = 0; i < b.length; i++) if(G.ctrl[b[i]] !== c) lost += m.w[i];
  if(!m.tot) return 0;
  const base = lost / m.tot / surrLim(c) + (nat(c).nkS || 0);   // + de schok van een kernaanval
  // kansloos: een vijand die vele malen sterker is laat de meter sneller vollopen (tot +30%);
  // na een half jaar oorlog tegen een overmacht van 4× of meer ook zonder landverlies (onderhandelen wordt dan zinvol)
  let ep = 0, old = 0; for(const e of enemiesOf(c)){ ep += armyPow(e); old = Math.max(old, G.day - (G.wars[wk(c, e)] ?? G.day)); }
  const ratio = ep / Math.max(1, armyPow(c));
  if(base <= 0.05) return base + (old >= 180 ? clamp((ratio - 4) / 12, 0, 0.35) : 0);
  return base + clamp((ratio - 2.5) / 10, 0, 0.3);
}
const pct = m => Math.max(0, Math.min(100, Math.round(100*m)));
const occBy = (a, b) => baseOf(b).filter(p => G.ctrl[p] === a);   // wat a bezet van het gebied van b
// welke bezette provincies de verliezer afstaat: tot zijn meterstand (in sterren), grensprovincies eerst
function pickDeal(ps, frac, gainer){
  if(!ps.length || frac <= 0) return [];
  const lim = Math.min(1, frac) * starSum(ps) + 1e-6, home = new Set(baseOf(gainer));
  const sc = p => (ADJ[p].some(q => home.has(q)) ? 10 : 0) + starOf(p);
  const out = []; let s = 0;
  for(const p of ps.slice().sort((x, y) => sc(y) - sc(x))){ const v = SW[p]; if(s + v <= lim){ out.push(p); s += v; } }
  return out;
}
const plist = ps => ps.length <= 3 ? ps.map(p => plek(p)).join(', ') : ps.slice(0, 2).map(p => plek(p)).join(', ') + ' en ' + (ps.length - 2) + ' andere';
// troepen die na een vrede op vreemd gebied staan, trekken terug naar het dichtstbijzijnde eigen gebied
function relocate(c){
  const own = owned(c);
  for(const u of G.units){
    if(u.c !== c || G.ctrl[u.loc] === c || friendly(c, G.ctrl[u.loc])) continue;
    let best = null, bd = Infinity;
    for(const q of own){ const d2 = dist(u.loc, q); if(d2 < bd){ bd = d2; best = q; } }
    if(best){ u.loc = best; u.path = []; u.att = null; u.air = false; u.prog = 0; u.g = null; } else u.dead = true;
  }
  if(G.units.some(u => u.dead)){ G.units = G.units.filter(u => !u.dead); for(const id of [...UI.sel]) if(!unitById(id)) UI.sel.delete(id); }
  for(const w of G.air) if(w.c === c && G.ctrl[w.base] !== c){ const nb = spawnLoc(c, "air"); if(nb){ w.base = nb; w.z = nb; w.zone = null; } }
}
// statistiek: hoe oorlogen eindigen (voor de balans, niet in beeld)
function endLog(k, a, b){ const d = G.day - (G.wars[wk(a, b)] ?? G.day); const e = (G.ends ||= {})[k] ||= [0, 0]; e[0]++; e[1] += d; }
// vredesverdrag: a houdt keepA (uit het gebied van b), b houdt keepB (uit dat van a); de rest gaat terug.
// Daarna geldt een verdrag van een jaar.
function settle(a, b, keepA, keepB, days){
  const kA = new Set(keepA || []), kB = new Set(keepB || []);
  const ba = baseOf(a).slice(), bb = baseOf(b).slice();
  // eerst bepalen wat er wisselt, dan pas wisselen: een provincie die in het gebied van beide landen staat, gaat één keer over (niet heen en meteen terug)
  const toB = bb.filter(p => G.ctrl[p] === a && !kA.has(p)), toA = ba.filter(p => G.ctrl[p] === b && !kB.has(p)), sB = new Set(toB), sA = new Set(toA);
  for(const p of toB) setCtrl(p, b);
  for(const p of toA) setCtrl(p, a);
  nat(a).base = [...new Set(ba.filter(p => !kB.has(p) && !sB.has(p)).concat([...kA]))];   // na de vrede staat geen provincie meer in beide gebieden
  nat(b).base = [...new Set(bb.filter(p => !kA.has(p) && !sA.has(p)).concat([...kB]))];
  ownDirty = true;
  makePeace(a, b, true);
  relocate(a); relocate(b);
  (G.truce ||= {})[wk(a, b)] = G.day + (days || TRUCE);
}
function annex(c, by){
  const n = nat(c), me = G.player;
  fxjFall(c, by);   // effect: sterrenregen rond de hoofdstad
  dipOnFall(c);
  if(by === me && n.total) annexAE(c, occBy(me, c));
  // wie de provincies nu heeft, houdt ze voorgoed
  for(const p of baseOf(c)){ const k = G.ctrl[p]; if(k !== c && G.nations[k] && nat(k).base && nat(k).base.length && !nat(k).base.includes(p)) nat(k).base.push(p); }
  G.units = G.units.filter(u => u.c !== c);
  G.air = G.air.filter(w => w.c !== c);
  for(const k of Object.keys(G.wars)) if(k.split('|').includes(c)){ const [x, y] = k.split('|'); endLog('ingelijfd', x, y); delete G.wars[k]; }
  if(G.cards) G.cards = G.cards.filter(cd => cd.e !== c);
  const wasFoe = atWar(me, c);
  if(n.nkAim){ delete n.nkAim; overDirty = true; sheetSig = ''; }   // een ingelijfd land dreigt niet meer met een kernaanval
  n.alive = false; n.q = []; n.base = [];
  warsChanged(); if(wasFoe) baseDirty = true;
  if(c === me){ gameOver('lost'); return; }
  if(by === me) G.stats.caps++;
  if(by === me || MAPNAME === 'europe' || MAJORS.has(c)) toast(cname(c) + ' is volledig veroverd' + (by ? ' door ' + (by === me ? 'jou' : cname(by)) : ''), by === me ? 'good' : '');
}
// agressie bij de buren voor gebied dat je in een vrede houdt: een heel land kost zo'n 36
function aeMult(prev){ const me = G.player, w = G.aggr[wk(me, prev)]; return !w ? 1 : w.a === me ? (w.just ? 0.5 : 1.4) : 0.3; }
function aeFor(prev, ps, extra){
  const me = G.player;
  const v = (ps.length ? 36 * starSum(ps) / Math.max(1, starSum(baseOf(prev))) : 0) * aeMult(prev) + (extra || 0);
  const nb = new Set(neighbors(prev)), add = {};
  for(const x of CIDS){
    if(x === me || x === prev || !alive(x) || atWar(x, me)) continue;
    const f = nb.has(x) ? 1 : distKm(CN[x].cap, CN[prev].cap) < AE_R() ? 0.35 : 0;
    if(f) add[x] = v * f;
  }
  return {v, add};
}
function annexAE(prev, ps, extra){ const r = aeFor(prev, ps, extra); for(const x in r.add) addAE(x, r.add[x]); return r.v; }
function aePreview(prev, ps, extra){
  const r = aeFor(prev, ps, extra); let top = 0, who = null;
  for(const x in r.add){ const t = (G.ae[x] || 0) + r.add[x]; if(t > top){ top = t; who = x; } }
  return {v:r.v, top:Math.min(100, top), who};
}
// laatste verzet: bij 75% roept een land de noodtoestand uit, één keer per oorlog
/* ---- omsingeling: wie volledig is ingesloten door vijandelijk land (geen eigen of bevriende buurprovincie over land), krijgt geen
   aanvoer, versterkingen of rust meer. Divisies daar verliezen elke dag kracht (tot 25%) en hun ingraving; zo valt een ingesloten
   restant uiteindelijk ook als het in het begin te sterk was. Over zee bevoorraden kan alleen via een eigen haven met een zeeroute. ---- */
function encircleTick(){
  if(!G.units.length) return;
  const seen = {};
  for(const u of G.units){
    const c = u.c, p = u.loc; if(u.att || u.path.length) continue;
    const k = c + '|' + p; let enc = seen[k];
    if(enc === undefined){
      enc = false;
      if(enemiesOf(c).length && (G.ctrl[p] === c || friendly(c, G.ctrl[p]))){
        let nb = 0, foe = 0;
        for(const q of ADJ[p]){ const o = G.ctrl[q]; if(SEA.has(ek(p, q))){ if(o === c) { nb = -1; break; } continue; } nb++; if(atWar(c, o)) foe++; }
        enc = nb > 0 && foe === nb;
      }
      seen[k] = enc;
    }
    if(!enc) continue;
    u.enc = (u.enc || 0) + 1;
    if(u.enc > 10 && u.hp > 25){ u.hp = Math.max(25, u.hp - 1.2); u.ent = 0; }   // eerst tien dagen voorraad, daarna slijten
  }
  for(const u of G.units) if(u.enc && !seen[u.c + '|' + u.loc]) u.enc = 0;
  // na twee maanden uitgehongerd (op de bodem en 70 dagen ingesloten): de ingesloten troepen geven zich over
  const gone = {};
  for(const u of G.units) if((u.enc || 0) >= 70 && u.hp <= 26){
    const by = ADJ[u.loc].map(q => G.ctrl[q]).find(o => atWar(u.c, o)); if(!by) continue;
    u.dead = true; kill(by, u.c); (gone[u.loc] ||= {c:u.c, by, n:0}).n++;
  }
  for(const p in gone){ const g = gone[p], me = G.player;
    if(g.c === me || g.by === me || isAlly(g.by)) toast((g.c === me ? 'Je ingesloten troepen in ' : 'Ingesloten troepen van ' + cname(g.c) + ' in ') + plek(p) + ' geven zich over: ' + g.n + (g.n === 1 ? ' divisie' : ' divisies'), g.c === me ? 'war' : 'good', 'enc' + p); }
  if(Object.keys(gone).length){ G.units = G.units.filter(u => !u.dead); for(const id of [...UI.sel]) if(!unitById(id)) UI.sel.delete(id); buildIdx(); }
}
function lastStand(c){
  const n = nat(c), me = G.player;
  n.ls = G.day; n.lsT = G.day + 60;
  n.ws = clamp(n.ws + 8, 0, 100);
  const own = owned(c);
  const front = own.filter(p => ADJ[p].some(q => atWar(c, G.ctrl[q])));
  const spots = front.concat(own.filter(p => !front.includes(p)));
  const k = dvs(clamp(Math.round(oudN(own) / 3), 1, 4));
  for(let i = 0; i < k && spots.length; i++) spawn(c, 'mil', spots[i % spots.length]);
  if(c === me){ toast('Noodtoestand: ' + k + ' milities, steden +20% verdediging, steun +8%', 'war', 'ls'); if(spots[0]) fx(spots[0], 'spawn'); }
  else if(atWar(me, c)) toast(cname(c) + ' roept de noodtoestand uit: ' + k + ' milities en zwaar verdedigde steden', 'war', 'ls' + c);
}
// overgave: bij 100% legt het leger de wapens neer
function surrender(c){
  const n = nat(c), me = G.player;
  if(c === me){ G.mySurrCd = G.day + 60; queueCard({k:'mysurr'}); return; }
  dipOnFall(c);
  const ens = enemiesOf(c).slice();
  n.sur = G.day;
  n.surN = [G.units.reduce((s, u) => s + (u.c === c), 0), G.air.reduce((s, w) => s + (w.c === c), 0)];   // zoveel divisies en eskaders legden de wapens neer
  G.units = G.units.filter(u => u.c !== c);
  G.air = G.air.filter(w => w.c !== c);
  for(const id of [...UI.sel]) if(!unitById(id)) UI.sel.delete(id);
  n.q = []; n.ws = Math.min(n.ws, 35); n.cp = Math.min(n.cp, 20);
  const loud = MAPNAME === 'europe' || MAJORS.has(c);
  for(const e of ens){
    if(e === me) continue;
    const left = owned(c).length;
    if(left <= 1 && MAJORS.has(e) && Math.random() < 0.5){ n.total = 1; continue; }   // een grootmacht lijft soms het laatste restje in
    endLog('overgave', e, c); settle(e, c, occBy(e, c), [], 730);   // een verslagen land krijgt twee jaar om op te krabbelen
    rumpArmy(c);
    if(loud && !ens.includes(me)) toast(cname(c) + ' capituleert voor ' + cname(e), '');
  }
  if(ens.includes(me) && atWar(me, c)){ queueCard({k:'surr', e:c}); toast(cname(c) + ' capituleert: beslis wat er gebeurt', 'good', 'surr' + c); }
}
// na de vrede houdt een verslagen land een klein restleger (zoals Duitsland na 1919)
function rumpArmy(c){
  if(!alive(c) || enemiesOf(c).length || G.units.some(u => u.c === c)) return;
  const own = owned(c).slice().sort((x, y) => inDmz(x) - inDmz(y)), k = dvs(clamp(Math.round(oudN(own) / 3), 1, 3));   // liefst buiten een gedemilitariseerde grensstrook
  for(let i = 0; i < k && own.length; i++) spawn(c, 'inf', own[i % own.length], 70);
}
// jij eist onvoorwaardelijke overgave: de oorlog gaat door tegen milities, tot je het hele land hebt
function fightOn(e){
  const me = G.player, n = nat(e);
  n.total = 1;
  const own = owned(e), k = dvs(clamp(Math.round(oudN(own)), 1, 8));
  for(let i = 0; i < k; i++) spawn(e, 'mil', own[i % own.length]);
  for(const x of neighbors(e)) if(x !== me) addAE(x, 8 * aeMult(e));
  toast('Onvoorwaardelijke overgave: verover de rest van ' + cname(e) + '. De buren kijken angstig toe.', 'war');
}
// jij capituleert: elke vijand houdt wat hij bezet; de sterkste legt ook herstelbetalingen, ontwapening en een grensstrook op
function capitulateMe(){
  const me = G.player, n = nat(me), Ts = capTerms(), res = [];
  if(!Ts.length) return;
  // de vijand die de sancties oplegt tekent als laatste: ontwapening en grensstrook gelden dan voor de definitieve grenzen
  for(const i of Ts.map((T, i) => i).sort((x, y) => sancOn(Ts[x].s).length - sancOn(Ts[y].s).length || x - y)) res[i] = applyTerms(Ts[i]);
  const parts = res.filter(Boolean);
  n.ws = 45;
  G.stats.capd = (G.stats.capd || 0) + 1;
  clearSel();
  toast('Je capituleert: de vijand houdt wat hij bezet en legt je zijn voorwaarden op', 'war', 'cap-me');
  peaceCard('Capitulatie getekend', parts);
}
// ---- vredesconferentie ----
function confInit(e){
  const me = G.player, occ = occBy(me, e), os = starSum(occ);
  const kills = (G.kill || {})[me + '>' + e] || 0;
  const c = {e, occ, pts: Math.round(os + Math.min(os, Math.floor(kills / 2 / DIVF)) + 3), kills, sel:new Set(), s:{}, preset:null, rev:0};
  confPreset(c, 'alles');
  return c;
}
const confUsed = c => starSum([...c.sel]) + sancOn(c.s).reduce((t, k) => t + SANC[k].cost, 0);
function confPreset(c, k){
  const home = new Set(baseOf(G.player));
  c.sel = new Set(); c.s = {}; c.rev = (c.rev || 0) + 1;
  const add = x => { if(sancOk(c, x) && confUsed(c) + SANC[x].cost <= c.pts) c.s[x] = true; };
  if(k === 'alles'){ c.occ.forEach(p => c.sel.add(p)); add('rep'); }
  else if(k === 'grens'){ c.occ.filter(p => ADJ[p].some(q => home.has(q))).forEach(p => c.sel.add(p)); ['rep', 'trib', 'dmz'].forEach(add); }
  else if(k === 'veilig') ['trib', 'dem', 'rep', 'dmz', 'pact', 'reg'].forEach(add);
  c.preset = k;
}
// een sanctie aan- of uitzetten; een vazal sluit herstelbetalingen en garantie in
function confToggle(c, k){
  c.rev = (c.rev || 0) + 1; c.preset = null;
  if(c.s[k]){ delete c.s[k]; return true; }
  c.s[k] = true;
  if(k === 'vas'){ delete c.s.trib; delete c.s.pact; }
  else if(k === 'trib' || k === 'pact') delete c.s.vas;
  if(confUsed(c) > c.pts){ delete c.s[k]; return false; }
  return true;
}
function repAmount(e){ return Math.round((0.3 * (CN[e].f || 1) + 0.5) * 10) / 10; }
function signConf(c){
  const me = G.player, e = c.e;
  if(!atWar(me, e)) return;
  const r = applyTerms(confTerms(c));
  if(r) peaceCard('Vrede met ' + cname(e), [r]);
}
// ---- onderhandelen: wat accepteert de vijand nu? ----
const WHITE_MIN = 45;   // zoveel dagen moet een oorlog duren voor de vijand over een witte vrede wil praten
function dealInfo(e){
  const me = G.player, mE = meterOf(e), mM = meterOf(me), dur = G.day - (G.wars[wk(me, e)] ?? G.day);
  const occ = occBy(me, e), lost = occBy(e, me);
  const keep = mE > mM ? pickDeal(occ, Math.min(0.95, mE), me) : [];
  const white = dur >= WHITE_MIN && (mE >= mM - 0.05 || (dur > 365 && Math.abs(mE - mM) < 0.3));   // niet in de eerste weken: een verse oorlogsverklaring, coalitie of verdragsbreuk is niet met één klik weg (zelfde drempel als aiCards)
  const give = mM > mE + 0.1 ? pickDeal(lost, mM, e) : [];
  return {mE, mM, dur, occ, lost, keep, white, give, ks: keep.length ? loseSanc(mE) : {}, gs: give.length ? aiSanc(e, mM) : {}};
}
function playerDeal(e, kind){
  const me = G.player;
  if(!atWar(me, e)) return false;
  const T = dealTerms(e, kind);
  if(!T) return false;
  const r = applyTerms(T);
  if(r) peaceCard((kind === 'white' ? 'Witte vrede met ' : 'Vrede met ') + cname(e), [r]);
  return !!r;
}
// ---- beslissingskaarten ----
function queueCard(cd){
  G.cards ||= [];
  if(G.cards.some(x => x.k === cd.k && x.e === cd.e)) return;
  cd.day = G.day; ntfAdd(cd);
  sfx(cd.k === 'mysurr' ? 'lose' : 'card');
  cardSig = '';
}
const cardOpen = () => !!(G && G.cards && G.cards.length);
/* ---- beslissingen bovenaan als een melding: alleen wat dringend is pauzeert en klapt open; de rest staat als één regel bovenaan ---- */
// dringend: een vijand capituleert (en de conferentie), je eigen capitulatie, bevestiging van een kernaanval
const ntfUrg = cd => !!cd && !cd.dip && (cd.k === 'surr' || cd.k === 'conf' || cd.k === 'mysurr' || cd.k === 'nuke');
const cardBlock = () => cardOpen() && ntfUrg(G.cards[0]);   // houdt de rest van de interface tegen
const NTF_TTL = 14;   // onbeantwoord na zoveel dagen = afgeslagen
function ntfAdd(cd, front){
  G.cards ||= [];
  const urg = ntfUrg(cd), i = front ? 0 : urg ? G.cards.findIndex(x => !ntfUrg(x)) : -1;
  if(i >= 0) G.cards.splice(i, 0, cd); else G.cards.push(cd);
  if(urg && !G.paused){ G.paused = true; G.cardPause = true; }
}
function resolveCard(choice){
  const cd = G.cards && G.cards[0]; if(!cd) return;
  const me = G.player, e = cd.e;
  if(cd.k === 'surr' && choice === 'conf'){ cd.k = 'conf'; UI.conf = confInit(e); fitConf(e); cardSig = ''; return; }
  if(cd.k === 'conf' && choice === 'back'){ cd.k = 'surr'; UI.conf = null; cardSig = ''; return; }
  const T = (cd.k === 'offer' || cd.k === 'demand' || cd.k === 'arm') && choice === 'yes' && atWar(me, e) ? cardTerms(cd) : null;   // vóór het wegleggen: de voorwaarden zoals ze op de kaart stonden
  G.cards.shift(); cardSig = '';
  const c = UI.conf; UI.conf = null;
  if(cd.dip) dipResolve(cd, choice); else if(cd.k === 'geb') gebDoe(cd, choice); else
  if(cd.k === 'surr' && choice === 'fight' && atWar(me, e)) fightOn(e);
  else if(cd.k === 'conf' && choice === 'sign' && c) signConf(c);
  else if(cd.k === 'mysurr'){
    if(!enemiesOf(me).length){}   // de oorlog is al voorbij (vrede langs een andere weg): er valt niets te capituleren
    else if(choice === 'yes') capitulateMe();
    else { nat(me).ws = clamp(nat(me).ws + 5, 0, 100); toast('Je vecht door tot het einde', 'war'); }
  }
  else if(T){ const r = applyTerms(T); if(r) peaceCard((cd.k === 'arm' ? 'Wapenstilstand met ' : 'Vrede met ') + cname(e), [r]); }
  else if(cd.k === 'nuke' && choice === 'yes') nukeStrike(me, cd.p);
  if(!cardBlock() && G.cardPause){ G.cardPause = false; if(!(G.won && UI.winShown)) G.paused = false; }   // achter het eindverslag blijft het spel staan
}
// dagelijks: laatste verzet, overgave en volledige verovering
function warEnds(){
  baseTick();
  const me = G.player;
  for(const c of CIDS){
    if(!alive(c)) continue;
    const n = nat(c), ens = enemiesOf(c);
    if(!owned(c).length){ annex(c, ens[0] || null); continue; }
    if(!ens.length){ if(n.ls || n.sur || n.total){ n.ls = 0; n.sur = 0; n.total = 0; } continue; }
    if(n.sur || n.total) continue;
    const m = meterOf(c);
    if(m >= 0.75 && !n.ls) lastStand(c);
    else if(m >= 1 || (n.ls && m >= 0.6 && owned(c).length <= 1)){ if(c !== me) surrender(c); else if((G.mySurrCd || 0) <= G.day && !cardOpen()) surrender(c); }   // ook: alleen nog de laatste provincie
  }
  // totale overwinning: er is geen ander land meer over (bondgenoten tellen niet als tegenstander)
  if(!G.over && !G.total && alive(me) && !CIDS.some(c => c !== me && alive(c) && !isAlly(c))){
    G.total = G.day; G.won = true; G.wonDay ||= G.day; G.paused = true; UI.winShown = true; saveBest();
    toast('Totale overwinning: heel ' + MAPS[MAPNAME].name + ' is van jou', 'good', 'total'); flash('rgba(255,196,58,.5)'); sfx('win'); achOnWin(); achAward('total');
  }
  if(!G.over && !G.won){
    const share = owned(me).length / PIDS.length;
    if(share >= winShare()){ G.won = true; G.wonDay = G.day; G.paused = true; UI.winShown = true; saveBest(); toast('Overwinning: je beheerst ' + winTxt() + ' van de kaart', 'good'); flash('rgba(255,196,58,.5)'); sfx('win'); achOnWin(); }
    else if(share >= winShare()*0.85 && !G.winNear){ G.winNear = true; toast('Bijna: nog ' + (Math.ceil(PIDS.length*winShare()) - owned(me).length) + ' provincies tot de overwinning (' + Math.round(100*winShare()) + '% van de kaart)', 'good'); }
  }
}
// overwinning: deel van alle provincies; de wereldkaart is veel groter, daar ligt de lat op ruim een derde daarvan
const winShare = () => (D().win || 0.75) * (MAPNAME === 'world' ? 0.3 : 1);
const winTxt = () => winShare() >= 0.75 ? 'driekwart' : winShare() === 0.5 ? 'de helft' : Math.round(100*winShare()) + '%';
// AI-oorlogen eindigen om een reden: onderhandeling of uitputting (overgave loopt via de meter)
function aiEnds(){
  const me = G.player;
  for(const k of Object.keys(G.wars)){
    if(!(k in G.wars)) continue;
    const [a, b] = k.split('|');
    if(a === me || b === me || !alive(a) || !alive(b)) continue;
    if(nat(a).sur || nat(b).sur || nat(a).total || nat(b).total) continue;
    if(dipHold(a, b)) continue;   // bondgenoot die voor jou meevecht: geen aparte vrede zolang hij een front heeft
    const ma = meterOf(a), mb = meterOf(b);
    const [w, l, mw, ml] = ma <= mb ? [a, b, ma, mb] : [b, a, mb, ma];
    const loud = MAPNAME === 'europe' || MAJORS.has(a) || MAJORS.has(b);
    if(ml >= 0.5 && ml > mw + 0.2 && nat(l).ws < 50 && (nat(w).ws < 45 || Math.random() < 0.25)){
      const deal = pickDeal(occBy(w, l), ml, w);
      if(deal.length){ endLog('onderhandeld', w, l); settle(w, l, deal, []); if(loud) toast('Vrede: ' + cname(l) + ' staat ' + deal.length + (deal.length === 1 ? ' provincie' : ' provincies') + ' af aan ' + cname(w), ''); continue; }
    }
    const quiet = G.day - Math.max(G.wars[k], (G.wlast || {})[k] || 0), dr = G.day - G.wars[k] >= 60 && Math.random() < .3 ? aiSamen(a, b) : null;
    if(dr){ endLog('samen', a, b); settle(a, b, occBy(a, b), occBy(b, a)); if(loud || dr === me) toast(cname(a) + ' en ' + cname(b) + ' sluiten vrede: ze vrezen ' + (dr === me ? 'jou' : cname(dr)) + ' meer dan elkaar', dr === me ? 'war' : ''); continue; }
    const noFront = quiet >= 60 && !owned(a).some(p => ADJ[p].some(n => G.ctrl[n] === b));
    if(noFront || (quiet >= 150 && ((nat(a).ws < 40 && nat(b).ws < 40) || G.day - G.wars[k] > 540))){
      endLog('wapenstilstand', a, b); settle(a, b, occBy(a, b), occBy(b, a));
      if(loud) toast('Wapenstilstand: ' + cname(a) + ' en ' + cname(b) + ' zijn uitgeput', '');
    }
  }
}
// kaarten voor jou: vredesvoorstellen, eisen en wapenstilstanden
function aiCards(){
  const me = G.player; G.cardCd ||= {};
  if(cardOpen()) return;
  for(const e of enemiesOf(me)){
    if((G.cardCd[e] || 0) > G.day || nat(e).sur || nat(e).total) continue;
    const k = wk(me, e), dur = G.day - G.wars[k];
    if(dur < 45) continue;
    const mE = meterOf(e), mM = meterOf(me);
    let cd = null;
    if(mE >= 0.4 && mE > mM + 0.15 && nat(e).ws < 55){ const give = pickDeal(occBy(me, e), mE, me); if(give.length) cd = {k:'offer', e, give, s:loseSanc(mE)}; }
    else if(mM >= 0.35 && mM > mE + 0.15){ const take = pickDeal(occBy(e, me), mM, e); if(take.length) cd = {k:'demand', e, take, s:aiSanc(e, mM)}; }
    // niets meer te halen of vastgelopen: wapenstilstand (ook als er niets bezet is om af te staan, of als jullie elkaar niet kunnen bereiken)
    if(!cd){
      const quiet = G.day - Math.max(G.wars[k], (G.wlast || {})[k] || 0);
      const noFront = !owned(me).some(p => ADJ[p].some(n => G.ctrl[n] === e));
      if(quiet >= 45 && noFront){ const give = occBy(me, e); cd = give.length && mE >= 0.12 ? {k:'offer', e, give} : {k:'arm', e}; }   // geen front meer: wat je bezet houden, of wapenstilstand
      else if(quiet >= 150 && (nat(e).ws < 40 || nat(me).ws < 30 || dur > 300)) cd = {k:'arm', e};
    }
    if(cd){ G.cardCd[e] = G.day + 75; queueCard(cd); return; }
  }
}
function neighbors(c){
  owned(c);
  if(NBDAY !== G.day){ NB = {}; NBDAY = G.day; }
  if(NB[c]) return NB[c];
  const s = new Set();
  for(const p of owned(c)) for(const n of ADJ[p]){ const o = G.ctrl[n]; if(o !== c && !LONG.has(ek(p, n))) s.add(o); }
  return NB[c] = [...s].filter(alive);
}
const wgKlaar = c => G.wg[c] != null && G.wg[c] >= G.day;   // ligt er een geldig oorlogsdoel klaar? (zonder doel ook op dag 0 niet)
function declare(a, b, joining){
  if(atWar(a,b) || !alive(a) || !alive(b)) return;
  if(G.truce && truceLeft(a, b) > 0 && a !== G.player) return;   // bestand na capitulatie
  if(b === G.player && !magMij(a, joining)) return;   // niet te veel tegelijk, en rust na een oorlog (05c-gebeurtenis.js)
  if(!dipOnDeclare(a, b, joining)) return;   // verdragen: de AI breekt ze niet, jij alleen tegen een zware prijs
  fxeBaseSplit(a, b);   // wat de ander bij het begin al heeft, hoort niet (meer) bij jouw grondgebied
  G.wars[wk(a,b)] = G.day;
  if(G.aggr){
    const just = a !== G.player || wgKlaar(b);
    G.aggr[wk(a,b)] = {a, just};
    if(a === G.player && !joining){
      delete G.wg[b]; G.rust = 0;
      for(const x of neighbors(b)) if(x !== a) addAE(x, just ? 4 : 15);
      if(!just) nat(a).ws = clamp(nat(a).ws - 10, 0, 100);
    }
    if(!joining) nat(b).ws = clamp(nat(b).ws + 8, 0, 100);
    delete G.aiJust[a];
  }
  if(nat(a).plan && nat(a).plan.x === b) delete nat(a).plan;
  warsChanged();
  fxjWar(a, b);
  if(a === G.player || b === G.player) baseDirty = true;
  const loud = a === G.player || b === G.player || MAPNAME === 'europe' || MAJORS.has(a) || MAJORS.has(b);
  if(b === G.player){ toast(cname(a) + (joining ? ' sluit zich aan tegen jou' : ' verklaart jou de oorlog'), 'war'); G.paused = true; shake(); flash(); sfx('war'); }
  else if(a === G.player){ toast('Je bent in oorlog met ' + cname(b), 'war'); sfx('war'); }
  else if(loud) toast(joining ? cname(a) + ' komt ' + cname(joining) + ' te hulp tegen ' + cname(b) : cname(a) + ' verklaart ' + cname(b) + ' de oorlog', joining && joining === G.player ? 'good' : '');
  dipWar(a, b, joining);   // diplomatie: verdragen vervallen, bondgenoten en beschermers doen mee
  if(joining || a === G.player) return;   // tegen de speler werkt de zichtbare agressiemeter, geen dobbelsteen
  // coalitie tussen AI-landen: buren die de agressor vrezen springen bij
  const pa = armyPow(a), pb = armyPow(b), vb = bondVan(a);
  if(pa < 0.7*pb) return;
  let chance = D().coal * (a === G.player ? 1.25 : 0.6);
  const pool = new Set([...neighbors(a), ...neighbors(b)]);
  let joined = 0;
  for(const x of pool){
    if(joined >= G.diff + 1) break;
    if(x === a || x === b || x === G.player || atWar(x, a) || enemiesOf(x).length >= 2 || (G.truce && truceLeft(x, a) > 0) || vb && vb.l.includes(x)) continue;
    if(MAPNAME === 'world' && distKm(CN[x].cap, CN[b].cap) > 2500 && distKm(CN[x].cap, CN[a].cap) > 2500) continue;
    if(Math.random() < chance){ declare(x, a, b); joined++; }
  }
}
function makePeace(a, b, quiet){
  const me = G.player;
  delete G.wars[wk(a,b)]; if(G.aggr) delete G.aggr[wk(a,b)];
  if(G.kill){ delete G.kill[a + '>' + b]; delete G.kill[b + '>' + a]; }
  if(G.wlast) delete G.wlast[wk(a, b)]; if(a === me || b === me) delete nat(a === me ? b : a).offT;   // Commandant: bij een volgende oorlog moet hun eerste offensief weer op gang komen
  if(G.cards && (a === me || b === me)){ const o = a === me ? b : a; G.cards = G.cards.filter(cd => cd.e !== o); }
  warsChanged();
  if(G.cards && (a === me || b === me) && !enemiesOf(me).length) G.cards = G.cards.filter(cd => cd.k !== 'mysurr');   // geen vijand meer: de capitulatiekaart vervalt
  dipOnPeace(a, b);   // bondgenoten die voor jou meevochten sluiten ook vrede
  fxjPeace(a, b);
  if(a === me || b === me) baseDirty = true;
  for(const u of G.units) if(u.att && (u.c === a || u.c === b)){ const o = G.ctrl[u.att]; if(o === a || o === b){ u.att = null; u.air = false; u.path = []; } }
  for(const w of G.air) if(w.zone && (w.c === a || w.c === b)){ const o = G.ctrl[w.zone]; if(o === a || o === b) w.zone = null; }
  if(!quiet && (a === me || b === me || MAPNAME === 'europe')) toast('Vrede tussen ' + cname(a) + ' en ' + cname(b), a === me || b === me ? 'good' : '');
}
