'use strict';
/* Maakt img/atoom.webp, de paddenstoelwolk van de kernbom. Draaien: node tools/objecten/maakatoom.js (Playwright nodig, net als voor de tests).
   De plaats van elk beeldje volgt uit de lijst ATOOM in vuur.js; dezelfde maten staan in js/15a-strijd.js. */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), dir = __dirname, BREED = 1792;
(async () => {
  const src = ['vuur.js', 'vuurteken.js'].map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n'), b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', e => { console.error(e); process.exitCode = 1; });
  await p.setContent('<body></body>'); await p.addScriptTag({ content: src });
  const r = await p.evaluate(B => { const v = ATOOM.atoom, n = Math.floor(B/v.cel), c = document.createElement('canvas'); c.width = B; c.height = Math.ceil(v.n/n)*v.cel; const x = c.getContext('2d'); for(let i = 0; i < v.n; i++) x.drawImage(vuurBeeld('atoom', i), (i % n)*v.cel, Math.floor(i/n)*v.cel); return {url:c.toDataURL('image/webp', .84), maat:c.width + 'x' + c.height}; }, BREED);
  const uit = path.join(dir, '../../img/atoom.webp'); fs.writeFileSync(uit, Buffer.from(r.url.split(',')[1], 'base64')); console.log('img/atoom.webp', Math.round(fs.statSync(uit).size/1024) + ' kB', r.maat); await b.close();
})();
