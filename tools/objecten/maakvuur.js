'use strict';
/* Maakt img/vuur.webp (explosies, inslagen, luchtafweer, rook, vlammen, mondingsvuur). Draaien: node tools/objecten/maakvuur.js [soort ...]
   Nodig: gcc (de rekenkern staat in rookkamer.c) en Playwright (net als voor de tests). Duurt een paar minuten; de uitgerekende soorten
   worden bewaard in de map van VUURMAP (anders de tijdelijke map), dus na een kleine wijziging hoeft alleen die soort opnieuw.
   De plaats van elk beeldje volgt uit SOORT hieronder; dezelfde maten staan in VUUR in js/15a-strijd.js (dit script drukt ze af).
   img/atoom.webp komt uit maakatoom.js. */
const { chromium } = require('playwright'), { execFileSync } = require('child_process'), crypto = require('crypto'), fs = require('fs'), os = require('os'), path = require('path');
const BREED = 2048, map = process.env.VUURMAP || path.join(os.tmpdir(), 'vesting-vuur'), kern = path.join(map, 'rookkamer');
// cel = beeldpunten per beeldje, n = beeldjes, duur in seconden, kromme > 1 = in het begin meer beeldjes per seconde
const KNAL = {cel:[144, 144], n:28, duur:1.25, kromme:1.45, voet:[.5, .74], p:{n:112, breed:3, hoog:2.8, schaal:49, dt:.4, fel:1.25, op:13, koel:1.6, turbt:.17, knalt:.036, rem:2.4, vlek:.4}};
const AARDE = {cel:[144, 144], n:22, duur:1, kromme:1.25, voet:[.5, .82], p:{n:112, breed:3.9, hoog:2.9, schaal:37, kernen:3, r0:.055, knal:170, knalt:.036, v0:16, turb:1500, turbt:.2, stofr:.7, op:8, koel:5, dg:1.35, veeg:.022, kkorrel:'#4A3A2A', kstof:'#7D6B52'}};
const LUCHT = {cel:[96, 96], n:16, duur:.95, kromme:1.4, voet:[.5, .5], p:{n:96, breed:2.1, hoog:2.1, lucht:1, schaal:41, turb:1800, turbt:.2, adiabaat:.12, verdun:.1, roet:1.3, roetk:1.6, op:1, stof:0, weg:2, weg2:5, wegna:.35, kroet:'#24211F', knalt:.036}};
const ROOK = {cel:[96, 96], n:12, duur:1.7, kromme:1.2, voet:[.5, .5], p:{n:80, breed:2.3, hoog:2.3, lucht:1, schaal:44, kernen:4, r0:.17, knal:60, knalt:.05, v0:4, turb:130, turbt:1, turbf:5, knalf:10, koel:30, roet:1, roetk:.3, op:0, stof:0, kroet:'#B9B4AC', weg:.9, weg2:1.6, wegna:.25, fel:0, dt:0, gloei:0, dik:15, vanaf:.09}};
const SOORT = {
  knal:{...KNAL, p:{...KNAL.p, zaad:5, knal:170, v0:20, turb:2200, turbf:7, adiabaat:.08, verdun:.15, knalf:20, r0:.135, roetk:1.1}},
  knal2:{...KNAL, p:{...KNAL.p, zaad:3, knal:170, v0:20, turb:2500, turbt:.15, turbf:8, adiabaat:.08, verdun:.16, knalf:24, r0:.135, rem:2.6, op:12}},
  knal3:{...KNAL, p:{...KNAL.p, zaad:8, knal:190, v0:24, turb:2600, turbf:6, adiabaat:.07, verdun:.12, knalf:18, r0:.13, op:14, koel:1.5}},
  aarde:{...AARDE, soort:'aarde', p:{...AARDE.p, zaad:3, korrels:80000, stralen:30, v1:7, mm:.5, zwaartekracht:10, hoek0:.82, stof:9}},
  aarde2:{...AARDE, soort:'aarde', p:{...AARDE.p, zaad:7, korrels:70000, stralen:40, v1:7.4, mm:.62, zwaartekracht:11, bundel:.065, stof:10, los:.05, hoek0:.8}},
  water:{soort:'water', cel:[112, 144], n:22, duur:1.15, kromme:1.2, voet:[.5, .88], p:{n:112, breed:3.7, hoog:3.6, schaal:31, kernen:0, kkorrel:'#D5E3EA', kstof:'#DDE8EC', stof:0, korrels:100000, stralen:34, v1:8.8, mm:.62, zwaartekracht:10, hoek0:1.08, hoek1:1.55, bundel:.05, veeg:.03, los:.04, zaad:9, dg:1.2}},
  lucht:{...LUCHT, p:{...LUCHT.p, zaad:3, kernen:4, r0:.075, knal:170, v0:14, turbf:11, knalf:26, koel:7}},
  lucht2:{...LUCHT, p:{...LUCHT.p, zaad:12, kernen:5, r0:.08, knal:160, v0:18, turbf:10, knalf:22, koel:9}},
  rook:{...ROOK, p:{...ROOK.p, zaad:3}}, rook2:{...ROOK, p:{...ROOK.p, zaad:11}}, rook3:{...ROOK, p:{...ROOK.p, zaad:19}},
  // loopt rond: de laatste beeldjes vloeien over in de eerste
  vlam:{soort:'vlam', cel:[80, 112], n:20, duur:2.35, kromme:1, lus:5, voet:[.5, .92], p:{n:88, breed:2, hoog:2.9, lus:1, kernen:0, vanaf:.9, r0:.27, brand:1.6, heet:.5, roet:.2, roetk:.5, turb:75, turbt:9, turbf:5, krul:6, stof:0, weg:2.4, wegna:0, schaal:44, rem:.8, dt:.3, op:26, koel:.95, lust:.72, lusop:24, uitz:.25, lusin:70}},
  // wijst naar rechts; het spel draait het in de goede richting
  mond:{soort:'mond', cel:[112, 64], n:6, duur:.11, kromme:1, voet:[.5, .5], anker:[.125, .5], p:{n:104, breed:1.8, hoog:1.2, lucht:1, kernen:0, schaal:78, vanaf:.008, knalt:.03, turbt:.12, turbf:9, koel:7, roet:.4, roetk:.3, op:1, stof:0, weg:5, wegna:.06, adiabaat:.1, verdun:.15, kroet:'#8A837A', v0:55, r0:.075, rem:9, knal:70, turb:300}}
};
function reken(k){   // één soort uitrekenen: geeft losse beeldjes (RGBA)
  const s = SOORT[k], [w, h] = s.cel, p = {...s.p, celb:w, celh:h, beelden:s.n + (s.lus || 0), duur:s.duur, kromme:s.kromme, voetx:s.voet[0], voety:s.voet[1]}, arg = Object.entries(p).map(([a, b]) => a + '=' + b);
  const naam = path.join(map, k + '-' + crypto.createHash('sha1').update(fs.readFileSync(path.join(__dirname, 'rookkamer.c')) + arg.join(' ')).digest('hex').slice(0, 12) + '.raw');
  if(!fs.existsSync(naam)){ const t = Date.now(); execFileSync(kern, [s.soort || 'knal', naam + '.deel', ...arg], {stdio:['ignore', 'inherit', 'pipe'], env:{...process.env, OMP_WAIT_POLICY:'passive'}}); fs.renameSync(naam + '.deel', naam); console.log(k, 'uitgerekend in', ((Date.now() - t)/1000).toFixed(0) + ' s'); }
  const b = fs.readFileSync(naam), M = w*h*4, L = []; for(let i = 0; i < b.length/M; i++) L.push(new Uint8Array(b.subarray(i*M, i*M + M)));
  for(let i = 0; i < (s.lus || 0); i++){ const f = (i + 1)/(s.lus + 1), A = L[i], B = L[s.n + i]; for(let q = 0; q < M; q += 4){ const a = A[q+3]*f, c = B[q+3]*(1 - f), t = a + c; for(let e = 0; e < 3; e++) A[q+e] = t ? (A[q+e]*a + B[q+e]*c)/t : 0; A[q+3] = t; } } L.length = s.n;
  let rand = 0; for(const im of L) for(let q = 0; q < w*h; q++){ const x = q % w, y = q/w | 0; if((x === 3 || x === w - 4 || y === 3) && im[q*4+3] > rand) rand = im[q*4+3]; } if(rand > 140) console.log('LET OP:', k, 'loopt tegen de rand (' + rand + ')');
  for(const im of L) for(let q = 0; q < w*h; q++){ const x = q % w, y = q/w | 0, d = Math.min(k === 'mond' ? 9 : x, w - 1 - x, y, h - 1 - y)/9; if(d < 1) im[q*4+3] *= d*d*(3 - 2*d); }   // dooft uit naar de rand: nooit een rechte snee
  return L;
}
(async () => {
  fs.mkdirSync(map, {recursive:true}); execFileSync('gcc', ['-O3', '-march=native', '-ffast-math', '-fopenmp', '-o', kern, path.join(__dirname, 'rookkamer.c'), '-lm'], {stdio:'inherit'});
  const alleen = process.argv.slice(2); if(alleen.length){ alleen.forEach(reken); return; }
  let x = 0, y = 0, rij = 0; const vak = []; for(const [k, s] of Object.entries(SOORT)){ const [w, h] = s.cel; if(x && (x + w > BREED || h > rij)){ x = 0; y += rij; rij = 0; } for(const im of reken(k)){ if(x + w > BREED){ x = 0; y += rij; rij = 0; } rij = Math.max(rij, h); vak.push([x, y, w, h, Buffer.from(im.buffer).toString('base64')]); x += w; } }
  const b = await chromium.launch(), p = await b.newPage(); await p.setContent('<canvas id="c"></canvas>'); await p.evaluate(([w, h]) => { const c = document.getElementById('c'); c.width = w; c.height = h; }, [BREED, y + rij]);
  for(let i = 0; i < vak.length; i += 24) await p.evaluate(L => { const X = document.getElementById('c').getContext('2d'); for(const [x, y, w, h, d] of L) X.putImageData(new ImageData(Uint8ClampedArray.from(atob(d), c => c.charCodeAt(0)), w, h), x, y); }, vak.slice(i, i + 24));
  const url = await p.evaluate(q => document.getElementById('c').toDataURL('image/webp', q), .74), uit = path.join(__dirname, '../../img/vuur.webp'); fs.writeFileSync(uit, Buffer.from(url.split(',')[1], 'base64')); await b.close();
  console.log('img/vuur.webp', Math.round(fs.statSync(uit).size/1024) + ' kB', BREED + 'x' + (y + rij)); console.log('VUUR = {' + Object.entries(SOORT).map(([k, s]) => k + ':[' + [...s.cel, s.n, ...(s.anker || s.voet), s.lus || /^rook/.test(k) ? 0 : Math.round(s.duur*1000), s.kromme, s.p.schaal].join(', ') + ']').join(', ') + '}');
})();
