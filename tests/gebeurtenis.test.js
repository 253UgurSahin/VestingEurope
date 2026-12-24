'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { open, play, zaad } = require('./helpers.js');
const begin = (c, lv) => `(()=>{ ${zaad(5)}; SET.sound = SET.music = false; newGame('${c}', ${lv}); onGameLoaded(true); G.paused = true; G.fs = null; })()`;

test('Troepen: de knoppen blijven op hun plek, hoeveel je ook bestelt', async t => {
  for(const o of [{}, { viewport: { width: 390, height: 844 }, mobile: true }]){
    const { page, errors, ev } = await open(t, o); await ev(begin('de', 1)); await ev(`(()=>{ G.prodAuto = false; G.rq = []; UI.sheet = 'prod'; renderAll(); })()`);
    const plek = () => ev(`(()=>{ const s = $('sheet'), t = s.getBoundingClientRect().top - s.scrollTop; return ['inf', 'tank', 'fi', 'bb'].map(k => Math.round(s.querySelector('[data-cmd="rq:' + k + '"]').getBoundingClientRect().top - t)); })()`), leeg = await plek();
    await page.click('#sheet [data-cmd="x5"]'); await page.click('#sheet [data-cmd="x5"]');   // ×5, ×20
    for(const k of ['inf', 'tank', 'fi', 'bb']){ await page.click(`#sheet [data-cmd="rq:${k}"]`); assert.deepEqual(await plek(), leeg, 'na 20× ' + k); }
    assert.equal(await ev('G.rq.length'), 80); assert.equal(await ev(`document.querySelectorAll('#sheet .rqs.vast .rqi').length`), 4, 'één tegel per soort');
    await page.click('#sheet .rqi[data-cmd$=":tank"]'); assert.equal(await ev(`G.rq.filter(x => x.k === 'tank').length`), 0, '×20 schrapt er ook twintig'); assert.deepEqual(await plek(), leeg);
    await ev(`(()=>{ G.rq = []; G.bank = 36000; renderAll(); })()`); assert.deepEqual(await plek(), leeg, 'ook met een lege rij en veel gespaard'); assert.deepEqual(errors, []);
  }
});

test('niet te veel vijanden tegelijk, en rust na een oorlog', async t => {
  const { errors, ev } = await open(t); await ev(begin('de', 1));
  assert.equal(await ev(`(()=>{ G.day = 300; for(const x of ['fr', 'pl', 'cz', 'at', 'be', 'nl']) declare(x, 'de', 'coal'); return enemiesOf('de').length; })()`), 2, 'op Normaal vallen er hooguit twee tegelijk aan');
  // een ouder spel met zes aanvallers: om de vijf dagen haakt er één af en geeft terug wat hij van jou bezet
  const r = await ev(`(()=>{ for(const x of ['pl', 'cz', 'at', 'be', 'nl']) if(!atWar(x, 'de')){ G.wars[wk(x, 'de')] = G.day; G.aggr[wk(x, 'de')] = {a:x, just:true}; } warsChanged(); const n0 = enemiesOf('de').length, p = owned('de').find(q => ADJ[q].some(z => G.ctrl[z] === 'nl')); setCtrl(p, 'nl'); ownDirty = true; for(let i = 0; i < 40; i++){ G.day++; drukDag(); } return [n0, enemiesOf('de').length, G.ctrl[p]]; })()`);
  assert.deepEqual(r, [6, 2, 'de']);
  const na = await ev(`(()=>{ for(const x of enemiesOf('de').slice()) settle(x, 'de', [], []); G.day++; drukDag(); const rust = rustNog(); declare('se', 'de'); const vrij = !atWar('se', 'de'); declare('de', 'dk'); return [rust, vrij, rustNog(), atWar('de', 'dk')]; })()`);
  assert.deepEqual(na, [75, true, 0, true], 'rust, niemand valt aan, en eigen aanval beëindigt de rust'); assert.deepEqual(errors, []);
});

test('elke gebeurtenis: elke keuze werkt, en de knop zegt wat hij doet', async t => {
  const { page, errors, ev } = await open(t); await ev(begin('de', 1));
  const r = await ev(`(()=>{ const uit = []; for(const g in GEBS) for(let i = 0; i < 4; i++){ ${zaad('i')}; newGame('de', 1); onGameLoaded(true); G.paused = true; G.fs = null; G.day = 200; nat('de').cp = 100; nat('de').ws = 35; resPick('inf');
    declare('fr', 'gb'); declare('de', 'dk'); buildIdx(); let d = g === 'dreig' ? {x:'pl'} : g === 'coalitie' ? {x:'fr'} : GEBS[g].kan(); if(g === 'dreig') G.aiJust.pl = 230; if(g === 'coalitie') G.bond = [{t:'de', l:['fr', 'pl'], go:220, rust:0}];
    if(!d){ uit.push([g, i, 'komt niet voor']); continue; } G.cards = []; gebKaart(g, d); G.cards[0].open = true; cardSig = ''; renderAll(); const n = document.querySelectorAll('#card .copt').length; if(i >= n) continue;
    const tekst = $('card').textContent; if(/undefined|NaN|null/.test(tekst) || [...document.querySelectorAll('#card .copt small')].some(s => s.textContent.length < 6)) uit.push([g, i, tekst]);
    const voor = JSON.stringify(G); act('kaart', cardKey(G.cards[0]), 'g' + i, null); if(G.cards.length) uit.push([g, i, 'kaart blijft staan']); if(JSON.stringify(G) === voor) uit.push([g, i, 'doet niets']); renderAll(); } return uit; })()`);
  assert.deepEqual(r, []); assert.deepEqual(errors, []);
});

test('gebeurtenissen komen vanzelf, met een klik te beantwoorden, en vervallen als je niets doet', async t => {
  const { page, errors, ev } = await open(t); await ev(begin('nl', 1));
  const n = await ev(`(()=>{ let n = 0; for(let i = 0; i < 200; i++){ while(cardOpen()){ if(G.cards[0].k === 'geb') n++; resolveCard(G.cards[0].k === 'geb' ? 'g0' : 'no'); } moveUnits(1); G.day++; dailyTick(); } return n; })()`); assert.ok(n >= 5 && n <= 14, 'in 200 dagen: ' + n);
  await ev(`(()=>{ G.cards = []; nat('nl').cp = 50; gebKaart('handel', {x:'be'}); cardSig = ''; renderAll(); })()`); await page.click('#card .copt'); assert.deepEqual(await ev('[G.cards.length, Math.round(nat("nl").cp)]'), [0, 35]);
  await ev(`(()=>{ gebKaart('budget', {}); G.day += 20; cardSig = ''; renderAll(); })()`); assert.equal(await ev('G.cards.length'), 0, 'onbeantwoord: de laatste keuze geldt'); assert.deepEqual(errors, []);
  // te weinig bevel: de dure keuze staat uit en kan ook langs een andere weg niet
  assert.deepEqual(await ev(`(()=>{ nat('nl').cp = 0; gebKaart('staking', {}); G.cards[0].open = true; cardSig = ''; renderAll(); const uit = document.querySelector('#card .copt').disabled, w = nat('nl').ws; resolveCard('g0'); return [uit, nat('nl').ws <= w, nat('nl').cp]; })()`), [true, true, 0]);
});

test('ook wie niemand aanvalt wordt een keer bedreigd, en kan dat uitpraten', async t => {
  const { errors, ev } = await open(t); await ev(begin('pl', 1));
  const r = await ev(`(()=>{ G.day = 300; G.dreigN = 300; G.rust = 0; buildIdx(); dreigDag(); const x = Object.keys(G.aiJust)[0], cd = G.cards.find(c => c.g === 'dreig'); nat('pl').cp = 100; G.cards = [cd]; resolveCard('g0'); return [!!x, cd && cd.x === x, G.aiJust[x] == null, hasPact(x)]; })()`);
  assert.deepEqual(r, [true, true, true, true]); await play(ev, 40); assert.deepEqual(errors, []);
});
