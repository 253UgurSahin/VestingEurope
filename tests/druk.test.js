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

test('geen gebeurteniskaarten: ook na 200 dagen springt er nooit iets op dat niet dringend is', async t => {
  const { errors, ev } = await open(t); await ev(begin('nl', 1));
  const r = await ev(`(()=>{ const soort = new Set(); for(let i = 0; i < 200; i++){ for(const cd of G.cards) soort.add(cd.k); const o = cardOpen(); if(o){ if(!ntfUrg(G.cards.find(ntfUrg) || {})) return 'er staat iets open: ' + G.cards.map(c => c.k); resolveCard('no'); } moveUnits(1); G.day++; dailyTick(); } return [...soort].filter(k => k === 'geb' || k === 'treaty'); })()`);
  assert.deepEqual(r, []); assert.deepEqual(errors, []);
});

test('ook wie niemand aanvalt wordt een keer bedreigd, en kan dat uitpraten', async t => {
  const { errors, ev } = await open(t); await ev(begin('pl', 1));
  const r = await ev(`(()=>{ G.day = 300; G.dreigN = 300; G.rust = 0; buildIdx(); dreigDag(); const x = Object.keys(G.aiJust)[0]; nat('pl').cp = 100; act('dip', 'pact', x); return [!!x, G.cards.length, G.aiJust[x] == null || hasPact(x) || relOf(x).v < 0]; })()`);
  assert.deepEqual(r.slice(0, 2), [true, 0]); await play(ev, 40); assert.deepEqual(errors, []);
});

test('voorstellen van andere landen wachten in Diplomacy: ze openen nooit vanzelf, en vervallen na dertig dagen', async t => {
  for(const o of [{}, { viewport: { width: 390, height: 844 }, mobile: true }]){
    const { page, errors, ev } = await open(t, o); await ev(begin('de', 1));
    await ev(`(()=>{ G.day = 90; G.cards = []; dipCard({k:'dippact', x:'at'}); dipCard({k:'dippact', x:'be'}); renderAll(); })()`);
    assert.deepEqual(await ev(`[cardOpen(), $('card').hidden || !$('card').offsetHeight, $('dipBadge').textContent, G.paused]`), [false, true, '2', true]);
    await page.click('#bar [data-sheet="dip"]'); assert.match(await ev(`$('sheet').textContent`), /Offers for you 2/); await page.click('#sheet [data-cmd^="ofr:yes"]'); assert.deepEqual(await ev(`[G.cards.length, hasPact('at') || hasPact('be')]`), [1, true]);
    await ev(`(()=>{ G.day += 31; aanbodDag(); renderAll(); })()`); assert.deepEqual(await ev(`[G.cards.length, $('dipBadge').hidden]`), [0, true]); assert.deepEqual(errors, []);
  }
});

test('een doel in Diplomacy: het spel stuurt zelf gezanten en tekent zodra het land ja zegt', async t => {
  const { errors, ev } = await open(t); await ev(begin('de', 1));
  const r = await ev(`(()=>{ const x = CIDS.find(c => c !== 'de' && alive(c) && !dipEval('ally', c).ok && !dipEval('ally', c).hard && dipEval('ally', c).s > -30); if(!x) return 'geen land'; act('dip', 'goal', x, 'ally'); const aan = G.dipDoel[x]; let d = 0; for(; d < 400 && !isAlly(x); d++){ G.day++; nat('de').cp = Math.max(60, nat('de').cp); dipDoelDag(); dipChanged(); } dipDoelDag(); return [aan, isAlly(x), !G.dipDoel[x]]; })()`);
  assert.deepEqual(r, ['ally', true, true]); assert.deepEqual(errors, []);
});
