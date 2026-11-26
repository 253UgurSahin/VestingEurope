'use strict';
/* ================= laden, opslaan, wisselen ================= */
async function switchMap(name, force){
  if(MAPNAME === name && !force && DATA) return;
  UI.loading = true; UI.pick = null; stripSig = null; renderAll();
  try{
    await loadMap(name);
    UI.loading = false; UI.err = null;
    G = null; allFills(); fitAll(true);
  }catch(err){
    UI.loading = false; UI.err = String(err.message || err);
  }
  stripSig = null; renderAll();
}
let saveFailed = false;
function autosave(manual){   // geeft terug of het gelukt is
  if(!G || G.over) return false;
  menuSave = undefined;
  try{
    const cur = localStorage.getItem(SAVE_KEY);
    if(cur) localStorage.setItem(SAVE_KEY + '.bak', cur);   // vorige versie als reserve
    localStorage.setItem(SAVE_KEY, JSON.stringify({map:MAPNAME, name:CN[G.player].name, G}));   // name: het hoofdmenu kent de landnaam ook als deze kaart nog niet geladen is
    saveFailed = false;
    return true;
  }catch(e){
    if(!saveFailed || manual){ saveFailed = true; sheetSig = ''; toast('Opslaan lukt niet (opslag vol of geblokkeerd in privémodus): je voortgang blijft alleen in dit venster', 'war', 'save'); }
    return false;
  }
}
// is dit een bruikbaar opgeslagen spel voor de geladen kaart? Repareert kleine gebreken, weigert kapotte data
function validSave(s){
  if(!s || typeof s !== 'object' || !s.G || typeof s.G !== 'object' || s.G.v !== 5 || !MAPS[s.map]) return false;
  const g = s.G;
  if(!g.ctrl || !g.nations || !Array.isArray(g.units) || !CN[g.player]) return false;
  if(!PIDS.every(p => p in g.ctrl && CN[g.ctrl[p]])) return false;
  if(!CIDS.every(c => g.nations[c] && typeof g.nations[c] === 'object')) return false;
  if(!Number.isFinite(g.day) || g.day < 0) return false;
  g.units = g.units.filter(u => u && P[u.loc] && CN[u.c] && Number.isFinite(u.hp) && (u.tp in ITEMS || FIXT[u.tp] || !u.tp));
  g.air = Array.isArray(g.air) ? g.air.filter(w => w && P[w.base] && CN[w.c] && AIR[w.t]) : [];
  for(const u of g.units){ if(!(u.hp > 0 && u.hp <= 100)) u.hp = clamp(u.hp || 100, 1, 100); if(!Array.isArray(u.path)) u.path = []; if(!Number.isFinite(u.prog)) u.prog = 0; }
  g.fac ||= {}; g.dmg ||= {}; g.forts ||= {}; g.wars ||= {}; g.battles = []; g.frac = Number.isFinite(g.frac) ? g.frac : 0;
  for(const p of PIDS) if(!Number.isFinite(g.fac[p])) g.fac[p] = 0;
  for(const k of Object.keys(g.wars)){ const [a, b] = k.split('|'); if(!CN[a] || !CN[b] || a === b) delete g.wars[k]; }
  if(!Number.isFinite(g.nid)) g.nid = g.units.reduce((m, u) => Math.max(m, u.id || 0), 0) + 1;
  if(!Number.isFinite(g.speed) || g.speed < 1 || g.speed > 4) g.speed = 1;
  return true;
}
function autosaveIdle(){ if(window.requestIdleCallback) requestIdleCallback(() => autosave(), {timeout:2000}); else setTimeout(autosave, 0); }
async function loadSaved(){
  const s = readSave();
  if(!s || !s.G || s.G.v !== 5 || !MAPS[s.map]){ toast('Opgeslagen spel kon niet worden geladen', 'war'); return; }
  try{
    UI.loading = true; renderAll();
    await loadMap(s.map);
    UI.loading = false;
    if(!validSave(s)){ UI.loading = false; toast('Dit opgeslagen spel hoort bij een oude ' + MAPS[s.map].name.toLowerCase() + 'kaart of is beschadigd en kan niet worden geladen', 'war'); renderAll(); return; }
    const prevG = G;
    G = s.G; G.paused = true;
    // kaartverbindingen kunnen veranderd zijn: routes die niet meer bestaan worden geschrapt
    for(const u of G.units || []){
      let ok = true, x = u.loc;
      for(const nx of u.path || []){ if(!ADJ[x] || !ADJ[x].includes(nx)){ ok = false; break; } x = nx; }
      if(!ok){ u.path = []; u.prog = 0; }
      if(u.att && !(ADJ[u.loc] || []).includes(u.att) && !u.air) u.att = null;
    }
    try{ onGameLoaded(true); }
    catch(err){ G = prevG; onError(err, 'laden'); if(G) onGameLoaded(false); else { allFills(); fitAll(); renderAll(); } }
  }catch(err){ UI.loading = false; toast('Opgeslagen spel kon niet worden geladen', 'war'); renderAll(); }
}
function clearToasts(){ $('toasts').innerHTML = ''; hideBanner(); }
function toMenu(){ if(G && !G.over) autosave(); UI.menuPage = 'main'; toPick(true); }   // terug naar het hoofdmenu (het spel is opgeslagen: Doorgaan)
function toPick(menu){
  clearToasts();
  if(menu !== true) UI.menuPage = 'pick';
  G = null; UI.pick = null; UI.sheet = null; UI.target = null; UI.info = null; UI.confirm = null; UI.winShown = false; clearSel();
  UI.mapMode = 'pol'; menuSave = undefined;   // de kaartmodus hoort bij het spel: menu, landkeuze en een nieuw spel beginnen in Politiek
  allFills(); fitAll(); stripSig = null; renderAll();
}
function onGameLoaded(focus){
  clearToasts(); warsChanged(); ownDirty = true; POWC = null; AIRBY = null;
  clearSel(); UI.info = null; UI.target = null; UI.sheet = null; UI.confirm = null; UI.winShown = false;
  RZ = ZONE_KM / KM; computeSupply(true); polInit(); buildIdx();   // eenheid-indexen meteen opbouwen: limieten en tellers kloppen ook vóór de eerste dagtik
  allFills(); stripSig = null; sheetSig = '';
  if(focus) fitCountry(G.player);
  renderAll();
  if(SET.strat && !SET.easy) stratInit();
  if(ezLoaded()) return;   // eenvoudige stand: generaal aan, uitleg bij het eerste spel
  if(G.day === 0) toast('Welkom in ' + cname(G.player) + '. Begin met de eerste stappen onderaan', '');
}
addEventListener('visibilitychange', () => { if(document.hidden) autosave(); });
addEventListener('pagehide', () => autosave());
