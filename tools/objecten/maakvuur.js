'use strict';
/* Maakt img/vuur.webp (explosies, inslagen, rook, vlammen, mondingsvuur) en img/atoom.webp. Draaien: node tools/objecten/maakvuur.js
   (Playwright nodig, net als voor de tests). De plaats van elk beeldje in het plaatje volgt uit vuVakken hieronder; dezelfde lijst staat
   in js/15a-strijd.js. */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), dir = __dirname;
(async () => {
  const src = ['vuur.js', 'vuurteken.js'].map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n'), b = await chromium.launch();
  const maak = async (lijst, naam, breed, kw) => { const p = await b.newPage(); p.on('pageerror', e => { console.error(e); process.exitCode = 1; }); await p.setContent('<body></body>'); await p.addScriptTag({ content: src });
    const r = await p.evaluate(({ lijst, breed, kw }) => { const T = {...VUUR, ...ATOOM}, vak = []; let x = 0, y = 0, rij = 0;
      for(const k of lijst){ const v = T[k], w = v.cel, h = v.hoog || w; if(x && x + w > breed || x && rij && h > rij){ x = 0; y += rij; rij = 0; } for(let i = 0; i < v.n; i++){ if(x + w > breed){ x = 0; y += rij; rij = 0; } rij = Math.max(rij, h); if(!i) vak.push([k, x, y]); vak[vak.length - 1][3 + i] = [x, y]; x += w; } }
      const c = document.createElement('canvas'); c.width = breed; c.height = y + rij; const X = c.getContext('2d'); for(const v of vak) v.slice(3).forEach((q, i) => X.drawImage(vuurBeeld(v[0], i), q[0], q[1])); return {url:c.toDataURL('image/webp', kw), vak:vak.map(v => v.slice(0, 3).join(' ')), maat:c.width + 'x' + c.height}; }, { lijst, breed, kw });
    const uit = path.join(dir, '../../img/' + naam); fs.writeFileSync(uit, Buffer.from(r.url.split(',')[1], 'base64')); console.log('img/' + naam, Math.round(fs.statSync(uit).size/1024) + ' kB', r.maat, '|', r.vak.join(', ')); await p.close(); };
  await Promise.all([maak(['knal', 'knal2', 'aarde', 'water', 'rook', 'lucht', 'vlam', 'mond'], 'vuur.webp', 1408, .86), maak(['atoom'], 'atoom.webp', 1792, .84)]); await b.close();
})();
