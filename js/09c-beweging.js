'use strict';
/* ================= figuren in beweging ================= */
/* Een leger is op de kaart één figuur. Is het onderweg, dan rijden de voertuigen in colonne en marcheren de soldaten; vecht het, dan gaan
   ze in linie staan. Schepen varen met een kielzog en vliegtuigen vliegen heen en weer tussen basis en doel. De figuren staan in alle
   richtingen in img/beweging.webp en img/vloot.webp (gemaakt met tools/objecten/maakbeweging.js). Dit is alleen beeld: het spel rekent met
   u.loc, u.path en u.prog, en de figuren lopen daar vloeiend achteraan. Daardoor rijdt een divisie ook echt een veroverde provincie binnen,
   of terug na een verloren gevecht. Wat er te schieten en te branden valt staat in 15a-strijd.js. */
const BEW = {   // [cel, beeldpunten per eenheid, voet x, voet y, richtingen, houdingen]: dezelfde lijst als in tools/objecten/bewegen.js
  tank:[112, 42, .5, .6, 16, 1], kanon:[104, 42, .5, .6, 16, 1], aa:[104, 42, .5, .76, 16, 1], truck:[96, 42, .5, .6, 16, 1], boot:[96, 38, .5, .6, 16, 1], kon:[112, 35, .5, .6, 16, 1],
  fi:[96, 38, .5, .5, 16, 1], cas:[96, 36, .5, .5, 16, 1], bo:[104, 29, .5, .5, 16, 1], man:[64, 48, .5, .78, 8, 9], scherm:[96, 36, .5, .5, 2, 1]};
const VLOOT = {dd:[104, 35, .5, .58, 16, 1], cr:[112, 33, .5, .6, 16, 1], bb:[112, 30, .5, .63, 16, 1], sub:[104, 34, .5, .56, 16, 1]};
const bwBlad = (T, url) => {   // waar staat elk plaatje: elke soort begint op een nieuwe rij
  const v = {}; let y = 0; for(const k in T){ const S = T[k][0]; let x = 0; v[k] = []; for(let i = 0; i < T[k][4]*T[k][5]; i++){ if(x + S > 1792){ x = 0; y += S; } v[k].push([x, y]); x += S; } y += S; }
  return {url, v, H:y, img:null, ok:false, bezig:false};
};
const BWA = bwBlad(BEW, 'img/beweging.webp'), BWV = bwBlad(VLOOT, 'img/vloot.webp');
// pas laden als het spel begonnen is: het kiesscherm en de kaart gaan voor. Tot die tijd staan er alleen plaatjes met aantallen
function bwLaad(b){ if(!b.bezig){ b.bezig = true; o3haal(b.url, i => { b.img = i; b.ok = true; overDirty = true; }); } return b.ok; }
const BWP = new Map(), BWTR = [1, .89, .79, .7, .62, .55, .49, .43, .38, .33, .29]; let bwPn = 0;   // geverfde figuren per maat (oudste eerst) en hoeveel beeldpunten dat samen zijn
function bwSpr(b, k, i, col, px){
  const T = BEW[k] || VLOOT[k], S = T[0], m = BWTR.length; let t = 0; while(t < m - 1 && S*BWTR[t] > px*1.06) t++;   // hooguit 6% te groot of te klein: dan kan hij zonder schalen getekend worden
  const c = BWP.get(k + i + col + '.' + t); if(c) return c;
  if(O3A.tijd > (FT > 45 ? 1 : 5)){   // genoeg geverfd in dit beeld (op een trage telefoon is één figuur al genoeg): zolang dezelfde in een andere maat, een andere stap, of een richting ernaast
    overDirty = true; const n = T[4], h = i - i % n, r = i % n, pak = j => { for(let q = 0; q < m; q++){ const o = BWP.get(k + j + col + '.' + (t + (q & 1 ? m - (q + 1)/2 : q/2)) % m); if(o) return o; } return null; };
    let o = pak(i); if(T[5] > 1 && h < 4*n) for(let z = 1; z < 4 && !o; z++) o = pak((h + z*n) % (4*n) + r); for(const d of [1, -1, 2, -2]) o ||= pak(h + (r + d + n) % n);
    if(o || O3A.tijd > 5) return o;
  }
  const [X, Y] = b.v[k][i], w = Math.round(S*BWTR[t]), s = o3verf(b.img, X, Y, S, b.H, w, col);
  bwPn += w*w; if(bwPn > (isTouch ? 5e6 : 12e6)) for(const [q, o] of BWP){ BWP.delete(q); bwPn -= o.width*o.width; if(bwPn < (isTouch ? 3e6 : 8e6)) break; }
  BWP.set(k + i + col + '.' + t, s); return s;
}
// figuur met de voet op (x, y); u = schermpixels per modeleenheid. Op een fijn (of traag) scherm precies op beeldpunten en zonder schalen: dat is scherper en
// drie keer zo snel als er geen grafische chip meehelpt. Op een gewoon scherm niet op hele beeldpunten: langzaam rijden schokt dan niet
function bwDraw(ctx, k, i, col, x, y, u){
  const b = BEW[k] ? BWA : BWV, B = BEW[k] || VLOOT[k], s = bwSpr(b, k, i, col, B[0]/B[1]*u*Q2); if(!s) return false;
  let w = B[0]/B[1]*u; const f = s.width/Q2/w; if(f > .9 && f < 1.1){ w = s.width/Q2; if(Q2 >= 1.9 || FT > 45){ ctx.drawImage(s, Math.round((x - B[2]*w)*Q2)/Q2, Math.round((y - B[3]*w)*Q2)/Q2, w, w); return true; } }
  ctx.drawImage(s, x - B[2]*w, y - B[3]*w, w, w); return true;
}
const BW2 = Math.PI*2, bwMod = (a, n) => ((a % n) + n) % n, bwZacht = (ms, dt) => 1 - Math.exp(-dt/ms);
// hoek op het scherm → nummer van het plaatje; v = het vorige nummer (pas wisselen als het echt nodig is, anders trilt hij tussen twee richtingen. Was hij net nog een voertuig (16 richtingen) en nu een soldaat (8), dan telt het vorige nummer niet)
const bwRi = (a, n, v) => { const q = bwMod(a*n/BW2, n); if(v >= 0 && v < n){ const d = Math.abs(q - v); if(Math.min(d, n - d) < .7) return v; } return Math.round(q) % n; };
const bwDraai = (a, b, f) => a + (bwMod(b - a + Math.PI, BW2) - Math.PI)*f;
// punt van de loop: mx vooruit en my omhoog (modeleenheden), bij richting a op het scherm. Geeft de plek op de grond eronder, en hoe hoog hij is
const bwMond = (x, y, u, a, mx, my) => { const c = Math.cos(a), s = Math.sin(a), h = Math.hypot(c, s/BWSP); return [x + c*mx/h*u, y + s*mx/h*u, my*u]; };
const bwPlek = (x, y) => [V.cx + (x - CW/2)*V.k, V.cy + (y - CH/2)*V.k];   // schermpixel → plek op de kaart

/* ---- waar is een groep in beeld? ---- */
// alle maten: beeldpunten per modeleenheid voor voertuigen (een tank is 2 lang), en e = hoeveel groter of kleiner dat is dan 17,3
const bwU = () => clamp(11*Math.pow(V.k, -.62), 17, 29)*Math.min(1, Math.sqrt(.8/V.k))*REM/16, bwE = () => bwU()/17.3;
const FGS = 1.45, bwG = () => bwE()*(fgAan() ? FGS : 1);   // in 3D zijn de legers groter getekend dan de plaatjes, de schepen en de vliegtuigen
// figuren zie je pas als je echt inzoomt (BWRIJ); daarboven is een leger een plaatje, en dat houdt de kaart rustig. Alleen wie vecht, en wat je zelf gekozen
// hebt, blijft langer een figuur (tot BWVER). In de stand Eenvoudig, waar de generaal alles doet, zie je daarboven alleen nog wie aan het front staat (09-tekenen.js)
const BWRIJ = .19, BWVER = .42, bwGrens = k => k < .13 ? 1 : k < .16 ? 2 : k < BWRIJ ? 4 : 1e9;
// per divisie: plek (kaart), richting, het spoor achter zich (voor de bochten), verschuiving naast andere groepen, en in welke toestand ze is:
// w.r = op haar plek, w.c = in colonne, w.l = in de linie, w.z = op een schip, w.b = in landingsboten (samen 1: ze gaan vloeiend in elkaar over)
let BWS = new Map(), bwKlok = 0, bwT = 0, bwDt = 0, bwDr = 0, bwN = 0, bwSpel = null, bwKaart = null, bwStil = false;
function bwBegin(now){   // bij elk beeld van de bovenlaag; waar = de figuren kunnen getekend worden
  if(bwSpel !== G || bwKaart !== DATA){ bwSpel = G; bwKaart = DATA; BWS = new Map(); BWF.clear(); BWZ.clear(); strijdLeeg(); }
  bwStil = fxjRM.matches || !fxjOn(); bwDr = clamp(now - bwT, 0, 250); bwT = now; bwDt = G.paused || G.over || bwStil ? 0 : bwDr; bwKlok += bwDt*(1 + .2*(G.speed - 1));   // ook op een traag apparaat op echte snelheid: anders gaan de explosies in slow motion
  if(++bwN % 600 === 0) for(const [id, s] of BWS) if(s.f < bwN - 5) BWS.delete(id);
  if((BWA.ok || fgAan()) && bwN > 40 && !bwStil) strijdLaad();   // de explosies alvast ophalen: de eerste inslag moet er meteen staan
  if(!FG.stand && o3on()) fgLaad(); return o3on() && (fgAan() || FG.stand !== 1 && bwLaad(BWA));   // tekent de grafische kaart ze (of is dat nog aan het laden), dan zijn de plaatjes niet nodig
}
function bwStap(g, BT){
  const k = V.k, e = bwG(); let tx = g.x/g.n, ty = g.y/g.n, s = null, best = 1e18, hk = null, bocht = false;
  for(const id of g.ids){ const q = BWS.get(id); if(!q || q.mg && !g.mg) continue; const d = (q.x - tx)*(q.x - tx) + (q.y - ty)*(q.y - ty); if(d < best){ best = d; s = q; } }   // wie net nog met een ander samen één plaatje was, begint op haar eigen plek
  const b = BT[g.att || g.loc]; g.vecht = g.att ? b || {t:g.att, r:.5, from:g.loc} : b && !g.mars && atWar(b.att, g.c) ? b : null;
  if(g.vecht){   // tegenover elkaar: de aanvallers op hun eigen helft (verder naar voren als ze winnen), de verdedigers voor de stad
    const van = g.att ? g.loc : g.vecht.from, wg = !g.sea && !g.drop && van && P[van] && landWeg(van, g.att || g.loc), B = P[g.att || g.loc].a, A = wg && !g.att ? wg.p[wg.p.length-2] : P[van].a, dx = (B[0] - A[0])/k, dy = (B[1] - A[1])/k, L = Math.hypot(dx, dy) || 1, vd = Math.max((fgAan() ? 9 : 4)*e, L*.14); hk = Math.atan2(dy, dx);
    if(g.drop){ tx = B[0] - 30*e*k; ty = B[1] - 4*e*k; hk = 0; }
    else if(g.att){ if(!g.sea){ const f = clamp(.26 + .24*g.vecht.r, -.2, 1 - (vd + 50*e)/L); const q = wg && f > 0 && landPos(van, g.att, f); if(q){ tx = q[0]; ty = q[1]; hk = Math.atan2(q[4], q[3]); } else { tx = A[0] + dx*f*k; ty = A[1] + dy*f*k; } } }
    else if(g.vecht.air){ tx += 10*e*k; hk = Math.PI; }
    else { tx -= dx/L*vd*k; ty -= dy/L*vd*k; hk += Math.PI; }
  } else if(g.mars){ const n = P[g.mars].a, q = !g.sea && landPos(g.loc, g.mars, g.ps != null ? g.ps/g.n : g.pr); bocht = !!q; hk = q ? Math.atan2(q[4], q[3]) : Math.atan2(n[1] - ty, n[0] - tx); }
  const nieuw = !s, kijk = o3dir(g.c) ? Math.PI - .42 : .42; if(nieuw || s.f === bwN) s = s ? {...s, sp:s.sp.slice(), d:s.d.slice(), fa:s.fa.slice(), w:{...s.w}} : {x:tx, y:ty, a:hk ?? kijk, a0:hk ?? kijk, sp:[], sv:null, oh:null, w:{r:0, c:0, l:0, z:0, b:0}, vis:0, ph:0, v:0, d:[], fa:[], f:0, mg:0};   // een groep die zich splitst neemt haar plek mee
  s.f = bwN; s.mg = g.mg || 0; for(const id of g.ids) BWS.set(id, s);
  if(bocht && !g.mg){   // een weg met bochten: ook wat hij achterloopt, loopt hij over de weg in. Rechtdoor zou hij de bocht afsnijden, dwars door een ander land
    const kw = g.loc + '>' + g.mars, pr = g.ps != null ? g.ps/g.n : g.pr; if(s.kw !== kw){ s.kw = kw; s.wt = Math.hypot(s.x - P[g.loc].a[0], s.y - P[g.loc].a[1]) < 60*k ? 0 : pr; } else if(bwDt) s.wt += Math.max(0, pr - s.wt)*bwZacht(150, bwDt);
    if(!bwStil){ const q = landPos(g.loc, g.mars, Math.min(pr, s.wt)); tx = q[0]; ty = q[1]; hk = Math.atan2(q[4], q[3]); }
  } else s.kw = null;
  const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy), [X, Y] = toScreen(tx, ty), weg = X < -160 || X > CW + 160 || Y < -160 || Y > CH + 160, dicht = weg || bwStil || nieuw;
  let st = 0; const terug = g.mars && !bocht && dx*Math.cos(hk) + dy*Math.sin(hk) < 0 && d < 90*k;   // net samengevoegd met een groep die achter hem rijdt: even wachten, niet achteruit
  if(weg || bwStil || d > 330*k){ s.x = tx; s.y = ty; s.sp.length = 0; if(hk != null) s.a = s.a0 = hk; }
  else if(bwDt && d > 0 && !terug){
    st = Math.min(d*bwZacht(bocht ? 45 : g.mars ? 110 : 170, bwDt), (g.mars ? 400 : 60 + 45*G.speed)*k*bwDt/1000); s.x += dx/d*st; s.y += dy/d*st;
    if(!s.sp.length) s.a0 = st > .02*k ? Math.atan2(dy, dx) : s.a;
    const q = s.sp[s.sp.length - 1]; if(!q || Math.hypot(s.x - q[0], s.y - q[1]) >= 3.5*k){ s.sp.push([s.x, s.y, bwKlok, s.pn = (s.pn || 0) + 1 & 1]); if(s.sp.length > 54) s.sp.shift(); }
  }
  const px = st/k, rijdt = px > .1; s.v += ((bwDt ? px/bwDt*1000 : 0) - s.v)*.2; if(bwDt) s.ph += clamp(px, g.mars ? bwDt*.014*e : 0, bwDt*.055*e);
  const doel = rijdt && (!g.vecht || d > 16*k) ? Math.atan2(dy, dx) : hk; if(doel != null) s.a = bwDt ? bwDraai(s.a, doel, bwZacht(85, bwDt)) : nieuw || !rijdt ? doel : s.a;
  g.rijdt = !!g.mars || !bwStil && (rijdt || d > 2.5*k);
  const nu = g.vecht ? g.sea ? 'b' : 'l' : g.sea ? 'z' : g.rijdt ? 'c' : 'r', f = dicht ? 1 : bwZacht(170, bwDr), naar = (v, w) => { if(Math.abs(w - v) < .012) return w; overDirty = true; return v + (w - v)*f; }; s.wis = false;
  for(const q in s.w){ const v = s.w[q]; s.w[q] = naar(v, q === nu ? 1 : 0); if(v !== s.w[q]) s.wis = true; } if(nu !== 'c' && s.w.c < .02) s.sp.length = 0;
  s.vis = naar(s.vis, g.n >= bwGrens(kz(k)) || kz(k) < (g.vecht || g.sel ? BWVER : nu !== 'r' ? BWRIJ : 0) ? 1 : 0);
  g.st = s; g.px = s.x; g.py = s.y;
}
// na het plaatsen: opzij schuiven voor een andere groep gaat vloeiend, anders springen ze
function bwSchuif(g){
  const s = g.st, [x, y] = toScreen(s.x, s.y), v = g.sy - y, h = g.sx - x, f = s.sv == null ? 1 : bwZacht(G.paused ? 60 : 130, bwDr);
  s.sv = (s.sv || 0) + (v - (s.sv || 0))*f; s.sh = (s.sh || 0) + (h - (s.sh || 0))*f; s.oh = (s.oh || 0) + (g.oy - (s.oh || 0))*f; g.sy = y + s.sv; g.sx = x + s.sh; g.oy = s.oh;
}
// D schermpixels terug over het spoor (de volgers van een colonne): [x, y, richting]
function bwAchter(s, D){
  const at = r => { let x = s.x, y = s.y; for(let i = s.sp.length - 1; i >= 0; i--){ const q = s.sp[i], dx = x - q[0], dy = y - q[1], l = Math.hypot(dx, dy); if(l >= r && l > 0) return [x - dx*r/l, y - dy*r/l]; r -= l; x = q[0]; y = q[1]; } return [x - Math.cos(s.a0)*r, y - Math.sin(s.a0)*r]; };
  const k = V.k, p = at(D*k); if(D < 3) return [p[0], p[1], s.a]; const a = at((D - 5)*k), b = at((D + 5)*k); return [p[0], p[1], Math.atan2(a[1] - b[1], a[0] - b[0])];
}

/* ---- wie zie je, en waar staan ze? ---- */
// een groep laat één of meer vakken zien. Elk vak is een voertuig, een kanon of een paar soldaten: [figuur, op hun plek [x, y, houding],
// in de colonne [afstand, opzij, achterstevoren], in de linie [vooruit, opzij, wat hij schiet, houding]]. 0 = dan niet te zien (soldaten zitten in de wagen)
const BWG = {
  tank:[['tank', [0, 0], [0, 0], [3, 0, 'tank']]],
  mot:[['truck', [0, 0], [0, 0], [-17, 0, '']], ['man', 0, 0, [4, -7, 'man', 5]], ['man', 0, 0, [0, 5, 'man', 4]]],
  art:[['kanon', [3, 0], [29, 0, 1], [-7, 0, 'kanon']], ['truck', 0, [0, 0], 0], ['man', [-15, 6, 8], 0, [-15, 9, '', 5]]],
  aa:[['aa', [3, 0], [28, 0, 1], [-5, 0, 'aa']], ['truck', 0, [0, 0], 0], ['man', [-15, 6, 8], 0, [-13, 9, '', 4]]],
  inf:[['man', [-7.5, 1, 7], [0, -3.8], [3, -9, 'man', 5]], ['man', [.5, -3, 6], [2.5, 3.8], [-1, 0, 'man', 4]], ['man', [8, 2, 7], [12, -3], [2, 9.5, 'man', 5]]]};
BWG.para = BWG.mar = BWG.inf;
const BWLEN = {tank:42, mot:36, art:62, aa:60, inf:25, para:25, mar:25}, BWPLEK = [[0, 0], [-27, -11], [25, -14]];
const bwStaart = (D, t) => D - BWLEN[t] + ({art:29, aa:28}[t] || (t in BWLAAG ? 17 : 0));   // hoe ver de laatste van een colonne achter de voorste rijdt
// hooguit max vakken; de belangrijkste soort eerst, elke soort minstens één keer
function bwVakken(g, max){
  const m = Math.min(max, g.n === 1 ? 1 : g.n <= 3 ? 2 : g.n <= 7 ? 3 : 4), T = g.T.slice(0, m), q = T.map(() => 1);
  for(let r = m - T.length; r > 0; r--){ let b = 0; T.forEach((t, i) => { if(g.ty[t]/q[i] > g.ty[T[b]]/q[b]) b = i; }); q[b]++; }
  return T.flatMap((t, i) => Array(q[i]).fill(t));
}
// waar komt de kogel uit? [vooruit, omhoog] in modeleenheden; soldaten: staand of op een knie
const BWMOND = {tank:[1.27, .82], kanon:[1.1, .77], aa:[.85, 1.64], boot:[.6, .6], 4:[.57, .83], 5:[.57, .62]};
function bwGroep(ctx, g, sz){
  const s = g.st, w = s.w, k = V.k, col = o3col(g.c), U = bwU(), M = U*1.04, e = bwE(), ox = g.sx, oy = g.sy + g.oy, [hx, hy] = toScreen(s.x, s.y), sp = Math.cos(s.a) < 0 ? -1 : 1, a = s.a, c = Math.cos(a), n = Math.sin(a), zaad = fxjHash(g.key), uit = []; let ok = true, i = 0;
  if(w.z + w.b > .02){   // op zee: een vrachtschip, of landingsboten vlak voor de kust
    bwKielzog(ctx, s, ox - hx, oy - hy, 5*e, 60*e);
    if(w.z > .02) uit.push({k:'kon', i:0, x:ox, y:oy - Math.sin(bwKlok/520 + zaad)*.7*e, a, al:w.z, u:U*1.12});
    if(w.b > .02){ const m = k < .4 && g.n > 1 ? g.n > 3 ? 3 : 2 : 1; for(let j = 0; j < m; j++){ const v = (j % 2 ? -8 : 4)*e, z = (j - (m - 1)/2)*32*e; uit.push({k:'boot', i:1 + j, x:ox + c*v - n*z, y:oy + (n*v + c*z)*.75 - Math.sin(bwKlok/480 + j*2)*e, a, al:w.b, u:U, vuur:'boot', zd:zaad + j*3.7}); } } i = 5;
  }
  const land = w.r + w.c + w.l; if(land > .02){
    const W = bwVakken(g, k < .2 ? 4 : k < .42 ? 3 : k < .6 ? 2 : 1), m = W.length, nr = Math.min(3, k < .17 ? g.n > 8 ? 3 : g.n > 3 ? 2 : 1 : k < .25 && g.n > 5 ? 2 : 1), br = W.some(t => t === 'tank' || t === 'mot') ? 33 : 27; let D = 0; const lang = [];
    if(w.c > .3 && W[0] !== 'inf' && W[0] !== 'para' && W[0] !== 'mar') bwStof(ctx, s, ox - hx, oy - hy, e, 10*e);
    W.forEach((t, j) => {
      const L = BWG[t], z0 = (j - (m - 1)/2)*br + (fxjRnd(zaad, j) - .5)*4, v0 = (fxjRnd(zaad, j + 9) - .5)*8 - Math.abs(j - (m - 1)/2)*3, pl = BWPLEK[Math.min(j, 2)], mee = j < nr, r0 = L.find(q => q[1])[1], l0 = L.find(q => q[3])[3], D0 = mee ? D : 0; if(mee){ D += BWLEN[t]; s.st = bwStaart(D, t); }
      for(const q of L){
        const nrF = i++, al = ((mee && q[1] ? w.r : 0) + (mee && q[2] ? w.c : 0) + (q[3] ? w.l : 0)); if(al < .02){ s.fa[nrF] = null; continue; }
        let x = 0, y = 0, ri = a, best = 0; const R = mee ? q[1] || r0 : [0, 0], Q = q[2] || [0, 0], E = q[3] || l0, bij = (ww, X, Y, r) => { x += X*ww/land; y += Y*ww/land; if(ww > best){ best = ww; ri = r; } };
        if(w.r > .01) bij(w.r, (mee ? pl[0] + R[0] : 0)*sp*e, (mee ? pl[1] + R[1] : 0)*e, q[0] === 'man' ? a + [-.5, .4, -.15][nrF % 3] : a);
        if(w.c > .01){ const h = bwAchter(s, (D0 + Q[0])*e), S = toScreen(h[0], h[1]); bij(w.c, S[0] - hx - Math.sin(h[2])*Q[1]*e, S[1] - hy + Math.cos(h[2])*Q[1]*e*.7, h[2] + (Q[2] ? Math.PI : 0)); }
        if(w.l > .01){ const v = (v0 + E[0])*e, z = (z0 + E[1])*e; bij(w.l, c*v - n*z, (n*v + c*z)*.75, a); }
        const van = s.fa[nrF]; s.fa[nrF] = ri = van == null || bwStil ? ri : bwDraai(van, ri, bwZacht(120, bwDr)); lang.push(nrF);
        uit.push({k:q[0], i:nrF, x:ox + x, y:oy + y, a:ri, al, u:q[0] === 'man' ? M : U, vuur:w.l > .85 && q[3] ? E[2] : '', h:w.l > .5 ? E[3] : R[2], zd:zaad + nrF*3.7});
      }
    });
  }
  uit.sort((p, q) => p.y - q.y); const F = g.vecht && w.l + w.b > .5 ? g.fig = [] : null, loopt = bwDt > 0 && (g.mars || s.v > 2 || s.wis && land > .02);
  for(const f of uit){
    const mens = f.k === 'man', N = mens ? 8 : 16, r = s.d[f.i] = bwRi(f.a, N, s.d[f.i] ?? -1), ra = r*BW2/N; let x = f.x, y = f.y, p = r;
    if(f.vuur && g.vecht){ const t = strijdSinds(f.vuur, f.zd, g.vecht.t), kr = t < 300 ? (mens ? .7 : f.vuur === 'kanon' ? 4 : 2.6)*e*Math.exp(-t/90) : 0; x -= Math.cos(ra)*kr; y -= Math.sin(ra)*kr*.8; }   // terugslag
    if(mens){ const h = Math.floor(s.ph/(3.6*e) + f.i*1.3) & 3; p += (loopt && w.l < .85 ? h : f.h || 6)*8; if(loopt && h & 1) y -= .5*e; } else if(loopt && w.c > .5) y -= Math.abs(Math.sin(s.ph*.42/e + f.i*1.9))*.8*e;
    if(F){ const q = BWMOND[f.h] || BWMOND[f.k], z = q ? bwMond(x, y, f.u, ra, q[0], q[1]) : [x, y]; F.push({x, y, k:f.k, v:f.vuur, nat:f.k === 'boot', z:f.zd, mx:z[0], my:z[1], mh:z[2] || 0, a:ra}); }
    ctx.globalAlpha = Math.min(1, f.al)*s.vis; ok = bwDraw(ctx, f.k, p, col, x, y, f.u) && ok;
  }
  ctx.globalAlpha = 1; return ok;
}
// rupssporen en stof: uit het spoor zelf, dus ze blijven liggen waar hij reed en kunnen nooit opstapelen. D = waar de laatste wagen rijdt
function bwStof(ctx, s, ox, oy, e, D){
  const n = s.sp.length; if(n < 3) return; const L = [], [x0, y0] = toScreen(s.x, s.y); let x = x0, y = y0, l = 0;
  for(let i = n - 1; i >= 0 && l < D + 84*e; i--){ const p = toScreen(s.sp[i][0], s.sp[i][1]), dx = x - p[0], dy = y - p[1], d = Math.hypot(dx, dy); if(d < .3) continue; l += d; L.push([p[0] + ox, p[1] + oy, -dy/d, dx/d, l, s.sp[i]]); x = p[0]; y = p[1]; }
  ctx.lineCap = 'butt'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#2A1D0E'; ctx.lineWidth = 1.5*e;
  for(const [van, tot, al] of [[0, .5, .34], [.42, .75, .2], [.7, 1, .1]]){ ctx.globalAlpha = al; ctx.beginPath(); for(const z of [-3, 3]){ let v = false; for(const q of L){ const f = q[4]/(D + 84*e); if(f < van || f > tot) continue; const X = q[0] + q[2]*z*e, Y = q[1] + q[3]*z*e*.8; v ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); v = true; } } ctx.stroke(); }
  const kr = Math.min(1, s.v/16); if(kr > .06 && strijdLaad()){ const pen = PEN2.op(ctx); for(let i = L.length - 1; i >= 0; i--){ const q = L[i], p = (bwKlok - q[5][2])/1900, z = q[5][0]*7 + q[5][1]*3; if(q[5][3] || p >= 1) continue; vuPluk(pen, 'stof', p, q[0] + Math.sin(z)*3*e, q[1], (2 + 8*p)*e, .34 + .3*p, .75*kr, z); } }
  ctx.globalAlpha = 1;
}
function bwKielzog(ctx, s, ox, oy, b, L){   // twee schuimlijnen die achter het schip uit elkaar lopen
  const n = s.sp.length; if(n < 2) return; let [x, y] = toScreen(s.x, s.y), l = 0, pl = null, pr = null; ctx.lineCap = 'round'; ctx.strokeStyle = '#EAF6FA';
  for(let i = n - 1; i >= 0 && l < L; i--){
    const p = toScreen(s.sp[i][0], s.sp[i][1]), dx = x - p[0], dy = y - p[1], d = Math.hypot(dx, dy); if(d < .5) continue; l += d;
    const w = b*.5 + l*.17, nx = -dy/d*w, ny = dx/d*w*.75, A = [p[0] + ox + nx, p[1] + oy + ny], B = [p[0] + ox - nx, p[1] + oy - ny], al = .55*(1 - l/L);
    if(pl && al > .02){ ctx.globalAlpha = al; ctx.lineWidth = 1.7*(1 - l/L) + .5; ctx.beginPath(); ctx.moveTo(pl[0], pl[1]); ctx.lineTo(A[0], A[1]); ctx.moveTo(pr[0], pr[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); }
    pl = A; pr = B; x = p[0]; y = p[1];
  }
  ctx.globalAlpha = 1;
}

/* ---- vliegtuigen op missie: een vaste baan van de basis naar het doel en terug, uit de klok gerekend ---- */
const BWF = new Map(); let BWVL = [];   // per vlucht waar hij heen gaat (dat schuift vloeiend mee), en wat er nu in beeld vliegt
function bwBaan(f, s){   // plek op de baan: s = afgelegde weg (kaart) → [x, y, richting]. Heen, rondjes boven het doel, terug, draaien
  const D = f.D, R = f.R, c = Math.cos(f.h), n = Math.sin(f.h), B = Math.PI*2*R*f.rond, zij = r => [-n*r, c*r];
  s = bwMod(s, f.L); if(s < D) return [f.ax + c*s, f.ay + n*s, f.h];
  if((s -= D) < B){ const q = s/R, z = zij(R); return [f.bx + z[0] + c*Math.sin(q)*R + n*Math.cos(q)*R, f.by + z[1] + n*Math.sin(q)*R - c*Math.cos(q)*R, f.h + q]; }
  if((s -= B) < D){ const z = zij(2*R); return [f.bx + z[0] - c*s, f.by + z[1] - n*s, f.h + Math.PI]; }
  const q = (s - D)/R, z = zij(R); return [f.ax + z[0] - c*Math.sin(q)*R - n*Math.cos(q)*R, f.ay + z[1] - n*Math.sin(q)*R + c*Math.cos(q)*R, f.h + Math.PI + q];
}
function bwVluchten(){   // rekent uit wat er vliegt; tekenen gebeurt later (de schaduw onder de figuren, het vliegtuig erboven)
  BWVL = []; const F = new Map(), me = G.player, k = V.k, e = bwE(); if(bwStil) return F;
  for(const w of G.air){ if(w.c !== me && !atWar(me, w.c)) continue; const z = w.z || w.base; if(z === w.base || !P[z] || !P[w.base]) continue; const key = w.c + w.t + w.base + '>' + z; let f = F.get(key); if(!f) F.set(key, f = {key, c:w.c, t:w.t, a:w.base, b:z, n:0, ids:[]}); f.n++; f.ids.push(w.id); if(w.eng) f.eng = true; }
  let over = kz(k) > BWVER ? 0 : isTouch || fxjLite ? 10 : 26;   // uitgezoomd vliegt er niets: alleen het plaatje bij de basis
  for(const f of F.values()){
    const A = P[f.a].a, d = f.t !== 'fi' && strijdDoel(f.b, f.c) || P[f.b].a, z = fxjHash(f.key); let q = BWF.get(f.key); if(!q || q.f < bwN - 30) BWF.set(f.key, q = {x:d[0], y:d[1]}); q.f = bwN; const m = bwZacht(600, bwDt); q.x += (d[0] - q.x)*m; q.y += (d[1] - q.y)*m;
    f.rond = f.t === 'fi' ? 1.5 : .5; f.R = 20*e*k; f.ax = A[0]; f.ay = A[1]; f.bx = q.x; f.by = q.y; f.D = Math.hypot(q.x - A[0], q.y - A[1]) || 1; f.h = Math.atan2(q.y - A[1], q.x - A[0]); f.L = 2*f.D + BW2*f.R*(f.rond + .5); f.z = z;
    f.T = (2*distKm(f.a, f.b) + 210*(f.rond + .5))/165*1000; f.v = f.L/f.T; f.s = bwMod(bwKlok/f.T + z, 1)*f.L; f.e = e;   // T hangt niet van de zoom af, anders verspringen ze bij het zoomen
    const N = Math.min(3, 1 + (f.n > 2) + (f.n > 5)); f.p = [];
    for(let j = 0; j < N && over > 0; j++){
      const s = f.s - (j ? 15*e*k : 0), p = bwBaan(f, s), zij = (j === 1 ? -11 : j === 2 ? 11 : 0)*e, [X, Y] = toScreen(p[0], p[1]), x = X - Math.sin(p[2])*zij, y = Y + Math.cos(p[2])*zij*.8; if(x < -40 || x > CW + 40 || y < -40 || y > CH + 60) continue;
      const r = bwMod(s, f.L), hoog = r => { const op = Math.min(1, Math.min(r, f.L - r)/(46*e*k)), duik = f.t === 'cas' ? Math.max(0, 1 - Math.abs(r - f.D + 5*e*k)/(40*e*k)) : 0; return (9 + 18*op*op*(3 - 2*op) - 13*duik*duik*(3 - 2*duik))*e; }, h = hoog(r);
      f.p.push([x, y - h, p[2], r, y, h]); BWVL.push({k:f.t, x, y, h, a:p[2], col:o3col(f.c), u:bwU()*(f.t === 'bo' ? .84 : .8), rol:clamp(fgBuig(f, s)*(f.t === 'bo' ? .55 : .95), -1, 1) + .07*Math.sin(bwKlok/800 + j*2 + z*9), duik:clamp((hoog(bwMod(s + 5*e*k, f.L)) - hoog(bwMod(s - 5*e*k, f.L)))/(10*e), -.75, .75)}); over--;
    }
  }
  return F;
}
function bwSchaduw(ctx){ for(const v of BWVL){ ctx.globalAlpha = .24; bwDraw(ctx, v.k, bwRi(v.a, 16, -1), 'schaduw', v.x + v.h*.42, v.y + 2, v.u*.95); } ctx.globalAlpha = 1; }
function bwVliegers(ctx){ for(const v of BWVL) bwDraw(ctx, v.k, bwRi(v.a, 16, -1), v.col, v.x, v.y - v.h, v.u); }

/* ---- vloten: varen rondjes in hun zeegebied, en echt naar een ander zeegebied toe ---- */
const BWZ = new Map();
// (tx, ty) = ligplaats op de kaart, fase = waar in het rondje. Geeft het schip: z = plek in beeld, a = richting
function bwRuim(x, y, R, rand){   // hoeveel van een cirkel met straal R rond (x, y) past er op zee? Dan vaart er geen schip het strand op
  const N = NZG; if(!N || N.d !== DATA) return 1; for(const f of [1, .8, .6, .42, .25]){ let ok = true; for(let i = 0; i < 12 && ok; i++){ const a = i*BW2/12, X = Math.floor((x + Math.cos(a)*(R*f + rand))*N.sc), Y = Math.floor((y + Math.sin(a)*(R*f + rand)*BWSP)*N.sc); if(X >= 0 && Y >= 0 && X < N.gw && Y < N.gh && N.id[Y*N.gw + X] < 0) ok = false; } if(ok) return f; } return .14;
}
function bwVaar(id, tx, ty, fase){
  const k = V.k, e = bwE(); let s = BWZ.get(id); if(!s || s.f < bwN - 120){ s = {bx:tx, by:ty, x:tx, y:ty, a:null, sp:[], d:[], rust:1}; BWZ.set(id, s); } s.f = bwN;
  const dx = tx - s.bx, dy = ty - s.by, d = Math.hypot(dx, dy); if(bwStil || d > 900*k){ s.bx = tx; s.by = ty; s.sp.length = 0; }
  else if(bwDt && d > 0){ const st = Math.min(d, 62*k*bwDt/1000*(1 + .25*(G.speed - 1))); s.bx += dx/d*st; s.by += dy/d*st; }
  const vaart = d > 3*k, f = bwKlok/20000*BW2 + fase, ruim = bwRuim(tx, ty, 26*e*k, 20*e*k); s.ru = s.ru == null ? ruim : s.ru + (ruim - s.ru)*bwZacht(1500, bwDt); const R = 26*e*k*s.rust*s.ru; s.rust += ((vaart ? 0 : 1) - s.rust)*bwZacht(900, bwDt);
  const x = s.bx + Math.cos(f)*R, y = s.by + Math.sin(f)*R*BWSP, mx = x - s.x, my = y - s.y;   // een ruime cirkel: een schip draait niet om zijn as
  if(s.a == null) s.a = s.a0 = Math.atan2(Math.cos(f)*BWSP, -Math.sin(f)); else if(bwDt && Math.hypot(mx, my) > .02*k) s.a = bwDraai(s.a, Math.atan2(my, mx), bwZacht(260, bwDt));
  s.x = x; s.y = y; const q = s.sp[s.sp.length - 1]; if(bwDt && (!q || Math.hypot(x - q[0], y - q[1]) >= 3*k)){ s.sp.push([x, y, bwKlok]); if(s.sp.length > 40) s.sp.shift(); }
  s.z = toScreen(x, y); return s;
}
const BWSCH = {bb:[1.14, 9], cr:[1.05, 6.5], dd:[1, 5], sub:[.95, 3.5]};   // [maat, breedte van het kielzog]
function bwSchip(ctx, s, t, col, dx, dy, i){   // één schip bij plek s, dx en dy schermpixels ernaast; i = het hoeveelste van deze vloot
  const e = bwE(); bwKielzog(ctx, s, dx, dy, BWSCH[t][1]*e, 50*e);
  return bwDraw(ctx, t, s.d[i] = bwRi(s.a, 16, s.d[i] ?? -1), col, s.z[0] + dx, s.z[1] + dy - Math.sin(bwKlok/620 + i*2)*.7*e, bwU()*BWSCH[t][0]);
}
