'use strict';
/* ================= strategie van de computerlanden ================= */
/* 05-ai.js voert de legers aan. Dit blok bepaalt waarvoor: tegen wie, wanneer en met wie samen.
   - Karakter (nations[c].kar): elk land is per spel een aanvaller (a), een verdediger (v) of sluw (s: slaat toe als de ander het druk heeft).
   - Oorlogsplan (nations[c].plan = {x, go}): het land kiest de buur waar voor het minste risico het meeste te halen valt, trekt dertig dagen lang zijn
     leger samen aan die grens en valt alleen aan als de kansen dan nog goed zijn. Ben jij het doel, dan staat het ook in G.aiJust: je ziet het aankomen.
   - Coalitie (G.bond = [{t, l, go, rust}]: doel, leden, dag van de aanval, rust tot): landen die bang zijn voor een te groot geworden land t sluiten zich aaneen. Wie één lid aanvalt krijgt
     ze allemaal, en zijn ze samen sterk genoeg, dan vallen ze op dezelfde dag (go) aan. Een verdrag met een lid haalt het uit de coalitie.
   - Economie (aiLegerEis) en front (aiEerst, aiKetel, aiHals, aiHulp): wanneer fabrieken en wanneer soldaten, tegen wie eerst, omsingelen zonder zelf
     omsingeld te raken, en hulp sturen naar wie aangevallen wordt. */
const KAR = {a:['zwaard', 'Aanvaller', 'valt vaker en eerder aan'], v:['schild', 'Verdediger', 'valt zelden aan, sluit zich snel aan bij een coalitie'], s:['oog', 'Sluw', 'slaat toe als een ander het druk heeft']};
const VB_VAN = [45, 25, 20, 16], VB_MAX = [3, 5, 6, 8], VB_KANS = [.4, .7, .8, .9], VB_TROUW = [.3, .9, 1, 1], VB_SLAG = [1.6, 1.2, 1.1, 1], VB_DAGEN = 30;   // per niveau: vanaf hoeveel vrees, hoeveel leden, kans per maand, hulp bij een aanval, benodigde overmacht
const AI_EIS = [1.6, 1.2, 1.15, 1.1];   // hoeveel sterker een land wil zijn voor het een ander computerland aanvalt (voor jou: prey en fear in DIFF, met een bonus voor kleine landen). Gemeten over 160 oorlogen: vanaf 1,1 lukt een voorbereide aanval vrijwel altijd, tenzij een derde land zich ermee bemoeit
const aiKr = c => Math.max(1, armyPow(c)*meB(c)), aiDeel = c => owned(c).length/PIDS.length, aiKar = c => nat(c).kar || 's';   // kracht zoals het leger echt vecht: op lagere niveaus krijg jij een bonus
const bondVan = c => (G.bond || []).find(b => b.l.includes(c)) || null, bondTegen = t => (G.bond || []).find(b => b.t === t) || null;   // de coalitie waar c in zit, en de coalitie tegen t
const bondNm = l => l.length < 2 ? l.map(cname).join('') : l.slice(0, -1).map(cname).join(', ') + ' en ' + cname(l[l.length - 1]);

// nieuw of geladen spel: elk land krijgt een karakter (en houdt dat)
function aiInit(){
  G.bond ||= [];
  for(const c of CIDS){ const n = nat(c); if(c === G.player || KAR[n.kar]) continue; const r = Math.random(); n.kar = MAJORS.has(c) ? (r < .5 ? 'a' : r < .8 ? 's' : 'v') : r < .2 ? 'a' : r < .5 ? 's' : 'v'; }
}

/* ---- coalities ---- */
// hoe bang is land x voor land t? Groei richting de overwinning weegt het zwaarst (juist de grote landen bewaken het evenwicht), dan jouw agressie, dan hoeveel sterker t is.
// Een land dat niet groeit en niemand kwaad doet jaagt niemand angst aan, hoe groot het ook is, en een klein land mag eerst ongestoord zo groot worden als een gemiddelde grootmacht
let NORM = {m:null, v:0}; const vbNorm = () => { if(NORM.m !== MAPNAME || NORM.n !== PIDS.length) NORM = {m:MAPNAME, n:PIDS.length, v:.7*Math.max(...CIDS.map(c => CPROV[c].length))/PIDS.length}; return NORM.v; };
function aiVrees(x, t){
  const ik = t === G.player, van = ik && G.start ? G.start.share : CPROV[t].length/PIDS.length, groei = clamp((aiDeel(t) - Math.max(van, vbNorm()))/winShare(), 0, 1), boos = ik ? G.ae[x] || 0 : 0;
  if(groei < .04 && boos < 10) return 0; return 100*groei + .8*boos + 6*clamp(aiKr(t)/aiKr(x) - 1, 0, 3);
}
// wie is er te groot geworden? Jij misschien, en hooguit twee computerlanden die flink gegroeid zijn
function bondDoelen(){
  const min = MAPNAME === 'world' ? .045 : .11, r = CIDS.filter(c => c !== G.player && alive(c) && aiDeel(c) >= min && owned(c).length >= 1.35*CPROV[c].length).sort((a, b) => owned(b).length - owned(a).length).slice(0, 2);
  return alive(G.player) ? [G.player, ...r] : r;
}
// bang genoeg om mee te doen? De grootmachten bewaken het evenwicht en zijn er eerder bij, en een verdediger ook
const vbBang = (x, t) => aiVrees(x, t) >= VB_VAN[G.diff]*(MAJORS.has(x) ? .7 : aiKar(x) === 'v' ? .9 : 1);
// ligt een grootmacht zonder gezamenlijke grens dichtbij genoeg om zich ermee te bemoeien? In Europa altijd
const vbDichtbij = (x, t) => MAPNAME === 'europe' || owned(t).some(p => Math.hypot(P[CN[x].cap].a[0] - P[p].a[0], P[CN[x].cap].a[1] - P[p].a[1])*KM < AE_R());
// hoe sterk is een coalitie tegenover haar doel? Wie al ergens anders vecht telt half en wie niet aan het doel grenst (die stuurt alleen productie) een kwart. Vecht het doel
// al met anderen, dan tellen die gewoon mee: juist dan slaat een coalitie toe
function bondMacht(b){
  const t = b.t, nb = neighbors(t); let s = 0, d = aiKr(t); for(const x of b.l) if(!atWar(x, t)) s += aiKr(x)*(!nb.includes(x) ? .25 : enemiesOf(x).length ? .5 : 1);
  if(t === G.player) for(const y in G.ally) if(alive(y) && !b.l.includes(y)) d += .5*aiKr(y);
  for(const e of enemiesOf(t)) s += aiKr(e); return s/d;
}
// een lid heeft geen eigen aanvalsplan tegen het doel (meer): ze gaan samen, met aftelling, of niet
const bondStop = (x, b) => { if(b.t === G.player) delete G.aiJust[x]; const n = nat(x); if(n.plan && n.plan.x === b.t) delete n.plan; };
function bondUit(x){ const b = bondVan(x); if(b){ b.l = b.l.filter(y => y !== x); bondStop(x, b); } }
// tegen jou gaan alleen de sterksten, zoveel als er tegelijk mogen; de rest helpt met productie
const bondWie = (b, l) => b.t === G.player ? sterkst(l).slice(0, ruimte()) : l;
function bondGaat(b, dagen){ const nb = neighbors(b.t), l = bondWie(b, b.l.filter(x => !atWar(x, b.t) && nb.includes(x))); b.go = G.day + dagen; for(const x of l) if(b.t === G.player) G.aiJust[x] = b.go; else nat(x).plan = {x:b.t, go:b.go}; return l; }
function bondTick(){   // elke vijf dagen
  const me = G.player, lv = G.diff, d = G.day; G.bond ||= [];
  for(const b of G.bond){
    const ik = b.t === me;
    for(const x of b.l.slice()){   // wie valt af: verslagen, bevriend geraakt met het doel, net vrede gesloten, of niet bang meer
      const w = !alive(x) ? 'weg' : ik && dipBound(x) || G.truce && truceLeft(x, b.t) > 0 || d % 30 === 20 && !b.go && !atWar(x, b.t) && aiVrees(x, b.t) < .55*VB_VAN[lv] ? 'uit' : ''; if(!w) continue;
      bondUit(x); if(ik && w === 'uit') toast(cname(x) + ' stapt uit de coalitie tegen jou', 'good', 'vb' + x);
    }
    const nb = neighbors(b.t), l = b.l.filter(x => !atWar(x, b.t) && nb.includes(x));
    if(b.go && d >= b.go){   // de dag van de aanval: zijn de kansen nog goed? Een woedende coalitie (bondBoos) gaat altijd
      const r = bondMacht(b), gaat = l.length && alive(b.t) && (b.boos || l.length > 1 && r >= .8*VB_SLAG[lv]); b.go = null; b.rust = d + (gaat ? 300 : 120); delete b.boos; for(const x of l) bondStop(x, b);
      if(ik && !ruimte()) continue;
      if(!gaat){ if(ik && l.length) toast('De coalitie ziet af van de aanval: je bent te sterk', 'good', 'vbgo'); continue; }
      if(ik){ G.stats.coal++; const wie = bondWie(b, l); toast('De coalitie valt aan: ' + bondNm(wie), 'war', 'coal'); for(const x of wie){ declare(x, me, 'coal'); if(atWar(x, me)) G.aggr[wk(x, me)] = {a:x, just:true, coal:true}; } G.paused = true; }
      else l.forEach((x, i) => declare(x, b.t, i ? l[0] : undefined));
    } else if(!b.go && l.length > 1 && d >= (b.rust || 0) && (!ik || d >= D().grace && ruimte()) && Math.random() < .3 && bondMacht(b) >= VB_SLAG[lv]){
      const wie = bondGaat(b, VB_DAGEN); if(ik){ toast('Coalitie tegen jou: ' + bondNm(wie) + (wie.length > 1 ? ' vallen over ' + VB_DAGEN + ' dagen samen aan' : ' valt over ' + VB_DAGEN + ' dagen aan'), 'war', 'vbgo'); gebCoal(wie); }
    }
  }
  G.bond = G.bond.filter(b => { if(alive(b.t) && b.l.length > 1) return true; for(const x of b.l) bondStop(x, b); if(b.t === me && b.l.length) toast('De coalitie tegen jou is uit elkaar gevallen', 'good', 'vb'); return false; });
  if(d % 30 === 20) for(const t of bondDoelen()) bondWerf(t); if(d % 30 === 5) bondSteun();
}
// een nieuwe coalitie (meteen met de drie sterkste bange buren), of één lid erbij. Wie te klein is om iets uit te maken blijft erbuiten
function bondWerf(t){
  const me = G.player, lv = G.diff, ik = t === me, b = bondTegen(t); if(ik && G.day < D().grace*.5 || b && (b.go || bondMacht(b) >= 2.2)) return;
  const nb = neighbors(t), vol = b && b.l.length >= VB_MAX[lv];   // vol: alleen een grootmacht mag er nog bij
  const kan = [...new Set([...nb, ...[...MAJORS].filter(x => alive(x) && x !== t && vbDichtbij(x, t))])].filter(x => x !== me && (!vol || MAJORS.has(x)) && !atWar(x, t) && !(G.truce && truceLeft(x, t) > 0) && !bondVan(x) && !(ik && dipBound(x)) && G.prot[x] !== t && G.prot[t] !== x && !(b && b.l.some(y => atWar(x, y))) && aiKr(x) >= .07*aiKr(t) && vbBang(x, t)).sort((x, y) => nb.includes(y) - nb.includes(x) || aiKr(y) - aiKr(x));
  if(!kan.length || Math.random() >= VB_KANS[lv]) return; const luid = ik || MAPNAME === 'europe' || MAJORS.has(t), tegen = ik ? 'jou' : cname(t);
  if(b){ b.l.push(kan[0]); bondStop(kan[0], b); if(luid) toast(cname(kan[0]) + ' sluit zich aan bij de coalitie tegen ' + tegen, ik ? 'war' : '', 'vb' + kan[0]); }
  else { if(!nb.includes(kan[0])) return; const l = [kan[0]]; for(const y of kan.slice(1)) if(l.length < 3 && !l.some(x => atWar(x, y))) l.push(y); if(l.length < 2) return; const nw = {t, l, go:null, rust:G.day + 30}; G.bond.push(nw); for(const x of l) bondStop(x, nw); if(luid) toast(bondNm(l) + ' vormen een coalitie tegen ' + tegen, ik ? 'war' : '', 'vb' + t); if(ik) sfx('war'); }
  RELC.day = -1; sheetSig = ''; stripSig = null;
}
// leden die zelf niet vechten sturen productie naar een lid dat het doel bestrijdt, of naar een ander land dat het zwaar heeft tegen dat doel
function bondSteun(){
  for(const b of G.bond){ const v = enemiesOf(b.t).filter(x => x !== G.player && alive(x) && (b.l.includes(x) || meterOf(x) >= .08)).sort((x, y) => b.l.includes(y) - b.l.includes(x) || meterOf(y) - meterOf(x))[0]; if(!v) continue;
    for(const x of b.l) if(x !== v && !enemiesOf(x).length && !G.lend.some(l => l.from === x)){ G.lend.push({from:x, to:v, f:.15, until:G.day + 90}); if(b.t === G.player) toast(cname(x) + ' helpt ' + cname(v) + ' met productie', '', 'lend' + x); } }
}
// een lid is aangevallen: de anderen die aan de aanvaller grenzen komen het te hulp
function bondHulp(a, b){ const v = bondVan(b); if(v && v.t === a){ const nb = neighbors(a); for(const x of sterkst(v.l)) if(x !== b && alive(x) && nb.includes(x) && !atWar(x, a) && Math.random() < VB_TROUW[G.diff]) declare(x, a, b); } }
// drie woedende landen (agressie boven de grens): een coalitie die over twintig dagen aanvalt, hoe de kansen ook liggen
function bondBoos(hot){
  const me = G.player; let b = bondTegen(me); if(b && b.go || !ruimte()) return; if(!b) G.bond.push(b = {t:me, l:[], go:null, rust:0}); if(G.day < b.rust && b.l.length > 1 && hot.every(x => b.l.includes(x))) return;
  for(const x of hot) if(!b.l.includes(x)){ bondUit(x); b.l.push(x); } for(const x of b.l) bondStop(x, b);
  const l = bondGaat(b, 20); if(!l.length){ b.go = null; b.rust = G.day + 30; return; }   // niemand grenst aan jou: dan sturen ze alleen productie naar je vijanden
  b.boos = 1; toast('Coalitie tegen jou: ' + bondNm(l) + (l.length > 1 ? ' vallen over 20 dagen samen aan' : ' valt over 20 dagen aan'), 'war', 'vbgo'); sfx('war'); gebCoal(l);
}
// twee landen in oorlog die allebei hetzelfde derde land vrezen, leggen hun ruzie bij
function aiSamen(a, b){ const g = VB_VAN[G.diff]; return bondDoelen().find(t => t !== a && t !== b && aiVrees(a, t) >= g && aiVrees(b, t) >= g) || null; }

/* ---- oorlogsplannen ---- */
// welk deel van zijn leger heeft land x aan de grens met c staan? (0..1)
function aiDekking(c, x){
  const zien = new Set(), q = []; let h = 0, tot = 0; for(const p of owned(x)) if(ADJ[p].some(n => G.ctrl[n] === c && !LONG.has(ek(p, n)))){ zien.add(p); q.push([p, 0]); }
  for(let i = 0; i < q.length; i++){ const [p, s] = q[i]; for(const u of IDX[p] || []) if(u.c === x) h += u.hp; if(s < stap(2)) for(const n of ADJ[p]) if(!zien.has(n) && G.ctrl[n] === x){ zien.add(n); q.push([n, s + 1]); } }
  for(const u of UBY[x] || []) tot += u.hp; return tot ? h/tot : 1;
}
// de kansen van c tegen x: r = verhouding van de krachten zoals ze tegenover elkaar komen te staan, eis = wat c wil hebben voor het begint
function aiKans(c, x){
  const me = G.player, my = aiKr(c), vb = bondVan(c), g = G.prot[x], vx = bondVan(x); let rug = 0, vk = aiKr(x), bezig = 0;
  for(const y of neighbors(c)) if(y !== x && !atWar(c, y) && !(vb && vb.l.includes(y)) && G.prot[y] !== c && G.prot[c] !== y && !(G.truce && truceLeft(c, y) > 60) && !(y === me && dipBound(c))) rug = Math.max(rug, aiKr(y));   // een sterke buur in de rug houdt een deel van het leger vast
  for(const e of enemiesOf(x)) bezig += aiKr(e); bezig = clamp(bezig/vk, 0, 1);
  vk *= (.6 + .4*Math.min(1, 2*aiDekking(c, x)))*(1 - .3*bezig);
  if(g && g !== c && alive(g) && !atWar(g, c)) vk += .8*aiKr(g); if(vx && vx.t === c) for(const y of vx.l) if(y !== x && y !== g && !atWar(y, c)) vk += .8*aiKr(y); if(x === me) for(const y in G.ally) if(alive(y) && !atWar(y, c)) vk += .5*aiKr(y);
  const lv = G.diff, k = aiKar(c), groot = x === me && aiVrees(c, me) >= VB_VAN[lv]*.7;
  return {x, r:(my - Math.min(.45*my, .25*rug))/Math.max(1, vk), bezig, groot, eis:x === me ? (groot ? D().fear : D().prey) : AI_EIS[lv] + (k === 'a' ? -.15 : k === 'v' ? .5 : bezig > .4 ? -.3 : .1)};
}
// het beste doel: waar het meeste te halen valt (steden, fabrieken, eigen grond) voor het minste risico
function aiDoel(c){
  const me = G.player, vb = bondVan(c); let best = null, bs = 0;
  for(const x of neighbors(c)){
    if(atWar(c, x) || G.truce && truceLeft(c, x) > 0 || dipNoAttack(c, x) || vb && (vb.l.includes(x) || vb.t === x) || x === me && (G.day < D().grace || !ruimte())) continue;
    const k = aiKans(c, x); if(k.r < k.eis) continue; let w = 0; for(const p of owned(x)) w += SW[p]*(P[p].c === c ? 3 : 1) + .5*facN(p);
    const s = Math.min(1.7, k.r/k.eis)*Math.sqrt(w)*(k.groot ? 1.6 : 1); if(s > bs){ bs = s; best = k; }
  }
  return best;
}
const aiPlanWeg = c => { const n = nat(c); if(n.plan && n.plan.x === G.player) delete G.aiJust[c]; delete n.plan; };
// jij sluit een verdrag of bondgenootschap met c: weg met de plannen tegen jou, en uit de coalitie
function aiVriend(c){
  const n = nat(c), b = bondVan(c); delete G.aiJust[c]; if(n.plan && n.plan.x === G.player) delete n.plan;
  if(b && b.t === G.player){ bondUit(c); toast(cname(c) + ' stapt uit de coalitie tegen jou', 'good', 'vb' + c); }
}
function aiDeclare(c){   // elke twintig dagen, en op de dag dat een plan afloopt
  if(G.day < 25) return; const me = G.player, n = nat(c), vb = bondVan(c), vol = enemiesOf(c).length >= (MAJORS.has(c) ? 2 : 1);
  if(G.aiJust[c] != null && G.day > G.aiJust[c] + 150) delete G.aiJust[c]; if(vb && vb.go) return;   // de coalitie kiest de dag
  if(!n.plan && G.aiJust[c] != null) n.plan = {x:me, go:G.aiJust[c]};
  if(n.plan){
    const {x, go, vast} = n.plan; if(vol && !vast || x === me && !ruimte() || !alive(x) || atWar(c, x) || G.truce && truceLeft(c, x) > 0 || dipNoAttack(c, x)){ aiPlanWeg(c); return; } if(G.day < go) return;
    const k = aiKans(c, x); aiPlanWeg(c); if(k.r >= (vast ? DREIG_R : .85)*k.eis) declare(c, x); else if(x === me) toast(cname(c) + ' ziet af van een aanval: je bent te sterk', 'good', 'just' + c); return;
  }
  if(vol || n.ws < 35) return; const k = aiDoel(c);   // een moe volk begint geen nieuwe oorlog
  if(!k) return; const kar = aiKar(c);
  let ch = (MAJORS.has(c) ? .2 : .08)*D().decl*(MAPNAME === 'world' ? .6 : 1)*(kar === 'a' ? 1.6 : kar === 'v' ? .5 : k.bezig > .4 ? 1.8 : 1); if(k.groot) ch *= 2; if(Math.random() >= ch) return;
  n.plan = {x:k.x, go:G.day + 30}; if(k.x === me){ G.aiJust[c] = n.plan.go; toast(cname(c) + ' rechtvaardigt een oorlog tegen jou (30 dagen)', 'war', 'just' + c); gebDreig(c); }
}

/* ---- opbouw ---- */
// hoeveel leger wil een land eerst, voor het aan fabrieken begint? In rust de helft van wat het kan dragen, bij gevaar bijna alles
function aiLegerEis(c){
  if(prepOf(c) || bondVan(c)) return .95; const me = G.player, my = aiKr(c); let v = aiKar(c) === 'a' ? .6 : .5; if(aiVrees(c, me) >= .6*VB_VAN[G.diff]) return .95;
  for(const x of neighbors(c)){ if(nat(x).plan && nat(x).plan.x === c || x === me && (G.just && G.just.c === c || G.wg[c] >= G.day)) return .95; if(aiKr(x) > 2*my && !(G.truce && truceLeft(c, x) > 60)) v = Math.max(v, .65); }
  return v;
}

/* ---- aan het front ---- */
// meer vijanden tegelijk: eerst degene die het snelst omvalt en waar wij aan grenzen, en daar een maand bij blijven
function aiEerst(c, ens){
  const n = nat(c); if(n.foc && n.foc.d > G.day && ens.includes(n.foc.x)) return n.foc.x; let best = null, bs = 0;
  for(const e of ens){ if(!owned(e).some(p => ADJ[p].some(q => G.ctrl[q] === c && !SEA.has(ek(p, q))))) continue; const s = (.3 + meterOf(e))*clamp(aiKr(c)/aiKr(e), .2, 3); if(s > bs){ bs = s; best = e; } }
  n.foc = {x:best, d:G.day + 30}; return best;
}
// valt provincie n van land o weg, welke stukken van o zitten dan opgesloten? Geeft de provincies in stukken zonder uitweg (hooguit stap(4) groot)
function aiZak(o, n){
  const max = stap(4), zien = new Set([n]), uit = []; let open = null;
  for(const s of ADJ[n]){
    if(zien.has(s) || G.ctrl[s] !== o || SEA.has(ek(n, s))) continue; const q = [s]; zien.add(s); let vrij = false;
    for(let i = 0; i < q.length && !vrij; i++) for(const y of ADJ[q[i]]){ if(y === n) continue; const oy = G.ctrl[y]; if(oy !== o && !friendly(o, oy)) continue; if(open && open.has(y) || oy !== o || SEA.has(ek(q[i], y)) || q.length >= max && !zien.has(y)){ vrij = true; break; } if(!zien.has(y)){ zien.add(y); q.push(y); } }
    if(vrij){ open ||= new Set(); for(const p of q) open.add(p); } else uit.push(...q);
  }
  return uit;
}
// hoeveel vijandelijke divisies sluiten we in als we n nemen?
function aiKetel(c, n){ let v = 0; for(const p of aiZak(G.ctrl[n], n)) for(const u of IDX[p] || []) if(atWar(c, u.c)) v += u.hp/100; return v; }
// smalle doorgangen van ons die op vallen staan, met het stuk erachter waar dan troepen opgesloten raken: [[doorgang, [provincies]]]
function aiHals(c, front, threat, hold){
  const uit = []; for(const n of front){ if(G.ctrl[n] !== c || threat[n] < 12 || threat[n] <= 1.3*hold[n]) continue; const ps = aiZak(c, n); if(ps.some(p => (IDX[p] || []).some(u => u.c === c))) uit.push([n, ps]); }
  return uit;
}
// hulp voor wie aangevallen wordt: troepen uit de provincies ernaast die daar nu weinig te vrezen hebben (de vijand kan maar op één plek tegelijk zijn).
// Is het gat met iedereen erbij nog niet te dichten, dan stuurt het land niemand de ondergang in
function aiHulp(c){
  const sterk = (p, f) => { let s = 0; for(const u of IDX[p] || []) s += f(u); return s; };
  for(const b of G.battles){
    const t = b.t; if(b.def !== c || G.ctrl[t] !== c) continue; let a = 0, d = sterk(t, u => atWar(u.c, b.att) ? defPlain(u, t) : 0);
    for(const n of ADJ[t]){ a += sterk(n, u => u.att === t ? atkPlain(u) : 0); if(G.ctrl[n] === c) d += sterk(n, u => u.c === c && u.path[0] === t ? defPlain(u, t) : 0); }
    if(d >= 1.15*a) continue; const kan = [];
    for(const g of ADJ[t]){ if(G.ctrl[g] !== c || SEA.has(ek(g, t)) || G.battles.some(x => x.t === g)) continue;
      let over = sterk(g, u => u.c === c ? defPlain(u, g) : 0); for(const n of ADJ[g]) if(atWar(c, G.ctrl[n])) over -= .6*sterk(n, u => atWar(u.c, c) && !(u.att && u.att !== g) ? atkPlain(u) : 0);
      for(const u of (IDX[g] || []).filter(u => u.c === c && !u.att && !u.path.length && u.hp >= 55 && !busy(u) && u.t !== 'para').sort((x, y) => y.hp - x.hp)){ const v = defPlain(u, g); if(over < v) break; over -= v; kan.push([u, defPlain(u, t)]); } }
    let som = d; for(const k of kan) som += k[1]; if(som < .8*a) continue;
    for(const [u, v] of kan.sort((x, y) => y[1] - x[1])){ if(d >= 1.15*a) break; u.path = [t]; u.prog = 0; d += v; }
  }
}

/* ---- voor het scherm ---- */
// wie bedreigt jou nu? l/go: de coalitie tegen jou (leden die nog niet vechten, dagen tot de aanval), los: landen met een eigen plan [[land, dagen]]
function dreiging(){
  const me = G.player, b = bondTegen(me), l = b ? b.l.filter(x => alive(x) && !atWar(x, me)) : [];
  return {l, go:b && b.go && l.length ? Math.max(0, Math.ceil(b.go - G.day)) : null, los:Object.keys(G.aiJust || {}).filter(x => CN[x] && alive(x) && !atWar(x, me) && !l.includes(x)).map(x => [x, Math.max(0, Math.ceil(G.aiJust[x] - G.day))])};
}
const bondKort = l => l.length > 3 ? l.slice(0, 2).map(cname).join(', ') + ' en nog ' + (l.length - 2) : bondNm(l);
const vbTip = D => 'Coalitie tegen jou: ' + bondNm(D.l) + '\n' + (D.go != null ? 'Ze vallen over ' + D.go + ' dagen samen aan' : 'Val je er één aan, dan helpen de anderen') + '\nEen verdrag met een lid haalt dat land eruit';
// de regels boven aan het overzicht: de coalitie en landen die een oorlog voorbereiden
function dreigH(){
  const D = dreiging(), r = (i, t, d, tip) => '<div class="alert"' + (tip ? ' title="' + esc(tip) + '"' : '') + '>' + ic(i) + '<span>' + t + '</span><span class="num">' + (d == null ? '' : d ? d + ' d' : 'nu') + '</span></div>';
  return (D.l.length ? r('verbond', 'Coalitie: <b>' + esc(bondNm(D.l)) + '</b>', D.go, vbTip(D)) : '') + D.los.map(([x, d]) => r('alarm', '<b>' + esc(cname(x)) + '</b> bereidt oorlog voor', d)).join('');
}
// tekens bij een land: [icoon, tekst, uitleg, soort] voor zijn karakter en zijn coalitie
const karTeken = c => { const k = KAR[aiKar(c)]; return [k[0], k[1], 'Karakter: ' + k[2], '']; };
const bondTeken = c => { const b = bondVan(c), ik = b && b.t === G.player, l = b && b.l.filter(x => x !== c); return b ? ['verbond', ik ? 'tegen jou' : 'tegen ' + cname(b.t), 'Coalitie met ' + bondNm(l) + ' tegen ' + (ik ? 'jou' : cname(b.t)) + (ik ? '\nVal je er één aan, dan helpen de anderen' : ''), ik ? 'hot' : ''] : null; };

/* ---- vóór een aanval in één oogopslag: wie doet er mee? ----
   Dezelfde regels als in declare() en dipWar(): de beschermer van het land doet altijd mee, de leden van een coalitie tegen jou (die aan jou grenzen) bijna altijd,
   en wie een verdrag of bestand met jou heeft houdt zich erbuiten. {mee:[[land, kans, reden]], al: vecht al tegen dit land, bond: jouw bondgenoten, boos: buren die
   van deze aanval zo boos worden dat ze een coalitie willen} */
let KIJK = {sig:'', m:{}};
function aanvalKijk(c){
  const sig = Math.floor(G.day) + ':' + WARV + ':' + CTRLV + ':' + DIPV; if(KIJK.sig !== sig || KIJK.g !== G) KIJK = {sig, g:G, m:{}}; if(KIJK.m[c]) return KIJK.m[c];
  const me = G.player, vrij = x => x !== me && x !== c && CN[x] && alive(x) && !atWar(me, x) && !dipBound(x) && !truceLeft(me, x), mee = [], g = G.prot && G.prot[c], v = bondVan(c), nb = neighbors(me);
  if(g && vrij(g) && !atWar(g, c)) mee.push([g, 1, 'beschermt ' + cname(c)]);
  if(v && v.t === me) for(const x of sterkst(v.l)) if(x !== g && vrij(x) && nb.includes(x)) mee.push([x, VB_TROUW[G.diff], 'zit in de coalitie tegen jou']);
  mee.length = Math.min(mee.length, Math.max(0, VIJAND_MAX[G.diff] - enemiesOf(me).length - 1));   // niet meer dan er tegelijk tegen jou mogen vechten (05c-gebeurtenis.js), de sterksten eerst
  const al = enemiesOf(c).filter(x => x !== me && alive(x)), bond = Object.keys(G.ally || {}).filter(x => isAlly(x) && alive(x) && x !== c && !al.includes(x)), extra = (wgKlaar(c) ? 4 : 15)*(D().ae || 1);
  return KIJK.m[c] = {mee, al, bond, boos:neighbors(c).filter(x => vrij(x) && !mee.some(q => q[0] === x) && (G.ae[x] || 0) + extra >= COAL_THR())};
}
// het land dat je nu bekijkt en zou kunnen aanvallen (anders null): dan kleurt de kaart wie er meedoet
function kijkLand(){
  if(!G || G.over) return null; const c = UI.info ? G.ctrl[UI.info] : null;
  return c && CN[c] && c !== G.player && alive(c) && !atWar(G.player, c) ? c : null;
}
// kracht van een land te land, in de lucht en op zee, en hoe de tegenpartij zich tot jou verhoudt
const kijkKr = {land:[c => armyPow(c), 'leger', 'Te land'], lucht:[c => ACNT[c] || 0, 'fi', 'In de lucht'], zee:[c => c === G.player ? G.fleets.reduce((s, f) => s + shipPow(f.ships), 0) : G.navy[c] ? shipPow(G.navy[c]) : 0, 'vloot', 'Op zee']};
function kijkH(c){
  const K = aanvalKijk(c), me = G.player, tegen = [c, ...K.mee.map(q => q[0])], land = (x, t) => '<span' + (t ? ' title="' + esc(t) + '"' : '') + '><i style="background:' + colorOf(x) + '"></i>' + esc(cname(x)) + '</span>';
  const rij = (cls, i, kop, l, tip) => '<div class="kjr ' + cls + '"' + (tip ? ' title="' + esc(tip) + '"' : '') + '>' + ic(i) + '<b>' + kop + '</b>' + l + '</div>', namen = l => l.slice(0, 5).map(q => Array.isArray(q) ? land(q[0], cname(q[0]) + ' ' + q[2]) + (q[1] < .6 ? '<em>misschien</em>' : '') : land(q)).join('') + (l.length > 5 ? '<em>+' + (l.length - 5) + '</em>' : '');
  let h = K.mee.length ? rij('r', 'schild', 'Helpt ' + esc(cname(c)), namen(K.mee), 'Val je aan, dan ben je ook met deze landen in oorlog. Rood op de kaart.') : rij('n', 'schild', 'Niemand helpt ' + esc(cname(c)), '', 'Geen beschermer en geen coalitie: dit wordt een oorlog tegen één land');
  if(K.boos.length) h += rij('y', 'agr', 'Wordt boos', namen(K.boos), 'Deze buren zijn daarna zo bang voor je dat ze een coalitie willen. Bij drie boze landen vallen ze samen aan. Oranje op de kaart.');
  if(K.al.length) h += rij('g', 'zwaard', 'Vecht er al tegen', namen(K.al), 'Deze landen zijn al in oorlog met ' + cname(c) + '. Groen op de kaart.');
  h += K.bond.length ? rij('g', 'verbond', 'Jouw bondgenoten', namen(K.bond), 'Bij een aanval van jou doen ze niet vanzelf mee. Je kunt ze te wapen roepen. Groen op de kaart.') : rij('n', 'verbond', 'Jij hebt geen bondgenoten', '');
  let m = ''; for(const k in kijkKr){ if(k === 'zee' && !G.navy) continue; const [f, i, nm] = kijkKr[k], a = tegen.reduce((s, x) => s + f(x), 0), b = f(me); if(!a && !b) continue; const r = a/Math.max(b, k === 'land' ? 1 : .5);
    m += '<span class="' + (r < .7 ? 'g' : r < 1.15 ? 'y' : 'r') + '" title="' + esc(nm + ': ' + (tegen.length > 1 ? 'zij samen zijn ' : cname(c) + ' is ') + NF.format(Math.round(10*r)/10) + '× zo sterk als jij') + '">' + ic(i) + (r > 9.9 ? '10+' : NF.format(Math.round(10*r)/10)) + '×</span>'; }
  return '<div class="kijk">' + h + '<div class="kjr m"><b>' + (tegen.length > 1 ? 'Zij samen' : 'Hun kracht') + '</b>' + m + '</div></div>';
}
// op de kaart: rood = vecht dan tegen jou, oranje = wordt boos, groen = staat aan jouw kant. Wie er niets mee te maken heeft wordt donker: veel landen zijn zelf al rood of groen
let KIJKT = null, KIJKP = {};
function kijkTeken(ctx, px){
  const c = KIJKT = kijkLand(); if(!c) return; const K = aanvalKijk(c), lv = lodLevel(px), id = KIJK.sig + lv + MAPNAME; if(KIJKP.id !== id) KIJKP = {id, l:lodPaths(lv), m:{}};
  const mee = K.mee.map(q => q[0]), vriend = [...K.al, ...K.bond], vlak = (sl, l, kl) => { let p = KIJKP.m[sl]; if(!p){ p = KIJKP.m[sl] = new Path2D(); for(const x of l) for(const q of owned(x)) if(KIJKP.l[q]) p.addPath(KIJKP.l[q]); } ctx.fillStyle = kl; ctx.fill(p, 'evenodd'); };
  const los = new Set([G.player, c, ...mee, ...K.boos, ...vriend]); vlak('rest' + c, CIDS.filter(x => !los.has(x)), 'rgba(14,18,16,.6)');
  vlak('mee' + c, mee, 'rgba(230,40,24,.55)'); vlak('boos' + c, K.boos, 'rgba(244,140,30,.55)'); vlak('vr' + c, vriend, 'rgba(84,200,62,.5)');
}
