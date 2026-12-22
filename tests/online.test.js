// Samen spelen: het doorgeefluik (Node en PHP) en twee spelers in twee browsers. De PHP-proeven worden overgeslagen als php ontbreekt.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { open, waitFor } = require('./helpers');
const { maakServer } = require('../tools/server.js');

const WORTEL = path.join(__dirname, '..');
const PHP = spawnSync('php', ['-v']).status === 0;
const wacht = ms => new Promise(r => setTimeout(r, ms));
// start het spel met doorgeefluik en geeft het adres; ruimt na de test alles op
async function start(t, soort) {
  if (soort === 'node') { const s = maakServer(); await new Promise(r => s.listen(0, '127.0.0.1', r)); t.after(() => { s.close(); s.closeAllConnections(); }); return 'http://127.0.0.1:' + s.address().port + '/'; }
  const poort = await new Promise(r => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); }), map = fs.mkdtempSync(path.join(os.tmpdir(), 've-test-'));
  const p = spawn('php', ['-d', 'display_errors=1', '-S', '127.0.0.1:' + poort, '-t', WORTEL], { env: { ...process.env, VE_ONLINE_MAP: map }, stdio: 'ignore' });
  t.after(() => { p.kill('SIGKILL'); fs.rmSync(map, { recursive: true, force: true }); });
  const url = 'http://127.0.0.1:' + poort + '/';
  for (let i = 0; i < 60; i++) { try { await fetch(url + 'robots.txt'); break; } catch (e) { await wacht(50); } }
  return url;
}

for (const soort of ['node', 'php']) {
  test(`doorgeefluik (${soort}): kamer maken, meedoen, berichten doorgeven en grenzen`, { skip: soort === 'php' && !PHP }, async t => {
    const url = await start(t, soort) + 'online/relay.php';
    const vraag = async (o, h) => { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: typeof o === 'string' ? o : JSON.stringify(o) }); return { http: r.status, ...await r.json() }; };
    assert.equal((await vraag({ a: 'hoi' })).ok, 1);
    assert.equal((await fetch(url)).status, 405);                                      // alleen POST
    assert.equal((await vraag('x', { 'Content-Type': 'text/plain' })).http, 415);       // geen formulieren van andere sites
    assert.equal((await vraag('{')).http, 400);
    const h = await vraag({ a: 'maak', nm: 'Anna <b>' }), g = await vraag({ a: 'mee', code: h.code, nm: 'Bram' });
    assert.match(h.code, /^[A-HJ-NP-Z2-9]{6}$/); assert.deepEqual([h.id, g.id], [1, 2]);
    assert.equal((await vraag({ a: 'mee', code: '../../a' })).why, 'weg');
    const H = { a: 'sync', code: h.code, tok: h.tok }, G = { a: 'sync', code: h.code, tok: g.tok };
    assert.equal((await vraag({ ...G, tok: 'fout' })).why, 'weg');                      // zonder juiste sleutel geen toegang
    let r = await vraag({ ...H, s: { p: 'x' }, o: [[1, 'een'], [2, 'twee “é”']], n: {} });
    assert.equal(r.l, 2); assert.deepEqual(r.p.map(x => x[1]), ['Anna b', 'Bram']);     // geen HTML in namen
    r = await vraag({ ...G, s: { r: 0 }, n: 0, o: [[1, 'bevel']] });
    assert.deepEqual(r.i, [[1, 1, 'een'], [1, 2, 'twee “é”']]); assert.deepEqual(r.p[0][3], { p: 'x' });
    r = await vraag({ ...G, s: { r: 2 }, n: 2, o: [[1, 'dubbel'], [2, 'b']] }); assert.deepEqual(r.i, []);
    r = await vraag({ ...H, n: { 2: 0 }, d: 3 }); assert.deepEqual(r.i, [[2, 1, 'bevel'], [2, 2, 'b']]);   // niets dubbel
    r = await vraag({ ...G, n: 0 }); assert.deepEqual(r.i, []);                         // de gastheer heeft 1 en 2 weggegooid
    assert.equal((await vraag({ ...G, n: 2, o: [[3, 'b'.repeat(300000)]] })).why, 'groot');
    await vraag({ a: 'mee', code: h.code }); await vraag({ a: 'mee', code: h.code }); assert.equal((await vraag({ a: 'mee', code: h.code })).why, 'vol');
    assert.equal((await vraag({ a: 'weg', code: h.code, tok: h.tok, i: 3 })).ok, 1);     // de gastheer mag iemand verwijderen
    assert.equal((await vraag({ a: 'weg', code: h.code, tok: h.tok })).ok, 1); assert.equal((await vraag(G)).why, 'dicht');
  });
}

// de hele spelstand van twee spelers vergelijken; wat alleen voor het oog is of net iets verser wordt uitgerekend telt niet mee
const STAND = `(()=>{ const g = netCopy(G), f = o => { if(!o || typeof o !== 'object') return o; if(Array.isArray(o)) return o.map(f); const r = {}; for(const k of Object.keys(o).sort()) r[k] = f(o[k]); return r; };
  delete g.fs; delete g.rel; delete g.frac; for(const u of g.units){ delete u.prog; delete u.ent; } for(const c of g.cards || []) delete c.open; const uit = {}; for(const k of Object.keys(g).sort()) uit[k] = JSON.stringify(f(g[k])); return uit; })()`;
async function gelijk(a, b, wat) {
  let v; for (let i = 0; i < 60; i++) { const [x, y] = [await a.ev(STAND), await b.ev(STAND)]; v = Object.keys({ ...x, ...y }).filter(k => x[k] !== y[k]); if (!v.length) return; await wacht(120); }
  assert.deepEqual(v, [], 'beide spelers zien hetzelfde: ' + wat);
}
for (const soort of ['node', 'php']) {
  test(`samen spelen (${soort}): meedoen met de link, bevelen van de gast, herladen en stoppen`, { skip: soort === 'php' && !PHP }, async t => {
    const url = await start(t, soort), a = await open(t, { url });
    await a.ev(`(()=>{ OL.nm = 'Anna'; ezSetMode(2); newGame('de', 1); onGameLoaded(true); G.paused = true; UI.sheet = 'ol'; renderAll(); })()`);
    await a.page.click('[data-cmd="ol:open"]'); await waitFor(a.page, 'NET.rol === "gastheer" && NET.klaar');
    const b = await open(t, soort === 'php' ? { url: url + '#samen=' + await a.ev('NET.code'), viewport: { width: 390, height: 844 }, mobile: true } : { url: url + '#samen=' + await a.ev('NET.code') });
    await b.page.fill('#olNm', 'Bram'); await b.page.click('[data-m="olmee"]'); await waitFor(b.page, 'G && NET.sh && !UI.loading', 20000);
    await gelijk(a, b, 'bij binnenkomst'); assert.equal(await b.ev('stratOn() && G.player'), 'de');
    // de gast geeft bevelen; ze zijn meteen te zien en de gastheer voert ze uit
    await b.ev(`act('oorlog', 'pl')`); await waitFor(a.page, `atWar('de', 'pl')`); await waitFor(b.page, `atWar('de', 'pl')`);
    const id = await b.ev('G.armies[0].id'); assert.equal(await b.ev(`(()=>{ cmdDo('army:${id}'); cmdProvince(CN.pl.cap); return armyBy(${id}).plan.goal; })()`), await b.ev('CN.pl.cap'));
    await waitFor(a.page, `armyBy(${id}).plan.k === 'att' && armyBy(${id}).plan.goal === CN.pl.cap`);
    const nr = await b.ev(`act('neu', G.armies[0].ids.slice(0, 2))`); await waitFor(a.page, `!!armyBy(${nr}) && armyBy(${nr}).ids.length === 2`);
    await b.ev(`(()=>{ act('rq', 'tank', ${nr}, 3); act('eco', 'bouw'); act('pauze', false); })()`); await waitFor(a.page, `!G.paused && G.eco === 'bouw' && G.rq.filter(x => x.k === 'tank').length >= 3`);
    await a.ev(`act('tempo', 4)`); await waitFor(b.page, 'G.day > 12', 20000); await b.ev(`act('pauze', true)`); await waitFor(a.page, 'G.paused'); await gelijk(a, b, 'na een oorlog van een paar weken');
    // wat niet mag, wordt geweigerd
    assert.equal(await a.ev(`netMag('plan', [1, 'att', '__proto__']) || netMag('constructor', []) || netMag('dip', ['give', 'de', null, null]) || netMag('rq', ['inf', null, 99]) || netMag('eco', ['toString'])`), false);
    if (soort === 'php') { assert.deepEqual([a.errors, b.errors], [[], []]); return; }
    // aanwijzen op de kaart, en allebei de pagina herladen
    await b.ev(`netWijsAan('att', CN.pl.cap)`); await waitFor(a.page, `NET.pings.some(x => x.k === 'att')`);
    await a.ev('autosave(true)'); await a.page.reload(); await waitFor(a.page, 'typeof MAPNAME !== "undefined" && MAPNAME === "europe" && !UI.loading && !!window.__VE'); await a.page.click('[data-m="resume"]'); await waitFor(a.page, 'G && NET.rol === "gastheer" && NET.klaar');
    await b.page.reload(); await waitFor(b.page, 'typeof NET !== "undefined" && G && NET.sh && !UI.loading', 20000); await gelijk(a, b, 'na herladen');
    // de gastheer stopt: de gast kan zelf verder
    await a.ev('toMenu()'); await waitFor(b.page, 'NET.dicht === "dicht"'); await b.page.click('[data-cmd="ol:zelf"]'); await waitFor(b.page, '!NET.rol && G && !ACTNET');
    assert.equal(await b.ev('JSON.parse(localStorage.getItem(SAVE_KEY)).G.player'), 'de'); assert.deepEqual([a.errors, b.errors], [[], []]);
  });
}

test('samen spelen: de verschillen tussen twee standen komen precies over', async t => {
  const { errors, ev } = await open(t);
  const r = await ev(`(()=>{ SET.easy = false; SET.strat = true; newGame('it', 2); onGameLoaded(true); G.paused = true; act('oorlog', 'gr');
    const vorm = o => { if(!o || typeof o !== 'object') return o; if(Array.isArray(o)) return o.map(vorm); const r = {}; for(const k of Object.keys(o).sort()) r[k] = vorm(o[k]); return r; }, tekst = o => JSON.stringify(vorm(JSON.parse(JSON.stringify(o))));
    let last = netCopy(G), ver = netSchoon(JSON.parse(JSON.stringify(last)));
    for(let i = 0; i < 90 && !G.over; i++){ while(G.cards && G.cards.length) resolveCard(G.cards[0].k === 'surr' ? 'conf' : G.cards[0].k === 'conf' ? 'sign' : 'no'); moveUnits(1); G.day++; dailyTick(); if(i % 10 === 0) ACT.neu(G.armies[0].ids.slice(0, 1)); if(i % 3) continue;
      const d = netDiff(last, G); if(!d) continue; last = netCopy(G); ver = netPatch(ver, netSchoon(JSON.parse(JSON.stringify(d)))); if(tekst(last) !== tekst(ver)) return 'verschil op dag ' + G.day; if(netDiff(last, G) !== undefined) return 'niet leeg op dag ' + G.day; }
    return 'goed'; })()`);
  assert.equal(r, 'goed');
  // alles wat binnenkomt wordt opgeschoond
  assert.equal(await ev(`JSON.stringify(netSchoon(JSON.parse('{"a":"<img src=x>","__proto__":{"x":1},"b":["\\\\"q"],"de>lu":1}')))`), '{"a":"img src=x>","b":["q"],"de>lu":1}');
  assert.deepEqual(errors, []);
});

test('samen spelen: duidelijke uitleg als de website geen doorgeefluik heeft', async t => {
  const { page, ev } = await open(t);   // de hulpserver kent alleen bestanden
  await page.click('[data-m="online"]'); await waitFor(page, 'OL.kan === false');
  assert.match(await page.textContent('#menu'), /PHP/); assert.equal(await ev('NET.rol'), null);
});
