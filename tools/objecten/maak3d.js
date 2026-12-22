'use strict';
/* Maakt img/figuren.json: dezelfde 3D-modellen als op de plaatjes (modellen.js), maar nu als driehoeken die het spel zelf tekent met de
   grafische kaart (js/09d-figuren.js). Daardoor draaien, veren, richten en marcheren ze vloeiend. Draaien: node tools/objecten/maak3d.js
   Het ingewikkelde werk gebeurt hier, zodat het spel er niets meer aan hoeft te rekenen: welke driehoeken zie je nooit (weg), hoeveel hemel
   ziet elk punt (dat maakt naden en wielkasten donker), en in welke volgorde kan het zo dat van ver alleen de grote delen nodig zijn.
   Alles staat als gewone letters in het bestand (één of twee tekens per getal): dat pakt een webserver heel klein in. */
const fs = require('fs'), path = require('path'), vm = require('vm'), dir = __dirname, HUIS = path.join(dir, '../..');
const c = vm.createContext({console, Math, module:undefined}); vm.runInContext(['teken.js', 'modellen.js', 'bewegen.js'].map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n') + '\n;globalThis.uit = {O3, O3Mesh, O3MAT, MOD, BEW, VLOOT, kaal, o3koepel, o3tri};', c);
const {O3, O3Mesh, O3MAT, MOD, kaal, o3koepel, o3tri} = c.uit, {hdBlok, HDRY} = require(path.join(HUIS, 'js/09e-houding.js')); O3.spel = true;
const blok = hdBlok(), stand = (k, i) => Array.from({length:13}, (_, b) => Array.from(blok.d.subarray(((HDRY[k][0] + i)*13 + b)*12, ((HDRY[k][0] + i)*13 + b + 1)*12)));
const MODEL = {tank:kaal('tank'), kanon:kaal('art'), aa:kaal('aa'), truck:kaal('mot'), boot:m => MOD.mar(m), kon:m => MOD.kon(m), fi:m => MOD.fi(m), cas:m => MOD.cas(m), bo:m => MOD.bo(m), dd:m => MOD.dd(m), cr:m => MOD.cr(m), bb:m => MOD.bb(m), sub:m => MOD.sub(m), scherm:m => MOD.koepel(m), man:m => MOD.soldaat(m, stand('sta', 0))};
const VLIEGT = {fi:1, cas:1, bo:1, scherm:1}, WEG = {schuim:1, prop:1, prop2:1, rook:1};   // doorzichtige delen van de plaatjes: in het spel eigen effecten
const ABC = Array.from({length:127}, (_, i) => i).filter(i => i >= 35 && i !== 92).map(i => String.fromCharCode(i)), NA = ABC.length;   // 91 tekens zonder aanhalingsteken en backslash
const een = v => ABC[Math.max(0, Math.min(NA - 1, Math.round(v)))], twee = v => { v = Math.max(0, Math.min(NA*NA - 1, Math.round(v))); return ABC[Math.floor(v/NA)] + ABC[v % NA]; }, zig = v => v < 0 ? -2*v - 1 : 2*v;
const MAT = {helm:.35, staal:.5};   // in het klein glimt blank staal al gauw als een spiegel
const mats = [], matNr = k => { let i = mats.indexOf(k); if(i < 0){ i = mats.length; mats.push(k); } return i; };
// welke driehoeken kun je ooit zien? Vanuit een heleboel kanten kijken (ook vanaf de zon, voor de schaduw), met de toren in allerlei standen
function zichtbaar(m, naam){
  const nt = m.m.length, gezien = new Uint8Array(nt), N = 420, P = m.p; let R = .5; for(let i = 0; i < nt*3; i++) R = Math.max(R, Math.hypot(P[i*3], P[i*3+1], P[i*3+2])); const sc = N/(2.1*R), delen = Object.keys(m.delen), rust = m.delen, K = VLIEGT[naam] ? 150 : 90; let zaad = 1; const rnd = () => { zaad = (zaad*16807) % 2147483647; return zaad/2147483647; };
  for(let v = 0; v < K; v++){
    const yaw = v*2.39996, pit = v % 5 === 4 ? 1.02 : VLIEGT[naam] ? -.35 + 1.7*rnd() : .45 + .42*rnd(), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit), id = new Int32Array(N*N).fill(-1), zb = new Float32Array(N*N).fill(-1e9), dr = {}; delen.forEach(d => { dr[d] = v % 3 ? (rnd() - .5)*(naam === 'aa' || /^t\d/.test(d) ? 1.2 : 6.28) : 0; });
    const q = i => { let x = P[i*3], y = P[i*3+1], z = P[i*3+2], d = m.q[Math.floor(i/3)]; if(naam !== 'man'){ if(d === 'loop' && rust.loop.in) d = rust.loop.in; if(d && d !== 'loop'){ const M = rust[d].M, a = dr[d], C = Math.cos(a), S = Math.sin(a), X = x - M[3], Z = z - M[11]; x = M[3] + C*X + S*Z; z = M[11] - S*X + C*Z; } } const X = cy*x + sy*z, Z = -sy*x + cy*z; return [N/2 + X*sc, N/2 - (y*cp - Z*sp)*sc, y*sp + Z*cp]; };
    for(let t = 0; t < nt; t++) o3tri(q(t*3), q(t*3+1), q(t*3+2), N, (k, z) => { if(z > zb[k] + 1e-5){ zb[k] = z; id[k] = t; } }); for(const t of id) if(t >= 0) gezien[t] = 1;
  }
  return gezien;
}
const M = {}; let som = [0, 0];
for(const naam in MODEL){
  const m = new O3Mesh(); MODEL[naam](m); const nt = m.m.length, delen = Object.keys(m.delen), hemel = o3koepel(Object.assign(Object.create(Object.getPrototypeOf(m)), m, {m:m.m.map(k => WEG[k] || k === 'prop3' ? 'rook' : k)}), 64, 230), ziet = zichtbaar(m, naam), P = m.p, NR = m.n;
  let R = 0; const punt = i => [P[i*3], P[i*3+1], P[i*3+2]], inv = naam === 'man' ? delen.map(d => m.delen[d].M) : null;
  const lok = (v, d, ri) => { if(!inv || !d) return v; const M = inv[d - 1], a = ri ? v : [v[0] - M[3], v[1] - M[7], v[2] - M[11]]; return [M[0]*a[0] + M[4]*a[1] + M[8]*a[2], M[1]*a[0] + M[5]*a[1] + M[9]*a[2], M[2]*a[0] + M[6]*a[1] + M[10]*a[2]]; };
  const T = []; for(let t = 0; t < nt; t++){ if(WEG[m.m[t]] || !ziet[t] && m.m[t] !== 'prop3') continue; const d = m.q[t] ? delen.indexOf(m.q[t]) + 1 : 0, A = [0, 1, 2].map(e => punt(t*3 + e)); if(Math.hypot(...[0, 1, 2].map(e => { const u = A[1].map((v, i) => v - A[0][i]), w = A[2].map((v, i) => v - A[0][i]); return u[(e+1)%3]*w[(e+2)%3] - u[(e+2)%3]*w[(e+1)%3]; })) < 1e-7) continue; T.push({t, d, mt:matNr(m.m[t]), glas:m.m[t] === 'prop3', A}); }
  // losse onderdelen (alles wat aan elkaar vastzit), het grootste eerst: van ver tekent het spel alleen het begin van de lijst
  const vader = new Map(), zoek = k => { while(vader.get(k) !== k){ vader.set(k, vader.get(vader.get(k))); k = vader.get(k); } return k; }, sl = (p, o) => p.map(v => Math.round(v*4000)).join() + '|' + o.d + '|' + o.mt;
  for(const o of T){ const k = o.A.map(p => sl(p, o)); for(const q of k) if(!vader.has(q)) vader.set(q, q); for(const q of k) vader.set(zoek(q), zoek(k[0])); }
  const stuk = new Map(); for(const o of T){ const k = zoek(sl(o.A[0], o)); let s = stuk.get(k); if(!s) stuk.set(k, s = {L:[], lo:[9, 9, 9], hi:[-9, -9, -9]}); s.L.push(o); for(const p of o.A) for(let e = 0; e < 3; e++){ s.lo[e] = Math.min(s.lo[e], p[e]); s.hi[e] = Math.max(s.hi[e], p[e]); } }
  for(const s of stuk.values()){ const a = s.hi.map((v, e) => v - s.lo[e]).sort((x, y) => y - x); s.g = Math.sqrt(a[0]*a[1]); s.glas = s.L[0].glas; }
  const S = [...stuk.values()].sort((a, b) => a.glas - b.glas || b.g - a.g);
  // punten samenvoegen, in de volgorde waarin ze voor het eerst nodig zijn
  const V = [], ix = new Map(), I = [], lod = []; let ng = 0;
  for(const s of S){ if(!s.glas){ for(const g of [.24, .15, .1, .07, .045]) if(s.g < g && !lod.some(l => l[0] === g)) lod.push([g, I.length]); }
    for(const o of s.L){ for(let e = 0; e < 3; e++){ const i = o.t*3 + e, p = lok(o.A[e], o.d), n = lok([NR[i*3], NR[i*3+1], NR[i*3+2]], o.d, true), w = m.e[i], k = p.map(v => Math.round(v*2600)).join() + '/' + n.map(v => Math.round(v*24)).join() + '/' + o.d + '/' + o.mt + '/' + Math.round(w*400); let j = ix.get(k); if(j == null){ j = V.length; ix.set(k, j); const ao = hemel(...o.A[e], NR[i*3], NR[i*3+1], NR[i*3+2]); V.push({p, n, d:o.d, mt:o.mt, ao, w}); } I.push(j); } } if(s.glas) ng += s.L.length*3; }
  for(const v of V) R = Math.max(R, ...v.p.map(Math.abs)); let W = 0; for(const v of V) W = Math.max(W, v.w); const q = 4095/R; let sp = '', sn = '', sa = '', sw = '', si = '', o = [0, 0, 0], hoog = 0; const lopen = [];
  for(const v of V){ const a = v.p.map(x => Math.round(x*q)); for(let e = 0; e < 3; e++) sp += twee(zig(((a[e] - o[e] + 4096) % 8192 + 8192) % 8192 - 4096)); o = a; const l = Math.abs(v.n[0]) + Math.abs(v.n[1]) + Math.abs(v.n[2]); let x = v.n[0]/l, y = v.n[2]/l; if(v.n[1] < 0) [x, y] = [(1 - Math.abs(y))*(x < 0 ? -1 : 1), (1 - Math.abs(x))*(y < 0 ? -1 : 1)]; sn += een((x*.5 + .5)*(NA - 1)) + een((y*.5 + .5)*(NA - 1)); sa += een(v.ao*(NA - 1)); if(W) sw += twee(v.w/W*(NA*NA - 1)); const r = lopen[lopen.length - 1]; if(r && r[0] === v.mt && r[1] === v.d) r[2]++; else lopen.push([v.mt, v.d, 1]); }
  for(const j of I){ let d = hoog - j; if(d === 0) hoog++; while(d >= NA - 1){ si += ABC[NA - 1]; d -= NA - 1; } si += ABC[d]; }
  M[naam] = {r:+R.toFixed(5), n:V.length, p:sp, m:sn, a:sa, ...(W ? {w:sw, wm:+W.toFixed(5)} : {}), i:si, t:lopen.flat(), g:ng, l:lod.map(l => [l[0], l[1]]), d:delen.map(d => { const D = m.delen[d], X = D.M; return [d, D.in ? delen.indexOf(D.in) + 1 : 0, ...(naam === 'man' ? [] : [X[3], X[7], X[11], Math.atan2(-X[8], X[0]), Math.asin(Math.max(-1, Math.min(1, X[4])))].map(v => +v.toFixed(4)))]; })};
  som[0] += I.length/3; som[1] += V.length; console.log(naam.padEnd(7), String(nt).padStart(6), '→', String(I.length/3).padStart(5), 'driehoeken', String(V.length).padStart(5), 'punten', stuk.size, 'delen', 'lod', lod.map(l => l[0] + ':' + l[1]/3).join(' '), 'R', R.toFixed(2));
}
const uit = path.join(HUIS, 'img/figuren.json'), rond = v => +v.toFixed(4), tekst = JSON.stringify({v:1, mat:mats.map(k => { const q = O3MAT[k]; return {k, c:q.col.map(rond), l:q.c, s:+(q.s*(MAT[k] ?? 1)).toFixed(3), g:q.g, e:q.e, t:q.t || '', ...(q.col2 ? {d:q.col2.map(rond), v:q.vlek ?? .8} : {}), ...(q.stof === 0 ? {z:1} : {})}; }), mod:M});
fs.writeFileSync(uit, tekst); console.log('img/figuren.json', Math.round(tekst.length/1024) + ' kB, ingepakt', Math.round(require('zlib').gzipSync(tekst, {level:9}).length/1024) + ' kB,', som[0], 'driehoeken', som[1], 'punten,', mats.length, 'materialen');
