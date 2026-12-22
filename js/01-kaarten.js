'use strict';
const $ = id => document.getElementById(id);
// browserzoom uit: knijpen, dubbeltikken, Ctrl+wieltje en Ctrl +/−/0 zoomen de kaart, niet de pagina (de interface schaal je in Instellingen)
addEventListener('wheel', e => { if(e.ctrlKey) e.preventDefault(); }, {passive:false, capture:true});
addEventListener('keydown', e => { if((e.ctrlKey || e.metaKey) && ['+', '=', '-', '_', '0'].includes(e.key)) e.preventDefault(); }, true);
for(const ev of ['gesturestart', 'gesturechange', 'gestureend']) addEventListener(ev, e => e.preventDefault(), {passive:false});
addEventListener('touchmove', e => { if(e.touches && e.touches.length > 1 && !e.target.closest('#stage')) e.preventDefault(); }, {passive:false});
{ let lastT = 0; addEventListener('touchend', e => { const t = performance.now(); if(t - lastT < 320 && !e.target.closest('#stage, input, textarea, button, a, label, summary, [data-cmd], [data-go], [data-nopt]')) e.preventDefault(); lastT = t; }, {passive:false}); }   // niet op knoppen: daar moet elke snelle tik tellen (vijf keer Infanterie is vijf divisies)
const SVGNS = 'http://www.w3.org/2000/svg';

/* ================= kaarten ================= */
const MAPS = { europe:{file:'europe.json', hd:'europe-hd.json', name:'Europa', tm:1}, world:{file:'world.json', hd:'world-hd.json', name:'Wereld', tm:1.7} };
let MAPNAME = null, DATA = null, P = {}, ADJ = {}, CN = {}, PIDS = [], CIDS = [], CPROV = {}, W = 1150, H = 950, KM = 4.37, TM = 1;
let STAR = {}, CITY = {}, STARP = [];
let LONG = new Set();   // lange zeeroutes (oceaanoversteek)
/* ---- maten: de spelregels zijn afgesteld op een kaart met grotere provincies (n0 = zoveel had een land er daar, s0 = hun sterren samen) ----
   SW[p]  hoeveel van die sterren een provincie waard is: een stad telt drie keer en een hoofdstad of wereldstad vijf keer zo zwaar als platteland; per land samen s0
   PW[p]  hoeveel oude provincies dat zijn (per land samen n0)
   FFAC   zoveel meer provincies liggen er langs hetzelfde stuk front, en zoveel meer stappen is het naar dezelfde plek
   DIVF   zoveel meer divisies heeft iedereen, voor evenveel geld en bevolking: anders staat het langere front leeg */
let SW = {}, PW = {}, FFAC = 1, DIVF = 1;
const STER_W = [0, 1, 3, 5], stap = n => Math.round(n*FFAC), dvs = n => Math.max(1, Math.round(n*DIVF));   // n stappen of n divisies van de oude maat
const oudN = ps => { let s = 0; for(const p of ps) s += PW[p]; return s; };   // zoveel oude provincies zijn dit
function setSizes(){
  SW = {}; PW = {}; let n0 = 0;
  for(const c of CIDS){
    const L = CPROV[c], n = CN[c].n0 || L.length; let w = 0, st = 0; for(const p of L){ w += STER_W[STAR[p]]; st += STAR[p]; }
    const s0 = CN[c].s0 || st; n0 += n; for(const p of L){ SW[p] = STER_W[STAR[p]]*s0/w; PW[p] = STER_W[STAR[p]]*n/w; }
  }
  const f = PIDS.length/Math.max(1, n0); FFAC = Math.sqrt(f); DIVF = Math.round(10*Math.pow(f, 0.36))/10;
  TM = MAPS[MAPNAME].tm*Math.pow(FFAC, 0.7);   // elke stap kost ook wachttijd (aankomen, hergroeperen, opnieuw aanvallen). Met meer stappen naar dezelfde plek marcheert iedereen sneller, anders duurt dezelfde oorlog bijna twee keer zo lang
}
let PPOP = {}, TER = {}, RIV = {}, CAPS = new Set(), SEA = new Set(), JIT = {}, MAJORS = new Set(), ROUTES = [], RTOUCH = {};
const CACHE = {};
const ek = (a,b) => a < b ? a+'|'+b : b+'|'+a;
// kaartbestand ophalen, met een duidelijke Nederlandse melding als het misgaat (los bestand, ontbrekend bestand, geen verbinding)
async function fetchMap(file){
  if(location.protocol === 'file:') throw new Error('Open het spel via een webadres (http of https). Vanaf een los bestand op je computer blokkeert de browser het laden van de kaart.');
  let r;
  try{ r = await fetch(file); }catch(e){ throw new Error('Geen verbinding met de server. Controleer je internet en probeer het opnieuw.'); }
  if(r.status === 404) throw new Error('Het kaartbestand ' + file + ' staat niet op de server. Upload alle bestanden van het spel naar dezelfde map.');
  if(!r.ok) throw new Error('De server gaf een fout (' + r.status + ') bij ' + file + '. Probeer het later opnieuw.');
  try{ return await r.json(); }catch(e){ throw new Error('Het kaartbestand ' + file + ' is beschadigd of niet volledig geüpload. Upload het opnieuw.'); }
}
async function loadMap(name){
  if(!CACHE[name]){
    CACHE[name] = await fetchMap(MAPS[name].file);
  }
  if(MAPNAME !== name){ setMap(name, CACHE[name]); loadHD(name); }
}
/* scherpe kaartdata voor ingezoomd: wordt na het laden op de achtergrond opgehaald */
const HDCACHE = {}, HDLOAD = {};
let HD = null, HDP = {}, HDO = {}, HDM = null;
function loadHD(name){
  if(HDCACHE[name]){ useHD(name); return; }
  if(HDLOAD[name]) return;
  HDLOAD[name] = true;
  setTimeout(() => fetch(MAPS[name].hd).then(r => r.ok ? r.json() : null).then(d => {
    if(d){ HDCACHE[name] = d; useHD(name); }
  }).catch(() => {}).finally(() => { HDLOAD[name] = false; }), 400);
}
function useHD(name){
  if(MAPNAME !== name) return;
  HD = HDCACHE[name]; HDP = {}; HDO = {}; HDCH = {}; DUNHD = null; HDM = new DOMMatrix([HD.g, 0, 0, HD.g, 0, 0]);
  if(V.k < 0.8) baseDirty = true;
  // paden alvast in kleine porties opbouwen, zodat inzoomen later niet hapert
  const hd = HD, todo = PIDS.slice(), todoC = Object.keys(HD.o);
  const step = () => {
    if(HD !== hd) return;
    const t = performance.now();
    while(todo.length && performance.now() - t < 6) hdPath(todo.pop());
    // daarna de landsgrenzen in stukjes (voor snel bijwerken na een verovering)
    while(!todo.length && todoC.length && performance.now() - t < 6){ const c = todoC.pop(); HDCH[c] ||= chunksOf(parseRings(HD.o[c][0]), 0, HD.g); }
    if(todo.length || todoC.length) setTimeout(step, 30); else dunBouw(true);
  };
  setTimeout(step, 300);
}
function hdPath(p){
  let x = HDP[p];
  if(!x){ x = new Path2D(); x.addPath(new Path2D(HD.p[p] || ''), HDM); HDP[p] = x; }
  return x;
}
function hdOutline(ctx, x0, y0, x1, y1){
  for(const c in HD.o){
    const o = HD.o[c], b = o[1];
    if(b[2] < x0 || b[0] > x1 || b[3] < y0 || b[1] > y1) continue;
    let x = HDO[c];
    if(!x){ x = new Path2D(); x.addPath(new Path2D(o[0]), HDM); HDO[c] = x; }
    ctx.stroke(x);
  }
}
function setMap(name, d){
  MAPNAME = name; DATA = d; HD = null; HDP = {}; HDO = {}; P = d.provinces; ADJ = d.adj; CN = d.countries;
  PIDS = Object.keys(P); CIDS = Object.keys(CN); W = d.w; H = d.h; KM = d.kmpx; ROUTES = d.routes;
  CPROV = {}; CIDS.forEach(c => CPROV[c] = []); PIDS.forEach(p => CPROV[P[p].c].push(p));
  TER = d.ter || {}; RIV = {}; for(const [a, b, sz] of (d.riv || [])) RIV[ek(a, b)] = sz;   // terrein en rivierovergangen
  CAPS = new Set(CIDS.map(c => CN[c].cap));                                                   // hoofdsteden = stad
  STAR = {}; CITY = d.city || {};                                                             // sterren: steden die tellen voor de overgave
  for(const p of PIDS) STAR[p] = (d.st && d.st[p]) || 1;
  for(const c of CIDS) STAR[CN[c].cap] = 3;
  STARP = PIDS.filter(p => STAR[p] >= 2);
  setSizes(); initSlots();
  PPOP = {}; for(const c of CIDS){ const n = CN[c].n0 || CPROV[c].length; for(const p of CPROV[c]) PPOP[p] = CN[c].pop*PW[p]/n; }   // bevolking per provincie: de meesten wonen in de stad
  SEA = new Set(ROUTES.map(r => ek(r[0], r[1])));
  LONG = new Set(ROUTES.filter(r => Math.hypot(r[4]-r[2], r[5]-r[3]) * d.kmpx > 500).map(r => ek(r[0], r[1])));
  RTOUCH = {}; ROUTES.forEach((r,i) => { (RTOUCH[r[0]] ||= []).push(i); (RTOUCH[r[1]] ||= []).push(i); });
  JIT = {};
  PIDS.forEach((p,i) => { let h = 7; for(const ch of p) h = (h*131 + ch.charCodeAt(0)) >>> 0; h = (h + i*2654435761) >>> 0; JIT[p] = ((h % 1000)/1000 - .5) * 0.13; });
  MAJORS = new Set(CIDS.slice().sort((a,b) => CN[b].f - CN[a].f).slice(0, name === 'world' ? 14 : 7));
  assignColors();   // landkleuren: buren duidelijk verschillend
  buildMap();
  fxeRouteRules();   // landverbindingen (op de kaart geen oversteek) tellen ook in de regels niet als landing
  V.cx = W/2; V.cy = H/2;
}

/* ================= kaartkleuren: elk land een kleur die duidelijk afwijkt van zijn buren ================= */
// De kleuren uit de kaartdata lijken bij buren vaak op elkaar. Bij het laden kiezen we daarom (deterministisch) per land een
// kleur uit een vast palet, zo dat directe buren (land én zeeroutes) en landen in de buurt zo ver mogelijk uit elkaar liggen
// in OKLab (tint telt zwaarder dan helderheid, want veroverd gebied en de jitter per provincie verschuiven de helderheid al).
// Grote landen houden hun herkenbare kleur; Europese landen hebben op de wereldkaart zoveel mogelijk dezelfde kleur.
const COL_HOME = 'de:deu:686862,gb:gbr:B2484A,fr:fra:3E63A8,it:ita:3E8E5A,es:esp:D6B445,pl:pol:C25A6E,nl:nld:E08A3C,ua:ukr:4A86C5,se:swe:4F7FB3,be:bel:8E73B3,ch:che:9E3C3C,ro:rou:C9A13E,no:nor:A9574F,fi:fin:B9C5CD,dk:dnk:C9805C,cz:cze:4C8FB5,at:aut:C7B79C,hu:hun:6B9B5A,ie:irl:5E9C62,pt:prt:3F8A5A,sk:svk:7C6BAE,rs:srb:8E4A4A,gr:grc:5AA0D0,by:blr:5F8F60,bg:bgr:4E8F68,is:isl:86A9B9,lu:lux:7FC4D8,si:svn:5EA8A0,hr:hrv:4466A3,ba:bih:D2B04C,me:mne:B9805A,xk:kos:5A86C2,mk:mkd:C9663A,al:alb:B5463E,ee:est:3A6FA0,lv:lva:7A3F4E,lt:ltu:C2A23A,md:mda:A86A9A,'
  + 'ru:rus:3F6B4A,us:usa:5C8FC9,jp:jpn:D9CBB2,cn:chn:C9B24A,in:ind:D98E4A,br:bra:4FA35E,ca:can:9A5252,au:aus:3E9484,tr:tur:9DB88A,mx:mex:6E9E58,ar:arg:7FB2D8,eg:egy:CDB67E,sa:sau:4E8058,ir:irn:4F9A8C,kr:kor:5E7FBE,za:zaf:8C9A4A,id:idn:B0604A';
const COL_MAJOR = 'de gb fr it es pl nl ru us jp cn in br ca au tr';
const srgb2lin = v => { v /= 255; return v <= 0.04045 ? v/12.92 : Math.pow((v + 0.055)/1.055, 2.4); };
function hex2ok(hex){
  const [r, g, b] = hex2rgb(hex).map(srgb2lin);
  const l = Math.cbrt(0.4122214708*r + 0.5363325363*g + 0.0514459929*b), m = Math.cbrt(0.2119034982*r + 0.6806995451*g + 0.1073969566*b), s = Math.cbrt(0.0883024619*r + 0.2817188376*g + 0.6299787005*b);
  return [0.2104542553*l + 0.7936177850*m - 0.0040720468*s, 1.9779984951*l - 2.4285922050*m + 0.4505937099*s, 0.0259040371*l + 0.7827717662*m - 0.8086757660*s];
}
function ok2hex(L, a, b, test){
  const conv = (L, a, b) => {
    const l = (L + 0.3963377774*a + 0.2158037573*b)**3, m = (L - 0.1055613458*a - 0.0638541728*b)**3, s = (L - 0.0894841775*a - 1.2914855480*b)**3;
    return [4.0767416621*l - 3.3077115913*m + 0.2309699292*s, -1.2684380046*l + 2.6097574011*m - 0.3413193965*s, -0.0041960863*l - 0.7034186147*m + 1.7076147010*s];
  };
  let rgb = conv(L, a, b);
  if(test) return !rgb.some(v => v < -0.001 || v > 1.001);
  for(let i = 0; i < 24 && rgb.some(v => v < -0.002 || v > 1.002); i++){ a *= 0.94; b *= 0.94; rgb = conv(L, a, b); }   // buiten sRGB: minder verzadigd
  return '#' + rgb.map(v => { v = clamp(v, 0, 1); v = v <= 0.0031308 ? 12.92*v : 1.055*Math.pow(v, 1/2.4) - 0.055; return Math.round(v*255).toString(16).padStart(2, '0'); }).join('');
}
// kleurafstand: OKLab, helderheid telt voor 60% mee
const okDist = (p, q) => Math.hypot(0.6*(p[0] - q[0]), p[1] - q[1], p[2] - q[2]);
let COLPAL = null;
function colPalette(){
  if(COLPAL) return COLPAL;
  const out = [];
  // per tint en helderheid hooguit 80% van wat sRGB aankan: gedempte kaartkleuren, geen neon
  const cmax = (L, h) => { let lo = 0, hi = 0.3; for(let i = 0; i < 14; i++){ const C = (lo + hi)/2, a = C*Math.cos(h), b = C*Math.sin(h); if(ok2hex(L, a, b, true)) lo = C; else hi = C; } return lo; };
  const add = (L, C, hd) => { const h = hd*Math.PI/180; C = Math.min(C, 0.8*cmax(L, h)); const hex = ok2hex(L, C*Math.cos(h), C*Math.sin(h)); out.push({hex, ok:hex2ok(hex)}); };
  for(let h = 10; h < 370; h += 20){ add(0.60, 0.108, h); add(0.48, 0.092, h + 7); add(0.735, 0.092, h - 7); }
  add(0.50, 0.018, 245); add(0.64, 0.014, 230); add(0.80, 0.022, 230); add(0.79, 0.045, 85); add(0.42, 0.03, 20);
  return COLPAL = out;
}
function countryGraph(){
  const n1 = {}, n2 = {};
  for(const c of CIDS) n1[c] = new Set();
  for(const p of PIDS){ const c = P[p].c; for(const q of ADJ[p]){ const o = P[q].c; if(o !== c){ n1[c].add(o); n1[o].add(c); } } }
  // 'in de buurt': geen buur, maar de hoofdsteden liggen binnen 2200 km (ook die landen moeten niet op elkaar lijken)
  for(const c of CIDS){ const s = n2[c] = new Set(), a = P[CN[c].cap].a; for(const m of CIDS){ if(m === c || n1[c].has(m)) continue; const b = P[CN[m].cap].a; if(Math.hypot(a[0] - b[0], a[1] - b[1])*KM < 2200) s.add(m); } }
  return {n1, n2};
}
function assignColors(){
  const pal = colPalette(), {n1, n2} = countryGraph();
  const home = {}, major = new Set();
  for(const s of COL_HOME.split(',')){ const [a, b, h] = s.split(':'); const c = CN[a] ? a : CN[b] ? b : null; if(c){ home[c] = '#' + h; if(COL_MAJOR.split(' ').includes(a)) major.add(c); } }
  const pref = {}, ok = {}, cur = {};
  for(const c of CIDS){ pref[c] = home[c] ? hex2ok(home[c]) : null; CN[c].col0 ||= CN[c].col; }
  // kandidaten per land: het palet, plus (voor landen met een vaste kleur) die kleur zelf en een lichtere/donkerdere variant
  const cand = {};
  for(const c of CIDS){
    const list = major.has(c) ? [] : pal.slice();
    if(home[c]){ const o = pref[c]; for(const dl of [0, 0.07, -0.06]){ const hex = dl ? ok2hex(clamp(o[0] + dl, 0.38, 0.82), o[1], o[2]) : home[c]; list.push({hex, ok:hex2ok(hex)}); } }
    cand[c] = list;
  }
  // buren: de kleinste afstand telt (tot T1); landen in de buurt: elke gelijkenis onder T2 kost punten (kwadratisch)
  const T1 = 0.16, T2 = 0.10, W2 = 4;
  const score = (c, k) => {
    let m1 = T1, s1 = 0, pen = 0;
    for(const n of n1[c]){ const o = ok[n]; if(!o) continue; const d = okDist(k.ok, o); if(d < m1) m1 = d; s1 += Math.min(d, T1); }
    for(const n of n2[c]){ const o = ok[n]; if(!o) continue; const d = okDist(k.ok, o); if(d < T2){ const e = (T2 - d)/T2; pen += e*e; } }
    let s = 10*m1/T1 - W2*pen + (n1[c].size ? 1.5*s1/(T1*n1[c].size) : 0);
    if(pref[c]) s -= (major.has(c) ? 30 : 9) * okDist(k.ok, pref[c]);
    return s;
  };
  const pick = c => { let best = null, bs = -1e9; for(const k of cand[c]){ const s = score(c, k); if(s > bs + 1e-9){ bs = s; best = k; } } ok[c] = best.ok; cur[c] = best.hex; };
  const order = CIDS.slice().sort((a, b) => (major.has(b) - major.has(a)) || (!!home[b] - !!home[a]) || (CN[b].f - CN[a].f) || (n1[b].size - n1[a].size) || (a < b ? -1 : 1));
  for(const c of order) pick(c);
  for(let it = 0; it < 4; it++) for(let i = order.length - 1; i >= 0; i--){ delete ok[order[i]]; pick(order[i]); }
  // speelse kaart: dezelfde tinten, maar lichter en voller (de zee is donkerblauw, dus elk land blijft er duidelijk van los)
  const vivid = hex => { const o = hex2ok(hex), ch = Math.hypot(o[1], o[2]), f = ch < 0.03 ? 1 : 0.95; return ok2hex(clamp(0.47 + (o[0] - 0.38)*0.74, 0.47, 0.79), o[1]*f, o[2]*f); };   // stafkaart: aards en iets gedempt, buren blijven uit elkaar
  for(const c of CIDS) CN[c].col = vivid(cur[c]);
  for(const k in PLATE) delete PLATE[k];
}
// kleinste kleurafstand tussen directe buren (voor controle): [OKLab×100 (gewogen), CIELAB ΔE76, paar]
function colorReport(key){
  const {n1} = countryGraph(); let m = 1e9, mp = '', m76 = 1e9, cnt = 0;
  const lab = hex => { const [r, g, b] = hex2rgb(hex).map(srgb2lin); const f = t => t > 0.008856 ? Math.cbrt(t) : 7.787*t + 16/116; const x = f((0.4124*r + 0.3576*g + 0.1805*b)/0.95047), y = f(0.2126*r + 0.7152*g + 0.0722*b), z = f((0.0193*r + 0.1192*g + 0.9505*b)/1.08883); return [116*y - 16, 500*(x - y), 200*(y - z)]; };
  for(const c of CIDS) for(const n of n1[c]) if(c < n){
    const A = CN[c][key || 'col'], B = CN[n][key || 'col'], d = okDist(hex2ok(A), hex2ok(B))*100, la = lab(A), lb = lab(B), e = Math.hypot(la[0]-lb[0], la[1]-lb[1], la[2]-lb[2]);
    if(d < m){ m = d; mp = c + '-' + n; } if(e < m76) m76 = e; if(d < 8) cnt++;
  }
  return {ok:+m.toFixed(1), de76:+m76.toFixed(1), pair:mp, under8:cnt};
}
