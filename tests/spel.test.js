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
  // de Krim heet nu naar zijn steden (Sebastopol), Karelië ook (Petrozavodsk, Segezja, Kem)
  const r = await ev(`({ru:CPROV.ru.length, tr:CPROV.tr.length, cy:CPROV.cy.length, krim:P[PIDS.find(p => P[p].n === 'Sebastopol')].c, ruFi:PIDS.filter(p => ['Petrozavodsk', 'Segezja', 'Kem'].includes(P[p].n)).some(p => ADJ[p].some(q => P[q].c === 'fi')), trBg:CPROV.tr.some(p => ADJ[p].some(q => P[q].c === 'bg')), cyZee:CPROV.cy.some(p => ADJ[p].some(q => P[q].c === 'tr' && SEA.has(ek(p, q))))})`);
  assert.deepEqual(r, { ru: 83, tr: 65, cy: 2, krim: 'ua', ruFi: true, trBg: true, cyZee: true });
  await ev(`(()=>{ newGame('ru', 1); onGameLoaded(); nat('ru').auto = true; declare('ru', 'ua'); })()`);
  await play(ev, 120);
  assert.deepEqual(errors, []);
});

test('snel achter elkaar provincies kwijt: één melding, en die noemt alleen een land als het er maar één is', async t => {
  const { ev, errors } = await open(t);
  const r = await ev(`(()=>{ SET.easy = true; SET.strat = false; newGame('de', 1); onGameLoaded(true); G.paused = true; const L = [], o = toast; toast = m => L.push(m); const eigen = owned('de').filter(p => p !== CN.de.cap && STAR[p] < 2).slice(0, 8);
    eigen.slice(0, 3).forEach(p => capture(p, 'fr')); const een = L.at(-1); eigen.slice(3, 5).forEach(p => capture(p, 'pl')); const twee = L.at(-1); lostToast.t = -1e9; eigen.slice(5).forEach(p => capture(p, 'pl')); toast = o; return {een, twee, later:L.at(-1), gewoon:ezSay(twee)}; })()`);
  assert.deepEqual([r.een, r.twee, r.later], ['3 provincies verloren aan Frankrijk', '5 provincies verloren', '3 provincies verloren aan Polen']); assert.match(JSON.stringify(r.gewoon), /5 provincies verloren\./); assert.deepEqual(errors, []);
});

test('veroverd land: hoe lang het bezet blijft ligt meteen vast, en een gast bij samen spelen schrijft niet in de spelstand', async t => {
  const { ev, errors } = await open(t);
  const r = await ev(`(()=>{ newGame('de', 1); onGameLoaded(true); G.paused = true; G.day = 40; declare('de', 'pl'); const p = owned('pl').find(q => ADJ[q].some(n => G.ctrl[n] === 'de')), terug = owned('de').find(q => ADJ[q].some(n => G.ctrl[n] === 'pl')); capture(p, 'de'); const vast = JSON.stringify(G.intD[p]);
    capture(terug, 'pl'); capture(terug, 'de'); const eigen = (G.intD || {})[terug] === undefined; delete G.intD[p]; NET.rol = 'gast'; const duur = integNeed(p), gast = G.intD[p] === undefined; NET.rol = null; return {vast, moet:JSON.stringify([40, D().integ]), eigen, duur:duur === D().integ, gast}; })()`);
  assert.equal(r.vast, r.moet); assert.deepEqual([r.eigen, r.duur, r.gast], [true, true, true]); assert.deepEqual(errors, []);
});

test('landnamen staan niet onder gebouwen, en Denemarken heet op de wereldkaart ook zo', async t => {
  const { page, ev, errors } = await open(t, { viewport: { width: 900, height: 640 } });
  await waitFor(page, 'O3A.ok && CV');
  // welk deel van alle landnamen ligt onder een stadsgebouw, met en zonder uitwijken? En komen bij het bijwerken van één provincie dezelfde plekken terug?
  const meet = steden => ev(`(() => { const x = document.createElement('canvas').getContext('2d'); let met = 0, zonder = 0, n = 0, zelfde = true;
    for(const [c, k] of ${JSON.stringify(steden)}){ const a = P[CN[c].cap].a, cam = {cx:a[0], cy:a[1], k}, L = labelPos(x, cam, BW, BH), vak = objVakken(cam, BW, BH); zelfde = zelfde && labelPos(x, cam, BW, BH, true) === L;
      const vol = (l, X, y) => { let s = 0; const h = l.fs*.84; for(const v of vak){ const ox = Math.min(X + l.w/2, v[2]) - Math.max(X - l.w/2, v[0]), oy = Math.min(y + h/2, v[3]) - Math.max(y - h/2, v[1]); if(ox > 0 && oy > 0) s += ox*oy; } return Math.min(1, s/(l.w*h)); };
      for(const l of L) if(!l.deep){ const q = LABELS.find(z => z.t === l.t); n++; met += vol(l, l.x, l.y); zonder += vol(l, (q.x - cam.cx)/k + BW/2, (q.y - cam.cy)/k + BH/2); } }
    return {n, met:met/n, zonder:zonder/n, zelfde}; })()`);
  const eu = await meet(['nl', 'rs', 'cz', 'de', 'fr', 'pl', 'it', 'be', 'hu', 'gb', 'at', 'ro', 'ua', 'es', 'gr', 'dk'].flatMap(c => [[c, .12], [c, .18]]));   // zoomstanden waarbij er gebouwen staan
  assert.ok(eu.n > 40 && eu.zonder > 0.1, JSON.stringify(eu)); assert.ok(eu.met < eu.zonder*0.35, 'de namen wijken uit: ' + JSON.stringify(eu)); assert.equal(eu.zelfde, true);
  await ev(`loadMap('world')`); assert.deepEqual(await ev(`[cname('grl'), cityName(CN.grl.cap)]`), ['Denemarken', 'Kopenhagen']);
  assert.deepEqual(errors, []);
});

test('landnamen passen bij hun land: LUXEMBURG staat niet over België heen, en een kolonie trekt FRANKRIJK niet de zee in', async t => {
  const { page, ev, errors } = await open(t, { viewport: { width: 1280, height: 720 } }); await waitFor(page, 'O3A.ok && CV');
  const breed = await ev(`(() => { const x = document.createElement('canvas').getContext('2d'), uit = {}; for(const [c, k] of [['lu', .12], ['be', .25], ['nl', .25], ['ch', .25], ['si', .2]]){ const a = P[CN[c].cap].a, l = labelPos(x, {cx:a[0], cy:a[1], k}, BW, BH).find(q => q.t === cname(c).toUpperCase());
    let x0 = 1e9, x1 = -1e9; for(const p of CPROV[c]){ x0 = Math.min(x0, BBOX[p][0]); x1 = Math.max(x1, BBOX[p][2]); } uit[c] = [+(l.w/((x1 - x0)/k)).toFixed(2), +l.fs.toFixed(1)]; } return uit; })()`);
  for (const c in breed) assert.ok(breed[c][0] < 1.7 && breed[c][1] >= 11, c + ' [breedte van de naam in landen, letterhoogte]: ' + JSON.stringify(breed));
  await ev(`switchMap('world')`); await waitFor(page, 'MAPNAME === "world" && !UI.loading', 30000); await waitFor(page, 'LABELS.length > 100');
  const ver = await ev(`(() => { const uit = []; for(const c of ['fra', 'usa', 'nor', 'esp', 'prt', 'rus', 'bra', 'deu']){ const l = LABELS.find(q => q.c === c); let d = 1e9, best = null; for(const p of PIDS){ const e = Math.hypot(P[p].a[0] - l.x, P[p].a[1] - l.y); if(e < d){ d = e; best = p; } } if(P[best].c !== c || d*KM > 420) uit.push(c + ' ' + P[best].c + ' ' + Math.round(d*KM) + ' km'); } return uit; })()`);
  assert.deepEqual(ver, [], 'de naam staat bij het eigen land'); assert.deepEqual(errors, []);
});

test('telefoon: het spel start en de balk onderaan past', async t => {
  const { page, errors, ev } = await open(t, { viewport: { width: 390, height: 844 }, mobile: true });
  await ev(`(()=>{ newGame('es', 1); onGameLoaded(); })()`);
  await page.waitForTimeout(500);
  const w = await ev("document.documentElement.scrollWidth");
  assert.ok(w <= 390, 'geen horizontale scroll');
  assert.deepEqual(errors, []);
});

test('telefoon: elke tik telt, ook snel achter elkaar en terwijl de tijd loopt', async t => {
  const { page, errors, ev } = await open(t, { viewport: { width: 390, height: 844 }, mobile: true });
  const cdp = await page.context().newCDPSession(page), wacht = ms => new Promise(r => setTimeout(r, ms));
  const tik = async sel => {
    const [x, y] = await ev(`(() => { const q = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [q.left + q.width/2, q.top + q.height/2]; })()`);
    // niet wachten op het antwoord van de pagina: op een trage computer staat de vinger er dan veel langer op, en dat is vasthouden
    const neer = cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await wacht(70);
    await Promise.all([neer, cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })]); await wacht(90);
  };
  // een laadscherm dat nog aan het wegtrekken is mag de eerste tik niet opvangen (ging op snelle computers mis)
  assert.equal(await ev(`(() => { const v = $('veil'); v.classList.remove('thru'); v.classList.add('on'); v.offsetWidth; v.classList.remove('on'); const e = document.elementFromPoint(195, 422); return !!e && !v.contains(e); })()`), true, 'wegtrekkend laadscherm laat tikken door');
  const start = strat => ev(`(()=>{ SET.easy = ${!strat}; SET.strat = ${strat}; newGame('de', 1); onGameLoaded(true); if(SET.easy) ezTutOff(); G.fsHide = 1; clearToasts(); G.speed = 4; G.paused = false; })()`);
  // vijf keer snel op Infanterie is vijf bestellingen
  await start(true); await ev(`(()=>{ window.n = 0; const oud = ACT.rq; ACT.rq = (...a) => { window.n++; return oud(...a); }; UI.sheet = 'prod'; renderAll(); })()`);
  for (let i = 0; i < 5; i++) await tik('#sheet [data-cmd="rq:inf"]');
  await waitFor(page, 'window.n === 5', 3000);
  // ook als het spel net een halve seconde hapert terwijl de vinger op de knop staat, of vlak na het loslaten
  await ev(`(()=>{ window.hang = ''; const druk = () => { const t = performance.now(); while(performance.now() - t < 600); }; for(const k of ['pointerdown', 'pointerup']) addEventListener(k, () => { if(window.hang === k){ window.hang = ''; setTimeout(druk, 5); } }, true); })()`);
  for (const [i, k] of ['pointerdown', 'pointerup'].entries()) { await ev(`window.hang = '${k}'`); await tik('#sheet [data-cmd="rq:inf"]'); await waitFor(page, `window.n === ${6 + i}`, 3000); }
  // de uitleg bij een lange druk kijkt naar hoe lang de vinger er echt stond, niet naar hoe laat het spel eraan toekwam
  const druk = ms => ev(`(async()=>{ const b = document.querySelector('#sheet [data-cmd="rq:inf"]'), v = window.n, stuur = (k, t) => { const e = new (k === 'click' ? MouseEvent : PointerEvent)(k, {bubbles:true, cancelable:true, pointerType:'touch'}); Object.defineProperty(e, 'timeStamp', {value:t}); b.dispatchEvent(e); }; G.paused = true; stuur('pointerdown', 1000); await new Promise(r => setTimeout(r, 520)); stuur('pointerup', 1000 + ${ms}); stuur('click', 1001 + ${ms}); return [window.n - v, !$('tip2').hidden]; })()`);
  assert.deepEqual(await druk(80), [1, false], 'kort gedrukt tijdens een hapering'); assert.deepEqual(await druk(500), [0, true], 'echt vastgehouden: uitleg, geen bestelling');
  await ev(`$('tip2').hidden = true; G.paused = false`);
  // het legerpaneel wordt elke dag opnieuw getekend: een bevel mag daardoor niet verdwijnen
  await ev(`(()=>{ UI.sheet = null; UI.army = null; declare('de', 'pl'); cmdDo('army:1'); renderAll(); })()`);
  for (let i = 0; i < 8; i++) { const k = i % 2 ? 'vrij' : 'def'; await tik(`#armypanel [data-cmd="plan:1:${k}"]`); await waitFor(page, `armyBy(1).plan.k === '${k}'`, 2000); }
  // Eenvoudig: de knoppen onderaan openen en sluiten
  await start(false); await ev('renderAll()');
  for (let i = 0; i < 6; i++) { await tik('#ezNav [data-eza="sheet:build"]'); await waitFor(page, `UI.ezSheet ${i % 2 ? '!==' : '==='} 'build'`, 2000); }
  assert.deepEqual(errors, []);
});
