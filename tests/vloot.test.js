// De vloot hoort bij elke speelstijl: varen, bouwen, landen en bedienen in Eenvoudig, Klassiek en Commandant.
const test = require('node:test');
const assert = require('node:assert/strict');
const { open, zaad } = require('./helpers.js');

const STIJL = { Eenvoudig: [true, false], Klassiek: [false, false], Commandant: [false, true] };
const begin = (land, stijl) => `(()=>{ ${zaad(1)}; SET.easy = ${STIJL[stijl][0]}; SET.strat = ${STIJL[stijl][1]}; SET.sound = SET.music = false; newGame('${land}', 1); onGameLoaded(true); ezTutOff(); G.fsHide = 1; G.paused = true; G.cards = []; renderAll(); })()`;
const dagen = n => `for(let i = 0; i < ${n} && !G.over; i++){ G.cards = []; moveUnits(1); G.day++; dailyTick(); }`;

test('elke speelstijl begint met een vloot op zee, en er komen zeeslagen', async t => {
  const { ev, errors } = await open(t);
  for (const s in STIJL) {
    await ev(begin('nl', s));
    const r = await ev(`({n:G.fleets.length, zee:G.fleets.every(f => f.zone != null), gb:shipN(G.navy.gb) > 10, eigen:'nl' in G.navy})`);
    assert.deepEqual([r.n >= 1, r.zee, r.gb, r.eigen], [true, true, true, false], s + ' ' + JSON.stringify(r));
    // alleen de marine draait mee: zo hangt het niet af van hoe de oorlog loopt
    const na = await ev(`(()=>{ const v0 = shipN(vlootNu()); declare('nl', 'gb'); for(let i = 0; i < 20; i++){ G.day += 2; navTick(); } return [v0, shipN(vlootNu()), G.navS]; })()`);
    assert.ok(na[1] < na[0] && na[2][0] > 0 && na[2][1] > 0, s + ': verliezen aan beide kanten ' + JSON.stringify(na));
    assert.ok(Math.abs(na[0] - na[1] - na[2][0]) < 0.01, s + ': de telling klopt ' + JSON.stringify(na));
  }
  assert.deepEqual(errors, []);
});

test('een schip uit de rij komt bij je vloot, en zonder kust kun je er geen bouwen', async t => {
  const { ev, errors } = await open(t);
  await ev(begin('nl', 'Eenvoudig'));
  const r = await ev(`(()=>{ const n = nat('nl'), v0 = vlootNu(); n.q = []; ezAct('build:cr'); const rij = n.q.map(q => q.k); complete('nl', 'cr'); return {rij, v0:v0.cr, v1:vlootNu().cr, why:EZV.map(q => ezCanBuild(q[0]))}; })()`);
  assert.deepEqual(r.rij, ['cr']); assert.equal(Math.round(r.v1 - r.v0), 1); assert.ok(r.why.slice(0, 2).every(w => !w || !/kust/.test(w)));
  assert.equal(await ev(`ezSay('Kruiser gereed in Amsterdam', 'good')`), 'Nieuw schip voor je vloot: Kruiser.');
  await ev(begin('cz', 'Eenvoudig'));
  assert.deepEqual(await ev(`({w:ezCanBuild('dd'), tegel:(UI.ezSheet = 'build', renderAll(), !!document.querySelector('#ezSheet [data-eza="sheet:vloot"]')), f:shipN(vlootNu())})`), { w: 'Je hebt geen kust, dus ook geen haven.', tegel: false, f: 0 });
  await ev(begin('cz', 'Klassiek'));
  assert.equal(await ev(`(UI.sheet = 'prod', renderAll(), document.querySelectorAll('[data-q="dd"]').length)`), 0);
  await ev(begin('nl', 'Klassiek'));
  assert.equal(await ev(`(UI.sheet = 'prod', renderAll(), document.querySelectorAll('[data-q="dd"]').length)`), 1);
  assert.deepEqual(errors, []);
});

test('landen kan alleen waar je de zee beheerst, ook op een lege kust, en dat geldt voor iedereen', async t => {
  const { ev, errors } = await open(t);
  for (const s in STIJL) {
    await ev(begin('nl', s));
    const land = (wie, sterk) => ev(`(()=>{ const [van, naar] = '${wie}' === 'ik' ? ['nl', 'gb'] : ['gb', 'nl']; if(!atWar('nl', 'gb')) declare('nl', 'gb'); G.cards = [];
      for(const f of G.fleets) f.ships = {dd:0, sub:0, cr:0, bb:0}; G.air = []; const z = owned(van).flatMap(p => seaNb(p).filter(q => G.ctrl[q] === naar).map(q => [p, q]))[0];
      const id = NZOF.get(ek(z[0], z[1])); G.fleets[0].ships.bb = '${sterk}' === 'ik' ? 99 : 0; G.fleets[0].mode = 'sup'; G.fleets[0].zone = id; G.fleets[0].task = 'sup'; ZP = null;
      G.units = G.units.filter(u => u.loc !== z[1]); buildIdx(); const u = G.units.find(x => x.c === van); u.loc = z[0]; u.att = null; u.man = true; u.path = [z[1]]; u.prog = 0; buildIdx();
      for(let i = 0; i < 40 && u.path.length; i++) moveUnits(1); return G.ctrl[z[1]] === van; })()`);
    assert.equal(await land('ik', 'gb'), false, s + ': zij beheersen de zee, dus ik kom er niet');
    await ev(begin('nl', s));
    assert.equal(await land('ik', 'ik'), true, s + ': met overwicht kom ik aan land');
    await ev(begin('nl', s));
    assert.equal(await land('gb', 'ik'), false, s + ': mijn vloot houdt hen tegen');
  }
  assert.deepEqual(errors, []);
});

test('Eenvoudig: het blad Vloot, de knop bovenaan, het advies en een tik op de vloot', async t => {
  const { page, ev, errors } = await open(t);
  await ev(begin('nl', 'Eenvoudig'));
  assert.match(await ev(`document.querySelector('.ez-vst').textContent`), /^\d+schepen$/);
  await page.click('.ez-vst');
  assert.equal(await ev('UI.ezSheet'), 'vloot');
  const v = await ev(`document.getElementById('ezSheet').textContent`); assert.match(v, /1e Vloot/); assert.match(v, /Vloten om je heen/); assert.match(v, /Ver\. Koninkrijk/); assert.match(v, /Slagschip/);
  await ev(`(()=>{ declare('nl', 'gb'); G.cards = []; ZP = null; EZ.foe = {}; renderAll(); })()`);
  assert.match(await ev(`document.getElementById('ezSheet').textContent`), /Wie is de baas op zee\?.*vijand is sterker/);
  assert.deepEqual(await ev('zeeDicht()'), ['gb']);
  // een tik op de vloot op de kaart opent hetzelfde blad
  await ev(`(()=>{ UI.ezSheet = null; UI.sheet = null; const z = navZones()[G.fleets[0].zone]; V.k = .22; V.x = z.lx - cw()/2*V.k; V.y = z.ly - chh()/2*V.k; clampView(); overDirty = true; renderAll(); })()`);
  await page.waitForTimeout(800);
  const plek = await ev(`(()=>{ const h = HITS.find(q => q.kind === 'fleet'); const r = stage.getBoundingClientRect(); return h ? [r.left + (h.x0 + h.x1)/2, r.top + (h.y0 + h.y1)/2] : null; })()`); assert.ok(plek, 'de vloot staat op de kaart');
  await page.mouse.click(plek[0], plek[1]); assert.equal(await ev('UI.ezSheet'), 'vloot');
  assert.deepEqual(errors, []);
});

test('Klassiek: zee aanklikken, vloot sturen en de kaart Zee', async t => {
  const { ev, errors } = await open(t);
  await ev(begin('gb', 'Klassiek'));
  const r = await ev(`(()=>{ const z = G.fleets[0].zone; UI.seaz = z; renderAll(); const a = document.body.textContent.includes(navZones()[z].nm); UI.seaz = null; UI.fleet = G.fleets[0].id; renderAll(); const b = !!document.querySelector('.vlp'), ander = navZones().find(q => q.id !== z && ZP.zw.gb.has(q.id)).id; act('vloot', G.fleets[0].id, 'z', ander); navTick(); setMode('zee'); return [a, b, G.fleets[0].zone === ander, mapMode()]; })()`);
  assert.deepEqual(r, [true, true, true, 'zee']); assert.deepEqual(errors, []);
});

test('een oud spel zonder vloot krijgt er een, en kapotte vlootgegevens worden hersteld', async t => {
  const { ev, errors } = await open(t);
  await ev(begin('nl', 'Eenvoudig'));
  const r = await ev(`(()=>{ for(const k of ['navy', 'fleets', 'raid', 'navR', 'navS']) delete G[k]; ZP = null; onGameLoaded(true); const a = [!!G.navy, G.fleets.length > 0];
    G.fleets = [{id:1, nm:'<b>', ships:{dd:'x', cr:-4, bb:5}, zone:9999, adm:null}, null, 5]; G.navy = {gb:{dd:NaN}, nep:{dd:3}}; G.navS = 'x'; G.navR = [3]; ZP = null; onGameLoaded(true); ${dagen(4)} const f = G.fleets[0];
    return [...a, f.ships.dd >= 0 && f.ships.cr >= 0, 'nep' in G.navy, G.navS.every(Number.isFinite), Object.values(G.navy).every(s => Object.values(s).every(Number.isFinite))]; })()`);
  assert.deepEqual(r, [true, true, true, false, true, true]); assert.deepEqual(errors, []);
});

test('elke zee heeft een eigen naam op beide kaarten', async t => {
  const { ev, errors } = await open(t);
  await ev(begin('nl', 'Eenvoudig'));
  assert.deepEqual(await ev(`(()=>{ const n = navZones().map(z => z.nm); return [new Set(n).size === n.length, n.some(x => x.startsWith('Zee bij ')), n.includes('Noordzee')]; })()`), [true, false, true]);
  await ev(`switchMap('world')`); await ev(`new Promise(r => { const f = () => MAPNAME === 'world' && !UI.loading ? r(1) : setTimeout(f, 100); f(); })`);
  assert.deepEqual(await ev(`(()=>{ newGame(CIDS[0], 1); onGameLoaded(true); const n = navZones().map(z => z.nm); return [new Set(n).size === n.length, n.filter(x => x.startsWith('Zee bij ')), n.includes('Straat Malakka')]; })()`), [true, ['Zee bij Cambodja'], true]);
  assert.deepEqual(errors, []);
});
