'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { open, zaad } = require('./helpers.js');
const begin = (c, lv, kaart) => `(async()=>{ ${zaad(5)}; SET.sound = SET.music = false; ${kaart ? `await loadMap('${kaart}');` : ''} newGame('${c}', ${lv}); onGameLoaded(true); G.paused = true; G.fs = null; })()`;
const oorlog = (ik, zij, dagen) => `(()=>{ declare('${ik}', '${zij}'); const n0 = owned('${zij}').length; let d = 0; for(; d < ${dagen} && alive('${zij}'); d++){ while(cardOpen()) resolveCard(G.cards.find(ntfUrg).k === 'surr' ? 'all' : 'no'); for(let i = 0; i < 4; i++) moveUnits(.25); G.day++; dailyTick(); } return {n0, over:owned('${zij}').filter(p => P[p].c === '${zij}').length, d}; })()`;

test('kleine eilanden zijn te veroveren: de generaal van een groot land neemt Kaapverdië en Samoa in', async t => {
  await Promise.all([['fra', 'cpv', 45], ['usa', 'wsm', 60]].map(async ([ik, zij, dagen]) => {
    const { errors, ev } = await open(t); await ev(begin(ik, 1, 'world')); const r = await ev(oorlog(ik, zij, dagen));
    assert.equal(r.over, 0, ik + ' tegen ' + zij + ': ' + JSON.stringify(r)); assert.deepEqual(errors, []);
  }));
});

test('de zeeroute naar een eiland blijft na de verovering, overleeft opslaan en laden, en is weg in een nieuw spel', async t => {
  const { errors, ev } = await open(t); await ev(begin('fra', 1, 'world')); await ev(oorlog('fra', 'cpv', 45));
  const r = await ev(`(async()=>{ const L = G.zee.length, k = ZEEX.length; const s = {map:MAPNAME, G:JSON.parse(JSON.stringify(G))}; await loadSaved(s); const na = [G.zee.length, ZEEX.length, ZEEX.every(([a, b]) => ADJ[a].includes(b) && SEA.has(ek(a, b)))]; newGame('fra', 1); onGameLoaded(true); return [L > 0, k === L, na[0] === L && na[1] === L && na[2], ZEEX.length]; })()`);
  assert.deepEqual(r, [true, true, true, 0]); assert.deepEqual(errors, []);
});
