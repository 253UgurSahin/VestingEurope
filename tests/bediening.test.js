// De bediening van Commandant: panelen die meelopen met de tijd, tikken en slepen op de kaart, waarschuwingen, toetsen en kleine schermen.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { open, waitFor, zaad } = require('./helpers');

const begin = (land, niveau) => `(()=>{ ${zaad(1)}; newGame('${land}', ${niveau}); onGameLoaded(true); G.paused = true; G.cards = []; renderAll(); })()`;
const splits = n => `(()=>{ while(G.armies.length < ${n} && act('split', G.armies.slice().sort((x, y) => y.ids.length - x.ids.length)[0].id)); renderAll(); return G.armies.length; })()`;
// een tik of sleep op de kaart met een vinger of de muis: van punt naar punt, in stapjes
const veeg = (van, naar, soort) => `(()=>{ const o = (x, y) => ({pointerId:7, pointerType:'${soort || 'touch'}', button:0, buttons:1, clientX:x, clientY:y, bubbles:true, cancelable:true}), r = stage.getBoundingClientRect(), [ax, ay] = ${van}, [bx, by] = ${naar};
  overC.dispatchEvent(new PointerEvent('pointerdown', o(ax + r.left, ay + r.top))); for(let i = 1; i <= 5; i++) overC.dispatchEvent(new PointerEvent('pointermove', o(ax + r.left + (bx - ax)*i/5, ay + r.top + (by - ay)*i/5))); overC.dispatchEvent(new PointerEvent('pointerup', {...o(bx + r.left, by + r.top), buttons:0})); })()`;

test('legerkaarten en bevelpaneel lopen mee met de tijd, ook zonder te klikken', async t => {
  const { page, errors, ev } = await open(t); await ev(begin('de', 1));
  await ev(`(()=>{ const a = G.armies[0]; declare('de', 'pl'); act('plan', a.id, 'att', CN.pl.cap); a.plan.wait = 1; selArmy(a.id); renderAll(); })()`);
  const voor = await ev(`$('armypanel').innerHTML`); await ev('(G.speed = 4, act("pauze", false))'); await waitFor(page, 'G.day >= 4 && G.armies[0].plan.pr >= .02', 40000); await ev('act("pauze", true)');   // eerst lopen ze naar de grens; daarna loopt de voorbereiding op
  await waitFor(page, `$('armypanel').querySelector('.rg > i') && AB.psig !== ${JSON.stringify(voor)} && $('armypanel').textContent.includes(Math.round(100*G.armies[0].plan.pr) + '')`); assert.notEqual(await ev(`$('armypanel').innerHTML`), voor); assert.deepEqual(errors, []);
});

test('tikken en slepen op de kaart: een vinger mag trillen, en loslaten op dezelfde plek breekt een aanval niet af', async t => {
  const { errors, ev } = await open(t); await ev(begin('de', 1));
  await ev(`(()=>{ const a = G.armies[0]; declare('de', 'pl'); act('plan', a.id, 'att', CN.pl.cap); fitCountry('pl'); while(tweenStep(performance.now() + 1e4)); renderAll(); })()`);
  // een tik met 10 beeldpunten speling is nog steeds een tik: de kaart van de provincie gaat open
  const doel = `toScreen(...P[CN.pl.cap].a)`, open1 = await ev(`(()=>{ UI.army = null; UI.info = null; const [x, y] = ${doel}, k = V.cx; ${veeg(`[x + 30, y + 30]`, `[x + 36, y + 34]`)}; return [UI.info != null || UI.army != null, V.cx === k]; })()`); assert.deepEqual(open1, [true, true]);
  assert.equal(await ev(`(()=>{ const k = V.cx, [x, y] = ${doel}; ${veeg(`[x + 30, y + 30]`, `[x + 90, y + 30]`)}; return V.cx !== k; })()`), true, 'verder slepen schuift de kaart wel');
  // het gekozen leger oppakken en op dezelfde provincie loslaten verandert niets; op een andere provincie wel
  const uit = await ev(`(()=>{ const a = G.armies[0]; UI.info = null; UI.sel = new Set(); selArmy(a.id); fitCountry('de'); while(tweenStep(performance.now() + 1e4)); renderAll(); renderOver(); const g = Object.values(GROUPS).find(q => q.army === a && ownStackAt(q.sx + stage.getBoundingClientRect().left, q.sy + stage.getBoundingClientRect().top)), van = g.loc, q = [P[van].a[0], P[van].a[1]], z = toScreen(...q);
    ${veeg('[g.sx, g.sy]', 'z')}; const zelfde = [a.plan.k, a.plan.goal === CN.pl.cap]; const nb = ADJ[van].find(n => G.ctrl[n] === 'de' && provinceAt(...(r => [toScreen(...P[n].a)[0] + r.left, toScreen(...P[n].a)[1] + r.top])(stage.getBoundingClientRect())) === n); renderOver(); selArmy(a.id); const b = toScreen(...P[nb].a); ${veeg('[g.sx, g.sy]', 'b')}; return [...zelfde, a.plan.k, a.plan.at === nb]; })()`);
  assert.deepEqual(uit, ['att', true, 'def', true]);
  // lang vasthouden met een vinger geeft ook een contextmenu: dat is geen bevel. De rechtermuisknop wel
  const rechts = await ev(`(()=>{ const a = G.armies[0]; act('plan', a.id, 'vrij'); selArmy(a.id); fitCountry('pl'); while(tweenStep(performance.now() + 1e4)); renderAll(); renderOver(); const r = stage.getBoundingClientRect(), [x, y] = ${doel}, m = s => { overC.dispatchEvent(new PointerEvent('contextmenu', {pointerType:s, clientX:x + r.left, clientY:y + r.top, bubbles:true, cancelable:true})); return a.plan.k; }; return [m('touch'), m('mouse')]; })()`); assert.deepEqual(rechts, ['vrij', 'att']);
  assert.deepEqual(errors, []);
});

test('waarschuwingen openen altijd wat ze beloven, ook als er een scherm of doelkeuze open staat', async t => {
  const { page, errors, ev } = await open(t, { viewport: { width: 390, height: 844 }, mobile: true }); await ev(begin('de', 2));
  // offensief: het kaartje komt in beeld, ook vanuit een open scherm terwijl je een doel aan het kiezen was
  await ev(`(()=>{ declare('de', 'pl'); G.off = [{id:9, c:'pl', goal:CN.de.cap, rt:[CN.de.cap], A:[], ids:G.units.filter(u => u.c === 'pl').slice(0, 4).map(u => u.id), st:'prep', t:G.day + 8, see:G.day}]; UI.sheet = 'prod'; UI.target = 'aim:att'; UI.army = G.armies[0].id; renderAll(); })()`);
  assert.ok(await ev(`UI.alerts.some(a => a.cmd === 'off:9')`)); await ev(`document.querySelector('#alerts [data-al="' + UI.alerts.findIndex(a => a.cmd === 'off:9') + '"]').click()`);
  assert.deepEqual(await ev(`[UI.off, UI.sheet, UI.target, !$('strip').hidden && /offensive/.test($('strip').textContent)]`), [9, null, null, true]);
  // twee keer tikken op dezelfde waarschuwing klapt niets dicht
  const twee = await ev(`(()=>{ const a = G.armies[0]; act('plan', a.id, 'att', CN.pl.cap); a.plan.pr = 1; a.plan.wait = 1; a.plan.why = ''; UI.off = null; UI.army = null; const tik = c => { renderAll(); const i = UI.alerts.findIndex(q => q.cmd === c); document.querySelector('#alerts [data-al="' + i + '"]').click(); }; tik('kies:' + a.id); tik('kies:' + a.id); const x = UI.army === a.id; G.rq = []; tik('open:prod'); tik('open:prod'); return [x, UI.sheet]; })()`); assert.deepEqual(twee, [true, 'prod']);
  // een melding ligt niet over de knoppen van een open scherm en houdt geen tik tegen
  await ev(`toast('Proefmelding', 'good', 'proef')`); await waitFor(page, `document.querySelector('.toast')`);
  await waitFor(page, `[...document.querySelectorAll('#sheet .shk button')].every(b => { const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width/2, r.top + r.height/2); return b.contains(e); })`, 4000);
  assert.deepEqual(errors, []);
});

test('toetsenbord: Tab loopt langs de knoppen en blijft staan, spatie is pauze, Shift met een cijfer kiest een leger', async t => {
  const { page, errors, ev } = await open(t); await ev(begin('de', 1)); await ev(`(()=>{ UI.sheet = 'prod'; renderAll(); })()`);
  for(let i = 0; i < 80 && await ev(`document.activeElement.dataset.cmd`) !== 'rq:inf'; i++) await page.keyboard.press('Tab');
  const n = await ev('G.rq.length'); await page.keyboard.press('Enter'); await waitFor(page, `G.rq.length === ${n + 1}`); await waitFor(page, `document.activeElement.dataset.cmd === 'rq:inf'`);
  await page.click('[data-cmd="rq:art"]'); assert.equal(await ev('G.paused'), true); await page.keyboard.press('Space'); assert.deepEqual(await ev(`[G.paused, G.rq.length]`), [false, n + 2], 'na een muisklik is spatie weer pauze'); await ev('act("pauze", true)');
  const nr = await ev(`(()=>{ UI.sheet = null; ${splits(5)}; act('bij', G.armies[1].id); renderAll(); return G.armies.map(a => a.id); })()`); const id = nr[nr.length - 1]; assert.ok(id > nr.length);
  await page.keyboard.press('Shift+Digit' + id); assert.equal(await ev('UI.army'), id, 'het cijfer op de legerkaart telt'); assert.deepEqual(errors, []);
});

test('hooguit twaalf legers: de knoppen zeggen het, alle legers staan in de rijtjes en de kaart is te schuiven', async t => {
  const { page, errors, ev } = await open(t, { viewport: { width: 1024, height: 768 } }); await ev(begin('de', 2)); assert.equal(await ev(splits(20)), 12);
  assert.deepEqual(await ev(`(()=>{ UI.meer = true; selArmy(G.armies[0].id); renderAll(); return [document.querySelector('.ac.plus').disabled, document.querySelector('#armypanel [data-cmd^="split"]').disabled, act('neu', []), act('split', G.armies[0].id)]; })()`), [true, true, false, false]);
  assert.deepEqual(await ev(`(()=>{ UI.sheet = 'prod'; renderAll(); const a = document.querySelectorAll('#sheet [data-cmd^="rqa:"]').length; UI.army = null; declare('de', 'pl'); UI.info = CN.pl.cap; renderAll(); return [a, document.querySelectorAll('#strip .ach').length]; })()`), [13, 12]);
  // het bevelpaneel en de rij legers liggen nergens over de kaartknoppen of de kleine kaart; de laatste kaart is met het scrollwiel te bereiken
  await ev(`(()=>{ UI.info = null; selArmy(G.armies[0].id); act('plan', G.armies[0].id, 'att', CN.pl.cap); renderAll(); })()`);
  assert.equal(await ev(`(()=>{ const m = ['mapmodes', 'minimap'].map(i => $(i)).filter(e => e && e.offsetHeight).map(e => e.getBoundingClientRect()); return [AB.pan, AB.bar].every(e => { const r = e.getBoundingClientRect(); return m.every(q => r.right <= q.left + 1 || r.bottom <= q.top + 1 || r.top >= q.bottom - 1); }); })()`), true);
  const [x, y] = await ev(`(()=>{ const r = AB.bar.getBoundingClientRect(); return [r.left + 50, r.top + 30]; })()`); await page.mouse.move(x, y); await page.mouse.wheel(0, 4000); await waitFor(page, `AB.bar.scrollLeft > 40`); assert.equal(await ev(`(()=>{ const c = AB.bar.lastElementChild.getBoundingClientRect(), r = AB.bar.getBoundingClientRect(); return c.right <= r.right + 2; })()`), true);
  // Wereld: het land dat je koos staat altijd in de lijst, ook op de wereldkaart met zijn lange lijst
  assert.equal(await ev(`(async()=>{ await loadMap('world'); ${zaad(1)}; newGame('deu', 1); onGameLoaded(true); G.paused = true; G.cards = []; UI.sheet = 'dip'; UI.dipF = 'all'; const c = CIDS.filter(q => q !== 'deu' && alive(q)).sort((a, b) => armyPow(a) - armyPow(b))[0]; UI.dipC = c; renderAll(); return !!document.querySelector('.dprow[data-dip="open:' + c + '"]'); })()`), true);
  assert.deepEqual(errors, []);
});

test('klein scherm: bij een overgave en een vredesconferentie staan de knoppen in beeld', async t => {
  const { page, errors, ev } = await open(t, { viewport: { width: 360, height: 640 }, mobile: true }); await ev(begin('de', 1));
  await ev(`(()=>{ declare('de', 'nl'); for(const p of owned('nl').slice(1)) capture(p, 'de'); G.cards = [{k:'surr', e:'nl', day:G.day}]; renderAll(); })()`);
  const raak = `(q => q.length === 2 && q.every(b => { const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width/2, r.top + r.height/2); return b.contains(e); }))([...$('card').querySelectorAll('button[data-c]')])`;   // echt te raken: niets erover en niet onder de rand
  await waitFor(page, raak, 4000); await page.click('#card [data-c="conf"]'); assert.equal(await ev('G.cards[0].k'), 'conf'); await waitFor(page, raak, 4000);
  assert.deepEqual(errors, []);
});

test('losse groepen en losse divisies kiezen: één klik is die groep, nog een klik het hele leger, en alleen de gekozen divisie gaat op weg', async t => {
  const { page, errors, ev } = await open(t); await ev(begin('de', 1));
  // één groep van minstens drie divisies van een leger dat ook op andere plekken staat
  await ev(`(()=>{ fitCountry('de'); while(tweenStep(performance.now() + 1e4)); const a = G.armies[0], us = a.ids.map(unitById), l = us[0].loc; for(const u of us.slice(0, 3)) u.loc = l; for(const u of G.units) if(u.c === 'de' && !us.slice(0, 3).includes(u) && u.loc === l) u.loc = ADJ[l].find(n => G.ctrl[n] === 'de'); buildIdx(); renderAll(); tweenView(...P[l].a, .5, true); while(tweenStep(performance.now() + 1e4)); renderOver(); window.LL = l; })()`);
  const klik = shift => ev(`(()=>{ renderOver(); const g = Object.values(GROUPS).find(q => q.c === 'de' && q.loc === LL && !q.mars), h = HITS.find(q => q.kind === 'ctr' && q.key === g.key), r = stage.getBoundingClientRect(), o = {pointerId:7, pointerType:'mouse', button:0, buttons:1, clientX:(h.x0 + h.x1)/2 + r.left, clientY:(h.y0 + h.y1)/2 + r.top, shiftKey:${!!shift}, bubbles:true, cancelable:true}; overC.dispatchEvent(new PointerEvent('pointerdown', o)); overC.dispatchEvent(new PointerEvent('pointerup', {...o, buttons:0})); renderOver(); return [UI.army || null, UI.sel.size, Object.values(GROUPS).filter(q => q.c === 'de' && q.gsel).length]; })()`);
  const id = await ev('G.armies[0].id'), n = await ev('G.armies[0].ids.length'); assert.ok(n > 3);
  assert.deepEqual(await klik(), [null, 3, 1], 'één klik: alleen deze groep, ook op de kaart');
  const heel = await klik(); assert.deepEqual(heel.slice(0, 2), [id, 0], 'nog een klik: het hele leger'); assert.ok(heel[2] > 1);
  assert.deepEqual(await klik(), [null, 3, 1]);
  // in de strook: eerst alleen die ene, daarna erbij en eraf; de laatste blijft gekozen
  const knop = i => page.click(`#strip .dv >> nth=${i}`); assert.equal(await ev(`document.querySelectorAll('#strip .dv').length`), 3);
  await knop(1); assert.equal(await ev('UI.sel.size'), 1); await knop(2); assert.equal(await ev('UI.sel.size'), 2); await knop(2); await knop(1); assert.equal(await ev('UI.sel.size'), 1);
  assert.equal(await ev(`(()=>{ renderOver(); const g = Object.values(GROUPS).find(q => q.sel); return deelN(g) + '/' + g.n; })()`), '1/3');
  await page.click('#strip [data-act="alhier"]'); assert.equal(await ev('UI.sel.size'), 3); await knop(0);
  // het bevel geldt alleen voor de gekozen divisie
  const weg = await ev(`(()=>{ const q = ADJ[LL].find(p => G.ctrl[p] === 'de'), id = [...UI.sel][0]; onProvince(q, {}); const hier = G.units.filter(u => u.c === 'de' && u.loc === LL); return [hier.length, hier.filter(u => u.path.length).map(u => u.id).join() === String(id)]; })()`); assert.deepEqual(weg, [3, true]);
  await ev(`(()=>{ UI.sel = new Set([[...UI.sel][0]]); renderAll(); })()`); await page.click('#strip [data-cmd^="army:"]'); assert.deepEqual(await ev('[UI.army, UI.sel.size]'), [id, 0]);
  assert.deepEqual(errors, []);
});
