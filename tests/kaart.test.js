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
const TEL = `(() => { window.tel = {fig:0, schip:0, vuur:0, ob:{}}; const f = bwDraw, v = vuOp, o = o3draw; bwDraw = (...a) => { BWSCH[a[1]] ? tel.schip++ : tel.fig++; return f(...a); }; vuOp = (...a) => { tel.vuur++; return v(...a); }; o3draw = (c, k, ...a) => { tel.ob[k] = (tel.ob[k] || 0) + 1; return o(c, k, ...a); }; })()`;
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
  const dicht = await tel(.12), ver = await tel(1.09);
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

test('kaart: opnieuw tekenen gebeurt alleen als er iets te zien is', async t => {
  const { page, ev, errors } = await open(t);
  await waitFor(page, 'O3A.ok && !!DUNB');
  await ev(`(() => { ${zaad(3)}; SET.easy = false; SET.strat = true; SET.sound = SET.music = false; newGame('de', 1); onGameLoaded(true); G.fsHide = 1; G.paused = true; TW = null; [V.cx, V.cy] = P[CN.de.cap].a; V.k = .17; clampView(); applyView();
    window.tel = {vol:0, deel:0}; const s = startJob, d = paintProvinces; startJob = (...a) => { tel.vol++; return s(...a); }; paintProvinces = () => { tel.deel += DIRTYP.size; d(); }; })()`);
  // stil = de kaart is af: geen klus, geen losse stukken, de goede camera, een paar beelden achter elkaar
  const stil = async () => { let n = 0; for (let i = 0; i < 200 && n < 4; i++) { n = await ev('!!CV && !JOB && !baseDirty && !labelsDirty && !DIRTYP.size && CV.k === V.k && CV.cx === V.cx') ? n + 1 : 0; await new Promise(r => setTimeout(r, 100)); } assert.equal(n, 4, 'de kaart komt tot rust'); };
  await stil(); await ev('tel.vol = tel.deel = 0');
  // een verdrag en een oorlog tussen twee anderen: daar zie je op de kaart niets van
  await ev(`(() => { G.pact.it = G.day + 90; dipChanged(); G.wars[wk('se', 'no')] = {a:'se', d:G.day}; warsChanged(); })()`); await new Promise(r => setTimeout(r, 1800));
  assert.deepEqual(await ev('tel'), { vol: 0, deel: 0 }, 'andermans zaken');
  // een nieuwe bunker: alleen dat stukje kaart, en je ziet hem ook echt
  const q = await ev(`CPROV.de.find(p => STAR[p] < 2 && !G.forts[p] && inBuf(p))`), stuk = `(() => { const [x, y] = P['${q}'].a, X = ((x - CV.cx)/CV.k + baseC.width/Q/2)*Q, Y = ((y - CV.cy)/CV.k + baseC.height/Q/2)*Q; return [...bctx.getImageData(X - 40, Y - 30, 60, 60).data]; })()`;
  const voor = await ev(stuk); await ev(`G.forts['${q}'] = 1`); await waitFor(page, 'tel.deel > 0'); await stil(); const na = await ev(stuk);
  assert.ok(voor.filter((v, i) => Math.abs(v - na[i]) > 12).length > 200, 'de bunker staat op de kaart'); const r = await ev('tel'); assert.equal(r.vol, 0, 'zonder de hele kaart te tekenen'); assert.ok(r.deel <= 12, 'hooguit de provincie en haar buren: ' + r.deel);
  // iemand verklaart jou de oorlog: zijn land wordt gearceerd
  await ev(`declare('pl', 'de'); G.paused = true`); await waitFor(page, 'tel.vol > 0'); await stil();
  assert.deepEqual(errors, []);
});

test('kaart: elke grens tussen twee provincies wordt precies één keer getekend, en de rest ligt onder de landsgrens', async t => {
  const { page, ev, errors } = await open(t);
  await waitFor(page, '!!DUNB && !!HD', 30000);
  // van elk lijnstuk van elke provincie: staat het bij de dunne lijnen, of op de omtrek van een land? (gewone kaart en scherpe kaart)
  const tel = await ev(`(() => { const sl = (a, b, x, y) => { const p = Math.round(a*10)*1e6 + Math.round(b*10), q = Math.round(x*10)*1e6 + Math.round(y*10); return p < q ? p + '|' + q : q + '|' + p; }, uit = [];
    for(const hd of [false, true]){
      const ringen = hd ? p => parseRings(HD.p[p] || '') : p => RINGS[p], om = new Set(), dun = new Map(), L = []; for(const _ of dunneLijnen(ringen, L));
      for(const r of hd ? Object.values(HD.o).flatMap(o => parseRings(o[0])) : OUTLR) for(let i = 0; i < r.length; i += 2){ const j = (i + 2) % r.length; om.add(sl(r[i], r[i + 1], r[j], r[j + 1])); }
      for(const l of L) for(let i = 2; i < l.length; i += 2){ const k = sl(l[i - 2], l[i - 1], l[i], l[i + 1]); dun.set(k, (dun.get(k) || 0) + 1); }
      const alle = new Set(); for(const p of PIDS) for(const r of ringen(p)) for(let i = 0; i < r.length; i += 2){ const j = (i + 2) % r.length; if(r[i] !== r[j] || r[i + 1] !== r[j + 1]) alle.add(sl(r[i], r[i + 1], r[j], r[j + 1])); }
      const u = {dun:dun.size, dubbel:0, vergeten:0, voorNiets:0}; for(const k of alle) if(!dun.has(k) && !om.has(k)) u.vergeten++; for(const [k, n] of dun){ if(n > 1) u.dubbel++; if(om.has(k)) u.voorNiets++; } uit.push(u);
    } return uit; })()`);
  for (const [i, u] of tel.entries()) { assert.ok(u.dun > 20000, 'er zijn lijnen'); assert.deepEqual([u.dubbel, u.vergeten, u.voorNiets], [0, 0, 0], (i ? 'scherpe' : 'gewone') + ' kaart: ' + JSON.stringify(u)); }
  await waitFor(page, '!!DUNHD', 30000);
  assert.deepEqual(errors, []);
});

test('kaart: loopt de grafische kaart vast, dan tekent het spel alles vanzelf opnieuw', async t => {
  const { page, ev, errors } = await open(t, { viewport: { width: 900, height: 600 } });
  await ev("SET.easy = false; SET.strat = true; newGame('de', 1); onGameLoaded(true); G.fsHide = 1; G.paused = true; declare('de', 'pl'); renderAll()"); await waitFor(page, 'CV && !JOB && !baseDirty && !DIRTYP.size && UND.map === DATA && MM.land', 20000);
  const beeld = `(() => { const f = c => { const x = c.getContext('2d'), L = []; for(let i = 1; i < 12; i++) for(let j = 1; j < 8; j++) L.push([...x.getImageData(Math.floor(c.width*i/12), Math.floor(c.height*j/8), 1, 1).data.slice(0, 3)].join()); return L; }; return [f(baseC), f(undC), f($('mmc'))]; })()`;
  const kleuren = L => new Set(L).size; const voor = await ev(beeld); assert.ok(voor.every(L => kleuren(L) > 6), 'er staat een kaart');
  // na zo'n vastloper zijn alle tekenvlakken leeg en meldt de browser dat ze weer bruikbaar zijn
  const na = await ev(`(async () => { const zwart = HSTVL.filter(Boolean); for(const c of zwart){ const x = c.getContext('2d'); c.dispatchEvent(new Event('contextlost')); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); } const pat = SEAPAT; for(const c of zwart) c.dispatchEvent(new Event('contextrestored')); for(let i = 0; i < 40; i++) await new Promise(q => requestAnimationFrame(q)); return {b:${beeld}, pat:SEAPAT !== pat, kw:HSTKW, wis:[...octx.getImageData(1, drwC.height - 1, 1, 1).data], pauze:G.paused, dag:G.day}; })()`);
  for (const i of [0, 1, 2]) assert.ok(kleuren(na.b[i]) > 6, 'vlak ' + i + ' is weer getekend'); assert.ok(na.pat, 'ook de patronen zijn opnieuw gemaakt'); assert.equal(na.wis[3], 0, 'geen zwarte laag over de kaart');
  assert.equal(na.kw, 1, 'voortaan kleinere tekenvlakken'); assert.equal(JSON.parse(await ev("localStorage.getItem('ve_gpu')")).kw, 1, 'ook na opnieuw openen'); assert.deepEqual(errors, []);
});

test('kaart: dorpen, vrachtwagens en soldaten zie je pas als je echt inzoomt', async t => {
  const { page, ev, errors } = await open(t);
  await klaar(page); await ev(TEL);
  // k = zoom: 1.1 is heel Europa, .3 is Duitsland met zijn buren, .2 is Nederland, .12 is een paar provincies. Opnieuw geteld nadat de kaart tot rust is
  const rust = () => waitFor(page, '!!CV && !JOB && !baseDirty && CV.k === V.k');
  const tel = async k => { await ev(`(() => { TW = null; V.k = ${k}; clampView(); applyView(); baseDirty = overDirty = true; })()`); await rust(); await ev('tel.ob = {}; baseDirty = true'); await rust();
    return ev(`(async () => { for(let i = 0; i < 12; i++){ overDirty = true; await new Promise(q => requestAnimationFrame(q)); } tel.fig = tel.schip = 0; renderOver(); const steden = Object.keys(O3BH).reduce((s, q) => s + (tel.ob[q] || 0), 0); return {fig:tel.fig, schip:tel.schip, steden, groepen:Object.keys(GROUPS).length}; })()`); };
  for (const stijl of Object.keys(STIJL)) {
    await ev(`(() => { ${zaad(5)}; [SET.easy, SET.strat] = ${JSON.stringify(STIJL[stijl])}; SET.sound = SET.music = false; newGame('de', 1); onGameLoaded(true); if(SET.easy) ezTutOff(); G.fsHide = 1; for(let i = 0; i < 6; i++){ G.cards = []; moveUnits(1); G.day++; dailyTick(); } G.cards = []; G.paused = true; TW = null; [V.cx, V.cy] = P[CN.de.cap].a; })()`);
    for (const k of [1.1, .6, .3, .2]) { const r = await tel(k); assert.deepEqual([r.fig, r.steden], [0, 0], stijl + ' bij zoom ' + k); assert.equal(r.groepen > 0, stijl !== 'Eenvoudig', stijl + ': in vrede blijft de kaart in Eenvoudig ook zonder plaatjes'); if(k > .42) assert.equal(r.schip, 0, stijl + ': ver uitgezoomd geen schepen als figuur'); if(k === .3) assert.ok(r.schip > 0, stijl + ': je vloot zie je al eerder varen'); }
    const r = await tel(.12); assert.ok(r.fig > 0 && r.steden > 0, stijl + ' dichtbij: ' + JSON.stringify(r));
  }
  // oorlog in Eenvoudig: uitgezoomd alleen wie aan het front staat of vecht
  await ev(front('Eenvoudig', 4, .7)); await ev('G.paused = true; renderOver()');
  assert.deepEqual(await ev(`(() => { const L = Object.values(GROUPS); return [L.length > 0, L.every(g => g.att || g.ids.some(id => frontP(unitById(id).loc))), Object.keys(GROUPS).length < new Set(G.units.filter(u => u.c === 'de' || u.c === 'pl').map(u => u.loc)).size]; })()`), [true, true, true]);
  assert.deepEqual(errors, []);
});
