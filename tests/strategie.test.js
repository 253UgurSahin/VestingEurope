// De computerlanden: coalities tegen wie te groot wordt, oorlogsplannen met een maand aanloop, opbouw in vrede, hulp aan het front, en wat je daarvan ziet.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { open, play, waitFor, zaad } = require('./helpers');

// stijl: 'easy', 'strat' (Commandant) of niets (Klassiek)
const begin = (land, niveau, stijl) => `(()=>{ ${zaad(1)}; SET.easy = ${stijl === 'easy'}; SET.strat = ${stijl === 'strat'}; SET.sound = SET.music = false; newGame('${land}', ${niveau}); onGameLoaded(true); ezTutOff(); G.fsHide = 1; G.paused = true; renderAll(); })()`;
// land t krijgt er hele landen bij (die verdwijnen), zodat het ineens veel groter is
const groei = (t, l) => `(()=>{ for(const c of ${JSON.stringify(l)}){ for(const p of owned(c).slice()) setCtrl(p, '${t}'); G.units = G.units.filter(u => u.c !== c); nat(c).alive = false; } DIPV++; buildIdx(); })()`;
const GROOT = ['pl', 'cz', 'at', 'ch', 'dk', 'nl', 'be', 'hu', 'sk'], altijd = 'Math.random = () => 0';
const meldingen = 'G.log.map(x => x.m || x.t || JSON.stringify(x)).join("\\n")';

test('wie te groot wordt krijgt een coalitie tegen zich: ze waarschuwen een maand, vallen samen aan en helpen elkaar', async t => {
  const { errors, ev } = await open(t);
  // niemand is bang voor een land dat niet groeit
  await ev(begin('de', 1)); await ev(`(()=>{ G.day = 200; ${altijd}; bondTick(); for(const t of bondDoelen()) bondWerf(t); })()`); assert.equal(await ev(`!!bondTegen('de')`), false);
  await ev(begin('de', 1)); await ev(groei('de', GROOT)); await ev(`(()=>{ G.day = 200; ${altijd}; bondWerf('de'); })()`);
  const b = await ev(`(()=>{ const b = bondTegen('de'); return b && {l:b.l, go:b.go, bang:b.l.every(x => vbBang(x, 'de')), los:b.l.every(x => !atWar(x, 'de'))}; })()`);
  assert.ok(b && b.l.length >= 2 && b.l.length <= 3 && b.bang && b.los && b.go === null, JSON.stringify(b));
  // een zwakker doel: ze kiezen een dag, dertig dagen vooruit, en dat staat in beeld
  const plan = await ev(`(()=>{ ${altijd}; G.units = G.units.filter(u => u.c !== 'de' || u.id % 6 === 0); buildIdx(); G.day = 235; bondTick(); const b = bondTegen('de'), D = dreiging(); return {go:b.go - G.day, D, just:b.l.filter(x => neighbors('de').includes(x)).map(x => G.aiJust[x] - G.day), oorlog:enemiesOf('de').length}; })()`);
  assert.equal(plan.go, 30); assert.equal(plan.D.go, 30); assert.deepEqual(plan.D.l, b.l); assert.deepEqual(plan.D.los, [], 'leden staan niet ook nog eens los in de lijst'); assert.ok(plan.just.length && plan.just.every(x => x === 30)); assert.equal(plan.oorlog, 0);
  // op die dag: allemaal tegelijk, en de tijd staat stil zodat je kunt reageren
  const aanval = await ev(`(()=>{ ${altijd}; G.day = bondTegen('de').go; G.paused = false; const buur = bondTegen('de').l.filter(x => neighbors('de').includes(x)); bondTick(); return {buur, vij:enemiesOf('de'), coal:G.stats.coal, stil:G.paused, go:dreiging().go}; })()`);
  assert.ok(aanval.buur.length && aanval.buur.every(x => aanval.vij.includes(x)), JSON.stringify(aanval)); assert.deepEqual([aanval.coal, aanval.stil, aanval.go], [1, true, null]);
  await play(ev, 10); assert.deepEqual(errors, []);
});

test('één lid van de coalitie aanvallen betekent oorlog met alle buren erin; een verdrag haalt een lid eruit', async t => {
  const { errors, ev } = await open(t);
  const klaar = async () => { await ev(begin('de', 1)); await ev(groei('de', ['pl', 'cz', 'at'])); await ev(`(()=>{ G.day = 200; G.bond = [{t:'de', l:['fr', 'be', 'hu'], go:null, rust:999}]; for(const x of G.bond[0].l) G.relB[x] = 60; DIPV++; nat('de').cp = 100; })()`); };
  await klaar(); assert.deepEqual(await ev(`(()=>{ ${altijd}; const voor = ezFoe('be')[2]; declare('de', 'be'); return [voor.sort(), enemiesOf('de').sort()]; })()`), [['fr', 'hu'], ['be', 'fr', 'hu']], 'de anderen tellen vooraf al mee in de sterkte, en helpen dan ook echt');
  await klaar(); await ev(`dipDo('pact', 'be')`); assert.deepEqual(await ev(`[bondTegen('de').l, hasPact('be')]`), [['fr', 'hu'], true]);
  // de adviseur noemt zo'n verdrag, ook als je al met iemand anders in oorlog bent
  await klaar(); assert.match(await ev(`(()=>{ SET.easy = true; ${altijd}; declare('de', 'dk'); G.bond[0].go = 225; EZ.advK = null; const a = ezAdvice(); SET.easy = false; return a.t + ' ' + a.a; })()`), /coalitie valt over 25 dagen aan.* fr:/);
  await klaar(); await ev(`dipDo('pact', 'be')`);
  // met twee verdragen is er geen coalitie meer over
  await ev(`dipDo('pact', 'hu'); if(!hasPact('hu')){ nat('de').cp = 100; dipDo('pact', 'hu'); } G.day += 5; bondTick();`); assert.deepEqual(await ev(`[!!bondTegen('de'), dreiging().l]`), [false, []]);
  assert.match(await ev(`$('toasts').textContent + ${meldingen}`), /uit elkaar gevallen/); assert.deepEqual(errors, []);
});

test('geen verrassingen: wie bij een coalitie gaat laat zijn eigen aanvalsplan vallen, en een coalitie zonder buren kondigt niets aan', async t => {
  const { errors, ev } = await open(t); await ev(begin('de', 1)); await ev(groei('de', GROOT));
  const r = await ev(`(()=>{ ${altijd}; G.day = 200; nat('fr').plan = {x:'de', go:215}; G.aiJust.fr = 215; bondWerf('de'); return {l:bondTegen('de').l, plan:!!nat('fr').plan, just:'fr' in G.aiJust, D:dreiging()}; })()`);
  assert.ok(r.l.includes('fr') && !r.plan && !r.just && r.D.go === null && !r.D.los.length, JSON.stringify(r));
  // drie woedende landen die niet aan jou grenzen (zij sturen hooguit productie), en daarna drie buren: die geven twintig dagen
  const q = await ev(`(()=>{ clearToasts(); G.bond = []; G.aiJust = {}; bondBoos(['pt', 'gr', 'ie']); const ver = [bondTegen('de').go, $('toasts').textContent]; G.bond = []; bondBoos(['fr', 'lu', 'it']); return [ver, bondTegen('de').go - G.day, G.log.length]; })()`);
  assert.deepEqual(q[0], [null, '']); assert.equal(q[1], 20); assert.deepEqual(errors, []);
});

test('computerlanden bewaken het evenwicht ook onderling', async t => {
  const { errors, ev } = await open(t); await ev(begin('pt', 1)); await ev(groei('de', GROOT));
  const r = await ev(`(()=>{ ${altijd}; G.day = 200; const doel = bondDoelen(); for(const t of doel) bondWerf(t); const b = bondTegen('de'); if(!b) return {doel}; declare('de', b.l[0]); return {doel, l:b.l, mee:b.l.filter(x => atWar(x, 'de')), buur:b.l.filter(x => neighbors('de').includes(x)), ik:enemiesOf('pt'), D:dreiging()}; })()`);
  assert.ok(r.doel.includes('de') && r.l.length >= 2, JSON.stringify(r)); assert.deepEqual(r.mee.sort(), r.buur.sort(), 'de buren in de coalitie springen het lid bij'); assert.deepEqual([r.ik, r.D.l], [[], []], 'jij hebt er niets mee te maken');
  // en twee landen die allebei zo'n reus vrezen leggen hun eigen ruzie bij
  assert.equal(await ev(`(()=>{ const b = bondTegen('de').l; return aiSamen(b[0], b[1]); })()`), 'de');
  await play(ev, 10); assert.deepEqual(errors, []);
});

test('een oorlogsplan: een maand lang gaat het leger naar de grens, dan pas volgt de aanval, en alleen als het nog kan', async t => {
  const { errors, ev } = await open(t); await ev(begin('pt', 1));
  await ev(`(()=>{ G.day = 200; G.units = G.units.filter(u => u.c !== 'pl' || u.id % 4 === 0); buildIdx(); nat('de').plan = {x:'pl', go:230}; for(const c of CIDS) if(c !== 'de') nat(c).ws = 20; nat('de').ws = 80; })()`);   // de rest is oorlogsmoe en begint niets
  const klaar = `(UBY.de || []).filter(u => ADJ[u.loc].some(q => G.ctrl[q] === 'pl')).length/UCNT.de`, voor = await ev(klaar); await play(ev, 25); const na = await ev(`[${klaar}, atWar('de', 'pl')]`);
  assert.ok(na[0] > voor + 0.2, 'meer van het leger staat klaar aan de Poolse grens: ' + voor + ' → ' + na[0]); assert.equal(na[1], false, 'nog geen oorlog');
  await play(ev, 6); assert.equal(await ev(`atWar('de', 'pl')`), true); assert.equal(await ev(`!!nat('de').plan`), false);
  // tegen jou: je ziet het aankomen, en een leger dat intussen groot genoeg is houdt het tegen
  await ev(begin('pl', 1)); await ev(`(()=>{ G.day = 200; const n = nat('de'); n.plan = {x:'pl', go:230}; G.aiJust.de = 230; renderAll(); })()`); assert.deepEqual(await ev('dreiging().los'), [['de', 30]]);
  await ev(`(()=>{ clearToasts(); G.units = G.units.filter(u => u.c !== 'de' || u.id % 5 === 0); buildIdx(); G.day = 230; aiDeclare('de'); })()`);
  assert.deepEqual(await ev(`[atWar('de', 'pl'), !!nat('de').plan, dreiging().los]`), [false, false, []]); assert.match(await ev(`$('toasts').textContent + ${meldingen}`), /ziet af van een aanval/); assert.deepEqual(errors, []);
});

test('in vrede bouwt een computerland fabrieken zodra zijn leger groot genoeg is; met een oorlogsplan gaat alles naar het leger', async t => {
  const { errors, ev } = await open(t); await ev(begin('pt', 1));
  const r = await ev(`(()=>{ const uit = {}; for(const plan of [false, true]){ const n = nat('ro'); n.q = []; n.kar = 's'; delete n.plan; if(plan) n.plan = {x:'bg', go:G.day + 30}; G.bond = []; for(let i = 0; i < 6; i++) aiProduce('ro'); uit[plan] = n.q.map(q => (ITEMS[q.k] || {}).kind); } return uit; })()`);
  assert.ok(r.false.includes('fab'), 'vrede: ' + r.false); assert.ok(r.true.includes('unit') && !r.true.includes('fab'), 'plan: ' + r.true); assert.deepEqual(errors, []);
});

test('aan het front: een aangevallen provincie krijgt hulp van ernaast, en wie dreigt af te sluiten wordt herkend', async t => {
  const { errors, ev } = await open(t); await ev(begin('pt', 1));
  const r = await ev(`(()=>{ // Frankrijk valt één Duitse provincie aan met een overmacht; ernaast staan Duitse divisies met niemand tegenover zich
    declare('fr', 'de'); G.units = G.units.filter(u => u.c !== 'fr' && u.c !== 'de'); buildIdx(); const t = owned('de').find(p => ADJ[p].some(q => G.ctrl[q] === 'fr' && !SEA.has(ek(p, q))) && ADJ[p].filter(q => G.ctrl[q] === 'de' && !ADJ[q].some(z => G.ctrl[z] === 'fr')).length > 1);
    const van = ADJ[t].find(q => G.ctrl[q] === 'fr' && !SEA.has(ek(t, q))), naast = ADJ[t].filter(q => G.ctrl[q] === 'de' && !ADJ[q].some(z => G.ctrl[z] === 'fr') && !SEA.has(ek(t, q)));
    const zet = (c, p, n) => { for(let i = 0; i < n; i++) spawn(c, 'inf', p); }; zet('fr', van, 5); zet('de', t, 1); for(const q of naast) zet('de', q, 3); buildIdx(); for(const u of G.units) if(u.c === 'fr') u.att = t; G.battles = [{t, att:'fr', def:'de', a:0, d:0}];
    aiHulp('de'); return {hulp:G.units.filter(u => u.c === 'de' && u.path[0] === t).length, blijft:naast.length*3}; })()`);
  assert.ok(r.hulp >= 1 && r.hulp <= r.blijft, JSON.stringify(r));
  // een schiereiland met één toegang: valt die weg, dan zit alles erachter vast
  const z = await ev(`(()=>{ const max = stap(4); for(const n of PIDS){ const o = G.ctrl[n], l = aiZak(o, n); if(l.length){ const zien = new Set([l[0]]), q = [l[0]]; let uit = false; for(let i = 0; i < q.length; i++) for(const y of ADJ[q[i]]) if(y !== n && !SEA.has(ek(q[i], y)) && !zien.has(y)){ if(!l.includes(y) && G.ctrl[y] === o) uit = true; zien.add(y); if(l.includes(y)) q.push(y); } return {n, l:l.length, max, uit}; } } return null; })()`);
  assert.ok(z && z.l >= 1 && !z.uit, JSON.stringify(z)); assert.deepEqual(errors, []);
});

test('opslaan en laden: coalitie, plannen en karakters blijven staan, en onzin uit een bestand valt weg', async t => {
  const { errors, ev } = await open(t); await ev(begin('de', 1, 'strat'));
  const s = await ev(`(()=>{ G.day = 210; G.bond = [{t:'de', l:['fr', 'pl', 'be'], go:235, rust:0}]; for(const x of G.bond[0].l) G.aiJust[x] = 235; nat('it').plan = {x:'at', go:225}; return {map:'europe', name:'Duitsland', G:JSON.parse(JSON.stringify(G))}; })()`);
  await ev(`loadSaved(${JSON.stringify(s)})`); assert.deepEqual(await ev(`[G.bond, nat('it').plan, nat('fr').kar, dreiging().go]`), [s.G.bond, { x: 'at', go: 225 }, s.G.nations.fr.kar, 25]);
  const kapot = JSON.parse(JSON.stringify(s)); kapot.G.bond = [{ t: 'de', l: ['fr', 'xx', 'de', 'fr', 7, 'pl'], go: 'morgen', rust: null }, { t: 'zz', l: ['it', 'es'] }, { t: 'it', l: ['pl', 'gr'] }, 5, { t: 'es' }]; kapot.G.nations.it.plan = { x: 'xx', go: 3 }; kapot.G.nations.es.plan = 'weg'; kapot.G.nations.fr.kar = 'constructor'; kapot.G.nations.gb.foc = { x: 'nergens' };
  await ev(`loadSaved(${JSON.stringify(kapot)})`); assert.deepEqual(await ev(`[G.bond, 'plan' in nat('it'), 'plan' in nat('es'), 'foc' in nat('gb')]`), [[{ t: 'de', l: ['fr', 'pl'], go: null, rust: 0 }], false, false, false]);
  assert.match(await ev(`nat('fr').kar`), /^[avs]$/); await play(ev, 30); assert.deepEqual(errors, []);
  // een spel van voor de coalities: gewoon verder spelen
  const oud = JSON.parse(JSON.stringify(s)); delete oud.G.bond; for (const c in oud.G.nations) for (const k of ['plan', 'foc', 'kar']) delete oud.G.nations[c][k];
  await ev(`loadSaved(${JSON.stringify(oud)})`); assert.equal(await ev(`CIDS.every(c => c === G.player || KAR[nat(c).kar])`), true); await play(ev, 40); assert.deepEqual(errors, []);
});

test('Eenvoudig: de coalitie staat bovenin met vlaggen en een aftelling, en de adviseur weet wie je eruit haalt', async t => {
  for (const telefoon of [false, true]) {
    const { page, errors, ev } = await open(t, telefoon ? { viewport: { width: 390, height: 844 }, mobile: true } : {}); await ev(begin('de', 1, 'easy'));
    await ev(`(()=>{ G.day = 210; G.bond = [{t:'de', l:['fr', 'pl', 'be'], go:235, rust:0}]; for(const x of G.bond[0].l){ G.aiJust[x] = 235; G.relB[x] = x === 'be' ? 60 : -40; } nat('de').cp = 100; DIPV++; EZ.advK = null; renderAll(); })()`);
    await waitFor(page, `document.querySelector('.ez-pill.war')`); const pil = await ev(`(()=>{ const e = document.querySelectorAll('.ez-pill.war'), b = e[0].getBoundingClientRect(); return {n:e.length, t:e[0].textContent, tip:e[0].title, vlag:e[0].children.length, past:b.left >= 0 && b.right <= innerWidth}; })()`);
    assert.equal(pil.n, 1, 'één coalitie, niet ook nog eens drie losse dreigingen'); assert.match(pil.t, /25 d/); assert.match(pil.tip, /Frankrijk/); assert.ok(pil.vlag >= 4 && pil.past, JSON.stringify(pil));
    const adv = await ev(`(()=>{ const b = document.querySelector('.ez-bub'); return [b.textContent, b.querySelector('[data-ezadv]').dataset.eza]; })()`); assert.match(adv[0], /coalitie valt over 25 dagen aan/); assert.equal(adv[1], 'fr:be');
    await page.click('[data-ezadv]'); await waitFor(page, `hasPact('be') || isAlly('be') || UI.sheet`); assert.deepEqual(errors, []);
  }
});

test('strategie: de generaal laat legers niet pendelen', { timeout: 120000 }, async t => {
  const { ev, errors } = await open(t, { viewport: { width: 700, height: 500 } });
  // heen, terug en weer heen binnen twaalf dagen, zonder dat er gevochten is (één keer terugtrekken na een te gewaagde opmars mag)
  const r = await ev(`(() => { let stap = 0, pendel = 0; for(const z of [7, 2]){ ${zaad('z')}; SET.easy = false; SET.strat = false; newGame('tr', 0); onGameLoaded(true); G.fsHide = 1; G.paused = true; nat('tr').auto = true; const H = new Map();
    for(let d = 0; d < 220 && !G.over; d++){ if(d === 25) for(const x of ['bg', 'ro']) if(!atWar('tr', x)) declare('tr', x); const slag = new Set(G.battles.map(b => b.t));
      for(let s = 0; s < 4; s++){ moveUnits(.25); for(const u of G.units) if(u.c === 'tr'){ let h = H.get(u.id); if(!h) H.set(u.id, h = [[u.loc, G.day]]); if(u.att || slag.has(u.loc)) h.splice(1); if(h[0][0] !== u.loc){ stap++; h.unshift([u.loc, G.day]); if(h.length > 3 && h[2][0] === u.loc && h[3][0] === h[1][0] && G.day - h[2][1] < 12) pendel++; h.length = Math.min(h.length, 4); } } }
      G.day++; dailyTick(); while(G.cards && G.cards.length) resolveCard(G.cards[0].k === 'surr' ? 'conf' : G.cards[0].k === 'conf' ? 'sign' : 'no'); } } return [stap, pendel]; })()`);
  assert.ok(r[0] > 500, 'er wordt gereden ' + r); assert.ok(r[1] <= 1, 'niemand pendelt ' + r); assert.deepEqual(errors, []);
});

test('Makkelijk: reservisten als je vijanden sterker zijn, hooguit eens in de 45 dagen en nooit boven de legerlimiet; hogere niveaus krijgen niets', async t => {
  const { errors, ev } = await open(t); const erbij = `(()=>{ const n = UBY.nl.length; noodTick(); buildIdx(); return UBY.nl.length - n; })()`;
  await ev(begin('nl', 0, 'easy')); assert.equal(await ev(erbij), 0, 'in vrede komt er niemand');
  await ev(`declare('de', 'nl')`); const a = await ev(erbij); assert.ok(a >= 4, 'reservisten: ' + a); assert.match(await ev(meldingen), /Reservisten: \d+ divisies extra tegen Duitsland/);
  assert.equal(await ev(erbij), 0, 'niet twee keer achter elkaar'); assert.ok(await ev(`(()=>{ G.day += 45; G.units = G.units.filter(u => u.c !== 'nl' || u.id % 3 === 0); buildIdx(); return ${erbij}; })()`) > 0, 'na 45 dagen weer');
  const vol = await ev(`(()=>{ for(let i = 0; i < 12; i++){ G.day += 45; noodTick(); buildIdx(); } return [UBY.nl.length, armyCap('nl')]; })()`); assert.ok(vol[0] <= vol[1], JSON.stringify(vol));
  // veel sterker dan de vijand: geen hulp nodig
  await ev(begin('de', 0, 'easy')); assert.equal(await ev(`(()=>{ declare('de', 'dk'); const n = UBY.de.length; noodTick(); buildIdx(); return UBY.de.length - n; })()`), 0);
  // Normaal en hoger, of een eigen spel zonder voordeel: geen vangnet
  for(const n of [1, 2, 3]){ await ev(begin('nl', n)); assert.equal(await ev(`(()=>{ declare('de', 'nl'); return ${erbij}; })()`), 0, 'niveau ' + n); }
  await ev(`newGame('nl', 0, {help:-1, ai:0})`); assert.equal(await ev(`(()=>{ buildIdx(); declare('de', 'nl'); return ${erbij}; })()`), 0, 'eigen spel zonder voordeel');
  assert.deepEqual(errors, []);
});

test('Makkelijk is te winnen: met alleen de generaal en steeds de zwakste buur aanvallen overleeft een klein en een groot land drie jaar en groeit het flink', async t => {
  const { errors, ev } = await open(t);
  for(const land of ['nl', 'tr']){
    await ev(begin(land, 0, 'easy')); const start = await ev(`owned('${land}').length`);
    for(let d = 0; d < 1095 && !await ev('G.won'); d += 15) await ev(`(()=>{ for(let i = 0; i < 15 && !G.over && !G.won; i++){
      while(G.cards && G.cards.length){ const k = G.cards[0].k; resolveCard(k === 'surr' ? 'conf' : k === 'conf' ? 'sign' : k === 'arm' ? 'yes' : 'no'); }
      moveUnits(1); G.day++; dailyTick(); if(G.day % 5 === 0 && !enemiesOf('${land}').length && !ezG().atk){ const l = ezNbrs().filter(x => !ezCanAtk(x)).sort((a, b) => ezFoe(a)[0] - ezFoe(b)[0]); if(l.length && ezFoe(l[0])[0] < .95) ezAttack(l[0]); } } })()`);
    const r = await ev(`({n:owned('${land}').length, over:G.over, won:G.won, dag:G.day})`); assert.ok(r.won || !r.over && r.n >= Math.max(1.8*start, 90), land + ' ' + start + ' ' + JSON.stringify(r));
  }
  assert.deepEqual(errors, []);
});

test('vóór een aanval zie je wie er meedoet, en dat klopt met wat er dan gebeurt', async t => {
  const { page, ev, errors } = await open(t);
  const begin = (easy, strat) => `(()=>{ SET.easy = ${easy}; SET.strat = ${strat}; newGame('de', 1); onGameLoaded(true); if(SET.easy) ezTutOff(); G.paused = true; G.fsHide = 1; G.day = 60; G.prot = {pl:'fr'}; G.pact = {}; G.ally = {it:1}; G.truce = {}; G.bond = [{t:'de', l:['pl', 'cz', 'at', 'gr'], go:null, rust:9999}]; G.ae = {lt:95}; G.cards = []; dipChanged(); })()`;
  await ev(begin(false, true));
  const K = await ev(`(()=>{ const K = aanvalKijk('pl'); return {mee:K.mee.map(q => q[0]).sort(), boos:K.boos, bond:K.bond, al:K.al}; })()`);
  assert.deepEqual(K, { mee: ['at', 'cz', 'fr'], boos: ['lt'], bond: ['it'], al: [] }, 'Griekenland zit in de coalitie maar grenst niet aan ons');
  // een verdrag haalt een helper eruit, en een oorlog die al loopt zie je ook
  assert.deepEqual(await ev(`(()=>{ G.pact.fr = 999; G.wars[wk('ua', 'pl')] = 1; warsChanged(); dipChanged(); const K = aanvalKijk('pl'), r = [K.mee.map(q => q[0]).sort(), K.al]; delete G.pact.fr; delete G.wars[wk('ua', 'pl')]; warsChanged(); dipChanged(); return r; })()`), [['at', 'cz'], ['ua']]);
  // het scherm: in elke speelstijl staan de namen erbij, en de kaart kleurt mee
  for (const [nm, e, s, sel] of [['Commandant', false, true, '#strip'], ['Klassiek', false, false, '#strip'], ['Eenvoudig', true, false, '#ezSheet']]) {
    await ev(begin(e, s)); await ev(e ? `ezAct('land:pl')` : `UI.info = CN.pl.cap; renderAll()`); await waitFor(page, `KIJKT === 'pl' && !!document.querySelector('${sel} .kijk')`);
    const tx = await ev(`document.querySelector('${sel} .kijk').textContent`);
    for (const w of ['Helpt Polen', 'Frankrijk', 'Tsjechië', 'Oostenrijk', 'Wordt boos', 'Litouwen', 'Jouw bondgenoten', 'Italië', 'Zij samen']) assert.ok(tx.includes(w), nm + ' mist ' + w + ': ' + tx);
    await ev(e ? `ezAct('close'); renderAll()` : `UI.info = null; renderAll()`); await waitFor(page, 'KIJKT === null');
  }
  // en dan echt aanvallen: precies die landen doen mee (de trouw van een coalitie is hier zeker, omdat het toeval vaststaat)
  await ev(begin(false, true)); assert.deepEqual(await ev(`(()=>{ const r = Math.random; Math.random = () => 0; declare('de', 'pl'); Math.random = r; return enemiesOf('de').slice().sort(); })()`), ['at', 'cz', 'fr', 'pl']);
  assert.deepEqual(errors, []);
});

test('de generaal vergeet de luchtmacht en de vloot niet', async t => {
  const { ev, errors } = await open(t);
  // alleen de productie draait mee: zo hangt het niet af van hoe een oorlog loopt. Geeft divisies, jagers en vlootkracht na zoveel dagen
  const bouw = (land, dagen, extra = '') => ev(`(()=>{ ${zaad(2)}; SET.easy = false; SET.strat = true; newGame('${land}', 1); onGameLoaded(true); G.paused = true; const me = G.player, kr = () => G.fleets.reduce((s, f) => s + shipPow(f.ships), 0), v0 = kr(), l0 = G.air.filter(w => w.c === me).length, d0 = UCNT[me]; ${extra}
    for(let i = 0; i < ${dagen}; i++){ G.day++; ecoDay(nat(me)); buildIdx(); } return {vloot:[v0, kr()], doel:navDoel().d, lucht:[l0, G.air.filter(w => w.c === me).length], leger:[d0, UCNT[me]], vol:UCNT[me] >= armyCap(me)}; })()`);
  const de = await bouw('de', 240); assert.ok(de.vloot[1] > de.vloot[0] + 5, 'in vrede groeit de vloot, ook als het leger nog niet vol is: ' + JSON.stringify(de)); assert.equal(de.vol, false); assert.ok(de.leger[1] >= de.leger[0] + 5, 'het leger blijft voorgaan: ' + JSON.stringify(de));
  const nl = await bouw('nl', 240); assert.ok(nl.vloot[1] > nl.vloot[0] && nl.lucht[1] >= nl.lucht[0] + 2, 'ook een klein land: ' + JSON.stringify(nl));
  // een doelwit met een vloot weegt zwaarder dan een buur in vrede
  const oorlog = await bouw('nl', 240, `G.just = {c:'gb', until:9999};`); assert.ok(oorlog.doel > nl.doel && oorlog.vloot[1] > nl.vloot[1], JSON.stringify([nl, oorlog]));
  // zonder kust geen schepen, en met te weinig divisies eerst het leger
  assert.deepEqual(await ev(`(()=>{ newGame('cz', 1); onGameLoaded(true); return [navDoel().d, deelMin(30), deelMin(10)]; })()`), [0, 9, 3]);
  // Klassiek en Eenvoudig, met één rij voor alles: ook daar komen er jagers en schepen bij, terwijl het leger nog lang niet vol is
  const kl = await ev(`(()=>{ ${zaad(2)}; SET.strat = false; newGame('nl', 1); onGameLoaded(true); const n = nat('nl'); let unit = 0, lucht = 0, schip = 0; for(let i = 0; i < 40; i++){ n.q = []; aiProduce('nl'); for(const q of n.q) ITEMS[q.k].kind === 'air' ? lucht++ : SHIPC[q.k] ? schip++ : unit++; } return [unit, lucht, schip]; })()`);
  assert.ok(kl[1] >= 8 && kl[0] > kl[1], 'ongeveer een op de vier of vijf: ' + kl); assert.ok(kl[2] >= 3 && kl[2] < kl[0], 'ook schepen, maar minder dan divisies: ' + kl); assert.deepEqual(errors, []);
});

test('in elke speelstijl staat de generaal vanaf het begin aan, en in Klassiek blijft hij uit als jij hem uitzet', async t => {
  const { ev, errors } = await open(t);
  for (const [nm, stijl] of [['Eenvoudig', 'easy'], ['Commandant', 'strat'], ['Klassiek', '']]) {
    await ev(begin('nl', 1, stijl)); assert.equal(await ev(`nat('nl').auto`), true, nm);
  }
  // hij bouwt echt, en wat hij doet vinkt de eerste stappen niet af: die zijn van jou
  const r = await ev(`(()=>{ G.fsHide = 0; for(let i = 0; i < 12; i++){ G.cards = []; moveUnits(1); G.day++; dailyTick(); } return {rij:nat('nl').q.length, stappen:FS.filter(f => f.done()).map(f => f.k)}; })()`);
  assert.ok(r.rij > 0, 'er staat iets in de rij'); assert.deepEqual(r.stappen, []);
  const klik = s => ev(`(()=>{ const e = document.querySelector('${s}'); e.click(); })()`);
  await ev(`UI.sheet = 'prod'; renderAll()`); await klik('#sheet [data-q="fi"]'); await ev(`UI.sheet = 'info'; renderAll()`); await klik('#sheet [data-auto]');
  assert.deepEqual(await ev(`[nat('nl').auto, FS.filter(f => f.done()).map(f => f.k)]`), [false, ['prod', 'gen']]);
  // uit blijft uit na opslaan en laden, ook op dag 0
  await ev(`newGame('nl', 1); onGameLoaded(true); nat('nl').auto = false; G = JSON.parse(JSON.stringify(G)); onGameLoaded(false)`); assert.equal(await ev(`nat('nl').auto`), false);
  assert.deepEqual(errors, []);
});
