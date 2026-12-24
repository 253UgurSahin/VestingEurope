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
// start het spel met doorgeefluik en geeft het adres; ruimt na de test alles op. t.later(ms) doet alsof het zoveel later is
async function start(t, soort) {
  if (soort === 'node') {
    const s = maakServer(), echt = Date.now; let bij = 0; await new Promise(r => s.listen(0, '127.0.0.1', r)); t.after(() => { Date.now = echt; s.close(); s.closeAllConnections(); });
    t.later = ms => { bij += ms; Date.now = () => echt() + bij; }; return 'http://127.0.0.1:' + s.address().port + '/';
  }
  const poort = await new Promise(r => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); }), map = fs.mkdtempSync(path.join(os.tmpdir(), 've-test-'));
  const p = spawn('php', ['-d', 'display_errors=1', '-S', '127.0.0.1:' + poort, '-t', WORTEL], { env: { ...process.env, VE_ONLINE_MAP: map, PHP_CLI_SERVER_WORKERS: '4' }, stdio: 'ignore', detached: true });   // vier processen, net als op een echte server
  t.after(() => { try { process.kill(-p.pid, 'SIGKILL'); } catch (e) { p.kill('SIGKILL'); } fs.rmSync(map, { recursive: true, force: true }); });
  t.later = ms => { const oud = f => { const d = new Date(fs.statSync(f).mtimeMs - ms); fs.utimesSync(f, d, d); }; for (const k of fs.readdirSync(map)) { const m = path.join(map, k); if (fs.statSync(m).isDirectory()) for (const f of fs.readdirSync(m)) oud(path.join(m, f)); oud(m); } };
  const url = 'http://127.0.0.1:' + poort + '/';
  for (let i = 0; i < 60; i++) { try { await fetch(url + 'robots.txt'); break; } catch (e) { await wacht(50); } }
  return url;
}

const vraagAan = url => async (o, h) => { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: typeof o === 'string' ? o : JSON.stringify(o) }); return { http: r.status, ...await r.json() }; };
for (const soort of ['node', 'php']) {
  test(`doorgeefluik (${soort}): kamer maken, meedoen, berichten doorgeven`, { skip: soort === 'php' && !PHP }, async t => {
    const url = await start(t, soort) + 'online/relay.php', vraag = vraagAan(url);
    assert.equal((await vraag({ a: 'hoi' })).ok, 1);
    assert.equal((await fetch(url)).status, 405);                                      // alleen POST
    assert.equal((await vraag('x', { 'Content-Type': 'text/plain' })).http, 415);       // geen formulieren van andere sites
    assert.equal((await vraag('{')).http, 400);
    const h = await vraag({ a: 'maak', nm: 'Anna <b>' }), g = await vraag({ a: 'mee', code: h.code.toLowerCase(), nm: 'Bram' });
    assert.match(h.code, /^[A-HJ-NP-Z2-9]{6}$/); assert.deepEqual([h.id, g.id], [1, 2]); assert.equal(g.kamer, h.kamer);
    for (const code of ['../../a', 'ZZZZZZ', null, h.kamer]) assert.equal((await vraag({ a: 'mee', code })).why, 'weg');
    const H = { a: 'sync', kamer: h.kamer, tok: h.tok }, G = { a: 'sync', kamer: h.kamer, tok: g.tok };
    for (const fout of [{ tok: 'fout' }, { tok: null }, { kamer: 'k' + '0'.repeat(32) }, { kamer: '../../etc' }, { kamer: h.code }]) assert.equal((await vraag({ ...G, ...fout })).why, 'weg');   // zonder juiste sleutel geen toegang
    let r = await vraag({ ...H, s: { p: 'x' }, o: [[1, 'een'], [2, 'twee “é”']], n: {} });
    assert.equal(r.l, 2); assert.deepEqual(r.p.map(x => x[1]), ['Anna b', 'Bram']);     // geen HTML in namen
    r = await vraag({ ...G, s: { r: 0 }, n: 0, o: [[1, 'bevel']] });
    assert.deepEqual(r.i, [[1, 1, 'een'], [1, 2, 'twee “é”']]); assert.deepEqual(r.p[0][3], { p: 'x' });
    r = await vraag({ ...G, s: { r: 2 }, n: 2, o: [[1, 'dubbel'], [2, 'b']] }); assert.deepEqual(r.i, []);
    r = await vraag({ ...H, n: { 2: 0 }, d: 3 }); assert.deepEqual(r.i, [[2, 1, 'bevel'], [2, 2, 'b']]);   // niets dubbel
    r = await vraag({ ...G, n: 0 }); assert.deepEqual(r.i, []);                         // de gastheer heeft 1 en 2 weggegooid
    r = await vraag({ ...H, o: [[9, 'sprong']], n: { 2: 2 } }); r = await vraag({ ...G, n: 2 }); assert.deepEqual(r.i, [[1, 9, 'sprong']]);   // een gat mag: een nieuwe reeks
    // iemand wegsturen: de sleutel en de oude code werken niet meer, de anderen spelen door en met de nieuwe code kan iemand anders erbij
    const c = await vraag({ a: 'mee', code: h.code }), d = await vraag({ a: 'mee', code: h.code }); assert.equal((await vraag({ a: 'mee', code: h.code })).why, 'vol');
    assert.equal((await vraag({ a: 'weg', kamer: h.kamer, tok: g.tok, i: 3 })).ok, 1); assert.equal((await vraag({ ...G, tok: g.tok })).why, 'weg');   // een gast kan alleen zelf weggaan
    r = await vraag({ a: 'weg', kamer: h.kamer, tok: h.tok, i: 3 }); assert.match(r.code, /^[A-HJ-NP-Z2-9]{6}$/); assert.notEqual(r.code, h.code);
    assert.equal((await vraag({ ...G, tok: c.tok })).why, 'weg'); assert.equal((await vraag({ ...G, tok: d.tok, n: 9 })).ok, 1);
    assert.equal((await vraag({ a: 'mee', code: h.code })).why, 'weg'); assert.equal((await vraag({ a: 'mee', code: r.code, nm: 'Eva' })).id, 5);
    assert.deepEqual((await vraag({ ...H, n: {} })).p.map(x => x[0]), [1, 4, 5]);
    // de gastheer stopt: de gasten horen dat nog even, daarna is de kamer echt weg
    assert.equal((await vraag({ a: 'weg', kamer: h.kamer, tok: h.tok })).ok, 1); assert.equal((await vraag({ ...G, tok: d.tok })).why, 'dicht'); assert.equal((await vraag({ a: 'mee', code: r.code })).why, 'dicht');
    t.later(6 * 60e3); await vraag({ a: 'maak' }); assert.equal((await vraag({ ...G, tok: d.tok })).why, 'weg'); assert.equal((await vraag({ a: 'mee', code: r.code })).why, 'weg');
  });

  test(`doorgeefluik (${soort}): grenzen, zodat niemand de website kan platleggen`, { skip: soort === 'php' && !PHP }, async t => {
    const vraag = vraagAan(await start(t, soort) + 'online/relay.php'), h = await vraag({ a: 'maak' }), g = await vraag({ a: 'mee', code: h.code });
    const H = { a: 'sync', kamer: h.kamer, tok: h.tok, n: {} }, G = { a: 'sync', kamer: h.kamer, tok: g.tok, n: 0 }, lees = async () => (await vraag({ ...H, n: { 2: 0 } })).i.map(x => [x[1], x[2].length]);
    // eerst alles nakijken: van een afgekeurde aanvraag blijft niets liggen
    for (const o of [[[1, 'a'.repeat(200000)], 0], [[1, 'a'], [2, 5]], [[1, 'a'], [1.5, 'b']], [[1, 'a'], ['2', 'b']]]) assert.equal((await vraag({ ...G, o })).why, 'bericht');
    assert.equal((await vraag({ ...G, o: [[1, 'a'.repeat(200000)], [2, 'b'.repeat(200000)]] })).why, 'groot'); assert.deepEqual(await lees(), []);
    assert.equal((await vraag({ ...G, o: Array.from({ length: 201 }, (_, i) => [i + 1, '']) })).why, 'groot');   // te veel in één keer, ook als ze leeg zijn
    assert.equal((await vraag({ ...H, o: [[1, 'c'.repeat(1700000)]] })).http, 413);
    // reusachtige nummers: geweigerd, en als "gelezen tot" onschadelijk
    for (const n of [1e9 + 1, 9007199254740992, 1e300]) assert.equal((await vraag({ ...G, o: [[n, 'x']] })).why, 'bericht'); assert.equal((await vraag(JSON.stringify({ ...G, o: 0 }).replace('"o":0', '"o":[[9223372036854775807,"x"]]'))).why, 'bericht');
    for (const n of [9007199254740992, -5, 'a', null, [1], { 2: 9e15 }]) for (const X of [G, H]) assert.equal((await vraag({ ...X, n, d: n })).ok, 1);
    // hooguit 400 berichten die blijven liggen; wat de ander heeft gelezen telt niet meer mee
    assert.equal((await vraag({ ...G, o: Array.from({ length: 200 }, (_, i) => [i + 1, 'x']) })).l, 200); assert.equal((await vraag({ ...G, o: Array.from({ length: 200 }, (_, i) => [i + 201, 'x']) })).l, 400);
    assert.equal((await vraag({ ...G, o: [[401, 'x']] })).why, 'groot'); assert.equal((await lees()).length, 400); assert.equal((await vraag({ ...G, d: 300, o: [[401, 'x']] })).l, 401); assert.equal((await lees()).length, 102);
    // twee aanvragen tegelijk van dezelfde speler: een bevestigd bericht raakt nooit kwijt
    let l = 401; for (let i = 0; i < 25; i++) { const r = await Promise.all([vraag({ ...G, d: l, o: [[l + 1, 'x']] }), vraag({ ...G, d: l, o: [[l + 1, 'x'], [l + 2, 'y']] })]); assert.ok(r.every(x => x.ok)); l += 2; assert.deepEqual((await vraag({ ...H, n: { 2: l - 2 } })).i.map(x => x[1]), [l - 1, l]); }
    // opruimen: een kamer waar nooit iemand bij kwam na een kwartier, een kamer met gasten na drie uur
    const leeg = await vraag({ a: 'maak' }); t.later(20 * 60e3); await vraag({ a: 'maak' });
    assert.equal((await vraag({ a: 'mee', code: leeg.code })).why, 'weg'); assert.equal((await vraag(G)).ok, 1); t.later(4 * 3600e3); await vraag({ a: 'maak' }); assert.equal((await vraag(G)).why, 'weg');
    // alles bezet: stille kamers zonder gasten maken plaats, kamers waar gespeeld wordt niet
    const k = []; for (let i = 0; i < 100; i++) k.push(await vraag({ a: 'maak' })); assert.equal(k.filter(x => x.ok).length, 99); assert.equal(k[99].why, 'druk');   // die van hierboven telt mee
    await vraag({ a: 'mee', code: k[0].code }); t.later(3 * 60e3); assert.equal((await vraag({ a: 'maak' })).ok, 1); assert.equal((await vraag({ a: 'sync', kamer: k[0].kamer, tok: k[0].tok })).ok, 1);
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
    assert.ok(await b.ev(`(UI.army = act('neu', G.armies[0].ids.slice(0, 2))) > 1e6 && legNr(armyBy(UI.army)) < 13`));   // een voorlopig nummer, tot de gastheer het echte geeft
    await waitFor(b.page, 'UI.army && UI.army < 1e6 && !NET.uit.length'); const nr = await b.ev('UI.army'); assert.equal(await a.ev(`armyBy(${nr}).ids.length`), 2);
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

test('samen spelen: haperende verbindingen, herladen en twee bevelen tegelijk', async t => {
  const url = await start(t, 'node'), vraag = vraagAan(url + 'online/relay.php'), pad = '**/online/relay.php', uit = p => p.page.route(pad, r => r.abort()), aan = p => p.page.unroute(pad), a = await open(t, { url });
  await a.ev(`(()=>{ OL.nm = 'Anna'; ezSetMode(2); newGame('de', 1); onGameLoaded(true); G.paused = true; netOpen(); })()`); await waitFor(a.page, 'NET.rol === "gastheer" && NET.klaar');
  const b = await open(t, { url: url + '#samen=' + await a.ev('NET.code') }); await b.page.fill('#olNm', 'Bram'); await b.page.click('[data-m="olmee"]'); await waitFor(b.page, 'G && NET.sh && !UI.loading', 20000); await gelijk(a, b, 'bij binnenkomst');
  // allebei tegelijk een nieuw leger: een vervolgbevel van de gast komt bij zijn eigen leger, niet bij dat van de gastheer
  await uit(b); const ids = await b.ev(`(()=>{ const ids = G.armies[0].ids.slice(0, 2); UI.army = act('neu', ids); act('plan', UI.army, 'def', CN.de.cap); act('rq', 'tank', UI.army, 1); return ids; })()`), van = await a.ev(`act('neu', G.armies[1].ids.slice(0, 3))`);
  await aan(b); await waitFor(b.page, '!NET.uit.length && UI.army < 1e6'); const nr = await b.ev('UI.army'); assert.notEqual(nr, van);
  assert.deepEqual(await a.ev(`(()=>{ const x = armyBy(${nr}), y = armyBy(${van}); return [x.ids, x.plan.k, x.plan.at === CN.de.cap, y.plan.k, y.ids.length, G.rq.find(r => r.k === 'tank').a]; })()`), [ids, 'def', true, 'vrij', 3, nr]); await gelijk(a, b, 'na twee nieuwe legers');
  // de gast is even weg terwijl de gastheer op pauze van alles verandert: bij terugkomst ziet hij alles (pas de klok verzetten als er echt niets meer van hem onderweg is)
  await uit(b); await waitFor(b.page, 'NET.hapert > 0'); t.later(20000); await waitFor(a.page, '!netAnder().length && !NET.last'); await a.ev(`(()=>{ act('oorlog', 'pl'); act('eco', 'wapen'); for(let i = 0; i < 6; i++){ moveUnits(1); G.day++; dailyTick(); } renderAll(); })()`); await wacht(300);
  await aan(b); await waitFor(a.page, 'netAnder().length === 1'); await gelijk(a, b, 'na een pauze van de gast');
  // de gast geeft een bevel en herlaadt terwijl de gastheer even geen verbinding heeft: het bevel komt toch aan
  await uit(a); await waitFor(a.page, 'NET.hapert > 0'); await b.ev(`act('eco', 'bouw')`); await waitFor(b.page, 'NET.uit.length && NET.l >= NET.seq'); await b.page.reload(); await waitFor(b.page, 'typeof NET !== "undefined" && NET.rol === "gast" && NET.klaar'); await wacht(600);
  await aan(a); await waitFor(a.page, `G.eco === 'bouw'`); await waitFor(b.page, 'G && NET.sh && !UI.loading', 20000); await gelijk(a, b, 'na herladen van de gast');
  // de gast geeft een bevel en is meteen weg; de gastheer herlaadt de pagina: het bevel wordt niet nog eens uitgevoerd
  let weg = false; await b.page.route(pad, r => { if (weg) return r.abort(); if (/"art/.test(r.request().postData().replace(/\\/g, ''))) weg = true; return r.continue(); });
  const n0 = await a.ev(`G.rq.filter(x => x.k === 'art').length`); await b.ev(`act('rq', 'art', null, 2)`); await waitFor(a.page, `G.rq.filter(x => x.k === 'art').length === ${n0 + 2}`); await wacht(300);
  await a.ev('autosave(true)'); await a.page.reload(); await waitFor(a.page, 'typeof MAPNAME !== "undefined" && MAPNAME === "europe" && !UI.loading && !!window.__VE'); await a.page.click('[data-m="resume"]'); await waitFor(a.page, 'G && NET.rol === "gastheer" && NET.klaar'); await wacht(900);
  assert.equal(await a.ev(`G.rq.filter(x => x.k === 'art').length`), n0 + 2);
  // honderd bevelen in één keer: de gastheer voert ze in porties uit en tekent maar een paar keer; meer dan twaalf legers komen er nooit
  const g = await b.ev('({kamer:NET.kamer, tok:NET.tok, l:NET.seq})'); await a.ev(`(()=>{ window.__n = 0; const r = renderAll; renderAll = () => { __n++; r(); }; })()`);
  assert.equal((await vraag({ a: 'sync', kamer: g.kamer, tok: g.tok, s: { r: 0, q: 1 }, n: 0, o: Array.from({ length: 100 }, (_, i) => [g.l + 1 + i, 'aj' + JSON.stringify(['neu', []])]) })).ok, 1);
  await waitFor(a.page, `NET.van[2] >= ${g.l + 100}`); assert.ok(await a.ev('__n') < 12, 'hooguit een paar keer tekenen: ' + await a.ev('__n')); assert.equal(await a.ev('G.armies.length'), await a.ev('LEGERS_MAX'));
  // onzin wordt geweigerd of rechtgezet
  assert.deepEqual(await a.ev(`[['bunker'], ['rocket', null], ['sabot', 'nergens'], ['blitz'], ['bunker', CN.de.cap]].map(v => netMag('spec', v))`), [false, false, false, true, true]);
  assert.deepEqual(await b.ev(`(async () => { const f = await netUitpak('fj' + JSON.stringify({d:{armies:{_i:{[G.armies[0].id]:{gen:{sk:[3e7]}}}}, speed:[99], frac:['x']}})); NET.sh = netPatch(NET.sh, f.d); netToon(new Set(Object.keys(f.d))); return [G.armies[0].gen.sk, G.speed, G.frac]; })()`), [5, 4, 0]);
  assert.deepEqual([...a.errors, ...b.errors].filter(x => !/ERR_FAILED|online:|Failed to load/.test(x)), []);
});

test('samen spelen: iemand wegsturen geeft een nieuwe code', async t => {
  const url = await start(t, 'node'), a = await open(t, { url }); await a.ev(`(()=>{ ezSetMode(2); newGame('nl', 1); onGameLoaded(true); G.paused = true; UI.sheet = 'ol'; renderAll(); netOpen(); })()`); await waitFor(a.page, 'NET.rol === "gastheer" && NET.klaar');
  const code = await a.ev('NET.code'), mee = async nm => { const p = await open(t, { url: url + '#samen=' + code }); await p.page.fill('#olNm', nm); await p.page.click('[data-m="olmee"]'); await waitFor(p.page, 'G && NET.sh && !UI.loading', 20000); return p; }, b = await mee('Bram'), c = await mee('Cleo');
  await waitFor(a.page, 'NET.pl.length === 3'); await a.page.click('[data-cmd="ol:eruit:2"]'); await waitFor(b.page, 'NET.dicht === "weg"'); await waitFor(a.page, `NET.code !== '${code}'`); await waitFor(c.page, `NET.code === '${await a.ev('NET.code')}'`);
  assert.match((await a.page.textContent('.olc b')).replace(' ', ''), new RegExp(await a.ev('NET.code'))); await b.page.click('[data-cmd="ol:menu"]'); await b.ev(`netMee('${code}')`); assert.match(await b.ev('OL.fout'), /bestaat niet/);
  await c.ev(`act('eco', 'bouw')`); await waitFor(a.page, `G.eco === 'bouw'`); await gelijk(a, c, 'de derde speelt gewoon door'); assert.deepEqual([a.errors, b.errors, c.errors], [[], [], []]);
});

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
