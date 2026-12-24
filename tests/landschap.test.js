// Het landschap (WebGL 2): akkers, bos en bergen als je inzoomt, een eigen rand per land, en de effen kaart als het apparaat het niet kan.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { open, waitFor, zaad } = require('./helpers.js');

const metGL = extra => ({ viewport: { width: 640, height: 420 }, voor: page => page.addInitScript(x => localStorage.setItem('ve_settings', JSON.stringify({ gl: 1, sound: false, music: false, ...x })), extra || {}) });
const kijk = (plek, k, oorlog) => `(() => { ${zaad(5)}; SET.easy = true; SET.strat = false; newGame('de', 1); onGameLoaded(true); ezTutOff(); G.fsHide = 1; ${oorlog ? "declare('de', 'fr');" : ''} G.cards = []; clearToasts(); G.paused = true; const a = P[PIDS.find(p => P[p].n.startsWith('${plek}'))].a; TW = null; V.k = ${k}; V.cx = a[0]; V.cy = a[1]; clampView(); applyView(); baseDirty = true; renderAll(); })()`;
const klaar = "CV && CV.J && !CV.J.grof && !JOB && CV.k === V.k && !baseDirty";
// gemiddelde kleur, en hoeveel verschil er is tussen beeldpunten naast elkaar, op de kaart rond plek (x, y) van het scherm
const meet = `window.meet = (x, y, r) => { const q = Q, X = Math.round((x + (BW - CW)/2 - r)*q), Y = Math.round((y + (BH - CH)/2 - r)*q), n = Math.round(2*r*q), d = bctx.getImageData(X, Y, n, n).data, s = [0, 0, 0]; let w = 0; for(let i = 0; i < d.length; i += 4){ for(let j = 0; j < 3; j++) s[j] += d[i + j]; if(i > 4) w += Math.abs(d[i] - d[i - 4]); } return {k:s.map(v => Math.round(v/(d.length/4))), ruw:w/(d.length/4)}; };`;

test('landschap: ingezoomd echt land, uitgezoomd en in de andere kaartmodi de effen kaart', { timeout: 120000 }, async t => {
  const { page, ev, errors } = await open(t, metGL());
  await ev(kijk('Straatsburg', .12)); await waitFor(page, klaar, 60000); await ev(meet);
  const land = await ev('meet(190, 330, 40)'); assert.ok(land.ruw > 2, 'er is iets te zien op het land ' + JSON.stringify(land)); assert.equal(await ev('LS.stand'), 2); assert.equal(await ev('LS.g.getError()'), 0, 'geen WebGL-fouten');
  assert.deepEqual(await ev('[.04, .12, .17, .3, .6].map(k => +lsDeel(k).toFixed(2))'), [1, 1, 1, 0, 0]); assert.ok(await ev('lsDeel(.23) > .2 && lsDeel(.23) < .8'), 'ertussen gaat het vloeiend over');
  await ev("UI.mapMode = 'sup'; allFills(); renderAll()"); assert.equal(await ev('lsDeel(.12)'), 0); await waitFor(page, 'CV && !CV.J && !JOB', 20000);
  await ev("UI.mapMode = 'pol'; SET.land = false; allFills(); renderAll()"); await waitFor(page, 'CV && !CV.J && !JOB && !baseDirty', 20000); const vlak = await ev('meet(190, 330, 40)'); assert.ok(vlak.ruw < land.ruw/2, 'uitgezet: weer effen ' + JSON.stringify([land, vlak])); assert.deepEqual(errors, []);
});

test('landschap: slepen gebruikt de bewaarde tegels, en er blijven er nooit te veel staan', { timeout: 120000 }, async t => {
  const { page, ev, errors } = await open(t, metGL());
  await ev(kijk('Straatsburg', .12)); await waitFor(page, klaar, 60000);
  await ev('window.nT = 0; window.lsT0 = lsTegel; lsTegel = (...a) => { nT++; return lsT0(...a); }; V.cx += 4; applyView();'); await waitFor(page, klaar + ' && CV.cx === V.cx', 60000); assert.ok(await ev('nT <= 6'), 'een klein stukje slepen: hooguit de nieuwe rand ' + await ev('nT'));
  await ev('nT = 0; baseDirty = true'); await waitFor(page, '!baseDirty && !JOB', 30000); assert.equal(await ev('nT'), 0, 'zelfde plek: niets opnieuw');
  for (let i = 0; i < 4; i++) { await ev('V.cx += 45; clampView(); applyView();'); await waitFor(page, klaar + ' && CV.cx === V.cx', 60000); }
  assert.ok(await ev('LS.T.size <= LS.max'), 'het geheugen loopt niet vol ' + await ev('[LS.T.size, LS.max].join()')); assert.deepEqual(errors, []);
});

test('landschap: een verovering tekent alleen dat stuk opnieuw, precies zoals de hele kaart opnieuw; de vijand krijgt een rode rand', { timeout: 120000 }, async t => {
  const { page, ev, errors } = await open(t, metGL());
  await ev(kijk('Straatsburg', .12, true)); await waitFor(page, klaar, 60000);
  const r = await ev(`(() => { drawLabels = () => []; const lees = () => bctx.getImageData(0, 0, baseC.width, baseC.height).data, heel = () => { const J = baseJob(V, bctxB, 1); while(!jobStep(J)); jobDone(J); return lees(); }, p = PIDS.find(q => P[q].n.startsWith('Straatsburg')); const voor = heel(), rood = CV.J.van.fr.foe && !CV.J.van.de.foe; setCtrl(p, 'de'); computePolitical(); paintProvinces(); const A = lees(), B = heel(); let anders = 0, nieuw = 0; for(let i = 0; i < A.length; i += 4){ const d = (a, b) => Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); if(d(A, B) > 24) anders++; if(d(voor, B) > 24) nieuw++; } return {anders:anders/A.length*4, nieuw:nieuw/A.length*4, rood, vuil:DIRTYP.size}; })()`);
  assert.ok(r.nieuw > .005, 'de verovering is te zien ' + JSON.stringify(r)); assert.ok(r.anders < .0005, 'bijgewerkt = opnieuw getekend ' + JSON.stringify(r)); assert.ok(r.rood, 'de rand van de vijand is rood'); assert.equal(r.vuil, 0); assert.deepEqual(errors, []);
});

test('landschap: zonder grafische kaart, of als hij te traag is, blijft de effen kaart', { timeout: 120000 }, async t => {
  const a = await open(t, { viewport: { width: 640, height: 420 } });
  await a.ev(kijk('Straatsburg', .12)); await waitFor(a.page, 'LS.stand === -1 && CV && !JOB && !baseDirty && CV.k === V.k', 30000); assert.ok(await a.ev('!CV.J'), 'deze browser rekent in software: effen kaart'); assert.deepEqual(a.errors, []);
  // te traag: eerst grover, dan effen, en dat blijft bewaard
  const { page, ev, errors } = await open(t, metGL()); await ev(kijk('Straatsburg', .12)); await waitFor(page, klaar, 60000);
  const rem = ms => ev(`SET.gl = undefined; lsTegel = () => { const t = performance.now(); while(performance.now() - t < ${ms}); }; LS.stand = 2; LS.kw = 0; LS.tijd = []; LS.T.clear(); LS.ruimte = 100; window.kws = new Set(); window.lsM0 ||= lsMaak; lsMaak = J => { const r = lsM0(J); kws.add(LS.kw); return r; }; baseDirty = true; 0`);
  await rem(60); for (let i = 0; i < 12 && await ev('LS.stand === 2'); i++) { await ev('V.cx += 30; clampView(); applyView()'); await waitFor(page, '!JOB && !baseDirty && CV && CV.cx === V.cx', 20000); }
  await waitFor(page, 'LS.stand === -1 && !JOB && CV && !CV.J', 20000); assert.deepEqual(await ev('[...kws]'), [0, 1, 2, 3], 'eerst grover, dan pas effen');
  assert.equal(JSON.parse(await ev("localStorage.getItem('ve_land')")).kw, 3, 'onthouden voor de volgende keer'); assert.equal(await ev('LS.T.size'), 0);
  await ev('localStorage.removeItem("ve_land")'); await rem(150); await waitFor(page, 'LS.stand === -1 && !JOB && CV && !CV.J', 20000); assert.deepEqual(await ev('[...kws]'), [0, 3], 'veel te traag: meteen effen'); assert.deepEqual(errors, []);
});

test('figuren op het landschap: een leger staat naast de stad, niet ervoor, en legers staan niet in elkaar', { timeout: 120000 }, async t => {
  const { page, ev, errors } = await open(t, { ...metGL(), viewport: { width: 1000, height: 640 } });
  await ev(kijk('Straatsburg', .11, true)); await waitFor(page, 'fgAan()', 60000);
  const r = await ev(`(async () => { for(const u of G.units){ u.path = []; u.att = null; } for(let i = 0; i < 25; i++){ overDirty = true; await new Promise(q => setTimeout(q, 40)); }
    const e = bwG(), u1 = REM/16*1.05, L = Object.values(GROUPS).filter(g => g.st && g.st.vis > .5 && !g.sea && g.sx > 0 && g.sx < CW && g.sy > 0 && g.sy < CH), D = (g, o) => Math.min((g.w + o.w)/2*u1 - Math.abs(g.sx - o.sx), (g.hh + o.hh)/2 - Math.abs(g.sy - o.sy)); let stad = 0, samen = 0, ver = 0; for(const g of L){ if(!g.krap) for(const q of VSTAD) if(D(g, q) > 4) stad++; for(const o of L) if(g !== o && !g.krap && !o.krap && D(g, o) > 4) samen++; ver = Math.max(ver, Math.hypot(g.sx - toScreen(...P[g.loc].a)[0], g.sy - toScreen(...P[g.loc].a)[1])/e); } return {n:L.length, steden:VSTAD.length, stad, samen, ver}; })()`);
  assert.ok(r.n >= 3 && r.steden >= 3, 'er is iets te vergelijken ' + JSON.stringify(r)); assert.equal(r.stad, 0, 'niemand staat voor een stad ' + JSON.stringify(r)); assert.equal(r.samen, 0, 'niemand staat in een ander ' + JSON.stringify(r)); assert.ok(r.ver < 95, 'en hij blijft in de buurt ' + JSON.stringify(r)); assert.deepEqual(errors, []);
});
