'use strict';
/* ================= 3D-objecten op de kaart ================= */
/* Legers, vliegtuigen, schepen en gebouwen als kleine 3D-figuren. Ze zijn vooraf uitgerekend (tools/objecten) en staan samen in
   img/objecten.webp: boven de vaste kleuren met schaduw, onder hoeveel landkleur elk beeldpunt krijgt. Hier zetten we een figuur één
   keer in de kleur van een land en op de goede maat; daarna is tekenen niet meer dan een plaatje neerzetten.
   Gebouwen gaan in de kaartbuffer (objDrawBase, vanuit 07-kaart.js), troepen in de bovenlaag (09-tekenen.js). */
const O3S = 176, O3COLS = 7;
const O3K2 = ['inf', 'mot', 'tank', 'art', 'mar', 'para', 'aa', 'fi', 'cas', 'bo', 'dd', 'cr', 'bb', 'sub', 'kon'], O3K1 = ['stad', 'grootstad', 'hoofdstad', 'fabriek', 'bunker', 'bunker2', 'bunker3', 'haven', 'vliegveld', 'radar', 'doel', 'alarm', 'egels', 'loopgraaf', 'raket', 'bom', 'dyn', 'weg'];
const O3IX = {}; [...O3K2.flatMap(k => [k, k + '<']), ...O3K1].forEach((k, i) => { O3IX[k] = i; });
// waar de voet van het figuur in het plaatje staat (deel van de breedte en hoogte)
const O3FT = {inf:[.5, .8], mot:[.48, .67], tank:[.48, .66], art:[.46, .68], mar:[.46, .68], para:[.47, .81], aa:[.47, .72], fi:[.5, .8], cas:[.5, .8], bo:[.5, .8], dd:[.5, .6], cr:[.5, .63], bb:[.5, .67], sub:[.5, .58], kon:[.5, .62],
  stad:[.5, .72], grootstad:[.5, .76], hoofdstad:[.5, .76], fabriek:[.5, .78], bunker:[.5, .7], bunker2:[.5, .7], bunker3:[.5, .7], haven:[.5, .7], vliegveld:[.5, .62], radar:[.5, .82], doel:[.42, .84], alarm:[.5, .86], egels:[.5, .66], loopgraaf:[.5, .66], raket:[.48, .84], bom:[.5, .74], dyn:[.5, .7], weg:[.5, .6]};
const o3on = () => O3A.ok && SET.o3 !== false;
const O3A = {img:new Image(), ok:false, x:null, full:new Map(), px:new Map(), nieuw:0};
O3A.img.onload = () => { O3A.ok = true; const c = document.createElement('canvas'); c.width = O3S; c.height = O3S*2; O3A.x = c.getContext('2d', {willReadFrequently:true}); baseDirty = true; overDirty = true; if(window.__VE) renderAll(); };
O3A.img.src = 'img/objecten.webp';
const O3LIN = Float32Array.from({length:256}, (_, i) => Math.pow(i/255, 2.2)), O3SRG = Uint8ClampedArray.from({length:2049}, (_, i) => Math.round(255*Math.pow(i/2048, 1/2.2)));
// figuur k in kleur col, op volle grootte
function o3paint(k, col){
  const id = k + col, h = O3A.full.get(id); if(h) return h;
  const i = O3IX[k], X = (i % O3COLS)*O3S, Y = Math.floor(i/O3COLS)*O3S, x = O3A.x, S = O3S;
  x.clearRect(0, 0, S, S*2); x.drawImage(O3A.img, X, Y, S, S, 0, 0, S, S); x.drawImage(O3A.img, X, Y + O3A.img.height/2, S, S, 0, S, S, S);
  const im = x.getImageData(0, 0, S, S), d = im.data, t = x.getImageData(0, S, S, S).data, C = hex2rgb(col).map(v => O3LIN[v]*2);
  for(let q = 0; q < d.length; q += 4){ const w = t[q]; if(!d[q+3] || w < 4) continue; const f = O3LIN[w]; for(let e = 0; e < 3; e++) d[q+e] = O3SRG[Math.min(2048, (O3LIN[d[q+e]] + f*C[e])*2048 | 0)]; }
  const c = document.createElement('canvas'); c.width = c.height = S; c.getContext('2d').putImageData(im, 0, 0);
  if(O3A.full.size > 260) O3A.full.clear(); O3A.full.set(id, c); return c;
}
// klaar om neer te zetten: precies px beeldpunten groot (in halve stappen verkleind, dan blijft het scherp). null = nog niet klaar.
function o3spr(k, col, px){
  if(!O3A.ok) return null;
  px = Math.max(8, Math.round(px)); const id = k + col + px; let c = O3A.px.get(id); if(c) return c;
  if(O3A.nieuw > 10){ overDirty = true; return null; }   // niet te veel nieuwe figuren in één beeld: de rest volgt zo
  O3A.nieuw++;
  let s = o3paint(k, col), w = O3S; const mk = n => { const q = document.createElement('canvas'); q.width = q.height = n; const g = q.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, w, w, 0, 0, n, n); return q; };
  while(w/2 >= px*1.15){ s = mk(w/2); w /= 2; }
  c = mk(px); if(O3A.px.size > 700) O3A.px.clear(); O3A.px.set(id, c); return c;
}
// figuur met de voet op (x, y), sz groot in schermpixels; q = beeldpunten per schermpixel. Tekent op hele beeldpunten: scherp.
function o3draw(ctx, k, col, x, y, sz, q, a){
  const s = o3spr(k, col, sz*q); if(!s) return false;
  const f = O3FT[k.replace('<', '')], fx = k.endsWith('<') ? 1 - f[0] : f[0];
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); if(a != null) ctx.globalAlpha = a; ctx.drawImage(s, Math.round(x*q - fx*s.width), Math.round(y*q - f[1]*s.width)); ctx.restore(); return true;
}
// kleur van een land voor zijn figuren: helderder dan op de kaart, zodat ze loskomen van hun eigen gebied (grijs wordt lichtgrijs)
const O3COL = {};
function o3col(c){
  const b = colorOf(c); if(O3COL[b]) return O3COL[b];
  const [r, g, l] = hex2rgb(b).map(v => v/255), mx = Math.max(r, g, l), mn = Math.min(r, g, l), L = (mx + mn)/2, d = mx - mn, S = d ? d/(1 - Math.abs(2*L - 1)) : 0, H = !d ? 0 : mx === r ? ((g - l)/d + 6) % 6 : mx === g ? (l - r)/d + 2 : (r - g)/d + 4;
  const s2 = S < 0.16 ? S : Math.min(0.92, S*1.2 + 0.08), l2 = S < 0.16 ? Math.max(L, 0.7) : clamp(L + 0.05, 0.5, 0.66), C = (1 - Math.abs(2*l2 - 1))*s2, f = n => { const k = (n + H*2) % 12; return Math.round(255*(l2 - C/2*Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
  return O3COL[b] = '#' + [f(0), f(8), f(4)].map(v => clamp(v, 0, 255).toString(16).padStart(2, '0')).join('');
}

/* ---- gebouwen: steden, fabrieken, bunkers en havens, in de kaartbuffer ---- */
const o3bld = k => clamp(35*Math.pow(k, -0.6), 28, 92) * REM/16;   // grootte bij zoom k
const O3BK = 0.8, O3BS = 0.6;   // verder uitgezoomd: alleen sterren en stippen, zoals op een stafkaart; gewone steden pas dichterbij
// is er bij deze zoom een gebouw getekend voor stad p? Zo ja: hoe hoog het is (dan hoort de naam erboven en vervalt het stipje)
function o3top(p, k){
  if(!o3on() || k > O3BK) return 0;
  const ct = o3city(p), bb = BBOX[p], pw = Math.min(bb[2] - bb[0], (bb[3] - bb[1])*1.5)/k; if(!ct || !(k <= O3BS || ct !== 'stad' && pw > 34)) return 0;
  return o3bld(k)*clamp(pw/90, 0.62, 1)*(ct === 'hoofdstad' ? 0.5 : ct === 'stad' ? 0.5 : 0.62);
}
const o3city = p => CAPS.has(p) && CN[P[p].c].cap === p ? 'hoofdstad' : STAR[p] >= 3 ? 'grootstad' : STAR[p] >= 2 ? 'stad' : '';
// de vakken op het scherm waar stadsgebouwen staan (bij een hoofdstad met ruimte voor de naam erboven): landnamen wijken daarvoor uit
function objVakken(cam, bw, bh){
  const k = cam.k, uit = []; if(!o3on() || k > O3BK) return uit;
  for(const p of STARP){ const a = P[p].a, X = (a[0] - cam.cx)/k + bw/2, Y = (a[1] - cam.cy)/k + bh/2; if(X < -400 || X > bw + 400 || Y < -120 || Y > bh + 120) continue; const h = o3top(p, k), ct = h && o3city(p); if(h){ const b = h/(ct === 'grootstad' ? 0.62 : 0.5); uit.push([X - b*0.4, Y - h - (ct === 'hoofdstad' ? 14*REM/16 : 0), X + b*0.4, Y + b*0.2]); } }
  return uit;
}
let O3HV = null, O3HVD = null;
function o3haven(p){   // één haven per provincie: het beginpunt van een echte zeeroute, liefst bij de stad
  if(O3HVD !== DATA){ O3HVD = DATA; O3HV = {}; for(const g of routeGeo()){ if(g.land || g.len*KM < 24) continue; for(const [q, x, y] of [[g.a, g.x1, g.y1], [g.b, g.x2, g.y2]]){ const a = P[q].a, d = Math.hypot(a[0] - x, a[1] - y), h = O3HV[q]; if(!h || d < h[2]) O3HV[q] = [x, y, d]; } } }
  return O3HV[p];
}
function objDrawBase(ctx, cam, bw, bh, x0, y0, x1, y1){
  if(!o3on() || cam.k > O3BK) return;
  const k = cam.k, B = o3bld(k), m = B*1.2*k, ez = SET.easy && !!G, out = [];
  O3A.nieuw = -1e9;   // in de kaartbuffer mag alles meteen
  for(const p of PIDS){
    const a = P[p].a; if(a[0] < x0 - m || a[0] > x1 + m || a[1] < y0 - m || a[1] > y1 + m) continue;
    const bb = BBOX[p], pw = Math.min(bb[2] - bb[0], (bb[3] - bb[1])*1.5)/k, X = (a[0] - cam.cx)/k + bw/2, Y = (a[1] - cam.cy)/k + bh/2, col = o3col(ownerNow(p)), ct = o3city(p);
    const s = clamp(pw/90, 0.62, 1);   // kleine provincie: kleiner gebouw
    if(ct && (k <= O3BS || ct !== 'stad' && pw > 34)) out.push([ct, col, X, Y + 1, B*s*(ct === 'stad' ? 0.86 : 1)]);
    if(!G || ez) continue;
    const f = G.fac[p] || 0, w = G.forts && G.forts[p] || 0;
    if(f >= 2.5 && k < 0.62 && pw > 70) out.push(['fabriek', col, X + (ct ? B*0.62*s : 0), Y + (ct ? -B*0.2*s : 2), B*0.7*s]);
    if(w) out.push(['bunker' + (w > 2 ? 3 : w > 1 ? 2 : ''), col, X - B*(ct ? 0.6 : 0.3)*s, Y + B*0.14*s, B*0.66*Math.max(.8, s)]);
    const bl = G.bld && G.bld[p]; if(bl && k < 0.75){ if(bl.rad) out.push(['radar', col, X + B*0.52*s, Y - B*0.3*s, B*0.62*s]); if(bl.veld) out.push(['vliegveld', col, X - B*0.08*s, Y + B*0.52*s, B*0.78*s]); }   // gebouwd in de stand Commandant
    if(k < 0.42){ const h = o3haven(p); if(h) out.push(['haven', col, (h[0] - cam.cx)/k + bw/2, (h[1] - cam.cy)/k + bh/2, B*0.62]); }
  }
  out.sort((a, b) => a[3] - b[3]);
  for(const o of out) o3draw(ctx, o[0], o[1], o[2], o[3], o[4], Q);
  O3A.nieuw = 0;
}

/* ---- troepen: een figuur per groep, met een plaatje eronder: het nummer van het leger, het aantal divisies en de sterkte ---- */
const o3usz = k => clamp(34*Math.pow(k, -0.62), 25, 84) * REM/16;   // grootte bij zoom k
const O3R = {inf:.31, mot:.42, tank:.43, art:.39, mar:0, para:.29, aa:.39};   // straal van het voetje
const O3VOOR = {tank:7, mar:6, para:5, mot:4, art:3, aa:2, inf:1};
let O3DIR = {sig:'', d:{}};
// welke kant kijkt een land op? Naar zijn vijand (anders naar het midden van de kaart)
function o3dir(c){
  const sig = WARV + ':' + CTRLV; if(O3DIR.sig !== sig) O3DIR = {sig, d:{}};
  if(O3DIR.d[c] != null) return O3DIR.d[c];
  const a = P[CN[c].cap].a[0], en = c === G.player ? enemiesOf(c) : [G.player]; let s = 0; for(const e of en) if(CN[e]) s += P[CN[e].cap].a[0] - a;
  return O3DIR.d[c] = (s || W/2 - a) >= 0 ? '' : '<';
}
// oversteek: op zee is een divisie een transportschip dat de vaste route volgt; een landing gaat met boten
let SLG = {m:null, l:new Map()};
function seaLeg(a, b){
  if(SLG.m !== DATA) SLG = {m:DATA, l:new Map()};
  const id = a + '>' + b; let r = SLG.l.get(id); if(r !== undefined) return r;
  r = null; const geo = routeGeo(); for(const i of RTOUCH[a] || []){ const g = geo[i]; if(!g.land && (g.a === b || g.b === b) && g.len*KM > 24){ r = g.a === a ? [g.x1, g.y1, g.cx, g.cy, g.x2, g.y2] : [g.x2, g.y2, g.cx, g.cy, g.x1, g.y1]; break; } }
  SLG.l.set(id, r); return r;
}
function seaPos(a, b, t){   // plek op deel t van de tocht: eerst naar de haven, dan varen, dan weer aan land. [x, y, op zee]
  const r = SEA.has(ek(a, b)) && seaLeg(a, b); if(!r) return null;
  const A = P[a].a, B = P[b].a, H = 0.18, mix = (x0, y0, x1, y1, f) => [x0 + (x1 - x0)*f, y0 + (y1 - y0)*f, false];
  if(t < H) return mix(A[0], A[1], r[0], r[1], t/H); if(t > 1 - H) return mix(r[4], r[5], B[0], B[1], (t - 1 + H)/H);
  const s = (t - H)/(1 - 2*H), u = 1 - s; return [u*u*r[0] + 2*u*s*r[2] + s*s*r[4], u*u*r[1] + 2*u*s*r[3] + s*s*r[5], true];
}
function o3group(ctx, g, u1, sz, now){
  const me = G.player, foe = g.c !== me && !isAlly(g.c), col = o3col(g.c), x = g.sx, y = g.sy + g.oy, gsel = g.sel || g.army && UI.army === g.army.id;
  const u0 = unitById(g.ids[0]), to = u0 && (u0.att || u0.path[0]), dir = to && P[to] ? (P[to].a[0] >= P[u0.loc].a[0] ? '' : '<') : o3dir(g.c);
  const T = g.sea ? [g.sea] : g.types.slice().sort((a, b) => (g.ty[b]*2 + O3VOOR[b]) - (g.ty[a]*2 + O3VOOR[a]));
  if(gsel || g.army && UI.ahov === g.army.id){   // gekozen: een gouden ring om de voet
    ctx.beginPath(); ctx.ellipse(x, y, sz*0.44, sz*0.28, 0, 0, Math.PI*2); ctx.fillStyle = 'rgba(255,214,102,.28)'; ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = '#FFD666'; ctx.stroke();
  }
  if(g.oos){ ctx.beginPath(); ctx.ellipse(x, y, sz*0.47, sz*0.3, 0, 0, Math.PI*2); ctx.setLineDash([4, 3]); ctx.strokeStyle = '#F0962E'; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]); }
  // grote groep: meer figuren (hooguit drie), de sterkste soort voorop
  const extra = V.k < 1.15 ? [] : null; if(extra){ if(T[1]) extra.push(T[1]); else if(g.n >= 4) extra.push(T[0]); if(T[2]) extra.push(T[2]); else if(g.n >= 8) extra.push(T[1] || T[0]); }
  let ok = true;
  // rand om de voet: licht = van jou, rood = vijand, blauw = bondgenoot
  if(O3R[T[0]] && !gsel){ ctx.beginPath(); ctx.ellipse(x, y - sz*0.015, sz*O3R[T[0]], sz*O3R[T[0]]*0.66, 0, 0, Math.PI*2); ctx.fillStyle = foe ? '#E2513B' : g.c === me ? '#FFF6DA' : '#7CC4F2'; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(12,12,7,.75)'; ctx.stroke(); }
  if(extra) extra.forEach((t, i) => { ok = o3draw(ctx, t + dir, col, x + (i ? 1 : -1)*sz*0.36, y - sz*0.13, sz*0.8, Q2) && ok; });
  ok = o3draw(ctx, T[0] + dir, col, x, y, sz, Q2) && ok;
  // het plaatje: legernummer · divisies, met de sterkte als streepje eronder
  const hp = clamp(g.hp/g.n, 0, 100), s = u1*(V.k > 1.8 ? 0.88 : 1), nw = g.n > 9 ? 17 : 12, aw = g.army ? 12 : 0, w = aw + nw + 4, h = 13.5, X = x - w*s/2, Yy = y + sz*0.13;
  ctx.save(); ctx.translate(X, Yy); ctx.scale(s, s);
  rrect(ctx, -1.2, -1.2, w + 2.4, h + 2.4, 3.2); ctx.fillStyle = gsel ? '#FFD666' : foe ? '#E2614A' : 'rgba(12,12,7,.92)'; ctx.fill();
  rrect(ctx, 0, 0, w, h, 2.4); ctx.fillStyle = foe ? '#5A1C14' : g.c === me ? '#23251B' : '#1D3A52'; ctx.fill();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '700 11.5px ' + FONT_UI;
  if(g.army){ ctx.fillStyle = g.army.col; ctx.fillRect(1.4, 1.4, aw - 1, h - 2.8); ctx.fillStyle = '#14130C'; ctx.fillText(String(g.army.id), aw/2 + .9, h/2 + .7); }
  ctx.fillStyle = '#fff'; ctx.fillText(String(g.n), aw + (w - aw)/2, h/2 + (hp < 97 ? -.4 : .7));
  if(hp < 97){ ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(aw + 2, h - 3.4, w - aw - 4, 2.2); ctx.fillStyle = hpCol(hp); ctx.fillRect(aw + 2, h - 3.4, (w - aw - 4)*hp/100, 2.2); }
  ctx.restore();
  HITS.push({kind:'ctr', key:g.key, loc:g.loc, x0:x - sz*0.4, x1:x + sz*0.4, y0:y - sz*0.62, y1:Yy + 16*s});
  return ok;
}
// eskaders boven hun vliegveld
function o3wing(ctx, g, u1, sz, now){
  const foe = g.c !== G.player, col = o3col(g.c), bob = Math.sin(now/900 + g.sx)*1.6, hp = clamp(g.hp/g.n, 0, 100), dir = foe ? o3dir(g.c) : (() => { const z = Object.keys(g.zones)[0]; return z && P[z] ? (P[z].a[0] >= P[g.loc].a[0] ? '' : '<') : o3dir(g.c); })();
  if(g.sel){ ctx.beginPath(); ctx.arc(g.sx, g.sy, sz*0.42, 0, Math.PI*2); ctx.fillStyle = 'rgba(255,214,102,.3)'; ctx.fill(); ctx.strokeStyle = '#FFD666'; ctx.lineWidth = 2; ctx.stroke(); }
  o3draw(ctx, g.t + dir, col, g.sx, g.sy + sz*0.36 + bob*(o3still() ? 0 : 1), sz, Q2);
  ctx.save(); ctx.translate(g.sx + sz*0.28, g.sy + sz*0.1); ctx.scale(u1, u1); const w = g.n > 9 ? 18 : 13; rrect(ctx, -1.2, -1.2, w + 2.4, 14.4, 7); ctx.fillStyle = g.sel ? '#FFD666' : foe ? '#E2614A' : 'rgba(12,12,7,.92)'; ctx.fill(); rrect(ctx, 0, 0, w, 12, 6); ctx.fillStyle = foe ? '#5A1C14' : '#243646'; ctx.fill();
  ctx.fillStyle = hp < 60 ? hpCol(hp) : '#fff'; ctx.font = '700 10.5px ' + FONT_UI; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(g.n), w/2, 6.6); ctx.restore();
  HITS.push({kind:'air', key:g.key, loc:g.loc, x0:g.sx - sz*0.4, x1:g.sx + sz*0.45, y0:g.sy - sz*0.35, y1:g.sy + sz*0.35});
}
const o3still = () => typeof fxjRM !== 'undefined' && fxjRM.matches || !G || G.paused;
