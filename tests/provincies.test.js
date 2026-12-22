// Veel provincies: een land blijft evenveel waard als op de kaart waarvoor de regels zijn afgesteld, oude spellen verhuizen mee en schermen lopen niet vol.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { open, play, waitFor, zaad } = require('./helpers');

const begin = (land, niveau, easy, strat) => `(()=>{ ${zaad(1)}; SET.easy = ${!!easy}; SET.strat = ${!!strat}; SET.sound = SET.music = false; newGame('${land}', ${niveau}); onGameLoaded(true); ezTutOff(); G.fsHide = 1; G.paused = true; renderAll(); })()`;

test('per land tellen de provincies samen op tot de oude sterren, de oude provincies en de bevolking; een stad weegt drie keer platteland', async t => {
  const { page, errors, ev } = await open(t);
  for (const kaart of ['europe', 'world']) {
    if (kaart === 'world') { await ev('switchMap("world")'); await waitFor(page, 'MAPNAME === "world" && !UI.loading', 30000); }
    const r = await ev(`(()=>{ const som = (c, f) => CPROV[c].reduce((s, p) => s + f(p), 0), fout = []; for(const c of CIDS){ if(Math.abs(som(c, p => SW[p]) - CN[c].s0) > 1e-6 || Math.abs(som(c, p => PW[p]) - CN[c].n0) > 1e-6 || Math.abs(som(c, p => PPOP[p]) - CN[c].pop) > 1e-6) fout.push(c); const d = CPROV[c].find(p => STAR[p] === 1), s = CPROV[c].find(p => STAR[p] === 2); if(d && s && Math.abs(SW[s]/SW[d] - 3) > 1e-6) fout.push(c + ' stad'); if(CPROV[c].some(p => !(SLOTS[p] >= 1))) fout.push(c + ' plekken'); } return {fout, n:PIDS.length, FFAC, DIVF}; })()`);
    assert.deepEqual(r.fout, [], kaart); assert.ok(r.FFAC > 1.1 && r.DIVF > 1.1 && r.DIVF < r.FFAC + 0.01, JSON.stringify(r));
  }
  assert.deepEqual(errors, []);
});

test('een nieuw spel: de divisies staan rondom langs de grens, niet allemaal aan één kant', async t => {
  const { errors, ev } = await open(t); await ev(begin('de', 1));
  const r = await ev(`(()=>{ const uit = {}; for(const c of ['de', 'fr', 'pl', 'tr', 'ru', 'ro']){ const us = G.units.filter(u => u.c === c && u.t === 'inf'), m = opAt(CPROV[c].map(p => ({loc:p}))), K = new Set(us.map(u => Math.floor((Math.atan2(P[u.loc].a[1] - m[1], P[u.loc].a[0] - m[0]) + Math.PI)/(Math.PI/2)) % 4)); uit[c] = K.size; } return uit; })()`);
  for (const c in r) assert.ok(r[c] >= 3, c + ': divisies in ' + r[c] + ' van de vier windstreken');
  assert.deepEqual(errors, []);
});

test('een oorlog duurt op de fijnere kaart ongeveer even lang als op de kaart waarvoor de regels zijn afgesteld', async t => {
  const { errors, ev } = await open(t);   // daar: 31, 34 en 25 dagen. Zonder het snellere marcheren (TM in setSizes) hier 42, 58 en 81
  const r = await ev(`(()=>{ const uit = {}, dag = y => { while(G.cards.length){ const k = G.cards[0]; if(k.k === 'surr' && k.e === y) return true; resolveCard(k.k === 'surr' ? 'conf' : k.k === 'conf' ? 'sign' : 'no'); } moveUnits(1); G.day++; dailyTick(); return false; };
    for(const [x, y] of [['de', 'pl'], ['de', 'fr'], ['se', 'no']]){ ${zaad(1)}; SET.easy = true; SET.strat = false; SET.sound = SET.music = false; newGame(x, 1); onGameLoaded(true); ezTutOff(); nat(x).auto = true; G.paused = true; genCfg().prep = y;
      for(let i = 0; i < 40; i++) dag(y); if(!atWar(x, y)) declare(x, y); let d = 0; while(d < 200 && atWar(x, y) && !dag(y)) d++; uit[x + ' tegen ' + y] = d; } return uit; })()`);
  const L = Object.values(r), gem = L.reduce((a, b) => a + b, 0)/L.length; t.diagnostic(JSON.stringify(r)); assert.ok(gem > 10 && gem < 52, 'gemiddeld ' + gem.toFixed(0) + ' dagen: ' + JSON.stringify(r));
  assert.deepEqual(errors, []);
});

test('een spel van de oude kaart verhuist mee: land, fabrieken, legers en opdrachten', async t => {
  const { page, errors, ev } = await open(t); const T = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'europe-oud.json'), 'utf8')).p;
  await ev(begin('de', 1, false, true)); await play(ev, 12);
  // zo zou dit spel er op de oude kaart uitzien: elk groepje provincies is er één
  const oud = await ev(`(()=>{ const T = ${JSON.stringify(T)}, van = {}; for(const o in T) for(const p of T[o]) van[p] ??= o; const g = JSON.parse(JSON.stringify(G)), per = m => { const n = {}; for(const o in T) if(m[T[o][0]] !== undefined) n[o] = m[T[o][0]]; return n; };
    act('plan', G.armies[0].id, 'def', CN.de.cap); g.armies = JSON.parse(JSON.stringify(G.armies)); delete g.mv; g.ctrl = per(g.ctrl); const f = {}; for(const p in g.fac) f[van[p]] = (f[van[p]] || 0) + g.fac[p]; g.fac = f; for(const u of g.units){ u.loc = van[u.loc]; u.path = []; u.att = null; } for(const w of g.air){ w.base = van[w.base]; w.z = w.base; w.zone = null; }
    for(const c in g.nations) if(g.nations[c].base) g.nations[c].base = [...new Set(g.nations[c].base.map(p => van[p]))]; for(const a of g.armies){ if(a.plan.at) a.plan.at = van[a.plan.at]; } return {map:'europe', G:g}; })()`);
  assert.equal(Object.keys(oud.G.ctrl).length, 324); const voor = { u: oud.G.units.length, f: Object.values(oud.G.fac).reduce((a, b) => a + b, 0), leger: oud.G.armies.reduce((s, a) => s + a.ids.length, 0) };
  await ev(`(()=>{ clearToasts(); loadSaved(${JSON.stringify(oud)}); })()`); await waitFor(page, `G && !UI.loading && /nieuwe kaart/.test($('toasts').textContent)`);
  const na = await ev(`({n:PIDS.filter(p => CN[G.ctrl[p]]).length, zelfde:PIDS.filter(p => G.ctrl[p] === P[p].c).length, u:G.units.length, f:PIDS.reduce((s, p) => s + G.fac[p], 0), los:G.units.filter(u => G.ctrl[u.loc] !== u.c && !friendly(u.c, G.ctrl[u.loc])).length, leger:G.armies.reduce((s, a) => s + a.ids.length, 0), mijn:G.units.filter(u => u.c === 'de').length, plan:[G.armies[0].plan.k, !!P[G.armies[0].plan.at]]})`);
  assert.equal(na.n, 1010); assert.ok(na.zelfde > 1000, 'bijna alles ligt nog bij het eigen land: ' + na.zelfde); assert.equal(na.los, 0, 'niemand staat in vreemd land');
  assert.ok(Math.abs(na.u/voor.u - 1.5) < 0.1, 'naar verhouding meer divisies: ' + voor.u + ' → ' + na.u); assert.ok(Math.abs(na.f - voor.f) < 0.5, 'fabrieken gelijk: ' + voor.f + ' → ' + na.f);
  assert.equal(na.leger, na.mijn, 'elke nieuwe divisie hoort bij een leger'); assert.deepEqual(na.plan, ['def', true]);
  await play(ev, 20); await ev('renderAll()'); assert.deepEqual(errors, []);
  // iets wat niet bij deze kaart en ook niet bij de vorige hoort wordt netjes geweigerd
  delete oud.G.ctrl[Object.keys(oud.G.ctrl)[5]]; await ev(`(()=>{ clearToasts(); loadSaved(${JSON.stringify(oud)}); })()`); await waitFor(page, `!UI.loading && /oude .*kaart/.test($('toasts').textContent)`); assert.deepEqual(errors, []);
});

test('vredesconferentie: elke stad een knop, het platteland in één', async t => {
  const { page, errors, ev } = await open(t);
  for (const strat of [true, false]) {
    await ev(begin('de', 1, false, strat)); await ev(`(()=>{ declare('de', 'fr'); for(const q of owned('fr').slice(0, 60)) capture(q, 'de'); G.kill['de>fr'] = 30; surrender('fr'); resolveCard('conf'); renderAll(); })()`);
    const n = await ev(`document.querySelectorAll('#card [data-cpp]').length`); assert.ok(n >= 3 && n < 25, 'een handvol knoppen in plaats van zestig: ' + n); assert.equal(await ev('UI.conf.sel.size'), 60);
    await page.click('#card [data-cpp="land"]'); const stad = await ev('[...UI.conf.sel].map(p => starOf(p))'); assert.ok(stad.length === n - 1 && stad.every(s => s > 1), 'alleen de steden nog'); await page.click('#card [data-cpp="land"]'); assert.equal(await ev('UI.conf.sel.size'), 60);
    await page.click('#card [data-c="sign"]'); assert.deepEqual(await ev(`[atWar('de', 'fr'), owned('de').length]`), [false, 122]);
  }
  assert.deepEqual(errors, []);
});
