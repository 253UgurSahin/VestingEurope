'use strict';
/* ================= 3D-objecten op de kaart ================= */
/* Steden, gebouwen, legers, vliegtuigen en schepen als kleine 3D-figuren. Ze zijn vooraf uitgerekend (tools/objecten) en staan samen in
   img/objecten.webp: boven de vaste kleuren met schaduw, onder hoeveel landkleur elk beeldpunt krijgt. Hier zetten we een figuur één
   keer in de kleur van een land en op de goede maat; daarna is tekenen niet meer dan een plaatje neerzetten.
   Gebouwen gaan in de kaartbuffer (objDrawBase, vanuit 07-kaart.js), troepen in de bovenlaag (09-tekenen.js): die staan in alle
   richtingen in img/beweging.webp (09c-beweging.js). De legers en schepen in dit plaatje zijn voor de schermen en knoppen. */
const O3S = 176, O3COLS = 7;
const O3K2 = ['inf', 'mot', 'tank', 'art', 'mar', 'para', 'aa', 'fi', 'cas', 'bo', 'dd', 'cr', 'bb', 'sub', 'kon'], O3K1 = ['stad', 'grootstad', 'hoofdstad', 'fabriek', 'bunker', 'bunker2', 'bunker3', 'haven', 'vliegveld', 'radar', 'doel', 'alarm', 'egels', 'loopgraaf', 'raket', 'bom', 'dyn', 'weg', 'stad2', 'stad3'];
const O3IX = {}; [...O3K2, ...O3K1].forEach((k, i) => { O3IX[k] = i; });
// waar de voet van het figuur in het plaatje staat (deel van de breedte en hoogte)
const O3FT = {inf:[.5, .78], mot:[.5, .62], tank:[.48, .62], art:[.48, .62], mar:[.5, .62], para:[.5, .84], aa:[.47, .72], fi:[.5, .72], cas:[.5, .74], bo:[.5, .74], dd:[.5, .58], cr:[.5, .6], bb:[.5, .63], sub:[.5, .56], kon:[.5, .62],
  stad:[.5, .66], stad2:[.5, .66], stad3:[.5, .66], grootstad:[.5, .7], hoofdstad:[.5, .68], fabriek:[.5, .7], bunker:[.5, .66], bunker2:[.5, .66], bunker3:[.5, .66], haven:[.5, .64], vliegveld:[.5, .58], radar:[.5, .84], doel:[.36, .86], alarm:[.5, .86], egels:[.5, .64], loopgraaf:[.5, .64], raket:[.52, .88], bom:[.5, .72], dyn:[.5, .68], weg:[.5, .56]};
const o3on = () => O3A.ok && SET.o3 !== false;
const O3A = {img:null, ok:false, px:new Map(), tijd:0};   // tijd = hoeveel ms er in dit beeld al geverfd is: na een paar ms wacht de rest op het volgende beeld
// een plaatje ophalen en uitgepakt klaarleggen (naast het spel om): anders pakt de browser het pas uit als het voor het eerst getekend wordt, en dat hapert
const o3haal = (url, klaar) => fetch(url).then(r => r.ok ? r.blob() : Promise.reject()).then(b => createImageBitmap(b)).then(klaar, () => { const i = new Image(); i.onload = () => klaar(i); i.src = url; });
o3haal('img/objecten.webp', i => { O3A.img = i; O3A.ok = true; baseDirty = true; overDirty = true; if(window.__VE) renderAll(); });
const O3LIN = Float32Array.from({length:256}, (_, i) => Math.pow(i/255, 2.2)), O3SRG = Uint8ClampedArray.from({length:2049}, (_, i) => Math.round(255*Math.pow(i/2048, 1/2.2)));
const O3W = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = O3S; c.height = O3S*2; return c.getContext('2d', {willReadFrequently:true}); });
// een figuur uit een plaatje verven in kleur col, meteen op de maat w waarop het in beeld komt. (X, Y) = plek, S = maat in het plaatje; H lager staat
// hoeveel landkleur elk punt krijgt. 'wrak' = uitgebrand, 'schaduw' = alleen de omtrek
function o3verf(img, X, Y, S, H, w, col){
  w = Math.max(1, Math.round(w) || 1); const t0 = performance.now(); let g, b = img, n = S, i = 0;
  do { const m = n > w*2 ? Math.ceil(n/2) : w; g = O3W[i ^= 1]; g.clearRect(0, 0, m, m*2); g.drawImage(b, X, Y, n, n, 0, 0, m, m); g.drawImage(b, X, Y + H, n, n, 0, m, m, m); b = g.canvas; X = Y = 0; H = n = m; } while(n !== w);   // hooguit half zo groot per stap: dan blijft het scherp
  const N = w*w*4, q = g.getImageData(0, 0, w, w*2).data, im = new ImageData(w, w), u = im.data, wrak = col === 'wrak', leeg = col === 'schaduw', [cr, cg, cb] = leeg ? [0, 0, 0] : hex2rgb(wrak ? '#2C2622' : col).map(v => O3LIN[v]*4096), v = 2048*(wrak ? .16 : 1);
  for(let j = 0; j < N; j += 4){
    if(!q[j+3]) continue; u[j+3] = q[j+3]; if(leeg) continue; const l = q[j+N]; if(l < 4 && !wrak){ u[j] = q[j]; u[j+1] = q[j+1]; u[j+2] = q[j+2]; continue; }
    const f = O3LIN[l]; u[j] = O3SRG[Math.min(2048, O3LIN[q[j]]*v + f*cr) | 0]; u[j+1] = O3SRG[Math.min(2048, O3LIN[q[j+1]]*v + f*cg) | 0]; u[j+2] = O3SRG[Math.min(2048, O3LIN[q[j+2]]*v + f*cb) | 0];
  }
  const c = document.createElement('canvas'); c.width = c.height = w; c.getContext('2d').putImageData(im, 0, 0); O3A.tijd += performance.now() - t0; return c;
}
// figuur k klaar om neer te zetten: precies px beeldpunten groot. null = nog niet klaar
function o3spr(k, col, px){
  if(!O3A.ok) return null;
  px = clamp(Math.round(px), 8, O3S); const id = k + col + px; let c = O3A.px.get(id); if(c) return c;
  if(O3A.tijd > 5){ overDirty = true; return null; }
  const i = O3IX[k]; c = o3verf(O3A.img, (i % O3COLS)*O3S, Math.floor(i/O3COLS)*O3S, O3S, O3A.img.height/2, px, col);
  if(O3A.px.size > 700) O3A.px.clear(); O3A.px.set(id, c); return c;
}
// figuur met de voet op (x, y), sz groot in schermpixels; q = beeldpunten per schermpixel. Tekent op hele beeldpunten: scherp.
function o3draw(ctx, k, col, x, y, sz, q, a){
  const s = o3spr(k, col, sz*q); if(!s) return false;
  const f = O3FT[k];
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); if(a != null) ctx.globalAlpha = a; ctx.drawImage(s, Math.round(x*q - f[0]*s.width), Math.round(y*q - f[1]*s.width)); ctx.restore(); return true;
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
const o3bld = k => clamp(34*Math.pow(k, -0.6), 30, 92) * REM/16;   // grootte bij zoom k
const kz = k => MAPNAME === 'world' ? 2*k : k;   // zoom voor de drempels hieronder: op de wereldkaart is alles kleiner getekend, dan moet je dichterbij zijn
const O3BK = 0.19, O3BS = 0.13;   // gebouwen zie je pas als je echt inzoomt; daarboven alleen sterren en stippen, zoals op een stafkaart. Gewone steden nog iets dichterbij
const O3BH = {hoofdstad:.31, grootstad:.55, stad:.45, stad2:.4, stad3:.45};   // hoe hoog een stad boven haar voet uitkomt
// is er bij deze zoom een gebouw getekend voor stad p? Zo ja: hoe hoog het is (dan hoort de naam erboven en vervalt het stipje)
function o3top(p, k){
  if(!o3on() || kz(k) > O3BK) return 0;
  const ct = o3city(p), bb = BBOX[p], pw = Math.min(bb[2] - bb[0], (bb[3] - bb[1])*1.5)/k; if(!ct || !(kz(k) <= O3BS || !ct.startsWith('stad') && pw > 40)) return 0;
  const b = o3bld(k)*clamp(pw/90, 0.62, 1)*(ct.startsWith('stad') ? 0.88 : 1); return b < 33*REM/16 ? 0 : b*O3BH[ct];   // te klein is alleen een vlek: dan liever de ster of de stip
}
const o3city = p => CAPS.has(p) && CN[P[p].c].cap === p ? 'hoofdstad' : STAR[p] >= 3 ? 'grootstad' : STAR[p] >= 2 ? ['stad', 'stad2', 'stad3'][Math.floor(fxjHash(p)*7) % 3] : '';
// de vakken op het scherm waar stadsgebouwen staan (met eronder ruimte voor het leger) en, erboven, de stadsnaam met de sterretjes: landnamen wijken daarvoor uit
function objVakken(cam, bw, bh){
  const k = cam.k, u = REM/16, nm = (G ? 20 : 13)*u, uit = []; if(!o3on() || kz(k) > O3BK) return uit;
  for(const p of STARP){
    const a = P[p].a, X = (a[0] - cam.cx)/k + bw/2, Y = (a[1] - cam.cy)/k + bh/2; if(X < -400 || X > bw + 400 || Y < -120 || Y > bh + 120) continue;
    const h = o3top(p, k); if(!h) continue; const ct = o3city(p), b = h/O3BH[ct];
    uit.push([X - b*0.46, Y - h, X + b*0.46, Y + b*0.24 + (G ? 34*u : 0), 1.8]); if(k < (G ? .42 : .52)){ const hw = (cityName(p).length*2.8 + 9)*u; uit.push([X - hw, Y - h - nm, X + hw, Y - h, 0.6]); }   // het laatste getal is het gewicht: een stadsnaam kan zelf nog opschuiven, een gebouw dekt de landnaam echt af
  }
  return uit;
}
let O3HV = null, O3HVD = null;
function o3haven(p){   // één haven per provincie: het beginpunt van een echte zeeroute, liefst bij de stad
  if(O3HVD !== DATA){ O3HVD = DATA; O3HV = {}; for(const g of routeGeo()){ if(g.land || g.len*KM < 24) continue; for(const [q, x, y] of [[g.a, g.x1, g.y1], [g.b, g.x2, g.y2]]){ const a = P[q].a, d = Math.hypot(a[0] - x, a[1] - y), h = O3HV[q]; if(!h || d < h[2]) O3HV[q] = [x, y, d]; } } }
  return O3HV[p];
}
function objDrawBase(ctx, cam, bw, bh, x0, y0, x1, y1){
  if(!o3on() || kz(cam.k) > O3BK) return;
  const k = cam.k, B = o3bld(k), m = B*1.2*k, out = [];
  O3A.tijd = -1e9;   // in de kaartbuffer mag alles meteen
  for(const p of PIDS){
    const a = P[p].a; if(a[0] < x0 - m || a[0] > x1 + m || a[1] < y0 - m || a[1] > y1 + m) continue;
    const bb = BBOX[p], pw = Math.min(bb[2] - bb[0], (bb[3] - bb[1])*1.5)/k, X = (a[0] - cam.cx)/k + bw/2, Y = (a[1] - cam.cy)/k + bh/2, col = o3col(ownerNow(p)), ct = o3city(p);
    const s = clamp(pw/90, 0.62, 1);   // kleine provincie: kleiner gebouw
    if(o3top(p, k)) out.push([ct, col, X, Y + 1, B*s*(ct.startsWith('stad') ? 0.88 : 1)]);
    if(!G) continue;
    const f = G.fac[p] || 0, w = G.forts && G.forts[p] || 0;
    if(f >= 2.5 && kz(k) < O3BS && pw > 100) out.push(['fabriek', col, X + (ct ? B*0.8*s : 0), Y - B*0.16*s, B*0.72*s]);
    if(w) out.push(['bunker' + (w > 2 ? 3 : w > 1 ? 2 : ''), col, X - B*(ct ? 0.74 : 0.42)*s, Y + B*0.12*s, B*0.6*Math.max(.8, s)]);
    const bl = G.bld && G.bld[p]; if(bl){ if(bl.rad) out.push(['radar', col, X - B*0.6*s, Y - B*0.24*s, B*0.56*s]); if(bl.veld) out.push(['vliegveld', col, X + B*0.72*s, Y + B*0.2*s, B*0.8*s]); }   // gebouwd in de stand Commandant
    if(kz(k) < O3BS){ const h = o3haven(p); if(h) out.push(['haven', col, (h[0] - cam.cx)/k + bw/2, (h[1] - cam.cy)/k + bh/2, B*0.6]); }
  }
  out.sort((a, b) => a[3] - b[3]);
  for(const o of out) o3draw(ctx, o[0], o[1], o[2], o[3], o[4], Q);
  O3A.tijd = 0;
}

/* ---- troepen: één figuur per leger (09c-beweging.js), met een plaatje eronder: het legernummer, het aantal divisies en de sterkte ---- */
const o3usz = k => clamp(34*Math.pow(k, -0.62), 25, 84) * REM/16;   // grootte van losse figuren en van de rijen bij zoom k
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
// over land: een rechte lijn van stad naar stad snijdt soms een stuk van een derde land af (Edirne–Chaskovo loopt dwars door Griekenland). Dan
// zoeken we één keer een weg die in de twee provincies zelf blijft. {p:punten, c:afstand tot elk punt, l:lengte}, of null als recht gewoon goed is
let LWG = {m:null, l:new Map(), f:-1, t:0};
function landWeg(a, b, nu){   // nu: meteen uitrekenen. Anders hooguit een paar milliseconden per beeld; tot die tijd loopt hij recht
  if(LWG.m !== DATA) LWG = {m:DATA, l:new Map(), f:-1, t:0};
  const id = a + '>' + b; let r = LWG.l.get(id); if(r !== undefined) return r; if(!PATH[a] || !PATH[b] || SEA.has(ek(a, b))) return null;
  if(LWG.f !== bwN){ LWG.f = bwN; LWG.t = 0; } if(!nu && LWG.t > 6) return null; const t0 = performance.now(); r = landZoek(a, b); LWG.t += performance.now() - t0;
  LWG.l.set(id, r); LWG.l.set(b + '>' + a, r && landMaat(r.p.slice().reverse())); return r;
}
const landMaat = p => { const c = [0]; for(let i = 1; i < p.length; i++) c.push(c[i-1] + Math.hypot(p[i][0] - p[i-1][0], p[i][1] - p[i-1][1])); return {p, c, l:c[c.length-1]}; };
function landZoek(a, b){
  const A = P[a].a, B = P[b].a, L = Math.hypot(B[0] - A[0], B[1] - A[1]), erin = (x, y) => hitCtx.isPointInPath(PATH[a], x, y, 'evenodd') || hitCtx.isPointInPath(PATH[b], x, y, 'evenodd');
  const buiten = (p, q, st) => { const n = Math.max(2, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1])/st)); let m = 0; for(let i = 1; i < n; i++) if(!erin(p[0] + (q[0] - p[0])*i/n, p[1] + (q[1] - p[1])*i/n)) m++; return m; };
  if(L < 1e-6 || buiten(A, B, L/30) < 2) return null;
  // een raster over de twee provincies; een vakje erbuiten kost veel, dus daar komt hij alleen als het echt niet anders kan
  const u = BBOX[a], v = BBOX[b], x0 = Math.min(u[0], v[0]), y0 = Math.min(u[1], v[1]), w = Math.max(u[2], v[2]) - x0, h = Math.max(u[3], v[3]) - y0, c = Math.max(w, h)/40, nx = Math.ceil(w/c) + 1, ny = Math.ceil(h/c) + 1, N = nx*ny;
  const plek = i => [x0 + (i % nx)*c, y0 + Math.floor(i/nx)*c], vak = p => clamp(Math.round((p[1] - y0)/c), 0, ny - 1)*nx + clamp(Math.round((p[0] - x0)/c), 0, nx - 1), duur = new Float32Array(N), d = new Float32Array(N).fill(1e9), uit = new Int32Array(N).fill(-1), s = vak(A), e = vak(B), klaar = new Uint8Array(N); let rand = [s]; d[s] = 0;
  while(rand.length){
    let k = 0; for(let i = 1; i < rand.length; i++) if(d[rand[i]] < d[rand[k]]) k = i; const i = rand[k]; rand[k] = rand[rand.length-1]; rand.pop(); if(klaar[i]) continue; klaar[i] = 1; if(i === e) break;
    for(let dy = -1; dy <= 1; dy++) for(let dx = -1; dx <= 1; dx++){ const X = i % nx + dx, Y = Math.floor(i/nx) + dy, j = Y*nx + X; if(!dx && !dy || X < 0 || Y < 0 || X >= nx || Y >= ny || klaar[j]) continue; duur[j] ||= erin(...plek(j)) ? 1 : 12; const z = d[i] + duur[j]*(dx && dy ? 1.414 : 1); if(z < d[j]){ d[j] = z; uit[j] = i; rand.push(j); } }
  }
  if(uit[e] < 0) return null; const R = [B]; for(let i = uit[e]; i >= 0 && i !== s; i = uit[i]) R.push(plek(i)); R.push(A); R.reverse();
  const p = [A]; for(let i = 0; i < R.length - 1;){ let j = R.length - 1; while(j > i + 1 && buiten(R[i], R[j], c*.5)) j--; p.push(R[j]); i = j; }   // strak trekken: alleen de bochten die nodig zijn
  const r = landMaat(p); return p.length > 2 && r.l < 3*L ? r : null;
}
function landPos(a, b, t){   // plek op deel t van zo'n weg, en welke kant hij daar op gaat: [x, y, op zee (nooit), dx, dy]
  const w = landWeg(a, b); if(!w) return null; const D = clamp(t, 0, 1)*w.l; let i = 1; while(i < w.p.length - 1 && w.c[i] < D) i++;
  const p = w.p[i-1], q = w.p[i], f = (D - w.c[i-1])/((w.c[i] - w.c[i-1]) || 1); return [p[0] + (q[0] - p[0])*f, p[1] + (q[1] - p[1])*f, false, q[0] - p[0], q[1] - p[1]];
}
const landBocht = (a, b, t) => { const w = landWeg(a, b); return w ? w.p.filter((q, i) => i && i < w.p.length - 1 && w.c[i] > t*w.l) : []; };   // de bochten die nog komen
const o3kies = (ctx, x, y, r) => { ctx.beginPath(); ctx.ellipse(x, y, r, r*0.56, 0, 0, Math.PI*2); ctx.fillStyle = 'rgba(255,214,102,.2)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#FFD666'; ctx.stroke(); };   // gekozen: een gouden ring op de grond
const o3rij = g => g.types.slice().sort((a, b) => (g.ty[b]*2 + O3VOOR[b]) - (g.ty[a]*2 + O3VOOR[a]));   // de soorten in een groep, de belangrijkste eerst
function o3group(ctx, g, u1, sz){
  g.gsel = g.sel || g.army && UI.army === g.army.id; const vis = g.st ? g.st.vis : 0; let ok = true;
  g.T = o3rij(g);
  const gl = fgAan(); if(vis > .02){ const e = bwG(); if(g.gsel || g.army && UI.ahov === g.army.id) o3kies(gl ? octx : ctx, g.sx, g.sy + g.oy, 27*e); if(!gl) ok = bwGroep(ctx, g, sz); }
  if(g.fig && !gl) strijdMeld(g); else o3plaat(ctx, g, u1);   // wie vecht: het plaatje komt later, boven de rook
  return ok;
}
// het plaatje: kleur van het land (of het legernummer) · bij kleine groepen de soort · aantal divisies, met de sterkte als streepje eronder.
// Staat er één divisie als figuur, dan is een streepje in de landkleur genoeg: zo lang als ze sterk is
const deelN = g => g.sn && g.sn < g.n ? g.sn : 0;   // maar een deel van deze groep gekozen: op het plaatje staat dan bijvoorbeeld 1/4
const o3kaal = (g, sil) => g.n < 2 && !sil && !g.army, o3plw = (g, sil) => o3kaal(g, sil) ? 15 : (g.army ? 13 : 4.5) + (sil ? 16 : 0) + (g.n < 2 ? sil ? 1.5 : 0 : g.n > 99 ? 24 : g.n > 9 ? 17 : 12.5) + (deelN(g) ? 10 : 0);
const o3los = (ctx, w) => { ctx.translate(w + 7.5, 0); ctx.beginPath(); ctx.moveTo(0, .5); ctx.lineTo(6.5, 13); ctx.lineTo(-6.5, 13); ctx.closePath(); ctx.fillStyle = '#F0962E'; ctx.strokeStyle = '#0E0F0A'; ctx.lineWidth = 1.2; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fill(); ctx.fillStyle = '#14130C'; ctx.fillRect(-.8, 4.6, 1.6, 4.4); ctx.fillRect(-.8, 10, 1.6, 1.6); };   // afgesneden van de aanvoer
// de plaatjes worden onthouden: elk beeld opnieuw tekenen kost op een telefoon meer dan alle figuren samen
const O3PL = new Map();
function o3plaatje(ctx, x, y, s, o){   // (x, y) = midden boven, in schermpixels; o = {w, foe, bond, kies, vak, nr, sil, n, hp, los}
  const hp = o.hp < 97 ? Math.max(5, Math.round(o.hp/5)*5) : 100, q = s*Q2, id = (o.deel || '') + ':' + o.n + '/' + hp + o.vak + (o.nr ?? '') + '/' + (o.sil || '') + (o.foe ? 'v' : o.bond ? 'b' : '') + (o.kies ? 'k' : '') + (o.los ? 'l' : '') + (SET.nato ? 'n' : '') + q.toFixed(2); let c = O3PL.get(id);
  if(!c){ if(O3PL.size > 400) O3PL.clear(); c = document.createElement('canvas'); c.width = Math.ceil((o.w + 8 + (o.los ? 15 : 0))*q); c.height = Math.ceil(20*q); const g = c.getContext('2d'); g.setTransform(q, 0, 0, q, 4*q, 3*q); o3plaatTeken(g, o, hp); O3PL.set(id, c); }
  ctx.drawImage(c, Math.round((x - (o.w/2 + 4)*s)*Q2)/Q2, Math.round((y - 3*s)*Q2)/Q2, c.width/Q2, c.height/Q2);
}
function o3plaatTeken(ctx, o, hp){
  const {w, foe} = o, rand = o.kies ? '#FFD666' : foe ? '#C9503A' : o.bond ? '#5E93BE' : '#0E0F0A', h = 14, va = o.nr != null ? 13 : 4.5;
  if(o.n < 2 && !o.sil && o.nr == null){ rrect(ctx, -1.3, .7, w + 2.6, 6.2, 2.4); ctx.fillStyle = rand; ctx.fill(); rrect(ctx, 0, 2, w, 3.6, 1.2); ctx.fillStyle = '#17180F'; ctx.fill(); rrect(ctx, 0, 2, Math.max(2.5, w*hp/100), 3.6, 1.2); ctx.fillStyle = o.vak; ctx.fill(); if(o.los) o3los(ctx, w); return; }
  rrect(ctx, -.6, .6, w + 1.2, h + 1.6, 2.6); ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fill();   // schaduw op de kaart
  rrect(ctx, -1.1, -1.1, w + 2.2, h + 2.2, 2.6); ctx.fillStyle = rand; ctx.fill();
  rrect(ctx, 0, 0, w, h, 1.6); ctx.fillStyle = foe ? '#3A1712' : '#25271D'; ctx.fill(); ctx.fillStyle = 'rgba(255,250,225,.1)'; ctx.fillRect(va, 0, w - va, 1);
  ctx.fillStyle = o.vak; ctx.fillRect(0, 0, va, h); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '700 11.5px ' + FONT_UI; if(o.nr != null){ ctx.fillStyle = '#14130C'; ctx.fillText(String(o.nr), va/2, h/2 + .7); }
  const zw = hp < 97; if(o.sil) drawSil(ctx, o.sil, va + 9, h/2 - (zw ? .8 : 0), 13, foe ? '#3A1712' : '#25271D', '#D9D6C6');
  if(o.n > 1){ ctx.fillStyle = '#fff'; ctx.fillText((o.deel ? o.deel + '/' : '') + o.n, va + (o.sil ? 16 : 0) + (w - va - (o.sil ? 16 : 0))/2, h/2 + (zw ? -.5 : .7)); }
  if(zw){ const bx = w > va + 6 ? va + 1.5 : 1.5, bb = w - bx - 1.5; ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(bx, h - 3.2, bb, 2); ctx.fillStyle = hpCol(hp); ctx.fillRect(bx, h - 3.2, bb*hp/100, 2); }
  if(o.los) o3los(ctx, w);
}
const BWLAAG = {inf:1, para:1, mar:1};   // soldaten: het plaatje mag er vlak onder
function o3plaat(ctx, g, u1){
  const me = G.player, bond = g.c !== me && isAlly(g.c), v = (g.fig || fgAan() && g.vecht && g.st && g.st.w.l + g.st.w.b > .5) && g.st, vis = g.st ? g.st.vis : 0, e = bwG(), sil = vis < .5, s = u1*(V.k > 1.6 ? .9 : 1), w = o3plw(g, sil), hx = g.sx, hy = g.sy + g.oy;
  const q = g.st, op = q && !sil && q.st ? clamp((-Math.sin(q.a) - .5)*2.5, 0, 1)*q.w.c : 0; let ax = 0, ay = 0;   // rijdt een colonne omhoog, dan hangt het plaatje onder de laatste, ook in een bocht
  if(op > .01){ const h = bwAchter(q, q.st*e), A = toScreen(h[0], h[1]), B = toScreen(q.x, q.y); ax = (A[0] - B[0])*op; ay = (A[1] - B[1])*op; }
  const x = hx + (v ? -Math.cos(v.a)*(fgAan() ? 21 : 34)*e : ax), y = sil ? hy - 7*s : hy + (v ? 4*e - Math.sin(v.a)*(fgAan() ? 14 : 26)*e : ay) + (g.T[0] in BWLAAG ? 6.5 : 10)*e;
  o3plaatje(ctx, x, y, s, {w, foe:g.c !== me && !bond, bond, kies:g.gsel, vak:g.army ? g.army.col : o3col(g.c), nr:g.army ? legNr(g.army) : null, sil:!sil ? '' : g.sea === 'kon' ? 'dd' : g.sea || g.T[0], n:g.n, deel:deelN(g), hp:clamp(g.hp/g.n, 0, 100), los:g.oos});
  const b = Math.max(w*s/2 + 3, isTouch ? 17 : 0); HITS.push({kind:'ctr', key:g.key, loc:g.loc, x0:Math.min(x - b, vis > .5 ? hx - 22*e : x), x1:Math.max(x + b, vis > .5 ? hx + 22*e : x), y0:Math.min(y - 3, vis > .5 ? hy - 22*e : y), y1:Math.max(y + 17*s, v ? hy + 14*e : 0)});
}
// de vliegtuigen van een basis: één toestel naast de stad, met het aantal eronder
function o3wing(ctx, g, u1){
  const foe = g.c !== G.player, e = bwE(), U = bwU()*.78, gl = fgAan(), fig = g.fig3 && (gl || BWA.ok), s = u1*(V.k > 1.6 ? .9 : 1), sil = !fig, w = o3plw(g, sil), x = g.sx, y = g.sy, hp = clamp(g.hp/g.n, 0, 100); let ok = true;
  if(fig && gl){ if(g.sel) o3kies(octx, x, y, 21*e); const p = bwPlek(x, y + 2*e); FG.lucht.push({k:g.t, x:p[0], y:p[1], a:o3dir(g.c) ? Math.PI - .5 : .5, col:o3col(g.c)}); }
  else if(fig){ if(g.sel) o3kies(ctx, x, y, 21*e); const r = o3dir(g.c) ? 7 : 1; ctx.globalAlpha = .38; ok = bwDraw(ctx, g.t, r, 'schaduw', x + 2.5*e, y + 2*e, U); ctx.globalAlpha = 1; ok = bwDraw(ctx, g.t, r, o3col(g.c), x, y - 2*e, U) && ok; }
  const py = fig ? y + 9*e : y - 7*s; o3plaatje(ctx, x, py, s, {w, foe, kies:g.sel, vak:o3col(g.c), sil:sil ? g.t : '', n:g.n, hp});
  HITS.push({kind:'air', key:g.key, loc:g.loc, x0:x - Math.max(w*s/2 + 2, fig ? 17*e : 0), x1:x + Math.max(w*s/2 + 2, fig ? 17*e : 0), y0:fig ? y - 15*e : py - 2, y1:py + 16*s}); return ok;
}
