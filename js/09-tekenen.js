'use strict';
/* ================= tekenen: bovenlaag (canvas) ================= */
let GROUPS = {}, AGROUPS = {}, HITS = [], FX = [];
const SEG = 26;
const circ = (cx, cy, r) => 'M' + (cx+r) + ' ' + cy + 'A' + r + ' ' + r + ' 0 1 1 ' + (cx-r) + ' ' + cy + 'A' + r + ' ' + r + ' 0 1 1 ' + (cx+r) + ' ' + cy + 'Z';
const rct = (x, y, w, h) => 'M' + x + ' ' + y + 'h' + w + 'v' + h + 'h' + (-w) + 'Z';
const mk = o => ({f:(o.f||[]).map(d => new Path2D(d)), s:(o.s||[]).map(d => new Path2D(d)), w:(o.w||[]).map(d => new Path2D(d))});
const ICON = {
  inf:  mk({f:[circ(0,-3.6,1.9)], s:['M0 -1.4V2.3M0 2.3L-2.4 5.4M0 2.3L2.4 5.4M-2.8 0.1H2.8']}),
  mot:  mk({f:[rct(-6,-3,7.4,5.4), 'M1.9 -1.2H4.3L6.2 1.1V2.4H1.9Z'], w:[circ(-3.4,3.6,1.5), circ(3.6,3.6,1.5)]}),
  tank: mk({f:[rct(-5.8,0.2,11.6,3.8), rct(-3.2,-3,5.8,3)], s:['M2.2 -1.7L6.6 -2.8']}),
  art:  mk({s:[circ(-2.2,2.4,2.5), 'M-1.4 1.6L5.8 -4.6M-5.6 5.2H2.6']}),
  mar:  mk({s:[circ(0,-4.4,1.2), 'M0 -3.2V4.8M-2.8 -1.2H2.8M-5 1.2Q-4.4 5 0 5Q4.4 5 5 1.2']}),
  para: mk({s:['M-5.2 -1Q0 -7 5.2 -1M-5.2 -1L0 3.2L5.2 -1'], f:[circ(0,4,1.3)]}),
  aa:   mk({s:['M-5 5H5M-3.4 5L-0.6 -5M0.6 5L3.4 -5'], f:[rct(-2.4,2,4.8,2.4)]})
};
const PLANE = {
  fi:  mk({f:['M0 -6.5L1.3 -1.5L6.2 1.4V2.6L1.2 1.3L0.8 4.3L2.4 5.6V6.3L0 5.6L-2.4 6.3V5.6L-0.8 4.3L-1.2 1.3L-6.2 2.6V1.4L-1.3 -1.5Z']}),
  cas: mk({f:['M0 -6L1.1 -2.4H6.6V-0.6L1.1 0.4L0.8 4.2L2.6 5.2V6L0 5.4L-2.6 6V5.2L-0.8 4.2L-1.1 0.4L-6.6 -0.6V-2.4H-1.1Z', circ(-3.8,1.6,.9), circ(3.8,1.6,.9)]}),
  bo:  mk({f:['M0 -6.5L1.4 -2.4L7 0.2V1.8L1.3 0.8L1 4.2L3 5.4V6.3L0 5.6L-3 6.3V5.4L-1 4.2L-1.3 0.8L-7 1.8V0.2L-1.4 -2.4Z', rct(-4.6,-0.4,1.3,2.6), rct(3.3,-0.4,1.3,2.6)]})
};
function drawIcon(ctx, ic){
  ctx.fillStyle = '#fff'; for(const p of ic.f) ctx.fill(p);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.3; ctx.lineCap = 'round'; for(const p of ic.s) ctx.stroke(p);
  for(const p of ic.w){ ctx.fillStyle = '#1C2A4D'; ctx.fill(p); ctx.lineWidth = .8; ctx.stroke(p); }
}
function drawStars(ctx, x, y, n, hot, u){   // sterretjes onder de naam: zoveel telt deze stad voor de overgave
  const r = 3*u, gap = 6.2*u; ctx.beginPath();
  for(let i = 0; i < n; i++){ const cx = x - (n - 1)*gap/2 + i*gap; for(let k = 0; k < 10; k++){ const a = -Math.PI/2 + k*Math.PI/5, rr = k % 2 ? r*0.45 : r; k ? ctx.lineTo(cx + rr*Math.cos(a), y + rr*Math.sin(a)) : ctx.moveTo(cx + rr*Math.cos(a), y + rr*Math.sin(a)); } ctx.closePath(); }
  ctx.lineJoin = 'round'; ctx.lineWidth = 2.4*u; ctx.strokeStyle = 'rgba(13,15,20,.85)'; ctx.stroke(); ctx.fillStyle = hot ? '#FFD45A' : 'rgba(232,237,230,.8)'; ctx.fill();
}
const PLATE = {};
const plateCol = c => PLATE[c] ||= shade(colorOf(c), -0.12 - 1.5*Math.max(0, hex2ok(colorOf(c))[0] - 0.66));
function rrect(ctx, x, y, w, h, r){ ctx.beginPath(); if(ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
const hpCol = hp => hp > 60 ? '#6DDB7B' : hp > 30 ? '#FFC43A' : '#FF5E57';
let tgtCache = {key:'', list:[]};
function targetSet(){
  if(!G || !UI.target || UI.target === 'blitz' || UI.target === 'mobil') return [];
  if(UI.target.startsWith('aim:')) return [];
  const bld = UI.target.startsWith('b:'), key = UI.target + ':' + G.day + ':' + (bld ? G.bq.length : [...UI.sel].join(','));   // b:… = een bouwplek kiezen (Commandant)
  if(tgtCache.key !== key){
    if(UI.target === 'drop') buildIdx();
    tgtCache = {key, list: PIDS.filter(p => bld ? bldOk(UI.target.slice(2), p) : validTarget(G.player, UI.target, p))};
  }
  return tgtCache.list;
}
function drawHighlights(){ overDirty = true; }
function fx(p, kind){
  if(STIL || fxjFx(p, kind)) return;
  // wat tussen andere landen gebeurt (bombardement, luchtlanding, bunker) blijft buiten beeld, tenzij 'Extra veel effecten' aan staat
  if(G && kind !== 'nuke' && !fxjMore()){ const me = G.player, c = G.ctrl[p]; if(c !== me && !atWar(me, c) && !isAlly(c)) return; }
  if(!strijdFx(p, kind)) FX.push({p, kind, t0:performance.now()}); overDirty = true;   // liever een echte explosie, raket of parachutes (15a-strijd.js) dan een ring
}

// uitgezoomd: groepen van hetzelfde land (en hetzelfde leger) die in beeld over elkaar zouden vallen, worden samen één plaatje. Hoe verder
// weg, hoe ruimer; als er alleen nog plaatjes zijn (BWVER) horen ook wie rijdt en wie vecht erbij. De belangrijkste stad geeft de plek,
// dus het plaatje verspringt niet als er een divisie bij komt
// Wie al samen was, blijft dat tot ze duidelijk uit elkaar zijn (SMV: divisie → bij wie), anders springen rijdende groepen steeds van los naar samen
let SMV = new Map();
const samenMaat = k => kz(k) < 0.13 ? 0 : k < 0.62 ? 1 : k < 0.8 ? 1.2 : clamp(1.5 + (k - 1)*0.55, 1.4, 2.8);
function samenvoegen(groups, BT, u1){
  const v = samenMaat(V.k), oud = SMV; SMV = new Map(); if(!v) return; const ver = kz(V.k) >= BWVER, mw = 27*u1*V.k*v, mh = 16*u1*V.k*v, na = [], rust = g => !g.att && !g.mars && !g.drop && !BT[g.loc];
  const L = Object.values(groups).filter(g => ver ? !g.drop : rust(g)); for(const g of L) g.rust = rust(g);
  L.sort((a, b) => b.rust - a.rust || (b.mars ? 0 : STAR[b.loc] || 0) - (a.mars ? 0 : STAR[a.loc] || 0) || (a.rust ? a.key < b.key ? -1 : 1 : a.ids[0] - b.ids[0])); const bezet = new Set();
  for(const g of L){
    const a = g.rust ? P[g.loc].a : [g.x/g.n, g.y/g.n], was = oud.get(g.ids[0]), bij = f => o => o.c === g.c && o.army === g.army && Math.abs(o.ax - a[0]) < mw*f && Math.abs(o.ay - a[1]) < mh*f, h = was != null && na.find(o => o.lid === was && bij(1.5)(o)) || na.find(bij(1));
    if(!h){ g.ax = a[0]; g.ay = a[1]; g.lid = was != null && !bezet.has(was) ? was : g.ids[0]; bezet.add(g.lid); for(const id of g.ids) SMV.set(id, g.lid); na.push(g); continue; }
    for(const id of g.ids) SMV.set(id, h.lid);
    h.mg = 1; h.ps = null; h.n += g.n; h.hp += g.hp; h.x = h.ax*h.n; h.y = h.ay*h.n; h.ids.push(...g.ids); for(const t in g.ty) h.ty[t] = (h.ty[t] || 0) + g.ty[t]; if(g.oos) h.oos = (h.oos || 0) + g.oos;
    if(g.path && (g.sel || g.man) && !h.path) h.path = g.path; h.sel ||= g.sel; h.man ||= g.man; delete groups[g.key];
  }
}
// grenst deze provincie aan een vijand van haar eigenaar?
let FRP = {sig:'', m:{}};
function frontP(p){ const sig = WARV + ':' + CTRLV + ':' + MAPNAME; if(FRP.sig !== sig || FRP.g !== G) FRP = {sig, g:G, m:{}}; return FRP.m[p] ??= ADJ[p].some(n => atWar(G.ctrl[p], G.ctrl[n])); }
// hetzelfde voor vliegtuigen: één toestel per basis, en uitgezoomd één voor bases die vlak bij elkaar liggen
function luchtSamen(L, ag, u1){
  const v = samenMaat(V.k); if(!v) return L; const mw = 30*u1*V.k*v, mh = 17*u1*V.k*v, na = [];
  for(const g of L.slice().sort((a, b) => (STAR[b.loc] || 0) - (STAR[a.loc] || 0) || (a.key < b.key ? -1 : 1))){
    const a = P[g.loc].a, h = na.find(o => o.c === g.c && Math.abs(P[o.loc].a[0] - a[0]) < mw && Math.abs(P[o.loc].a[1] - a[1]) < mh); if(!h){ na.push(g); continue; }
    h.n += g.n; h.hp += g.hp; h.ids.push(...g.ids); for(const t in g.ty) h.ty[t] = (h.ty[t] || 0) + g.ty[t]; h.t = Object.keys(h.ty).sort((x, y) => h.ty[y] - h.ty[x])[0]; h.sel ||= g.sel; Object.assign(h.zones, g.zones); delete ag[g.key];
  }
  return na.sort((a, b) => (a.c === G.player) - (b.c === G.player));
}
// waar staat het toestel? Rechts van de stad; is er alleen plek voor een plaatje, dan meteen naast het plaatje van het leger
function luchtPlek(g, leger, e, u1){
  const [x, y] = toScreen(P[g.loc].a[0], P[g.loc].a[1]), k = V.k, st = o3top(g.loc, k); g.fig3 = kz(k) < BWRIJ;
  if(g.fig3){ g.sx = x + (st ? 48 : leger ? 42 : 0)*e; g.sy = y + (st ? 2 : leger ? -4 : 0)*e; }
  else if(leger && leger.st && leger.st.vis > .5){ g.sx = leger.sx + 36*e; g.sy = leger.sy + 2*e; }
  else if(leger && leger.sx != null){ g.sx = leger.sx + (leger.w + o3plw(g, true) + 3)/2*u1; g.sy = leger.sy; } else { g.sx = x; g.sy = y; }
}
/* waar is er plek voor een groep figuren? Steden en vliegtuigen staan vast; een leger zoekt daar en om de andere legers heen de dichtstbijzijnde vrije plek,
   het liefst in zijn eigen provincie. Waar hij stond telt mee: hij verhuist pas als het echt beter kan. Is het overal vol, dan laat hij minder figuren zien (krap) */
const RUIMTE = (() => { const L = [[0, 0, 0]]; for(let j = -5; j <= 6; j++) for(let i = -7; i <= 7; i++) if(i || j){ const x = i*11, y = j*9, d = Math.hypot(x, y*(j < 0 ? 1.7 : 1.35)); if(d < 84) L.push([x, y, d]); } return L.sort((a, b) => a[2] - b[2]); })();
function vrijMaat(g, e, u1){   // breedte en hoogte van de groep; in een gevecht staan de figuren naast elkaar in een linie
  let w = g.types.some(t => !(t in BWLAAG)) ? 38 : 30, h = 26; if(g.n > 1 && !g.krap && V.k < .42){ if(g.vecht){ w += 46*Math.abs(Math.sin(g.st.a)); h += 28*Math.abs(Math.cos(g.st.a)); } else if(g.n > 3 && V.k < .17) w *= 1.6; } g.w = w*e/u1; g.hh = h*e;
}
let VSTAD = [];
function vrijStad(place, e, u1, lucht){
  VSTAD = []; if(kz(V.k) > O3BK) return; for(const p of STARP){ const h = o3top(p, V.k); if(!h) continue; const [x, y] = toScreen(P[p].a[0], P[p].a[1]); if(x < -200 || x > CW + 200 || y < -200 || y > CH + 200) continue; const b = h/O3BH[o3city(p)], q = {sx:x, sy:y - h/2 + b*.05 + 8*e, w:b*.84/u1, hh:h + b*.1, p}; place(q); VSTAD.push(q); }   // 8e: een figuur steekt vooral boven zijn voeten uit
  for(const g of lucht){ luchtPlek(g, null, bwE(), u1); if(g.fig3) place({sx:g.sx, sy:g.sy + 6*e, w:34*bwE()/u1, hh:16*e}); }
}
function vrijPlek(g, overlap, e, u1){
  const s = g.st, x = g.sx, y = g.sy, kant = fxjHash(g.key) < .5 ? -1 : 1, ligt = p => { const q = bwPlek(g.sx, g.sy); return hitCtx.isPointInPath(PATH[p], q[0], q[1], 'evenodd'); }, thuis = g.att && !ligt(g.loc) ? g.att : g.loc, in_ = () => ligt(thuis), zet = c => { g.sx = x + c[0]*e*kant; g.sy = y + c[1]*e; };
  const kan = c => { zet(c); return !overlap(g) && (c[2] < 1 || !!g.sea || in_()); }, zoek = () => { const c = RUIMTE.find(kan), v = s.vrij; return v && v !== c && (!c || v[2] < c[2] + 16) && kan(v) ? v : c; };
  let c = zoek(); if(!c){ g.krap = true; vrijMaat(g, e, u1); c = zoek(); } zet(s.vrij = c || s.vrij || RUIMTE[0]);
}
// wie onderweg is, loopt met een boogje om de stad waar hij vertrekt of aankomt
function vrijOm(g, e, u1){
  const a = g.st.a, c = Math.cos(a), n = Math.sin(a), kant = Math.abs(c) > .35 ? Math.sign(c) : fxjHash(g.key) < .5 ? -1 : 1;
  for(const q of VSTAD) if(q.p === g.loc || q.p === g.mars){ const w = (q.w*u1 + 30*e)/2, h = (q.hh + 26*e)/2, L = w*Math.abs(c) + h*Math.abs(n), ver = (g.sx - q.sx)*c + (g.sy - q.sy)*n, f = clamp((L + 45*e - Math.abs(ver))/(45*e), 0, 1), R = Math.min(w/Math.max(.01, Math.abs(n)), h/Math.max(.01, Math.abs(c)))*f*f*(3 - 2*f); const x = g.sx, y = g.sy; for(const k of [kant, -kant]){ g.sx = x - n*k*R; g.sy = y + c*k*R; const z = bwPlek(g.sx, g.sy); if([g.loc, g.mars].some(p => hitCtx.isPointInPath(PATH[p], z[0], z[1], 'evenodd'))) return; } g.sx = x; g.sy = y; return; }   // niet de zee of een ander land in
}
function renderOver(){
  overDirty = false;
  let ctx = octx;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, drwC.width, drwC.height);
  HITS = [];
  if(!DATA || !CW) return;
  const px = V.k;
  // --- markeringen in kaartruimte ---
  ctx.setTransform(Q2/V.k, 0, 0, Q2/V.k, (CW/2 - V.cx/V.k)*Q2, (CH/2 - V.cy/V.k)*Q2);
  ctx.lineJoin = 'round';
  if(HOVER && (!isTouch || UI.dragTo)){ ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fill(PATH[HOVER], 'evenodd'); }
  // afgesneden gebied (eigen en vijandelijk): oranje waas
  if(G && OOSP.length){
    ctx.fillStyle = 'rgba(240,150,46,.2)'; ctx.strokeStyle = 'rgba(240,150,46,.8)'; ctx.lineWidth = 1.2*px; ctx.setLineDash([4*px, 3*px]);
    for(const p of OOSP){ const c = G.ctrl[p]; if(c === G.player || atWar(G.player, c)){ ctx.fill(PATH[p], 'evenodd'); ctx.stroke(PATH[p]); } }
    ctx.setLineDash([]);
  }
  const tset = targetSet();
  if(tset.length){
    ctx.fillStyle = 'rgba(255,196,58,.22)'; ctx.strokeStyle = '#FFC43A'; ctx.lineWidth = 1.4*px;
    for(const p of tset){ ctx.fill(PATH[p], 'evenodd'); ctx.stroke(PATH[p]); }
  }
  if(G) kijkTeken(ctx, px);   // bekijk je een land dat je kunt aanvallen: wie doet er dan mee? (05b-strategie.js)
  const sel = !G && UI.pick ? CPROV[UI.pick] : (G && UI.info ? [UI.info] : []);
  if(sel.length){
    ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.8*px;
    for(const p of sel){ ctx.fill(PATH[p], 'evenodd'); ctx.stroke(PATH[p]); }
  }
  // vrede op de kaart: wat naar jou gaat goud, wat teruggaat gearceerd in hun kleur, wat jij afstaat rood; ook besmet gebied en grensstroken
  if(G) drawDeal(ctx, px);
  // --- alles verder in schermruimte ---
  ctx.setTransform(Q2, 0, 0, Q2, 0, 0);
  const now = performance.now();
  const drawFx = () => {
    FX = FX.filter(f => now - f.t0 < (f.kind === 'nuke' ? VUT.ok ? 5200 : 3600 : 1200));
    for(const f of FX){
      if(!P[f.p]) continue;
      if(f.kind === 'nuke'){ drawNukeFx(ctx, f, now); continue; }
      const a = (now - f.t0)/1200, [x, y] = toScreen(P[f.p].a[0], P[f.p].a[1]);
      const r = (0.15 + 1.55*a) * REM * 1.5;
      ctx.globalAlpha = 1 - a;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI*2);
      ctx.fillStyle = f.kind === 'para' ? 'rgba(255,255,255,.28)' : f.kind === 'bunker' ? 'rgba(150,190,210,.35)' : f.kind === 'spawn' || f.kind === 'cap' ? 'rgba(109,219,123,.3)' : f.kind === 'loss' ? 'rgba(255,94,87,.3)' : 'rgba(255,168,60,.5)';
      ctx.strokeStyle = f.kind === 'para' ? '#fff' : f.kind === 'bunker' ? '#BFE0F0' : f.kind === 'spawn' || f.kind === 'cap' ? '#B9F5C1' : f.kind === 'loss' ? '#E88070' : '#FFD08A';
      ctx.lineWidth = 1.5; ctx.fill(); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  };
  if(!G){ drawFx(); return; }
  const me = G.player;
  const vis = c => c === me || atWar(me, c);
  const onScreen = (x, y, m) => x > -m && x < CW + m && y > -m && y < CH + m;
  // zeeroutes van wat geselecteerd is
  const locs = new Set();
  if(UI.info) locs.add(UI.info);
  for(const id of UI.sel){ const u = unitById(id); if(u) locs.add(u.loc); }
  if(locs.size || (HOVER && RTOUCH[HOVER] && !isTouch)) drawRouteHi(ctx, locs, isTouch ? null : HOVER);
  drawProvIcons(ctx);
  const u1 = REM / 16 * (V.k > 1.8 ? 0.92 : 1.05);   // schermpixels per fiche-eenheid, iets kleiner ver uitgezoomd
  // --- landgroepen ---
  const groups = {}, stil = SET.easy && kz(V.k) > BWRIJ;   // Eenvoudig, uitgezoomd: alleen wie vecht of aan het front staat
  for(const u of G.units){
    if(!vis(u.c) && !isAlly(u.c)) continue;   // ook de divisies van je bondgenoten zijn zichtbaar
    if(stil && !u.att && !frontP(u.loc)) continue;
    const a = P[u.loc].a;
    let key, x = a[0], y = a[1], sea = '';
    if(u.att && u.air){ const b = P[u.att].a; key = u.loc + '^' + u.att; x = b[0]; y = b[1] - 10*u1*V.k; }
    else if(u.att){ const b = P[u.att].a, s = o3on() && seaPos(u.loc, u.att, 0.78); key = u.loc + '!' + u.att; if(s){ x = s[0]; y = s[1]; sea = 'mar'; } else { const w = landPos(u.loc, u.att, 0.3); if(w){ x = w[0]; y = w[1]; } else { x += (b[0]-a[0])*0.3; y += (b[1]-a[1])*0.3; } } }
    else if(u.path.length){ const b = P[u.path[0]].a, s = o3on() && seaPos(u.loc, u.path[0], u.prog) || landPos(u.loc, u.path[0], u.prog); key = u.loc + '>' + u.path[0]; if(s){ x = s[0]; y = s[1]; if(s[2]) sea = 'kon'; } else { x += (b[0]-a[0])*u.prog; y += (b[1]-a[1])*u.prog; } }
    else key = u.loc;
    key = u.c + ':' + key; const mars = !u.att && u.path.length ? u.path[0] : null;
    if(mars) while(groups[key] && Math.abs(groups[key].pr - u.prog) > Math.max(.22, 80*bwG()*V.k/Math.hypot(P[mars].a[0] - a[0], P[mars].a[1] - a[1]))) key += '#';   // zelfde weg, maar ver achter elkaar: twee colonnes
    const g = groups[key] ||= {key, c:u.c, loc:u.loc, n:0, ty:{}, hp:0, x:0, y:0, ids:[], sel:false, path:null, drop:u.air ? u.att : null, att:u.att || null, mars, pr:u.prog};
    g.n++; g.hp += u.hp; g.x += x; g.y += y; g.ps = (g.ps || 0) + u.prog; g.ids.push(u.id); if(sea) g.sea = sea;
    g.ty[u.t] = (g.ty[u.t]||0) + 1;
    if(SUP[u.loc] === 0) g.oos = (g.oos || 0) + 1;
    if(u.man) g.man = true;
    if(UI.sel.has(u.id)) g.sel = true;
    if(u.c === me && u.path.length && (!g.path || u.path.length > g.path.length)) g.path = u.path;
  }
  // Commandant: bij welk leger hoort een groep?
  if(ARMYOF.size && stratOn()) for(const k in groups){ const g = groups[k]; if(g.c !== me) continue; const cnt = new Map(); for(const id of g.ids){ const ar = ARMYOF.get(id); if(ar) cnt.set(ar, (cnt.get(ar) || 0) + 1); } let bn = 0; for(const [a, v] of cnt) if(v > bn){ bn = v; g.army = a; } }
  const o3 = o3on(), usz = o3usz(V.k), bw = bwBegin(now), BT = {}; O3A.tijd = 0; for(const b of G.battles) BT[b.t] = b; strijdBegin(BT);   // bw = de figuren staan klaar: ze rijden, marcheren en vechten echt
  if(o3) samenvoegen(groups, BT, u1);
  GROUPS = groups;
  // --- luchtgroepen ---
  const ag = {};
  for(const w of G.air){
    if(!vis(w.c)) continue;
    const foe = w.c !== me;
    if(foe && w.z === w.base || stil && !w.zone) continue;
    const at = foe ? w.z : w.base;
    const key = w.c + ':' + at + (o3 ? '' : ':' + w.t);   // 3D-figuren: alle toestellen van een basis samen, vlakke fiches: per soort
    const g = ag[key] ||= {key, c:w.c, loc:at, t:w.t, n:0, hp:0, ids:[], sel:false, zones:{}, ty:{}};
    g.n++; g.hp += w.hp; g.ids.push(w.id); g.ty[w.t] = (g.ty[w.t] || 0) + 1; if(g.ty[w.t] > g.ty[g.t]) g.t = w.t;
    if(UI.selAir.has(w.id)) g.sel = true;
    if(w.zone && w.zone !== w.base) g.zones[w.zone] = 1;
  }
  AGROUPS = ag;
  const ord = {fi:0, cas:1, bo:2};
  let alist = Object.values(ag).sort((a,b) => (a.c === me) - (b.c === me));
  if(o3) alist = luchtSamen(alist, ag, u1);
  else for(const g of alist){
    const [x, y] = toScreen(P[g.loc].a[0], P[g.loc].a[1]), foe = g.c !== me;
    g.sx = x + (foe ? 0 : 20*u1); g.sy = y - (foe ? 22 : 26 + ord[g.t]*23)*u1;
  }
  // --- plaatsing zonder overlap (in schermpixels) ---
  const list = Object.values(groups).sort((a,b) => (a.sel - b.sel) || (a.c === me) - (b.c === me));
  // rooster: zoekt dezelfde (eerst geplaatste) overlapper als een lijst doorlopen, maar zonder alles met alles te vergelijken. w en hh = breedte en hoogte
  const be = bwE(), bg = bw ? bwG() : be, GWc = 64, GHc = Math.max(25*u1, 60*bg, 64*REM/16), grid = new Map(); let maxW = 34, nPl = 0;
  const gk = (x, y) => x * 65536 + y;
  const place = o => { o._pi = nPl++; const k = gk(Math.floor(o.sx / GWc), Math.floor(o.sy / GHc)); let a = grid.get(k); if(!a) grid.set(k, a = []); a.push(o); if(o.w > maxW) maxW = o.w; };
  const overlap = g => {
    const rx = Math.ceil((maxW + g.w)/2*u1 / GWc), cx = Math.floor(g.sx / GWc), cy = Math.floor(g.sy / GHc);
    let hit = null;
    for(let i = cx - rx; i <= cx + rx; i++) for(let j = cy - 1; j <= cy + 1; j++){
      const a = grid.get(gk(i, j)); if(!a) continue;
      for(const o of a) if((!hit || o._pi < hit._pi) && Math.abs(o.sx - g.sx) < (o.w + g.w)/2*u1 && Math.abs(o.sy - g.sy) < (o.hh + g.hh)/2 - 0.01) hit = o;
    }
    return hit;
  };
  if(bw) vrijStad(place, bg, u1, alist);
  if(!o3) for(const g of alist) place({sx:g.sx + 6*u1, sy:g.sy, w:34, hh:25*u1});
  const stap = {}, naam = !SET.easy && V.k < 0.3, schuif = o3 && V.k > 1.5 ? 2 : 6;   // ver weg niet te ver opzij: dan staat een leger in een ander land
  for(const g of list){
    g.types = UTYPES.filter(t => g.ty[t]);
    g.px = g.x/g.n; g.py = g.y/g.n; if(bw) bwStap(g, BT);
    const fig = bw && g.st.vis > .5;
    g.w = !o3 ? 4 + SEG * g.types.length : o3plw(g, true) + 3; g.hh = !o3 ? 25*u1 : 17.5*u1; g.krap = false; if(fig) vrijMaat(g, bg, u1);
    const stad = o3 && !g.att && !g.mars && !g.sea && o3top(g.loc, V.k); g.oy = !o3 || g.att || g.mars || g.sea ? 0 : fig ? (!stad && naam ? 11*be : 2*be) : stad ? o3bld(V.k)*.24 + 8*u1 : 0;   // het figuur staat naast de stad (vrijPlek), een los plaatje eronder, en de naam van de provincie blijft leesbaar
    [g.sx, g.sy] = toScreen(g.px, g.py);
    if(!onScreen(g.sx, g.sy, 80)) continue;
    const door = bw && g.mars && !g.att;   // wie onderweg is, rijdt gewoon door: ze duwen elkaar (en wie stilstaat) niet opzij, anders stuiteren ze de hele reis
    if(fig && !door) vrijPlek(g, overlap, bg, u1); else if(!door) for(let k = 0; k < schuif; k++){
      const hit = overlap(g);
      if(!hit) break;
      g.sy = hit.sy + (hit.hh + g.hh)/2;
    }
    if(fig && door && !g.sea) vrijOm(g, bg, u1);
    if(!door) place(g); if(bw){ const q = toScreen(g.px, g.py); g.dh = g.sx - q[0]; g.dv = g.sy - q[1]; g.doy = g.oy; bwSchuif(g); } if(!g.mars && !g.att) (stap[g.loc] ||= g);
  }
  if(o3) for(const g of alist) luchtPlek(g, stap[g.loc], be, u1);
  // --- luchtzones ---
  const Rz = ZONE_KM / KM / V.k;
  const zoneCol = shade(colorOf(me), 0.4);
  const drawnZ = {};
  for(const g of alist){
    const A = toScreen(P[g.loc].a[0], P[g.loc].a[1]);
    if(g.c !== me){
      if(drawnZ['f' + g.loc]) continue; drawnZ['f' + g.loc] = 1;
      if(!bw || bwStil){ ctx.beginPath(); ctx.arc(A[0], A[1], Rz*0.8, 0, Math.PI*2); ctx.fillStyle = 'rgba(255,94,87,.07)'; ctx.fill(); }   // anders zie je ze er zelf vliegen
      continue;
    }
    // missiezones: rustig doelmerkje; de volle cirkel alleen als het eskader geselecteerd is
    for(const z in g.zones){
      const B = toScreen(P[z].a[0], P[z].a[1]);
      ctx.strokeStyle = zoneCol; ctx.globalAlpha = g.sel ? .8 : .35; ctx.lineWidth = 1.4; ctx.setLineDash([2, 5]); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); ctx.globalAlpha = 1; ctx.setLineDash([]);
      if(drawnZ[z]) continue;
      drawnZ[z] = 1;
      if(g.sel){
        ctx.beginPath(); ctx.arc(B[0], B[1], Rz, 0, Math.PI*2);
        ctx.fillStyle = zoneCol; ctx.globalAlpha = .1; ctx.fill(); ctx.globalAlpha = 1;
        ctx.setLineDash([7, 5]); ctx.lineWidth = 1.6; ctx.stroke(); ctx.setLineDash([]);
      }
      ctx.globalAlpha = .9; drawSil(ctx, 'doel', B[0], B[1], 13*u1, '#16203B', zoneCol); ctx.globalAlpha = 1;
    }
    if(g.sel){
      const R = Math.max(...Object.keys(g.ty).map(t => AIR[t].range)); ctx.beginPath(); ctx.arc(A[0], A[1], R / KM / V.k, 0, Math.PI*2);
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.4; ctx.setLineDash([4, 6]); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  if(stratOn()) drawPlans(ctx, u1);   // Commandant: grenslijnen en aanvalspijlen, onder de figuren
  // --- marsroutes: jouw bevelen vol en gestreept; die van de generaal gedimd, in één keer getekend ---
  const arrowCol = shade(colorOf(me), 0.5);
  const destSeen = {}, strongL = [];
  const dimP = new Path2D(), dimH = new Path2D(); let nDim = 0;
  const head = (pp, e, d, hs) => { const ang = Math.atan2(e[1]-d[1], e[0]-d[0]); pp.moveTo(e[0], e[1]); pp.lineTo(e[0] - hs*Math.cos(ang - .45), e[1] - hs*Math.sin(ang - .45)); pp.lineTo(e[0] - hs*Math.cos(ang + .45), e[1] - hs*Math.sin(ang + .45)); pp.closePath(); };
  for(const g of list){
    if(g.drop){
      const A = toScreen(P[g.loc].a[0], P[g.loc].a[1]);
      ctx.strokeStyle = '#fff'; ctx.globalAlpha = .9; ctx.lineWidth = 2; ctx.setLineDash([3, 5]);
      ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.quadraticCurveTo((A[0]+g.sx)/2, Math.min(A[1], g.sy) - 40*u1, g.sx, g.sy); ctx.stroke();
      ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
    if(!g.path) continue;
    const pts = [[g.sx, g.sy]];
    let x0 = g.sx, x1 = g.sx, y0 = g.sy, y1 = g.sy;
    const n = Math.min(14, g.path.length);
    for(let k = 0; k < n; k++){ const q = g.path[k]; for(const m of [...landBocht(k ? g.path[k-1] : g.loc, q, k ? 0 : g.pr), P[q].a]){ const p = toScreen(m[0], m[1]); pts.push(p); if(p[0] < x0) x0 = p[0]; if(p[0] > x1) x1 = p[0]; if(p[1] < y0) y0 = p[1]; if(p[1] > y1) y1 = p[1]; } }
    if(x1 < -20 || x0 > CW + 20 || y1 < -20 || y0 > CH + 20) continue;   // buiten beeld
    if(g.sel || g.man){ strongL.push([g, pts]); continue; }
    dimP.moveTo(pts[0][0], pts[0][1]); for(let k = 1; k < pts.length; k++) dimP.lineTo(pts[k][0], pts[k][1]);
    head(dimH, pts[pts.length-1], pts[pts.length-2] || pts[0], 5.5);
    nDim++;
  }
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if(nDim){
    ctx.strokeStyle = arrowCol; ctx.fillStyle = arrowCol; ctx.lineWidth = 1.5;
    ctx.globalAlpha = .3; ctx.stroke(dimP); ctx.globalAlpha = .5; ctx.fill(dimH); ctx.globalAlpha = 1;
  }
  for(const [g, pts] of strongL){
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for(let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
    ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 5; ctx.stroke();
    ctx.strokeStyle = arrowCol; ctx.lineWidth = 2.6; ctx.setLineDash([9, 4]); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = arrowCol; ctx.beginPath(); head(ctx, pts[pts.length-1], pts[pts.length-2] || pts[0], 7); ctx.fill();
    const fin = g.path[g.path.length-1];
    if(!destSeen[fin]){
      destSeen[fin] = 1;
      const A = toScreen(P[fin].a[0], P[fin].a[1]);
      ctx.strokeStyle = arrowCol; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(A[0], A[1], 7*u1, 0, Math.PI*2); ctx.stroke();
      ctx.beginPath(); ctx.arc(A[0], A[1], 2.5*u1, 0, Math.PI*2); ctx.fill();
    }
  }
  // --- sterren: steden die tellen voor de overgave (heel Europa in beeld: dan niet, de eigen steden alleen van dichtbij) ---
  if(G && !SET.easy){
    const myWar = enemiesOf(me).length > 0, rij = [];
    for(const p of STARP){
      const c = G.ctrl[p], war = c !== me && atWar(me, c);
      if(!(war && V.k < 0.8) && !(c === me && myWar && V.k < 0.34)) continue;
      const bb = P[p].b; if(bb && (bb[2] - bb[0]) / V.k < 26*u1 && (bb[3] - bb[1]) / V.k < 26*u1) continue;   // te klein in beeld: niet tekenen
      const A = toScreen(P[p].a[0], P[p].a[1]);
      if(!onScreen(A[0], A[1], 30)) continue;
      const h = o3top(p, V.k), y = h ? A[1] - h + .5*u1 : A[1] - 8*u1; if(rij.some(q => Math.abs(q[0] - A[0]) < 24*u1 && Math.abs(q[1] - y) < 9*u1)) continue;   // twee steden vlak bij elkaar
      rij.push([A[0], y]); drawStars(ctx, A[0], y, STAR[p], war, u1);
    }
  }
  // --- divisies als 3D-figuren: van achter naar voren ---
  if(o3){
    const lst = list.filter(g => onScreen(g.sx, g.sy, 80)).sort((a, b) => a.sy - b.sy), gl = bw && fgAan(), VL = bw && !gl ? bwVluchten() : null;
    if(gl){   // de grafische kaart tekent de figuren (fgBeeld in 09d-figuren.js): hier alleen de gouden ringen eronder, en vanaf nu alles op de laag erboven
      ctx = fgTop(); FG.lijst = list.filter(g => g.dv != null); FG.lucht = []; FG.vloot = []; for(const g of alist) if(onScreen(g.sx, g.sy, 60)) o3wing(ctx, g, u1); for(const g of lst) o3group(ctx, g, u1, usz);
    } else {
    const pen = PEN2.op(ctx); if(bw){ strijdVliegerKwijt(VL); strijdGrond(pen); bwSchaduw(ctx); }
    for(const g of alist) if(onScreen(g.sx, g.sy, 60) && !o3wing(ctx, g, u1)) overDirty = true;
    for(const g of lst) if(!o3group(ctx, g, u1, usz)) overDirty = true;
    strijdTeken(pen, now, VL);
    for(const g of lst) if(g.fig) o3plaat(ctx, g, u1);   // wie vecht: het plaatje boven de rook
    if(bw) bwVliegers(ctx); }
  }
  // --- divisiefiches (instelling: vlakke fiches) ---
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if(!o3) for(const g of list){
    if(!onScreen(g.sx, g.sy, 60)) continue;
    const hp = Math.max(0, Math.min(100, g.hp / g.n)), foe = g.c !== me && !isAlly(g.c), x0 = -g.w/2;
    ctx.save(); ctx.translate(g.sx, g.sy); ctx.scale(u1, u1);
    // fiche: plaat in landskleur, wit silhouet per troepsoort, aantal ernaast, sterktebalk eronder
    const col = plateCol(g.c);
    rrect(ctx, x0 + 1, -9, g.w, 22, 1.5); ctx.fillStyle = 'rgba(8,8,4,.5)'; ctx.fill();   // schaduw: het fiche ligt op de kaart
    rrect(ctx, x0, -11, g.w, 22, 1.5); ctx.fillStyle = col; ctx.fill();
    ctx.fillStyle = 'rgba(255,250,225,.12)'; ctx.fillRect(x0 + 1, -10, g.w - 2, 1.2);   // licht van boven
    rrect(ctx, x0, -11, g.w, 22, 1.5);
    const gsel = g.sel || (UI.army && g.c === me && ARMYOF.size && g.ids.some(id => (ARMYOF.get(id) || {}).id === UI.army));   // strategische stand: de fiches van het geopende leger lichten op
    ctx.lineWidth = gsel ? 2.2 : foe ? 1.8 : 1.2; ctx.strokeStyle = gsel ? '#D9B95E' : foe ? '#D8553D' : 'rgba(16,15,8,.9)'; ctx.stroke();
    if(foe){ ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,220,200,.35)'; rrect(ctx, x0 + 1.5, -9.5, g.w - 3, 19, 1); ctx.stroke(); }
    if(g.oos){   // afgesneden van bevoorrading
      rrect(ctx, x0 - 3, -14, g.w + 6, 28, 2); ctx.setLineDash([3, 2.5]); ctx.strokeStyle = '#F0962E'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.setLineDash([]);
    }
    if(g.army){   // strategische stand: een lipje in de kleur van het leger, met het nummer
      const ar = g.army; rrect(ctx, x0 - 8, -11, 9, 22, 1.5); ctx.fillStyle = ar.col; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(16,15,8,.9)'; ctx.stroke(); ctx.fillStyle = '#14130C'; ctx.font = '700 10px ' + FONT_UI; ctx.textAlign = 'center'; ctx.fillText(String(legNr(ar)), x0 - 3.5, 0.5);
    }
    ctx.font = '700 12.5px ' + FONT_UI; ctx.textAlign = 'left';
    g.types.forEach((t, i) => {
      const sx = x0 + 2 + i*SEG;
      if(i){ ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(sx, -7); ctx.lineTo(sx, 7); ctx.stroke(); }
      drawSil(ctx, t, sx + 8.5, 0, 15, col);
      ctx.fillStyle = '#fff'; ctx.fillText(String(g.ty[t]), sx + 16.5, 1);
    });
    ctx.textAlign = 'center';
    if(hp < 97){
      rrect(ctx, x0 + 3, 12.5, g.w - 6, 3, 1.5); ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fill();
      rrect(ctx, x0 + 3, 12.5, (g.w - 6)*hp/100, 3, 1.5); ctx.fillStyle = hpCol(hp); ctx.fill();
    }
    ctx.restore();
    HITS.push({kind:'ctr', key:g.key, loc:g.loc, x0:g.sx + (x0 - 6)*u1, x1:g.sx + (x0 + g.w + 6)*u1, y0:g.sy - 16*u1, y1:g.sy + 18*u1});
  }
  // --- eskaders ---
  if(!o3) for(const g of alist){
    if(!onScreen(g.sx, g.sy, 60)) continue;
    const hp = Math.max(0, Math.min(100, g.hp / g.n)), foe = g.c !== me;
    ctx.save(); ctx.translate(g.sx, g.sy); ctx.scale(u1, u1);
    const col = plateCol(g.c);
    rrect(ctx, -11, -9, 34, 21.5, 10.5); ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fill();
    rrect(ctx, -10.5, -10, 33, 20, 10); ctx.fillStyle = col; ctx.fill();
    ctx.lineWidth = g.sel ? 2.4 : foe ? 1.8 : 1.1; ctx.strokeStyle = g.sel ? '#fff' : foe ? '#E0533D' : 'rgba(0,0,0,.7)'; ctx.stroke();
    drawSil(ctx, g.t, 0, 0, 16, col);
    ctx.fillStyle = '#fff'; ctx.font = '700 12px ' + FONT_UI; ctx.textAlign = 'left'; ctx.fillText(String(g.n), 10, 1); ctx.textAlign = 'center';
    if(hp < 97){
      rrect(ctx, -6, 11.5, 24, 2.6, 1.3); ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fill();
      rrect(ctx, -6, 11.5, 24*hp/100, 2.6, 1.3); ctx.fillStyle = hpCol(hp); ctx.fill();
    }
    ctx.restore();
    HITS.push({kind:'air', key:g.key, loc:g.loc, x0:g.sx - 12*u1, x1:g.sx + 28*u1, y0:g.sy - 14*u1, y1:g.sy + 14*u1});
  }
  // --- sleepbevel ---
  if(UI.dragTo){
    const D = UI.dragTo, srcs = [];
    if(UI.selAir.size){ for(const g of alist) if(g.ids.some(id => UI.selAir.has(id))) srcs.push(g); }
    else for(const g of list) if(D.army ? g.army && g.army.id === D.army : g.ids.some(id => UI.sel.has(id))) srcs.push(g);
    let tx = D.x, ty = D.y;
    if(D.p){ [tx, ty] = toScreen(P[D.p].a[0], P[D.p].a[1]); }
    ctx.lineCap = 'round'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.6; ctx.setLineDash([8, 5]);
    for(const g of srcs){ ctx.beginPath(); ctx.moveTo(g.sx, g.sy); ctx.lineTo(tx, ty); ctx.stroke(); }
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(tx, ty, 9*u1, 0, Math.PI*2); ctx.lineWidth = 2.4; ctx.stroke();
    if(D.p){
      let lab = plek(D.p);
      const c = G.ctrl[D.p];
      if(D.army){ const t = c === me ? 'verdedigen' : cmdHover(D.p); if(t) lab += ' · ' + t; }
      else if(c !== me && !atWar(me, c)) lab += ' · geen oorlog';
      else if(c !== me && !UI.selAir.size){
        lab += ' · ' + oddsTxt(selOdds(D.p));
      }
      ctx.font = '700 ' + (13*u1).toFixed(1) + 'px ' + FONT_UI; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      const lw = ctx.measureText(lab).width, lx = Math.max(lw/2 + 8, Math.min(CW - lw/2 - 8, tx)), ly = Math.max(24*u1, ty - 13*u1);
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(13,19,36,.85)'; ctx.strokeText(lab, lx, ly);
      ctx.fillStyle = '#fff'; ctx.fillText(lab, lx, ly);
      ctx.textBaseline = 'middle';
    }
  }
  if(!o3) strijdTeken(PEN2.op(ctx), now, null);
  strijdBalken(ctx, u1);   // hoe staan je eigen gevechten ervoor?
  drawMarks(ctx, u1);   // kerndreiging en besmetting
  if(stratOn()) drawPlanTop(ctx, u1);   // Commandant: doelen en aftellers
  drawFleets(ctx, u1);   // vloten, in elke speelstijl
  if(NET.rol) netTeken(ctx, u1);   // samen spelen: waar je vriend kijkt en wat hij aanwijst
  drawFx();
}
/* ================= kaartmodi, minimap en kaart-extra's in de bovenlaag ================= */
// UI.mapMode: 'pol' (standaard) · 'ter' terrein · 'sup' aanvoer · 'dip' diplomatie · 'ind' industrie. Alleen tijdens een spel.
const MODES = [
  {k:'pol', n:'Politiek', key:'5', d:'M5 2.5h1.8v19H5zM6.8 3.5c3-1 5 1 8 0s3.5-.4 4.5.2v8.6c-1-.6-2.4-.9-4.5-.2-3 1-5-1-8 0z'},
  {k:'ter', n:'Terrein', key:'6', d:'M1.5 20.5 8.5 8l3.2 5.4L15 7.5l7.5 13z'},
  {k:'sup', n:'Aanvoer', key:'7', d:'M12 2.2 21.5 7v10L12 21.8 2.5 17V7zM12 4.6 6 7.6l6 3 6-3zM4.5 9.2v6.6l6.5 3.3v-6.6zM13 12.5v6.6l6.5-3.3V9.2z'},
  {k:'dip', n:'Diplomatie', key:'8', d:'M5 2h10l4.5 4.5V22H5zM7.6 8h8.8v1.4H7.6zM7.6 11h8.8v1.4H7.6zM7.6 14h5.6v1.4H7.6z'},
  {k:'ind', n:'Industrie', key:'9', d:'M2.5 21V10.5l5.5 3.4v-3.4l5.5 3.4V7.6l2.2-2.1h1.8V3h2.8v18z'},
  {k:'zee', n:'Zee', key:'z', d:'M1 14.6h22l-3 4.8H4zM6.6 10.2h9.6v4.4H6.6zM9.4 6.8h4.2v3.4H9.4zM10.9 3.6h1.2v3.2h-1.2z'},
  {k:'air', n:'Lucht', key:'u', strat:1, d:'M12 1.8l1.4 5.8 8.4 4.3v2l-8.4-1.9-.6 6.2 3.1 2.3v1.7L12 21.1l-3.9 1.1v-1.7l3.1-2.3-.6-6.2-8.4 1.9v-2l8.4-4.3z'},
  {k:'inf', n:'Infrastructuur', key:'0', strat:1, d:'M9.6 2h1.8l-1 20H6.8zM12.6 2h1.8l3.2 20h-3.6zM11.2 4h1.6v2.4h-1.6zM11 9h2v3h-2zM10.7 14.6h2.6v3.6h-2.6z'}
];
const TER_COL = {'':'#63824F', h:'#8E8757', m:'#7F7167', d:'#C6AB6C', w:'#4A7F7A'};
const DIP_COL = {me:'#4FAE6C', war:'#C9483A', ally:'#4C8FD6', access:'#4FA8A0', pact:'#8E73C8', truce:'#C9B24A', fear:'#B5803C', neu:'#59646D'};
const DIP_NM = {me:'jij', war:'vijand', ally:'bondgenoot', access:'doorgang', pact:'niet-aanvalsverdrag', truce:'bestand', fear:'vreest je', neu:'neutraal'};
const mapMode = () => (G && UI.mapMode) || 'pol';
const mixHex = (a, b, t) => { const A = hex2rgb(a), B = hex2rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v)*t).toString(16).padStart(2, '0')).join(''); };
// verhouding van land c tot de speler (voor de kaartmodus Diplomatie)
function mapRel(c){
  const me = G.player, st = dipState(c);
  if(st === 'self') return 'me';
  if(st !== 'neutral') return st;
  if(G.truce && truceLeft(me, c) > 0) return 'truce';
  if(((G.ae || {})[c] || 0) >= 30) return 'fear';
  return 'neu';
}
function modeFill(m, p, c){
  const j = JIT[p];
  if(m === 'ter') return shade(TER_COL[TER[p] || ''], j*0.8);
  if(m === 'zee') return shade(mixHex(colorOf(c), '#34362F', 0.7), j*0.4);
  if(m === 'air') return G && G.player ? airFill(p, c, j) : shade(colorOf(c), j);
  if(m === 'inf') return shade(INF_COL[infLv(p)], j*0.5 + (G && c === G.player ? 0.04 : -0.2) + (G && (G.bq || []).some(b => b.p === p && b.k === 'weg') ? 0.18 : 0));
  const me = G.player, occ = P[p].c !== c;
  if(m === 'dip') return shade(DIP_COL[mapRel(c)], j*0.6 + (occ ? -0.14 : 0));
  if(m === 'ind'){
    const n = facN(p), sl = SLOTS[p] || 0;
    const base = n > 0 ? mixHex('#5A4827', '#F5B93F', clamp(Math.sqrt(n/2.5), 0, 1)) : sl > 0 ? '#324988' : '#253665';
    return shade(base, j*0.5 + (c === me ? 0 : -0.22));
  }
  if(m === 'sup'){
    const mine = c === me;
    if(!mine && !atWar(me, c)) return shade('#293B6E', j*0.5);
    if(SUP[p] === 0) return shade(mine ? '#E0792A' : '#8A4424', j*0.5);
    const t = clamp((supCap(p, c) - 3)/15, 0, 1);
    return shade(mixHex(mine ? '#2C5338' : '#5B2B2B', mine ? '#86D692' : '#D98484', t), j*0.4);
  }
  return shade(colorOf(c), j + (occ ? -0.12 : 0));
}
function modeFills(){ let ch = false; for(const p of PIDS){ const f = modeFill(mapMode(), p, ownerNow(p)); if(f !== FILL[p]){ FILL[p] = f; ch = true; } } return ch; }
function setMode(m){
  if(!G || !MODES.some(x => x.k === m && (!x.strat || stratOn()))) return;
  UI.mapMode = m; if(m === 'sup') computeSupply();
  modeFills(); DIRTYP.clear(); baseDirty = true; MM.full = true; MM.msig = ''; renderModes();
}
function legendH(m){
  const sw = (col, t) => '<span class="mleg"><i style="background:' + col + '"></i>' + t + '</span>';
  if(m === 'ter') return sw(TER_COL[''], 'vlak') + sw(TER_COL.h, 'heuvels') + sw(TER_COL.m, 'bergen') + sw(TER_COL.d, 'woestijn') + sw(TER_COL.w, 'moeras');
  if(m === 'sup') return sw('#86D692', 'veel aanvoer') + sw('#2C5338', 'weinig') + sw('#E0792A', 'afgesneden') + sw('#D98484', 'vijand') + '<span class="mleg">getal = divisies</span>';
  if(m === 'dip') return ['me', 'war', 'ally', 'access', 'pact', 'truce', 'fear', 'neu'].map(k => sw(DIP_COL[k], DIP_NM[k])).join('');
  if(m === 'zee') return sw('#7FB060', 'jouw overwicht') + sw('#C25A44', 'vijand sterker') + '<span class="mleg">tik op zee: vloot sturen · landen kan vanaf 50%</span>';
  if(m === 'air') return sw('#9BD06A', 'jouw jagers sterker') + sw('#E2735E', 'vijand sterker') + '<span class="mleg">groen: parachutisten kunnen springen</span>';
  if(m === 'inf') return [5, 4, 3, 2, 1].map(l => sw(INF_COL[l], 'niveau ' + l)).join('') + '';
  if(m === 'ind') return sw('#F5B93F', 'veel fabrieken') + sw('#5A4827', 'weinig') + sw('#324988', 'vrije bouwplek') + '<span class="mleg">getal = fabrieken/plekken</span>';
  return '<span class="mleg"><i class="hat"></i>vijand</span><span class="mleg"><i class="rte"></i>oversteek</span><span class="mleg"><i class="riv"></i>rivier</span>';
}
function renderModes(){
  const el = $('mapmodes'); if(!el) return;
  const m = mapMode();
  el.innerHTML = '<div class="mmrow">' + MODES.filter(x => !x.strat || stratOn()).map(x => '<button class="mmb' + (x.k === m ? ' on' : '') + '" type="button" data-mode="' + x.k + '" title="' + x.n + ' (' + x.key + ')" aria-label="Kaartmodus ' + x.n + '" aria-pressed="' + (x.k === m) + '"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="' + x.d + '"/></svg><kbd>' + x.key + '</kbd></button>').join('')
    + '<button class="mmb mmx" type="button" data-mmopen="1" aria-label="Kaartmodi"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.5 22 8l-10 5.5L2 8zM4.6 11.6 12 15.7l7.4-4.1L22 13l-10 5.5L2 13zM4.6 16.1 12 20.2l7.4-4.1L22 17.5 12 23 2 17.5z"/></svg></button></div>'
    + '<div id="mapleg"><b>' + MODES.find(x => x.k === m).n + '</b>' + legendH(m) + '</div>';
  $('minimap').classList.toggle('off', !!UI.miniOff);
}
// cijfers bij de modus (in de kaartbuffer): aanvoer in divisies, fabrieken/bouwplekken
function drawModeNums(ctx, cam, bw, bh, x0, y0, x1, y1){
  const m = mapMode(); if(!G || (m !== 'ind' && m !== 'sup') || cam.k > 0.95) return;
  const u = REM/16, me = G.player;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.font = '700 ' + (12*u).toFixed(1) + 'px ' + FONT_UI;
  for(const p of PIDS){
    const a = P[p].a; if(a[0] < x0 || a[0] > x1 || a[1] < y0 || a[1] > y1) continue;
    const b = BBOX[p], pw = (b[2] - b[0])/cam.k; if(pw < 36) continue;
    let t;
    if(m === 'ind'){ const n = facN(p), sl = SLOTS[p] || 0; if((!n && !sl) || pw < 52) continue; t = NF.format(Math.round(n*10)/10) + '/' + sl; }
    else { const c = G.ctrl[p]; if(c !== me && !atWar(me, c)) continue; t = SUP[p] === 0 ? '×' : String(Math.floor(supCap(p, c))); }
    const sx = (a[0] - cam.cx)/cam.k + bw/2, sy = (a[1] - cam.cy)/cam.k + bh/2 - 18*u;   // boven de fiches
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(13,19,36,.8)'; ctx.strokeText(t, sx, sy);
    ctx.fillStyle = '#fff'; ctx.fillText(t, sx, sy);
  }
}
/* ---- minimap: hele kaart klein, kader van het beeld, klikken of slepen verplaatst de camera ---- */
const MM = {land:null, w:0, h:0, d:1, sc:1, full:true, dirty:new Set(), g:null, map:null, wv:-1, mode:'', t:0, lay:0, vx:0, vy:0, vk:0, vw:0, b:-1, msig:'', mt:0};
try{ const st = JSON.parse(localStorage.getItem('ve_mapui') || 'null'); UI.miniOff = st ? !st.mini : innerWidth <= 640; }catch(e){ UI.miniOff = innerWidth <= 640; }
function miniCol(p){
  if(mapMode() !== 'pol' || !G) return FILL[p];
  const c = G.ctrl[p], me = G.player;
  if(c === me) return shade(colorOf(c), 0.25);
  if(atWar(me, c)) return mixHex(colorOf(c), '#FF4A40', 0.6);
  return shade(colorOf(c), -0.12);
}
function miniLand(full){
  const small = innerWidth <= 640, sc = Math.min((small ? 128 : 212)/W, (small ? 100 : 150)/H), w = Math.round(W*sc), h = Math.round(H*sc), d = Math.min(devicePixelRatio || 1, 2);
  MM.land ||= document.createElement('canvas');
  if(MM.w !== w || MM.h !== h || MM.d !== d){
    MM.w = w; MM.h = h; MM.d = d; MM.land.width = w*d; MM.land.height = h*d;
    const c = $('mmc'); c.width = w*d; c.height = h*d; c.style.width = w + 'px'; c.style.height = h + 'px'; full = true;
  }
  MM.sc = sc;
  const x = MM.land.getContext('2d'), L = LOD_STEP.length - 1, LP = lodPaths(L);
  x.setTransform(sc*d, 0, 0, sc*d, 0, 0); x.lineJoin = 'round';
  if(full){ x.fillStyle = SEA_COL; x.fillRect(0, 0, W, H); x.fillStyle = LAND_BG; x.fill(LODB[L], 'evenodd'); }
  x.lineWidth = 0.7/sc;
  for(const p of (full ? PIDS : MM.dirty)){ const col = miniCol(p); x.fillStyle = col; x.strokeStyle = col; x.fill(LP[p], 'evenodd'); x.stroke(LP[p]); }
  if(G && CN[G.player]){ const a = P[CN[G.player].cap].a; x.fillStyle = '#fff'; x.strokeStyle = '#0B151D'; x.lineWidth = 1/sc; x.beginPath(); x.arc(a[0], a[1], 2.2/sc, 0, Math.PI*2); x.fill(); x.stroke(); }
  MM.dirty.clear();
}
function drawMini(){
  const c = $('mmc'), x = c.getContext('2d'), sc = MM.sc*MM.d;
  x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(MM.land, 0, 0);
  x.setTransform(sc, 0, 0, sc, 0, 0);
  const mn = 7/MM.sc, vw = Math.max(mn, CW*V.k), vh = Math.max(mn, CH*V.k), rx = V.cx - vw/2, ry = V.cy - vh/2;
  x.fillStyle = 'rgba(255,255,255,.1)'; x.fillRect(rx, ry, vw, vh);
  x.strokeStyle = 'rgba(0,0,0,.7)'; x.lineWidth = 3/MM.sc; x.strokeRect(rx, ry, vw, vh);
  x.strokeStyle = '#F4E3A1'; x.lineWidth = 1.4/MM.sc; x.strokeRect(rx, ry, vw, vh);
}
// de widgets staan rechtsonder, boven alles van de dock dat daar ook staat (op een telefoon is dat de hele balk)
function layoutMapUI(){
  const ui = $('mapui'), dock = $('dock'); let top = innerHeight;
  const left = innerWidth - ui.offsetWidth - 28;
  if(dock) for(const ch of dock.children){ if(ch.hidden) continue; const r = ch.getBoundingClientRect(); if(r.width && r.height && r.right > left && r.top < top) top = r.top; }
  const b = Math.round(Math.max(0, innerHeight - top));
  if(b !== MM.b){ MM.b = b; ui.style.setProperty('--mub', b ? (b + 8) + 'px' : 'calc(.6rem + env(safe-area-inset-bottom, 0px))'); }
  ui.classList.toggle('hid', top < innerHeight*0.45);
}
// één keer per beeld vanuit de hoofdlus: goedkoop, tekent alleen als er iets veranderd is
function mapTick(t){
  const ui = $('mapui'); if(!ui) return;
  const show = !!G && !!DATA && !UI.loading;
  if(ui.hidden === show){ ui.hidden = !show; if(show){ MM.full = true; MM.b = -1; renderModes(); } }
  if(!show) return;
  if(!MM.ro && window.ResizeObserver){   // opnieuw plaatsen als er in de dock iets van maat verandert, niet steeds nameten
    MM.ro = new ResizeObserver(() => { MM.layD = true; }); for(const el of [ui, ...$('dock').children]) MM.ro.observe(el);
  }
  if(MM.layD || t - MM.layT > (MM.ro ? 4000 : 300)){ MM.layD = false; MM.layT = t; layoutMapUI(); }
  if(t - MM.lay > 300){
    MM.lay = t;
    const m = mapMode();
    if(m !== MM.lm){ MM.lm = m; renderModes(); }
    if(m === 'sup' || m === 'dip' || m === 'ind'){   // deze modi hangen af van de spelstand: af en toe verversen
      const sig = Math.floor(G.day) + ':' + CTRLV + ':' + WARV + ':' + DIPV;   // ook bij een verdrag op pauze
      if(sig !== MM.msig && t - MM.mt > 1500){ MM.msig = sig; MM.mt = t; if(m === 'sup') computeSupply(); if(modeFills()){ DIRTYP.clear(); baseDirty = true; MM.full = true; } }
    }
  }
  if(UI.miniOff) return;
  const stale = MM.full || MM.g !== G || MM.map !== MAPNAME || MM.wv !== vijandSig() || !MM.land;
  if((stale || MM.dirty.size) && t - MM.t > (stale ? 200 : 700)){
    MM.t = t; miniLand(stale || MM.dirty.size > 150); MM.full = false; MM.g = G; MM.map = MAPNAME; MM.wv = vijandSig(); MM.vk = 0;
  }
  if(MM.land && (MM.vx !== V.cx || MM.vy !== V.cy || MM.vk !== V.k || MM.vw !== CW)){ MM.vx = V.cx; MM.vy = V.cy; MM.vk = V.k; MM.vw = CW; drawMini(); }
}
(function(){
  const mm = $('minimap'), mc = $('mmc'), modes = $('mapmodes'); if(!mm || !mc || !modes) return;
  let drag = false, mv = 0;
  const go = (e, smooth) => {
    const r = mc.getBoundingClientRect(), x = (e.clientX - r.left)/r.width*W, y = (e.clientY - r.top)/r.height*H;
    if(smooth) tweenView(x, y, V.k);
    else { TW = null; V.cx = x; V.cy = y; clampView(); applyView(); lastWheel = performance.now(); }   // tijdens het slepen niet steeds de hele kaart hertekenen
  };
  mc.addEventListener('pointerdown', e => { drag = true; mv = 0; try{ mc.setPointerCapture(e.pointerId); }catch(_){} e.preventDefault(); });
  mc.addEventListener('pointermove', e => { if(!drag) return; mv += Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0) + 1; if(mv > 4) go(e, false); });
  const up = e => { if(!drag) return; drag = false; if(e.type === 'pointerup'){ if(mv <= 4) go(e, true); else baseDirty = true; } };
  mc.addEventListener('pointerup', up); mc.addEventListener('pointercancel', up);
  mm.addEventListener('click', e => { if(!e.target.closest('#mmtog')) return; UI.miniOff = !UI.miniOff; try{ localStorage.setItem('ve_mapui', JSON.stringify({mini:!UI.miniOff})); }catch(_){} MM.full = true; mm.classList.toggle('off', UI.miniOff); });
  modes.addEventListener('click', e => {
    const b = e.target.closest('button'); if(!b) return;
    if(b.dataset.mmopen){ modes.classList.toggle('open'); return; }
    if(b.dataset.mode){ setMode(b.dataset.mode); modes.classList.toggle('open', b.dataset.mode !== 'pol'); }   // telefoon: legenda blijft staan bij een bijzondere modus
  });
  addEventListener('keydown', e => {
    if(!G || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const tg = e.target; if(tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT' || tg.isContentEditable)) return;
    const m = MODES.find(x => x.key.toLowerCase() === String(e.key).toLowerCase()); if(m) setMode(m.k);
  });
})();
/* ---- bovenlaag: zeeroutes vanaf de selectie, fabrieken en bunkers bij inzoomen, extra regels in de tooltip ---- */
// routes vanaf de geselecteerde plek(ken) lichten goud op, met de naam van de overkant; rood als daar de vijand zit
function drawRouteHi(ctx, locs, hov){
  const geo = routeGeo(), me = G.player, seen = new Set(), labs = [];
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const one = (i, from, soft) => {
    if(geo[i].land) return;
    const g = geo[i], rev = g.b === from, dest = rev ? g.a : g.b, c = G.ctrl[dest], war = c !== me && atWar(me, c);
    const col = soft ? 'rgba(255,255,255,.8)' : c === me ? '#F2C454' : war ? '#F2705A' : '#E0D2AC';
    const A = toScreen(rev ? g.x2 : g.x1, rev ? g.y2 : g.y1), B = toScreen(rev ? g.x1 : g.x2, rev ? g.y1 : g.y2), C = toScreen(g.cx, g.cy);
    if(Math.max(A[0], B[0]) < -40 || Math.min(A[0], B[0]) > CW + 40 || Math.max(A[1], B[1]) < -40 || Math.min(A[1], B[1]) > CH + 40) return;
    ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.quadraticCurveTo(C[0], C[1], B[0], B[1]);
    if(!soft){ ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 5.5; ctx.stroke(); }
    ctx.strokeStyle = col; ctx.lineWidth = soft ? 1.8 : 2.8; ctx.setLineDash(soft ? [2, 5] : [7, 5]); ctx.stroke(); ctx.setLineDash([]);
    if(Math.hypot(B[0] - A[0], B[1] - A[1]) < 22){   // korte zeestraat: ring om het veerteken
      ctx.beginPath(); ctx.arc((A[0] + B[0])/2, (A[1] + B[1])/2, soft ? 10 : 11.5, 0, Math.PI*2); ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = soft ? 3.4 : 4.6; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = soft ? 1.6 : 2.4; ctx.stroke();
    } else for(const E of [A, B]){ ctx.beginPath(); ctx.arc(E[0], E[1], soft ? 3 : E === B ? 5 : 3.6, 0, Math.PI*2); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.lineWidth = 1.2; ctx.stroke(); }
    if(!soft) labs.push({x:B[0], y:B[1], ax:A[0], ay:A[1], t:plek(dest), col:war ? '#FFB0A2' : '#FFE9A8'});
  };
  for(const l of locs) for(const i of (RTOUCH[l] || [])){ if(seen.has(i)) continue; seen.add(i); one(i, l, false); }
  if(hov && !locs.has(hov)) for(const i of (RTOUCH[hov] || [])) if(!seen.has(i)){ seen.add(i); one(i, hov, true); }
  ctx.font = '700 ' + (12.5*REM/16).toFixed(1) + 'px ' + FONT_UI; ctx.textBaseline = 'middle';
  for(const L of labs){
    let dx = L.x - L.ax, dy = L.y - L.ay; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const tw = ctx.measureText(L.t).width;
    const x = clamp(L.x + dx*11 + (dx > 0.35 ? 0 : dx < -0.35 ? -tw : -tw/2), 6, CW - tw - 6), y = L.y + dy*15 + (Math.abs(dx) <= 0.35 ? Math.sign(dy || 1)*3 : 0);
    ctx.textAlign = 'left'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(13,19,36,.9)'; ctx.strokeText(L.t, x, y);
    ctx.fillStyle = L.col; ctx.fillText(L.t, x, y);
  }
  ctx.textAlign = 'center';
}
// ver ingezoomd: bunkers als klein teken boven de provincienaam (fabrieken staan in de industriemodus: overal een getal is te druk)
function drawProvIcons(ctx){
  if(!G || V.k > 0.42 || o3on() && kz(V.k) < O3BK) return;   // met 3D-gebouwen staat de bunker dichtbij zelf op de kaart
  const u = REM/16, k = V.k, x0 = V.cx - CW/2*k, x1 = V.cx + CW/2*k, y0 = V.cy - CH/2*k, y1 = V.cy + CH/2*k;
  ctx.font = '700 ' + (10.5*u).toFixed(1) + 'px ' + FONT_UI; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  for(const p of PIDS){
    const a = P[p].a; if(a[0] < x0 || a[0] > x1 || a[1] < y0 || a[1] > y1) continue;
    const f = 0, b = (G.forts && G.forts[p]) || 0; if(!b) continue;
    const bb = BBOX[p]; if((bb[2] - bb[0])/k < 44) continue;
    const parts = []; if(f) parts.push(['fab', NF.format(f)]); if(b) parts.push(['bunker', String(b)]);
    let w = 0; for(const q of parts){ q[2] = ctx.measureText(q[1]).width; w += 11*u + 2*u + q[2] + 6*u; } w -= 6*u;
    let x = (a[0] - V.cx)/k + CW/2 - w/2; const y = (a[1] - V.cy)/k + CH/2 - 33*u;
    rrect(ctx, x - 4*u, y - 7.5*u, w + 8*u, 15*u, 7.5*u); ctx.fillStyle = 'rgba(16,24,44,.62)'; ctx.fill();
    for(const q of parts){ drawSil(ctx, q[0], x + 5.5*u, y, 11*u, '#16203B', q[0] === 'fab' ? '#F0C46A' : '#B9D6E6'); ctx.fillStyle = '#fff'; ctx.fillText(q[1], x + 13*u, y + 0.5); x += 11*u + 2*u + q[2] + 6*u; }
  }
  ctx.textAlign = 'center';
}
// tooltip: waar je vanuit deze provincie kunt oversteken, en wat de kaartmodus hier laat zien
function tipExtra(p){
  let h = '';
  const geo = RTOUCH[p] ? routeGeo() : null, rs = geo && RTOUCH[p].filter(i => !geo[i].land);
  if(rs && rs.length){
    const nm = rs.map(i => { const r = ROUTES[i], d = r[0] === p ? r[1] : r[0], war = G && G.ctrl[d] !== G.player && atWar(G.player, G.ctrl[d]); return (war ? '<i class="warc">' : '<i>') + esc(plek(d)) + '</i>'; });
    h += '<div class="tipx"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="' + SIL.mar.p + '"/></svg><span>Oversteek naar: ' + nm.slice(0, 5).join(', ') + (nm.length > 5 ? ' +' + (nm.length - 5) : '') + '</span></div>';
  }
  if(!G) return h;
  const m = mapMode(), c = G.ctrl[p];
  if(m === 'sup' && (c === G.player || atWar(G.player, c))) h += '<div class="tipx"><span>Aanvoer: ' + (SUP[p] === 0 ? '<i class="warc">afgesneden</i>' : 'genoeg voor <i>' + Math.floor(supCap(p, c)) + '</i> divisies') + '</span></div>';
  else if(m === 'ind') h += '<div class="tipx"><span>Fabrieken: <i>' + NF.format(Math.round(facN(p)*10)/10) + '</i> op ' + (SLOTS[p] || 0) + ' bouwplekken</span></div>';
  else if(m === 'dip' && c !== G.player) h += '<div class="tipx"><span>' + esc(cname(c)) + ': <i>' + DIP_NM[mapRel(c)] + '</i></span></div>';
  return h;
}
