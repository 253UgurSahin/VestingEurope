'use strict';
/* ================= druk op de speler, en gebeurtenissen met een keuze =================
   Druk: hoeveel landen tegen jou tegelijk mogen vechten, en rust na een oorlog. Zo is een tegenslag te herstellen.
     G.rust   tot deze dag valt niemand je aan (begint als je laatste oorlog voorbij is, vervalt als je zelf aanvalt)
     G.vecht  was je gisteren in oorlog?
   Gebeurtenissen: om de paar weken een beslissing (G.cards, k:'geb', g:welke) met twee of drie keuzes. Wat een keuze doet staat op de knop.
     G.gebN   de dag van de volgende · G.gebD[g]  wanneer die soort weer mag */
const DRUK_MAX = [1, 2, 3, 4], VIJAND_MAX = [2, 3, 4, 6], RUST_D = [150, 75, 45, 25], DREIG_D = [320, 170, 120, 80], DREIG_R = .55;   // per niveau: landen die uit zichzelf aanvallen, vijanden samen (ook helpers van wie jij aanvalt), dagen rust, dagen tussen twee dreigingen, en hoe sterk een dreigend land minstens moet zijn (deel van wat het normaal wil)
const vanZelf = () => { const me = G.player; return enemiesOf(me).filter(e => (G.aggr[wk(me, e)] || {}).a !== me); };   // vijanden die de oorlog zelf begonnen
const rustNog = () => Math.max(0, Math.ceil((G.rust || 0) - G.day));
const ruimte = () => rustNog() ? 0 : Math.max(0, Math.min(DRUK_MAX[G.diff] - vanZelf().length, VIJAND_MAX[G.diff] - enemiesOf(G.player).length));   // hoeveel landen kunnen er nu nog bij?
// mag land a een oorlog tegen jou beginnen of eraan meedoen? Wie iemand helpt die jij zelf aanviel mag vaker, maar ook niet onbeperkt
function magMij(a, voor){ const me = G.player; return voor && voor !== 'coal' && (G.aggr[wk(me, voor)] || {}).a === me ? enemiesOf(me).length < VIJAND_MAX[G.diff] : ruimte() > 0; }
const sterkst = l => l.slice().sort((a, b) => aiKr(b) - aiKr(a));
// elke dag: begint de rust, of zijn het er te veel (een ouder spel)? Dan haakt de zwakste aanvaller af en geeft terug wat hij van jou bezet
function drukDag(){
  const me = G.player, ens = enemiesOf(me); if(!alive(me)) return;
  if(!ens.length && G.vecht){
    G.rust = G.day + RUST_D[G.diff]; for(const x of Object.keys(G.aiJust || {})) aiPlanWeg(x);
    const b = bondTegen(me); if(b){ b.go = null; delete b.boos; b.rust = Math.max(b.rust || 0, G.rust); }
    toast('Vrede: ' + RUST_D[G.diff] + ' dagen valt niemand je aan. Val je zelf aan, dan vervalt dat', 'good', 'rust');
  }
  G.vecht = ens.length > 0; dreigDag();
  if(G.day % 5 || ens.length <= VIJAND_MAX[G.diff] && vanZelf().length <= DRUK_MAX[G.diff]) return;
  const x = sterkst(vanZelf().filter(e => !nat(e).sur && !(G.cards || []).some(c => c.e === e))).pop(); if(!x) return;
  settle(x, me, [], occBy(me, x)); buildIdx(); toast(cname(x) + ' trekt zich terug en vecht niet meer tegen jou', 'good', 'weg' + x);
}
// af en toe bereidt één buur een oorlog tegen je voor, ook als jij niemand kwaad doet. Je ziet het een maand van tevoren; word je in die maand sterk genoeg, dan ziet hij ervan af
function dreigDag(){
  const me = G.player, d = G.day, wacht = () => DREIG_D[G.diff] + Math.floor(Math.random()*60); if(G.dreigN == null) G.dreigN = Math.max(d + 40, D().grace) + Math.floor(Math.random()*40);
  if(d < G.dreigN || d % 5) return; const D2 = dreiging(); if(!ruimte() || D2.go != null || D2.los.length){ G.dreigN = d + 20; return; }
  let best = null, bs = 0; for(const x of neighbors(me)){ if(!alive(x) || atWar(x, me) || G.truce && truceLeft(x, me) > 0 || dipNoAttack(x, me) || bondVan(x) || enemiesOf(x).length > 1 || nat(x).sur) continue; const k = aiKans(x, me), s = k.r/k.eis*(aiKar(x) === 'v' ? .8 : 1); if(s > bs){ bs = s; best = x; } }
  if(!best || bs < DREIG_R){ G.dreigN = d + 30; return; }
  G.dreigN = d + wacht(); nat(best).plan = {x:me, go:d + 30, vast:1}; G.aiJust[best] = d + 30; toast(cname(best) + ' rechtvaardigt een oorlog tegen jou (30 dagen)', 'war', 'just' + best); gebDreig(best);
}
// jij vraagt al je vijanden om vrede zonder winst of verlies. Wie zich sterk voelt weigert
function vraagVrede(){
  const ja = [], nee = []; for(const e of enemiesOf(G.player).slice()){ const T = dealTerms(e, 'white'); if(T && applyTerms(T)) ja.push(e); else nee.push(e); }
  toast(ja.length ? 'Vrede met ' + bondNm(ja) + (nee.length ? '. ' + bondNm(nee) + (nee.length > 1 ? ' weigeren' : ' weigert') : '') : 'Niemand wil nu vrede. Na ' + WHITE_MIN + ' dagen oorlog praten ze, als je niet aan het verliezen bent', ja.length ? 'good' : 'war', 'vraag');
  return ja.length > 0;
}

/* ---- gebeurtenissen ---- */
RELM.geb = 'Wat er tussen jullie gebeurde';
const gCp = v => { const n = nat(G.player); n.cp = clamp(n.cp + v, 0, 100); }, gWs = v => { const n = nat(G.player); n.ws = clamp(n.ws + v, 0, 100); }, gRel = (x, v) => relAdd(x, 'geb', v, 45);
function gDiv(tp, k){ for(let i = 0; i < k; i++){ const p = spawnLoc(G.player, 'unit'); if(p) spawn(G.player, tp, p); } buildIdx(); }
const gFab = k => { addFac(G.player, k*FAB_ADD); economy(true); };
const gBuren = () => neighbors(G.player).filter(x => alive(x) && !atWar(x, G.player)), kies1 = l => l.length ? l[Math.floor(Math.random()*l.length)] : null;
const gPrijs = () => [15, 20, 30, 40][G.diff];
// landelijke randprovincies van x die aan jou grenzen (nooit een stad, en x houdt er genoeg over)
const gRand = x => { const me = G.player; return owned(x).length < 7 ? [] : owned(x).filter(p => starOf(p) < 2 && ADJ[p].some(q => G.ctrl[q] === me && !LONG.has(ek(p, q)))).slice(0, 2); };
function gNeem(x, ps){ const me = G.player, l = ps.filter(p => G.ctrl[p] === x); if(!l.length) return; for(const p of l) setCtrl(p, me); nat(x).base = baseOf(x).filter(p => !l.includes(p)); nat(me).base = [...new Set(baseOf(me).concat(l))]; ownDirty = true; relocate(x); buildIdx(); dipChanged(); }
// een oorlog van de laatste weken tussen twee andere landen waar jij iets van kunt vinden: buren of grootmachten
function gOorlog(){
  const me = G.player, nb = neighbors(me); let best = null, bs = 0;
  for(const k in G.wars){ const [a, b] = k.split('|'); if(a === me || b === me || !alive(a) || !alive(b) || G.day - G.wars[k] > 40 || (G.gebW ||= {})[k] === G.wars[k] || atWar(a, me) || atWar(b, me) || isAlly(a) || isAlly(b)) continue;
    const s = aiKr(a) + aiKr(b) + (nb.includes(a) || nb.includes(b) ? 1e6 : 0); if((MAJORS.has(a) || MAJORS.has(b) || nb.includes(a) || nb.includes(b)) && s > bs){ bs = s; best = [a, b, k]; } }
  return best;
}
const gSteun = (x, y) => { gRel(x, 25); gRel(y, -20); G.lend.push({from:G.player, to:x, f:.1, until:G.day + 60}); };
const N = x => esc(cname(x));
// kan: gegevens voor de kaart of null · t: titel · s: uitleg · o: keuzes [teken, naam, wat het doet, gevolg, prijs in bevel]. De laatste keuze geldt ook als je niet antwoordt
const GEBS = {
  grens:{ic:'alarm', kan(){ const x = kies1(gBuren().filter(x => !dipBound(x) && relOf(x).v < 40)); return x && {x}; }, t:d => 'Schoten aan de grens met ' + N(d.x), s:() => 'Twee soldaten zijn gewond. Beide kanten geven elkaar de schuld',
    o:d => { const st = aiKr(G.player) >= aiKr(d.x); return [['duif', 'Bied excuses aan', 'Relatie +20, steun −4%', () => { gRel(d.x, 20); gWs(-4); }],
      ['zwaard', 'Eis genoegdoening', (st ? 'Zij zijn zwakker: je krijgt 180 dagen een oorlogsdoel' : 'Zij zijn sterker: +8% steun, geen oorlogsdoel') + '. Relatie −25', () => { gRel(d.x, -25); gWs(st ? 4 : 8); if(st) G.wg[d.x] = G.day + 180; }],
      ['wit', 'Laat het rusten', 'Relatie −5', () => gRel(d.x, -5)]]; }},
  vlucht:{ic:'leger', kan(){ const x = kies1(gBuren().filter(x => enemiesOf(x).length)); return x && {x}; }, t:d => 'Vluchtelingen uit ' + N(d.x), s:d => N(d.x) + ' is in oorlog. Duizenden mensen staan aan je grens',
    o:d => [['hand', 'Laat ze binnen', 'Relatie +20, en 2 divisies vrijwilligers melden zich', () => { gRel(d.x, 20); gDiv('inf', 2); }, 10], ['schild', 'Sluit de grens', 'Steun +4%, relatie −15', () => { gWs(4); gRel(d.x, -15); }]]},
  handel:{ic:'fab', kan(){ const l = gBuren().filter(x => relOf(x).v > -20), x = kies1(l); return x && {x}; }, t:d => N(d.x) + ' wil meer handel', s:() => 'Ze willen je kolen en staal, jij kunt hun machines gebruiken',
    o:d => [['fab', 'Koop machines', '+1 fabriek, relatie +10', () => { gFab(1); gRel(d.x, 10); }, 15], ['bevel', 'Verkoop grondstoffen', '+15 bevel, relatie +10', () => { gCp(15); gRel(d.x, 10); }], ['wit', 'Geen handel', 'Relatie −5', () => gRel(d.x, -5)]]},
  staking:{ic:'fab', kan(){ return nat(G.player).ws < 75 ? {} : null; }, t:() => 'De arbeiders staken', s:() => 'Ze willen kortere dagen. De fabrieken liggen stil',
    o:() => [['hand', 'Geef ze gelijk', 'Steun +12%', () => gWs(12), 15], ['fab', 'Laat ze doorwerken', '+1 fabriek, steun −8%', () => { gFab(1); gWs(-8); }]]},
  budget:{ic:'doel', kan(){ return {}; }, t:() => 'Extra geld voor het leger', s:() => 'Je mag kiezen waar het heen gaat',
    o:() => [...((G.fleets || []).length ? [['schip', 'Naar de vloot', '2 torpedobootjagers en 1 onderzeeboot', () => { navAddShip('dd'); navAddShip('dd'); navAddShip('sub'); }]] : []), ['jager', 'Naar de luchtmacht', '2 eskaders jagers', () => { for(let i = 0; i < 2; i++){ const p = spawnLoc(G.player, 'air'); if(p) spawnAir(G.player, 'fi', p); } }], ['leger', 'Naar het leger', '2 divisies infanterie', () => gDiv('inf', 2)]]},
  vrijw:{ic:'leger', kan(){ return enemiesOf(G.player).length ? {} : null; }, t:() => 'Vrijwilligers melden zich', s:() => 'De oorlog leeft bij de mensen. Waar zet je ze in?',
    o:() => [['leger', 'Naar het front', '3 divisies infanterie', () => gDiv('inf', 3), 10], ['schild', 'Bunkers bouwen', 'Bunkers langs je grens met de vijand', () => gBunkers(4)], ['fab', 'In de fabrieken', '+1 fabriek', () => gFab(1)]]},
  muiterij:{ic:'alarm', kan(){ return nat(G.player).ws < 40 ? {} : null; }, t:() => 'Je soldaten zijn moe', s:() => 'De steun voor de oorlog is laag. Er wordt openlijk geklaagd',
    o:() => [['hand', 'Geef ze verlof', 'Steun +15%', () => gWs(15), 10], ['zwaard', 'Grijp hard in', '+15 bevel, steun −5%', () => { gCp(15); gWs(-5); }]]},
  geleerde:{ic:'lab', kan(){ return G.res && G.res.slots.length ? {} : null; }, t:() => 'Een beroemde geleerde zoekt werk', s:() => 'Ze is haar land ontvlucht en kan bij jou aan de slag',
    o:() => [['lab', 'Zet haar op je onderzoek', 'Je lopende onderzoek is 40 dagen eerder klaar', () => { for(const s of G.res.slots) s.d = Math.max(1, s.d - 40); }], ['bevel', 'Vraag haar advies', '+20 bevel', () => gCp(20)]]},
  koop:{ic:'prov', kan(){ const x = kies1(gBuren().filter(x => !isAlly(x) && !MAJORS.has(x) && aiKr(x) < aiKr(G.player) && gRand(x).length)); return x && {x, l:gRand(x)}; }, t:d => N(d.x) + ' heeft geld nodig', s:d => 'Ze willen grensland verkopen: ' + d.l.map(plek).join(' en '),
    o:d => [['prov', 'Koop het', d.l.length + (d.l.length === 1 ? ' provincie' : ' provincies') + ', zonder dat iemand boos wordt', () => gNeem(d.x, d.l), 35], ['zwaard', 'Eis het op', 'Je krijgt het gratis. Relatie −30 en de buren schrikken (agressie +12)', () => { gNeem(d.x, d.l); gRel(d.x, -30); for(const y of neighbors(d.x)) addAE(y, 12); addAE(d.x, 12); }], ['wit', 'Niet nodig', 'Er verandert niets', () => {}]]},
  oorlog:{ic:'oorlog', kan(){ const w = gOorlog(); return w && {x:w[0], y:w[1], w:w[2]}; }, t:d => 'Oorlog: ' + N(d.x) + ' tegen ' + N(d.y), s:() => 'Beide landen vragen wat jij doet',
    o:d => [['hand', 'Steun ' + N(d.x), '10% van je productie, 60 dagen. Relatie +25, met ' + N(d.y) + ' −20', () => gSteun(d.x, d.y)], ['hand', 'Steun ' + N(d.y), '10% van je productie, 60 dagen. Relatie +25, met ' + N(d.x) + ' −20', () => gSteun(d.y, d.x)], ['fab', 'Verkoop aan allebei', '+1 fabriek, relatie met beide −10', () => { gFab(1); gRel(d.x, -10); gRel(d.y, -10); }], ['wit', 'Blijf erbuiten', '+10 bevel', () => gCp(10)]]},
  // deze twee komen niet op hun beurt maar zodra je bedreigd wordt
  dreig:{los:1, ic:'alarm', kan:() => null, ok:d => G.aiJust[d.x] != null && !atWar(d.x, G.player), t:d => N(d.x) + ' maakt zich klaar voor oorlog', s:d => 'Over ' + Math.max(0, Math.ceil(G.aiJust[d.x] - G.day)) + ' dagen willen ze jou aanvallen',
    o:d => [['duif', 'Praat het uit', 'De aanval gaat niet door, 180 dagen geen oorlog. Steun −5%', () => { G.pact[d.x] = Math.max(G.pact[d.x] || 0, G.day + 180); aiVriend(d.x); gWs(-5); dipChanged(); }, gPrijs()], ['schild', 'Versterk de grens', '2 divisies en bunkers aan de grens met ' + N(d.x), () => { gDiv('inf', 2); gBunkers(4, d.x); }], ['zwaard', 'Laat ze maar komen', 'Steun +10%', () => gWs(10)]]},
  coalitie:{los:1, ic:'verbond', kan:() => null, ok:d => { const b = bondVan(d.x); return !!b && b.t === G.player && b.go != null && !atWar(d.x, G.player); }, t:() => 'Een coalitie wil je aanvallen', s:d => { const D = dreiging(); return bondNm(D.l) + ', over ' + (D.go || 0) + ' dagen'; },
    o:d => [['duif', 'Koop ' + N(d.x) + ' om', 'Hun sterkste land stapt eruit, 180 dagen geen oorlog', () => { G.pact[d.x] = Math.max(G.pact[d.x] || 0, G.day + 180); aiVriend(d.x); dipChanged(); }, gPrijs()], ['schild', 'Versterk de grens', '3 divisies en bunkers', () => { gDiv('inf', 3); gBunkers(5); }], ['zwaard', 'Laat ze maar komen', 'Steun +10%', () => gWs(10)]]}
};
// bunkers waar het nodig is: aan de grens met x, anders met een vijand, anders met de sterkste buur
function gBunkers(k, x){
  const me = G.player, ens = x ? [x] : enemiesOf(me).length ? enemiesOf(me) : sterkst(neighbors(me)).slice(0, 1);
  for(const p of owned(me).filter(p => (G.forts[p] || 0) < 3 && ADJ[p].some(q => ens.includes(G.ctrl[q]))).sort((a, b) => STAR[b] - STAR[a]).slice(0, k)) G.forts[p] = (G.forts[p] || 0) + 1;
}
function gebKaart(g, d){ const cd = Object.assign({k:'geb', g, ev:1, day:G.day}, d); G.cards ||= []; if(G.cards.some(c => c.k === 'geb' && c.g === g)) return; ntfAdd(cd); cardSig = ''; if(typeof sfx === 'function') sfx('card'); }
const gebOk = cd => { const E = hasK(GEBS, cd.g) && GEBS[cd.g]; return !!E && (cd.x == null || hasK(CN, cd.x) && alive(cd.x) && (!E.los || E.ok(cd))) && (cd.y == null || hasK(CN, cd.y) && alive(cd.y)) && (!cd.l || Array.isArray(cd.l) && cd.l.every(p => hasK(P, p) && G.ctrl[p] === cd.x)) && !(cd.x && atWar(cd.x, G.player)); };
function gebDag(){
  const d = G.day, me = G.player; if(!alive(me)) return; G.gebD ||= {}; if(G.gebN == null) G.gebN = d + (d < 5 ? 12 : 4);
  if(d < G.gebN || cardOpen()) return;
  const L = []; for(const g in GEBS){ if(GEBS[g].los || (G.gebD[g] || 0) > d) continue; const v = GEBS[g].kan(); if(v) L.push([g, v]); }
  if(!L.length){ G.gebN = d + 5; return; }
  const w = L.find(x => x[0] === 'oorlog'), [g, v] = w || kies1(L); if(g === 'oorlog'){ G.gebW[v.w] = G.wars[v.w]; delete v.w; }
  G.gebD[g] = d + (g === 'oorlog' ? 60 : 110); G.gebN = d + 18 + Math.floor(Math.random()*13); gebKaart(g, v);
}
// een land of coalitie heeft een aanval op jou aangekondigd: je mag er meteen iets mee
const gebDreig = x => gebKaart('dreig', {x}), gebCoal = l => { if(l.length) gebKaart('coalitie', {x:sterkst(l)[0]}); };
function gebH(cd, head){
  const E = GEBS[cd.g], cp = nat(G.player).cp;
  return head(E.ic, E.t(cd), E.s(cd), E.los ? 'lose' : '') + '<div class="copts">' + E.o(cd).map(([i, t, s, f, c], n) => '<button class="copt' + (n ? '' : ' pri') + '" data-c="g' + n + '"' + (c && cp < c ? ' disabled' : '') + '>' + ic(i) + '<span><b>' + t + '</b><small>' + s + (c ? ' · kost ' + c + ' bevel' + (cp < c ? ' (je hebt ' + Math.floor(cp) + ')' : '') : '') + '</small></span></button>').join('') + '</div>';
}
function gebDoe(cd, keuze){
  if(!gebOk(cd)) return; const L = GEBS[cd.g].o(cd), m = /^g(\d)$/.exec(keuze || ''); let k = m && L[+m[1]] || L[L.length - 1]; const n = nat(G.player);
  if(k[4]){ if(n.cp < k[4]) k = L[L.length - 1]; else n.cp -= k[4]; }
  k[3](); logAdd(GEBS[cd.g].t(cd).replace(/&[a-z#0-9]+;/g, ' ') + ': ' + k[1], '', 'geb'); stripSig = null; sheetSig = ''; overDirty = true;
}
