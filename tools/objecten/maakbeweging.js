'use strict';
/* Maakt img/beweging.webp en img/vloot.webp uit bewegen.js. Draaien: node tools/objecten/maakbeweging.js [soort,soort] (Playwright nodig).
   Met soorten erachter: alleen een proefblad van die soorten in de map uit de omgevingsvariabele PROEF. Elke soort begint op een nieuwe
   rij; de richtingen staan naast elkaar, de houdingen onder elkaar (bij kleine cellen achter elkaar door). */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), dir = __dirname, BREED = 1792;
(async () => {
  const wil = (process.argv[2] || '').split(',').filter(Boolean), src = ['teken.js', 'modellen.js', 'bewegen.js'].map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n'), b = await chromium.launch(), N = 4;
  const blad = async p => { p.on('pageerror', e => { console.error(e); process.exitCode = 1; }); await p.setContent('<body></body>'); await p.addScriptTag({ content: src }); return p; };
  const P = await Promise.all(Array.from({ length: N }, () => b.newPage().then(blad)));
  const maak = async (naam, uit) => {
    const L = await P[0].evaluate(({ naam, wil, BREED }) => { const T = naam === 'vloot' ? VLOOT : BEW, L = []; let y = 0; for(const k in T){ if(wil.length && !wil.includes(k)) continue; const [S, , , , n, F] = T[k]; let x = 0; for(let f = 0; f < F.length; f++) for(let d = 0; d < n; d++){ if(x + S > BREED){ x = 0; y += S; } L.push([k, d, f, x, y, S]); x += S; } y += S; } return {L, H:y}; }, { naam, wil, BREED });
    if(!L.L.length) return;
    const st = await Promise.all(P.map((p, i) => p.evaluate(({ L, naam, i, N }) => { const T = naam === 'vloot' ? VLOOT : BEW, uit = {}; L.forEach(([k, d, f, , , S], j) => { if(j % N !== i) return; const im = bewBeeld(T, k, d, f), a = new Uint8ClampedArray(S*S*4), t = new Uint8ClampedArray(S*S*4);
      for(let q = 0; q < S*S; q++){ const h = q*5; for(let e = 0; e < 3; e++) a[q*4+e] = O3.lut[Math.min(4096, Math.max(0, im.d[h+e]*4096 | 0))]; a[q*4+3] = Math.round(255*Math.min(1, im.d[h+4])); const v = O3.lut[Math.min(4096, Math.max(0, im.d[h+3]/2*4096 | 0))]; t[q*4] = t[q*4+1] = t[q*4+2] = v; t[q*4+3] = 255; }
      const c = document.createElement('canvas'); c.width = S; c.height = S*2; const x = c.getContext('2d'); x.putImageData(new ImageData(a, S, S), 0, 0); x.putImageData(new ImageData(t, S, S), 0, S); uit[j] = c.toDataURL('image/png'); }); return uit; }, { L: L.L, naam, i, N })));
    const alle = Object.assign({}, ...st), url = await P[0].evaluate(async ({ alle, L, H, BREED, proef }) => { const c = document.createElement('canvas'); c.width = BREED; c.height = H*2; const x = c.getContext('2d'); if(proef){ x.fillStyle = '#6E7A52'; x.fillRect(0, 0, BREED, H*2); }
      for(let i = 0; i < L.length; i++){ const im = await new Promise(r => { const q = new Image(); q.onload = () => r(q); q.src = alle[i]; }), [, , , X, Y, S] = L[i]; x.drawImage(im, 0, 0, S, S, X, Y, S, S); x.drawImage(im, 0, S, S, S, X, Y + H, S, S); } return c.toDataURL(proef ? 'image/png' : 'image/webp', .86); }, { alle, L: L.L, H: L.H, BREED, proef: !!wil.length });
    fs.writeFileSync(uit, Buffer.from(url.split(',')[1], 'base64')); console.log(path.basename(uit), Math.round(fs.statSync(uit).size/1024) + ' kB', BREED + 'x' + L.H*2, L.L.length + ' plaatjes'); };
  if(wil.length){ await maak('beweging', path.join(process.env.PROEF || '.', 'proef-beweging.png')); await maak('vloot', path.join(process.env.PROEF || '.', 'proef-vloot.png')); }
  else { await maak('beweging', path.join(dir, '../../img/beweging.webp')); await maak('vloot', path.join(dir, '../../img/vloot.webp')); }
  await b.close();
})();
