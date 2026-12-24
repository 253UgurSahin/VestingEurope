// Berekent de zeegebieden van beide kaarten en schrijft europe-zee.json en world-zee.json.
// Draaien (na een wijziging van een kaart of van de lijst hieronder): node tools/zeegebieden.js
// Nodig: Playwright, zoals voor de tests. De pagina tekent de kaart op een canvas; daarna rekent dit script op dat raster:
//  - elk stuk water hoort bij het dichtstbijzijnde startpunt, over water gemeten (dus niet dwars door Denemarken heen)
//  - vaarroutes tussen gebieden, en van het midden van een gebied naar elke haven, lopen altijd over water
//  - per zeeroute van de kaart: door welke gebieden hij gaat
'use strict';
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const SEAS = {
  europe: { scale: 1, zones: [
    ['noordzee', 'Noordzee', 440, 389], ['kanaal', 'Het Kanaal', 352, 545], ['atlantisch', 'Atlantische Oceaan', 130, 560], ['noorsezee', 'Noorse Zee', 367, 215],
    ['oostzee', 'Oostzee', 640, 400], ['botnisch', 'Botnische Golf', 660, 250], ['westmed', 'Westelijke Middellandse Zee', 470, 800], ['tyrreens', 'Tyrreense Zee', 553, 815],
    ['adriatisch', 'Adriatische Zee', 610, 735], ['egeisch', 'Egeïsche en Ionische Zee', 745, 880], ['zwartezee', 'Zwarte Zee', 945, 680]], links: [] },
  world: { scale: 2, zones: [
    ['noordzee', 'Noordzee', 1323, 143], ['oostzee', 'Oostzee', 1398, 147], ['noorsezee', 'Noorse Zee', 1285, 88], ['barentsz', 'Barentszzee', 1495, 46],
    ['noordatl', 'Noord-Atlantische Oceaan', 1138, 160], ['biskaje', 'Kanaal en Golf van Biskaje', 1262, 208], ['westmed', 'Westelijke Middellandse Zee', 1327, 277], ['oostmed', 'Oostelijke Middellandse Zee', 1432, 315],
    ['zwartezee', 'Zwarte Zee', 1495, 239], ['kaspisch', 'Kaspische Zee', 1617, 250], ['rodezee', 'Rode Zee', 1544, 406], ['perzisch', 'Perzische Golf', 1638, 365],
    ['arabisch', 'Arabische Zee', 1728, 483], ['bengalen', 'Golf van Bengalen', 1919, 486], ['zuidchina', 'Zuid-Chinese Zee', 2106, 486], ['oostchina', 'Oost-Chinese Zee', 2139, 360],
    ['japan', 'Japanse Zee', 2150, 272], ['ochotsk', 'Zee van Ochotsk', 2171, 147], ['filipijnen', 'Filipijnenzee', 2262, 415], ['javazee', 'Javazee', 2100, 690],
    ['timorzee', 'Timorzee', 2140, 750], ['australisch', 'Grote Australische Bocht', 2140, 1033], ['koraalzee', 'Koraalzee', 2385, 758], ['tasman', 'Tasmanzee', 2380, 941],
    ['nwpac', 'Noordwestelijke Stille Oceaan', 2385, 264], ['nopac', 'Noordoostelijke Stille Oceaan', 382, 284], ['centraalpac', 'Centrale Stille Oceaan', 229, 513], ['zuidpac', 'Zuidelijke Stille Oceaan', 611, 819],
    ['middenam', 'Kust van Midden-Amerika', 611, 560], ['caribisch', 'Caribische Zee', 780, 506], ['mexico', 'Golf van Mexico', 688, 414], ['oostkust', 'Amerikaanse oostkust', 887, 361],
    ['labrador', 'Labradorzee', 940, 110], ['middenatl', 'Midden-Atlantische Oceaan', 1055, 420], ['guinee', 'Golf van Guinee', 1300, 651], ['zuidatl', 'Zuid-Atlantische Oceaan', 1177, 880],
    ['zwindisch', 'Zuidwest-Indische Oceaan', 1682, 700], ['indisch', 'Indische Oceaan', 1880, 780]],
    // kanalen en de rand van de kaart: hier raken de gebieden elkaar niet op het raster, maar varen schepen wel door
    links: [['rodezee', 'oostmed'], ['caribisch', 'middenam'], ['nwpac', 'nopac'], ['filipijnen', 'centraalpac'], ['koraalzee', 'centraalpac'], ['westmed', 'biskaje'], ['noordzee', 'oostzee'], ['perzisch', 'arabisch'], ['rodezee', 'arabisch']] }
};
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json' };

function build({ scale: S, zones, links }, map) {   // draait in de pagina
  const w = Math.round(W * S), h = Math.round(H * S), c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true }); x.scale(S, S);
  x.fillStyle = '#f00'; x.fill(BACK, 'evenodd'); for (const q of PIDS) x.fill(PATH[q], 'evenodd');
  const im = x.getImageData(0, 0, w, h).data, N = w * h, sea = new Uint8Array(N); for (let i = 0; i < N; i++) sea[i] = im[i * 4 + 3] < 100 ? 1 : 0;
  // water vlak langs de kust is duurder: schepen houden wat afstand
  const near = new Uint8Array(N); for (let i = 0; i < N; i++) if (sea[i]) { const X = i % w, Y = i / w | 0; for (const [a, b] of [[3, 0], [-3, 0], [0, 3], [0, -3], [2, 2], [-2, -2], [2, -2], [-2, 2]]) { const u = X + a, v = Y + b; if (u >= 0 && v >= 0 && u < w && v < h && !sea[v * w + u]) { near[i] = 1; break; } } }
  const spread = (src, ok, cost, stop) => {   // Dijkstra met emmers, acht richtingen
    const D = new Float32Array(N).fill(1e9), par = new Int32Array(N).fill(-1), B = []; const put = (k, d) => { const j = d | 0; (B[j] ||= []).push(k); };
    for (const k of src) { D[k] = 0; put(k, 0); }
    for (let j = 0; j < B.length; j++) { const L = B[j]; if (!L) continue; B[j] = null; if (stop && stop(D, j)) break;
      for (let a = 0; a < L.length; a++) { const k = L[a]; if ((D[k] | 0) !== j) continue; const X = k % w, Y = k / w | 0;
        for (let dx = -1; dx < 2; dx++) for (let dy = -1; dy < 2; dy++) { if (!dx && !dy) continue; const u = X + dx, v = Y + dy; if (u < 0 || v < 0 || u >= w || v >= h) continue; const m = v * w + u; if (!ok[m]) continue;
          const d = D[k] + (dx && dy ? 1.414 : 1) * cost(m); if (d < D[m] - 1e-3) { D[m] = d; par[m] = k; if ((d | 0) === j) L.push(m); else put(m, d); } } } }
    return { D, par };
  };
  const at = (X, Y) => Math.round(Y * S) * w + Math.round(X * S), bad = [];
  // startpunt dat net op land valt: het dichtstbijzijnde water
  const seed = zones.map(([id, , X, Y]) => { const k = at(X, Y); if (sea[k]) return k; bad.push(id); for (let r = 1; r < 40 * S; r++) for (let a = 0; a < 6.28; a += .3) { const m = k + Math.round(Math.cos(a) * r) + w * Math.round(Math.sin(a) * r); if (sea[m]) return m; } });
  const first = spread(seed, sea, () => 1), zone = new Int16Array(N).fill(-1);
  { const idx = new Map(seed.map((k, i) => [k, i])), find = k => { const st = []; while (zone[k] < 0 && !idx.has(k)) { st.push(k); k = first.par[k]; } const z = idx.has(k) ? idx.get(k) : zone[k]; zone[k] = z; for (const s of st) zone[s] = z; }; for (let k = 0; k < N; k++) if (first.D[k] < 1e9) find(k); }
  // kustprovincies en hun haven: het water het dichtst bij het midden van de provincie
  const coast = {}, port = {};
  for (const p of PIDS) { const cnt = {}, best = {}; for (const g of RINGS[p]) for (let i = 0; i < g.length; i += 2) for (const [a, b] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
      const u = Math.round(g[i] * S) + a, v = Math.round(g[i + 1] * S) + b; if (u < 0 || v < 0 || u >= w || v >= h) continue; const k = v * w + u, z = zone[k]; if (z < 0) continue; cnt[z] = (cnt[z] || 0) + 1;
      const d = Math.hypot(u / S - P[p].a[0], v / S - P[p].a[1]); if (!best[z] || d < best[z][0]) best[z] = [d, k]; }
    const zs = Object.keys(cnt).filter(z => cnt[z] >= 3).sort((a, b) => cnt[b] - cnt[a]); if (zs.length) { coast[p] = zs.map(z => zones[z][0]); port[p] = Object.fromEntries(zs.map(z => [z, best[z][1]])); } }
  // welke gebieden raken elkaar
  const nb = zones.map(() => new Set()); for (let k = 0; k < N - w; k++) { const a = zone[k]; if (a < 0) continue; for (const m of [k + 1, k + w]) { const b = zone[m]; if (b >= 0 && b !== a && m % w) { nb[a].add(b); nb[b].add(a); } } }
  const ix = id => zones.findIndex(z => z[0] === id), extra = [];
  for (const [a, b] of links) { const i = ix(a), j = ix(b); if (!nb[i].has(j)) { extra.push(a + '-' + b); } }
  const los = (a, b) => { const X = a % w, Y = a / w | 0, dx = b % w - X, dy = (b / w | 0) - Y, n = Math.ceil(Math.hypot(dx, dy)); for (let i = 1; i < n; i++) { const k = Math.round(Y + dy * i / n) * w + Math.round(X + dx * i / n); if (!sea[k] || (near[k] && i > 5 && i < n - 5)) return false; } return true; };
  const r1 = v => Math.round(v * 10) / 10, pt = k => [r1((k % w) / S), r1((k / w | 0) / S)];
  const lane = (par, k) => { const full = []; while (k >= 0) { full.push(k); k = par[k]; } full.reverse(); const out = [full[0]]; let i = 0; while (i < full.length - 1) { let j = full.length - 1, st = j - i; while (j > i + 1 && !los(full[i], full[j])) { st = Math.max(1, st >> 1); j = Math.max(i + 1, j - Math.max(1, st >> 2)); } out.push(full[j]); i = j; } return out.map(pt); };
  const out = zones.map(([id, n], i) => ({ id, n, x: pt(seed[i])[0], y: pt(seed[i])[1], nb: {} })), hav = {};
  zones.forEach((z, i) => {
    const tg = [...nb[i]].map(j => seed[j]), hs = PIDS.filter(p => port[p] && port[p][i] != null), all = tg.concat(hs.map(p => port[p][i]));
    const r = spread([seed[i]], sea, m => near[m] ? 2.5 : 1, D => all.every(k => D[k] < 1e9));
    for (const j of nb[i]) if (j > i && r.D[seed[j]] < 1e9) { const l = lane(r.par, seed[j]); out[i].nb[zones[j][0]] = l; out[j].nb[z[0]] = l.slice().reverse(); }
    for (const p of hs) if (r.D[port[p][i]] < 1e9) (hav[p] ||= {})[z[0]] = lane(r.par, port[p][i]);
  });
  for (const e of extra) { const [a, b] = e.split('-').map(ix), A = out[a], B = out[b], edge = Math.abs(A.x - B.x) > W / 2;   // kanaal: recht door; over de datumgrens: via de rand van de kaart
    const l = edge ? [[A.x, A.y], [A.x > B.x ? W : 0, (A.y + B.y) / 2], null, [A.x > B.x ? 0 : W, (A.y + B.y) / 2], [B.x, B.y]] : [[A.x, A.y], [B.x, B.y]]; A.nb[B.id] = l; B.nb[A.id] = l.slice().reverse(); }
  // zeeroutes van de kaart: door welke gebieden (minstens een vijfde van het water op de lijn)
  const rz = ROUTES.map(r => { const c = {}; let t = 0; for (let i = 0; i <= 60; i++) { const k = at(r[2] + (r[4] - r[2]) * i / 60, r[3] + (r[5] - r[3]) * i / 60), z = zone[k]; if (z >= 0) { c[z] = (c[z] || 0) + 1; t++; } }
    let zs = Object.keys(c).filter(z => c[z] >= t / 5).map(z => zones[z][0]); if (!zs.length) { const a = coast[r[0]] || [], b = coast[r[1]] || []; zs = a.filter(z => b.includes(z)).slice(0, 1); if (!zs.length) zs = a.concat(b).slice(0, 1); } return zs; });
  // vlak per gebied, een stukje onder het land door (het land wordt eroverheen getekend, dus de kust klopt altijd)
  const G2 = 3 * S, gw = Math.ceil(w / G2) + 2, gh = Math.ceil(h / G2) + 2, g = new Int16Array(gw * gh).fill(-1);
  for (let j = 1; j < gh - 1; j++) for (let i = 1; i < gw - 1; i++) { const c = {}; for (let a = 0; a < G2; a += S) for (let b = 0; b < G2; b += S) { const u = (i - 1) * G2 + a, v = (j - 1) * G2 + b; if (u < w && v < h) { const z = zone[v * w + u]; if (z >= 0) c[z] = (c[z] || 0) + 1; } } const e = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; if (e) g[j * gw + i] = +e[0]; }
  for (let n = 0; n < 3; n++) { const o = g.slice(); for (let j = 1; j < gh - 1; j++) for (let i = 1; i < gw - 1; i++) { const k = j * gw + i; if (o[k] >= 0) continue; for (const m of [k - 1, k + 1, k - gw, k + gw]) if (o[m] >= 0) { g[k] = o[m]; break; } } }
  zones.forEach((z, i) => {
    const E = new Map(), add = (a, b) => { (E.get(a) || E.set(a, []).get(a)).push(b); }, V = gw + 1;
    for (let r = 0; r < gh; r++) for (let q = 0; q < gw; q++) { const k = r * gw + q; if (g[k] !== i) continue; const a = r * V + q; if (g[k - gw] !== i) add(a, a + 1); if (g[k + 1] !== i) add(a + 1, a + 1 + V); if (g[k + gw] !== i) add(a + 1 + V, a + V); if (g[k - 1] !== i) add(a + V, a); }
    let d = ''; const f = v => { const X = (v % V - 1) * 3, Y = ((v / V | 0) - 1) * 3; return [X, Y]; };
    while (E.size) { const s = E.keys().next().value, ring = []; let v = s; do { ring.push(v); const o = E.get(v), n = o.pop(); if (!o.length) E.delete(v); v = n; } while (v !== s && E.has(v)); if (ring.length < 14) continue;
      // trappetjes glad: het gemiddelde van vijf opeenvolgende hoekpunten, daarna uitdunnen
      const pts = ring.map(f), m = pts.map((_, i2) => { let X = 0, Y = 0; for (let t = -2; t <= 2; t++) { const q = pts[(i2 + t + pts.length) % pts.length]; X += q[0] / 5; Y += q[1] / 5; } return [X, Y]; }), keep = [m[0]];
      for (let t = 1; t < m.length; t++) { const a = keep[keep.length - 1], n = m[(t + 1) % m.length], b = m[t], L = Math.hypot(n[0] - a[0], n[1] - a[1]) || 1; if (Math.abs((n[0] - a[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (n[1] - a[1])) / L > .35 || Math.hypot(b[0] - a[0], b[1] - a[1]) > 40) keep.push(b); }
      d += 'M' + keep.map(q => Math.round(q[0]) + ' ' + Math.round(q[1])).join('L') + 'Z'; }
    out[i].d = d;
  });
  return { bad, extra, isolated: out.filter(z => !Object.keys(z.nb).length).map(z => z.id), noport: PIDS.filter(p => coast[p] && Object.keys(hav[p] || {}).length < coast[p].length), data: { zones: out, coast, hav, rz } };
}

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, q.url === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }).listen(0, '127.0.0.1');
  await new Promise(r => srv.on('listening', r));
  const b = await chromium.launch(), p = await b.newPage(); p.setDefaultTimeout(0);
  await p.goto('http://127.0.0.1:' + srv.address().port + '/');
  await p.waitForFunction(() => window.__VE && !window.__VE.UI.loading);
  for (const map of Object.keys(SEAS)) {
    // de kaart zelf laden, ook als het zeebestand nog niet bestaat
    await p.evaluate(async m => { const d = await (await fetch(MAPS[m].file)).json(); d.zee = { zones: [], coast: {}, hav: {}, rz: d.routes.map(() => []) }; setMap(m, d); }, map);
    const r = await p.evaluate(([s, m, f]) => (0, eval)('(' + f + ')')(s, m), [SEAS[map], map, build.toString()]).catch(async e => { throw e; });
    fs.writeFileSync(path.join(ROOT, map + '-zee.json'), JSON.stringify(r.data) + '\n');
    console.log(map, r.data.zones.length, 'gebieden,', Object.keys(r.data.coast).length, 'kustprovincies · startpunt verschoven:', r.bad.join(' ') || '-', '· kanaal of kaartrand:', r.extra.join(' ') || '-', '· zonder buren:', r.isolated.join(' ') || '-', '· zonder haven:', r.noport.length);
    for (const z of r.data.zones) console.log('  ', z.n, '<->', Object.keys(z.nb).join(' '), '·', Object.values(r.data.coast).filter(c => c.includes(z.id)).length);
  }
  await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
