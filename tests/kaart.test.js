// De kaart die leeft: legers rijden, gevechten ontploffen, en het blijft rustig als dat hoort.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { open, waitFor, zaad } = require('./helpers.js');

const STIJL = { Eenvoudig: [true, false], Klassiek: [false, false], Commandant: [false, true] };
// oorlog van Duitsland tegen Polen, vier dagen verder, met de camera op het eerste gevecht. Altijd hetzelfde spel (vast toeval)
const front = (stijl, dagen = 4, k = .3) => `(() => { ${zaad(7)}; [SET.easy, SET.strat] = ${JSON.stringify(STIJL[stijl])}; SET.sound = SET.music = false; newGame('de', 1); onGameLoaded(true); if(SET.easy) ezTutOff(); G.fsHide = 1; nat('de').auto = true; declare('de', 'pl');
  for(let i = 0; i < ${dagen} || i < 30 && !G.battles.length; i++){ G.cards = []; moveUnits(1); G.day++; dailyTick(); } G.cards = []; clearToasts();
  const b = G.battles[0], q = P[b ? b.t : CN.pl.cap].a; TW = null; V.cx = q[0]; V.cy = q[1]; V.k = ${k}; clampView(); applyView(); baseDirty = overDirty = true; G.speed = 1; G.paused = false; renderAll(); return G.battles.length; })()`;
// telt wat er op de kaart getekend wordt: figuren (bwDraw), explosies en vuur (vuOp) en gebouwen of versperringen (o3draw)
const TEL = `(() => { window.tel = {fig:0, vuur:0, ob:{}}; const f = bwDraw, v = vuOp, o = o3draw; bwDraw = (...a) => { tel.fig++; return f(...a); }; vuOp = (...a) => { tel.vuur++; return v(...a); }; o3draw = (c, k, ...a) => { tel.ob[k] = (tel.ob[k] || 0) + 1; return o(c, k, ...a); }; })()`;
const klaar = page => waitFor(page, 'O3A.ok && bwLaad(BWA) && strijdLaad()');

test('kaart: legers rijden echt en gevechten ontploffen, in elke speelstijl', async t => {
  const { page, ev, errors } = await open(t, { viewport: { width: 900, height: 640 } });
  await klaar(page); await ev(TEL);
  for (const stijl of Object.keys(STIJL)) {
    assert.ok(await ev(front(stijl)) > 0, stijl + ': er wordt gevochten');
    // twee seconden kijken (en op een drukke computer door tot er vijftien beelden getekend zijn): hoeveel verschillende plekken heeft de divisie die het verst rijdt gehad, en hoeveel vuur zie je?
    const r = await ev(`(async () => { tel.fig = tel.vuur = 0; const spoor = new Map(), eind = performance.now() + 2000, n0 = bwN;
      while(performance.now() < eind || bwN - n0 < 15 && performance.now() < eind + 9000){ await new Promise(q => requestAnimationFrame(q)); G.cards = []; for(const [id, s] of BWS){ const p = Math.round(s.x/V.k) + ',' + Math.round(s.y/V.k); if(!spoor.has(id)) spoor.set(id, new Set()); spoor.get(id).add(p); } }
      return {stappen:Math.max(...[...spoor.values()].map(s => s.size)), fig:tel.fig, vuur:tel.vuur}; })()`);
    assert.ok(r.stappen >= 5, stijl + ': de legers rijden in kleine stappen over de kaart ' + JSON.stringify(r)); assert.ok(r.fig > 0 && r.vuur > 0, stijl + ': figuren en explosies in beeld ' + JSON.stringify(r));
  }
  // wie de effecten uitzet houdt de figuren, maar zonder rijden en ontploffen
  await ev('SET.fx = false; overDirty = true'); await new Promise(r => setTimeout(r, 300));
  const stil = await ev(`(async () => { tel.fig = tel.vuur = 0; const eind = performance.now() + 700; while(performance.now() < eind){ await new Promise(q => requestAnimationFrame(q)); overDirty = true; } return [tel.fig > 0, tel.vuur]; })()`);
  assert.deepEqual(stil, [true, 0], 'effecten uit');
  assert.deepEqual(errors, []);
});

test('kaart: uitgezoomd rustig, en een ingegraven leger krijgt versperringen', async t => {
  const { page, ev, errors } = await open(t);
  await klaar(page); await ev(TEL);
  await ev(front('Commandant', 6)); await ev('G.paused = true');
  const tel = k => ev(`(async () => { V.k = ${k}; clampView(); applyView(); for(let i = 0; i < 40; i++){ overDirty = true; await new Promise(q => requestAnimationFrame(q)); } tel.fig = 0; tel.ob = {}; renderOver(); return {fig:tel.fig, ob:tel.ob}; })()`);
  const dicht = await tel(.3), ver = await tel(1.09);
  assert.ok(dicht.fig >= 10, 'dichtbij zie je de legers staan: ' + JSON.stringify(dicht)); assert.ok(ver.fig < dicht.fig / 2, 'heel Europa in beeld: hooguit de helft van de figuren, terwijl er veel meer legers in beeld zijn: ' + JSON.stringify([dicht, ver]));
  // Polen graaft zich in: eerst stalen kruisen, na een paar weken loopgraven
  await ev(`(() => { newGame('pl', 1); onGameLoaded(true); G.fsHide = 1; G.paused = true; cmdDo('plan:1:def'); for(let i = 0; i < 16; i++){ G.cards = []; moveUnits(1); G.day++; dailyTick(); } G.cards = []; const q = Object.keys(G.armies[0].sec); V.cx = P[q[0]].a[0]; V.cy = P[q[0]].a[1]; for(const u of G.units) if(u.c === 'pl' && !u.path.length) u.ent = 12; })()`);
  assert.ok((await tel(.3)).ob.egels > 0, 'stalen kruisen'); await ev(`for(const u of G.units) if(u.c === 'pl' && !u.path.length) u.ent = 30`); assert.ok((await tel(.3)).ob.loopgraaf > 0, 'loopgraven');
  const uit = (await tel(.8)).ob; assert.equal((uit.egels || 0) + (uit.loopgraaf || 0), 0, 'uitgezoomd niet');
  assert.deepEqual(errors, []);
});

test('kaart: raket, bommen, luchtlanding, bunker en atoombom lopen af zonder fouten', async t => {
  const { page, ev, errors } = await open(t, { viewport: { width: 390, height: 844 }, mobile: true });
  await klaar(page); await ev(TEL); await ev(front('Klassiek')); await waitFor(page, 'bwSpel === G');   // het eerste beeld van een nieuw spel begint met een lege lijst effecten
  await ev(`(() => { SJE = []; const q = CPROV.pl; ['raket', 'bomb', 'para', 'bunker', 'nuke'].forEach((k, i) => fx(q[i], k)); fxjFall('pl', 'de'); fxjWar('de', 'fr'); fxjPeace('de', 'fr'); })()`);
  assert.ok(await ev('SJE.length') >= 8, 'de effecten staan klaar'); await new Promise(r => setTimeout(r, 1500));
  assert.ok(await ev('tel.vuur') > 0, 'je ziet ze'); await ev('G.paused = true; bwKlok += 12000; for(const q of SJE) q.t0 -= 12000'); await waitFor(page, '(overDirty = true, SJE.length === 0)', 4000);
  // een neergeschoten vliegtuig slaat ook echt in: het zet zelf de klap klaar
  await ev(`(() => { const a = P[CPROV.pl[0]].a; SJE.push({k:'val', t:'fi', x:a[0], y:a[1], a:.4, h:24, z:1, col:'#777777', t0:bwKlok - 1450}); overDirty = true; })()`);
  await waitFor(page, "(overDirty = true, SJE.some(q => q.k === 'knal'))", 4000);
  assert.deepEqual(errors, []);
});
