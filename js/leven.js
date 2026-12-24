'use strict';
/* ================= leven op de kaart =================
   Ver ingezoomd krijgt de kaart dorpen, steden met fabrieken, wegen, rijdende vrachtwagens en de troepen zelf.
   Dorpen, steden en wegen veranderen zelden: die gaan mee in de kaartbuffer (renderBase). Alles wat beweegt staat in de bovenlaag.
   Het is versiering op basis van echte spelgegevens (fabrieken, divisies, schade); de spelregels gebruiken er niets van. */
const LIFE_ON = 1.05, LIFE_FULL = 0.75;   // km per schermpixel: vanaf ON wordt het zichtbaar, vanaf FULL helemaal
const lifeA = k => clamp((LIFE_ON - k*KM) / (LIFE_ON - LIFE_FULL), 0, 1);
const lifeZ = k => clamp(Math.sqrt(LIFE_ON / (k*KM)), 1, 2) * REM/16;   // tekeningen groeien rustig mee met inzoomen
const NOMOVE = matchMedia('(prefers-reduced-motion: reduce)');
const hash = s => { let h = 7; for(let i = 0; i < s.length; i++) h = (h*131 + s.charCodeAt(i)) >>> 0; return h; };
const rngOf = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/* ---- waar ligt wat? Vast per provincie (zelfde plek bij elk spel), pas berekend als de provincie in beeld komt ---- */
let LIFE = {}, LIFED = null, XROAD = {};
const inProv = (p, x, y, m) => { const q = PATH[p], t = (a, b) => hitCtx.isPointInPath(q, a, b, 'evenodd'); return t(x, y) && (!m || (t(x - m, y) && t(x + m, y) && t(x, y - m) && t(x, y + m))); };
// een licht gebogen weg van a naar b; null als hij buiten de toegestane provincies (dus door zee of een ander land) zou lopen
function roadOf(a, b, ps, r){
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if(L < 1e-6) return null;
  const bend = (r() - 0.5) * 0.3, cx = (a[0] + b[0])/2 - dy*bend, cy = (a[1] + b[1])/2 + dx*bend, n = 12, pts = [];
  for(let i = 0; i <= n; i++){
    const t = i/n, u = 1 - t, x = u*u*a[0] + 2*u*t*cx + t*t*b[0], y = u*u*a[1] + 2*u*t*cy + t*t*b[1];
    if(i && i < n && !ps.some(p => inProv(p, x, y))) return null;
    pts.push([x, y]);
  }
  return {pts, L, s: r(), ps};
}
function lifeOf(p){
  if(LIFED !== DATA){ LIFED = DATA; LIFE = {}; XROAD = {}; }
  let l = LIFE[p]; if(l) return l;
  const r = rngOf(hash(p)), A = P[p].a, b = BBOX[p], m = 6/KM, d = 22/KM;
  // de stad ligt naast het punt waar de fiches staan, zodat je beide ziet
  let city = A;
  for(const [x, y] of [[-1, .3], [-.8, -.6], [-.3, 1], [.8, .7], [1, 0], [0, -1]]) if(inProv(p, A[0] + x*d, A[1] + y*d, m)){ city = [A[0] + x*d, A[1] + y*d]; break; }
  const vil = [], n = clamp(Math.round((P[p].ar || 1)*KM*KM / 2600) + 1, 2, 24);
  for(let i = 0; i < n; i++){
    let best = null, bd = 9/KM;   // de beste van een paar gokken: zo ver mogelijk van wat er al ligt
    for(let k = 0; k < 14; k++){
      const x = b[0] + r()*(b[2] - b[0]), y = b[1] + r()*(b[3] - b[1]);
      if(!inProv(p, x, y, m)) continue;
      let q = Math.min(Math.hypot(x - city[0], y - city[1])*0.7, Math.hypot(x - A[0], y - A[1])*0.7);
      for(const v of vil) q = Math.min(q, Math.hypot(x - v[0], y - v[1]));
      if(q > bd){ bd = q; best = [x, y]; }
    }
    if(best) vil.push([best[0], best[1], Math.floor(r()*1e9)]);
  }
  // wegen: elk dorp aan het dichtstbijzijnde punt dat al verbonden is
  const roads = [], net = [city], todo = vil.slice();
  while(todo.length){
    let bi = 0, bn = net[0], bd = Infinity;
    todo.forEach((v, i) => { for(const c of net){ const q = Math.hypot(v[0] - c[0], v[1] - c[1]); if(q < bd){ bd = q; bi = i; bn = c; } } });
    const v = todo.splice(bi, 1)[0], w = roadOf(bn, v, [p], r); if(w) roads.push(w);
    net.push(v);
  }
  return LIFE[p] = {city, vil, roads, seed: hash(p + 's')};
}
// de grote weg tussen de steden van twee buurprovincies (niet over zee)
function crossRoad(p, q){
  const k = ek(p, q); let w = XROAD[k]; if(w !== undefined) return w;
  return XROAD[k] = SEA.has(k) ? null : roadOf(lifeOf(p < q ? p : q).city, lifeOf(p < q ? q : p).city, [p, q], rngOf(hash(k)));
}
function lifeRoads(vis){
  const out = [], seen = new Set();
  for(const p of vis){
    out.push(...lifeOf(p).roads);
    for(const q of ADJ[p]){ const k = ek(p, q); if(seen.has(k)) continue; seen.add(k); const w = crossRoad(p, q); if(w) out.push(w); }
  }
  return out;
}
// een nieuwe fabriek of een andere eigenaar in beeld: de buffer opnieuw tekenen
function lifeChanged(p){ if(CV && lifeA(CV.k) > 0 && inBuf(p)) baseDirty = true; }

/* ---- vaste dingen, in de kaartbuffer ---- */
const ROOF = ['#8E4B3A', '#7A5540', '#A1583F', '#6D5A4C'], WALL = ['#E2D8C2', '#D2C6AD', '#EDE6D6'];
function house(ctx, x, y, w, h, r){
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x - w/2 + 1, y - h + 1, w + .6, h);
  ctx.fillStyle = WALL[Math.floor(r()*3)]; ctx.fillRect(x - w/2, y - h, w, h);
  ctx.fillStyle = ROOF[Math.floor(r()*4)]; ctx.beginPath(); ctx.moveTo(x - w/2 - .8, y - h); ctx.lineTo(x, y - h - w*0.55); ctx.lineTo(x + w/2 + .8, y - h); ctx.closePath(); ctx.fill();
}
function church(ctx, x, y){
  ctx.fillStyle = '#D9CFBA'; ctx.fillRect(x - 1.5, y - 7, 3, 7); ctx.fillRect(x + 1, y - 3.6, 5, 3.6);
  ctx.fillStyle = '#4E5A62'; ctx.beginPath(); ctx.moveTo(x - 2.1, y - 7); ctx.lineTo(x, y - 13); ctx.lineTo(x + 2.1, y - 7); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7A5540'; ctx.beginPath(); ctx.moveTo(x + 1, y - 3.6); ctx.lineTo(x + 2.4, y - 6); ctx.lineTo(x + 6.4, y - 3.6); ctx.closePath(); ctx.fill();
}
function tower(ctx, x, y, w, h){
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x - w/2 + 1, y - h + 1, w + .8, h);
  ctx.fillStyle = '#B9BDB6'; ctx.fillRect(x - w/2, y - h, w, h);
  ctx.fillStyle = '#566068'; for(let i = 2; i < h - 1.5; i += 2.6) for(let j = 1.2; j < w - 1; j += 2.2) ctx.fillRect(x - w/2 + j, y - h + i, 1, 1.3);
}
function village(ctx, seed){
  const r = rngOf(seed), n = 3 + Math.floor(r()*3);
  ctx.fillStyle = 'rgba(38,66,40,.75)'; for(let i = 0; i < 3; i++){ ctx.beginPath(); ctx.arc(-10 + r()*20, -5 + r()*7, 1.7 + r()*.8, 0, 7); ctx.fill(); }
  if(r() < 0.45) church(ctx, 1, -2.5);
  for(let i = 0; i < n; i++) house(ctx, -8 + i*(16/(n - 1)) + r()*2, i % 2 ? 3 : 0, 4 + r()*1.4, 2.8, r);
}
function cityArt(ctx, st, seed){
  const r = rngOf(seed), w = 9 + 5*st;
  if(st > 1) for(let i = 0; i < 2 + 2*st; i++) tower(ctx, -w*.7 + i*(1.4*w/(1 + 2*st)), -3, 4 + r()*1.6, 7 + r()*(st === 3 ? 10 : 5));
  church(ctx, w*(r() - .5)*.7, -1);
  const n = 4 + 2*st; for(let i = 0; i < n; i++) house(ctx, -w + i*(2*w/(n - 1)), i % 2 ? 4 : 1, 4.4 + r()*1.4, 3, r);
}
function drawLifeBase(ctx, vis, bw, bh){
  const a = lifeA(V.k); if(!a) return;
  const z = lifeZ(V.k), X = x => (x - V.cx)/V.k + bw/2, Y = y => (y - V.cy)/V.k + bh/2;
  const on = (x, y) => x > -80 && x < bw + 80 && y > -80 && y < bh + 80;
  ctx.save(); ctx.setTransform(Q, 0, 0, Q, 0, 0); ctx.globalAlpha = a; ctx.lineCap = ctx.lineJoin = 'round';
  // wegen: donkere rand met licht midden; de grote wegen iets breder
  const big = new Path2D(), small = new Path2D();
  for(const w of lifeRoads(vis)){ const q = w.ps.length > 1 ? big : small; w.pts.forEach(([x, y], i) => i ? q.lineTo(X(x), Y(y)) : q.moveTo(X(x), Y(y))); }
  ctx.strokeStyle = 'rgba(18,22,24,.45)'; ctx.lineWidth = 2.6*z; ctx.stroke(big); ctx.lineWidth = 1.7*z; ctx.stroke(small);
  ctx.strokeStyle = 'rgba(222,210,178,.6)'; ctx.lineWidth = 1.3*z; ctx.stroke(big); ctx.lineWidth = .7*z; ctx.stroke(small);
  const at = (x, y, s, fn) => { const sx = X(x), sy = Y(y); if(!on(sx, sy)) return; ctx.save(); ctx.translate(sx, sy); ctx.scale(s, s); fn(ctx); ctx.restore(); };
  drawPiers(at, vis);
  for(const p of vis){
    const l = lifeOf(p), st = STAR[p] || 1, f = G ? Math.min(8, Math.round(facN(p))) : 0;
    for(const v of l.vil) at(v[0], v[1], z*.9, () => village(ctx, v[2]));
    at(l.city[0], l.city[1], z, () => {
      for(let i = 0; i < f; i++) drawSil(ctx, 'fab', -11 - 5*st - 11*(i >> 1), (i % 2 ? 4 : -6), 11, '#E3A23C', '#2C353C');   // elke fabriek die er echt staat
      cityArt(ctx, st, l.seed);
      ctx.font = '600 9px ' + FONT_UI; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      const nm = CITY[p] || P[p].n; ctx.lineWidth = 2.4; ctx.strokeStyle = 'rgba(8,12,15,.8)'; ctx.strokeText(nm, 0, 7); ctx.fillStyle = '#F1EDE2'; ctx.fillText(nm, 0, 7);
    });
  }
  ctx.restore();
}

/* ---- wat beweegt, in de bovenlaag: staat stil als het spel op pauze staat of het systeem om weinig beweging vraagt ---- */
let LT = 0, LTL = 0;
const LFLIP = {mot:1};   // dit silhouet kijkt naar links, de andere naar rechts
const FIGN = {inf:3, mar:3, para:3};   // drie soldaten per divisie, één voertuig of kanon
function figure(ctx, t, x, y, s, left, fill){
  const q = silPath(t); ctx.save(); ctx.translate(x, y); ctx.scale((left !== !!LFLIP[t] ? -1 : 1)*s/24, s/24); ctx.translate(-12, -22);
  ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(8,12,15,.85)'; ctx.lineWidth = 3.4; ctx.stroke(q.p); ctx.fillStyle = fill; ctx.fill(q.p);
  if(q.d){ ctx.fillStyle = '#1A2026'; ctx.fill(q.d); } ctx.restore();
}
function smoke(ctx, x, y, z, seed, hot){
  for(let i = 0; i < 4; i++){ const f = (LT*.35 + i/4 + seed) % 1; ctx.fillStyle = hot && f < .18 ? 'rgba(255,176,70,.9)' : 'rgba(40,44,48,' + (.55*(1 - f)).toFixed(2) + ')';
    ctx.beginPath(); ctx.arc(x + Math.sin(i*2.4 + seed*9)*4*z + f*9*z, y - f*22*z, (2 + f*5)*z, 0, 7); ctx.fill(); }
}
function drawLifeOver(ctx, list, alist, onScreen){
  const now = performance.now(), dt = Math.min(.1, (now - LTL)/1000); LTL = now;
  const a = lifeA(V.k); if(!a) return;
  if(!G.paused && !G.over && !NOMOVE.matches) LT += dt * (.7 + .3*G.speed);
  const me = G.player, z = lifeZ(V.k), x0 = V.cx - CW/2*V.k, x1 = V.cx + CW/2*V.k, y0 = V.cy - CH/2*V.k, y1 = V.cy + CH/2*V.k;
  const vis = PIDS.filter(p => { const b = BBOX[p]; return !(b[2] < x0 || b[0] > x1 || b[3] < y0 || b[1] > y1); });
  ctx.save(); ctx.globalAlpha = a;
  // vrachtwagens: over de grote wegen binnen één land, en over een deel van de dorpswegen
  for(const w of lifeRoads(vis)){
    const big = w.ps.length > 1, c = G.ctrl[w.ps[0]];
    if(big ? G.ctrl[w.ps[1]] !== c : w.s > .35) continue;
    const f0 = (w.s*7 + LT*5/KM/w.L) % 2, back = f0 > 1, f = (back ? 2 - f0 : f0)*(w.pts.length - 1), i = Math.min(w.pts.length - 2, Math.floor(f)), A = w.pts[i], B = w.pts[i+1];
    const [x, y] = toScreen(A[0] + (B[0] - A[0])*(f - i), A[1] + (B[1] - A[1])*(f - i));
    if(onScreen(x, y, 20)) figure(ctx, 'mot', x, y + 2*z, 11*z, (B[0] < A[0]) !== back, shade(colorOf(c), .45));
  }
  // rook boven gebombardeerde steden en boven gevechten
  for(const p of vis) if((G.dmg[p] || 0) > G.day){ const l = lifeOf(p), [x, y] = toScreen(l.city[0], l.city[1]); smoke(ctx, x - 12*z, y - 6*z, z, l.seed % 97/97); }
  for(const b of G.battles){ if(b.att !== me && b.def !== me) continue; const [x, y] = toScreen(P[b.t].a[0], P[b.t].a[1]); if(onScreen(x, y, 60)) for(let i = 0; i < 3; i++) smoke(ctx, x + (i - 1)*26*z, y + (i % 2 ? 26 : 14)*z, z*.9, i*.31, true); }
  // de troepen zelf, onder hun fiche: per divisie drie soldaten of één voertuig
  const used = [], S = 13*z, gap = 10.5*z, rowH = 13*z;
  for(const g of list) if(onScreen(g.sx, g.sy, 60)) used.push([g.sx - g.w/2, g.sx + g.w/2, g.sy - 14, g.sy + 14]);
  for(const g of list){
    if(!onScreen(g.sx, g.sy, 60)) continue;
    const fig = []; for(const t of g.types) for(let i = 0; i < Math.min(6, g.ty[t]*(FIGN[t] || 1)); i++) fig.push(t);
    fig.length = Math.min(fig.length, 12);
    const per = Math.min(6, fig.length), rows = Math.ceil(fig.length/per), w = per*gap, h = rows*rowH;
    let y = g.sy + 17*REM/16;
    for(let k = 0; k < 6; k++){ const o = used.find(o => o[0] < g.sx + w/2 && o[1] > g.sx - w/2 && o[2] < y + h && o[3] > y); if(!o) break; y = o[3] + 2; }
    used.push([g.sx - w/2, g.sx + w/2, y, y + h]);
    const u = unitById(g.ids[0]), to = u && (u.att || u.path[0]), left = !!to && P[to].a[0] < P[g.loc].a[0], col = shade(colorOf(g.c), .5);
    fig.forEach((t, i) => {
      const x = g.sx + (i % per - (per - 1)/2)*gap, yy = y + (Math.floor(i/per) + 1)*rowH - 1 - (to && !u.att ? Math.abs(Math.sin(LT*7 + i*1.7))*1.6*z : 0);
      figure(ctx, t, x, yy, S, left, col);
      if(u && u.att && (LT*2.3 + i*.37) % 1 < .16){ ctx.fillStyle = '#FFD27A'; ctx.beginPath(); ctx.arc(x + (left ? -6 : 6)*z, yy - 7*z, 1.9*z, 0, 7); ctx.fill(); }   // mondingsvuur
    });
  }
  drawShips(ctx, z, onScreen);
  // vliegtuigen op missie cirkelen boven hun zone
  for(const g of alist) for(const q of g.c === me ? Object.keys(g.zones) : [g.loc]){
    const [x, y] = toScreen(P[q].a[0], P[q].a[1]); if(!onScreen(x, y, 80)) continue;
    for(let i = 0; i < Math.min(3, g.n); i++){
      const an = LT*.8 + i*.35 + hash(g.t)*.7, R = (44 + 9*i)*z;
      ctx.save(); ctx.translate(x + Math.cos(an)*R, y + Math.sin(an)*R*.6); ctx.rotate(Math.atan2(Math.cos(an)*.6, -Math.sin(an)) + Math.PI/2);
      drawSil(ctx, g.t, 1, 2, 15*z, 'rgba(0,0,0,.4)', 'rgba(0,0,0,.4)'); drawSil(ctx, g.t, 0, 0, 15*z, '#10171D', shade(colorOf(g.c), .55)); ctx.restore();
    }
  }
  ctx.restore();
}
