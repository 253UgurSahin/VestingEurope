// Eén regel voor alles: tik je troepen aan, tik waar ze heen moeten. En: je ziet en kiest zelf wat de generaal doet, en wie met wie een verdrag heeft.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { open, play, waitFor, zaad } = require('./helpers');

const begin = (land, niveau) => `(()=>{ ${zaad(1)}; newGame('${land}', ${niveau}); onGameLoaded(true); G.paused = true; G.cards = []; G.fsHide = 1; renderAll(); })()`;
// klik met de muis (of een vinger) op een punt van de kaart, eventueel met slepen
const muis = `const muis = (van, naar, soort) => { const r = stage.getBoundingClientRect(), o = p => ({pointerId:7, pointerType:soort || 'mouse', button:0, buttons:1, clientX:p[0] + r.left, clientY:p[1] + r.top, bubbles:true, cancelable:true}); overC.dispatchEvent(new PointerEvent('pointerdown', o(van))); if(naar) for(let i = 1; i <= 6; i++) overC.dispatchEvent(new PointerEvent('pointermove', o([van[0] + (naar[0] - van[0])*i/6, van[1] + (naar[1] - van[1])*i/6]))); overC.dispatchEvent(new PointerEvent('pointerup', {...o(naar || van), buttons:0})); };`;

test('wie jij stuurt, blijft staan: de generaal haalt hem niet weg, tot jij hem teruggeeft', async t => {
  const { errors, ev } = await open(t); await ev(begin('de', 1));
  const [id, doel] = await ev(`(()=>{ declare('de', 'pl'); const u = G.units.find(q => q.c === 'de' && q.t === 'inf'), p = ADJ[u.loc].find(q => G.ctrl[q] === 'de'); UI.sel = new Set([u.id]); onProvince(p, {}); return [u.id, p]; })()`);
  await play(ev, 25); assert.deepEqual(await ev(`(()=>{ const u = unitById(${id}); return [u.loc, !!u.hold, losN() > 0]; })()`), [doel, true, true]);
  await ev(`(()=>{ act('los', null); })()`); assert.deepEqual(await ev(`(()=>{ const u = unitById(${id}); return [!!u.hold, losN()]; })()`), [false, 0]); assert.deepEqual(errors, []);
});

test('één bevel per keer: na het sturen is de volgende tik op de kaart weer gewoon kijken', async t => {
  const { page, errors, ev } = await open(t); await ev(begin('de', 1));
  const r = await ev(`(()=>{ const u = G.units.find(q => q.c === 'de'), [p, q] = ADJ[u.loc].filter(x => G.ctrl[x] === 'de'), uit = []; UI.sel = new Set([u.id]); renderAll(); uit.push(/Tap the map where they should go/.test($('strip').textContent));
    onProvince(p, {}); const weg = u.path[u.path.length - 1] === p; uit.push(weg, UI.gaf, UI.sel.size, /On the way to/.test($('strip').textContent)); onProvince(q, {}); uit.push(u.path[u.path.length - 1] === p, UI.sel.size, UI.info === q); return uit; })()`);
  assert.deepEqual(r, [true, true, true, 1, true, true, 0, true]);
  // een leger: eigen land = verdedigen, vijand = aanvallen, en ook daarna is de tik weer gewoon
  const l = await ev(`(()=>{ declare('de', 'pl'); const a = G.armies[0], eigen = CN.de.cap; cmdDo('army:' + a.id); onProvince(eigen, {}); const x = [a.plan.k, a.plan.at === eigen]; onProvince(CN.pl.cap, {}); x.push(a.plan.k, UI.army, UI.info === CN.pl.cap); cmdDo('army:' + a.id); onProvince(CN.pl.cap, {}); x.push(a.plan.k, a.plan.goal === CN.pl.cap); return x; })()`);
  assert.deepEqual(l, ['def', true, 'def', null, true, 'att', true]); await page.waitForTimeout(50); assert.deepEqual(errors, []);
});

test('met de muis pak je een figuur op en laat je hem los op zijn doel; met Kies trek je een rechthoek, ook met een vinger', async t => {
  const { errors, ev } = await open(t); await ev(begin('de', 1));
  const r = await ev(`(()=>{ ${muis} fitCountry('de'); while(tweenStep(performance.now() + 1e4)); renderAll(); renderOver(); const bb = stage.getBoundingClientRect(), g = Object.values(GROUPS).find(q => q.c === 'de' && q.army && ((ownStackAt(q.sx + bb.left, q.sy + bb.top) || {}).g || {}).key === q.key), nb = ADJ[g.loc].filter(n => G.ctrl[n] === 'de').find(n => { const s = toScreen(...P[n].a); return provinceAt(s[0] + bb.left, s[1] + bb.top) === n; }), ids = g.ids.slice(), los = UI.sel.size;
    muis([g.sx, g.sy], toScreen(...P[nb].a)); const gestuurd = ids.every(id => { const u = unitById(id); return u.loc === nb || u.path[u.path.length - 1] === nb; });
    clearSel(); renderAll(); cmdDo('kader'); renderAll(); const tekst = /box around/.test($('strip').textContent); muis([5, 5], [stage.clientWidth - 5, stage.clientHeight - 5], 'touch'); return [los, gestuurd, tekst, UI.sel.size > 5, UI.kader]; })()`);
  assert.deepEqual(r, [0, true, true, true, false]); assert.deepEqual(errors, []);
});

test('de tekst bij de muis zegt vooraf wat een klik doet', async t => {
  const { errors, ev } = await open(t); await ev(begin('de', 1));
  const r = await ev(`(()=>{ const u = G.units.find(q => q.c === 'de'), p = ADJ[u.loc].find(x => G.ctrl[x] === 'de'); UI.sel = new Set([u.id]); const a = doeTip(p)[0], b = doeTip(CN.pl.cap)[0]; declare('de', 'pl'); const c = doeTip(CN.pl.cap)[0]; selArmy(G.armies[0].id); return [a, b, c, doeTip(CN.pl.cap)[0], doeTip(CN.de.cap)[0]]; })()`);
  assert.match(r[0], /^Send here: \d+ day/); assert.equal(r[1], 'Not at war with Poland'); assert.match(r[2], /^Attack: /); assert.match(r[3], / attacks/); assert.match(r[4], /defends here/); assert.deepEqual(errors, []);
});

test('de knop Generaal zegt aan, deels of uit, en alles is los te schakelen', async t => {
  const { page, errors, ev } = await open(t); await ev(begin('gb', 1)); const woord = () => ev(`document.querySelector('#genBtn em').textContent`);
  assert.equal(await woord(), 'on'); await page.click('#genBtn'); assert.ok(await ev(`/The general handles everything/.test($('sheet').textContent)`));
  await page.click('#sheet [data-cmd="auto:bld"]'); assert.deepEqual(await ev('[G.bldAuto, genStaat()]'), [false, 'deels']); assert.equal(await woord(), 'partly');
  await page.click('#sheet [data-cmd="gen:0"]'); assert.equal(await woord(), 'off'); assert.deepEqual(await ev(`GENDEEL.map(g => genDoet(g[0]))`), [0, 0, 0, 0, 0, 0, 0]);
  await page.click('#sheet [data-cmd="gen:1"]'); assert.equal(await woord(), 'on'); assert.deepEqual(await ev(`GENDEEL.map(g => genDoet(g[0]))`), [1, 1, 1, 1, 1, 1, 1]);
  // per leger, en een nieuw leger volgt de stand
  await page.click('#sheet .grij[data-cmd$=":zelf"]'); assert.equal(await ev(`genDoet('leger')`), .5); await ev(`(()=>{ act('auto', 'leger', false); act('split', G.armies[0].id); })()`); assert.equal(await ev(`G.armies.every(a => a.plan.k === 'zelf')`), true);
  assert.deepEqual(errors, []);
});

test('een leger op Zelf verzet uit zichzelf geen divisie, ook niet in oorlog', async t => {
  const { errors, ev } = await open(t); await ev(begin('de', 1)); await ev(`(()=>{ act('auto', 'leger', false); act('auto', 'prod', false); declare('de', 'pl'); G.rq = []; window.WAAR = new Map(G.units.filter(u => u.c === 'de').map(u => [u.id, u.loc])); })()`);
  await play(ev, 12); assert.equal(await ev(`G.units.filter(u => u.c === 'de' && WAAR.has(u.id) && !u.ret && (u.path.length || u.att)).length`), 0, 'niemand is op weg');
  const n = await ev(`[...WAAR].filter(([id, p]) => { const u = unitById(id); return u && u.loc !== p; }).length`), m = await ev('WAAR.size'); assert.ok(n < m*.3, `alleen wie teruggeslagen is staat ergens anders: ${n} van ${m}`); assert.deepEqual(errors, []);
});

test('verdragen: in gewone woorden, en de kaart kleurt mee met het land dat je kiest', async t => {
  const { page, errors, ev } = await open(t); await ev(begin('de', 1));
  await ev(`(()=>{ G.ally.it = 1; G.pact.nl = G.day + 200; G.prot.cz = 'fr'; declare('se', 'no'); dipChanged(); renderAll(); })()`); await page.click('#bar [data-sheet="dip"]');
  const s = await ev(`$('sheet').textContent`); assert.match(s, /Your treaties 2/); assert.match(s, /Your ally/); assert.match(s, /Won’t attack you, for another 7 months/); assert.match(s, /Protected by France/);
  assert.deepEqual(await ev(`[mapMode(), mapRel('it'), mapRel('nl'), mapRel('cz'), FILL[CN.it.cap] !== FILL[CN.nl.cap]]`), ['dip', 'ally', 'pact', 'neu', true]);
  await page.click('.dprow[data-dip="open:fr"]'); assert.deepEqual(await ev(`[mapRel('fr'), mapRel('cz'), mapRel('it'), /Treaties of France/.test($('mapleg').textContent)]`), ['me', 'prot', 'neu', true]);
  await page.click('#bar [data-sheet="dip"]'); assert.equal(await ev('mapMode()'), 'pol', 'daarna komt de gewone kaart terug');
  await ev(`(()=>{ UI.info = CN.no.cap; renderAll(); })()`); assert.match(await ev(`$('strip').textContent`), /At war with Sweden/); assert.deepEqual(errors, []);
});

test('telefoon: zes knoppen met een woord, en elke knop van het legerkaartje is groot genoeg voor een vinger', async t => {
  const { page, errors, ev } = await open(t, { viewport: { width: 360, height: 740 }, mobile: true }); await ev(begin('de', 1)); await ev(`cmdDo('army:' + G.armies[0].id)`); await page.waitForTimeout(100);
  const r = await ev(`(()=>{ const zicht = q => [...document.querySelectorAll(q)].filter(b => b.offsetHeight); return {bar:zicht('#bar [data-sheet]').map(b => b.querySelector('.lbl').textContent.trim()), breed:document.documentElement.scrollWidth <= innerWidth, klein:zicht('#armypanel button, #bar button, #clock button').filter(b => b.offsetHeight < 34 || b.offsetWidth < 34).map(b => b.outerHTML.slice(0, 80)), leeg:zicht('#armypanel button').filter(b => !b.textContent.trim()).length}; })()`);
  assert.deepEqual(r, { bar: ['General', 'Troops', 'Build', 'Actions', 'Diplomacy', 'Overview'], breed: true, klein: [], leeg: 0 }); assert.deepEqual(errors, []);
});
