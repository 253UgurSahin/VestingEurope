'use strict';
/* ================= kaart opbouwen (canvas) ================= */
// De kaart wordt één keer naar een buffer getekend; schuiven en zoomen gaan via een CSS-transform (GPU). Een nieuwe buffer
// wordt in stukken op de achtergrond opgebouwd (baseJob), één stuk per beeld, en pas gewisseld als hij klaar is: slepen en
// zoomen hoeven er dus nooit op te wachten. Wat even buiten de buffer valt, toont het overzicht (#und): de hele kaart, minder scherp.
// Lagen van onder naar boven: overzicht, kaartbuffer, tekenlaag (pijlen, routes), #gl met de 3D-figuren, #top met de plaatjes erboven (09d-figuren.js), effecten, en #over dat alleen de invoer opvangt.
const stage = $('stage'), overC = $('over'), undC = $('und'), drwC = $('drw');
let baseC = $('base'), baseB = $('base2');
let bctx = baseC.getContext('2d', {alpha:false}), bctxB = baseB.getContext('2d', {alpha:false});
const octx = drwC.getContext('2d'), uctx = undC.getContext('2d', {alpha:false});
const hitCtx = document.createElement('canvas').getContext('2d');
const SEA_COL = '#2A3A3C', LAND_BG = '#4A4A3E';
const FONT_UI = "'Oswald','Arial Narrow','Roboto Condensed',sans-serif";
let PATH = {}, BBOX = {}, FILL = {}, BACK = null, OUTL = null, LABELS = [], WARSET = new Set();
let mapDirty = true, baseDirty = true, overDirty = true, labelsDirty = false, CVL = 0;
const DIRTYP = new Set();
const BASE_MS = isTouch ? 900 : 350;
function bboxOf(d){
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  const re = /(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g; let m;
  while((m = re.exec(d))){ const x = +m[1], y = +m[2]; if(x < x0) x0 = x; if(x > x1) x1 = x; if(y < y0) y0 = y; if(y > y1) y1 = y; }
  return [x0, y0, x1, y1];
}
// Kaartpaden: 'M x y l dx dy ... z' (compact). Per zoomniveau een vereenvoudigde versie (LOD).
const LOD_STEP = [0, 0.6, 1.5, 3.5, 8];
let RINGS = {}, LODP = [], LODB = [], LODO = [], LODALL = [], BACKR = null, OUTLR = null;
function parseRings(d){
  const rings = []; const re = /[Mlz]|-?\d*\.?\d+/g; let m, cur = null, x = 0, y = 0, mode = '', buf = [];
  while((m = re.exec(d))){
    const t = m[0];
    if(t === 'M'){ mode = 'M'; buf = []; continue; }
    if(t === 'l'){ mode = 'l'; continue; }
    if(t === 'z'){ if(cur && cur.length >= 6) rings.push(new Float32Array(cur)); cur = null; continue; }
    buf.push(+t);
    if(buf.length === 2){
      if(mode === 'M'){ x = buf[0]; y = buf[1]; cur = [x, y]; }
      else { x += buf[0]; y += buf[1]; cur.push(x, y); }
      buf = [];
    }
  }
  return rings;
}
function simplified(rings, step){
  const p = new Path2D();
  for(const r of rings){
    let lx = r[0], ly = r[1], n = 1;
    const pts = [lx, ly];
    for(let i = 2; i < r.length; i += 2){
      const x = r[i], y = r[i+1];
      if(Math.abs(x - lx) + Math.abs(y - ly) < step) continue;
      pts.push(x, y); lx = x; ly = y; n++;
    }
    if(n < 3) continue;
    p.moveTo(pts[0], pts[1]);
    for(let i = 2; i < pts.length; i += 2) p.lineTo(pts[i], pts[i+1]);
    p.closePath();
  }
  return p;
}
// landsgrenzen in korte stukjes, elk met een eigen kader: bij het bijwerken van één provincie
// tekenen we alleen de stukjes in de buurt, niet de hele wereldgrens (Canada alleen is al 65.000 punten)
let OCH = [], HDCH = {};
function chunksOf(rings, step, sc, open){   // open = losse lijnen: niet sluiten, en het laatste punt blijft altijd staan
  const out = [], f = sc || 1;
  for(const r of rings){
    let lx = r[0], ly = r[1]; const pts = [lx*f, ly*f], eind = open ? r.length - 2 : -1;
    for(let i = 2; i < r.length; i += 2){ const x = r[i], y = r[i+1]; if(step && i !== eind && Math.abs(x - lx) + Math.abs(y - ly) < step) continue; pts.push(x*f, y*f); lx = x; ly = y; }
    if(!open) pts.push(pts[0], pts[1]);
    for(let s0 = 0; s0 < pts.length - 2; s0 += 96){
      const e = Math.min(pts.length, s0 + 98), p = new Path2D(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for(let i = s0; i < e; i += 2){ const x = pts[i], y = pts[i+1]; if(i === s0) p.moveTo(x, y); else p.lineTo(x, y); if(x < x0) x0 = x; if(x > x1) x1 = x; if(y < y0) y0 = y; if(y > y1) y1 = y; }
      out.push({b:[x0, y0, x1, y1], p});
    }
  }
  return out;
}
function strokeChunks(ctx, list, x0, y0, x1, y1){ for(const ch of list){ const b = ch.b; if(b[2] < x0 || b[0] > x1 || b[3] < y0 || b[1] > y1) continue; ctx.stroke(ch.p); } }
function outlineNear(ctx, x0, y0, x1, y1, hd, lvl){
  if(hd){
    for(const c in HD.o){
      const ob = HD.o[c][1]; if(ob[2] < x0 || ob[0] > x1 || ob[3] < y0 || ob[1] > y1) continue;
      strokeChunks(ctx, HDCH[c] ||= chunksOf(parseRings(HD.o[c][0]), 0, HD.g), x0, y0, x1, y1);
    }
  } else { const l = Math.max(0, lvl ?? CVL); strokeChunks(ctx, OCH[l] ||= chunksOf(OUTLR, l ? LOD_STEP[l] : 0), x0, y0, x1, y1); }
}
/* ---- dunne lijnen: de grenzen tussen provincies van één land ----
   Lijnen zijn het duurste van de kaart. Wie van elke provincie de hele omtrek trekt, tekent elke grens dubbel, en de kust en de landsgrens
   voor niets: daar komt de dikke lijn overheen. Hier staat elke grens één keer, in stukjes met een eigen kader. DUN[l] per zoomniveau, DUNHD scherp. */
let DUN = [], DUNA = [], DUNB = null, DUNHD = null;
function* dunneLijnen(ringen, uit){   // ringen(p) = de omtrek van p; uit = reeksen x,y. Na elke provincie een pauze, dan kan het laden in kleine porties
  const land = {}, K = 1 << 21; for(const p of PIDS) (land[P[p].c] ||= []).push(p);
  for(const c in land){
    if(land[c].length < 2) continue;
    const nr = new Map(), tel = new Map(), L = [];   // nr = volgnummer van een hoekpunt; tel = hoe vaak een lijnstuk voorkomt: twee keer is een binnengrens
    const stuk = (v, i) => { const a = v[i], b = v[i + 1 < v.length ? i + 1 : 0]; return a < b ? a*K + b : b*K + a; };
    for(const p of land[c]){
      for(const r of ringen(p)){
        const n = r.length >> 1, v = new Int32Array(n);
        for(let i = 0; i < n; i++){ const k = Math.round(r[2*i]*10)*1e6 + Math.round(r[2*i + 1]*10); let x = nr.get(k); if(x === undefined) nr.set(k, x = nr.size); v[i] = x; }
        for(let i = 0; i < n; i++){ const k = stuk(v, i); tel.set(k, (tel.get(k) || 0) + 1); }
        L.push([r, v]);
      }
      yield;
    }
    for(const [r, v] of L){
      const n = v.length, in2 = i => tel.get(stuk(v, i)) > 1; let st = 0, cur = null; while(st < n && !(in2(st) && !in2((st || n) - 1))) st++;
      for(let j = 0; j < n; j++){
        const i = (st + j) % n, k = stuk(v, i), q = (i + 1) % n;
        if(tel.get(k) > 1){ (cur ||= [r[2*i], r[2*i + 1]]).push(r[2*q], r[2*q + 1]); tel.set(k, 0); } else if(cur){ uit.push(cur); cur = null; }
      }
      if(cur) uit.push(cur);
      yield;
    }
  }
}
// een klus in porties van zo'n 6 ms, tussen de beelden door; stopt als er intussen een andere kaart is
function inPorties(g, nog, klaar){ const st = () => { if(!nog()) return; const t = performance.now(); let r; do r = g.next(); while(!r.done && performance.now() - t < 6); if(r.done) klaar(); else setTimeout(st, 30); }; setTimeout(st, 30); }
function dunBouw(hd){   // hd = de scherpe kaart (anders de gewone, waar de andere zoomniveaus van worden afgeleid)
  const uit = [], st = [], d = DATA, h = HD;
  const werk = function*(){ yield* dunneLijnen(hd ? p => parseRings(h.p[p] || '') : p => RINGS[p], uit); if(hd) for(let i = 0; i < uit.length; i += 50){ st.push(...chunksOf(uit.slice(i, i + 50), 0, h.g, true)); yield; } };
  inPorties(werk(), () => DATA === d && (!hd || HD === h), () => { if(hd) DUNHD = st; else DUNB = uit; });
}
function dunNear(ctx, x0, y0, x1, y1, hd, lv, px, alles){   // geeft false als de lijnen nog niet klaar zijn: dan de omtrekken, zoals vroeger
  const raw = hd ? DUNHD : DUNB; if(!raw) return false;
  ctx.strokeStyle = 'rgba(20,18,8,' + (px < 0.8 ? .54 : .32) + ')'; ctx.lineWidth = (hd ? 0.9 : 0.6)*px;
  if(hd){ strokeChunks(ctx, DUNHD, x0, y0, x1, y1); return true; }
  const l = Math.max(0, lv), L = DUN[l] ||= chunksOf(DUNB, l ? LOD_STEP[l] : 0, 1, true);
  if(!alles) strokeChunks(ctx, L, x0, y0, x1, y1); else { if(!DUNA[l]){ DUNA[l] = new Path2D(); for(const c of L) DUNA[l].addPath(c.p); } ctx.stroke(DUNA[l]); }
  return true;
}
function lodLevel(k){ let l = 0; for(let i = 1; i < LOD_STEP.length; i++) if(LOD_STEP[i] <= 0.8*k) l = i; return l; }
function lodPaths(l){
  if(LODP[l]) return LODP[l];
  if(l === 0){ LODP[0] = PATH; return PATH; }
  const o = {};
  for(const p of PIDS) o[p] = simplified(RINGS[p], LOD_STEP[l]);
  LODB[l] = simplified(BACKR, LOD_STEP[l]); LODO[l] = simplified(OUTLR, LOD_STEP[l]);
  return LODP[l] = o;
}
function lodAll(l){
  if(LODALL[l]) return LODALL[l];
  const paths = lodPaths(l), all = new Path2D();
  for(const p of PIDS) all.addPath(paths[p]);
  return LODALL[l] = all;
}
function buildMap(){
  PATH = {}; BBOX = {}; FILL = {}; RINGS = {}; LODP = []; LODB = []; LODO = []; LODALL = []; OCH = []; RIVG = null; RGEO = null; LBORD = null; DUN = []; DUNA = []; DUNB = DUNHD = null;
  for(const p of PIDS){ PATH[p] = new Path2D(P[p].d); BBOX[p] = P[p].b || bboxOf(P[p].d); RINGS[p] = parseRings(P[p].d); }
  BACK = new Path2D(DATA.backdrop); OUTL = new Path2D(DATA.outline);
  BACKR = parseRings(DATA.backdrop); OUTLR = parseRings(DATA.outline);
  LODB[0] = BACK; LODO[0] = OUTL;
  for(let l = 1; l < LOD_STEP.length; l++){ lodPaths(l); lodAll(l); }
  dunBouw(false); mapDirty = true; baseDirty = true; overDirty = true;
}
// ligt een provincie in het stuk kaart dat nu in de buffer staat?
function inBuf(p){
  const b = BBOX[p], bw = baseC.width / Q, bh = baseC.height / Q;
  const x0 = CV.cx - bw/2*CV.k, x1 = CV.cx + bw/2*CV.k, y0 = CV.cy - bh/2*CV.k, y1 = CV.cy + bh/2*CV.k;
  return !(b[2] < x0 || b[0] > x1 || b[3] < y0 || b[1] > y1);
}
let POLSTALE = true;
function setFill(p){
  const c = ownerNow(p);
  const occ = P[p].c !== c && !(G && G.year === 1939 && annexedIn(1939)[P[p].c]) && !(!G && UI.year === 1939);
  const m = mapMode();
  FILL[p] = m !== 'pol' ? modeFill(m, p, c) : shade(colorOf(c), JIT[p] + (occ ? -0.12 : 0));
  MM.dirty.add(p); UND.dirty.add(p); if(JOB) JOB.dirty.add(p);
  if(G && CV){ if(inBuf(p)){ DIRTYP.add(p); labelsDirty = true; } } else mapDirty = true;
}
function setCtrl(p, c){
  const prev = G.ctrl[p];
  if(prev === c) return;
  G.ctrl[p] = c; CTRLV++; POLSTALE = true; (G.hold ||= {})[p] = G.day; if(c === G.player && P[p].c !== c) integNeed(p);
  if(!ownDirty){ const a = OWN[prev]; if(a){ const i = a.indexOf(p); if(i >= 0) a.splice(i, 1); } (OWN[c] ||= []).push(p); NBDAY = -1; }
  setFill(p);
}
function allFills(){ for(const p of PIDS) setFill(p); baseDirty = true; ownDirty = true; }
// het midden van het grootste deel van een land: een kolonie ver weg trekt de naam niet mee de zee in (Frans-Guyana, Hawaï). a = de optelling van computePolitical
const NMID = {};   // per land bewaard: alleen wie provincies wint of verliest wordt opnieuw uitgerekend
function naamMidden(c, a){
  const m = [a.x/a.w, a.y/a.w], o = NMID[c]; if(a.ps.length < 3) return m; if(o && o[0] === a.x && o[1] === a.y) return o[2];
  const med = L => { L.sort((q, r) => q[0] - r[0]); let t = 0, n = 0; for(const q of L) t += q[1]; for(const q of L) if((n += q[1]) >= t/2) return q[0]; }, Q = a.ps.map(p => [P[p].a[0], P[p].a[1], Math.sqrt(P[p].ar || 1)]);
  const mx = med(Q.map(q => [q[0], q[2]])), my = med(Q.map(q => [q[1], q[2]])), D = Q.map(q => Math.hypot(q[0] - mx, q[1] - my)), r = 3*med(Q.map((q, i) => [D[i], q[2]])); let x = 0, y = 0, w = 0;
  Q.forEach((q, i) => { if(D[i] <= r){ x += q[0]*q[2]; y += q[1]*q[2]; w += q[2]; } }); NMID[c] = [a.x, a.y, w ? [x/w, y/w] : m]; return NMID[c][2];
}
function computePolitical(){
  WARSET = new Set();
  if(G) for(const p of PIDS){ const c = G.ctrl[p]; if(c !== G.player && atWar(G.player, c)) WARSET.add(p); }
  const acc = {};
  for(const p of PIDS){
    const c = ownerNow(p);
    const w = Math.sqrt(P[p].ar || 1);
    const a = acc[c] ||= {x:0, y:0, w:0, ar:0, ps:[]};
    a.x += P[p].a[0]*w; a.y += P[p].a[1]*w; a.w += w; a.ar += P[p].ar || 0; a.ps.push(p);
  }
  LABELS = [];
  const kf = MAPNAME === 'world' ? 0.075 : 0.085, minFs = MAPNAME === 'world' ? 2.6 : 5.5;
  for(const c in acc){
    const a = acc[c], [cx, cy] = naamMidden(c, a);
    let best = a.ps[0], bd = Infinity;
    for(const p of a.ps){ const d = (P[p].a[0]-cx)**2 + (P[p].a[1]-cy)**2; if(d < bd){ bd = d; best = p; } }
    const inside = bd < (131/KM)**2;   // 131 km
    LABELS.push({c, x: inside ? cx : P[best].a[0], y: inside ? cy : P[best].a[1], fs: Math.min(30, Math.sqrt(a.ar)*kf), min: minFs, t: cname(c).toUpperCase()});
  }
  mapDirty = false; POLSTALE = false;
}
/* terreinpatronen (vaste schermgrootte): bergen = driehoekjes, heuvels = boogjes, woestijn = puntjes, moeras = streepjes */
let TPAT = null;
function terrainPatterns(){
  const mk = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.lineJoin = 'round'; x.lineCap = 'round'; draw(x); return bctx.createPattern(c, 'repeat'); };
  // bergtop met schaduwkant: rechts donker, links een lichte rand (licht komt van linksboven)
  const peak = (x, cx, by, w, h) => {
    x.fillStyle = 'rgba(0,0,0,.25)'; x.beginPath(); x.moveTo(cx, by - h); x.lineTo(cx + w/2, by); x.lineTo(cx - w*0.12, by); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(0,0,0,.42)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(cx - w/2, by); x.lineTo(cx, by - h); x.lineTo(cx + w/2, by); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,.24)'; x.lineWidth = 1; x.beginPath(); x.moveTo(cx - w/2 + 1.4, by - 0.6); x.lineTo(cx - 0.7, by - h + 1.8); x.stroke();
  };
  return {
    m: mk(30, 24, x => { peak(x, 8, 12, 12.5, 8.5); peak(x, 22.5, 23, 11, 7.5); }),
    h: mk(26, 20, x => { for(const [cx, cy] of [[7, 9.5], [20, 19]]){ x.strokeStyle = 'rgba(255,255,255,.15)'; x.lineWidth = 1; x.beginPath(); x.arc(cx, cy + 1.3, 4.6, Math.PI*1.12, Math.PI*1.62); x.stroke(); x.strokeStyle = 'rgba(0,0,0,.3)'; x.lineWidth = 1.25; x.beginPath(); x.arc(cx, cy, 4.6, Math.PI*1.06, Math.PI*1.94); x.stroke(); } }),
    d: mk(18, 18, x => { x.fillStyle = 'rgba(0,0,0,.24)'; for(const [a, b] of [[3, 4], [11, 2], [7, 10], [15, 12], [2, 15], [11, 16]]) x.fillRect(a, b, 1.5, 1.5); x.fillStyle = 'rgba(255,236,170,.22)'; for(const [a, b] of [[7, 5], [14, 7], [4, 11], [9, 14]]) x.fillRect(a, b, 1.3, 1.3); }),
    w: mk(22, 14, x => { x.strokeStyle = 'rgba(20,70,95,.55)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(2, 5); x.lineTo(9, 5); x.moveTo(12, 12); x.lineTo(20, 12); x.stroke(); x.strokeStyle = 'rgba(0,0,0,.3)'; x.lineWidth = 1; x.beginPath(); x.moveTo(4, 5); x.lineTo(4, 2); x.moveTo(6.5, 5); x.lineTo(6.5, 1.5); x.moveTo(15, 12); x.lineTo(15, 9); x.moveTo(17.5, 12); x.lineTo(17.5, 8.5); x.stroke(); })
  };
}
let TPAT_S = 0;
function terrainScale(s){
  TPAT ||= terrainPatterns();
  if(TPAT_S === s) return; TPAT_S = s;
  const m = new DOMMatrix().scale(Q/s);
  for(const k in TPAT) if(TPAT[k].setTransform) TPAT[k].setTransform(m);
}
function fillTerrain(ctx, p, path){
  const t = TER[p]; if(!t) return;
  ctx.fillStyle = TPAT[t]; ctx.fill(path, 'evenodd');
}
let HATCH = null, OWNPAT = null, HATCHCB = false;
function ownPattern(){
  const c = document.createElement('canvas'); c.width = c.height = 10;
  const x = c.getContext('2d'); x.fillStyle = 'rgba(255,255,255,.45)'; x.beginPath(); x.arc(5, 5, 1.6, 0, Math.PI*2); x.fill();
  return bctx.createPattern(c, 'repeat');
}
function hatchPattern(){
  const c = document.createElement('canvas'); c.width = c.height = 9;
  const x = c.getContext('2d');
  HATCHCB = SET.cb;
  const lines = () => { x.beginPath(); x.moveTo(-1, 10); x.lineTo(10, -1); x.moveTo(-2, 2); x.lineTo(2, -2); x.moveTo(7, 11); x.lineTo(11, 7); x.stroke(); };
  if(!SET.cb){ x.strokeStyle = 'rgba(30,6,3,.34)'; x.lineWidth = 4.4; lines(); }   // donkere rand: de arcering blijft zichtbaar op rode en roze landen
  x.strokeStyle = SET.cb ? 'rgba(0,0,0,.85)' : 'rgba(224,78,54,.72)'; x.lineWidth = 2.5; lines();
  return bctx.createPattern(c, 'repeat');
}

/* ---- buffers en resolutie ---- */
const OS = 0.15;                     // extra rand rond het scherm in de buffer
// is de grafische kaart net vastgelopen, dan drie dagen lang kleinere tekenvlakken (0 = gewoon, 1 = kleiner, 2 = klein). Zie hstTeken in 16-hoofdlus.js
let HSTKW = (() => { try{ const q = JSON.parse(localStorage.getItem('ve_gpu') || '{}'); return q.kw && Date.now() - q.t < 2592e5 ? q.kw : 0; }catch(e){ return 0; } })();
let Q = 1, Q2 = 1, CW = 0, CH = 0, CV = null, lastBase = 0, lastWheel = 0, BW = 0, BH = 0, BDPR = 0;
function sizeCanvases(){
  CW = stage.clientWidth || innerWidth; CH = stage.clientHeight || innerHeight;
  const dpr = Math.min(devicePixelRatio || 1, 3);
  Q2 = clamp(Math.sqrt(6e6*[1, .6, .4][HSTKW] / (CW*CH)), 0.85, Math.min(dpr, isTouch ? 2 : 3));     // de bovenlaag (wordt steeds opnieuw getekend)
  drwC.width = Math.round(CW*Q2); drwC.height = Math.round(CH*Q2); fgMaat();
  overDirty = true;
  // past het scherm nog in de buffer (adresbalk van een telefoon schuift weg, zijpaneel open)? Dan blijft de tekening staan.
  if(CV && dpr === BDPR && CW*1.06 <= BW && CH*1.06 <= BH && CW > BW*0.55 && CH > BH*0.55){ placeBase(); baseDirty = true; return; }
  BDPR = dpr; BW = Math.round(CW*(1 + 2*OS)); BH = Math.round(CH*(1 + 2*OS));
  Q = clamp(Math.sqrt((isTouch ? 9e6 : 16e6)*[1, .6, .35][HSTKW] / (BW*BH)), 0.75, dpr);       // pixelbudget voor de kaartbuffer
  for(const c of [baseC, baseB]){ c.width = Math.round(BW*Q); c.height = Math.round(BH*Q); c.style.width = BW + 'px'; c.style.height = BH + 'px'; }
  placeBase(); JOB = null; baseDirty = true;
  if(DATA && CV) renderBase();   // meteen tekenen: een lege buffer zou één beeld zwart zijn
}
function placeBase(){ for(const c of [baseC, baseB]){ c.style.left = Math.round((CW - BW)/2) + 'px'; c.style.top = Math.round((CH - BH)/2) + 'px'; } }

/* ---- wat verandert er op de kaart zonder dat een provincie van eigenaar wisselt? ----
   De arcering (met wie ben jij in oorlog) en de gebouwen. Verdragen en oorlogen tussen anderen zie je er niet op: daar tekenen we dus niets voor. */
let VSIG = {w:-1, g:null, s:''}, GEB = null, GEBT = 0;
const vijandSig = () => { if(VSIG.w !== WARV || VSIG.g !== G) VSIG = {w:WARV, g:G, s:G ? enemiesOf(G.player).slice().sort().join() : ''}; return VSIG.s; };
const gebCode = p => (G.fac[p] >= 2.5 ? 1 : 0) + (G.forts && G.forts[p] || 0)*32 + (G.bld && G.bld[p] ? (G.bld[p].rad ? 2 : 0) + (G.bld[p].veld ? 4 : 0) : 0);   // welke gebouwen staan er? (zie objDrawBase)
const gebAlles = () => { GEB = G ? PIDS.map(gebCode) : null; };
function gebKijk(t){   // staat er een bunker, fabriek of vliegveld bij, of is er een weg? Dan alleen dat stukje kaart, met de buren als het gebouw over de grens steekt
  if(!GEB || !G || SET.easy || CV.k >= 0.5 || t - GEBT < 1000 || !o3on()) return; GEBT = t; const R = o3bld(CV.k)*1.2*CV.k;
  PIDS.forEach((p, i) => {
    const g = gebCode(p); if(g === GEB[i]) return; GEB[i] = g; if(!inBuf(p)) return; DIRTYP.add(p);
    const [x, y] = P[p].a, b = BBOX[p]; if(b[0] > x - R || b[2] < x + R || b[1] > y - R || b[3] < y + R) for(const q of ADJ[p]){ const c = BBOX[q]; if(c[2] > x - R && c[0] < x + R && c[3] > y - R && c[1] < y + R) DIRTYP.add(q); }
  });
}

/* ---- de kaartbuffer: een tekenklus (J) met een eigen camera ----
   J.step() doet telkens één stuk: eerst de kustgloed, dan het land in tegels, als laatste de namen, zeeroutes en gebouwen. */
let JOB = null, TILEPX = 8e5;   // TILEPX: beeldpunten per tegel; past zich aan de snelheid van het apparaat aan
function baseJob(cam, ctx, tiles){
  if(mapDirty || POLSTALE) computePolitical();
  const cv = ctx.canvas, bw = cv.width / Q, bh = cv.height / Q, k = cam.k, s = Q / k;
  const J = {cam:{cx:cam.cx, cy:cam.cy, k}, ctx, cv, bw, bh, s, tx:bw/2*Q - cam.cx*s, ty:bh/2*Q - cam.cy*s, i:0, dirty:new Set(), g:G, vij:vijandSig(),
    vx0:cam.cx - bw/2*k, vx1:cam.cx + bw/2*k, vy0:cam.cy - bh/2*k, vy1:cam.cy + bh/2*k, tiles:[]};
  // ingezoomd (en niet te veel kaart in beeld): scherpe data; anders vereenvoudigde versie per zoomniveau
  J.hd = !!HD && k < 0.8 && (J.vx1 - J.vx0)*(J.vy1 - J.vy0) < 1.4e6;
  J.lv = J.hd ? 0 : Math.min(LOD_STEP.length - 1, lodLevel(k)); J.LP = lodPaths(J.lv);
  J.vis = PIDS.filter(p => { const b = BBOX[p]; return !(b[2] < J.vx0 || b[0] > J.vx1 || b[3] < J.vy0 || b[1] > J.vy1); });
  J.lf = lsDeel(k);   // ingezoomd: hoeveel van het echte landschap zie je? (07b-landschap.js)
  const n = Math.max(1, tiles), nx = Math.max(1, Math.round(Math.sqrt(n * cv.width / cv.height))), ny = Math.max(1, Math.round(n / nx));
  // tegels op hele beeldpunten, van binnen naar buiten: wat je ziet komt eerst
  for(let j = 0; j < ny; j++) for(let i = 0; i < nx; i++){ const x0 = Math.round(cv.width*i/nx), y0 = Math.round(cv.height*j/ny); J.tiles.push([x0, y0, Math.round(cv.width*(i + 1)/nx) - x0, Math.round(cv.height*(j + 1)/ny) - y0]); }
  baseDirty = false; labelsDirty = false; lastBase = performance.now();
  return J;
}
// één stuk van de klus; geeft true terug als de buffer klaar is
function jobStep(J){
  const ctx = J.ctx, k = J.cam.k;
  if(J.i === 0){ coastGlow(J.vis, J.s, J.tx, J.ty, k, J.cv); if(J.lf){ J.nog = lsNodig(J); if(!J.nog || J.meteen && J.nog.length){ if(J.nog) J.later = true; J.lf = 0; J.nog = null; } else lsGloed(J); } J.i++; return false; }
  if(J.nog && J.nog.length){ if(!lsMaak(J)){ J.lf = 0; J.nog = null; } return false; }
  if(J.i <= J.tiles.length){ const t = J.tiles[J.i - 1]; drawLand(J, t, J.tiles.length > 1); J.i++; return false; }
  // namen (schermruimte), daaroverheen de zeeroutes (kaartruimte), dan steden en namen die de veertekens vrijlaten
  const mode = UI.mapMode || 'pol';
  ctx.setTransform(Q, 0, 0, Q, 0, 0);
  const taken = drawLabels(ctx, J.cam, J.bw, J.bh);
  ctx.setTransform(J.s, 0, 0, J.s, J.tx, J.ty);
  drawRoutes(ctx, J.vx0, J.vy0, J.vx1, J.vy1, k, true);
  ctx.setTransform(Q, 0, 0, Q, 0, 0);
  gebAlles(); drawObjects(ctx, J.cam, J.bw, J.bh, J.vx0, J.vy0, J.vx1, J.vy1);
  if(mode === 'sup' || mode === 'ind') drawModeNums(ctx, J.cam, J.bw, J.bh, J.vx0, J.vy0, J.vx1, J.vy1); else drawCities(ctx, J.cam, J.bw, J.bh, J.vx0, J.vy0, J.vx1, J.vy1, taken);
  return true;
}
// zee, kust, land, terrein en grenzen van één tegel [x, y, w, h] in beeldpunten van de buffer
function drawLand(J, t, clip){
  const ctx = J.ctx, s = J.s, px = J.cam.k, hd = J.hd, lv = J.lv, mode = UI.mapMode || 'pol';
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if(clip){ ctx.beginPath(); ctx.rect(t[0], t[1], t[2], t[3]); ctx.clip(); }
  const pad = 8*px, x0 = (t[0] - J.tx)/s - pad, x1 = (t[0] + t[2] - J.tx)/s + pad, y0 = (t[1] - J.ty)/s - pad, y1 = (t[1] + t[3] - J.ty)/s + pad;
  drawSea(ctx, s, J.tx, J.ty, t);
  drawSeaZones(ctx);   // Klassiek en Commandant: zeegebieden als vlakken
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'low';
  ctx.globalAlpha = 0.62; ctx.drawImage(GLOWC3, 0, 0, GLOWC3.width, GLOWC3.height, 0, 0, GLOWC3.width*GLOWF, GLOWC3.height*GLOWF); ctx.globalAlpha = 1;
  ctx.setTransform(s, 0, 0, s, J.tx, J.ty);
  ctx.lineJoin = 'miter'; ctx.miterLimit = 2;
  ctx.fillStyle = LAND_BG; ctx.fill(LODB[lv], 'evenodd');
  ctx.strokeStyle = 'rgba(14,14,8,.6)'; ctx.lineWidth = 0.8*px; ctx.stroke(LODB[lv]);
  // lichte branding langs de kust: het land ligt als een puzzelstuk op de zee
  // (omtrek per land in stukken: goedkoper dan elke provincie; wat over land valt verdwijnt onder de vulkleuren)
  ctx.lineJoin = 'bevel'; ctx.strokeStyle = 'rgba(225,215,175,.28)'; ctx.lineWidth = 3*px;
  outlineNear(ctx, x0, y0, x1, y1, hd, Math.max(lv, lodFor(2.5*px)));
  ctx.lineJoin = 'miter';
  const vis = clip ? J.vis.filter(p => { const b = BBOX[p]; return !(b[2] < x0 || b[0] > x1 || b[3] < y0 || b[1] > y1); }) : J.vis, vp = vis.map(p => hd ? hdPath(p) : J.LP[p]);
  if(J.lf) lsLand(J, ctx, t, vis, vp); else {
  for(let i = 0; i < vis.length; i++){ ctx.fillStyle = FILL[vis[i]]; ctx.fill(vp[i], 'evenodd'); }
  if(px < 1.4 && !(SET.easy && G)){ terrainScale(s); for(let i = 0; i < vis.length; i++) fillTerrain(ctx, vis[i], vp[i]); }   // eenvoudige stand: effen kleuren, rustiger beeld
  if(G && SET.cb){   // eigen land: stippen, zodat je het zonder kleur herkent
    OWNPAT ||= ownPattern(); if(OWNPAT.setTransform) OWNPAT.setTransform(new DOMMatrix().scale(Q/s));
    ctx.fillStyle = OWNPAT; const me0 = G.player;
    for(let i = 0; i < vis.length; i++) if(G.ctrl[vis[i]] === me0) ctx.fill(vp[i], 'evenodd');
  }
  if(G && mode === 'pol' && enemiesOf(G.player).length){
    if(!HATCH || HATCHCB !== SET.cb) HATCH = hatchPattern();
    if(HATCH && HATCH.setTransform) HATCH.setTransform(new DOMMatrix().scale(Q/s));
    ctx.fillStyle = HATCH;
    const me = G.player;
    for(let i = 0; i < vis.length; i++){ const c = G.ctrl[vis[i]]; if(c !== me && atWar(me, c)) ctx.fill(vp[i], 'evenodd'); }
  }
  }
  if(J.lf > .5) ctx.setLineDash([5*px, 3.5*px]);   // op het landschap: provinciegrenzen als streepjes
  if(!dunNear(ctx, x0, y0, x1, y1, hd, lv, px, vis.length > 250)){
    ctx.strokeStyle = 'rgba(20,18,8,.32)'; ctx.lineWidth = (hd ? 0.9 : 0.6)*px;
    if(vis.length > 250 && !hd) ctx.stroke(lodAll(lv)); else for(const path of vp) ctx.stroke(path);
  }
  if(J.lf > .5) ctx.setLineDash([]);
  drawBorders(ctx, x0, y0, x1, y1, hd, lv, px);
  drawRivers(ctx, x0, y0, x1, y1, px, hd, J.lf);
  ctx.restore();
}
// klaar: deze buffer is voortaan de zichtbare
function jobDone(J){
  if(J.ctx !== bctx){ [baseC, baseB] = [baseB, baseC]; [bctx, bctxB] = [bctxB, bctx]; baseC.style.visibility = 'visible'; baseB.style.visibility = 'hidden'; }
  CV = J.cam; CV.vij = J.vij; CV.J = J.lf ? J : null; if(J.later) baseDirty = true; CVL = J.hd ? -1 : J.lv; DIRTYP.clear(); for(const p of J.dirty) DIRTYP.add(p);   // wat tijdens de klus van eigenaar wisselde, wordt zo bijgewerkt
  baseTransform();
}
function renderBase(){   // in één keer (eerste beeld, tests)
  if(!DATA || !CW) return;
  JOB = null; const J = baseJob(V, bctx, 1); J.meteen = true; while(!jobStep(J)); jobDone(J);
}
function startJob(cam){
  if(!DATA || !CW) return;
  JOB = baseJob(cam || V, bctxB, Math.ceil(baseC.width*baseC.height / TILEPX));
}
/* ---- overzicht: de hele kaart op lage resolutie, als achtergrond tijdens slepen en zoomen ---- */
const UND = {sc:0, map:null, dirty:new Set(), t:0, on:false}, undModus = () => { const m = mapMode(); return m === 'pol' ? m : m + WARV; };   // de andere kaartmodi kleuren naar de oorlogen
function undDraw(){
  const sc = Math.sqrt((isTouch ? 1.6e6 : 3.2e6) / (W*H)), full = UND.map !== DATA || UND.sc !== sc || UND.dirty.size > 150 || UND.g !== G || UND.m !== undModus();
  if(UND.map !== DATA || UND.sc !== sc){ undC.width = Math.ceil(W*sc); undC.height = Math.ceil(H*sc); undC.style.width = W + 'px'; undC.style.height = H + 'px'; }
  const x = uctx, px = 1/sc; let lv = 0; for(let i = 1; i < LOD_STEP.length; i++) if(LOD_STEP[i] <= 0.8*px) lv = i;
  const LP = lodPaths(lv); x.setTransform(sc, 0, 0, sc, 0, 0); x.lineJoin = 'bevel';
  if(full){ x.fillStyle = SEA_COL; x.fillRect(0, 0, W, H); x.strokeStyle = 'rgba(127,166,162,.35)'; x.lineWidth = 7*px; outlineNear(x, 0, 0, W, H, false, Math.max(lv, 2)); x.fillStyle = LAND_BG; x.fill(LODB[lv], 'evenodd'); }
  for(const p of full ? PIDS : UND.dirty){ x.fillStyle = FILL[p]; x.fill(LP[p], 'evenodd'); x.strokeStyle = 'rgba(20,18,8,.32)'; x.lineWidth = 0.6*px; x.stroke(LP[p]); }
  if(full){ x.strokeStyle = '#18170F'; x.lineWidth = 1.6*px; outlineNear(x, 0, 0, W, H, false, Math.max(lv, 1)); }
  UND.map = DATA; UND.sc = sc; UND.g = G; UND.m = undModus(); UND.dirty.clear(); UND.t = performance.now();
}
// alleen aan als de kaartbuffer het scherm niet helemaal bedekt
function undPlace(on){
  if(on !== UND.on){ UND.on = on; undC.style.visibility = on ? 'visible' : 'hidden'; }
  if(on) undC.style.transform = 'translate(' + (CW/2 - V.cx/V.k).toFixed(1) + 'px,' + (CH/2 - V.cy/V.k).toFixed(1) + 'px) scale(' + (1/V.k).toFixed(5) + ')';
}
function paintProvinces(){
  // alleen veranderde provincies (met buren, binnen hun kader) opnieuw in de buffer tekenen
  if(CV.J){ lsVerf(CV.J, DIRTYP); DIRTYP.clear(); return; }
  const ctx = bctx, bw = baseC.width / Q, bh = baseC.height / Q;
  const s = Q / CV.k, tx = bw/2*Q - CV.cx*s, ty = bh/2*Q - CV.cy*s, px = CV.k, mode = UI.mapMode || 'pol';
  const hd = CVL < 0 && !!HD, LP = lodPaths(Math.max(0, CVL)), me = G.player, pathOf = q => hd ? hdPath(q) : LP[q];
  if(HATCH && HATCH.setTransform) HATCH.setTransform(new DOMMatrix().scale(Q/s));
  for(const p of DIRTYP){
    const b = BBOX[p], pad = 3*px;
    ctx.setTransform(s, 0, 0, s, tx, ty); ctx.lineJoin = 'miter'; ctx.miterLimit = 2;
    ctx.save(); ctx.beginPath(); ctx.rect(b[0]-pad, b[1]-pad, b[2]-b[0]+2*pad, b[3]-b[1]+2*pad); ctx.clip();
    const group = [p, ...ADJ[p]].filter(q => { const bb = BBOX[q]; return !(bb[2] < b[0]-pad || bb[0] > b[2]+pad || bb[3] < b[1]-pad || bb[1] > b[3]+pad); });
    for(const q of group){
      ctx.fillStyle = FILL[q]; ctx.fill(pathOf(q), 'evenodd');
      if(CV.k < 1.4 && !(SET.easy && G)){ terrainScale(s); fillTerrain(ctx, q, pathOf(q)); }
      const c = G.ctrl[q];
      if(SET.cb && c === me){ OWNPAT ||= ownPattern(); if(OWNPAT.setTransform) OWNPAT.setTransform(new DOMMatrix().scale(Q/s)); ctx.fillStyle = OWNPAT; ctx.fill(pathOf(q), 'evenodd'); }
      if(mode === 'pol' && c !== me && atWar(me, c)){ if(!HATCH || HATCHCB !== SET.cb) HATCH = hatchPattern(); ctx.fillStyle = HATCH; ctx.fill(pathOf(q), 'evenodd'); }
    }
    const x0 = b[0]-pad, y0 = b[1]-pad, x1 = b[2]+pad, y1 = b[3]+pad;
    if(!dunNear(ctx, x0, y0, x1, y1, hd, CVL, px)){ ctx.strokeStyle = 'rgba(20,18,8,.32)'; ctx.lineWidth = (hd ? 0.9 : 0.6)*px; for(const q of group) ctx.stroke(pathOf(q)); }
    drawBorders(ctx, x0, y0, x1, y1, hd, undefined, px);
    drawRivers(ctx, x0, y0, x1, y1, px, hd);
    ctx.setTransform(Q, 0, 0, Q, 0, 0);
    const taken = drawLabels(ctx, CV, bw, bh, x0, y0, x1, y1);
    ctx.setTransform(s, 0, 0, s, tx, ty);
    drawRoutes(ctx, x0, y0, x1, y1, px);
    ctx.setTransform(Q, 0, 0, Q, 0, 0);
    drawObjects(ctx, CV, bw, bh, x0, y0, x1, y1);
    if(mode === 'sup' || mode === 'ind') drawModeNums(ctx, CV, bw, bh, x0, y0, x1, y1); else drawCities(ctx, CV, bw, bh, x0, y0, x1, y1, taken, true);
    ctx.restore();
  }
  DIRTYP.clear();
}
// waar een laag die met camera c getekend is nu hoort te staan
function camTransform(el, c){
  const f = c.k / V.k, tx = (c.cx - V.cx)/V.k, ty = (c.cy - V.cy)/V.k;
  if(Math.abs(f - 1) < 1e-9 && Math.abs(tx) < 1e-6 && Math.abs(ty) < 1e-6){ if(el.style.transform) el.style.transform = ''; return {f, tx, ty, still:true}; }
  // alleen schuiven: op hele beeldpunten, dan blijft de kaart onderweg scherp en hoeft de browser niets te vervagen
  if(Math.abs(f - 1) < 1e-9){ const d = devicePixelRatio || 1; el.style.transform = 'translate(' + (Math.round(tx*d)/d).toFixed(3) + 'px,' + (Math.round(ty*d)/d).toFixed(3) + 'px)'; }
  else el.style.transform = 'translate(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px) scale(' + f.toFixed(4) + ')';
  return {f, tx, ty, still:false};
}
function baseTransform(){ return CV ? camTransform(baseC, CV) : null; }
// de kaart bijhouden, één keer per beeld vanuit de hoofdlus
let lastMove = 0, MV = {cx:0, cy:0, k:0, vx:0, vy:0, t:0};
function mapFrame(t, tweening){
  if(V.cx !== MV.cx || V.cy !== MV.cy || V.k !== MV.k){   // de camera beweegt: snelheid bijhouden om de volgende buffer iets vooruit te tekenen
    const d = Math.max(8, t - MV.t); MV.vx = MV.k ? MV.vx*0.6 + 0.4*(V.cx - MV.cx)/d : 0; MV.vy = MV.k ? MV.vy*0.6 + 0.4*(V.cy - MV.cy)/d : 0; MV.cx = V.cx; MV.cy = V.cy; MV.k = V.k; lastMove = t;
  }
  if(MV.tile){ const d = t - MV.t; if(d > 45) TILEPX = Math.max(2.4e5, TILEPX*0.75); else if(d < 20) TILEPX = Math.min(1.6e6, TILEPX*1.08); MV.tile = false; }
  MV.t = t;
  const moving = tweening || t - lastMove < 130 || t - lastWheel < 180, tr = baseTransform();
  if(!CV){ renderBase(); return; }
  // hoeveel van het scherm bedekt de buffer nog?
  const mx = (BW*tr.f - CW)/2 - Math.abs(tr.tx), my = (BH*tr.f - CH)/2 - Math.abs(tr.ty), bare = mx < 0 || my < 0;
  if(bare && UND.map === DATA) undPlace(true); else if(UND.on) undPlace(false);
  if(JOB){
    if(JOB.g !== G) JOB = null;
    else if(!moving && !(JOB.cam.cx === V.cx && JOB.cam.cy === V.cy && JOB.cam.k === V.k)) startJob();   // de kaart staat stil op een andere plek dan waar de klus voor was
    else if(moving && FT > 34) return;   // traag apparaat: het schuiven gaat voor (het overzicht vult de randen)
    MV.tile = true; if(JOB && jobStep(JOB)){ const J = JOB; JOB = null; jobDone(J); overDirty = true; }
    return;
  }
  if(!tr.still){
    if(!moving) startJob();
    else if((mx < CW*0.05 || my < CH*0.05 || tr.f > 1.6) && FT < 34 && !tweening){   // bijna aan de rand: vast vooruit tekenen in de richting van de beweging
      const ax = clamp(MV.vx*260, -CW*OS*V.k, CW*OS*V.k), ay = clamp(MV.vy*260, -CH*OS*V.k, CH*OS*V.k);
      startJob({cx:V.cx + ax, cy:V.cy + ay, k:V.k});
    }
    return;
  }
  if(moving) return;
  gebKijk(t);
  if(baseDirty || CV.vij !== vijandSig() || (mapDirty && t - lastBase > BASE_MS)) startJob();
  else if(DIRTYP.size && G && t - lastPaint > (CV.k > 1.2 ? 500 : 220)){ if(DIRTYP.size > (CV.J ? 12 : 60)) startJob(); else paintProvinces(); lastPaint = t; }
  else if(labelsDirty && t - lastBase > ((G && !G.paused) ? 60000 : 1500)) startJob();
  else if(UND.map !== DATA || (UND.dirty.size && t - UND.t > 4000) || ((UND.g !== G || UND.m !== undModus()) && t - UND.t > 2500)) undDraw();
}

/* ================= kaartlagen: zee, kust, grenzen, rivieren, zeeroutes, steden ================= */
// Alles hier tekent in de kaartbuffer (renderBase / paintProvinces). Een functie krijgt de context (al in kaartruimte),
// de camera van de buffer en het stuk kaart dat getekend moet worden, zodat dezelfde code ook één provincie kan bijwerken.
let SEAPAT = null, GLOWC = null, GLOWC2 = null, GLOWC3 = null;
function seaPattern(){   // één ondoorzichtige tegel: zeekleur met golfjes (één vulling in plaats van twee)
  // stafkaart: effen zee met een fijn coördinatenraster en een lichte korrel
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const x = c.getContext('2d'); x.fillStyle = SEA_COL; x.fillRect(0, 0, 64, 64);
  x.fillStyle = 'rgba(220,230,215,.035)'; for(let i = 0; i < 40; i++) x.fillRect((i*37) % 64, (i*23 + (i >> 2)*11) % 64, 1, 1);
  x.fillStyle = 'rgba(210,225,210,.07)'; x.fillRect(0, 0, 64, 1); x.fillRect(0, 0, 1, 64);
  return bctx.createPattern(c, 'repeat');
}
// zee: donker vlak met golfjes (vast aan de kaart) en een dun raster zoals op een stafkaart
function drawSea(ctx, s, tx, ty, t){
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  SEAPAT ||= seaPattern();
  if(SEAPAT.setTransform){ SEAPAT.setTransform(new DOMMatrix([Q, 0, 0, Q, Math.round(tx), Math.round(ty)])); ctx.fillStyle = SEAPAT; } else ctx.fillStyle = SEA_COL;
  ctx.fillRect(t[0], t[1], t[2], t[3]);
  ctx.setTransform(s, 0, 0, s, tx, ty);
}
// hoogste vereenvoudigingsniveau waarvan de afwijking onder tol kaarteenheden blijft
function lodFor(tol){ let l = 0; for(let i = 1; i < LOD_STEP.length; i++) if(LOD_STEP[i] <= tol) l = i; return l; }
// ondiep water: het land klein en wazig eronder getekend geeft een lichte strook langs elke kust (zonder dure filters)
// (GLOWC3 is het resultaat, F keer zo klein als de buffer; drawLand legt het onder het land)
const GLOWF = 6;
function coastGlow(vis, s, tx, ty, px, cv){
  const F = GLOWF, w = Math.ceil(cv.width/F), h = Math.ceil(cv.height/F);
  GLOWC ||= document.createElement('canvas'); GLOWC2 ||= document.createElement('canvas'); GLOWC3 ||= document.createElement('canvas');
  if(GLOWC.width !== w || GLOWC.height !== h){ GLOWC.width = GLOWC3.width = w; GLOWC.height = GLOWC3.height = h; GLOWC2.width = Math.ceil(w/4); GLOWC2.height = Math.ceil(h/4); }
  const g = GLOWC.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
  g.setTransform(s/F, 0, 0, s/F, tx/F, ty/F); g.fillStyle = '#7FA6A2';
  const gl = lodFor(3*px), LP = lodPaths(gl);   // de gloed is wazig: een grove vorm volstaat en tekent veel sneller
  if(vis.length > 250 && gl) g.fill(lodAll(gl)); else for(const p of vis) g.fill(LP[p], 'evenodd');
  g.fill(LODB[gl], 'evenodd');
  // brede en smalle gloed op klein formaat samenvoegen, daarna in één keer vergroot onder de kaart leggen
  const g2 = GLOWC2.getContext('2d'); g2.setTransform(1, 0, 0, 1, 0, 0); g2.clearRect(0, 0, GLOWC2.width, GLOWC2.height);
  g2.imageSmoothingEnabled = true; g2.drawImage(GLOWC, 0, 0, w, h, 0, 0, GLOWC2.width, GLOWC2.height);
  const g3 = GLOWC3.getContext('2d'); g3.setTransform(1, 0, 0, 1, 0, 0); g3.clearRect(0, 0, w, h); g3.imageSmoothingEnabled = true;
  g3.globalAlpha = 0.5; g3.drawImage(GLOWC2, 0, 0, GLOWC2.width, GLOWC2.height, 0, 0, GLOWC2.width*4, GLOWC2.height*4);
  g3.globalAlpha = 0.6; g3.drawImage(GLOWC, 0, 0);
}
// landsgrenzen: zachte donkere band met een scherpe lijn erin; de vulkleuren lopen daardoor niet in elkaar over.
// De band komt alleen op grenzen over land (tussen provincies van verschillende landen): langs de kust zie je hem toch niet,
// en juist de kustlijn kost het meeste tekenwerk.
let LBORD = null;
function landBorders(l){
  if(!LBORD){
    const raw = [];
    for(const a of PIDS) for(const b of ADJ[a]){ if(a >= b || P[a].c === P[b].c || SEA.has(ek(a, b))) continue; for(const ln of borderLines(a, b)) raw.push(ln); }
    LBORD = {raw, lv:[]};
  }
  if(LBORD.lv[l]) return LBORD.lv[l];
  const st = LOD_STEP[l], out = [];
  for(const ln of LBORD.raw){
    const p = new Path2D(), n = ln.length; let lx = ln[0], ly = ln[1], x0 = lx, x1 = lx, y0 = ly, y1 = ly; p.moveTo(lx, ly);
    for(let j = 2; j < n; j += 2){ const x = ln[j], y = ln[j+1]; if(j < n - 2 && Math.abs(x - lx) + Math.abs(y - ly) < st) continue; p.lineTo(x, y); lx = x; ly = y; if(x < x0) x0 = x; if(x > x1) x1 = x; if(y < y0) y0 = y; if(y > y1) y1 = y; }
    out.push({b:[x0, y0, x1, y1], p});
  }
  return LBORD.lv[l] = out;
}
function drawBorders(ctx, x0, y0, x1, y1, hd, lv, px){
  ctx.lineJoin = 'miter';
  if(SET.cb){ ctx.strokeStyle = '#F4F4F0'; ctx.lineWidth = 3.2*px; outlineNear(ctx, x0, y0, x1, y1, hd, lv); return; }
  if(px < 2.4){
    const band = new Path2D(); let n = 0;
    for(const ch of landBorders(lodFor(1.2*px))){ const b = ch.b; if(b[2] < x0 || b[0] > x1 || b[3] < y0 || b[1] > y1) continue; band.addPath(ch.p); n++; }
    if(n){ ctx.lineJoin = 'bevel'; ctx.strokeStyle = 'rgba(20,18,8,.24)'; ctx.lineWidth = 6.5*px; ctx.stroke(band); ctx.lineJoin = 'miter'; }
  }
  ctx.lineJoin = 'bevel'; ctx.strokeStyle = '#18170F'; ctx.lineWidth = 2.1*px; outlineNear(ctx, x0, y0, x1, y1, hd, lv); ctx.lineJoin = 'miter';
}
/* ---- rivieren: lopen langs de gedeelde grens van de twee provincies van een rivierovergang ---- */
let RIVG = null, HDR = {hd:null, r:{}};
// stukken grens die ring-set A en B gemeen hebben (zelfde hoekpunten), als reeksen x,y
function sharedLines(ra, rb, f){
  const key = (x, y) => Math.round(x*10)*100003 + Math.round(y*10);
  const sb = new Set(); for(const r of rb) for(let i = 0; i < r.length; i += 2) sb.add(key(r[i], r[i+1]));
  const out = [], sc = f || 1;
  for(const r of ra){
    const n = r.length >> 1, on = new Uint8Array(n); let cnt = 0;
    for(let i = 0; i < n; i++) if(sb.has(key(r[2*i], r[2*i+1]))){ on[i] = 1; cnt++; }
    if(cnt < 2) continue;
    let st = 0; if(cnt < n) while(!(on[st] && !on[(st + n - 1) % n])) st++;
    let cur = null;
    for(let j = 0; j < n; j++){
      const i = (st + j) % n;
      if(on[i]) (cur ||= []).push(r[2*i]*sc, r[2*i+1]*sc);
      else if(cur){ if(cur.length >= 4) out.push(new Float32Array(cur)); cur = null; }
    }
    if(cur){ if(cnt === n) cur.push(cur[0], cur[1]); if(cur.length >= 4) out.push(new Float32Array(cur)); }
  }
  return out;
}
// als twee buurprovincies geen hoekpunten delen (grenzen uit verschillende bronnen): de stukken van A die vlak langs B lopen
function nearLines(ra, rb, eps){
  const K = 100003, near = new Set(), cell = v => Math.floor(v/eps);
  for(const r of rb){
    const n = r.length >> 1;
    for(let i = 0; i < n; i++){
      const x0 = r[2*i], y0 = r[2*i+1], j = (i + 1) % n, dx = r[2*j] - x0, dy = r[2*j+1] - y0, st = Math.max(1, Math.ceil(Math.hypot(dx, dy)/(eps*0.7)));
      for(let k = 0; k < st; k++) near.add(cell(x0 + dx*k/st)*K + cell(y0 + dy*k/st));
    }
  }
  const out = [];
  for(const r of ra){
    const n = r.length >> 1, on = new Uint8Array(n); let cnt = 0;
    for(let i = 0; i < n; i++){ const cx = cell(r[2*i]), cy = cell(r[2*i+1]); look: for(let a = -1; a <= 1; a++) for(let b = -1; b <= 1; b++) if(near.has((cx + a)*K + cy + b)){ on[i] = 1; cnt++; break look; } }
    if(cnt < 2 || cnt === n) continue;
    let st = 0; while(!(on[st] && !on[(st + n - 1) % n])) st++;
    let cur = null;
    for(let j = 0; j < n; j++){ const i = (st + j) % n; if(on[i]) (cur ||= []).push(r[2*i], r[2*i+1]); else if(cur){ if(cur.length >= 4) out.push(new Float32Array(cur)); cur = null; } }
    if(cur && cur.length >= 4) out.push(new Float32Array(cur));
  }
  return out;
}
const borderLines = (a, b) => { const l = sharedLines(RINGS[a], RINGS[b]); return l.length ? l : nearLines(RINGS[a], RINGS[b], 0.7); };
function linesPath(lines){ const p = new Path2D(); for(const l of lines){ p.moveTo(l[0], l[1]); for(let j = 2; j < l.length; j += 2) p.lineTo(l[j], l[j+1]); } return p; }
function riverGeo(){
  if(RIVG) return RIVG;
  RIVG = [];
  for(const k in RIV){
    const i = k.indexOf('|'), a = k.slice(0, i), b = k.slice(i + 1); if(!RINGS[a] || !RINGS[b] || !ADJ[a].includes(b) || SEA.has(k)) continue;
    const lines = borderLines(a, b); if(!lines.length) continue;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for(const l of lines) for(let j = 0; j < l.length; j += 2){ const x = l[j], y = l[j+1]; if(x < x0) x0 = x; if(x > x1) x1 = x; if(y < y0) y0 = y; if(y > y1) y1 = y; }
    RIVG.push({a, b, sz:RIV[k], bb:[x0, y0, x1, y1], p:linesPath(lines), hdv:null, hd:null});
  }
  return RIVG;
}
function hdRings(p){ if(HDR.hd !== HD) HDR = {hd:HD, r:{}}; return HDR.r[p] ||= parseRings(HD.p[p] || ''); }
function drawRivers(ctx, x0, y0, x1, y1, px, hd, lf = 0){
  if(px >= 1.35 || !riverGeo().length) return;
  const small = px < 0.75, fine = hd && HD && px < 0.3, big = new Path2D(), sm = new Path2D(); let nb = 0, ns = 0;
  for(const g of RIVG){
    if(g.sz < 2 && !small) continue;
    const b = g.bb; if(b[2] < x0 || b[0] > x1 || b[3] < y0 || b[1] > y1) continue;
    let p = g.p;
    if(fine){ if(g.hdv !== HD){ g.hdv = HD; const l = sharedLines(hdRings(g.a), hdRings(g.b), HD.g); g.hd = l.length ? linesPath(l) : null; } if(g.hd) p = g.hd; }   // scherpe kaart: de rivier volgt de scherpe grens
    if(g.sz >= 2){ nb++; big.addPath(p); } else { ns++; sm.addPath(p); }
  }
  ctx.lineJoin = 'bevel';
  const wb = clamp(2.5 - px, 1.3, 2.3), ws = clamp(1.7 - px, 0.9, 1.4);
  if(lf > .5){ ctx.lineJoin = 'round'; for(const [b, k] of [[6.4, 'rgba(28,34,18,.5)'], [4.5, '#3B677D'], [2, '#5789A0']]){ ctx.strokeStyle = k; if(nb){ ctx.lineWidth = b*px; ctx.stroke(big); } if(ns){ ctx.lineWidth = b*.55*px; ctx.stroke(sm); } } ctx.lineJoin = 'miter'; return; }   // op het landschap: water met oevers
  if(nb){ ctx.strokeStyle = 'rgba(5,14,24,.5)'; ctx.lineWidth = (wb + 1.8)*px; ctx.stroke(big); ctx.strokeStyle = '#6FB2EA'; ctx.lineWidth = wb*px; ctx.stroke(big); }
  if(ns){ ctx.strokeStyle = 'rgba(111,178,234,.9)'; ctx.lineWidth = ws*px; ctx.stroke(sm); }
  ctx.lineJoin = 'miter';
}
/* ---- zeeroutes (oversteekplaatsen): boog over het water, haven op beide oevers; korte zeestraten krijgen een veerteken ---- */
let RGEO = null;
let LGRID = null;
function isLand(x, y, back){
  if(!LGRID || LGRID.d !== DATA){   // rooster van provinciekaders: snel zoeken welke provincie op een punt ligt
    const n = 48, cw = W/n, ch = H/n, cells = Array.from({length:n*n}, () => []);
    for(const p of PIDS){ const b = BBOX[p]; for(let i = Math.max(0, Math.floor(b[0]/cw)); i <= Math.min(n - 1, Math.floor(b[2]/cw)); i++) for(let j = Math.max(0, Math.floor(b[1]/ch)); j <= Math.min(n - 1, Math.floor(b[3]/ch)); j++) cells[j*n + i].push(p); }
    LGRID = {d:DATA, n, cw, ch, cells};
  }
  const i = Math.floor(x/LGRID.cw), j = Math.floor(y/LGRID.ch);
  if(i >= 0 && j >= 0 && i < LGRID.n && j < LGRID.n) for(const p of LGRID.cells[j*LGRID.n + i]){ const b = BBOX[p]; if(x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue; if(hitCtx.isPointInPath(PATH[p], x, y, 'evenodd')) return true; }
  return !!back && hitCtx.isPointInPath(BACK, x, y, 'evenodd');
}
// welke provincie ligt op dit punt? (zelfde rooster als isLand)
function fxeProvAt(x, y){
  isLand(-1, -1);
  const L = LGRID, i = Math.floor(x/L.cw), j = Math.floor(y/L.ch);
  if(i < 0 || j < 0 || i >= L.n || j >= L.n) return null;
  for(const p of L.cells[j*L.n + i]){ const b = BBOX[p]; if(x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue; if(hitCtx.isPointInPath(PATH[p], x, y, 'evenodd')) return p; }
  return null;
}
// eindpunt van een route: ligt het meer dan ~40 km buiten de eigen provincie, dan het dichtstbijzijnde punt op haar rand
function fxeRouteEnd(p, x, y){
  const hit = (qx, qy) => hitCtx.isPointInPath(PATH[p], qx, qy, 'evenodd');
  if(hit(x, y)) return [x, y];
  for(const rr of [14, 28, 40]) for(let i = 0; i < 12; i++) if(hit(x + rr/KM*Math.cos(i*Math.PI/6), y + rr/KM*Math.sin(i*Math.PI/6))) return [x, y];
  let bx = x, by = y, bd = 1e18;
  for(const ring of RINGS[p] || []) for(let i = 0; i < ring.length; i += 2){ const d = (ring[i] - x)**2 + (ring[i + 1] - y)**2; if(d < bd){ bd = d; bx = ring[i]; by = ring[i + 1]; } }
  return [bx, by];
}
// loopt de boog voor meer dan de helft over land van een derde (of over land buiten de kaart), en is er een provincie die over land aan beide grenst?
function fxeRouteOver(a, b, x1, y1, cx, cy, x2, y2){
  let n = 0;
  for(let k = 1; k <= 9; k++){ const t = k/10, u = 1 - t, x = u*u*x1 + 2*u*t*cx + t*t*x2, y = u*u*y1 + 2*u*t*cy + t*t*y2, q = fxeProvAt(x, y); if(q ? q !== a && q !== b : isLand(x, y, true)) n++; }
  if(n < 5) return false;
  const rt = new Set(ROUTES.map(r => ek(r[0], r[1])));
  return ADJ[a].some(q => q !== b && ADJ[b].includes(q) && !rt.has(ek(a, q)) && !rt.has(ek(b, q)));
}
// de regels volgen de kaart: een landverbinding is geen landing (SEA), en een 'route' dwars over een derde provincie is helemaal geen verbinding
function fxeRouteRules(){
  if(!ROUTES.length) return;
  for(const g of routeGeo()){
    if(!g.land) continue;
    const k = ek(g.a, g.b); SEA.delete(k); LONG.delete(k);
    if(g.over){ ADJ[g.a] = ADJ[g.a].filter(q => q !== g.b); ADJ[g.b] = ADJ[g.b].filter(q => q !== g.a); delete RIV[k]; }
  }
}
function routeGeo(){
  if(RGEO) return RGEO;
  RGEO = ROUTES.map(r => {
    const [x1, y1] = fxeRouteEnd(r[0], r[2], r[3]), [x2, y2] = fxeRouteEnd(r[1], r[4], r[5]);   // een anker ver buiten de eigen provincie (open zee) gaat naar de kust
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), mx = (x1 + x2)/2, my = (y1 + y2)/2;
    let nx = len ? -dy/len : 0, ny = len ? dx/len : -1, cx = mx, cy = my;
    // bol naar de kant die van het land af wijst (weg van het midden tussen de twee provincies)
    const A = P[r[0]].a, B = P[r[1]].a; if(nx*((A[0] + B[0])/2 - mx) + ny*((A[1] + B[1])/2 - my) > 0){ nx = -nx; ny = -ny; }
    const boog = F => {   // een boog die niet over land gaat
      for(const f of F) for(const sg of [1, -1]){
        const qx = mx + nx*len*f*sg, qy = my + ny*len*f*sg; let ok = true;
        for(const t of [0.3, 0.5, 0.7]){ const u = 1 - t; if(isLand(u*u*x1 + 2*u*t*qx + t*t*x2, u*u*y1 + 2*u*t*qy + t*t*y2)){ ok = false; break; } }
        if(ok){ cx = qx; cy = qy; return true; }
      }
      return false;
    }, vrij = len*KM <= 30 || boog([0.2, 0.11]);
    // sommige 'routes' in de kaartdata verbinden alleen twee provincies die elkaar op het land net niet raken: geen oversteek.
    // Een echte oversteek heeft open water in de buurt (zeestraat, baai, meer); bij een landverbinding is alles eromheen land.
    let land = false;
    if(len*KM < 30){
      const open = (x, y) => { if(isLand(x, y, true)) return false; for(let i = 0; i < 8; i++) if(isLand(x + 8/KM*Math.cos(i*Math.PI/4), y + 8/KM*Math.sin(i*Math.PI/4), true)) return false; return true; };
      land = !open(mx, my);
      for(let rr = 12; rr <= 36 && land; rr += 12) for(let i = 0; i < 12 && land; i++) if(open(mx + rr/KM*Math.cos(i*Math.PI/6), my + rr/KM*Math.sin(i*Math.PI/6))) land = false;
    }
    // 'routes' die dwars over een derde provincie lopen terwijl je er ook gewoon over land komt: geen oversteek (en geen verbinding, zie fxeRouteRules)
    const over = fxeRouteOver(r[0], r[1], x1, y1, cx, cy, x2, y2);
    if(over) land = true; else if(!vrij) boog([0.34, 0.5, 0.7]);   // alleen voor het oog wat ruimer om het land heen: welke routes er zijn, verandert er niet door
    return {a:r[0], b:r[1], land, over, x1, y1, x2, y2, cx, cy, len, km:len*KM, ux:len ? dx/len : 1, uy:len ? dy/len : 0, bb:[Math.min(x1, x2, cx), Math.min(y1, y2, cy), Math.max(x1, x2, cx), Math.max(y1, y2, cy)]};
  });
  return RGEO;
}
// korte oversteek: een dun wit streepje dwars over het water, met een minimale grootte op het scherm
function straitMark(ctx, g, px, col){
  const L = Math.max(g.len/px + 4, 9) * px, mx = (g.x1 + g.x2)/2, my = (g.y1 + g.y2)/2, dx = g.ux*L/2, dy = g.uy*L/2;
  ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(mx - dx, my - dy); ctx.lineTo(mx + dx, my + dy);
  ctx.strokeStyle = 'rgba(3,9,14,.7)'; ctx.lineWidth = 3.8*px; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 1.9*px; ctx.stroke(); ctx.lineCap = 'butt';
}
function harborMark(ctx, x, y, px, col){ ctx.beginPath(); ctx.arc(x, y, 1.9*px, 0, Math.PI*2); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = 'rgba(3,9,14,.8)'; ctx.lineWidth = 0.9*px; ctx.stroke(); }
// zeeroutes: rustig op de achtergrond, met een stip bij elke haven. De route van een gekozen of aangewezen provincie licht op (drawRouteHi)
let RTHIN = false;
function drawRoutes(ctx, x0, y0, x1, y1, px, full){
  if(!ROUTES.length) return;
  const arcs = new Path2D(), longs = new Path2D(), ends = [], marks = []; let na = 0, nl = 0;
  for(const g of routeGeo()){
    if(g.land) continue;
    const b = g.bb; if(b[2] < x0 - 12*px || b[0] > x1 + 12*px || b[3] < y0 - 12*px || b[1] > y1 + 12*px) continue;
    if(g.len < 22*px){ marks.push(g); continue; }
    const ver = g.km > 500; if(ver && px < 0.8) continue;   // oceaanroutes alleen als je ver uitzoomt; dichterbij pas als je de haven aanwijst
    const t = ver ? (nl++, longs) : (na++, arcs);
    t.moveTo(g.x1, g.y1); t.quadraticCurveTo(g.cx, g.cy, g.x2, g.y2); if(!ver) ends.push(g);
  }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if(na){
    ctx.strokeStyle = 'rgba(3,9,14,.35)'; ctx.lineWidth = 2.6*px; ctx.stroke(arcs);
    ctx.strokeStyle = 'rgba(154,214,236,.55)'; ctx.lineWidth = 1.15*px; ctx.setLineDash([4*px, 4.4*px]); ctx.stroke(arcs);
  }
  if(nl){ ctx.strokeStyle = 'rgba(154,214,236,.3)'; ctx.lineWidth = 1.1*px; ctx.setLineDash([1.5*px, 5.5*px]); ctx.stroke(longs); }
  ctx.setLineDash([]); ctx.lineCap = 'butt';
  for(const g of ends){ harborMark(ctx, g.x1, g.y1, px, 'rgba(154,214,236,.85)'); harborMark(ctx, g.x2, g.y2, px, 'rgba(154,214,236,.85)'); }
  if(full) RTHIN = marks.length > 60 || px > 1.6;   // veel korte oversteken in beeld (wereldkaart, uitgezoomd): dunne streepjes, anders wordt het een kluwen
  if(!RTHIN) for(const g of marks) straitMark(ctx, g, px, 'rgba(178,226,244,.9)');
  else {
    ctx.strokeStyle = 'rgba(154,214,236,' + (px > 2 ? .6 : .8) + ')'; ctx.lineWidth = (px > 2 ? 1.1 : 1.6)*px; ctx.lineCap = 'round'; ctx.beginPath();
    for(const g of marks){ const h = Math.max(g.len, 4.5*px)/2, mx = (g.x1 + g.x2)/2, my = (g.y1 + g.y2)/2; ctx.moveTo(mx - g.ux*h, my - g.uy*h); ctx.lineTo(mx + g.ux*h, my + g.uy*h); }
    ctx.stroke(); ctx.lineCap = 'butt';
  }
}
/* ---- steden en namen (in schermruimte): hoofdstad = ster, grote stad = stip; namen verschijnen als je inzoomt ---- */
const CAPNM = {};
'afg:Kaboel,ago:Luanda,alb:Tirana,are:Abu Dhabi,arg:Buenos Aires,arm:Jerevan,aus:Canberra,aut:Wenen,aze:Bakoe,bdi:Gitega,bel:Brussel,ben:Porto-Novo,bfa:Ouagadougou,bgd:Dhaka,bgr:Sofia,bhs:Nassau,bih:Sarajevo,blr:Minsk,blz:Belmopan,bol:Sucre,bra:Brasilia,brn:Bandar Seri Begawan,btn:Thimphu,bwa:Gaborone,caf:Bangui,can:Ottawa,che:Bern,chl:Santiago,chn:Peking,civ:Abidjan,cmr:Yaoundé,cod:Kinshasa,cog:Brazzaville,col:Bogota,com:Moroni,cpv:Praia,cri:San José,cub:Havana,cyn:Noord-Nicosia,cyp:Nicosia,cze:Praag,deu:Berlijn,dji:Djibouti,dnk:Kopenhagen,dom:Santo Domingo,dza:Algiers,ecu:Quito,egy:Caïro,eri:Asmara,esp:Madrid,est:Tallinn,eth:Addis Abeba,fin:Helsinki,fji:Suva,fra:Parijs,gab:Libreville,gbr:Londen,geo:Tbilisi,gha:Accra,gin:Conakry,gmb:Banjul,gnb:Bissau,gnq:Malabo,grc:Athene,grl:Kopenhagen,gtm:Guatemala-Stad,guy:Georgetown,hnd:Tegucigalpa,hrv:Zagreb,hti:Port-au-Prince,hun:Boedapest,idn:Jakarta,ind:New Delhi,irl:Dublin,irn:Teheran,irq:Bagdad,isl:Reykjavik,isr:Jeruzalem,ita:Rome,jam:Kingston,jor:Amman,jpn:Tokio,kaz:Astana,ken:Nairobi,kgz:Bisjkek,khm:Phnom Penh,kor:Seoel,kos:Pristina,kwt:Koeweit,lao:Vientiane,lbn:Beiroet,lbr:Monrovia,lby:Tripoli,lka:Colombo,lso:Maseru,ltu:Vilnius,lux:Luxemburg,lva:Riga,mar:Rabat,mda:Chisinau,mdg:Antananarivo,mex:Mexico-Stad,mkd:Skopje,mli:Bamako,mmr:Naypyidaw,mne:Podgorica,mng:Ulaanbaatar,moz:Maputo,mrt:Nouakchott,mus:Port Louis,mwi:Lilongwe,mys:Kuala Lumpur,nam:Windhoek,ner:Niamey,nga:Abuja,nic:Managua,nld:Amsterdam,nor:Oslo,npl:Kathmandu,nzl:Wellington,omn:Muscat,pak:Islamabad,pan:Panama-Stad,per:Lima,phl:Manilla,png:Port Moresby,pol:Warschau,prk:Pyongyang,prt:Lissabon,pry:Asunción,qat:Doha,rou:Boekarest,rus:Moskou,rwa:Kigali,sah:El Aaiún,sau:Riyad,sdn:Khartoem,sds:Juba,sen:Dakar,slb:Honiara,sle:Freetown,slv:San Salvador,sol:Hargeisa,som:Mogadishu,srb:Belgrado,sur:Paramaribo,svk:Bratislava,svn:Ljubljana,swe:Stockholm,swz:Mbabane,syr:Damascus,tcd:N\'Djamena,tgo:Lomé,tha:Bangkok,tjk:Doesjanbe,tkm:Asjchabad,tls:Dili,tto:Port of Spain,tun:Tunis,tur:Ankara,twn:Taipei,tza:Dar es Salaam,uga:Kampala,ukr:Kiev,ury:Montevideo,usa:Washington,uzb:Tasjkent,ven:Caracas,vnm:Hanoi,vut:Port Vila,wsm:Apia,yem:Sanaa,zaf:Bloemfontein,zmb:Lusaka,zwe:Harare'
  .split(',').forEach(s => { const i = s.indexOf(':'); CAPNM[s.slice(0, i)] = s.slice(i + 1); });
COL_HOME.split(',').forEach(s => { const [a, b] = s.split(':'); if(CAPNM[b]) CAPNM[a] = CAPNM[b]; });
const cityName = p => (CAPS.has(p) && CN[P[p].c].cap === p && CAPNM[P[p].c]) || CITY[p] || P[p].n.replace(/ e\.o\.$/, '');
const plek = p => stratOn() ? cityName(p) : P[p].n;   // zo heet een plek in knoppen en meldingen: in Commandant de naam die op de kaart staat (Praag, niet Midden-Bohemen)
function starPath(ctx, x, y, r){ ctx.beginPath(); for(let k = 0; k < 10; k++){ const a = -Math.PI/2 + k*Math.PI/5, rr = k % 2 ? r*0.46 : r; ctx.lineTo(x + rr*Math.cos(a), y + rr*Math.sin(a)); } ctx.closePath(); }
// gebouwen op de kaart (steden, fabrieken, bunkers, havens): zie 09b-objecten.js
function drawObjects(ctx, cam, bw, bh, x0, y0, x1, y1){ if(typeof objDrawBase === 'function') objDrawBase(ctx, cam, bw, bh, x0, y0, x1, y1); }
function drawCities(ctx, cam, bw, bh, x0, y0, x1, y1, taken, part){
  const k = cam.k, u = REM/16;
  if(k > 2.6) return;
  const ez = SET.easy && !!G, capNames = k < 0.85, cityDots = !ez && k < 1.0, cityNames = !ez && k < 0.52, provNames = !ez && k < 0.3, m = (part ? 280 : 60)*k;   // bij deeltekenen ruim kijken: namen ernaast bepalen mee wat past
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  // namen mogen elkaar (en de landnamen) niet overlappen: wie eerst komt, staat; hoofdsteden gaan voor
  const hit = (ax, ay, bx, by) => { for(const r of taken) if(ax < r[2] && bx > r[0] && ay < r[3] && by > r[1]) return true; return false; };
  const inV = p => { const a = P[p].a; return !(a[0] < x0 - m || a[0] > x1 + m || a[1] < y0 - m || a[1] > y1 + m); };
  const geb = p => typeof o3top === 'function' ? o3top(p, k) : 0;   // staat er een 3D-gebouw? Dan komt de naam erboven
  const scr = p => { const a = P[p].a, g = geb(p); return [(a[0] - cam.cx)/k + bw/2, (a[1] - cam.cy)/k + bh/2 - (g ? g + (G && !SET.easy ? 11 : 4)*u : k < 1.2 ? 18*u : 0)]; };   // in het spel is er tussen naam en stad plek voor de sterretjes
  const list = STARP.filter(p => inV(p) && (CAPS.has(p) ? (k <= 1.5 || MAJORS.has(P[p].c)) : cityDots)).sort((a, b) => (CAPS.has(b) - CAPS.has(a)) || (STAR[b] - STAR[a]));
  for(const p of list){
    const cap = CAPS.has(p), b = BBOX[p], pw = (b[2] - b[0])/k, [sx, sy] = scr(p);
    let name = (cap ? capNames : cityNames) && pw > 26 ? cityName(p) : '';
    const r = cap ? 5.6*u : STAR[p] >= 3 ? 3.7*u : 2.9*u, fs = (cap ? 12.5 : 11.5)*u;
    let tw = 0, oy = 0;
    if(name){   // past de naam niet (landnaam, andere stad, veerteken)? Dan iets hoger; lukt dat ook niet: alleen het teken
      ctx.font = (cap ? '700 ' : '600 ') + fs.toFixed(1) + 'px ' + FONT_UI; tw = ctx.measureText(name).width;
      const hw = (tw + r)/2 + 4*u; let ok = false;
      for(const d of [0, -14*u, -23*u]) if(!hit(sx - hw, sy + d - fs*0.6, sx + hw, sy + d + fs*0.6)){ oy = d; ok = true; break; }
      if(!ok){ name = ''; tw = 0; }
    }
    if(G && !ez) taken.push([sx - STAR[p]*3.4*u, sy + 7*u, sx + STAR[p]*3.4*u, sy + 15*u]);   // de sterretjes onder de naam (09-tekenen.js): daar komt geen andere naam overheen
    const stil = !cap && geb(p) > 0; if(stil && !name) continue;   // het gebouw zelf wijst de stad al aan
    const mx = stil ? sx - tw/2 - r - 3.5*u : name ? sx - (tw + r + 4*u)/2 + r/2 : sx, syy = sy + oy;
    if(name) taken.push([sx - (tw + r)/2 - 4*u, syy - fs*0.6, sx + (tw + r)/2 + 4*u, syy + fs*0.6]); else taken.push([mx - r, syy - r, mx + r, syy + r]);
    if(cap){ starPath(ctx, mx, syy, r); ctx.fillStyle = '#F2D98A'; ctx.strokeStyle = 'rgba(13,19,36,.9)'; ctx.lineWidth = 2.2; ctx.stroke(); ctx.fill(); }
    else if(!stil){ ctx.beginPath(); ctx.arc(mx, syy, r, 0, Math.PI*2); ctx.fillStyle = '#F1F3EE'; ctx.fill(); ctx.strokeStyle = 'rgba(13,19,36,.9)'; ctx.lineWidth = 1.3; ctx.stroke(); }
    if(name){
      const txx = mx + r + 3.5*u;
      ctx.lineWidth = 3.2; ctx.strokeStyle = 'rgba(13,19,36,.82)'; ctx.strokeText(name, txx, syy + 0.5);
      ctx.fillStyle = cap ? '#FFF3CF' : 'rgba(255,255,255,.92)'; ctx.fillText(name, txx, syy + 0.5);
    }
  }
  if(!provNames) return;
  // gewone provincie: alleen de naam, klein en gedimd, als hij erin past
  ctx.font = '500 ' + (10.5*u).toFixed(1) + 'px ' + FONT_UI;
  for(const p of PIDS){
    if(STAR[p] >= 2 || !inV(p)) continue;
    const b = BBOX[p], pw = (b[2] - b[0])/k, t = P[p].n.replace(/ e\.o\.$/, ''), tw = ctx.measureText(t).width;
    if(tw > pw*0.92) continue;
    const [sx, sy] = scr(p); if(hit(sx - tw/2 - 3*u, sy - 6*u, sx + tw/2 + 3*u, sy + 6*u)) continue;
    taken.push([sx - tw/2 - 3*u, sy - 6*u, sx + tw/2 + 3*u, sy + 6*u]);
    ctx.lineWidth = 2.6; ctx.strokeStyle = 'rgba(13,19,36,.5)'; ctx.strokeText(t, sx - tw/2, sy);
    ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillText(t, sx - tw/2, sy);
  }
}
// landnamen: groot, gespatieerd, met een donkere rand zodat ze op elke kleur leesbaar zijn; geeft de bezette vakken terug
// Staat er een 3D-gebouw, een stadsnaam of een andere landnaam op de plek van de naam, dan schuift hij net genoeg omhoog, omlaag of opzij.
let LPOS = {L:null, id:'', l:[]};
const NAAM_MIN = 15;   // een klein land krijgt altijd een leesbare naam, maar ingezoomd niet groter dan dit: anders staat LUXEMBURG over heel België
const NAAM_OPZIJ = [0, 0.2, -0.2, 0.4, -0.4, 0.6, -0.6];   // zoveel van zijn breedte mag een naam opzij, als boven en onder alles vol staat
const labelFont = (ctx, fs) => { ctx.font = '700 ' + fs.toFixed(1) + 'px ' + FONT_UI; if('letterSpacing' in ctx) ctx.letterSpacing = (fs*0.09).toFixed(1) + 'px'; };
// welk deel van de naam ligt op deze plek boven een ander land? Oneindig als er niets boven het eigen land ligt: zo belandt een naam nooit bij de buren (boven zee mag wel)
const naamVreemd = (l, x, y, w, cam, bw, bh) => { let eigen = 0, ander = 0; for(const f of [-0.4, -0.2, 0, 0.2, 0.4]){ const p = fxeProvAt((x + f*w - bw/2)*cam.k + cam.cx, (y - bh/2)*cam.k + cam.cy); if(p) ownerNow(p) === l.c ? eigen++ : ander++; } return ander && !eigen ? Infinity : ander/5; };
function labelPos(ctx, cam, bw, bh, weer){   // weer = bij het bijwerken van één provincie: dezelfde plekken als toen de hele kaart getekend werd
  const id = [cam.cx, cam.cy, cam.k, bw, bh].join(); if(weer && LPOS.L === LABELS && LPOS.id === id) return LPOS.l;
  const uit = [], vak = typeof objVakken === 'function' ? objVakken(cam, bw, bh) : [];
  for(const l of LABELS){
    const fs = clamp(l.fs/cam.k, Math.min(NAAM_MIN*REM/16, l.min/cam.k), 64), x0 = (l.x - cam.cx)/cam.k + bw/2, y0 = (l.y - cam.cy)/cam.k + bh/2; let x = x0, y = y0, w = 0;
    if(fs < 7.5 || x < -300 || x > bw + 300 || y < -60 || y > bh + 60) continue;
    const deep = fs > 34;   // ver ingezoomd: de landnaam mag de steden en fiches niet overschreeuwen
    if(!deep){
      labelFont(ctx, fs); w = ctx.measureText(l.t).width; const h = fs*0.84, M = clamp(fs*1.3, 26, 40), MM = M + 30*REM/16, na = vak.filter(v => v[0] < x0 + 1.1*w && v[2] > x0 - 1.1*w && v[1] < y0 + h/2 + MM && v[3] > y0 - h/2 - MM);
      const vol = (a, b) => { let n = 0; for(const v of na){ const ox = Math.min(a + w/2, v[2]) - Math.max(a - w/2, v[0]), oy = Math.min(b + h/2, v[3]) - Math.max(b - h/2, v[1]); if(ox > 0 && oy > 0) n += ox*oy*(v[4] || 1); } return n/(w*h); };   // welk deel van de naam bedekt is
      let best = na.length ? vol(x0, y0) : 0; if(best > 0.02) for(const z of NAAM_OPZIJ) for(let d = z ? 0 : 4; d <= MM; d += 4) for(const e of d ? [d, -d] : [0]){
        const X = x0 + z*w, Y = y0 + e; let c = vol(X, Y) + Math.abs(z)*0.4 + d*0.0035 + Math.max(0, d - M)*0.002; if(c < best && (z || d > 12)) c += naamVreemd(l, X, Y, w, cam, bw, bh)*0.15; if(c < best){ best = c; x = X; y = Y; } }
      vak.push([x - w/2, y - h/2, x + w/2, y + h/2]);
    }
    uit.push({t:l.t, fs, x, y, w, deep});
  }
  if('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  LPOS = {L:LABELS, id, l:uit}; return uit;
}
function drawLabels(ctx, cam, bw, bh, rx0, ry0, rx1, ry1){
  const deel = rx0 !== undefined, taken = [], L = labelPos(ctx, cam, bw, bh, deel), k = cam.k;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  for(const {t, fs, x, y, w, deep} of L){
    if(!deep) taken.push([x - w/2, y - fs*0.42, x + w/2, y + fs*0.42]);
    if(deel){ const hw = fs*t.length*0.36*k, hh = fs*0.7*k, lx = (x - bw/2)*k + cam.cx, ly = (y - bh/2)*k + cam.cy; if(lx + hw < rx0 || lx - hw > rx1 || ly + hh < ry0 || ly - hh > ry1) continue; }
    labelFont(ctx, fs);
    ctx.lineWidth = Math.max(2.2, fs*0.2); ctx.strokeStyle = deep ? 'rgba(13,19,36,.4)' : 'rgba(13,19,36,.78)'; ctx.strokeText(t, x, y);
    ctx.fillStyle = deep ? 'rgba(255,255,255,.5)' : 'rgba(255,255,255,.88)'; ctx.fillText(t, x, y);
  }
  if('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  return taken;
}

/* ================= camera ================= */
const V = {cx:575, cy:475, k:1};
let REM = 16, viewDirty = true;
const cw = () => CW || innerWidth;
const chh = () => CH || innerHeight;
function kFit(){ return Math.max(W/cw(), H/chh()) * 1.03; }
function clampView(){ V.k = clamp(V.k, 0.04, kFit()*1.45); V.cx = clamp(V.cx, 0, W); V.cy = clamp(V.cy, 0, H); }
function applyView(){ viewDirty = true; overDirty = true; }
// soepel naar een nieuwe camerastand (ease-out, 380 ms); met instant=true meteen
let TW = null;
function tweenView(cx, cy, k, instant){
  const t = {cx, cy, k};
  const save = {cx:V.cx, cy:V.cy, k:V.k};
  Object.assign(V, t); clampView(); const tgt = {cx:V.cx, cy:V.cy, k:V.k}; Object.assign(V, save);
  if(instant || !CV || (Math.abs(tgt.cx - V.cx) < 1e-6 && Math.abs(tgt.cy - V.cy) < 1e-6 && Math.abs(tgt.k - V.k) < 1e-9)){ Object.assign(V, tgt); TW = null; clampView(); applyView(); baseDirty = true; return; }
  TW = {from:{cx:V.cx, cy:V.cy, k:V.k}, to:tgt, t0:performance.now(), ms:380};
}
function tweenStep(now){
  if(!TW) return false;
  const a = clamp((now - TW.t0) / TW.ms, 0, 1), e = 1 - Math.pow(1 - a, 3);   // nooit vóór het begin: een beeldtijd van vóór de start (na een hapering) zou de camera ver terug extrapoleren (zoom 0)
  const lk = Math.exp(Math.log(TW.from.k) + (Math.log(TW.to.k) - Math.log(TW.from.k)) * e);   // zoom logaritmisch
  V.k = lk; V.cx = TW.from.cx + (TW.to.cx - TW.from.cx) * e; V.cy = TW.from.cy + (TW.to.cy - TW.from.cy) * e;
  applyView();
  if(a >= 1){ TW = null; clampView(); baseDirty = true; }
  return true;
}
function fitBox(x0, y0, x1, y1, pad, instant){
  const dockH = ($('dock').offsetHeight || 60);
  const k = Math.max((x1-x0)/cw(), (y1-y0)/Math.max(120, chh() - dockH*1.2)) * (pad || 1.12);
  tweenView((x0+x1)/2, (y0+y1)/2 + dockH*0.4*k, k, instant);
}
function fitAll(instant){ tweenView(W/2, H/2 + 10, kFit(), instant); }
function fitCountry(c){
  const ps = PIDS.filter(p => ownerNow(p) === c);
  if(!ps.length) return;
  const cap = CN[c].cap;
  const near = ps.filter(p => dist(p, cap)*KM < 2600);
  const use = near.length ? near : ps;
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  for(const p of use){ const [x,y] = P[p].a; x0=Math.min(x0,x); y0=Math.min(y0,y); x1=Math.max(x1,x); y1=Math.max(y1,y); }
  const m = Math.max(40, 200/KM);   // rand om het land: ruim genoeg voor de buren, krap genoeg om je eigen troepen uit elkaar te houden
  fitBox(x0-m, y0-m, x1+m, y1+m, 1.1);
}
// vredesconferentie: zet het verslagen land in het vrije deel van het scherm, naast of boven de kaart met eisen
function fitConf(e){
  if(STIL || NET.door) return;   // het beeld schuift alleen voor wie zelf koos
  const ps = baseOf(e); if(!ps.length) return;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for(const p of ps){ const [x, y] = P[p].a; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const m = Math.max(30, 200/KM); x0 -= m; y0 -= m; x1 += m; y1 += m;
  const wide = cw() >= 900, cardW = Math.min(25*REM, cw() - 32) + 40, cardH = Math.min(chh()*0.6, 36*REM) + 5*REM;
  const aw = wide ? cw() - cardW : cw() - 32, ah = wide ? chh() - 9*REM : Math.max(120, chh() - cardH - 4*REM);
  const k = Math.max((x1 - x0)/aw, (y1 - y0)/ah) * 1.08;
  const sx = wide ? aw/2 : cw()/2, sy = wide ? chh()/2 - 2*REM : 3.5*REM + ah/2;
  tweenView((x0 + x1)/2 - (sx - cw()/2)*k, (y0 + y1)/2 - (sy - chh()/2)*k, k);
}
function zoomAt(clientX, clientY, f){
  TW = null;
  const r = stage.getBoundingClientRect();
  const ox = clientX - r.left - r.width/2, oy = clientY - r.top - r.height/2;
  const sx = V.cx + ox*V.k, sy = V.cy + oy*V.k;
  V.k = clamp(V.k / f, 0.04, kFit()*1.45);
  V.cx = sx - ox*V.k; V.cy = sy - oy*V.k;
  clampView(); applyView();
}
const toScreen = (x, y) => [(x - V.cx)/V.k + CW/2, (y - V.cy)/V.k + CH/2];
function toMap(clientX, clientY){
  const r = stage.getBoundingClientRect();
  return [V.cx + (clientX - r.left - CW/2)*V.k, V.cy + (clientY - r.top - CH/2)*V.k];
}
function provinceAt(clientX, clientY){
  if(!DATA) return null;
  const [mx, my] = toMap(clientX, clientY);
  for(let i = PIDS.length - 1; i >= 0; i--){
    const p = PIDS[i], b = BBOX[p];
    if(mx < b[0] || mx > b[2] || my < b[1] || my > b[3]) continue;
    if(hitCtx.isPointInPath((HD && HDP[p]) || PATH[p], mx, my, 'evenodd')) return p;
  }
  return null;
}
