// De vloot: zeegebieden, zeegevechten, blokkade, landingen, de generaal ter zee en de bediening op de kaart.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { open, startGame, SAVE_KEY } = require('./helpers.js');

// hulp in de pagina: een lege zee, en schepen neerzetten
const INIT = () => {
  window.vloot = (c, z, o) => { for (const t in o) for (let i = 0; i < o[t]; i++) spawnShip(c, t, z); seaTouch(); computeSupply(true); };
  window.zaad = seed => { let s = seed; Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
};
const zonePoint = (page, z) => page.evaluate(z => { const [x, y] = toScreen(ZONES[z].x, ZONES[z].y), r = document.getElementById('stage').getBoundingClientRect(); return [r.left + x, r.top + y]; }, z);
// het kaartbeeld op twee zeeën zetten en het tekenen afwachten
const look = async (page, z, k) => { await page.evaluate(([z, k]) => { clearToasts(); tweenView(ZONES[z].x, ZONES[z].y - (z === 'noordzee' ? 90 : 0), k, true); UI.sheet = null; UI.intro = 0; G.cards = []; G.fsHide = 1; baseDirty = overDirty = true; renderAll(); }, [z, k]); await page.waitForTimeout(300); };

test('elk kustland begint met een vloot, een land zonder kust niet', async t => {
  const { page, errors } = await open(t);
  await startGame(page, 'gb');
  const r = await page.evaluate(() => ({
    over: Object.keys(G.nations).filter(c => seaCount(c) > seaCap(c)), landlocked: Object.keys(G.nations).filter(c => !owned(c).some(p => COAST[p])).map(c => [seaCount(c), seaCap(c)]),
    gb: seaCount('gb'), cap: seaCap('gb'), zones: Object.keys(ZONES).length, bad: G.sea.filter(w => !ZONES[w.z] || !ownCoast(w.c, w.z).length).length,
    lanes: PIDS.filter(p => COAST[p]).every(p => COAST[p].every(z => HAV[p][z] && HAV[p][z].length)), peace: Object.keys(ZONES).every(z => seaSt('gb', z) === '')
  }));
  assert.deepEqual(r.over, []); assert.ok(r.landlocked.length >= 3 && r.landlocked.every(x => x[0] === 0 && x[1] === 0));
  assert.ok(r.gb >= 3 && r.cap > r.gb, 'gb ' + r.gb + '/' + r.cap); assert.equal(r.zones, 11); assert.equal(r.bad, 0); assert.ok(r.lanes, 'elke kustprovincie heeft een haven'); assert.ok(r.peace, 'in vrede beheerst niemand de zee');
  assert.deepEqual(errors, []);
});

test('de zee beheersen: oversteken, blokkade, landingsstraf en beschietingen', async t => {
  const { page, errors } = await open(t, { init: INIT });
  await startGame(page, 'gb');
  const r = await page.evaluate(() => {
    G.sea = []; declare('gb', 'fr'); const out = {};
    const [a, b] = [...SEA].map(k => k.split('|')).map(([x, y]) => G.ctrl[x] === 'gb' ? [x, y] : [y, x]).find(([x, y]) => G.ctrl[x] === 'gb' && G.ctrl[y] === 'fr'), z = SROUTE[ek(a, b)][0];
    const u = G.units.find(u => u.c === 'gb' && u.t === 'inf'); u.loc = a; buildIdx();
    const snap = () => ({ st: seaSt('gb', z), fr: seaSt('fr', z), over: crossOk('gb', a, b), mul: +seaMul(u, a, b).toFixed(2), blok: +blockade(b).toFixed(3), bom: +shore('gb', b).toFixed(2), haven: portW(a, 'gb') });
    out.leeg = snap();
    vloot('gb', z, { bb: 2 }); out.wij = snap();
    vloot('fr', z, { bb: 2 }); out.gelijk = snap();
    vloot('fr', z, { bb: 3 }); out.zij = snap();
    // een onderweg zijnde divisie stopt als de vijand de zee beheerst
    u.path = [b]; u.prog = 50; u.att = null; moveUnits(.01); out.gestopt = [u.loc === a, u.path.length];
    u.att = b; battles(); out.aanval = u.att;
    for (const w of G.sea) if (w.c === 'fr') w.port = true; seaTouch(); out.haven = snap().st;   // schepen in de haven tellen niet mee
    G.sea = []; vloot('fr', z, { sub: 4 }); vloot('gb', z, { bb: 3 }); out.subs = +blockade(a).toFixed(3); out.substaat = seaSt('gb', z);
    return out;
  });
  assert.deepEqual([r.leeg.st, r.leeg.over, r.leeg.mul, r.leeg.blok], ['', true, 0.6, 0], 'zonder schepen geldt alles als voorheen');
  assert.equal(r.wij.st, 'me'); assert.equal(r.wij.fr, 'foe'); assert.equal(r.wij.mul, 0.8, 'met zeemacht halveert de landingsstraf'); assert.equal(r.wij.blok, 0.25); assert.equal(r.wij.bom, 0.2); assert.equal(r.wij.haven, true);
  assert.equal(r.gelijk.st, 'mix'); assert.equal(r.gelijk.over, true); assert.equal(r.gelijk.mul, 0.6); assert.equal(r.gelijk.blok, 0);
  assert.equal(r.zij.st, 'foe'); assert.equal(r.zij.over, false); assert.equal(r.zij.bom, 0, 'geen beschieting als de vijand de zee beheerst'); assert.equal(r.zij.haven, false);
  assert.deepEqual(r.gestopt, [true, 0]); assert.equal(r.aanval, null); assert.equal(r.haven, 'me');
  assert.equal(r.substaat, 'me'); assert.equal(r.subs, 0.125, 'onderzeeboten blokkeren op halve kracht zonder zeemacht');
  assert.deepEqual(errors, []);
});

test('landen kan op elke vijandelijke kust aan een zee die je beheerst, met aanvoer', async t => {
  const { page, errors } = await open(t, { init: INIT });
  await startGame(page, 'gb');
  const r = await page.evaluate(() => {
    zaad(3); G.sea = []; declare('gb', 'de'); const out = {};
    const a = ZC.noordzee.find(p => G.ctrl[p] === 'gb' && SUP[p] !== 0), b = ZC.noordzee.find(p => G.ctrl[p] === 'de' && !ADJ[a].includes(p));
    const u = G.units.find(u => u.c === 'gb' && u.t === 'inf'); u.loc = a; u.path = []; G.units = G.units.filter(x => x.c !== 'de'); buildIdx();
    out.zonder = [findPath('gb', a, b, true), landLink('gb', a, b)];
    vloot('gb', 'noordzee', { bb: 2, dd: 2 }); out.link = landLink('gb', a, b); out.pad = findPath('gb', a, b, true);
    UI.sel = new Set([u.id]); orderMove(b); nat('gb').auto = false; out.bevel = u.path.length;
    for (let i = 0; i < 20 && G.ctrl[b] !== 'gb'; i++) { G.cards = []; advance(1); }
    out.geland = [G.ctrl[b], u.loc === b]; computeSupply(true); out.aanvoer = SUP[b];
    G.sea = []; vloot('de', 'noordzee', { bb: 4 }); out.afgesneden = SUP[b];
    return out;
  });
  assert.deepEqual(r.zonder, [null, null], 'zonder vloot is er geen weg naar Duitsland'); assert.equal(r.link, 'noordzee'); assert.ok(r.pad.length >= 1 && r.bevel >= 1);
  assert.deepEqual(r.geland, ['gb', true]); assert.notEqual(r.aanvoer, 0, 'de vloot brengt aanvoer'); assert.equal(r.afgesneden, 0, 'een vijandelijke vloot snijdt de aanvoer af');
  assert.deepEqual(errors, []);
});

test('zeegevechten: steen, papier, schaar, en herstel in de haven', async t => {
  const { page, errors } = await open(t, { init: INIT });
  await startGame(page, 'gb');
  const r = await page.evaluate(() => {
    zaad(5); declare('gb', 'de'); const duel = (x, nx, y, ny) => { G.sea = []; vloot('gb', 'noordzee', { [x]: nx }); vloot('de', 'noordzee', { [y]: ny }); for (let i = 0; i < 200 && seaCount('gb') && seaCount('de'); i++) seaTick(); return seaCount('gb') > 0 ? x : y; };
    const out = { duels: [duel('sub', 3, 'bb', 1), duel('dd', 2, 'sub', 3), duel('bb', 1, 'dd', 2)] };   // ongeveer even duur
    G.sea = []; vloot('gb', 'noordzee', { dd: 2 }); const [a, b] = G.sea; a.hp = b.hp = 40; a.port = true; for (let i = 0; i < 6; i++) seaTick(); out.herstel = [a.hp, b.hp];
    a.port = b.port = false; sail(a, 'oostzee'); const days = []; for (let i = 1; i <= 6; i++) { seaTick(); if (a.z === 'oostzee' && !days.length) days.push(i); } out.varen = days[0];
    sail(b, 'kanaal', true); for (let i = 0; i < 6; i++) seaTick(); out.haven = [b.z, b.port]; out.zwart = sail(b, 'zwartezee');
    return out;
  });
  assert.deepEqual(r.duels, ['sub', 'dd', 'bb']); assert.deepEqual(r.herstel, [70, 55]); assert.equal(r.varen, 3); assert.deepEqual(r.haven, ['kanaal', true]); assert.equal(r.zwart, false, 'naar de Zwarte Zee is geen route');
  assert.deepEqual(errors, []);
});

test('de generaal bouwt en stuurt een vloot, en Italië landt in Griekenland', async t => {
  const { page, errors } = await open(t, { init: INIT });
  await startGame(page, 'it');
  const r = await page.evaluate(() => {
    zaad(7919); newGame('it', 1); G.paused = true; nat('it').auto = true; warsChanged();
    for (let i = 0; i < 60; i++) { G.cards = []; advance(1); } declare('it', 'gr'); const n0 = owned('it').length, w0 = seaCount('it');
    let ctl = 0; for (let i = 0; i < 150; i++) { G.cards = []; advance(1); if (seaSt('it', 'egeisch') === 'me') ctl++; }
    const g = buildGoals('it'); return { n0, n1: owned('it').length, gr: owned('gr').length, ctl, w0, goal: g.seaN, sum: g.sea.bb + g.sea.dd + g.sea.sub, html: goalsH('it'), orders: genOrdersH('it') };
  });
  assert.ok(r.w0 >= 3); assert.equal(r.goal, r.sum); assert.ok(r.ctl > 30, 'de generaal wint de Egeïsche Zee (' + r.ctl + ' dagen)'); assert.ok(r.n1 > r.n0, 'geland: van ' + r.n0 + ' naar ' + r.n1 + ' provincies');
  assert.match(r.html, /schepen/); assert.match(r.orders, /Vloot/);
  assert.deepEqual(errors, []);
});

test('oude spellen laden zonder vloot, foute schepen vallen af en landingen blijven staan', async t => {
  const first = await open(t, { init: INIT });
  await startGame(first.page, 'gb');
  const mk = kind => first.page.evaluate(kind => {
    newGame('gb', 1); G.paused = true; nat('gb').auto = false;
    if (kind === 'nieuw') { G.sea = []; declare('gb', 'de'); vloot('gb', 'noordzee', { bb: 2 }); const a = ZC.noordzee.find(p => G.ctrl[p] === 'gb' && SUP[p] !== 0), b = ZC.noordzee.find(p => G.ctrl[p] === 'de' && !ADJ[a].includes(p)); const u = G.units.find(u => u.c === 'gb'); u.loc = a; u.path = [b]; }
    const g = JSON.parse(JSON.stringify(G)); if (kind === 'oud') { delete g.sea; delete g.gen; } else g.sea.push({ id: 9999, c: 'gb', t: 'dd', z: 'badkuip', hp: 50, path: [] }, { id: 9998, c: 'gb', t: 'kano', z: 'noordzee', hp: 50 }, { id: 9997, c: 'gb', t: 'dd', z: 'noordzee', hp: 50, path: ['zwartezee'] });
    return JSON.stringify({ map: 'europe', G: g });
  }, kind);
  for (const kind of ['oud', 'nieuw']) {
    const { page, errors } = await open(t, { storage: { [SAVE_KEY]: await mk(kind) } });
    await page.click('button[data-act="resume"]'); await page.waitForFunction(() => window.__VE.G);
    const r = await page.evaluate(() => { const l = G.units.filter(u => u.path.length).length; G.paused = true; const s = G.sea.map(w => w.id + ':' + w.path.length); for (let i = 0; i < 5; i++) { G.cards = []; advance(1); } return { l, n: s.length, s, sea: genCfg().sea }; });
    if (kind === 'oud') assert.equal(r.n, 0); else { assert.equal(r.n, 3); assert.ok(r.s.includes('9997:0')); assert.equal(r.l, 1, 'het landingsbevel blijft staan'); }
    assert.equal(r.sea, true); assert.deepEqual(errors, []);
  }
});

test('de vloot besturen met de muis: klikken, slepen, rechtsklikken, sneltoets en knoppen', async t => {
  const { page, errors } = await open(t, { init: INIT });
  await startGame(page, 'gb');
  await page.evaluate(() => { G.sea = []; nat('gb').auto = false; vloot('gb', 'noordzee', { bb: 1, dd: 2 }); });
  await look(page, 'noordzee', 1.0);
  const at = z => zonePoint(page, z), dest = () => page.evaluate(() => G.sea.map(w => w.path.at(-1) || w.z).join()), sel = () => page.evaluate(() => UI.selSea.size);
  let [x, y] = await at('noordzee');
  await page.mouse.click(x, y + 6); assert.equal(await sel(), 3, 'klik op de teller selecteert de vloot');
  assert.match(await page.textContent('#strip'), /3 schepen/);
  const [ox, oy] = await at('noorsezee'); await page.mouse.click(ox, oy + 20); assert.equal(await dest(), 'noorsezee,noorsezee,noorsezee');
  await page.click('#strip [data-act="sail:oostzee"]'); assert.equal(await dest(), 'oostzee,oostzee,oostzee', 'de knop met de naam van het gebied werkt ook');
  await page.click('#strip [data-act="st:bb"]'); assert.equal(await sel(), 2);
  await page.mouse.click(ox, oy + 20, { button: 'right' }); assert.equal(await dest(), 'oostzee,noorsezee,noorsezee');
  await page.click('#strip [data-act="seaport"]'); assert.equal(await page.evaluate(() => G.sea.filter(w => w.port && w.z === 'noordzee').length), 2, 'naar de haven');
  await page.keyboard.press('Escape'); assert.equal(await sel(), 0);
  await page.evaluate(() => { for (const w of G.sea) { w.path = []; w.port = false; } seaTouch(); renderAll(); }); await page.waitForTimeout(200);
  await page.mouse.click(x, y + 6); await page.mouse.move(x, y + 6); await page.mouse.down(); await page.mouse.move(x + 20, y - 40, { steps: 4 }); await page.mouse.move(ox, oy + 20, { steps: 6 }); await page.mouse.up();
  assert.equal(await dest(), 'noorsezee,noorsezee,noorsezee', 'slepen stuurt de vloot');
  await page.keyboard.press('Escape'); await page.keyboard.press('v'); assert.equal(await sel(), 3, 'toets V kiest een vloot');
  await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  await page.evaluate(() => { UI.zone = null; }); await look(page, 'atlantisch', 1.0); [x, y] = await at('atlantisch'); await page.mouse.click(x, y); assert.match(await page.textContent('#strip'), /Atlantische Oceaan/);
  assert.deepEqual(errors, []);
});

test('marine bouwen in het productiepaneel, met een limiet, en "Op zee" in de vooruitblik', async t => {
  const { page, errors } = await open(t, { init: INIT, device: 'iPhone 13' });
  await startGame(page, 'nl');
  await page.evaluate(() => { nat('nl').auto = false; UI.intro = 0; UI.sheet = 'prod'; renderAll(); });
  const txt = await page.textContent('#sheet'); assert.match(txt, /Marine/); assert.match(txt, /\d+\/\d+ schepen/);
  const btn = page.getByRole('button', { name: /^Torpedobootjager/ }); await btn.scrollIntoViewIfNeeded(); await btn.tap();
  const r = await page.evaluate(() => {
    const q = nat('nl').q.map(x => x.k), n0 = seaCount('nl'), f = warForecast('gb'), html = forecastH('gb'); nat('nl').q = [{ k: 'dd', p: 149.9 }]; for (let i = 0; i < 3; i++) { G.cards = []; advance(1); }
    const n1 = seaCount('nl'); while (seaCount('nl') < seaCap('nl')) spawnShip('nl', 'sub', homeZone('nl')); nat('nl').q = [{ k: 'dd', p: 149.9 }]; for (let i = 0; i < 3; i++) { G.cards = []; advance(1); }
    return { q, n0, n1, full: seaCount('nl') === seaCap('nl'), wait: nat('nl').q[0].wait, sea: f.sea && f.sea.st, html };
  });
  assert.ok(r.q.includes('dd'), 'tikken zet het schip in de bouwlijst: ' + r.q); assert.equal(r.n1, r.n0 + 1); assert.equal(r.wait, 'sea'); assert.ok(r.full);
  assert.equal(r.sea, 'foe'); assert.match(r.html, /Op zee/); assert.match(r.html, /zij zijn sterker/);
  assert.deepEqual(errors, []);
});

test('de wereldkaart heeft zeegebieden, en een overgegeven land verliest zijn vloot', async t => {
  const { page, errors } = await open(t, { init: INIT });
  await page.evaluate(() => switchMap('world')); await page.waitForFunction(() => window.__VE.MAP.PIDS.length > 500);
  await startGame(page, 'jpn');
  const r = await page.evaluate(() => {
    zaad(9); nat('jpn').auto = true; declare('jpn', 'twn'); for (let i = 0; i < 60; i++) { G.cards = []; advance(1); }
    annex('twn', 'jpn'); return { zones: Object.keys(ZONES).length, twn: seaCount('twn'), jpn: seaCount('jpn'), suez: zonePath('oostmed', 'rodezee').length, rand: zonePath('nwpac', 'nopac').length, kas: zonePath('kaspisch', 'zwartezee') };
  });
  assert.deepEqual(r, { zones: 38, twn: 0, jpn: r.jpn, suez: 1, rand: 1, kas: null }); assert.ok(r.jpn > 0);
  assert.deepEqual(errors, []);
});
