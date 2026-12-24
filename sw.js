/* Iron Meridian: service worker voor offline spelen en installeren als app.
   Werkwijze: eerst het netwerk (zo krijg je altijd de nieuwste versie), en lukt dat niet, dan de bewaarde kopie.
   Bij installeren worden de kernbestanden en de Europakaart alvast bewaard; de wereldkaart en de scherpe kaarten
   worden bewaard zodra je ze een keer hebt geladen. Pas VERSIE aan als de lijst met bestanden verandert. */
const VERSIE = 'im-2026-12-24e';
const KERN = [
  './', 'index.html', 'manifest.webmanifest', 'europe.json',
  'css/fonts.css', 'css/basis.css', 'css/skin.css', 'css/commandant.css', 'css/online.css', 'css/stijl.css',
  'js/01-kaarten.js', 'js/02-regels.js', 'js/03-tijd.js', 'js/04-diplomatie.js', 'js/05-ai.js', 'js/05b-strategie.js', 'js/05c-druk.js', 'js/05d-overzee.js', 'js/06-vrede.js',
  'js/07-kaart.js', 'js/07b-landschap.js', 'js/08-invoer.js', 'js/09-tekenen.js', 'js/09b-objecten.js', 'js/09c-beweging.js', 'js/09d-figuren.js', 'js/09e-houding.js', 'js/10-interface.js', 'js/11-spelschil.js',
  'js/13-strategisch.js', 'js/13b-commandant.js', 'js/13c-opbouw.js', 'js/13d-scherm.js', 'js/13e-wereld.js', 'js/13f-diplomatie.js', 'js/14-laden.js', 'js/15-effecten.js', 'js/15a-strijd.js', 'js/15b-online.js', 'js/klok.js', 'js/16-hoofdlus.js',
  'img/objecten.webp', 'img/figuren.json', 'img/vuur.webp', 'img/atoom.webp',   // beweging.webp en vloot.webp niet: die zijn alleen voor apparaten zonder 3D-laag, en worden bewaard zodra ze gebruikt zijn
  'fonts/inter-latin.woff2', 'fonts/inter-latin-ext.woff2', 'fonts/oswald-latin.woff2', 'fonts/oswald-latin-ext.woff2',
  'fonts/saira-stencil-one-latin.woff2', 'fonts/saira-stencil-one-latin-ext.woff2',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png', 'icons/icoon.svg'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSIE).then(c => c.addAll(KERN)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSIE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if(r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r).then(res => {
    if(res.ok){ const kopie = res.clone(); caches.open(VERSIE).then(c => c.put(r, kopie)); }
    return res;
  }).catch(() => caches.match(r, {ignoreSearch: true}).then(m => m || (r.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
