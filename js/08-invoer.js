'use strict';
/* ================= invoer ================= */
const ptrs = new Map();
let moved = 0, multi = false, box = null, dragOrd = null, lpTimer = 0, lpDone = false, lastTap = null, PTY = 'mouse';   // PTY: waarmee het laatst gedrukt is
const SPELING = e => e.pointerType === 'mouse' ? 6 : 12;   // een vinger beweegt altijd een beetje: tot zoveel beeldpunten is het tikken, daarna slepen
function ownStackAt(x, y){
  if(!G || G.over || UI.target) return null;
  const h = hitAt(x, y);
  if(h && h.ctr){ const g = GROUPS[h.ctr]; if(g && g.c === G.player) return {kind:'land', g}; }
  if(h && h.air){ const g = AGROUPS[h.air]; if(g && g.c === G.player) return {kind:'air', g}; }
  // ruimer voor vingers: ook de provincie zelf telt als je daar geselecteerde troepen hebt
  if(h && h.p && UI.sel.size){
    const ids = [...UI.sel].filter(id => { const u = unitById(id); return u && u.loc === h.p; });
    if(ids.length) return {kind:'land', g:{ids, key:null}};
  }
  return null;
}
overC.addEventListener('pointerdown', e => {
  PTY = e.pointerType || 'mouse';
  if(e.button !== 0 && e.pointerType === 'mouse') return;
  ptrs.set(e.pointerId, {x:e.clientX, y:e.clientY});
  clearTimeout(lpTimer); lpDone = false;
  if(ptrs.size === 1){
    moved = 0; multi = false; dragOrd = null;
    box = ((UI.kader || e.shiftKey && e.pointerType === 'mouse') && G && !G.over) ? {x0:e.clientX, y0:e.clientY, x1:e.clientX, y1:e.clientY} : null;
    if(!box){
      const st = ownStackAt(e.clientX, e.clientY);
      if(st){
        const sel = st.kind === 'land' ? UI.sel : UI.selAir;
        // slepen vanaf een geselecteerde stapel = bevel geven (anders schuift de kaart)
        if(st.g.ids.some(id => sel.has(id))) dragOrd = {kind:st.kind, key:st.g.key};
        else if(st.kind === 'land' && stratOn() && st.g.army && st.g.army.id === UI.army && !sel.size) dragOrd = {kind:'army', id:UI.army, van:st.g.loc};   // Commandant: slepen vanaf het gekozen leger = opdracht
        else if(st.kind === 'land' && e.pointerType === 'mouse' && stratOn()) dragOrd = {kind:'land', pak:st.g.ids, van:st.g.loc};   // met de muis: een figuur oppakken en op zijn doel loslaten, zonder eerst te kiezen
        // lang vasthouden = stapel toevoegen aan de selectie
        if(st.kind === 'land') lpTimer = setTimeout(() => {
          if(moved > 8 || ptrs.size !== 1) return;
          lpDone = true; UI.selAir = new Set(); UI.info = null; UI.gaf = false; UI.army = null;
          st.g.ids.forEach(id => UI.sel.add(id));
          try{ navigator.vibrate && navigator.vibrate(12); }catch(_){}
          toast(UI.sel.size + ' divisies geselecteerd', 'good', 'sel'); renderAll();
        }, 430);
      }
    }
  } else { multi = true; box = null; dragOrd = null; UI.dragTo = null; $('boxSel').hidden = true; clearTimeout(lpTimer); }
});
overC.addEventListener('pointermove', e => {
  if(!ptrs.has(e.pointerId)){ if(e.pointerType === 'mouse') hover(e); return; }
  const prev = ptrs.get(e.pointerId);
  if(box){
    box.x1 = e.clientX; box.y1 = e.clientY;
    moved += Math.abs(e.clientX - prev.x) + Math.abs(e.clientY - prev.y);
    ptrs.set(e.pointerId, {x:e.clientX, y:e.clientY});
    const b = $('boxSel'); b.hidden = false;
    b.style.left = Math.min(box.x0, box.x1) + 'px'; b.style.top = Math.min(box.y0, box.y1) + 'px';
    b.style.width = Math.abs(box.x1 - box.x0) + 'px'; b.style.height = Math.abs(box.y1 - box.y0) + 'px';
    return;
  }
  if(ptrs.size === 1){
    const dx = e.clientX - prev.x, dy = e.clientY - prev.y, rek = SPELING(e);
    moved += Math.abs(dx) + Math.abs(dy);
    if(moved > 8) clearTimeout(lpTimer);
    if(dragOrd && moved > rek){
      if(dragOrd.pak && !UI.sel.has(dragOrd.pak[0])){ selArmy(null); UI.sel = new Set(dragOrd.pak); renderAll(); }
      if(!overC.hasPointerCapture(e.pointerId)) try{ overC.setPointerCapture(e.pointerId); }catch(_){}
      const r = stage.getBoundingClientRect();
      UI.dragTo = {x:e.clientX - r.left, y:e.clientY - r.top, p:provinceAt(e.clientX, e.clientY), army:dragOrd.kind === 'army' ? dragOrd.id : null};
      HOVER = UI.dragTo.p; overDirty = true; hideTip();
      ptrs.set(e.pointerId, {x:e.clientX, y:e.clientY});
      return;
    }
    if(moved > rek){
      if(!overC.hasPointerCapture(e.pointerId)) try{ overC.setPointerCapture(e.pointerId); }catch(_){}
      overC.classList.add('dragging'); TW = null;
      V.cx -= dx*V.k; V.cy -= dy*V.k; clampView(); applyView();
      hideTip(); HOVER = null;
    }
  } else if(ptrs.size === 2){
    const pts = [...ptrs.values()];
    const other = pts.find(p => p !== prev) || pts[1];
    const d0 = Math.hypot(prev.x - other.x, prev.y - other.y);
    const d1 = Math.hypot(e.clientX - other.x, e.clientY - other.y);
    if(d0 > 0) zoomAt((e.clientX + other.x)/2, (e.clientY + other.y)/2, d1/d0);
    moved += 20;
  }
  ptrs.set(e.pointerId, {x:e.clientX, y:e.clientY});
});
function hitAt(x, y){
  const r = stage.getBoundingClientRect();
  const sx = x - r.left, sy = y - r.top;
  for(let i = HITS.length - 1; i >= 0; i--){
    const h = HITS[i];
    if(sx >= h.x0 && sx <= h.x1 && sy >= h.y0 && sy <= h.y1) return h.kind === 'air' ? {air:h.key, loc:h.loc} : h.kind === 'fleet' ? {fleet:h.key} : {ctr:h.key, loc:h.loc};
  }
  const p = provinceAt(x, y);
  return p ? {p} : {sea:true};
}
const ptrUp = e => {
  const had = ptrs.has(e.pointerId);
  ptrs.delete(e.pointerId);
  clearTimeout(lpTimer);
  if(!ptrs.size) overC.classList.remove('dragging');
  const dOrd = dragOrd; dragOrd = null;
  if(UI.dragTo){ UI.dragTo = null; HOVER = null; overDirty = true; }
  if(!had || e.type === 'pointercancel') return;
  if(lpDone){ lpDone = false; return; }
  if(dOrd && moved > SPELING(e) && !multi){
    const p = provinceAt(e.clientX, e.clientY);
    if(p && p !== dOrd.van){ if(dOrd.kind === 'army') cmdDrop(dOrd.id, p); else if(dOrd.kind === 'air') orderAir(p); else orderMove(p); }
    return;
  }
  if(box){
    const b = box; box = null; $('boxSel').hidden = true;
    if(UI.kader || moved > 8){ boxSelect(b); return; }
  }
  if(ptrs.size || multi || moved > SPELING(e)) return;
  if(e.pointerType !== 'mouse'){
    const now = performance.now();
    if(lastTap && now - lastTap.t < 300 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30){
      lastTap = null; zoomAt(e.clientX, e.clientY, 1.9); return;   // dubbel tikken = inzoomen
    }
    lastTap = {t: now, x: e.clientX, y: e.clientY};
  }
  const h = hitAt(e.clientX, e.clientY);
  if(!h) return;
  if(h.air) onAirGroup(h.air, e);
  else if(h.ctr) onCounter(h.ctr, e);
  else if(h.fleet && G && !G.over && !UI.target && !UI.sel.size && !UI.selAir.size){ { const was = UI.fleet === h.fleet; selArmy(null); UI.fleet = was ? null : h.fleet; } UI.airp = null; UI.info = null; UI.off = null; UI.seaz = null; UI.sheet = null; renderAll(); }   // vloot op de kaart
  else if(h.p) onProvince(h.p, e);
  else onSea(e);
};
overC.addEventListener('pointerup', ptrUp);
overC.addEventListener('pointercancel', ptrUp);
overC.addEventListener('pointerleave', e => { if(e.pointerType === 'mouse'){ hideTip(); if(HOVER){ HOVER = null; overDirty = true; } } });
stage.addEventListener('wheel', e => { e.preventDefault(); lastWheel = performance.now(); zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0017)); if(e.pointerType !== 'touch'){ tipT = 0; hover(e); } }, {passive:false});   // na zoomen ligt er een andere provincie onder de muis
stage.addEventListener('pointerleave', () => { hideTip(); if(HOVER){ HOVER = null; overDirty = true; } });
overC.addEventListener('contextmenu', e => {
  e.preventDefault();
  if(!G || G.over || (e.pointerType || PTY) !== 'mouse') return;   // lang vasthouden met een vinger geeft ook een contextmenu: dat is geen bevel
  const h = hitAt(e.clientX, e.clientY);
  const p = h && (h.p || h.loc);
  if(!p) return;
  if(UI.selAir.size) orderAir(p);
  else if(UI.sel.size) orderMove(p);
  else if(stratOn() && armyBy(UI.army)) cmdDrop(UI.army, p);
});
addEventListener('keydown', e => hudKey(e));   // alle sneltoetsen: zie het blok "spelschil"
function boxSelect(b){
  const r = stage.getBoundingClientRect();
  const x0 = Math.min(b.x0, b.x1) - r.left, x1 = Math.max(b.x0, b.x1) - r.left, y0 = Math.min(b.y0, b.y1) - r.top, y1 = Math.max(b.y0, b.y1) - r.top;
  const ids = [];
  for(const g of Object.values(GROUPS)){
    if(g.c !== G.player) continue;
    if(g.sx >= x0 && g.sx <= x1 && g.sy >= y0 && g.sy <= y1) ids.push(...g.ids);
  }
  selArmy(null); UI.sel = new Set(ids);
  if(ids.length) (G.fs ||= {}).kies = 1; else toast('Geen troepen van jou in dit vak', '', 'sel');
  stripSig = null; AB.sig = ''; renderAll();
}
function onSea(e){
  if(!G){ UI.pick = null; renderAll(); return; }
  if(e && G.navy && !UI.target && !UI.sel.size && !UI.selAir.size){ const [mx, my] = toMap(e.clientX, e.clientY), z = seaAt(mx, my); if(z >= 0){ if(UI.fleet && !UI.gaf){ act('vloot', UI.fleet, 'z', z); UI.gaf = true; sfx('order'); toast(navZones()[z].nm, 'good', 'fleet'); renderAll(); return; } UI.seaz = UI.seaz === z ? null : z; UI.info = null; UI.off = null; UI.army = null; UI.fleet = null; stripSig = null; renderAll(); return; } }   // strategische stand: kaartje van het zeegebied
  UI.seaz = null; UI.off = null;
  if(UI.target){ UI.target = null; renderAll(); return; }
  clearSel(); UI.info = null; renderAll();
}
function onCounter(key, e){
  if(!G || G.over) return;
  const g = GROUPS[key];
  if(!g) return;
  if(NET.rol && e.altKey){ netWijsAan('kijk', g.loc); return; }
  if(stratOn() && cmdCounter(g, e)) return;   // Commandant: het hele leger kiezen
  if(g.c !== G.player || UI.target || UI.selAir.size){ onProvince(g.loc, e); return; }
  UI.gaf = false; UI.army = null; if(e.shiftKey){ g.ids.forEach(id => UI.sel.add(id)); }
  else {
    const same = g.ids.length && g.ids.every(id => UI.sel.has(id)) && UI.sel.size === g.ids.length;
    UI.sel = same ? new Set() : new Set(g.ids);
  }
  UI.selAir = new Set(); UI.info = null; renderAll();
}
function onAirGroup(key, e){
  if(!G || G.over) return;
  const g = AGROUPS[key];
  if(!g) return;
  if(g.c !== G.player || UI.target){ onProvince(g.loc, e); return; }
  if(UI.selAir.size && !e.shiftKey && g.ids.every(id => UI.selAir.has(id))){ UI.selAir = new Set(); }
  else { if(!e.shiftKey) UI.selAir = new Set(); g.ids.forEach(id => UI.selAir.add(id)); }
  UI.sel = new Set(); UI.info = null; renderAll();
}
function onProvince(p, e){
  if(G) UI.seaz = null;
  if(!G){ UI.pick = ownerNow(p); renderAll(); return; }
  if(G.over) return;
  if(NET.rol && e && e.altKey){ netWijsAan('kijk', p); return; }   // samen spelen: Alt+klik = kijk hier
  if(UI.sel.size && UI.gaf && !UI.target) clearSel();   // het bevel is al gegeven: dit is weer een gewone tik
  if(stratOn() && cmdProvince(p)) return;   // Commandant: doel van een leger, bouwplek of het provinciekaartje (13d)
  if(UI.target){
    if(UI.target === 'drop'){
      const ps = [...UI.sel].filter(id => { const u = unitById(id); return u && u.t === 'para' && canDrop(u, p); }), n = act('spring', ps, p) && ps.length;
      if(n){ toast(n + (n === 1 ? ' divisie parachutisten' : ' divisies parachutisten') + ' landen in ' + plek(p), 'good'); UI.target = null; renderAll(); }
      else toast(stratOn() && atWar(G.player, G.ctrl[p]) && !paraAir(G.player, p) ? 'Geen luchtoverwicht boven ' + plek(p) + ': je jagers moeten daar sterker zijn dan die van de vijand' : 'Kies een gemarkeerde vijandelijke provincie binnen ' + PARA_KM + ' km', 'war', 'bad');
      return;
    }
    if(validTarget(G.player, UI.target, p)){ act('spec', UI.target, p); UI.target = null; renderAll(); }
    else toast(UI.target === 'bunker' ? 'Kies een eigen provincie' : 'Geen geldig doel binnen bereik', 'war', 'bad');
    return;
  }
  if(UI.selAir.size){ orderAir(p); return; }
  if(UI.sel.size){ orderMove(p); return; }
  const mine = G.units.filter(u => u.c === G.player && u.loc === p);
  if(mine.length){ UI.sel = new Set(mine.map(u => u.id)); UI.info = null; renderAll(); return; }
  UI.info = (UI.info === p) ? null : p; UI.confirm = null; renderAll();
}
function orderMove(p){
  if(UI.hintN < 4){ UI.hintN++; try{ localStorage.setItem('ve_hint_sel', UI.hintN); }catch(e){} }
  const {ok, fail, go} = act('loop', [...UI.sel], p) || {ok:0, fail:0, go:[]}, goers = go.map(unitById).filter(Boolean);
  if(ok) sfx(G.ctrl[p] !== G.player && atWar(G.player, G.ctrl[p]) ? 'attack' : 'order');
  // verwachting tonen bij een aanval op een verdedigde provincie
  const tc = G.ctrl[p];
  if(goers.length && tc !== G.player && atWar(G.player, tc)){
    const o = battleOdds(goers, p);
    toast((o.n ? 'Aanval ' : 'Opmars naar ') + plek(p) + ': ' + oddsTxt(o), !o.n || o.r >= 1 ? 'good' : 'war', 'odds');
  }
  if(G.navy) outer: for(const u of goers){ let pr = u.loc; for(const q of u.path){ if(SEA.has(ek(pr, q)) && G.ctrl[q] !== G.player && atWar(G.player, G.ctrl[q])){ const b = navBlock(G.player, pr, q); if(b){ toast(b, 'war', 'seablk'); break outer; } } pr = q; } }
  if(!ok && fail){
    const c = G.ctrl[p];
    toast(c !== G.player && !atWar(G.player, c) ? 'Je bent niet in oorlog met ' + cname(c) + '. Verklaar oorlog, of vraag doorgang bij Diplomatie' : dipWhyNot(p) || 'Daar kunnen je divisies niet komen', 'war', 'bad');
    if(c !== G.player && !atWar(G.player, c)){ UI.info = p; clearSel(); }
  } else UI.gaf = true;
  renderAll();
}
function clearSel(){ UI.sel = new Set(); UI.selAir = new Set(); UI.gaf = false; }
function togglePause(){ if(!G || G.over) return; if(cardBlock()){ toast('Neem eerst een beslissing', '', 'beslis'); return; } act('pauze', !G.paused); if(!G.paused) UI.winShown = false; renderBar(); }

/* ================= tooltip ================= */
let tipT = 0, HOVER = null;
function hover(e, kp){
  const now = performance.now(); if(!kp && now - tipT < 50) return; tipT = now;
  const p = kp || provinceAt(e.clientX, e.clientY);
  if(p !== HOVER){ HOVER = p; overDirty = true; }
  if(!p){ hideTip(); return; }
  const c = ownerNow(p);
  const tip = $('tip');
  const nm = plek(p), doe = G && !G.over && !isTouch ? doeTip(p) : null; let h = (doe ? '<span class="doe ' + doe[1] + '">' + esc(doe[0]) + '</span>' : '') + '<b>' + esc(nm) + '</b> <span class="mut">· ' + (nm.startsWith(P[p].n.slice(0, 5)) ? '' : esc(P[p].n) + ' · ') + esc(cname(c));
  if(G && P[p].c !== c) h += ' (bezet)';
  h += '</span>';
  if(G && c !== G.player && atWar(G.player, c)) h += ' <span class="warc">oorlog</span>';
  else if(G && c !== G.player) h += dipTipH(c);
  if(G && UI.selAir.size){
    const ws = [...UI.selAir].map(airById).filter(Boolean);
    if(ws.length){ const km = Math.round(distKm(ws[0].base, p)); h += ' <span class="' + (ws.some(w => distKm(w.base, p) <= AIR[w.t].range) ? 'okc' : 'warc') + '">' + km + ' km</span>'; }
  }
  if(G && TER[p]) h += ' <span class="mut">· ' + TER_NM[TER[p]] + '</span>';
  if(G) h += tipPeace(p);
  if(STAR[p] >= 2) h += ' ' + starsH(STAR[p]) + (CITY[p] && !CAPS.has(p) && !stratOn() ? ' <span class="mut">' + esc(CITY[p]) + '</span>' : '');
  h += tipExtra(p);
  tip.innerHTML = h; tip.hidden = false;
  const r = tip.getBoundingClientRect();
  let x = e.clientX + 14, y = e.clientY + 16;
  if(x + r.width + 12 > innerWidth) x = e.clientX - r.width - 12;
  if(y + r.height + 12 > innerHeight) y = e.clientY - r.height - 12;
  tip.style.left = x + 'px'; tip.style.top = y + 'px';
}
function hideTip(){ $('tip').hidden = true; }

/* ================= symbolen: één set silhouetten voor kaart én menu's ================= */
const SIL = {
  inf:  {p:'M8.6 6.4a3.4 3.4 0 0 1 6.8 0v.5H8.6zM7.4 6.7h9.2v1.2H7.4zM10.1 9.6a1.9 1.9 0 1 0 3.8 0 1.9 1.9 0 1 0-3.8 0zM8.4 12.2h7.2l1 5.2H7.4zM8.6 17.4h2.6l-.4 4.6H8.2zM12.8 17.4h2.6l.4 4.6h-2.6zM17.3 3.2l1 .2-1.5 13.9-1-.1z'},
  mot:  {p:'M2.5 9.5h5.2l2.6 3.4v4.6H2.5zM11 6.5h10.5v11H11zM2.5 16.3h19v2H2.5zM3.8 19a2.3 2.3 0 1 0 4.6 0 2.3 2.3 0 1 0-4.6 0zM14.6 19a2.3 2.3 0 1 0 4.6 0 2.3 2.3 0 1 0-4.6 0z', d:'M3.6 10.7h3.6l1.7 2.3H3.6zM5.3 19a.8.8 0 1 0 1.6 0 .8.8 0 1 0-1.6 0zM16.1 19a.8.8 0 1 0 1.6 0 .8.8 0 1 0-1.6 0z'},
  tank: {p:'M4.8 12.2h14.6l1.8 3.3H3zM8 8.6h6.8l1.1 3.6H7.1zM15.6 9.4h6.6v1.5h-6.6zM4.2 15.5h15.6a2.9 2.9 0 0 1 0 5.8H4.2a2.9 2.9 0 0 1 0-5.8z', d:'M4.4 18.4a1.1 1.1 0 1 0 2.2 0 1.1 1.1 0 1 0-2.2 0zM8.2 18.4a1.1 1.1 0 1 0 2.2 0 1.1 1.1 0 1 0-2.2 0zM12 18.4a1.1 1.1 0 1 0 2.2 0 1.1 1.1 0 1 0-2.2 0zM15.8 18.4a1.1 1.1 0 1 0 2.2 0 1.1 1.1 0 1 0-2.2 0z'},
  art:  {p:'M9.2 13.4 20.4 5.6l1.1 1.6-11.2 7.8zM6.6 10.2l4.6-2.6 1.4 5-4.6 1.6zM9 17.8l11.6 3 .4 1.5L8.6 19.6zM3.8 17.3a4.3 4.3 0 1 0 8.6 0 4.3 4.3 0 1 0-8.6 0z', d:'M6.6 17.3a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0z'},
  mar:  {p:'M9.6 4.3a2.4 2.4 0 1 0 4.8 0 2.4 2.4 0 1 0-4.8 0zM10.9 6.4h2.2v13h-2.2zM7.4 8.8h9.2v1.9H7.4zM3 13.4h2.5c.4 3.4 3 5.8 6.5 6 3.5-.2 6.1-2.6 6.5-6H21c-.4 5-4.2 8.4-9 8.6-4.8-.2-8.6-3.6-9-8.6z', d:'M11 4.3a1 1 0 1 0 2 0 1 1 0 1 0-2 0z'},
  para: {p:'M2.6 10.2a9.4 7.6 0 0 1 18.8 0c-1.6-1-3.1-1-4.7 0-1.6-1-3.1-1-4.7 0-1.6-1-3.1-1-4.7 0-1.6-1-3.1-1-4.7 0zM3.4 10.6l.9-.5 7.2 7.3-.8.6zM20.6 10.6l-.9-.5-7.2 7.3.8.6zM11.5 10h1v7h-1zM10.9 17.9a1.1 1.1 0 1 0 2.2 0 1.1 1.1 0 1 0-2.2 0zM10.2 19.2h3.6l.3 3.2h-4.2z'},
  aa:   {p:'M4.5 18.5h15v3h-15zM8.6 14.6h6.8l1 3.9H7.6zM11.4 15.3 18.2 3.6l1.5.9-6.8 11.7zM8.6 15.3l6.8-11.7 1.5.9-6.8 11.7z'},
  fi:   {p:'M12 1.8l1.4 5.8 8.4 4.3v2l-8.4-1.9-.6 6.2 3.1 2.3v1.7L12 21.1l-3.9 1.1v-1.7l3.1-2.3-.6-6.2-8.4 1.9v-2l8.4-4.3z'},
  cas:  {p:'M12 2.2l1.3 4.6h8.2v2.6l-7.9 1.5-.5 6.2 2.8 2.1v1.6L12 19.8l-3.9 1v-1.6l2.8-2.1-.5-6.2-7.9-1.5V6.8h8.2zM5 12.2a1.6 1.6 0 1 0 3.2 0 1.6 1.6 0 1 0-3.2 0zM15.8 12.2a1.6 1.6 0 1 0 3.2 0 1.6 1.6 0 1 0-3.2 0z'},
  bo:   {p:'M11 1.8h2l.7 17.4L12 21.6l-1.7-2.4zM1.2 10h21.6v2.6H1.2zM4.2 8.2h1.9v4.6H4.2zM7.6 8.2h1.9v4.6H7.6zM14.5 8.2h1.9v4.6h-1.9zM17.9 8.2h1.9v4.6h-1.9zM7.6 18.2h8.8v1.9H7.6z'},
  dd:   {p:'M1.5 14.6h21l-2.6 4.4H4.6zM8 10.6h6.4v4H8zM14.8 12h3.4v2.6h-3.4zM10.2 7.4h1.6v3.2h-1.6zM4.2 12.6h3.2v2H4.2zM2.4 12.1h2.4v.9H2.4z'},
  cr:   {p:'M1 14.6h22l-3 4.8H4zM6.6 10.2h9.6v4.4H6.6zM9.4 6.8h4.2v3.4H9.4zM10.9 3.6h1.2v3.2h-1.2zM2.8 12.4h3.6v2.2H2.8zM16.8 12.4h3.8v2.2h-3.8zM1 12h2.6v.9H1zM20.4 12H23v.9h-2.6z'},
  bb:   {p:'M.8 14.4h22.4l-3.2 5.2H4zM5.6 9.8h12.8v4.6H5.6zM8.8 6.2h6.4v3.6H8.8zM11.4 2.6h1.2v3.6h-1.2zM2 11.9h4.4v2.5H2zM17.6 11.9H22v2.5h-4.4zM.6 11.2h3v.9h-3zM20.4 11.2h3v.9h-3zM7.4 8.4h2.6v1.4H7.4z'},
  sub:  {p:'M1.6 14.6c0-1.7 1.8-2.7 4.4-2.7h12c2.6 0 4.4 1 4.4 2.7s-1.8 2.7-4.4 2.7H6c-2.6 0-4.4-1-4.4-2.7zM9.6 8.4h3.8l.9 3.5H8.8zM11.1 5.4h1.1v3h-1.1zM12.2 5.4h2v.9h-2z'},
  vloot:{p:'M11 2.4h2v2.3a2 2 0 1 1-2 0zM8 7.4h8V9H8zM11.1 9h1.8v10.5c2.9-.3 5-2.3 5.5-5h-2l3-3.6 3 3.6h-2c-.6 4.3-4.1 7.4-8.4 7.6-4.3-.2-7.8-3.3-8.4-7.6h-2l3-3.6 3 3.6h-2c.5 2.7 2.6 4.7 5.5 5z'},
  // economie & acties
  fab:  {p:'M2.5 21V10.5l5.5 3.4v-3.4l5.5 3.4V7.6l2.2-2.1h1.8V3h2.8v18z', d:'M5 16h2v2H5zM9.5 16h2v2h-2zM14 16h2v2h-2z'},
  rocket:{p:'M12 1.8c2.8 2.3 3.9 5.8 3.9 9.6v6.4H8.1v-6.4c0-3.8 1.1-7.3 3.9-9.6zM8.1 12.6 4.8 16.4v3l3.3-1.6zM15.9 12.6l3.3 3.8v3l-3.3-1.6zM10.3 18.4h3.4L12 22.6z', d:'M10.6 8.6a1.4 1.4 0 1 0 2.8 0 1.4 1.4 0 1 0-2.8 0z'},
  tech: {p:'M8.6 2.5h6.8v1.8h-1.1v5.1l5.4 10a1.8 1.8 0 0 1-1.6 2.6H5.9a1.8 1.8 0 0 1-1.6-2.6l5.4-10V4.3H8.6z', d:'M7.4 15.4h9.2l1.8 3.4H5.6z'},
  sabot:{p:'M9.2 8.6h5.6v13.2H9.2zM8.4 6.6h7.2v2.4H8.4zM12 6.6V4.2c0-1.6 1.2-2.4 2.6-2.4', d:'M9.2 12h5.6v1.2H9.2zM9.2 16h5.6v1.2H9.2z'},
  blitz:{p:'M13.6 1.8 4.4 13.4h6.2l-1.2 8.8 9.4-12h-6.4z'},
  mobil:{p:'M3 9.4h3.6l9-5.4v16l-9-5.4H3zM6.4 15.4h3l1.4 5.8H7.6zM18 8.2c1.4.9 2.2 2.3 2.2 3.8s-.8 2.9-2.2 3.8l-.9-1.4c.9-.6 1.4-1.4 1.4-2.4s-.5-1.8-1.4-2.4z'},
  bunker:{p:'M2.5 21v-7.2C2.5 8.6 6.8 5 12 5s9.5 3.6 9.5 8.8V21z', d:'M7.4 12.6h9.2v2.2H7.4z'},
  // spelbegrippen
  steun:{p:'M5 2.5h1.8v19H5zM6.8 3.5h12.5l-2.9 4.4 2.9 4.4H6.8z'},
  agr:  {p:'M12 2.2 22.6 20.8H1.4z', d:'M11 9h2v6h-2zM11 16.6h2v2h-2z'},
  leger:{p:'M3.6 7.4a2.9 2.9 0 0 1 5.8 0v.4H3.6zM2.8 7.6h7.4v1H2.8zM5 10a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0zM3.6 12.2h5.8l.8 4.4H2.8zM3.8 16.6h2.1l-.3 4.4H3.5zM7.1 16.6h2.1l.3 4.4H7.4zM14.6 7.4a2.9 2.9 0 0 1 5.8 0v.4h-5.8zM13.8 7.6h7.4v1h-7.4zM16 10a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0zM14.6 12.2h5.8l.8 4.4h-7.4zM14.8 16.6h2.1l-.3 4.4h-2.1zM18.1 16.6h2.1l.3 4.4h-2.1zM9.1 5.4a2.9 2.9 0 0 1 5.8 0v.4H9.1zM8.3 5.6h7.4v1H8.3zM10.5 8a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0zM10.6 10.2h2.8v3.2h-2.8z'},
  bevel:{p:'M13.6 1.8 4.4 13.4h6.2l-1.2 8.8 9.4-12h-6.4z'},
  prov: {p:'M12 1.8a7 7 0 0 1 7 7c0 5.2-7 13.4-7 13.4S5 14 5 8.8a7 7 0 0 1 7-7z', d:'M9.6 8.8a2.4 2.4 0 1 0 4.8 0 2.4 2.4 0 1 0-4.8 0z'},
  doel: {p:'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20z', d:'M12 5.4a6.6 6.6 0 1 0 0 13.2 6.6 6.6 0 1 0 0-13.2z', e:'M12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 1 0 0-6.8z'},
  oorlog:{p:'M2.5 2.5 5.4 2.8 15 12.4 12.4 15 2.8 5.4zM11 15.4 15.4 11l1.3 1.3-4.4 4.4zM14.4 16.2l1.8-1.8 4 4-1.8 1.8zM19.2 20.6a1.4 1.4 0 1 0 2.8 0 1.4 1.4 0 1 0-2.8 0zM21.5 2.5 18.6 2.8 9 12.4l2.6 2.6 9.6-9.6zM13 15.4 8.6 11l-1.3 1.3 4.4 4.4zM9.6 16.2l-1.8-1.8-4 4 1.8 1.8zM4.8 20.6a1.4 1.4 0 1 0-2.8 0 1.4 1.4 0 1 0 2.8 0z'},
  vrede:{p:'M5 2h10l4.5 4.5V22H5z', d:'M7.6 8h8.8v1.4H7.6zM7.6 11h8.8v1.4H7.6zM7.6 14h5.6v1.4H7.6zM13.5 18.5a2 2 0 1 0 4 0 2 2 0 1 0-4 0z'},
  wit:  {p:'M5 2.5h1.8v19H5zM6.8 3.5h12.5v8.8H6.8z'},
  medaille:{p:'M8 1.8h3l1 4.4L13 1.8h3l-2.4 7a6.5 6.5 0 1 1-3.2 0z', d:'M12 11.4l1.2 2.4 2.6.3-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.3z'},
  stop: {p:'M6 6h12v12H6z'},
  check:{p:'M9.4 16.2 4.8 11.6 3.2 13.2l6.2 6.2L21 7.8l-1.6-1.6z'},
  hand: {p:'M5 2.2 19.4 12.8l-6.5.8 3.7 7-2.9 1.5-3.6-7.1L5 19.6z'},
  kader:{p:'M3 3h6v2.2H5.200V9H3zM15 3h6v6h-2.2V5.200H15zM3 15h2.2v3.8H9V21H3zM18.800 15H21v6h-6v-2.2h3.8zM10.900 8h2.2v2.9H16v2.2h-2.9V16h-2.2v-2.9H8v-2.2h2.9z'},
  huis: {p:'M12 2.8 22 11.6h-2.8V21h-5v-6H9.800v6h-5v-9.4H2z'},
  gen:  {p:'M12 2 14.4 7l5.6.8-4 3.9 1 5.5-5-2.6-5 2.6 1-5.5-4-3.9 5.6-.8z'},
  berg: {p:'M1.5 20.5 8.5 8l3.2 5.4L15 7.5l7.5 13z'},
  heuvel:{p:'M1.5 19.5c2.5-6 6-9 9.5-9s6 2 7.5 5c1.2-.8 2.4-1.2 4-1v5z'},
  woest:{p:'M1.5 20c3-3.4 7-4.4 10.5-2.8 3.5-1.6 7.5-.6 10.5 2.8zM14.4 7.6a3.4 3.4 0 1 0 6.8 0 3.4 3.4 0 1 0-6.8 0zM3 15.6c2.4-2.6 5.2-3.2 7.6-2l-1 1c-2-.6-3.8 0-5.4 1.6z'},
  moeras:{p:'M2 15h8v1.8H2zM12 15h10v1.8H12zM5 19h9v1.8H5zM8 8.5l1.2-4h1l1.2 4zM14 10.5l1-3h.9l1 3z'},
  stad: {p:'M2.5 21V11h5V6.5h4V3h5v7h5v11z', d:'M4.5 13h1.6v1.6H4.5zM9 9h1.6v1.6H9zM13.4 5.6H15v1.6h-1.6zM18 12.6h1.6v1.6H18zM13.4 9.6H15v1.6h-1.6z'},
  rivier:{p:'M2 9c3-2.4 5-2.4 8 0s5 2.4 8 0l2-1.2v2.2c-3 2.4-5.4 2.4-8.4 0s-4.6-2.4-7.6 0L2 11.2zM2 14c3-2.4 5-2.4 8 0s5 2.4 8 0l2-1.2V15c-3 2.4-5.4 2.4-8.4 0s-4.6-2.4-7.6 0L2 16.2z'},
  info: {p:'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20z', d:'M11 10h2v7h-2zM11 6.6h2v2h-2z'},
  tijd: {p:'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20z', d:'M11 6h2v6.4l4 2.4-1 1.7-5-3z'},
  zwaard:{p:'M18.6 2.2h3.2v3.2L11 16.2l1.6 1.6-1.4 1.4-1.6-1.6-3 3-2.4-2.4 3-3-1.6-1.6 1.4-1.4 1.6 1.6z'},
  schild:{p:'M12 1.8 20.5 5v6.6c0 5-3.6 9-8.5 10.6-4.9-1.6-8.5-5.6-8.5-10.6V5z'},
  verbond:{p:'M8 6a6 6 0 1 0 0 12 6 6 0 1 0 0-12zm0 2.7a3.3 3.3 0 1 1 0 6.600 3.300 3.300 0 1 1 0-6.600zM16 6a6 6 0 1 0 0 12 6 6 0 1 0 0-12zm0 2.700a3.300 3.300 0 1 1 0 6.600 3.300 3.300 0 1 1 0-6.600z'},   // twee ringen in elkaar: een coalitie
  dood: {p:'M12 2.2c4.6 0 8 3.2 8 7.4 0 2.6-1.4 4.5-3.2 5.6V19h-2.2v-2h-1.6v2h-2v-2H9.4v2H7.2v-3.8C5.4 14.1 4 12.2 4 9.6c0-4.2 3.4-7.4 8-7.4z', d:'M7.4 9.6a2 2 0 1 0 4 0 2 2 0 1 0-4 0zM12.6 9.6a2 2 0 1 0 4 0 2 2 0 1 0-4 0z'},
  vlag: {p:'M5 2.5h1.8v19H5zM6.8 3.5c3-1 5 1 8 0s3.5-.4 4.5.2v8.6c-1-.6-2.4-.9-4.5-.2-3 1-5-1-8 0z'}
};

/* NAVO-stijl eenheidssymbolen: kader met teken — de taal van echte stafkaarten */
// het gekleurde fiche of het icoonvak is zelf het kader, zoals op HOI4-fiches
SIL.ster = {p: SIL.gen.p};
const NATO = {
  inf: {s:['M4.4 7.9 19.6 16.1', 'M19.6 7.9 4.4 16.1']},
  mot: {s:['M4.6 6.9 19.4 14.1', 'M19.4 6.9 4.6 14.1'], f:['M6.8 17.9a1.45 1.45 0 1 0 2.9 0 1.45 1.45 0 1 0-2.9 0z', 'M14.3 17.9a1.45 1.45 0 1 0 2.9 0 1.45 1.45 0 1 0-2.9 0z']},
  tank:{s:['M5 12a7 3.7 0 1 0 14 0 7 3.7 0 1 0-14 0']},
  art: {f:['M12 8.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 1 0 0-6.4z']},
  aa:  {s:['M4.8 16.2Q12 5 19.2 16.2']},
  mar: {s:['M12 9.6v6.2', 'M9.2 11.3h5.6', 'M7.6 13q4.4 4.6 8.8 0'], f:['M12 6.6a1.5 1.5 0 1 0 0 3 1.5 1.5 0 1 0 0-3z']},
  para:{s:['M5.4 13.6Q12 5.8 18.6 13.6', 'M5.4 13.6 12 17.2', 'M18.6 13.6 12 17.2']}
};
const NP = {};
function natoPath(t){ if(NP[t]) return NP[t]; const n2 = NATO[t]; return NP[t] = {s:(n2.s || []).map(d => new Path2D(d)), f:(n2.f || []).map(d => new Path2D(d))}; }
function drawNato(ctx, t, cx, cy, size, ink){
  const p = natoPath(t), k = size/24;
  ctx.save(); ctx.translate(cx - 12*k, cy - 12*k); ctx.scale(k, k);
  ctx.lineWidth = 2.3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = ink || '#fff';
  for(const q of p.s) ctx.stroke(q);
  ctx.fillStyle = ink || '#fff';
  for(const q of p.f) ctx.fill(q);
  ctx.restore();
}
const natoIc = (t, cls) => { const n2 = NATO[t]; return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (n2.s || []).map(d => '<path d="' + d + '"/>').join('') + (n2.f || []).map(d => '<path fill="currentColor" stroke="none" d="' + d + '"/>').join('') + '</svg>'; };
const SILP = {};
function silPath(k){ if(SILP[k]) return SILP[k]; const s = SIL[k]; return SILP[k] = {p:new Path2D(s.p), d:s.d ? new Path2D(s.d) : null, e:s.e ? new Path2D(s.e) : null}; }
// teken silhouet k gecentreerd op (cx, cy), 'size' px groot; details in de plaatkleur
function drawSil(ctx, k, cx, cy, size, plate, ink){
  if(SET.nato && NATO[k]){ drawNato(ctx, k, cx, cy, size, ink); return; }
  const s = silPath(k);
  ctx.save(); ctx.translate(cx - size/2, cy - size/2); ctx.scale(size/24, size/24);
  ctx.fillStyle = ink || '#fff'; ctx.fill(s.p);
  if(s.d){ ctx.fillStyle = plate; ctx.fill(s.d); }
  if(s.e){ ctx.fillStyle = ink || '#fff'; ctx.fill(s.e); }
  ctx.restore();
}
// hetzelfde silhouet als inline SVG voor de interface
const ic = (k, cls) => { if(SET.nato && NATO[k]) return natoIc(k, cls); const s = SIL[k]; if(!s) return ''; return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="' + s.p + '"/>' + (s.d ? '<path class="icd" d="' + s.d + '"/>' : '') + (s.e ? '<path fill="currentColor" d="' + s.e + '"/>' : '') + '</svg>'; };

/* ---- de kaart met het toetsenbord: pijltjes kiezen de buurprovincie in die richting, Enter werkt als een klik, + en − zoomen ---- */
let KP = null;
const KDIR = {ArrowRight:[1, 0], ArrowLeft:[-1, 0], ArrowUp:[0, -1], ArrowDown:[0, 1]};
function kbStart(){
  if(G && CN[G.player] && P[CN[G.player].cap]) return CN[G.player].cap;
  const r = stage.getBoundingClientRect();
  return provinceAt(r.left + r.width/2, r.top + r.height/2) || PIDS[0];
}
function kbNext(p, [dx, dy]){
  const [x0, y0] = P[p].a; let best = null, bs = Infinity;
  const pick = (list, minCos) => { for(const q of list){ if(q === p || !P[q]) continue; const vx = P[q].a[0] - x0, vy = P[q].a[1] - y0, d = Math.hypot(vx, vy) || 1, cos = (vx*dx + vy*dy)/d; if(cos < minCos) continue; const s = d * (2 - cos); if(s < bs){ bs = s; best = q; } } };
  pick(ADJ[p] || [], 0.35);
  if(!best) pick(PIDS, 0.5);   // geen buur in die richting (eiland, kust): de dichtstbijzijnde provincie
  return best;
}
function kbFocus(p){
  KP = p; HOVER = p; overDirty = true;
  const r = stage.getBoundingClientRect(); let [sx, sy] = toScreen(P[p].a[0], P[p].a[1]);
  if(sx < 40 || sy < 60 || sx > r.width - 40 || sy > r.height - 120){ tweenView(P[p].a[0], P[p].a[1], V.k, true); [sx, sy] = toScreen(P[p].a[0], P[p].a[1]); }
  hover({clientX:r.left + sx, clientY:r.top + sy}, p);
  $('mapLive').textContent = $('tip').textContent;
}
overC.addEventListener('keydown', e => {
  if(!DATA || e.altKey || e.ctrlKey || e.metaKey) return;
  if(KDIR[e.key]){ e.preventDefault(); e.stopPropagation(); const q = KP && P[KP] ? kbNext(KP, KDIR[e.key]) : kbStart(); if(q) kbFocus(q); }
  else if(e.key === 'Enter'){ e.preventDefault(); e.stopPropagation(); if(!KP || !P[KP]){ kbFocus(kbStart()); return; } onProvince(KP, e); kbFocus(KP); }
  else if(e.key === '+' || e.key === '=' || e.key === '-'){
    e.preventDefault(); e.stopPropagation();
    const r = stage.getBoundingClientRect(), [sx, sy] = KP && P[KP] ? toScreen(P[KP].a[0], P[KP].a[1]) : [r.width/2, r.height/2];
    zoomAt(r.left + sx, r.top + sy, e.key === '-' ? 1/1.5 : 1.5);
    if(KP && P[KP]) setTimeout(() => kbFocus(KP), 0);
  }
});
overC.addEventListener('focus', () => { if(KP && P[KP]) kbFocus(KP); });
overC.addEventListener('blur', () => { hideTip(); if(HOVER === KP){ HOVER = null; overDirty = true; } });

