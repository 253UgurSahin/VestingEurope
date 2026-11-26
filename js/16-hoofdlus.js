'use strict';
/* ================= hoofdlus ================= */
let lastT = performance.now(), lastOver = 0, lastUI = 0, lastPaint = 0, overCost = 0, FT = 16;
let ERRN = 0;
function onError(err, where){
  ERRN++;
  try{ console.error('[Vesting Europa] ' + where + ':', err); }catch(_){}
  if(ERRN <= 3){
    if(G && !G.over){ G.paused = true; try{ autosave(); }catch(_){} }
    toast('Er ging iets mis (' + where + '). Het spel is gepauzeerd en opgeslagen; speel verder of herlaad de pagina.', 'war', 'err');
  }
}
addEventListener('error', e => onError(e.error || e.message, 'fout'));
addEventListener('unhandledrejection', e => onError(e.reason, 'belofte'));
function frame(t){
  try{ frameBody(t); }catch(err){ onError(err, 'spellus'); }
  requestAnimationFrame(frame);
}
function frameBody(t){
  const dt = Math.min(0.25, (t - lastT)/1000); FT = FT*0.9 + Math.min(250, t - lastT)*0.1; lastT = t;
  if(G && !G.paused && !G.over){ advance(dt * DPS[G.speed]); overDirty = true; }
  if(DATA && CW){
    const tweening = tweenStep(t);
    const tr = baseTransform();
    const interacting = ptrs.size > 0 || t - lastWheel < 180 || tweening;
    if(!CV) renderBase();
    else if(tr && !tr.still){
      const out = Math.abs(tr.tx) > OS*CW*0.85 || Math.abs(tr.ty) > OS*CH*0.85 || tr.f < 0.7 || tr.f > 1.25;
      if(!interacting) renderBase();
      else if(out && t - lastBase > 120) renderBase(true);
    }
    else if(baseDirty && !interacting) renderBase();
    else if(mapDirty && !interacting && t - lastBase > BASE_MS) renderBase();
    else if(DIRTYP.size && !interacting && tr && tr.still && t - lastPaint > (CV.k > 1.2 ? 500 : 220)){ if(DIRTYP.size > 60) renderBase(); else paintProvinces(); lastPaint = t; }
    else if(labelsDirty && !interacting && t - lastBase > ((G && !G.paused) ? 60000 : 1500)) renderBase();
    if(FX.length) overDirty = true;
    const overMs = (G && !G.paused) ? (isTouch ? 50 : 33) * (overCost > 8 || FT > 45 ? (FT > 70 ? 2.5 : 1.6) : 1) : 0;
    if((overDirty || viewDirty) && t - lastOver >= overMs){ const t1 = performance.now(); renderOver(); overCost = overCost*0.8 + (performance.now() - t1)*0.2; lastOver = t; viewDirty = false; }
  }
  if(t - lastUI > 300){ renderBar(); renderStrip(); renderSheet(); renderEnd(); renderCard(); lastUI = t; }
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
    } else { allFills(); fitAll(true); renderAll(); }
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
