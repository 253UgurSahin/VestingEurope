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

test('landnamen staan niet onder gebouwen, en Denemarken heet op de wereldkaart ook zo', async t => {
  const { page, ev, errors } = await open(t, { viewport: { width: 900, height: 640 } });
  await waitFor(page, 'O3A.ok && CV');
  // welk deel van alle landnamen ligt onder een stadsgebouw, met en zonder uitwijken? En komen bij het bijwerken van één provincie dezelfde plekken terug?
  const meet = steden => ev(`(() => { const x = document.createElement('canvas').getContext('2d'); let met = 0, zonder = 0, n = 0, zelfde = true;
    for(const [c, k] of ${JSON.stringify(steden)}){ const a = P[CN[c].cap].a, cam = {cx:a[0], cy:a[1], k}, L = labelPos(x, cam, BW, BH), vak = objVakken(cam, BW, BH); zelfde = zelfde && labelPos(x, cam, BW, BH, true) === L;
      const vol = (l, y) => { let s = 0; const h = l.fs*.84; for(const v of vak){ const ox = Math.min(l.x + l.w/2, v[2]) - Math.max(l.x - l.w/2, v[0]), oy = Math.min(y + h/2, v[3]) - Math.max(y - h/2, v[1]); if(ox > 0 && oy > 0) s += ox*oy; } return Math.min(1, s/(l.w*h)); };
      for(const l of L) if(!l.deep){ const q = LABELS.find(z => z.t === l.t); n++; met += vol(l, l.y); zonder += vol(l, (q.y - cam.cy)/k + BH/2); } }
    return {n, met:met/n, zonder:zonder/n, zelfde}; })()`);
  const eu = await meet([['nl', .36], ['rs', .34], ['cz', .5], ['de', .3], ['fr', .36]]);   // zoomstanden waarbij er gebouwen staan
  assert.ok(eu.n > 40 && eu.zonder > 0.1, JSON.stringify(eu)); assert.ok(eu.met < eu.zonder*0.35, 'de namen wijken uit: ' + JSON.stringify(eu)); assert.equal(eu.zelfde, true);
  await ev(`loadMap('world')`); assert.deepEqual(await ev(`[cname('grl'), cityName(CN.grl.cap)]`), ['Denemarken', 'Kopenhagen']);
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
