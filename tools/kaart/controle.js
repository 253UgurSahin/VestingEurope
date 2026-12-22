// Controleert de kaartbestanden: sluiten de provincies op elkaar aan, kloppen de buren, namen, hoofdsteden, rivieren, zeeroutes en de tabel van oud naar nieuw?
//   node tools/kaart/controle.js [europe|world]      (zonder naam: allebei; tests/kaart.test.js gebruikt dezelfde controle)
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const WORTEL = path.join(__dirname, '../..');
// kleinste oppervlak (op een telefoon nog aan te tikken) en kortste gezamenlijke grens die als buren telt, in kaartpunten
const MAAT = { europe: { klein: 26, grens: .7 }, world: { klein: 3.5, grens: .315 } };
const lees = naam => JSON.parse(fs.readFileSync(path.join(WORTEL, naam + '.json'), 'utf8'));

// een kaartpad (M x y l dx dy … z) naar ringen van hele rasterstappen; m = stappen per eenheid
function ringen(d, m) {
  const uit = []; let r = null, x = 0, y = 0, M = false, n = 0, a = 0;
  for (const [t] of d.matchAll(/[Mlz]|-?\d*\.?\d+/g)) {
    if (t === 'M') { M = true; n = 0; } else if (t === 'l') M = false; else if (t === 'z') { uit.push(r); r = null; } else if (n++ % 2 === 0) a = Math.round(+t * m); else {
      const b = Math.round(+t * m); if (M) { x = a; y = b; r = [[x, y]]; } else { x += a; y += b; r.push([x, y]); }
    }
  }
  return uit;
}
const opp = r => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return s / 2; };
const binnen = (r, x, y) => { let q = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) q = !q; return q; };

function controle(naam) {
  const K = lees(naam), H = lees(naam + '-hd'), O = lees(naam + '-oud'), P = K.provinces, C = K.countries, ids = Object.keys(P), fout = [], { klein, grens } = MAAT[naam], f = (ok, s) => { if (!ok) fout.push(s); }, nm = p => P[p] ? P[p].c + ' ' + P[p].n : '?' + p;
  // --- vormen: elke zijde ligt óf tussen precies twee provincies, óf aan de buitenrand (dan staat hij in de omtrek van het land) ---
  const zij = new Map(), S = 100000, sl = (a, b) => (a[0] * S + a[1]) + '>' + (b[0] * S + b[1]), R = {}, gemeen = new Map(), paar = (a, b) => a < b ? a + '|' + b : b + '|' + a;
  for (const p of ids) {
    R[p] = ringen(P[p].d, 10); let ar = 0;
    for (const r of R[p]) { ar += opp(r); for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const k = sl(r[j], r[i]); f(!zij.has(k), `overlap: ${nm(p)} en ${nm(zij.get(k))} hebben dezelfde zijde`); zij.set(k, p); } }
    ar = Math.abs(ar) / 100; f(ar >= klein, `te klein: ${nm(p)} ${ar.toFixed(1)}`); f(Math.abs(ar - P[p].ar) < 1.5 + .06 * ar, `oppervlak klopt niet: ${nm(p)} ${ar.toFixed(1)} staat als ${P[p].ar}`);
    const [ax, ay] = P[p].a; f(R[p].reduce((n, r) => n + binnen(r, ax * 10, ay * 10), 0) % 2 === 1, `naamplek ligt buiten ${nm(p)}`);
    const xs = R[p].flat().map(q => q[0] / 10), ys = R[p].flat().map(q => q[1] / 10); [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].forEach((v, i) => f(Math.abs(v - P[p].b[i]) < .06, `kader klopt niet: ${nm(p)}`));
  }
  const buiten = new Map(); let rand = 0;
  for (const [k, p] of zij) {
    const [a, b] = k.split('>').map(v => [Math.round(v / S), ((+v % S) + S) % S]), q = zij.get(b[0] * S + b[1] + '>' + (a[0] * S + a[1]));
    if (q === undefined) { buiten.set(k, p); rand++; } else if (q !== p) gemeen.set(paar(p, q), (gemeen.get(paar(p, q)) || 0) + Math.hypot(a[0] - b[0], a[1] - b[1]) / 20);
  }
  // de omtrek (alle landen achter elkaar) bestaat uit dezelfde buitenranden plus de grenzen tussen landen: niets meer, niets minder
  let om = 0; const lz = new Set(); for (const [k, p] of zij) { const [a, b] = k.split('>'), q = zij.get(b + '>' + a); if (q === undefined || P[q].c !== P[p].c) lz.add(k); }
  for (const r of ringen(K.outline, 10)) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { om++; f(lz.has(sl(r[j], r[i])), 'omtrek wijkt af van de provincies'); }
  f(om === lz.size, `omtrek mist zijden: ${om} van ${lz.size}`);
  // een los stukje land hoort een eiland te zijn (of een echte enclave, zoals Likoma van Malawi in Mozambikaans water): grenst het aan een ander van hetzelfde land, dan is het een vergeten splinter
  let splinters = 0; for (const p of ids) { const rs = R[p].filter(r => opp(r) > 0 === opp(R[p][0]) > 0).sort((a, b) => Math.abs(opp(b)) - Math.abs(opp(a))); for (const r of rs.slice(1)) { let vast = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (P[zij.get(sl(r[i], r[j]))]?.c === P[p].c) vast++; if (vast > r.length * .5 && Math.abs(opp(r)) / 100 < klein) { splinters++; fout.push(`losse splinter van ${nm(p)}: ${(Math.abs(opp(r)) / 100).toFixed(1)}`); } } }
  // --- buren en zeeroutes ---
  const zee = new Set(K.routes.map(r => paar(r[0], r[1])));
  for (const p of ids) { const l = K.adj[p] || []; f(new Set(l).size === l.length && !l.includes(p), `dubbele buur bij ${nm(p)}`); for (const q of l) { f(P[q] && K.adj[q].includes(p), `buren niet wederzijds: ${nm(p)} en ${nm(q)}`); f(gemeen.has(paar(p, q)) || zee.has(paar(p, q)), `buren zonder grens of zeeroute: ${nm(p)} en ${nm(q)}`); } f(l.length > 0, `geen enkele buur: ${nm(p)}`); }
  for (const [k, l] of gemeen) if (l > grens * 1.6) { const [p, q] = k.split('|'); f(K.adj[p].includes(q), `delen ${l.toFixed(1)} grens maar zijn geen buren: ${nm(p)} en ${nm(q)}`); }
  for (const r of K.routes) f(P[r[0]] && P[r[1]] && K.adj[r[0]].includes(r[1]) && r.length === 6 && r.slice(2).every(Number.isFinite), `zeeroute klopt niet: ${nm(r[0])} - ${nm(r[1])}`);
  // --- namen, landen, sterren, rivieren, terrein ---
  const namen = new Set(); for (const p of ids) { const k = P[p].c + '|' + P[p].n.toLowerCase(); f(P[p].n && P[p].n === P[p].n.trim() && !namen.has(k), `naam leeg of dubbel: ${nm(p)}`); namen.add(k); f(C[P[p].c], `onbekend land bij ${nm(p)}`); }
  for (const c in C) { f(P[C[c].cap]?.c === c, `hoofdstad klopt niet: ${c}`); f(C[c].n0 > 0 && C[c].s0 >= C[c].n0, `oude maten ontbreken: ${c}`); }
  for (const p in K.st) f(P[p] && (K.st[p] === 2 || K.st[p] === 3) && K.city[p], `ster klopt niet: ${nm(p)}`);
  for (const p in K.city) f(P[p] && K.st[p], `stad zonder ster: ${nm(p)}`);
  for (const p in K.ter) f(P[p] && 'mhdw'.includes(K.ter[p]), `terrein klopt niet: ${nm(p)}`);
  for (const [a, b, s] of K.riv) f(P[a] && P[b] && gemeen.has(paar(a, b)) && K.adj[a].includes(b) && (s === 1 || s === 2), `rivier zonder grens: ${nm(a)} en ${nm(b)}`);
  // --- de scherpe versie: dezelfde provincies, bijna hetzelfde oppervlak ---
  const mh = Math.round(1 / H.g); f(Object.keys(H.p).length === ids.length, 'scherpe versie heeft andere provincies'); for (const p of ids) if (H.p[p]) { const a = Math.abs(ringen(H.p[p], 1).reduce((s, r) => s + opp(r), 0)) / mh / mh; f(Math.abs(a - P[p].ar) < 1.5 + .05 * a, `scherpe versie wijkt af: ${nm(p)} ${a.toFixed(1)} tegen ${P[p].ar}`); } else fout.push(`ontbreekt in de scherpe versie: ${nm(p)}`);
  for (const c in C) f(H.o[c], `omtrek van ${c} ontbreekt in de scherpe versie`);
  // --- de tabel van oud naar nieuw: elke nieuwe provincie komt uit precies één oude, van hetzelfde land ---
  f(O.naar === K.mv, `tabel is voor versie ${O.naar}, de kaart is ${K.mv}`); const uit = new Map(); for (const o in O.p) { f(O.p[o].length > 0, `oude provincie ${o} is verdwenen`); O.p[o].forEach((p, i) => { f(P[p], `tabel wijst naar onbekende ${p}`); if (i === 0 && uit.has(p)) return; f(!uit.has(p) || O.p[o].length === 1, `${nm(p)} komt uit twee oude provincies`); uit.set(p, o); }); }
  for (const p of ids) f(uit.has(p), `niet in de tabel: ${nm(p)}`); f(Object.values(C).reduce((s, c) => s + c.n0, 0) === Object.keys(O.p).length, 'oude aantallen kloppen niet met de tabel');
  return { fout, provincies: ids.length, landen: Object.keys(C).length, buren: ids.reduce((s, p) => s + K.adj[p].length, 0) / 2, routes: K.routes.length, rivieren: K.riv.length, rand, splinters, versie: K.mv, ruw: fs.statSync(path.join(WORTEL, naam + '.json')).size };
}

module.exports = { controle, ringen };
if (require.main === module) for (const naam of process.argv[2] ? [process.argv[2]] : ['europe', 'world']) {
  const { fout, ...r } = controle(naam); console.log(naam, JSON.stringify(r)); for (const s of fout.slice(0, 40)) console.log('  FOUT', s); console.log(fout.length ? `  ${fout.length} fouten` : '  in orde'); if (fout.length) process.exitCode = 1;
}
