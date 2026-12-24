'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { open, zaad } = require('./helpers.js');

test('een rijk land maakt van alles: niet alleen infanterie en jagers, ook als het leger vol is', async t => {
  const { errors, ev } = await open(t);
  const r = await ev(`(async()=>{ ${zaad(3)}; SET.sound = SET.music = false; await loadMap('world'); newGame('usa', 1); onGameLoaded(true); G.paused = true; const me = 'usa', n = nat(me);
    for(const c of ['fra', 'deu', 'ita', 'gbr', 'pol', 'rus', 'chn', 'bra', 'jpn', 'can']){ for(const p of owned(c).slice()) setCtrl(p, me); G.units = G.units.filter(u => u.c !== c); nat(c).alive = false; } for(const p of owned(me)) if(SLOTS[p]) G.fac[p] = SLOTS[p]*FAB_ADD*.7;
    buildIdx(); economy(false); for(let i = 0; i < 400 && UCNT[me] < armyCap(me)*.95; i++){ spawn(me, 'inf', spawnLoc(me, 'unit')); buildIdx(); } G.bank = 3000;
    const tel = () => { const o = {}; for(const u of G.units) if(u.c === me) o[u.t] = (o[u.t] || 0) + 1; for(const w of G.air) if(w.c === me) o[w.t] = (o[w.t] || 0) + 1; o.bb = G.fleets.reduce((s, f) => s + f.ships.bb, 0); o.ro = (n.ro || 0) + G.rq.filter(x => x.k === 'rocket' && x.p > 0).length; return o; }, voor = tel();
    for(let i = 0; i < 130; i++){ G.day++; ecoDay(n); buildIdx(); } return {voor, na:tel(), cap:armyCap(me), nu:UCNT[me], bank:Math.round(G.bank || 0)}; })()`);
  const j = JSON.stringify(r); for(const k of ['tank', 'art', 'mot', 'para', 'mar', 'fi', 'bo', 'cas']) assert.ok((r.na[k] || 0) > (r.voor[k] || 0), k + ' komt erbij: ' + j);
  assert.ok(r.na.bb > r.voor.bb && r.na.ro > r.voor.ro, 'slagschepen en raketten: ' + j); assert.ok(r.nu <= r.cap + 2, 'niet boven de legerlimiet: ' + j); assert.ok(r.bank < 3000, 'het geld blijft niet liggen: ' + j); assert.deepEqual(errors, []);
});

test('de generaal verdeelt grote legers en voegt kleine samen; legers van de speler laat hij met rust', async t => {
  const { errors, ev } = await open(t);
  const r = await ev(`(()=>{ ${zaad(3)}; SET.sound = SET.music = false; newGame('de', 1); onGameLoaded(true); G.paused = true; for(let i = 0; i < 110; i++) spawn('de', 'inf', owned('de')[i % 40]); buildIdx(); stratSync(); armyTidy(); const groot = G.armies.map(a => a.ids.length);
    const mijn = act('neu', G.units.filter(u => u.c === 'de').slice(0, 2).map(u => u.id)); act('plan', mijn, 'zelf'); const n = armyBy(mijn).ids.length; for(let i = 0; i < 5; i++){ G.day++; armyTidy(); } return {groot, mijn:[n, armyBy(mijn) && armyBy(mijn).ids.length, armyBy(mijn) && armyBy(mijn).plan.k], som:G.armies.reduce((s, a) => s + a.ids.length, 0), alle:G.units.filter(u => u.c === 'de').length, uniek:new Set(G.armies.flatMap(a => a.ids)).size, max:G.armies.length}; })()`);
  const j = JSON.stringify(r); assert.ok(r.groot.length >= 4 && Math.max(...r.groot) <= 45, j); assert.deepEqual(r.mijn, [2, 2, 'zelf'], j); assert.ok(r.max <= 12, j); assert.equal(r.som, r.uniek, 'geen divisie in twee legers: ' + j); assert.deepEqual(errors, []);
});

test('alles is Engels: geen Nederlandse landnaam of legernaam meer, ook niet in een oud spel', async t => {
  const { errors, ev } = await open(t);
  const r = await ev(`(async()=>{ ${zaad(3)}; newGame('de', 1); onGameLoaded(true); G.paused = true; const s = JSON.parse(JSON.stringify(G)); delete s.en; s.armies[0].nm = '1e Leger'; s.fleets[0].nm = '2e Vloot'; s.log = [{d:1, m:'Polen verklaart jou de oorlog', t:'dip'}]; s.obj[0].t = 'Neem de hoofdstad'; await loadSaved({map:'europe', G:s});
    return [document.documentElement.lang, document.title, cname('de'), cityName(CN.de.cap), cityName(CN.be.cap), G.armies[0].nm, G.fleets[0].nm, (G.log || []).filter(e => /oorlog/.test(e.m)).length, G.obj[0].t.startsWith('Take the capital')]; })()`);
  assert.deepEqual(r, ['en', 'Iron Meridian', 'Germany', 'Berlin', 'Brussels', '1st Army', '2nd Fleet', 0, true]); assert.deepEqual(errors, []);
});

test('nergens in beeld staat nog Nederlands: elk paneel, elke uitleg, een land, een leger en een vredesvoorstel', async t => {
  for (const kaart of ['europe', 'world']) {
    const { errors, ev } = await open(t);
    const r = await ev(`(async()=>{ ${zaad(3)}; SET.sound = SET.music = false; if('${kaart}' !== MAPNAME) await loadMap('${kaart}'); const me = CN.de ? 'de' : 'deu', zij = CN.de ? 'pl' : 'pol', fr = CN.de ? 'fr' : 'fra'; newGame(me, 1); onGameLoaded(true); G.paused = true; G.fs = null;
      const T = new Set(), pak = () => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT); let n; while(n = w.nextNode()){ if(n.nodeType === 3){ if(!/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) T.add(n.nodeValue.trim()); } else for(const a of ['title', 'aria-label', 'data-tip', 'placeholder']) if(n.hasAttribute(a)) T.add(n.getAttribute(a)); } };
      pak(); G.wg[fr] = G.day + 90; G.ae[fr] = 20; G.relB[fr] = -8; DIPV++; declare(me, zij); for(const p of owned(zij).slice(0, 4)) capture(p, me); buildIdx();
      const alles = () => { for(const k of ['auto', 'prod', 'build', 'spec', 'dip', 'info', 'log', 'ol']){ UI.sheet = k; sheetSig = ''; renderAll(); pak(); } for(const c of [fr, zij]){ UI.sheet = 'dip'; UI.dipC = c; sheetSig = ''; renderAll(); pak(); } UI.sheet = null; for(const p of [CN[fr].cap, CN[zij].cap, CN[me].cap]){ UI.info = p; renderAll(); pak(); } UI.info = null; };
      alles(); UI.army = G.armies[0].id; renderAll(); pak(); act('plan', UI.army, 'att', CN[zij].cap); renderAll(); pak(); UI.army = null; UI.fleet = G.fleets[0].id; renderAll(); pak(); UI.fleet = null;
      G.cards = []; queueCard({k:'offer', e:zij, give:occBy(me, zij).slice(0, 2), s:{fac:1, trib:1, dem:1, dmz:1, nag:1, gov:1}}); UI.sheet = 'dip'; sheetSig = ''; renderAll(); for(const b of document.querySelectorAll('[data-cmd^="ofr:zie"]')) b.click(); renderAll(); pak(); G.cards = []; for(const w of relOf(fr).why) T.add(w[0]);
      for(let i = 0; i < 25; i++){ G.cards = G.cards.filter(c => !ntfUrg(c)); moveUnits(1); G.day++; dailyTick(); renderAll(); pak(); } alles();
      const nl = /(^|[^a-zà-ÿ])(het|een|jij|jouw|jou|je|hun|niet|geen|ook|nog|naar|voor|tegen|meer|minder|erbij|oorlog|vrede|dagen|provincies?|divisies?|leger|legers|vloot|landen|sterren|recente|bang|kies|klik|tik|wordt|worden|heeft|hebben|maar|deze|dit|dat|zonder|alles|hier|daar|waar|vanaf|bij|onder|boven|kaart|spel|bondgenoot|bondgenoten|verdrag|aanval|fabriek|fabrieken|steden|stad|moet|leeg|sluit|jaar|maanden)(?![a-zà-ÿ])/i;
      return {n:T.size, fout:[...T].filter(x => nl.test(x)).map(x => x.slice(0, 90))}; })()`);
    assert.ok(r.n > 700, 'genoeg teksten bekeken: ' + r.n); assert.deepEqual(r.fout, []); assert.deepEqual(errors, []);
  }
});
