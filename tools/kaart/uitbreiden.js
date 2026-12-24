// Breidt de Europakaart uit met West-Rusland, Turkije, Cyprus en de Krim (vormen van de wereldkaart, omgerekend).
const fs = require('fs'), pc = require('polygon-clipping'), polylabel = require('polylabel'), {rings} = require('./svg.js'), PR = require('./proj.js');
const R = require('path').join(__dirname, '../../') + '/', OUT = process.argv[2] || R;
// bron: de Europakaart van vóór de uitbreiding, nooit een al uitgebreide versie. Maak die eerst aan met:
//   mkdir -p tools/kaart/bron && git show c3097f5:europe.json > tools/kaart/bron/europe.json && git show c3097f5:europe-hd.json > tools/kaart/bron/europe-hd.json
const SRC = __dirname + '/bron/';
const E = JSON.parse(fs.readFileSync(SRC + 'europe.json')), EH = JSON.parse(fs.readFileSync(SRC + 'europe-hd.json'));
const W = JSON.parse(fs.readFileSync(R + 'world.json')), WH = JSON.parse(fs.readFileSync(R + 'world-hd.json'));
// [wereld-id, land, naam, sterren, stad]
const PLAN = [
  ['rus_44','ru','Moskou',3,'Moskou'], ['rus_43','ru','Sint-Petersburg',3,'Sint-Petersburg'], ['rus_6','ru','Kaliningrad',2,'Kaliningrad'],
  ['rus_5','ru','Karelië',0,''], ['rus_4','ru','Moermansk',0,''], ['rus_1','ru','Smolensk',2,'Smolensk'], ['rus_7','ru','Voronezj',2,'Rostov aan de Don'],
  ['rus_42','ru','Vologda',0,''], ['rus_2','ru','Krasnodar',2,'Krasnodar'], ['rus_40','ru','Kostroma',0,''], ['rus_41','ru','Rjazan',0,''],
  ['rus_21','ru','Wolgograd',2,'Wolgograd'], ['rus_25','ru','Mezen',0,''], ['rus_3','ru','Noord-Kaukasus',0,''], ['rus_31','ru','Astrachan',0,''],
  ['rus_38','ru','Nizjni Novgorod',2,'Nizjni Novgorod'], ['rus_20','ru','Saratov',2,'Samara'], ['rus_45','ru','Kirov',0,''], ['rus_29','ru','Archangelsk',0,''],
  ['rus_37','ru','Kazan',2,'Kazan'], ['rus_46','ru','Komi',0,''], ['rus_27','ru','Nenetsië',0,''],
  ['rus_22','ua','Krim',2,'Sebastopol'],
  ['tur_12','tr','Ankara',3,'Ankara'], ['tur_3','tr','Istanbul',3,'Istanbul'], ['tur_4','tr','Izmir',2,'Izmir'], ['tur_5','tr','Antalya',0,''], ['tur_9','tr','Isparta',0,''],
  ['tur_7','tr','Konya',0,''], ['tur_11','tr','Kırşehir',0,''], ['tur_10','tr','Mersin',0,''], ['tur_2','tr','Samsun',0,''], ['tur_8','tr','Adana',2,'Adana'],
  ['tur_6','tr','Sivas',0,''], ['tur_13','tr','Malatya',0,''], ['tur_15','tr','Diyarbakır',0,''], ['tur_1','tr','Trabzon',0,''], ['tur_0','tr','Hakkâri',0,''], ['tur_14','tr','Kars',0,''],
  ['cyp_0+cyn_0','cy','Nicosia',0,'']   // het hele eiland, ook het noorden (in 1936 één geheel)
];
const NEWC = {ru:{name:'Rusland', cap:'rus_44', f:8, pop:110, col:'#3F6B4A'}, tr:{name:'Turkije', cap:'tur_12', f:5, pop:60, col:'#9DB88A'}, cy:{name:'Cyprus', cap:'cyp_0', f:1, pop:1.2, col:'#CDA856'}};
// buren met een landgrens waarnaar de nieuwe randen worden 'gesnapt' (zodat er geen kiertje ontstaat)
const SNAP = {ru:['fi','ee','lv','lt','pl','by','ua','no'], ua:['ua'], tr:['gr','bg'], cy:[]};
// ---------- hulpfuncties ----------
const toE = p => { const ll = PR.world.invert(p); return ll ? PR.europe(ll) : null; };
const ringArea = r => { let a = 0; for(let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); return a / 2; };
const asMulti = rs => rs.filter(r => r.length >= 3).reduce((acc, r) => acc ? pc.xor(acc, [[close(r)]]) : [[close(r)]], null) || [];
function close(r){ const a = r[0], b = r[r.length - 1]; return a[0] === b[0] && a[1] === b[1] ? r : r.concat([a]); }
const bboxOf = mp => { const b = [1e9, 1e9, -1e9, -1e9]; for(const poly of mp) for(const r of poly) for(const [x, y] of r){ if(x < b[0]) b[0] = x; if(y < b[1]) b[1] = y; if(x > b[2]) b[2] = x; if(y > b[3]) b[3] = y; } return b; };
const segD = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx*dx + dy*dy; let t = L ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L : 0; t = Math.max(0, Math.min(1, t)); const q = [a[0] + t*dx, a[1] + t*dy]; return [Math.hypot(p[0] - q[0], p[1] - q[1]), q]; };
function dp(r, tol){   // Douglas-Peucker op een gesloten ring
  if(r.length < 5) return r;
  const keep = new Uint8Array(r.length); keep[0] = keep[r.length - 1] = 1;
  const st = [[0, r.length - 1]];
  while(st.length){ const [i, j] = st.pop(); let md = -1, mi = -1; for(let k = i + 1; k < j; k++){ const d = segD(r[k], r[i], r[j])[0]; if(d > md){ md = d; mi = k; } } if(md > tol){ keep[mi] = 1; st.push([i, mi], [mi, j]); } }
  return r.filter((_, k) => keep[k]);
}
function enc(mp, tol, scale, dec){   // multipolygon -> "M x y l dx dy ... z" (relatief), zoals de bestaande kaartdata
  let s = '';
  for(const poly of mp) for(const r0 of poly){
    let r = dp(r0, tol); if(r.length < 4) continue;
    const pts = r.slice(0, -1).map(([x, y]) => [+(x * scale).toFixed(dec), +(y * scale).toFixed(dec)]);
    const f = v => (+v.toFixed(dec)).toString();
    s += 'M' + f(pts[0][0]) + ' ' + f(pts[0][1]);
    let px = pts[0][0], py = pts[0][1], first = true, seg = '';
    for(let i = 1; i < pts.length; i++){ const dx = +(pts[i][0] - px).toFixed(dec), dy = +(pts[i][1] - py).toFixed(dec); if(!dx && !dy) continue; seg += (first ? 'l' : (dx < 0 ? '' : ' ')) + f(dx) + (dy < 0 ? '' : ' ') + f(dy); first = false; px = pts[i][0]; py = pts[i][1]; }
    s += seg + 'z';
  }
  return s;
}
// ---------- bestaande provincies als veelhoeken ----------
const OLD = {}; for(const id in E.provinces){ const mp = asMulti(rings(E.provinces[id].d)); OLD[id] = {mp, b:bboxOf(mp), c:E.provinces[id].c}; }
// ---------- nieuwe provincies ----------
const idx = {ru:0, tr:0, cy:0, ua:Object.keys(E.provinces).filter(k => k.startsWith('ua')).length};
const NEW = {}, mapId = {};
let maxX = 0;
for(const [wid, c, name, st, city] of PLAN){
  const rs = wid.split('+').flatMap(w1 => rings(WH.p[w1])).map(r => r.map(([x, y]) => toE([x * WH.g, y * WH.g])).filter(Boolean));
  let mp = asMulti(rs);
  mp = pc.intersection(mp, [[[[0, 0], [1400, 0], [1400, E.h], [0, E.h], [0, 0]]]]);   // binnen de kaart (boven: y = 0)
  if(!mp.length) continue;
  // snappen naar landsgrenzen van bestaande buren
  const nb = Object.entries(OLD).filter(([id, o]) => SNAP[c].includes(o.c) && !(o.b[0] > bboxOf(mp)[2] + 3 || o.b[2] < bboxOf(mp)[0] - 3 || o.b[1] > bboxOf(mp)[3] + 3 || o.b[3] < bboxOf(mp)[1] - 3));
  if(nb.length && !(c === 'tr' && wid !== 'tur_3')){
    const segs = []; for(const [, o] of nb) for(const poly of o.mp) for(const r of poly) for(let i = 1; i < r.length; i++) segs.push([r[i - 1], r[i]]);
    mp = mp.map(poly => poly.map(r => r.map(p => { let bd = 2.2, bq = null; for(const [a, b] of segs){ if(Math.abs(a[0] - p[0]) > 6 && Math.abs(b[0] - p[0]) > 6) continue; const [d, q] = segD(p, a, b); if(d < bd){ bd = d; bq = q; } } return bq || p; })));
    try{ mp = pc.union(mp); }catch(e){}
  }
  // overlap met bestaande provincies eraf
  const bb = bboxOf(mp), ov = Object.values(OLD).filter(o => !(o.b[0] > bb[2] || o.b[2] < bb[0] || o.b[1] > bb[3] || o.b[3] < bb[1]));
  for(const o of ov){ try{ mp = pc.difference(mp, o.mp); }catch(e){} }
  mp = mp.filter(poly => Math.abs(ringArea(poly[0])) > 3);   // geen splinters
  if(!mp.length){ console.log('leeg na knippen', wid); continue; }
  const id = c + (idx[c]++);
  NEW[id] = {wid, c, name, st, city, mp, b:bboxOf(mp)};
  for(const w1 of wid.split('+')) mapId[w1] = id;
  maxX = Math.max(maxX, NEW[id].b[2]);
}
console.log('nieuwe provincies', Object.keys(NEW).length, 'max x', maxX.toFixed(0));
const newW = Math.ceil(Math.max(E.w, maxX + 40));
// de Griekse provincie aan de Evros (de echte landgrens met Turkije)
const EVROS = (() => { const p = PR.europe([26.2, 41.0]); for(const id in OLD){ if(OLD[id].c !== 'gr') continue; for(const poly of OLD[id].mp){ const r = poly[0]; let ins = false; for(let i = 0, j = r.length - 1; i < r.length; j = i++){ const [xi, yi] = r[i], [xj, yj] = r[j]; if(((yi > p[1]) !== (yj > p[1])) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) ins = !ins; } if(ins) return id; } } return null; })();
console.log('Evros-provincie', EVROS, EVROS && E.provinces[EVROS].n);
// ---------- buren: land (afstand < 1,2 px) en zeeroutes ----------
const ALL = Object.assign({}, OLD); for(const id in NEW) ALL[id] = NEW[id];
function minDist(A, B){
  let best = [1e9, null, null];
  const ra = [], rb = []; for(const poly of A.mp) for(const r of poly) ra.push(dp(r, 0.15)); for(const poly of B.mp) for(const r of poly) rb.push(dp(r, 0.15));
  for(const r of ra) for(const p of r) for(const s of rb) for(let i = 1; i < s.length; i++){ const [d, q] = segD(p, s[i - 1], s[i]); if(d < best[0]) best = [d, p, q]; }
  for(const r of rb) for(const p of r) for(const s of ra) for(let i = 1; i < s.length; i++){ const [d, q] = segD(p, s[i - 1], s[i]); if(d < best[0]) best = [d, q, p]; }
  return best;
}
const adj = JSON.parse(JSON.stringify(E.adj)); for(const id in NEW) adj[id] = [];
const routes = E.routes.slice(), near = [];
const ids = Object.keys(NEW);
for(const a of ids) for(const b of Object.keys(ALL)){
  if(a === b || (NEW[b] && b < a)) continue;
  const A = ALL[a], B = ALL[b]; if(A.b[0] > B.b[2] + 70 || B.b[0] > A.b[2] + 70 || A.b[1] > B.b[3] + 70 || B.b[1] > A.b[3] + 70) continue;
  const [d, pa, pb] = minDist(A, B);
  const kerch = (NEW[a] && NEW[a].name === 'Krim' && B.c === 'ru') || (NEW[b] && NEW[b].name === 'Krim' && A.c === 'ru');
  const trgr = (A.c === 'tr' && B.c === 'gr') || (A.c === 'gr' && B.c === 'tr'), island = trgr && !(a === EVROS || b === EVROS);   // Turkije en Griekenland: alleen in Thracië een landgrens
  if(d < 1.2 && !kerch && !island){ adj[a].push(b); adj[b].push(a); }
  else if(d < 70) near.push([d, a, b, pa, pb]);
}
// zeeroutes: per paar landen de kortste oversteek (en Kertsj); Cyprus naar Turkije en Griekenland
const linked = new Set(); near.sort((x, y) => x[0] - y[0]);
const landPair = (a, b) => adj[a].includes(b);
for(const [d, a, b, pa, pb] of near){
  const ca = ALL[a].c, cb = ALL[b].c, k = [ca, cb].sort().join('|');
  const want = (ca === 'cy' || cb === 'cy') ? d < 70 : (k === 'gr|tr' ? d < 25 : (k === 'ru|ua' && (ALL[a].name === 'Krim' || ALL[b].name === 'Krim')) ? d < 8 : false);
  if(!want || linked.has(k) && !(k === 'gr|tr' && linked.size < 99 && [...routes].filter(r => [ALL[r[0]].c, ALL[r[1]].c].sort().join('|') === k).length < 2)) continue;
  if(landPair(a, b)) continue;
  routes.push([a, b, +pa[0].toFixed(1), +pa[1].toFixed(1), +pb[0].toFixed(1), +pb[1].toFixed(1)]); adj[a].push(b); adj[b].push(a); linked.add(k);
}
// ---------- schrijven ----------
const out = JSON.parse(JSON.stringify(E)), outH = JSON.parse(JSON.stringify(EH));
out.w = newW;
for(const c in NEWC){ const cap = mapId[NEWC[c].cap]; out.countries[c] = {name:NEWC[c].name, cap, f:NEWC[c].f, pop:NEWC[c].pop, col:NEWC[c].col}; }
for(const id in NEW){
  const n = NEW[id], big = n.mp.slice().sort((x, y) => Math.abs(ringArea(y[0])) - Math.abs(ringArea(x[0])))[0];
  const a = polylabel(big, 0.5); let ar = 0; for(const poly of n.mp){ ar += Math.abs(ringArea(poly[0])); for(const h of poly.slice(1)) ar -= Math.abs(ringArea(h)); }
  out.provinces[id] = {n:n.name, c:n.c, d:enc(n.mp, 0.25, 1, 1), a:[+a[0].toFixed(1), +a[1].toFixed(1)], ar:+ar.toFixed(1), b:n.b.map(v => +v.toFixed(1))};
  outH.p[id] = enc(n.mp, 0.06, 1 / EH.g, 0);
  if(n.st) out.st[id] = n.st; if(n.city) out.city[id] = n.city;
  const t = W.ter[n.wid.split('+')[0]]; if(t) out.ter[id] = t;
}
out.adj = adj; out.routes = routes;
for(const [a, b, s] of W.riv) if(mapId[a] && mapId[b]) out.riv.push([mapId[a], mapId[b], s]);
// landsomtrek (kust en grenzen) van de nieuwe landen, en de Krim bij Oekraïne
for(const c of ['ru', 'tr', 'cy', 'ua']){
  const parts = Object.values(NEW).filter(n => n.c === c).map(n => n.mp); if(!parts.length) continue;
  const u = c === 'ua' ? parts[0] : pc.union(...parts);
  out.outline += enc(u, 0.25, 1, 1);
  const hp = enc(u, 0.06, 1 / EH.g, 0), bb = bboxOf(u).map(v => +v.toFixed(1));
  if(outH.o[c]){ outH.o[c][0] += hp; const ob = outH.o[c][1]; outH.o[c][1] = [Math.min(ob[0], bb[0]), Math.min(ob[1], bb[1]), Math.max(ob[2], bb[2]), Math.max(ob[3], bb[3])]; }
  else outH.o[c] = [hp, bb];
}
fs.writeFileSync(OUT + 'europe.json', JSON.stringify(out)); fs.writeFileSync(OUT + 'europe-hd.json', JSON.stringify(outH));
console.log('breedte', newW, 'provincies', Object.keys(out.provinces).length, 'landen', Object.keys(out.countries).length, 'routes erbij', routes.length - E.routes.length);
for(const id of ids) console.log(id, NEW[id].name, 'buren:', adj[id].join(','));
for(const r of routes.slice(E.routes.length)) console.log('route', r[0], ALL[r[0]].name || E.provinces[r[0]].n, '↔', r[1], (ALL[r[1]].name || E.provinces[r[1]].n), (Math.hypot(r[4]-r[2], r[5]-r[3]) * E.kmpx).toFixed(0) + ' km');
