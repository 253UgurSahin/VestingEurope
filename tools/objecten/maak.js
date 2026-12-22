'use strict';
/* Maakt img/objecten.webp uit de 3D-modellen. Draaien: node tools/objecten/maak.js (Playwright nodig, net als voor de tests).
   Het plaatje heeft twee helften: boven de vaste kleuren met de schaduw, onder hoeveel landkleur elk beeldpunt krijgt. Het spel
   telt die twee bij elkaar op voor elk land (o3paint in js/09b-objecten.js). Met --vel komt er ook een contactvel in kleur bij. */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const dir = __dirname, S = 176, COLS = 7;
(async () => {
  const src = ['teken.js', 'modellen.js'].map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n'), b = await chromium.launch();
  const run = part => b.newPage().then(async p => { p.on('pageerror', e => { console.error(e); process.exitCode = 1; }); await p.setContent('<body></body>'); await p.addScriptTag({ content: src });
    return p.evaluate(({ part, S }) => { const o = {}; O3ORD.forEach((id, i) => { if(i % part.n !== part.i) return; const im = o3model(id.replace('<', ''), id.endsWith('<'), S), a = new Uint8ClampedArray(S*S*4), t = new Uint8ClampedArray(S*S*4);
      for(let q = 0; q < S*S; q++){ const k = q*5; for(let e = 0; e < 3; e++) a[q*4+e] = O3.lut[Math.min(4096, Math.max(0, im.d[k+e]*4096 | 0))]; a[q*4+3] = Math.round(255*Math.min(1, im.d[k+4])); const v = O3.lut[Math.min(4096, Math.max(0, im.d[k+3]/2*4096 | 0))]; t[q*4] = t[q*4+1] = t[q*4+2] = v; t[q*4+3] = 255; }
      const c = document.createElement('canvas'); c.width = S; c.height = S*2; const x = c.getContext('2d'); x.putImageData(new ImageData(a, S, S), 0, 0); x.putImageData(new ImageData(t, S, S), 0, S); o[i] = c.toDataURL('image/png'); }); return o; }, { part, S }); });
  const N = 4, all = Object.assign({}, ...await Promise.all(Array.from({ length: N }, (_, i) => run({ i, n: N }))));
  const p = await b.newPage(); await p.setContent('<body></body>'); await p.addScriptTag({ content: src });
  const url = await p.evaluate(async ({ all, S, COLS }) => { const n = O3ORD.length, R = Math.ceil(n/COLS), c = document.createElement('canvas'); c.width = COLS*S; c.height = R*S*2; const x = c.getContext('2d');
    for(let i = 0; i < n; i++){ const im = await new Promise(r => { const q = new Image(); q.onload = () => r(q); q.src = all[i]; }), X = (i % COLS)*S, Y = Math.floor(i/COLS)*S; x.drawImage(im, 0, 0, S, S, X, Y, S, S); x.drawImage(im, 0, S, S, S, X, Y + R*S, S, S); }
    return c.toDataURL('image/webp', .92); }, { all, S, COLS });
  const out = path.join(dir, '../../img/objecten.webp'); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
  console.log('img/objecten.webp', Math.round(fs.statSync(out).size/1024) + ' kB,', await p.evaluate('O3ORD.length'), 'plaatjes van', S + ' px'); await b.close();
})();
