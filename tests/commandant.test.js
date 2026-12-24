// Zo speel je: starten, eerste stappen, bevelen, productie, vijandelijke offensieven en beschadigde spelbestanden.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { open, play, waitFor, zaad } = require('./helpers');

const begin = (land, niveau) => `(()=>{ ${zaad(1)}; newGame('${land}', ${niveau}); onGameLoaded(true); G.paused = true; renderAll(); })()`;

test('een nieuw spel: eerst kies je wie je leger bestuurt, daarna leer je het door het te doen', async t => {
  const { page, errors, ev } = await open(t); const stap = () => ev('(fscAt() || [])[0]');
  const start = async () => { await page.click('[data-m="new"]'); await ev(`(()=>{ UI.pick = 'de'; renderAll(); })()`); await page.click('.nv[data-pd="1"]'); await page.click('[data-pk="start"]'); await waitFor(page, 'G && !UI.intro'); };
  await start(); assert.deepEqual(await ev('[G.player, G.diff, stratOn(), G.day, G.paused]'), ['de', 1, true, 0, true], 'het spel begint op pauze');
  // zelf: kiezen, sturen, maken, vijand, tijd
  assert.equal(await stap(), 'wie'); await page.click('[data-cmd="wie:zelf"]'); assert.deepEqual(await ev(`[genDoet('leger'), G.armies.every(a => a.plan.k === 'zelf'), document.querySelector('#genBtn em').textContent]`), [0, true, 'partly']);
  assert.equal(await stap(), 'kies'); await ev(`(()=>{ const g = Object.values(GROUPS).find(q => q.c === 'de' && q.army); cmdCounter(g, {}); })()`);
  assert.equal(await stap(), 'stuur'); await ev(`(()=>{ const u = unitById([...UI.sel][0]); onProvince(ADJ[u.loc].find(q => G.ctrl[q] === 'de'), {}); clearSel(); renderAll(); })()`);
  assert.equal(await stap(), 'prod'); await page.click('[data-cmd^="fsc"]'); await waitFor(page, `UI.sheet === 'prod'`); await page.click('#sheet [data-cmd^="rq:inf"]'); assert.ok(await ev(`G.rq.some(x => x.k === 'inf')`));
  assert.equal(await stap(), 'war'); await ev(`(()=>{ declare('de', 'pl'); UI.sheet = null; renderAll(); })()`);
  await waitFor(page, `document.body.classList.contains('fsc-tijd')`); await page.click('#playBtn'); await waitFor(page, 'G.day > 0 || G.frac > 0'); assert.equal(await ev('G.paused'), false, 'de laatste stap start de tijd');
  assert.deepEqual(errors, []);
});

test('kies je de generaal, dan hoef je alleen nog een vijand te kiezen en de tijd te starten', async t => {
  const { page, errors, ev } = await open(t); await ev(begin('de', 1)); await page.click('[data-cmd="wie:gen"]');
  assert.deepEqual(await ev(`[genStaat(), G.armies.every(a => a.plan.k === 'vrij'), fscL().map(f => f[0]).join()]`), ['aan', true, 'wie,war,tijd']); assert.equal(await ev('fscAt()[0]'), 'war'); assert.deepEqual(errors, []);
});

test('op dag 0 ligt er nog geen oorlogsdoel klaar: meteen oorlog is een verrassingsaanval met een prijs', async t => {
  const { page, errors, ev } = await open(t); await ev(begin('de', 1)); await ev(`(()=>{ UI.info = CN.pl.cap; renderAll(); })()`);
  assert.deepEqual(await ev(`['just:pl', 'war:pl', 'decl:pl'].map(a => !!document.querySelector('[data-act="' + a + '"]'))`), [true, true, false]);
  const ws = await ev(`nat('de').ws`); await page.click('[data-act="war:pl"]'); await page.click('[data-act="war:pl"]');
  assert.equal(await ev(`atWar('de', 'pl')`), true); assert.equal(ws - await ev(`nat('de').ws`), 10, 'een verrassingsaanval kost 10% oorlogssteun');
  assert.deepEqual(errors, []);
});

test('de getoonde kans van een aanval klopt met hoe vaak zo een aanval slaagt', async t => {
  const { errors, ev } = await open(t);
  const uit = await ev(`(()=>{ ${zaad(3)};
    const kies = L => L[Math.floor(Math.random()*L.length)], dag = () => { while(G.cards.length) resolveCard(G.cards[0].k === 'surr' ? 'conf' : G.cards[0].k === 'conf' ? 'sign' : 'no'); moveUnits(1); G.day++; dailyTick(); }, uit = [], teken = renderAll; renderAll = renderOver = () => {};
    for(let i = 0; i < 50; i++){ const me = kies(['de', 'fr', 'it', 'pl', 'es', 'tr', 'nl', 'se', 'ro', 'hu', 'ua', 'gr', 'cz', 'bg', 'at']); newGame(me, i % 4); onGameLoaded(true); G.paused = true; for(let d = 5 + Math.floor(Math.random()*40); d-- && !G.over;) dag(); if(G.over) continue;
      const L = neighbors(me).filter(x => alive(x) && !friendly(me, x) && !(truceLeft(me, x) > 0)), A = G.armies.find(x => x.ids.length > 2); if(!L.length || !A) continue; const e = kies(L); genCfg().prep = e; if(!atWar(me, e)) declare(me, e);
      const D = owned(e).filter(p => { const o = planOdds(A, p); return o && o.n <= 4; }); if(!D.length) continue; const doel = kies(D); act('plan', A.id, 'att', doel); let k = null, start = 0, raak = 0;
      for(let d = 0; d < 70 && !G.over && A.ids.length; d++){ const go = A.plan.st === 'go'; if(!go && start) break; if(!go){ const o = opOdds(A); if(o) k = o.k; } else start = 1; dag(); if(G.ctrl[doel] === me){ raak = 1; break; } if(A.plan.k !== 'att') break; } if(start && k != null) uit.push([k, raak]); }
    renderAll = teken; return uit; })()`);
  const gem = (L, i) => L.reduce((s, x) => s + x[i], 0)/L.length, hoog = uit.filter(x => x[0] >= 0.8), laag = uit.filter(x => x[0] < 0.4), tekst = L => L.length + ' aanvallen, beloofd ' + gem(L, 0).toFixed(2) + ', gelukt ' + gem(L, 1).toFixed(2);
  t.diagnostic(tekst(uit) + ' · hoge kans: ' + tekst(hoog) + ' · lage kans: ' + tekst(laag));
  assert.ok(uit.length >= 25, 'genoeg aanvallen gespeeld: ' + uit.length); assert.ok(Math.abs(gem(uit, 0) - gem(uit, 1)) < 0.2, tekst(uit));
  assert.ok(gem(hoog, 1) > 0.7, tekst(hoog)); if (laag.length >= 5) assert.ok(gem(laag, 1) < 0.6, tekst(laag));
  assert.deepEqual(errors, []);
});

test('een aanval wordt voorbereid, begint vanzelf en verovert terrein; verdedigen graaft zich in', async t => {
  const { errors, ev } = await open(t);
  await ev(begin('de', 1)); await ev(`(()=>{ declare('de', 'pl'); act('plan', G.armies[0].id, 'att', CN.pl.cap); act('plan', G.armies[1].id, 'def', null); })()`);
  assert.equal(await ev('G.armies[0].plan.st'), 'prep'); await play(ev, 12); const pr = await ev('G.armies[0].plan.pr'); assert.ok(pr > 0, 'het leger verzamelt zich en de voorbereiding loopt op: ' + pr);
  let begonnen = false; for (let i = 0; i < 17; i++) { await play(ev, 2); begonnen ||= await ev(`G.armies[0].plan.st === 'go' || G.armies[0].plan.k !== 'att'`); } assert.ok(begonnen, 'de aanval begint vanzelf');
  assert.ok(await ev(`owned('de').length`) > 16, 'er is terrein veroverd');
  assert.equal(await ev('G.armies[1].plan.k'), 'def'); assert.deepEqual(errors, []);
});

test('een plan van vóór de oorlog blijft staan, na de vrede stopt het; doelen komen in beeld bij het kiezen', async t => {
  const { errors, ev } = await open(t); await ev(begin('de', 1));
  await ev(`(()=>{ act('plan', G.armies[0].id, 'att', CN.pl.cap); })()`); await play(ev, 3); assert.equal(await ev('G.armies[0].plan.k'), 'att', 'voorbereiden mag al in vredestijd');
  await ev(`(()=>{ declare('de', 'pl'); })()`); await play(ev, 1); assert.equal(await ev('G.armies[0].plan.k'), 'att');
  await ev(`(()=>{ makePeace('de', 'pl', true); (G.truce ||= {})[wk('de', 'pl')] = G.day + 300; })()`); await play(ev, 1); assert.equal(await ev('G.armies[0].plan.k'), 'def', 'na de vrede bereidt het leger niet eindeloos voor');
  // de camera staat ver weg: na 'Aanval' staat minstens het beste doel in het vrije deel van het scherm
  const zicht = await ev(`(()=>{ delete G.truce[wk('de', 'pl')]; declare('de', 'pl'); V.cx = 0; V.cy = 0; V.k = 0.3; UI.target = null; cmdDo('army:' + G.armies[0].id); V.cx = 0; V.cy = 0; V.k = 0.3; TW = null; cmdDo('aim:att'); if(TW){ Object.assign(V, TW.to); TW = null; } const v = vrijVak(); return goalTips(G.armies[0]).filter(x => inVak(x[0], v)).length; })()`);
  assert.ok(zicht > 0, 'geen doel in beeld');
  // tijdens het kiezen het leger wegklikken, of het leger verdwijnt: het kiezen stopt zonder fout
  for (const weg of [`cmdDo('army:' + UI.army)`, `(G.armies = G.armies.filter(a => a.id !== UI.army), 1)`]) { await ev(`(()=>{ UI.target = null; UI.info = null; UI.army = null; cmdDo('army:' + G.armies[0].id); cmdDo('aim:att'); renderAll(); ${weg}; stripSig = null; renderAll(); })()`); assert.deepEqual(await ev('[UI.target, UI.army]'), [null, null]); }
  assert.deepEqual(errors, []);
});

test('voorbereiden kost tijd: niet gratis op pauze, en nieuwe divisies hebben niet meegeoefend', async t => {
  const { errors, ev } = await open(t); await ev(begin('de', 1));
  // op pauze heen en weer tussen twee doelen: geen voorbereiding erbij, en ook niets kwijt
  const heen = await ev(`(()=>{ declare('de', 'pl'); const a = G.armies[0], D = owned('pl').filter(p => { const o = planOdds(a, p); return o && o.n <= 3; }).slice(0, 2); act('plan', a.id, 'att', D[0]); for(let i = 0; i < 20; i++) act('plan', a.id, 'att', D[(i + 1) % 2]); const nul = a.plan.pr; a.plan.pr = 0.8; for(let i = 0; i < 20; i++) act('plan', a.id, 'att', D[(i + 1) % 2]); return [D.length, nul, a.plan.pr, !!a.plan.rt]; })()`);
  assert.deepEqual(heen, [2, 0, 0.8, true]); await play(ev, 1); assert.ok(await ev('G.armies[0].plan.pr') > 0.5, 'een dag later gaat het gewoon verder');
  // één voorbereide divisie en dan de rest erbij: het leger zakt naar het gemiddelde. Een leeg leger verliest alles
  const meng = await ev(`(()=>{ const a = G.armies[0], b = G.armies[1], us = b.ids.slice(0, 4), n = a.ids.length; a.plan.st = 'prep'; a.plan.pr = 1; act('naar', a.id, us); const x = a.plan.pr*(n + 4)/n; a.plan.pr = 1; act('naar', a.id, us); const zelfde = a.plan.pr; a.plan.st = 'go'; a.plan.m = 1; act('naar', b.id, a.ids.slice()); const leeg = a.ids.length; act('naar', a.id, b.ids.slice(0, 3)); return [Math.round(100*x)/100, zelfde, leeg, a.plan.st, a.plan.m]; })()`);
  assert.deepEqual(meng, [1, 1, 0, 'prep', 0]); assert.deepEqual(errors, []);
});

test('een opdracht die niet kan zegt waarom: geen weg erheen, alleen parachutisten, doel van een ander', async t => {
  const { errors, ev } = await open(t); await ev(begin('de', 1));
  // een stuk land achter een neutraal land: vanuit Duitsland is er geen weg, dus ook niet om van daaruit aan te vallen
  const los = await ev(`(()=>{ const a = G.armies[0]; clearToasts(); for(const p of owned('pt').slice(0, 2)) capture(p, 'de'); declare('de', 'es'); const doel = ADJ[owned('de').find(p => P[p].c === 'pt')].find(n => G.ctrl[n] === 'es') || owned('es')[0]; act('plan', a.id, 'att', doel); const x = [a.plan.why, planOdds(a, doel)]; act('plan', a.id, 'def', owned('de').find(p => P[p].c === 'pt')); renderAll(); return [...x, a.plan.why, stratAlerts().some(q => q.cmd === 'kies:' + a.id && /no route/.test(q.t)), !!document.querySelector('#armybar .acw')]; })()`);
  assert.deepEqual(los, ['weg', null, 'weg', true, true]);
  const para = await ev(`(()=>{ const id = act('neu', []); for(let i = 0; i < 2; i++){ const u = spawn('de', 'para', CN.de.cap); act('naar', id, [u.id]); } declare('de', 'pl'); act('plan', id, 'att', CN.pl.cap); UI.army = id; UI.info = null; renderAll(); return [armyBy(id).plan.why, /para/i.test($('armypanel').textContent)]; })()`); assert.deepEqual(para, ['para', true]);
  // een neutraal land pakt het doel af: het leger gaat over op verdedigen en zegt dat
  const weg = await ev(`(()=>{ const a = G.armies[0], g = CN.pl.cap; act('plan', a.id, 'att', g); a.plan.w = 1; a.plan.e = 'pl'; G.ctrl[g] = 'lt'; CTRLV++; ownDirty = true; clearToasts(); cmdDay(); return [a.plan.k, document.querySelector('#toasts').textContent.includes('now belongs to')]; })()`); assert.deepEqual(weg, ['def', true]);
  assert.deepEqual(errors, []);
});

test('kleine regels: ontbinden, onderzoek hervatten, vloot splitsen, bouwrij, ontwapening en een oude rij', async t => {
  const { errors, ev } = await open(t); await ev(begin('gb', 2));
  assert.deepEqual(await ev(`(()=>{ const a = G.armies[0]; act('weg', a.ids.slice()); return [a.ids.length, !!act('bij', a.id), G.armies.length]; })()`), [0, true, 1], 'een leger helemaal ontbinden en dan samenvoegen');
  const res = await ev(`(()=>{ G.resAuto = false; G.res.slots = []; G.res.keep = {}; for(const k of ['inf', 'arm', 'air']) G.res.slots.push({k, d:50, t:70, x:1}); G.res.slots[0].d = 3; const n = resSlots(); act('res', 'log'); const weg = Object.keys(G.res.keep).length, sl = G.res.slots.length; G.res.slots = []; resStart('inf'); return [sl === n, weg === 4 - n, G.res.slots[0].d]; })()`); assert.deepEqual(res, [true, true, 3], 'wat moest wijken gaat verder waar het gebleven was');
  const vl = await ev(`(()=>{ const f = G.fleets[0], n0 = G.fleets.length; f.ships = {dd:1, cr:1, bb:0, sub:0}; const id = act('vloot', f.id, 's'), x = G.fleets.find(q => q.id === id); const r = [shipN(f.ships), shipN(x.ships), act('vloot', f.id, 's'), G.fleets.length - n0]; for(const q of G.fleets) q.ships = {dd:40, cr:0, bb:0, sub:0}; for(let i = 0; i < 30; i++) act('vloot', G.fleets[0].id, 's') && (G.fleets[0].ships.dd = 40); for(let i = 0; i < 30; i++) act('neu', []); return [...r, G.fleets.length, G.armies.length]; })()`);
  assert.deepEqual(vl, [1, 1, false, 1, 12, 12], 'geen lege vloten, en hooguit twaalf legers en vloten');
  const bouw = await ev(`(()=>{ G.bldAuto = false; G.bq = []; G.bank = 0; for(const p of owned('gb')) for(const k of ['weg', 'bun', 'rad', 'veld', 'fab']) act('bld', k, p); const n = G.bq.length, p = owned('gb')[0]; G.bq = [{k:'rad', p, pr:60}]; (G.bld[p] ||= {}).rad = 1; G.rq = []; G.prodAuto = false; ecoDay(nat('gb')); return [n, G.bq.length, G.bank >= 60 - 1e-6 || G.bank >= bankMax() - 1e-6]; })()`); assert.deepEqual(bouw, [40, 0, true], 'de rij heeft een grens en geschrapt werk is niet weg');
  assert.deepEqual(await ev(`(()=>{ G.rq = [{k:'tank', a:null, p:5}, {k:'fi', a:null, p:0}, {k:'dd', a:null, p:0}]; disarm('gb', G.day + 100, 0, 0); return G.rq.map(x => x.k); })()`), ['dd']);
  assert.deepEqual(await ev(`(()=>{ G.rq = []; G.bq = []; const n = nat('gb'); n.q = [{k:'inf', p:7}, {k:'fab', p:185}]; ecoUitRij(n); return [G.rq.map(x => x.k + x.p), G.bq.map(x => x.k + x.pr), n.q.length]; })()`), [['inf7'], ['fab185'], 0]);
  // na een vrede is het eerste offensief van een volgende oorlog weer pas na een tijdje
  assert.equal(await ev(`(()=>{ declare('gb', 'fr'); nat('fr').offT = G.day + 1; makePeace('gb', 'fr', true); return nat('fr').offT == null; })()`), true);
  assert.deepEqual(errors, []);
});

test('een vrede tekenen vanuit het overzicht', async t => {
  const { page, errors, ev } = await open(t);
  {
    await ev(`(()=>{ ${zaad(2)}; newGame('de', 1); onGameLoaded(true); G.paused = true; declare('de', 'pl'); G.day += 200; clearToasts(); UI.sheet = 'info'; UI.neg = 'pl'; sheetSig = ''; renderAll(); })()`);
    await page.click('#sheet [data-deal^="white"]'); assert.equal(await ev(`atWar('de', 'pl')`), false, 'witte vrede getekend');
  }
  assert.deepEqual(errors, []);
});

test('troepen bestellen: de rij levert op volgorde en vult het gekozen leger aan', async t => {
  const { errors, ev } = await open(t);
  await ev(begin('fr', 1)); const id = await ev('G.armies[1].id'), n = await ev('G.armies[1].ids.length');
  await ev(`(()=>{ G.prodAuto = false; G.rq = []; act('rq', 'inf', ${id}, 2); act('rq', 'tank', ${id}, 1); act('rqd', 2, 'tank'); })()`); assert.deepEqual(await ev('G.rq.map(x => x.k)'), ['inf', 'inf']);
  await play(ev, 60); assert.equal(await ev('G.rq.length'), 0); assert.equal(await ev(`armyBy(${id}).ids.length`), n + 2, 'beide divisies zitten in het gekozen leger');
  assert.deepEqual(errors, []);
});

test('op Moeilijk kondigt de vijand een offensief aan voordat het begint', async t => {
  const { errors, ev } = await open(t);
  await ev(begin('fr', 2)); await ev(`declare('de', 'fr')`); let gezien = false;
  for (let i = 0; i < 30 && !gezien; i++) { await play(ev, 4); gezien = await ev(`(G.off || []).some(offSeen) && stratAlerts().some(a => /ffensive/.test(a.t))`); }
  assert.ok(gezien, 'er is een aangekondigd offensief met een waarschuwing in beeld'); assert.deepEqual(errors, []);
});

test('alle panelen van Commandant tekenen zonder fouten, op een groot scherm en op een telefoon', async t => {
  for (const o of [{}, { viewport: { width: 390, height: 844 }, mobile: true }]) {
    const { errors, ev } = await open(t, o); await ev(begin('de', 1)); await play(ev, 30);
    for (const k of ['prod', 'build', 'spec', 'dip', 'info', 'log', 'ol', 'auto']) { await ev(`(()=>{ UI.sheet = '${k}'; sheetSig = ''; renderAll(); })()`); assert.ok(await ev(`!$('sheet').hidden && $('sheet').textContent.length > 10`), 'paneel ' + k); }
    await ev(`(()=>{ UI.sheet = null; for(const c of ['army:' + G.armies[0].id, 'fleet:' + G.fleets[0].id, 'air']) { cmdDo(c); renderAll(); } })()`);
    assert.equal(await ev('document.documentElement.scrollWidth <= innerWidth'), true); assert.deepEqual(errors, []);
  }
});

test('telefoon: gaat een scherm dicht, dan staan de bevelknoppen meteen goed en springen ze niet onder je vinger weg', async t => {
  const { page, errors, ev } = await open(t, { viewport: { width: 390, height: 844 }, mobile: true });
  await ev(begin('de', 1)); await ev(`(()=>{ UI.sheet = 'prod'; renderAll(); })()`); await page.waitForTimeout(300);   // onder een open scherm is de legerbalk verborgen, dus 0 hoog
  const [meteen, straks] = await ev(`(async()=>{ const y = () => Math.round(document.querySelector('#armypanel [data-cmd="plan:1:def"]').getBoundingClientRect().top); UI.sheet = null; cmdDo('army:1'); renderAll(); const a = y(); for(let i = 0; i < 4; i++) await new Promise(r => requestAnimationFrame(r)); return [a, y()]; })()`);
  assert.ok(Math.abs(meteen - straks) <= 3, `de knop staat eerst op ${meteen} en een beeldje later op ${straks}`);
  assert.deepEqual(errors, []);
});

test('een beschadigd spelbestand wordt hersteld of geweigerd, maar laat het spel nooit vastlopen', async t => {
  const { errors, ev } = await open(t); await ev(begin('de', 2)); await ev(`(()=>{ declare('de', 'pl'); act('plan', 1, 'att', CN.pl.cap); act('rq', 'tank', 1, 3); })()`); await play(ev, 40);
  const slecht = await ev(`(()=>{ const basis = JSON.stringify({map:MAPNAME, G}), slecht = [], F = Object.keys(G).filter(k => !['v', 'map', 'ctrl', 'player', 'nations', 'units'].includes(k)), fout = [null, -1, 'constructor', '__proto__', {}, [], 1e9, '<img src=x>', true, [null], {id:1}];
    for(let zaad = 1; zaad <= 20; zaad++){ let s = zaad*7919 + 13; const R = n => { s = (s*1103515245 + 12345) & 0x7fffffff; return Math.floor(s/0x7fffffff*n); }, o = JSON.parse(basis);
      const raak = (v, k, d) => { const x = v[k]; if(x && typeof x === 'object' && d < 5 && R(5)){ const ks = Object.keys(x); if(ks.length) return raak(x, ks[R(ks.length)], d + 1); } v[k] = JSON.parse(JSON.stringify(fout[R(fout.length)])); };
      for(let i = 0; i < 12; i++){ const k = F[R(F.length)]; if(o.G[k] !== undefined) raak(o.G, k, 0); }
      try{ if(!validSave(o)) continue; G = o.G; onGameLoaded(); for(let i = 0; i < 6; i++){ while(G.cards && G.cards.length) resolveCard(G.cards[0].k === 'surr' ? 'conf' : G.cards[0].k === 'conf' ? 'sign' : 'no'); moveUnits(1); G.day++; dailyTick(); } for(const k of ['prod', 'build', 'spec', 'info']){ UI.sheet = k; sheetSig = ''; renderAll(); } }catch(e){ slecht.push(zaad + ': ' + e.message); } }
    return slecht; })()`);
  assert.deepEqual(slecht, []); assert.deepEqual(errors, []);
});
