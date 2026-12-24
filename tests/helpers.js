// Gedeelde hulp voor de tests: een kleine webserver op deze map en een browser die het spel opent (met de echte CSP).
'use strict';
const { before, after } = require('node:test');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' };
const env = { base: null, browser: null };
let server;

before(async () => {
  server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(ROOT, rel === '/' ? 'index.html' : rel);
    if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  env.base = 'http://127.0.0.1:' + server.address().port + '/';
  env.browser = await chromium.launch();
});
after(async () => { await env.browser?.close(); server?.close(); });

// opent het spel; errors verzamelt paginafouten, console-fouten (ook CSP-blokkades) en antwoorden van 400 of hoger
// url: een andere server dan deze hulpserver (bij samen spelen: met doorgeefluik)
// voor: iets dat nog vóór het laden met de pagina moet gebeuren
async function open(t, { viewport, mobile, acceptDownloads, url, voor } = {}) {
  const ctx = await env.browser.newContext({ serviceWorkers: 'block', acceptDownloads: !!acceptDownloads, viewport: viewport || { width: 1440, height: 900 }, ...(mobile ? { isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  if (voor) await voor(page);
  await page.goto(url || env.base);
  await waitFor(page, 'typeof MAPNAME !== "undefined" && MAPNAME === "europe" && !UI.loading');
  t.after(() => ctx.close());
  // ev: een expressie in de pagina uitvoeren (ziet alle globale let/const van het spel; de CSP blijft aan)
  return { page, errors, ev: s => page.evaluate(s) };
}
// wachten tot een expressie waar is. Niet met page.waitForFunction: die gebruikt bij herhalen eval, en dat blokkeert de CSP (terecht)
async function waitFor(page, expr, ms = 15000){
  const t0 = Date.now();
  while(Date.now() - t0 < ms){ if(await page.evaluate(expr).catch(() => false)) return; await new Promise(r => setTimeout(r, 100)); }
  throw new Error('wachten mislukt: ' + expr);
}
// vast toeval in de pagina: dezelfde test speelt dan elke keer hetzelfde spel
const zaad = n => `(() => { let a = ${n}*7919 + 13; Math.random = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0)/4294967296; }; })()`;
// n dagen doorspelen, beslissingen worden automatisch genomen
const play = (ev, n) => ev(`(()=>{ G.paused = true; ${zaad('(G.day + 1)')}; for(let i = 0; i < ${n} && !G.over; i++){ while(G.cards && G.cards.length) resolveCard(G.cards[0].k === 'surr' ? 'conf' : G.cards[0].k === 'conf' ? 'sign' : 'no'); moveUnits(1); G.day++; dailyTick(); } return G.day; })()`);

module.exports = { env, open, play, waitFor, zaad };
