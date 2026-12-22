'use strict';
/* ================= gevechten in beeld ================= */
/* Wat je ziet als er gevochten wordt: mondingsvuur, lichtspoor, inslagen, explosies, rook, brand, kraters en wrakken, plus de bommen,
   raketten en parachutes. De explosies zijn vooraf uitgerekend (tools/objecten/maakvuur.js → img/vuur.webp en img/atoom.webp).
   Elke schutter schiet op de maat van bwKlok: bij pauze staat alles stil en er kan zich nooit iets ophopen. Puur beeld: niets hiervan
   komt in de spelstand en niets beïnvloedt de simulatie. */
const VUUR = {   // [breed, hoog, beeldjes, voet x, voet y, duur in ms]: zelfde volgorde als in tools/objecten/maakvuur.js
  knal:[128, 128, 22, .5, .82, 1240], knal2:[128, 128, 22, .5, .82, 1240], aarde:[96, 96, 14, .5, .86, 920], water:[96, 96, 14, .5, .86, 920], rook:[72, 72, 8, .5, .55, 0], lucht:[64, 64, 10, .5, .56, 760], vlam:[56, 72, 12, .5, .9, 0], mond:[64, 40, 4, .12, .5, 100]};
const ATOOM = {atoom:[224, 224, 24, .5, .8, 3700]};
const vuVel = (T, url, breed) => { const b = {T, url, img:null, ok:false, v:{}}; let x = 0, y = 0, rij = 0; for(const k in T){ const [w, h, n] = T[k], q = b.v[k] = []; if(x && x + w > breed || x && rij && h > rij){ x = 0; y += rij; rij = 0; } for(let i = 0; i < n; i++){ if(x + w > breed){ x = 0; y += rij; rij = 0; } rij = Math.max(rij, h); q.push([x, y]); x += w; } } return b; };
const VUA = vuVel(VUUR, 'img/vuur.webp', 1408), VUT = vuVel(ATOOM, 'img/atoom.webp', 1792), VUR = {};
function strijdLaad(){ if(!VUA.img) bwLaad(VUA); if(VUA.ok && !VUR.stof) vuRookmaken(); return VUA.ok; }
function vuRookmaken(){   // dezelfde rook in drie kleuren: gewoon, stof van de weg, en zwart van brandende wrakken
  const [w, h, n] = VUUR.rook, vel = f => { const c = document.createElement('canvas'); c.width = w*n; c.height = h; f(c.getContext('2d')); return c; }, bron = vel(x => VUA.v.rook.forEach((q, i) => x.drawImage(VUA.img, q[0], q[1], w, h, i*w, 0, w, h)));
  for(const [k, col] of [['stof', '#C9AE84'], ['zwart', '#4C4640'], ['rook', '#E9E4DC']]) VUR[k] = vel(x => { x.drawImage(bron, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = col; x.fillRect(0, 0, w*n, h); x.globalCompositeOperation = 'destination-in'; x.drawImage(bron, 0, 0); });
  const g = VUR.gloed = document.createElement('canvas'); g.width = g.height = 64; const x = g.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,214,140,.95)'); r.addColorStop(.35, 'rgba(255,150,60,.42)'); r.addColorStop(1, 'rgba(255,110,30,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64);
  const kr = VUR.krater = document.createElement('canvas'); kr.width = 64; kr.height = 40; const y = kr.getContext('2d'); y.scale(1, .62); const q = y.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(18,13,8,.9)'); q.addColorStop(.45, 'rgba(26,19,11,.62)'); q.addColorStop(1, 'rgba(34,25,14,0)'); y.fillStyle = q; y.beginPath(); for(let i = 0; i < 18; i++){ const a = i*BW2/18, R = 31*(i % 2 ? .66 + .2*fxjRnd(i, 3) : .9 + .1*fxjRnd(i, 5)); y.lineTo(32 + Math.cos(a)*R, 32 + Math.sin(a)*R); } y.closePath(); y.fill();
}
function vuBeeld(ctx, b, k, i, x, y, w){ const v = b.T[k], q = b.v[k][i], h = w*v[1]/v[0]; ctx.drawImage(b.img, q[0], q[1], v[0], v[1], x - v[3]*w, y - v[4]*h, w, h); }
// welk beeldje hoort bij t ms na het begin? In het begin gaat het snel: daar staan de meeste. -1 = nog niet begonnen of al voorbij
const vuNr = (v, t) => t < 0 || t >= v[5] ? -1 : Math.min(v[2] - 1, Math.floor(v[2]*Math.pow(t/v[5], .8)));
function vuOp(ctx, k, t, x, y, w){
  const i = vuNr(VUUR[k], t); if(i < 0) return;
  if(t < 170 && (k === 'knal' || k === 'knal2')){ ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .8*(1 - t/170); ctx.drawImage(VUR.gloed, x - w*.8, y - w*.62, w*1.6, w); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }   // de grond licht op
  vuBeeld(ctx, VUA, k, i, x, y, w);
}
function vuurRook(ctx, i, kl, x, y, w, a){ ctx.globalAlpha = a; ctx.drawImage(VUR[kl], i*72, 0, 72, 72, x - w/2, y - w*.55, w, w); }
// rook die opstijgt en met de wind uitwaaiert; z = zaad, a = dichtheid, vuur = met vlammen aan de voet
function vuZuil(ctx, x, y, z, e, a, vuur){
  const n = fxjLite || isTouch ? 4 : 6; if(a <= .02) return;
  if(vuur) vuBeeld(ctx, VUA, 'vlam', Math.floor(bwKlok/72 + z*12) % 12, x, y + e, 21*e*Math.min(1, a*1.4));
  for(let i = 0; i < n; i++){ const p = bwKlok/2700 + i/n + z, f = p - Math.floor(p), al = a*.95*Math.min(1, f/.14)*(1 - f); if(al > .02) vuurRook(ctx, (i*3 + Math.floor(p)) & 7, i % 3 ? 'zwart' : 'rook', x + (f*f*19 + Math.sin(p*2 + i)*1.6)*e, y - (5 + 44*f)*e, (13 + 32*f)*e, al); }
  ctx.globalAlpha = 1;
}

/* ---- de gevechten ---- */
// SJ: per provincie waar gevochten wordt; SJE: explosies, raketten en rook die vanzelf aflopen; SJK: kraters; SJW: wrakken; SJV: wie er vocht in het vorige beeld
let SJ = new Map(), SJE = [], SJK = [], SJW = [], SJV = new Map();
function strijdLeeg(){ SJ = new Map(); SJE = []; SJK = []; SJW = []; SJV = new Map(); }
const SJT = {tank:2100, kanon:2900, aa:1500, man:1350, boot:2300, schip:2700};   // om de zoveel ms een schot (of een salvo)
const strijdT = (v, z) => SJT[v]*(.82 + .36*fxjRnd(z, 3));
// hoeveel beurten heeft deze schutter al gehad? Vlak na het begin van een gevecht komen de eerste schoten meteen
const strijdFase = (v, z, S) => (bwKlok - S.t0)/strijdT(v, z) - .42*fxjRnd(z, 7);
function strijdSinds(v, z, t){ const S = SJ.get(t); if(!S) return 1e9; const p = strijdFase(v, z, S); return p < 0 ? 1e9 : (p - Math.floor(p))*strijdT(v, z); }   // ms na zijn laatste schot: voor de terugslag
const strijdExtra = e => { if(SJE.length < 60) SJE.push(e); };
const strijdKrater = (x, y, w, na = 0) => { SJK.push({x, y, w, t0:bwKlok + na}); if(SJK.length > 40) SJK.shift(); };
// voor het tekenen: welke gevechten zijn er bij, welke zijn beslist, en wie is er gesneuveld?
function strijdBegin(BT){
  const me = G.player, e = bwE();
  if(SJV.size){ let n = 0; for(const [id, [t, g]] of SJV) if(!unitById(id) && bwDr < 250 && n++ < 6) strijdDood(t, g, id); SJV = new Map(); }
  for(const t in BT){ const b = BT[t]; if(!P[t] || !P[b.from]) continue; let S = SJ.get(t); if(!S){ const a = P[t].a; SJ.set(t, S = {t, t0:bwKlok, z:fxjHash(t), q:new Map(), zuil:[], r:.5, x:a[0], y:a[1], a:null, d:null}); } S.b = b; S.mijn = b.att === me || b.def === me; S.A = []; S.D = []; }
  for(const [t, S] of SJ) if(!BT[t]){ SJ.delete(t); strijdEinde(t, S, e); }
}
function strijdDood(t, g, id){   // een divisie is weg: haar voertuig ontploft en blijft als wrak liggen
  const F = g.fig; if(!F || !F.length) return; const wil = {tank:'tank', mot:'truck', art:'kanon', aa:'aa'}[t], L = F.filter(f => f.k === (g.sea ? 'boot' : wil || 'man')), f = (L.length ? L : F)[id % (L.length || F.length)], [x, y] = bwPlek(f.x, f.y), z = fxjRnd(id, 3);
  strijdExtra({k:g.sea ? 'water' : 'knal', x, y, w:wil ? 58 : 44, t0:bwKlok, z}); if(g.sea) return;
  strijdKrater(x, y, wil ? 34 : 24); if(wil && f.k === wil){ SJW.push({k:f.k, r:f.r, x, y, z, t0:bwKlok + 120, h:g.oy}); if(SJW.length > 14) SJW.shift(); }
}
function strijdEinde(t, S, e){   // beslist: een zware klap bij wie verliest, en daarna rook
  if(!S.zicht || !strijdLaad() || !fxjOn() || bwStil || bwDr >= 250) return;
  const won = G.ctrl[t] !== S.b.def, q = (won ? S.d : S.a) || [S.x, S.y], k = V.k, n = S.mijn ? 3 : 1;
  for(let i = 0; i < n; i++) strijdExtra({k:i % 2 ? 'knal2' : 'knal', x:q[0] + (i ? (i - 1.5)*38*e*k : 0), y:q[1] + (i ? (fxjRnd(S.z, i) - .6)*16*e*k : 0), w:[96, 76, 66][i], t0:bwKlok + i*190, z:S.z + i});
  strijdKrater(q[0], q[1], 46); strijdExtra({k:'zuil', x:q[0], y:q[1], t0:bwKlok + 260, d:S.mijn ? 7000 : 3500, z:S.z, w:won ? 1 : .75}); if(S.mijn) sfx('dreun');
}
// waar mikken bommenwerpers op? Op de linie van de vijand bij provincie p (of vanuit p), anders niets bijzonders
function strijdDoel(p, c){ for(const S of SJ.values()) if(S.t === p || S.b.from === p){ const q = atWar(c, S.b.att) ? S.a : atWar(c, S.b.def) ? S.d : null; if(q) return q; } return null; }
function strijdMeld(g){   // een groep die vecht meldt haar schutters aan bij het gevecht
  const S = SJ.get(g.vecht.t); if(!S || !g.fig) return; (g.att ? S.A : S.D).push(...g.fig); if(g.sea) S.zee = true; for(const id of g.ids){ const u = unitById(id); if(u) SJV.set(id, [u.t, g]); }
}
// kraters, wrakken en de schaduw van vliegtuigen: onder de figuren
function strijdGrond(ctx){
  if(!strijdLaad()) return; const e = bwE();
  SJK = SJK.filter(q => bwKlok - q.t0 < 16000); SJW = SJW.filter(q => bwKlok - q.t0 < 12000);
  for(const q of SJK){ const t = bwKlok - q.t0, [x, y] = toScreen(q.x, q.y), w = q.w*e; if(t < 60 || x < -40 || x > CW + 40 || y < -40 || y > CH + 40) continue; ctx.globalAlpha = .62*Math.min(1, (16000 - t)/6000); ctx.drawImage(VUR.krater, x - w/2, y - w*.31, w, w*.62); }
  for(const q of SJW){ const t = bwKlok - q.t0, [x, y] = toScreen(q.x, q.y); if(t < 0 || x < -40 || x > CW + 40 || y < -40 || y > CH + 40) continue; ctx.globalAlpha = Math.min(1, (12000 - t)/2500); if(V.k < BWVER) bwDraw(ctx, q.k, q.r, 'wrak', x, y, bwU()); }
  ctx.globalAlpha = 1; bwSchaduw(ctx);
}
// één schutter: mondingsvuur, lichtspoor en inslag, afhankelijk van hoe lang geleden hij schoot
function strijdSchot(ctx, S, f, E, e){
  const p = strijdFase(f.v, f.z, S); if(p < 0) return; const T = strijdT(f.v, f.z), c = Math.floor(p), t = (p - c)*T; let q = S.q.get(f.z);
  if(!q || q.c !== c){   // nieuwe beurt: een nieuw doel, op de kaart onthouden
    const r = i => fxjRnd(f.z*1.7 + c, i), g = E.length ? E[Math.floor(r(1)*E.length)] : null, [bx, by] = g ? [g.x, g.y] : toScreen(S.x, S.y), wijd = f.v === 'man' || f.v === 'aa' ? 8 : 15, m = bwPlek(bx + (r(2) - .5)*2*wijd*e, by + (r(3) - .4)*wijd*e);
    S.q.set(f.z, q = {c, x:m[0], y:m[1], h:r(4), i:0, nat:!!g && (g.nat || g.k === 'boot')});
  }
  const [X, Y] = toScreen(q.x, q.y), dx = X - f.mx, dy = Y - f.my, d = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx);
  const mond = (w, tt, dur) => { if(tt < 0 || tt >= dur) return; ctx.save(); ctx.translate(f.mx, f.my); ctx.rotate(f.a); vuBeeld(ctx, VUA, 'mond', Math.min(3, Math.floor(tt/dur*4)), 0, 0, w*e); ctx.restore(); };
  const spoor = (u, len, br, kl) => { if(u <= 0 || u >= 1) return; const v = Math.max(0, u - len*e/d); ctx.strokeStyle = kl; ctx.lineWidth = br*e; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(f.mx + dx*v, f.my + dy*v); ctx.lineTo(f.mx + dx*u, f.my + dy*u); ctx.stroke(); };
  if(f.v === 'man' || f.v === 'aa'){   // salvo: korte flitsen en kogels
    const zwaar = f.v === 'aa', stap = zwaar ? 75 : 105, vl = d/(1.1*e + .2), op = zwaar && S.b.air; if(t > 5*stap + vl + 420) return;
    for(let i = 0; i < (zwaar ? 5 : 4); i++){ const u = t - i*stap; if(u < 0) break; mond(zwaar ? 18 : 13, u, 66); spoor(u/vl, zwaar ? 15 : 12, zwaar ? 1.8 : 1.35, zwaar ? '#FFD98A' : '#FFF1BC'); const n = (u - vl)/380; if(n > 0 && n < 1 && !(i & 1)) vuurRook(ctx, (i + c) & 7, 'stof', X + (i - 1)*4*e, Y - 3*e*n, (5 + 9*n)*e, .6*(1 - n)); }
    ctx.globalAlpha = 1; if(op && t < 760) vuOp(ctx, 'lucht', t, f.mx + dx*.4, f.my + dy*.4 - 26*e, 26*e); return;
  }
  const kanon = f.v === 'kanon' || f.v === 'schip', vl = kanon ? 560 + d*2.2 : 60 + d/(.55*e + .25), u = t/vl;
  mond(kanon ? 42 : 32, t, 105); if(t < 620){ const n = t/620; vuurRook(ctx, c & 7, 'rook', f.mx + Math.cos(f.a)*(5 + 10*n)*e, f.my + Math.sin(f.a)*(4 + 7*n)*e - 5*n*e, (8 + 17*n)*e, .6*(1 - n)); ctx.globalAlpha = 1; }   // kruitdamp
  if(kanon && u > 0 && u < 1){ const hg = 26*e + d*.28, pt = v => [f.mx + dx*v, f.my + dy*v - hg*4*v*(1 - v)], b1 = pt(u), b0 = pt(Math.max(0, u - .09)); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,214,140,.75)'; ctx.lineWidth = 1.7*e; ctx.beginPath(); ctx.moveTo(b0[0], b0[1]); ctx.lineTo(b1[0], b1[1]); ctx.stroke(); ctx.fillStyle = '#2A231B'; ctx.beginPath(); ctx.arc(b1[0], b1[1], 1.5*e, 0, BW2); ctx.fill(); }
  else if(!kanon) spoor(u, 15, 2.3, '#FFE7A6');
  const na = t - vl; if(na < 0) return;
  if(!q.i){ q.i = 1; if(na < 300 && !q.nat && (kanon || q.h < .5)) strijdKrater(q.x, q.y, kanon ? 30 : 22); if(na < 300 && S.mijn && kanon) sfx('inslag'); }
  if(q.nat && q.h > .4) vuOp(ctx, 'water', na, X, Y, 54*e); else if(q.h < (kanon ? .62 : .5)) vuOp(ctx, q.h < .25 ? 'knal2' : 'knal', na, X, Y, (kanon ? 78 : 60)*e); else vuOp(ctx, 'aarde', na, X, Y, (kanon ? 70 : 54)*e);
}
const sjMid = (F, o) => { if(!F.length) return null; let x = 0, y = 0; for(const f of F){ x += f.x; y += f.y; } const q = bwPlek(x/F.length, y/F.length); return o ? [o[0] + (q[0] - o[0])*.2, o[1] + (q[1] - o[1])*.2] : q; };
// alles wat boven de figuren hoort: schoten, inslagen, branden, bommen en losse explosies
function strijdTeken(ctx, now, VL){
  if(!strijdLaad() || !fxjOn()) return; const e = bwE(), k = V.k, max = isTouch ? 34 : fxjLite ? 44 : 110; let n = 0;
  for(const S of SJ.values()){
    const [x, y] = toScreen(S.x, S.y); S.zicht = x > -80 && x < CW + 80 && y > -80 && y < CH + 80; if(S.A.length) S.a = sjMid(S.A, S.a); if(S.D.length) S.d = sjMid(S.D, S.d); if(!S.zicht || bwStil) continue;
    if(!S.A.length && !S.D.length){ if(S.mijn || fxjMore()) strijdLos(ctx, S, x, y, e); continue; }   // geen figuren in beeld (vlakke fiches): alleen inslagen
    // hoe langer het duurt, hoe meer er brandt: rond de verdedigers en tussen de linies
    const wil = Math.min(S.zee ? 1 : S.mijn ? 3 : 1, Math.floor((bwKlok - S.t0 + 900)/2300)); while(S.zuil.length < wil && S.d && S.a){ const i = S.zuil.length, m = [.12, .5, -.1][i], ri = fxjRnd(S.z, i + 2) - .5, vx = S.a[0] - S.d[0], vy = S.a[1] - S.d[1], L = Math.hypot(vx, vy) || 1; S.zuil.push([S.d[0] + vx*m - vy/L*ri*70*e*k, S.d[1] + vy*m + vx/L*ri*50*e*k, bwKlok]); strijdKrater(S.zuil[i][0], S.zuil[i][1], 30); }
    for(const [F, E] of [[S.A, S.D], [S.D, S.A]]) for(const f of F) if(f.v && n < max){ n++; strijdSchot(ctx, S, f, E, e); }
    S.zuil.forEach((q, i) => { const [zx, zy] = toScreen(q[0], q[1]); vuZuil(ctx, zx, zy, S.z + i*.37, e, Math.min(1, (bwKlok - q[2])/900), i < 2); });
  }
  for(const q of SJW){ const t = bwKlok - q.t0, [x, y] = toScreen(q.x, q.y); if(t > 0 && x > -40 && x < CW + 40 && y > -40 && y < CH + 60) vuZuil(ctx, x, y - 4*e, q.z, e*.9, Math.min(1, t/400)*clamp((9500 - t)/2500, 0, 1), true); }
  if(VL) for(const f of VL.values()) strijdBommen(ctx, f, e);
  SJE = SJE.filter(q => { const t = (q.echt ? now : bwKlok) - q.t0; if(q.echt) overDirty = true; if(t < 0) return true; return strijdEvent(ctx, q, t, e, now); });
}
function strijdLos(ctx, S, x, y, e){ for(let i = 0; i < (S.mijn ? 3 : 2); i++){ const T = 1500 + 260*i, p = (bwKlok - S.t0)/T + i*.31, c = Math.floor(p), r = j => fxjRnd(S.z + c, i*7 + j); vuOp(ctx, r(1) < .45 ? 'knal' : 'aarde', (p - c)*T, x + (r(2) - .5)*62*e, y + (r(3) - .35)*40*e, (38 + 20*r(4))*e); } }
// bommen vallen als het vliegtuig over het doel komt: uitgerekend uit zijn plek op de baan
function strijdBommen(ctx, f, e){
  const k = V.k; if(!f.p.length && f.t === 'fi') return; const vij = atWar(f.c, G.ctrl[f.b]) || !!strijdDoel(f.b, f.c);
  if(f.t !== 'fi' && vij){ const bo = f.t === 'bo', m = bo ? 4 : Math.min(3, 1 + (f.n > 2) + (f.n > 5)); for(let i = 0; i < m; i++){ const s0 = f.D + (bo ? -30 + i*15 : -8 - i*15)*e*k, ms = (f.s - s0)/f.v, val = bo ? 460 : 260; if(ms < 0 || ms > val + 1240) continue; const pl = bwBaan(f, s0), z = fxjRnd(f.z + Math.floor(bwKlok/f.T + f.z), i), [x, y] = toScreen(pl[0], pl[1]), X = x + (bo ? (z - .5)*16 : (i - (m - 1)/2)*17)*e, Y = y + (z - .3)*12*e;
      if(ms < val){ const q = ms/val; ctx.fillStyle = '#1B1713'; ctx.beginPath(); ctx.ellipse(X, Y - 26*e*(1 - q*q), 1.5*e, 2.6*e, 0, 0, BW2); ctx.fill(); } else vuOp(ctx, i & 1 ? 'knal2' : 'knal', ms - val, X, Y, (bo ? 56 : 50)*e); } }
  if(!f.eng || !vij && f.t !== 'fi') return;
  const boven = f.p.filter(q => q[3] > f.D*.72 && q[3] < f.L - f.D*.85); if(!boven.length) return;
  for(let i = 0; i < 2; i++){ const T = 900, p = bwKlok/T + f.z + i*.5, c = Math.floor(p), r = j => fxjRnd(f.z*3 + c, i*5 + j), q = boven[c % boven.length], s = f.s - (p - c)*T*f.v, b = toScreen(...bwBaan(f, s)); if(r(3) < .6) vuOp(ctx, 'lucht', (p - c)*T, b[0] + (r(1) - .5)*46*e, b[1] + (r(2) - 1.25)*26*e, 24*e); if(f.t === 'fi' && (p - c) < .34){ const a = q[2], u = ((p - c)*3*3) % 1; ctx.strokeStyle = '#FFE7A6'; ctx.lineWidth = 1.1*e; ctx.lineCap = 'round'; ctx.beginPath(); for(const h of [-3, 3]){ const X = q[0] + Math.cos(a)*(12 + 34*u)*e - Math.sin(a)*h*e, Y = q[1] + Math.sin(a)*(12 + 34*u)*e + Math.cos(a)*h*e*.8; ctx.moveTo(X, Y); ctx.lineTo(X + Math.cos(a)*9*e, Y + Math.sin(a)*9*e); } ctx.stroke(); } }   // luchtafweer en jagers die vuren
}
/* ---- losse gebeurtenissen: explosie, rook, raket, parachutes, stof ---- */
function strijdEvent(ctx, q, t, e, now){   // geeft false als het voorbij is
  const [x, y] = toScreen(q.x, q.y), uit = x < -120 || x > CW + 120 || y < -120 || y > CH + 160;
  if(VUUR[q.k]){ if(!uit) vuOp(ctx, q.k, t, x, y, q.w*e); if(q.g && !q.i){ q.i = 1; sfx(q.g); } return t < VUUR[q.k][5]; }
  if(q.k === 'zuil'){ if(!uit) vuZuil(ctx, x, y, q.z, e*(q.w || 1), Math.min(1, t/500)*clamp((q.d - t)/2200, 0, 1), t < q.d*.7); return t < q.d; }
  if(q.k === 'stof'){ if(!uit) for(let i = 0; i < 7; i++){ const a = i*BW2/7 + q.z, n = t/q.d; vuurRook(ctx, i, 'stof', x + Math.cos(a)*(6 + 20*fxjOut(n))*e, y + (Math.sin(a)*(3 + 10*fxjOut(n)) - 4*n)*e, (12 + 16*n)*e, .7*(1 - n)); } ctx.globalAlpha = 1; return t < q.d; }
  if(q.k === 'raket'){   // duikt schuin naar beneden met een rookspoor; de klap zelf staat apart in de rij
    const n = Math.min(1, t/q.d), pt = v => [x + 190*(1 - v)*e, y - 330*(1 - v)*(1 - .12*v)*e]; if(t < q.d + 900) for(let i = 0; i < 14; i++){ const v = i/14*n; if(v > n) break; const b = pt(v), oud = (t - v*q.d)/900; if(oud < 1) vuurRook(ctx, i & 7, 'rook', b[0], b[1], (7 + 13*oud)*e, .75*(1 - oud)); } ctx.globalAlpha = 1;
    if(n < 1){ const b = pt(n), c = pt(Math.min(1, n + .03)), h = ctx.createLinearGradient(0, -3*e, 0, 3*e); h.addColorStop(0, '#4A4E42'); h.addColorStop(.7, '#A9AB98'); h.addColorStop(1, '#6F7363'); ctx.save(); ctx.translate(b[0], b[1]); ctx.rotate(Math.atan2(c[1] - b[1], c[0] - b[0]));
      ctx.globalCompositeOperation = 'lighter'; const v = (24 + 3*Math.sin(t/17))*e; ctx.drawImage(VUR.gloed, -9*e - v, -5.5*e, v*1.3, 11*e); ctx.drawImage(VUR.gloed, -9*e - v*.6, -2.6*e, v*.8, 5.2*e); ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#33372E'; ctx.beginPath(); ctx.moveTo(-3*e, 0); ctx.lineTo(-10.5*e, -4.6*e); ctx.lineTo(-10.5*e, 4.6*e); ctx.fill(); ctx.fillStyle = h; ctx.beginPath(); ctx.moveTo(12*e, 0); ctx.quadraticCurveTo(5*e, -3.1*e, -9*e, -1.9*e); ctx.lineTo(-9*e, 1.9*e); ctx.quadraticCurveTo(5*e, 3.1*e, 12*e, 0); ctx.fill(); ctx.restore(); }
    return t < q.d + 900;
  }
  if(q.k === 'para'){   // drie transportvliegtuigen met parachutes erachteraan, elk op een eigen moment en plek
    if(!BWA.ok) return t < 6200; const R = [[0, 0], [-42, -21], [-46, 19]], v = .17; for(const [a, b] of R){ const vx = -210 + t*v + a; if(vx < 420) bwDraw(ctx, 'bo', 0, q.col, x + vx*e, y + (b - 92)*e, bwU()*.7); }
    for(let i = 0; i < 13; i++){ const [a, b] = R[i % 3], r = j => fxjRnd(q.z*9 + i, j), van = -80 + i*12 + (r(1) - .5)*18, s = t - (van + 210 - a)/v, n = s/(2300 + 800*r(2)); if(s < 0 || n >= 1) continue;
      ctx.globalAlpha = Math.min(1, (1 - n)/.08); bwDraw(ctx, 'scherm', i & 1, q.col, x + (van*(1 - .3*n) + 16*n + Math.sin(s/360 + i*1.7)*2.2)*e, y + ((b - 92)*(1 - n) + (b*.6 + (r(3) - .5)*16 - 4)*n)*e, bwU()*.5*Math.min(1, .3 + s/450)); }
    ctx.globalAlpha = 1;
    return t < 6200;
  }
  if(q.k === 'val'){   // neergeschoten vliegtuig: rokend omlaag, en dan de klap
    const n = Math.min(1, t/1300), a = q.a + n*2.2, X = x + Math.cos(q.a)*46*n*e, Y = y - q.h*e*(1 - n*n); for(let i = 0; i < 8; i++){ const v = n - i*.075; if(v < 0) break; vuurRook(ctx, i, 'zwart', x + Math.cos(q.a)*46*v*e, y - q.h*e*(1 - v*v) - i*1.4*e, (7 + i*2)*e, .7*(1 - i/8)*(1 - Math.max(0, t - 1300)/500)); } ctx.globalAlpha = 1;
    if(n < 1){ bwDraw(ctx, q.t, bwRi(a, 16, -1), q.col, X, Y, bwU()*.8); vuBeeld(ctx, VUA, 'vlam', Math.floor(t/60) % 12, X, Y + 2*e, 10*e); } else if(!q.i){ q.i = 1; const m = bwPlek(X, y); strijdKrater(m[0], m[1], 26); strijdExtra({k:'knal', x:m[0], y:m[1], w:50, t0:bwKlok, z:q.z}); }
    return t < 1800;
  }
  return false;
}
// bommen, raketten, luchtlandingen en bunkers uit het spel zelf (fx in 09-tekenen.js). false = hier niet te tonen: dan de gewone ring
function strijdFx(p, kind){
  if(!fxjOn() || !P[p]) return false; if(kind === 'nuke'){ bwLaad(VUT); return false; }
  if(!strijdLaad() || fxjRM.matches) return false;
  const [x, y] = P[p].a, now = performance.now(), k = V.k, e = bwE(), c = G.ctrl[p], z = fxjHash(p), ex = o => strijdExtra({x, y, z, echt:1, t0:now, ...o});
  if(kind === 'raket' || kind === 'bomb'){ const w8 = kind === 'raket' ? 640 : 0; if(w8) ex({k:'raket', d:w8}); ex({k:'knal', w:w8 ? 118 : 70, t0:now + w8, g:'dreun'}); for(let i = 0; i < 3; i++) ex({k:i & 1 ? 'knal' : 'knal2', w:54 + 8*(i & 1), t0:now + w8 + 150 + i*170, x:x + [-26, 24, 4][i]*e*k, y:y + [4, 8, -14][i]*e*k}); strijdExtra({k:'zuil', x, y, z, t0:bwKlok + w8, d:8500}); strijdKrater(x, y, 60, w8); return true; }
  if(kind === 'bunker'){ ex({k:'stof', d:1100}); return true; }
  if(kind === 'para'){ const u = G.units.find(q => q.t === 'para' && (q.att === p || q.loc === p)); ex({k:'para', col:o3col(u ? u.c : c)}); return true; }
  return false;
}
function strijdVliegerKwijt(VL){   // een eskader dat er het vorige beeld nog was en nu niet meer: neergeschoten
  const nu = new Set(G.air.map(w => w.id)); for(const [id, f] of SJA) if(!nu.has(id) && f.p.length && bwDr < 250){ const q = f.p[0], h = 24, m = bwPlek(q[0], q[1] + h*f.e); strijdExtra({k:'val', x:m[0], y:m[1], h, a:q[2], t:f.t, col:o3col(f.c), t0:bwKlok, z:f.z}); break; }
  SJA = new Map(); if(VL) for(const f of VL.values()) for(const id of f.ids) SJA.set(id, f);
}
let SJA = new Map();
// zeeslag: jouw vloot en die van de vijand onder vuur in zeegebied id. A en D = lijsten van [x, y] in beeld, r = hoe sterk jij daar bent (0..1)
const SJZ = new Map();
function strijdZee(ctx, id, A, D, r){
  if(!strijdLaad() || !fxjOn() || bwStil) return; const e = bwE(); let S = SJZ.get(id); if(!S || S.f < bwN - 60 || S.g !== G) SJZ.set(id, S = {g:G, t0:bwKlok, z:fxjRnd(+id, 5), q:new Map(), b:{}, x:0, y:0, mijn:true}); S.f = bwN;
  const maak = (F, E, w) => F.map(([x, y], i) => { const q = E[i % E.length], a = Math.atan2(q[1] - y, q[0] - x); return {x, y:y - 3*e, nat:true, k:'schip', v:'schip', z:S.z + w + i*.31, a, mx:x + Math.cos(a)*9*e, my:y - 7*e + Math.sin(a)*4*e}; }), a = maak(A, D, 0), d = maak(D, A, .5);
  for(const [F, E] of [[a, d], [d, a]]) for(const f of F) strijdSchot(ctx, S, f, E, e);
  const [x, y] = (r < .5 ? A : D)[0]; vuZuil(ctx, x, y - 6*e, S.z, e*.7, Math.min(1, (bwKlok - S.t0)/5000), true);   // wie verliest staat in brand
}
/* ---- de stand van je eigen gevechten: een balkje dat heen en weer schuift, en uitgezoomd een ring (gevechten vlak bij elkaar samen in één) ---- */
function strijdBalken(ctx, u1){
  const me = G.player, e = bwE(), ver = V.k > 1.15, L = [];
  for(const b of G.battles){
    if(b.att !== me && b.def !== me || !P[b.t] || !P[b.from]) continue; const S = SJ.get(b.t); if(!S) continue;
    const A = toScreen(P[b.from].a[0], P[b.from].a[1]), B = toScreen(P[b.t].a[0], P[b.t].a[1]), los = !(S.a && S.d && (S.A.length || S.D.length)), a = los ? A : toScreen(S.a[0], S.a[1]), d = los ? B : toScreen(S.d[0], S.d[1]);
    const x = b.air && los ? B[0] : (a[0] + d[0])/2, y = los ? (b.air ? B[1] + 12*u1 : (a[1] + d[1])/2) : Math.min(a[1], d[1], (a[1] + d[1])/2 - 14*e) - (ver ? 17 : 26)*e; if(x < -30 || x > CW + 30 || y < -30 || y > CH + 30) continue;
    const mijn = clamp(b.att === me ? b.r : 1 - b.r, 0, 1); S.r += (mijn - S.r)*(bwStil ? 1 : bwZacht(350, bwDr));
    const o = ver && L.find(q => Math.hypot(q.x/q.n - x, q.y/q.n - y) < 24*u1); if(o){ o.x += x; o.y += y; o.r += S.r; o.n++; } else L.push({x, y, r:S.r, n:1});
  }
  for(const o of L){
    const r = o.r/o.n, s = u1*(ver ? .95 : 1); ctx.save(); ctx.translate(o.x/o.n, o.y/o.n); ctx.scale(s, s);
    if(ver){ ctx.beginPath(); ctx.arc(0, 0, 9.4, 0, BW2); ctx.fillStyle = 'rgba(12,12,7,.92)'; ctx.fill(); ctx.lineWidth = 2.6; const h = -BW2/4 + BW2*r; ctx.beginPath(); ctx.arc(0, 0, 7.4, h, BW2*3/4); ctx.strokeStyle = '#E2513B'; ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 7.4, -BW2/4, h); ctx.strokeStyle = '#6DDB7B'; ctx.stroke(); drawSil(ctx, 'oorlog', 0, -.2, 9, '#1B1C13'); }
    else { const w = 38, h = 5, q = -w/2 + w*r; rrect(ctx, -w/2 - 2, -h/2 - 2, w + 4, h + 4, 4.5); ctx.fillStyle = 'rgba(12,12,7,.9)'; ctx.fill(); rrect(ctx, -w/2, -h/2, w, h, 2.5); ctx.save(); ctx.clip(); ctx.fillStyle = '#E2513B'; ctx.fillRect(-w/2, -h/2, w, h); ctx.fillStyle = '#6DDB7B'; ctx.fillRect(-w/2, -h/2, w*r, h); ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(-w/2, -h/2, w, 1.5); ctx.restore();
      ctx.beginPath(); ctx.arc(q, 0, 7, 0, BW2); ctx.fillStyle = '#1B1C13'; ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = '#FFC43A'; ctx.stroke(); drawSil(ctx, 'oorlog', q, -.2, 10, '#1B1C13'); }
    ctx.restore();
  }
}
/* ---- kernbom: flits, schokgolf en een echte paddenstoelwolk ---- */
function atoomTeken(ctx, f, now){
  if(!bwLaad(VUT)) return false; const v = ATOOM.atoom, t = now - f.t0, [x, y] = toScreen(P[f.p].a[0], P[f.p].a[1]), W = clamp(620/KM/V.k, REM*15, REM*36), i = Math.max(0, t >= v[5] ? v[2] - 1 : vuNr(v, t));
  for(let j = 0; j < 2; j++){ const b = t/1500 - j*.12; if(b <= 0 || b >= 1) continue; const r = W*(.08 + 1.05*Math.sqrt(b)); ctx.globalAlpha = (1 - b)*.8; ctx.strokeStyle = j ? '#FFD9A0' : '#fff'; ctx.lineWidth = (5 - 3*b)*(j ? .6 : 1); ctx.beginPath(); ctx.ellipse(x, y, r, r*.62, 0, 0, BW2); ctx.stroke(); }
  ctx.globalAlpha = clamp((5200 - t)/1500, 0, 1); vuBeeld(ctx, VUT, 'atoom', i, x, y - Math.max(0, t - v[5])*.004*W/100, W*(1 + Math.max(0, t - v[5])/15000));
  if(t < 420){ const g = ctx.createRadialGradient(x, y - W*.1, 0, x, y - W*.1, W*.9), a = 1 - t/420; g.addColorStop(0, 'rgba(255,255,255,' + a + ')'); g.addColorStop(.4, 'rgba(255,236,180,' + .7*a + ')'); g.addColorStop(1, 'rgba(255,190,90,0)'); ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(x - W, y - W, W*2, W*2); }
  ctx.globalAlpha = 1; return true;
}
