// De speelstijl Commandant: starten, eerste stappen, bevelen, productie, vijandelijke offensieven en beschadigde spelbestanden.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { open, play, waitFor } = require('./helpers');

const begin = (land, niveau) => `(()=>{ SET.easy = false; SET.strat = true; newGame('${land}', ${niveau}); onGameLoaded(true); G.paused = true; renderAll(); })()`;

test('een nieuw spel beginnen met de knoppen, en de drie eerste stappen', async t => {
  const { page, errors, ev } = await open(t);
  await page.click('[data-m="new"]'); await ev(`(()=>{ UI.pick = 'de'; renderAll(); })()`);
  await page.click('.stl[data-ezmode="2"]'); await page.click('.nv[data-pd="1"]'); await page.click('[data-pk="start"]');
  await waitFor(page, 'G && !UI.intro'); assert.deepEqual(await ev('[G.player, G.diff, stratOn(), G.day]'), ['de', 1, true, 0]);
  await ev('G.paused = true'); assert.equal(await ev('fscAt()[0]'), 'prod');
  await page.click('[data-cmd^="fsc"]'); await waitFor(page, `UI.sheet === 'prod'`); await page.click('#sheet [data-cmd^="rq:inf"]'); assert.ok(await ev(`G.rq.some(x => x.k === 'inf')`));
  const twee = await ev('fscAt()[0]'); assert.notEqual(twee, 'prod');
  await ev(`(()=>{ declare('de', 'pl'); cmdDo('army:' + G.armies[0].id); cmdProvince(CN.pl.cap); })()`);
  assert.equal(await ev('G.armies[0].plan.k'), 'att'); assert.equal(await ev(`!!G.fs.att`), true);
  assert.deepEqual(errors, []);
});

test('een aanval wordt voorbereid, begint vanzelf en verovert terrein; verdedigen graaft zich in', async t => {
  const { errors, ev } = await open(t);
  await ev(begin('de', 1)); await ev(`(()=>{ declare('de', 'pl'); act('plan', G.armies[0].id, 'att', CN.pl.cap); act('plan', G.armies[1].id, 'def', null); })()`);
  assert.equal(await ev('G.armies[0].plan.st'), 'prep'); await play(ev, 12); const pr = await ev('G.armies[0].plan.pr'); assert.ok(pr > 0, 'het leger verzamelt zich en de voorbereiding loopt op: ' + pr);
  await play(ev, 34); assert.ok(await ev(`G.armies[0].plan.st !== 'prep' || G.armies[0].plan.k !== 'att'`), 'de aanval is begonnen');
  assert.ok(await ev(`owned('de').length`) > 16, 'er is terrein veroverd');
  assert.equal(await ev('G.armies[1].plan.k'), 'def'); assert.deepEqual(errors, []);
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
  for (let i = 0; i < 30 && !gezien; i++) { await play(ev, 4); gezien = await ev(`(G.off || []).some(offSeen) && stratAlerts().some(a => /ffensief/.test(a.t))`); }
  assert.ok(gezien, 'er is een aangekondigd offensief met een waarschuwing in beeld'); assert.deepEqual(errors, []);
});

test('alle panelen van Commandant tekenen zonder fouten, op een groot scherm en op een telefoon', async t => {
  for (const o of [{}, { viewport: { width: 390, height: 844 }, mobile: true }]) {
    const { errors, ev } = await open(t, o); await ev(begin('de', 1)); await play(ev, 30);
    for (const k of ['prod', 'build', 'spec', 'dip', 'info', 'log', 'ol', 'hud']) { await ev(`(()=>{ UI.sheet = '${k}'; sheetSig = ''; renderAll(); })()`); assert.ok(await ev(`!$('sheet').hidden && $('sheet').textContent.length > 10`), 'paneel ' + k); }
    await ev(`(()=>{ UI.sheet = null; for(const c of ['army:' + G.armies[0].id, 'fleet:' + G.fleets[0].id, 'air']) { cmdDo(c); renderAll(); } })()`);
    assert.equal(await ev('document.documentElement.scrollWidth <= innerWidth'), true); assert.deepEqual(errors, []);
  }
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
