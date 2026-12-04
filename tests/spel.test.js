// Vesting Europa: browsertests. Draaien: npm test (of node --test tests/). Elke test opent de echte pagina, met CSP.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { open, play, waitFor } = require('./helpers');

test('de pagina laadt zonder fouten, met eigen lettertypes en zonder verzoeken naar andere sites', async t => {
  const { page, errors, ev } = await open(t);
  const other = []; page.on('request', r => { if (!r.url().startsWith('http://127.0.0.1')) other.push(r.url()); });
  await page.waitForTimeout(800);
  assert.equal(await ev('PIDS.length > 200'), true);
  assert.equal(await ev('document.fonts.check("16px Oswald")'), true);
  assert.match(await page.textContent('#menu'), /geen advertenties/i);
  assert.deepEqual(other, []);
  assert.deepEqual(errors, []);
});

for (const [naam, easy, strat] of [['Eenvoudig', true, false], ['Volledig', false, false], ['Strategisch', false, true]]) {
  test(`speelstijl ${naam}: 200 dagen met een oorlog, zonder fouten`, async t => {
    const { errors, ev } = await open(t);
    await ev(`(()=>{ SET.easy = ${easy}; SET.strat = ${strat}; newGame('de', 1); onGameLoaded(); nat('de').auto = true; declare('de', 'pl'); return G.day; })()`);
    assert.equal(await play(ev, 200), 200);
    assert.ok(await ev("owned('de').length") > 16, 'Duitsland wint terrein tegen Polen');
    if (strat) assert.ok(await ev('G.armies.length >= 1 && G.fleets.length >= 1 && !!G.res && !!G.infra'));
    await ev('renderAll()');
    assert.deepEqual(errors, []);
  });
}

test('start in 1939: Oostenrijk en Tsjechië horen bij Duitsland, Albanië bij Italië', async t => {
  const { errors, ev } = await open(t);
  const r = await ev(`(()=>{ newGame('fr', 1, null, 1939); onGameLoaded(); return {y:G.year, at:G.ctrl[CN.at.cap], cz:G.ctrl[CN.cz.cap], al:G.ctrl[CN.al.cap], atAlive:alive('at')}; })()`);
  assert.deepEqual(r, { y: 1939, at: 'de', cz: 'de', al: 'it', atAlive: false });
  await play(ev, 60);
  assert.deepEqual(errors, []);
});

test('eigen spel: groot voordeel telt niet voor records', async t => {
  const { ev } = await open(t);
  const r = await ev(`(()=>{ newGame('nl', 1, {help:1, ai:-1}); return {assisted:G.assisted, mePp:D().mePp > DIFF[1].mePp, aiPp:D().pp < DIFF[1].pp}; })()`);
  assert.deepEqual(r, { assisted: true, mePp: true, aiPp: true });
});

test('een spel als bestand bewaren en weer laden', async t => {
  const { page, errors, ev } = await open(t, { acceptDownloads: true });
  await ev(`(()=>{ newGame('it', 1); onGameLoaded(); })()`);
  await play(ev, 30);
  const [dl] = await Promise.all([page.waitForEvent('download'), ev('exportGame()')]);
  const file = await dl.path();
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(data.app, 'vesting-europa');
  await ev(`(()=>{ G = null; UI.menuPage = 'main'; renderAll(); })()`);
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.locator('[data-m="file"]').click()]);
  await fc.setFiles(file);
  await waitFor(page, 'G && G.player === "it"');
  assert.equal(await ev('G.day'), 30);
  assert.deepEqual(errors, []);
});

test('een geladen spelbestand kan geen HTML in de pagina brengen', async t => {
  const { ev } = await open(t);
  const r = await ev(`(()=>{ newGame('nl', 1); const s = {map:'europe', G:JSON.parse(JSON.stringify(G))}; s.G.log = [{d:1, k:'', t:'all', m:'<img src=x onerror=alert(1)>'}]; s.G.__proto__x = 1; return validSave(s) && !JSON.stringify(s.G.log).includes('<'); })()`);
  assert.equal(r, true);
});

test('een duidelijke melding als de kaart niet geladen kan worden', async t => {
  const { ev } = await open(t);
  const msg = await ev(`fetchMap('bestaat-niet.json').then(() => 'geen fout', e => e.message)`);
  assert.match(msg, /staat niet op de server/);
});

test('Rusland, Turkije en Cyprus staan op de Europakaart, met buren en een oversteek naar Cyprus', async t => {
  const { errors, ev } = await open(t);
  const r = await ev(`({ru:CPROV.ru.length, tr:CPROV.tr.length, cy:CPROV.cy.length, krim:P[PIDS.find(p => P[p].n === 'Krim')].c, ruFi:ADJ[PIDS.find(p => P[p].n === 'Karelië')].some(q => P[q].c === 'fi'), trBg:CPROV.tr.some(p => ADJ[p].some(q => P[q].c === 'bg')), cyZee:SEA.has(ek(CPROV.cy[0], ADJ[CPROV.cy[0]][0]))})`);
  assert.deepEqual(r, { ru: 21, tr: 16, cy: 1, krim: 'ua', ruFi: true, trBg: true, cyZee: true });
  await ev(`(()=>{ newGame('ru', 1); onGameLoaded(); nat('ru').auto = true; declare('ru', 'ua'); })()`);
  await play(ev, 120);
  assert.deepEqual(errors, []);
});

test('telefoon: het spel start en de balk onderaan past', async t => {
  const { page, errors, ev } = await open(t, { viewport: { width: 390, height: 844 }, mobile: true });
  await ev(`(()=>{ newGame('es', 1); onGameLoaded(); })()`);
  await page.waitForTimeout(500);
  const w = await ev("document.documentElement.scrollWidth");
  assert.ok(w <= 390, 'geen horizontale scroll');
  assert.deepEqual(errors, []);
});
