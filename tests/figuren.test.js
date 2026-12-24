// De 3D-laag (WebGL 2): de houdingen van de soldaten kloppen, alles wordt echt getekend, en zonder grafische kaart blijft het spel gewoon werken.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { open, waitFor, zaad } = require('./helpers.js');

test('figuren: een soldaat houdt in elke houding zijn eigen maten en zakt niet door de grond', () => {
  global.window = global.window || {};
  const { HDL, HDB, HDRY, hdBlok, hdRij } = require('../js/09e-houding.js'), T = hdBlok(), M = (r, b) => T.d.subarray((r*HDL.N + b)*12, (r*HDL.N + b + 1)*12), plek = m => [m[3], m[7], m[11]], ver = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  for (const k in HDB) for (let r = HDRY[k][0], n = 0; n < HDRY[k][1]; r++, n++) {
    for (let b = 0; b < HDL.N; b++) { const m = M(r, b); assert.ok([...m].every(Number.isFinite), k + ' ' + n + ': alle getallen bestaan'); const l = Math.hypot(m[0], m[4], m[8]), d = m[0]*(m[5]*m[10] - m[6]*m[9]) - m[1]*(m[4]*m[10] - m[6]*m[8]) + m[2]*(m[4]*m[9] - m[5]*m[8]); assert.ok(Math.abs(l - 1) < .001 && Math.abs(d - 1) < .001, k + ' ' + n + ': deel ' + b + ' is alleen gedraaid, niet uitgerekt'); }
    for (const s of [0, 1]) { assert.ok(Math.abs(ver(plek(M(r, 2 + s)), plek(M(r, 4 + s))) - HDL.ba) < .002 && Math.abs(ver(plek(M(r, 6 + s)), plek(M(r, 8 + s))) - HDL.bb) < .002, k + ' ' + n + ': bovenarm en bovenbeen even lang'); assert.ok(M(r, 10 + s)[7] > .015, k + ' ' + n + ': de voet blijft boven de grond'); }
  }
  assert.ok(hdRij('mars', 1.25) < HDRY.mars[0] + HDRY.mars[1] && hdRij('val', 1e6) < HDRY.val[0] + HDRY.val[1] - 1, 'nooit voorbij de laatste stand');
});

// zet de 3D-laag aan, ook al rekent deze browser hem uit zonder grafische kaart
const metGL = { wrap: page => page.addInitScript(() => localStorage.setItem('ve_settings', JSON.stringify({ gl: 1, sound: false, music: false }))) };
const oorlog = `(() => { ${zaad(7)}; SET.easy = false; SET.strat = false; newGame('de', 1); onGameLoaded(true); G.fsHide = 1; nat('de').auto = true; declare('de', 'pl'); for(let i = 0; i < 4 || i < 30 && !G.battles.length; i++){ G.cards = []; moveUnits(1); G.day++; dailyTick(); } G.cards = []; clearToasts(); const b = G.battles[0], q = P[b.t].a; TW = null; V.cx = q[0]; V.cy = q[1]; V.k = .22; clampView(); applyView(); baseDirty = overDirty = true; G.speed = 1; G.paused = false; renderAll(); return G.battles.length; })()`;

test('figuren: legers en gevechten worden in 3D getekend, torens draaien naar hun doel en soldaten zoeken dekking', { timeout: 180000 }, async t => {
  const { page, ev, errors } = await open(t, { viewport: { width: 640, height: 420 }, voor: metGL.wrap });
  assert.ok(await ev(oorlog) > 0, 'er wordt gevochten'); await waitFor(page, 'fgAan() && strijdLaad() && !!FG.tA', 60000);
  // zes seconden strijd: wat er per beeld gebeurt bijhouden
  const r = await ev(`(async () => { const L = [], torens = new Set(), standen = new Set(), plek = new Set(), eind = performance.now() + 25000, k0 = bwKlok; while(bwKlok - k0 < 6000 && performance.now() < eind){ await new Promise(q => requestAnimationFrame(q)); G.cards = []; G.paused = false; UI.sheet = null; for(const s of BWS.values()) for(const k in s.fg || {}){ const q = s.fg[k]; if(q.tr != null) torens.add(q.tr.toFixed(1)); if(q.st) standen.add(q.st); if(k === '0.0') plek.add(Math.round(q.x) + ',' + Math.round(q.y)); } L.push(FG.nb); }
    fgWis(); FG.vuil = true; FG.t = 0; fgBeeld(performance.now(), false); const g = FG.g, w = FG.c.width, h = FG.c.height, d = new Uint8Array(w*h*4); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, d); let vol = 0; for(let i = 3; i < d.length; i += 4) if(d[i] > 200) vol++;
    return {fout:g.getError(), vol:vol/(w*h), mensen:Math.max(...L), torens:torens.size, standen:[...standen], plek:plek.size, laag:FG.stand, sprites:!!BWA.bezig}; })()`);
  assert.equal(r.laag, 2, 'de 3D-laag draait ' + JSON.stringify(r)); assert.ok(await ev('FG.hoek > 0 && FG.hoek <= 3e5'), 'nooit meer dan 300.000 driehoeken per beeld'); assert.equal(r.fout, 0, 'geen WebGL-fouten'); assert.ok(r.vol > .004 && r.vol < .7, 'er staan figuren in beeld, niet een vol vlak ' + JSON.stringify(r));
  assert.ok(r.mensen >= 5, 'soldaten ' + JSON.stringify(r)); assert.ok(r.torens >= 3, 'torens draaien ' + JSON.stringify(r)); assert.ok(r.standen.length >= 3, 'soldaten wisselen van houding ' + JSON.stringify(r)); assert.ok(r.plek >= 3, 'figuren verplaatsen zich in het gevecht'); assert.equal(r.sprites, false, 'de plaatjes zijn dan niet opgehaald');
  // de grafische kaart valt weg (dat kan altijd gebeuren): het spel gaat door met plaatjes
  await ev("FG.g.getExtension('WEBGL_lose_context').loseContext()"); await waitFor(page, 'FG.stand === -1 && BWA.ok', 20000); const n = await ev(`(async () => { let n = 0; const f = bwDraw; bwDraw = (...a) => { n++; return f(...a); }; for(let i = 0; i < 12; i++){ overDirty = true; await new Promise(q => setTimeout(q, 60)); } bwDraw = f; return n; })()`);
  assert.ok(n > 5, 'nu de plaatjes ' + n); assert.deepEqual(errors, []);
});

test('figuren: een leger rijdt nooit door een land waar het niet hoort, en wie rijdt wordt niet opzij geduwd', async t => {
  const { page, ev, errors } = await open(t, { viewport: { width: 1000, height: 640 } });
  // Edirne - Chaskovo en Edirne - Jambol: de rechte lijn loopt door Griekenland
  const r = await ev(`(() => { ${zaad(3)}; SET.easy = false; SET.strat = false; newGame('tr', 1); onGameLoaded(true); G.fsHide = 1; G.paused = true;
    const waar = (x, y, a, b) => [a, b].some(q => hitCtx.isPointInPath(PATH[q], x, y, 'evenodd')) ? null : PIDS.find(q => P[q].c !== P[a].c && P[q].c !== P[b].c && hitCtx.isPointInPath(PATH[q], x, y, 'evenodd')) || null;
    let recht = 0, nu = 0, lang = 0; for(const a of PIDS) for(const b of ADJ[a]){ if(a > b || P[a].c === P[b].c || SEA.has(ek(a, b))) continue; const w = landWeg(a, b, true); if(!w) continue; lang = Math.max(lang, w.l/Math.hypot(P[b].a[0] - P[a].a[0], P[b].a[1] - P[a].a[1])); const A = P[a].a, B = P[b].a; let p = 0, q = 0; for(let i = 1; i < 20; i++){ const g = landPos(a, b, i/20); if(waar(A[0] + (B[0] - A[0])*i/20, A[1] + (B[1] - A[1])*i/20, a, b)) p++; if(waar(g[0], g[1], a, b)) q++; } if(p > 1) recht++; if(q > 1) nu++; }
    const e = PIDS.find(q => P[q].n === 'Edirne'), L = []; for(const n of ADJ[e]) if(P[n].c === 'bg') for(let i = 0; i <= 40; i++){ const g = landPos(e, n, i/40); if(g && waar(g[0], g[1], e, n)) L.push(P[n].n + ' ' + i); }
    const t = landPos(e, ADJ[e].find(n => P[n].c === 'bg'), 1), z = P[ADJ[e].find(n => P[n].c === 'bg')].a; return {recht, nu, lang, L, eind:!t || Math.hypot(t[0] - z[0], t[1] - z[1]) < 1e-6}; })()`);
  assert.ok(r.recht >= 10, 'de rechte lijn gaat vaak door een derde land ' + JSON.stringify(r)); assert.ok(r.nu <= 1, 'de weg eromheen niet ' + JSON.stringify(r)); assert.ok(r.lang < 3, 'geen rare omwegen'); assert.deepEqual(r.L, []); assert.ok(r.eind, 'en hij komt gewoon aan');
  // vier legers rijden door elkaar heen: hun plek in beeld hangt alleen af van hun eigen weg
  await waitFor(page, 'BWA.ok || (overDirty = true, bwLaad(BWA))', 20000);
  const d = await ev(`(async () => { const e = CN.tr.cap, n = ADJ[e].find(q => G.ctrl[q] === 'tr' && !SEA.has(ek(e, q))), U = G.units.filter(u => u.c === 'tr').slice(0, 6); G.units = U; U.forEach((u, i) => { u.att = null; u.loc = i % 2 ? n : e; u.path = [i % 2 ? e : n]; u.prog = 0; }); V.cx = P[e].a[0]; V.cy = P[e].a[1]; V.k = .25; clampView(); applyView(); let duw = 0, k = 0;
    for(let i = 0; i < 30; i++){ for(const u of U) u.prog = i/31; overDirty = true; await new Promise(q => setTimeout(q, 40)); for(const g of Object.values(GROUPS)) if(g.mars && g.st){ k++; duw = Math.max(duw, Math.abs(g.st.sv || 0)); } } return [k, duw]; })()`);
  assert.ok(d[0] > 20, 'er rijden legers ' + d); assert.ok(d[1] < 1, 'niemand wordt opzij geduwd ' + d); assert.deepEqual(errors, []);
});

test('figuren: zonder echte grafische kaart, of als je hem uitzet, tekent het spel plaatjes', async t => {
  const { page, ev, errors } = await open(t, { viewport: { width: 640, height: 420 } });
  await ev(oorlog); await waitFor(page, 'BWA.ok', 20000); assert.deepEqual(await ev(`[FG.stand, fgAan(), FG.top.width, getComputedStyle($('gl')).display]`), [-1, false, 1, 'none'], 'deze browser rekent in software: geen 3D-laag, en ook geen leeg vlak over de kaart'); assert.deepEqual(errors, []);
});

test('figuren: haalt het apparaat het niet, dan eerst minder fijn en daarna plaatjes', async t => {
  const { page, ev, errors } = await open(t, { viewport: { width: 480, height: 320 }, voor: metGL.wrap });
  await ev(oorlog); await waitFor(page, 'fgAan()', 60000); await ev('SET.gl = undefined; window.fgBeeld = fgBeeld; G.paused = true');
  const loop = ms => ev(`(() => { const L = []; let t = FG.t0 + ${ms}; for(let i = 0; i < 400 && FG.stand === 2; i++, t += ${ms}){ FG.actief = true; fgTempo(t); L.push(FG.kw); } return [Math.max(...L), FG.stand]; })()`);
  assert.deepEqual(await loop(16), [0, 2], 'snel genoeg: niets veranderen'); assert.deepEqual(await loop(40), [2, 2], 'aan de trage kant: minder fijn, wel in 3D'); assert.equal(JSON.parse(await ev("localStorage.getItem('ve_3d')")).kw, 2, 'onthouden voor de volgende keer');
  assert.deepEqual(await loop(90), [2, -1], 'veel te traag: plaatjes'); assert.deepEqual(errors, []);
});

test('figuren: img/figuren.json is compleet en niet te groot', () => {
  const j = JSON.parse(fs.readFileSync(path.join(__dirname, '../img/figuren.json'), 'utf8')), kB = require('node:zlib').gzipSync(JSON.stringify(j)).length/1024;
  for (const k of ['tank', 'kanon', 'aa', 'truck', 'boot', 'kon', 'fi', 'cas', 'bo', 'dd', 'cr', 'bb', 'sub', 'scherm', 'man']) { const m = j.mod[k]; assert.ok(m && m.n > 50, k); assert.equal(m.p.length, m.n*6, k + ': elke hoek heeft een plek'); assert.equal(m.m.length, m.n*2, k); assert.equal(m.a.length, m.n, k); }
  assert.ok(kB < 160, 'ingepakt ' + kB.toFixed(0) + ' kB');
});

test('een groep die van samenstelling verandert: een soldaat krijgt nooit de kijkrichting van het voertuig dat er eerst stond', async t => {
  const { errors, ev } = await open(t);
  assert.equal(await ev(`(()=>{ for(let v = -1; v < 16; v++) for(let a = -7; a < 7; a += .1) for(const n of [8, 16]){ const r = bwRi(a, n, v); if(!(Number.isInteger(r) && r >= 0 && r < n)) return [a, n, v, r].join(' '); } return 'goed'; })()`), 'goed');
  assert.deepEqual(errors, []);
});
