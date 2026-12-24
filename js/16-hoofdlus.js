'use strict';
/* ================= hoofdlus ================= */
let OV = null, lastT = performance.now(), lastOver = 0, lastUI = 0, lastPaint = 0, overCost = 0, FT = 16;
let ERRN = 0;
function onError(err, where){
  ERRN++;
  try{ console.error('[Vesting Europa] ' + where + ':', err); }catch(_){}
  if(NET.rol === 'gast' && G){ NET.wil = true; NET.q++; NET.qt = netNu(); return; }   // als gast: vraag de hele stand opnieuw
  if(ERRN <= 3){
    if(G && !G.over){ G.paused = true; try{ autosave(); }catch(_){} }
    toast('Er ging iets mis (' + where + '). Het spel is gepauzeerd en opgeslagen; speel verder of herlaad de pagina.', 'war', 'err');
  }
}
addEventListener('error', e => onError(e.error || e.message, 'fout'));
addEventListener('unhandledrejection', e => onError(e.reason, 'belofte'));
/* ---- de grafische kaart is weg geweest ----
   Loopt de grafische kaart vast, dan begint de browser opnieuw (het scherm is even zwart) en zijn alle tekenvlakken leeg. De browser zet ze weer
   klaar, maar tekent niets terug: dat doen we hier. Alles wat in een los plaatje bewaard was, maken we opnieuw; het spel zelf merkt er niets van. */
const HST = {vuil:false, t:-1e9, weg:0};
const HSTVL = [baseC, baseB, undC, drwC, FG.top, overC, fxjC, fxjCC, $('mmc')], hstDood = () => [bctx, bctxB, octx, uctx, tctx].some(c => c.isContextLost && c.isContextLost());
function hstWeg(){   // weer een keer vastgelopen: kleinere tekenvlakken, dan gebeurt het minder snel nog eens
  HST.vuil = true; const t = performance.now(); if(document.hidden || t - HST.t < 5000) return; HST.t = t; HST.weg++;
  HSTKW = Math.min(2, HSTKW + 1); try{ localStorage.setItem('ve_gpu', JSON.stringify({kw:HSTKW, t:Date.now()})); }catch(e){}
}
function hstTeken(){
  HST.vuil = false; SEAPAT = HATCH = OWNPAT = TPAT = GLOWC = GLOWC2 = GLOWC3 = fxjCloudS = null; TPAT_S = 0; for(const k in DPAT) delete DPAT[k]; for(const k in VUR) delete VUR[k];
  BWP.clear(); bwPn = 0; O3PL.clear(); LWG.m = null; MM.land = null; MM.w = 0; MM.full = true; if(NZG) NZG.sig = ''; UND.map = null; FG.topvol = true;
  BDPR = 0; sizeCanvases(); if(DATA){ if(!CV) renderBase(); undDraw(); } viewDirty = overDirty = true; lastOver = 0;
}
for(const c of HSTVL) if(c){ c.addEventListener('contextlost', hstWeg); c.addEventListener('contextrestored', () => { HST.vuil = true; }); }
if(!('oncontextlost' in baseC)){ let weg = 0; document.addEventListener('visibilitychange', () => { if(document.hidden) weg = Date.now(); else if(weg && Date.now() - weg > 15000) HST.vuil = true; }); }   // oudere browsers melden het niet: na lang weg zijn voor de zekerheid opnieuw tekenen
function frame(t){
  try{ frameBody(t); }catch(err){ onError(err, 'spellus'); }
  requestAnimationFrame(frame);
}
function frameBody(t){
  const dt = Math.min(0.25, (t - lastT)/1000); FT = FT*0.9 + Math.min(250, t - lastT)*0.1; lastT = t;
  if(G && !G.paused && !G.over){ NET.rol === 'gast' ? netGlij(dt) : advance(dt * DPS[G.speed]); overDirty = true; }
  if(HST.vuil && CW && !hstDood()) hstTeken();
  if(DATA && CW){
    const tweening = tweenStep(t); let vers = false;
    mapFrame(t, tweening);
    if(FX.length || NET.rol && NET.pings.length) overDirty = true;
    // de tekenlaag schuift met de kaart mee (transform) en wordt minder vaak opnieuw getekend: fiches en kaart blijven zo altijd gelijk lopen
    const slow = overCost > 8 || FT > 45 ? (FT > 70 ? 2.5 : 1.6) : 1, overMs = (G && !G.paused) ? Math.max((isTouch ? 50 : 33) * slow, overCost*5) : t - lastMove < 130 ? (isTouch ? 60 : 24) * slow : 0;   // ze krijgt nooit meer dan een vijfde van de tijd
    if(kijkLand() !== KIJKT) overDirty = true;   // een ander land bekeken
    if((overDirty || viewDirty) && t - lastOver >= overMs){ const t1 = performance.now(); renderOver(); overCost = overCost*0.8 + (performance.now() - t1)*0.2; lastOver = t; viewDirty = false; OV = {cx:V.cx, cy:V.cy, k:V.k}; vers = true; if(drwC.style.transform) drwC.style.transform = FG.top.style.transform = ''; }
    else if(viewDirty && OV){ camTransform(drwC, OV); FG.top.style.transform = drwC.style.transform; }
    fgBeeld(t, vers);   // de 3D-figuren: die bewegen op volle snelheid
  }
  if(t - lastUI > 300){ renderBar(); renderStrip(); renderSheet(); renderEnd(); renderCard(); renderArmies(); renderOl(); lastUI = t; }
  mapTick(t);   // kaartmodi en minimap
}
function measure(){ REM = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; }
new ResizeObserver(() => { measure(); sizeCanvases(); if(DATA){ clampView(); applyView(); } }).observe(stage);
if(document.fonts && document.fonts.ready) document.fonts.ready.then(() => { baseDirty = true; overDirty = true; });

window.claude?.hot?.snapshot(() => ({G, V:{...V}, map:MAPNAME, diff:UI.diff}));
async function boot(data){
  measure(); sizeCanvases();
  requestAnimationFrame(t => { lastT = t; frame(t); });
  const saved = data && data.G && data.G.v === 5 && data.map && MAPS[data.map] ? data : null;
  if(data && typeof data.diff === 'number') UI.diff = data.diff;
  UI.loading = true; renderAll();
  try{
    await loadMap(saved ? saved.map : 'europe');
    UI.loading = false;
    if(saved && validSave(saved)){
      G = saved.G; onGameLoaded(false);
      if(saved.V){ Object.assign(V, saved.V); clampView(); applyView(); }
    } else { allFills(); fitAll(true); renderAll(); netStart(); }
  }catch(err){ UI.loading = false; UI.err = String(err.message || err); renderAll(); }
}
if(window.claude?.hot?.ready) window.claude.hot.ready(boot);
else boot(window.claude?.hot?.data ?? {});
window.__VE = { V, get errs(){ return ERRN; }, orderMove: p => orderMove(p), view: () => { clampView(); applyView(); }, dbgHit: (x, y) => [hitAt(x, y), ownStackAt(x, y)], get groups(){ return GROUPS; }, toScreen: (x, y) => toScreen(x, y), sup: p => SUP[p], cap: c => armyCap(c), get hd(){ return !!HD; }, get cvl(){ return CVL; }, fitAll: () => fitAll(), renderBase: () => { const t = performance.now(); renderBase(); return performance.now() - t; }, get G(){ return G; }, newGame: (c, d) => { newGame(c, d ?? 1); onGameLoaded(true); }, advance: d => advance(d), UI, declare, switchMap, doDrop, orderAir, unitById, meterOf, settle, resolveCard, dealInfo, playerDeal, occBy, starSum, cardOpen, get STAR(){ return STAR; },
  get MAP(){ return {P, CIDS, PIDS, CN, KM, provinces:P, adj:ADJ}; } };
// offline spelen en installeren als app: alleen op een echte website (niet vanaf een los bestand of in een ingesloten voorbeeld)
if('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && window.top === window.self){
  addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}
