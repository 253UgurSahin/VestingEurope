'use strict';
/* ================= geluid: synthetisch (WebAudio), geen bestanden nodig ================= */
// instellingen (ook voor latere opties) in één opslagsleutel
const SETTINGS_KEY = 've_settings';
const SET = Object.assign({sound:true, music:true, vol:0.6, cb:false, nato:true}, (() => { try{ return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'); }catch(e){ return {}; } })());
function saveSettings(){ try{ localStorage.setItem(SETTINGS_KEY, JSON.stringify(SET)); }catch(e){} }
let AC = null, MASTER = null, MUSIC = null, musicTimer = 0;
const SFX_LAST = {};
const SFX_MIN = {inslag:1500, dreun:500, tap:60, cap:140, capbig:300, lossmin:400, loss:600, build:300, battle:3000, order:120, attack:200, card:500, war:600, win:2000, lose:2000, ach:800};
function audioInit(){
  if(AC) return true;
  const Ctx = window.AudioContext || window.webkitAudioContext; if(!Ctx) return false;
  try{ AC = new Ctx(); }catch(e){ return false; }
  MASTER = AC.createGain(); MASTER.gain.value = SET.vol; MASTER.connect(AC.destination);
  if(SET.music) musicStart();
  return true;
}
// de browser staat geluid pas toe na een aanraking: dan pas starten
addEventListener('pointerdown', () => { if(audioInit() && AC.state === 'suspended') AC.resume(); }, {passive:true});
addEventListener('keydown', () => { if(audioInit() && AC.state === 'suspended') AC.resume(); });
addEventListener('visibilitychange', () => { if(!AC) return; if(document.hidden) AC.suspend(); else if(SET.sound || SET.music) AC.resume(); });
function tone(f, t0, dur, type, g, f1){
  const o = AC.createOscillator(), e = AC.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0);
  if(f1) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  e.gain.setValueAtTime(0.0001, t0); e.gain.exponentialRampToValueAtTime(g, t0 + 0.012); e.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(e); e.connect(MASTER); o.start(t0); o.stop(t0 + dur + 0.02);
}
function noise(t0, dur, g, cut){
  const n = Math.floor(AC.sampleRate * dur), b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0);
  for(let i = 0; i < n; i++) d[i] = (Math.random()*2 - 1) * (1 - i/n);
  const s = AC.createBufferSource(), e = AC.createGain(), fl = AC.createBiquadFilter();
  s.buffer = b; fl.type = 'lowpass'; fl.frequency.value = cut || 900;
  e.gain.setValueAtTime(g, t0); e.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(fl); fl.connect(e); e.connect(MASTER); s.start(t0); s.stop(t0 + dur + 0.02);
}
function sfx(k){
  if(STIL || NET.door && !/^(war|vrede|nuke|win|zege|capbig)$/.test(k) || !SET.sound || !AC || AC.state !== 'running') return;
  const now = performance.now(); if(now - (SFX_LAST[k] || -1e9) < (SFX_MIN[k] || 100)) return; SFX_LAST[k] = now;
  const t = AC.currentTime + 0.01;
  fxjSfx(k, t);   // extra lagen en nieuwe geluiden (blok effecten en spelgevoel)
  switch(k){
    case 'tap': tone(900, t, 0.04, 'triangle', 0.08); break;
    case 'order': tone(660, t, 0.06, 'triangle', 0.1); tone(880, t + 0.06, 0.07, 'triangle', 0.1); break;
    case 'attack': tone(660, t, 0.06, 'triangle', 0.1); tone(880, t + 0.06, 0.07, 'triangle', 0.1); noise(t + 0.02, 0.18, 0.12, 500); break;
    case 'build': noise(t, 0.05, 0.08, 2500); tone(740, t + 0.02, 0.09, 'sine', 0.1); break;
    case 'cap': tone(523, t, 0.08, 'triangle', 0.11); tone(659, t + 0.07, 0.11, 'triangle', 0.11); break;
    case 'capbig': tone(523, t, 0.08, 'triangle', 0.12); tone(659, t + 0.07, 0.08, 'triangle', 0.12); tone(784, t + 0.14, 0.18, 'triangle', 0.13); tone(1568, t + 0.14, 0.3, 'sine', 0.04); break;
    case 'lossmin': tone(440, t, 0.08, 'triangle', 0.09); tone(330, t + 0.08, 0.14, 'triangle', 0.09); break;
    case 'loss': tone(440, t, 0.09, 'sawtooth', 0.07); tone(294, t + 0.09, 0.22, 'sawtooth', 0.07); noise(t, 0.3, 0.16, 300); break;
    case 'war': tone(110, t, 0.35, 'sine', 0.3, 55); noise(t, 0.25, 0.22, 700); tone(165, t + 0.3, 0.3, 'sine', 0.18, 82); break;
    case 'battle': noise(t, 0.22, 0.09, 600); tone(98, t, 0.2, 'sine', 0.12, 60); break;
    case 'card': tone(880, t, 0.35, 'sine', 0.1); tone(1320, t + 0.02, 0.5, 'sine', 0.06); tone(1760, t + 0.04, 0.6, 'sine', 0.03); break;
    case 'ach': tone(784, t, 0.1, 'triangle', 0.1); tone(988, t + 0.1, 0.1, 'triangle', 0.1); tone(1175, t + 0.2, 0.3, 'triangle', 0.12); break;
    case 'win': [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i*0.13, i === 3 ? 0.7 : 0.14, 'triangle', 0.13)); [262, 330, 392].forEach(f => tone(f, t + 0.39, 0.9, 'sine', 0.06)); break;
    case 'nuke': noise(t, 2.6, 0.5, 180); noise(t + 0.05, 0.5, 0.35, 2400); tone(70, t, 2.8, 'sine', 0.5, 28); tone(46, t + 0.25, 3.2, 'sine', 0.35, 24); tone(880, t, 0.12, 'sine', 0.12, 220); break;
    case 'lose': tone(392, t, 0.25, 'sawtooth', 0.07); tone(311, t + 0.25, 0.25, 'sawtooth', 0.07); tone(233, t + 0.5, 0.7, 'sawtooth', 0.08); noise(t, 0.5, 0.1, 250); break;
  }
}
/* ---- muziek: een rustige, langzaam verschuivende orgeldrone (twee stemmen, laagdoorlaat, zachte zwelling) ---- */
const CHORDS = [[55, 82.41, 110], [49, 73.42, 98], [43.65, 65.41, 87.31], [41.2, 61.74, 82.41]];
function musicStart(){
  if(MUSIC || !AC) return;
  const g = AC.createGain(), fl = AC.createBiquadFilter(), lfo = AC.createOscillator(), lg = AC.createGain();
  g.gain.value = 0; fl.type = 'lowpass'; fl.frequency.value = 260; fl.Q.value = 0.7;
  lfo.frequency.value = 0.07; lg.gain.value = 60; lfo.connect(lg); lg.connect(fl.frequency); lfo.start();
  const voices = CHORDS[0].map((f, i) => { const o = AC.createOscillator(), e = AC.createGain(); o.type = i === 0 ? 'triangle' : 'sawtooth'; o.frequency.value = f; o.detune.value = i ? (i === 1 ? -6 : 7) : 0; e.gain.value = i === 0 ? 0.5 : 0.22; o.connect(e); e.connect(fl); o.start(); return o; });
  fl.connect(g); g.connect(MASTER);
  g.gain.setTargetAtTime(0.09, AC.currentTime, 4);
  MUSIC = {g, voices, i:0};
  const next = () => { if(!MUSIC) return; MUSIC.i = (MUSIC.i + 1) % CHORDS.length; const ch = CHORDS[MUSIC.i]; MUSIC.voices.forEach((o, k) => o.frequency.setTargetAtTime(ch[k], AC.currentTime, 2.5)); musicTimer = setTimeout(next, 18000 + Math.random()*8000); };
  musicTimer = setTimeout(next, 18000);
}
function musicStop(){ if(!MUSIC) return; clearTimeout(musicTimer); const m = MUSIC; MUSIC = null; m.g.gain.setTargetAtTime(0, AC.currentTime, 0.8); setTimeout(() => { try{ m.voices.forEach(o => o.stop()); }catch(e){} }, 3000); }
function setSound(on){ SET.sound = on; saveSettings(); }
function setMusic(on){ SET.music = on; saveSettings(); if(!AC) return; if(on) musicStart(); else musicStop(); }
function setVol(v){ SET.vol = clamp(v, 0, 1); saveSettings(); if(MASTER) MASTER.gain.setTargetAtTime(SET.vol, AC.currentTime, 0.05); }
/* ================= meldingen ================= */
const toastKeys = {};
// korte fysieke feedback: schudden bij verlies, flits bij oorlog of overwinning
function shake(){ if(SET.fx === false) return; const s = $('stage'); s.classList.remove('shake'); void s.offsetWidth; s.classList.add('shake'); }
function flash(col){ if(SET.fx === false) return; const f = $('flash'); f.style.setProperty('--fc', col || 'rgba(255,94,87,.55)'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
function toast(msg, kind, key){
  if(STIL) return; const ol = /^(ol|olp|ping)$/.test(key || '');   // samen spelen: wie erbij komt, pauzeert of iets aanwijst staat altijd in beeld en nooit in het logboek
  if(G && !ol && !window.event && !ntfShow(msg, kind, key)){ logAdd(msg, kind, key); return; }   // routine en nieuws over anderen: alleen logboek
  if(!ol && NET.rol === 'gastheer' && netZeg(msg, kind, key)) return;
  if(!ol && logAdd(msg, kind, key)) return;   // logboek en nieuwsregel; grote gebeurtenissen krijgen een banier in plaats van een melding
  const host = $('toasts');
  if(key && toastKeys[key] && toastKeys[key].isConnected){
    toastKeys[key].lastChild.textContent = msg; toastKeys[key].className = 'toast glass' + (kind ? ' ' + kind : ''); clearTimeout(toastKeys[key]._t);
    toastKeys[key]._t = setTimeout(() => fade(toastKeys[key]), 3200);
    return;
  }
  const el = document.createElement('div');
  el.className = 'toast glass' + (kind ? ' ' + kind : '');
  const TK = {cap:'vlag', lost:'vlag', kia:'dood', airloss:'dood', odds:'zwaard', coal:'agr', sel:'leger', ls:'schild', pts:'ster'};
  const icn = TK[key] || (key && key.startsWith('just') ? 'agr' : key && key.startsWith('ls') ? 'schild' : key && key.startsWith('surr') ? 'vlag' : kind === 'war' ? 'oorlog' : kind === 'good' ? 'check' : 'info');
  el.innerHTML = ic(icn) + '<span></span>'; el.lastChild.textContent = msg;
  host.appendChild(el);
  while(host.children.length > 1) host.firstChild.remove();   // één melding tegelijk
  el._t = setTimeout(() => fade(el), kind === 'war' ? 5200 : 3800);
  if(key) toastKeys[key] = el;
}
// gaat deze melding over de speler (of over een land waarmee hij in oorlog of bevriend is)?
function overMij(msg){
  if(typeof msg !== 'string' || /\b(you|your|yours)\b/i.test(msg)) return true;
  const me = G.player; if(msg.includes(cname(me))) return true;
  for(const c of CIDS) if(c !== me && (atWar(me, c) || isAlly(c)) && msg.includes(cname(c))) return true;
  return false;
}
// welke meldingen verschijnen bovenaan? Wat de speler direct raakt; routine (productie, onderzoek, integratie, tellingen) en wat
// tussen andere landen gebeurt gaat alleen naar het logboek. Antwoorden op een eigen klik verschijnen altijd (window.event).
const NTF_QUIET = /\bready\b|integrated|developed|Research complete|^Achievement|^Goal reached|seeks protection|sabotage|damaged|offensive|state of emergency|mobilis|provinces? captured|captured$|conquered\.?$|^New (factory|division|wing)|First steps|Welcome/i;
function ntfShow(msg, kind, key){
  if(typeof msg !== 'string') return true;
  if(key === 'treaty' || key === 'beslis') return true; if(key === 'lostl') return false;
  if(stratOn() && /^(plan|goal|off)\d/.test(key || '')) return true;   // Commandant: over je eigen legers en de offensieven tegen je
  if(NTF_QUIET.test(msg)) return false;
  return overMij(msg);
}
// minder tekst in de volledige stand: de tweede regel van een knop en lange uitlegregels gaan naar de tooltip (aanwijzen of lang drukken)
function fuxTitles(el){
  for(const b of el.querySelectorAll('.btn.two, .fsb')){
    const sm = b.querySelector('small'); if(!sm) continue;
    const t = sm.textContent.trim(); if(t && !b.title) b.title = t;
    if(!b.getAttribute('aria-label')) b.setAttribute('aria-label', b.textContent.replace(t, '').trim() + (t ? ': ' + t : ''));
  }
  for(const p of el.querySelectorAll('p.help')){ const t = p.textContent.trim(); if(t.length < 70) continue; p.classList.add('fux-long'); const i = document.createElement('button'); i.type = 'button'; i.className = 'fux-i'; i.title = t; i.setAttribute('aria-label', 'Help: ' + t); i.textContent = 'i'; i.onclick = ev => { ev.stopPropagation(); p.classList.toggle('fux-open'); }; p.before(i); }
}
function fade(el){ if(!el) return; el.classList.add('out'); setTimeout(() => el.remove(), 420); }

/* ================= balk ================= */
const ICON_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
const ICON_PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="5" width="3.6" height="14" rx="1"/><rect x="13.9" y="5" width="3.6" height="14" rx="1"/></svg>';
/* ---- wat je indrukt blijft staan tot de klik binnen is ----
   Balken en panelen worden elke dag opnieuw getekend. Gebeurt dat terwijl je vinger op een knop staat, dan verdwijnt die knop en gaat de tik
   verloren; op een telefoon komt de klik bovendien pas een paar milliseconden ná het loslaten. Daarom wacht het vak onder je vinger even. */
const DRUK = {el:null, t:0, mis:false}, DRUKV = '#hud > *,#strip,#sheet,#alerts,#armybar,#armypanel,#card,#olbar,#menu,#pickcard';
const drukt = el => DRUK.el && DRUK.el.contains(el) ? DRUK.mis = true : false;   // 'mis': er is iets overgeslagen, na het loslaten opnieuw tekenen
function drukVrij(){ clearTimeout(DRUK.t); DRUK.t = 0; DRUK.el = null; }
function drukLos(){ drukVrij(); if(DRUK.mis){ DRUK.mis = false; renderAll(); } }
addEventListener('pointerdown', e => { drukVrij(); DRUK.el = e.target.closest ? e.target.closest(DRUKV) : null; }, true);
addEventListener('pointerup', () => { if(DRUK.el) DRUK.t = setTimeout(() => { DRUK.t = setTimeout(drukLos, 120); }, 320); }, true);   // in twee stappen: na een hapering is de klik die al klaarstond eerst aan de beurt
addEventListener('pointercancel', drukLos, true);   // een veeg om te scrollen eindigt met pointercancel, niet met pointerup
addEventListener('pointermove', e => { if(DRUK.el && !DRUK.t && !e.buttons && e.pointerType === 'mouse') drukLos(); }, {capture:true, passive:true});   // schuifbalk losgelaten: daar geeft niet elke browser een pointerup voor
addEventListener('click', () => { drukVrij(); if(DRUK.mis) setTimeout(drukLos); }, true);   // vóór alle andere: wat de knop doet mag meteen getekend worden
// de inhoud van een vak vervangen. Wie met Tab door de knoppen loopt, blijft op dezelfde knop staan (na een muisklik niet: dan is de spatiebalk weer gewoon pauze)
const FOK = ['data-cmd', 'data-act', 'data-dip', 'data-h', 'data-al', 'data-lf', 'data-tab', 'data-c', 'data-cp', 'data-cpp', 'data-cx'];
function vulIn(el, h){
  const f = document.activeElement, k = f && f !== el && el.contains(f) && f.matches(':focus-visible') ? FOK.find(a => f.hasAttribute(a)) : null, v = k && f.getAttribute(k);
  el.innerHTML = h; if(!k) return;
  const b = [...el.querySelectorAll('[' + k + ']')].find(x => x.getAttribute(k) === v); if(b) b.focus({preventScroll:true});
}

function renderBar(){
  const pb = $('playBtn');
  const running = G && !G.paused && !G.over;
  if(pb._r !== !!running){ pb._r = !!running; pb.innerHTML = running ? ICON_PAUSE + '<span>Pause</span>' : ICON_PLAY + '<span>Start</span>'; }
  pb.classList.toggle('pulse', !!(G && G.paused && !G.over));
  pb.disabled = !G || !!G.over;
  { const d = G ? Math.floor(G.day) : 0, dh = G ? '<b>Day ' + d + '</b><small>year ' + (Math.floor(d / 365) + 1) + '</small>' : ''; const de = $('date'); if(de._h !== dh){ de._h = dh; de.innerHTML = dh; } }
  { const pt = running ? 'Pause (space)' : 'Resume (space)'; if(pb.dataset.tip !== pt){ pb.dataset.tip = pt; pb.setAttribute('aria-label', pt); } }
  const lit = G ? G.speed : 0;
  { const sb = $('speedBtn').firstElementChild, st = (lit || 1) + '×'; if(sb.textContent !== st) sb.textContent = st; } for(const b of document.querySelectorAll('#spds button')) b.classList.toggle('on', +b.dataset.spd === lit);
  $('speedBtn').disabled = !G;
  for(const b of document.querySelectorAll('[data-sheet]')){ b.classList.toggle('on', UI.sheet === b.dataset.sheet); b.disabled = !G || !!G.over; }
  const wb = $('warBtn');
  const ens = G && !G.over ? enemiesOf(G.player) : [];
  const ms = ens.map(c => pct(meterOf(c)));
  const wsig = ens.map((c, i) => c + ':' + ms[i]).join(',');
  if(wb.dataset.sig !== wsig && !drukt(wb)){
    wb.dataset.sig = wsig;
    wb.hidden = !ens.length;
    wb.title = ens.length ? 'At war with ' + ens.map((c, i) => cname(c) + ' (gives up at ' + ms[i] + '%)').join(', ') : '';
    wb.setAttribute('aria-label', wb.title || 'Wars');
    // lopende oorlogen als rode vaandels: kleur van de vijand en hoe dicht hij bij overgave is
    wb.innerHTML = ens.slice(0, 4).map((c, i) => '<span class="pen"><span class="cdot" style="background:' + colorOf(c) + '"></span><b>' + ms[i] + '%</b></span>').join('')
      + (ens.length > 4 ? '<span class="pen more">+' + (ens.length - 4) + '</span>' : '');
  }
  renderStatus();
  renderHud();
}
$('playBtn').addEventListener('click', togglePause);
$('speedBtn').addEventListener('click', () => { if(!G) return; act('tempo', G.speed % 4 + 1); renderBar(); });
$('warBtn').addEventListener('click', () => { if(!G) return; UI.sheet = UI.sheet === 'info' ? null : 'info'; sheetSig = ''; renderAll(); });
for(const b of document.querySelectorAll('[data-sheet]')){
  b.addEventListener('click', () => {
    if(!G) return;
    UI.sheet = UI.sheet === b.dataset.sheet ? null : b.dataset.sheet;
    UI.target = null; sheetSig = ''; renderAll();
  });
}


const SI = { pp:ic('fab'), cp:ic('bevel'), dv:ic('leger'), air:ic('fi'), ws:ic('steun'), ae:ic('agr') };
let statusSig = '';
// topbalk: je grondstoffen als cellen met icoon, getal, bijschrift, trend en uitleg; een klik opent het bijbehorende paneel
function renderStatus(){
  const el = $('status');
  if(!G || G.over || !stratOn()){ if(!el.hidden){ el.hidden = true; statusSig = ''; } return; }
  const n = nat(G.player), me = G.player;
  const divs = UCNT[me] != null ? UCNT[me] : G.units.filter(u => u.c === me).length;
  const cap = armyCap(me), full = divs >= cap, aeM = maxAE(), aeHot = hotCount(COAL_THR()*0.8) >= 2, mM = meterOf(me), mine = owned(me).length;
  const cell = (go, cls, icon, val, lbl, tip) => '<span class="hc' + (cls ? ' ' + cls : '') + '" data-go="' + go + '" data-tip="' + esc(tip) + '">' + icon + '<span class="hv"><b>' + val + '</b>' + (lbl ? '<small>' + lbl + '</small>' : '') + '</span></span>';
  const h = cmdStatusH(cell, {n, me, divs, cap, full, aeM, aeHot, mM, mine});
  el.hidden = false;
  if(h !== statusSig && !drukt(el)){ statusSig = h; el.innerHTML = h; }
}
$('status').addEventListener('click', e => { if(!G) return; const c = e.target.closest('[data-go]'), k = c ? c.dataset.go : 'info'; sfx('tap'); UI.sheet = UI.sheet === k ? null : k; sheetSig = ''; renderAll(); });

/* ================= contextstrook ================= */
let stripSig = null;
function readSave(){
  for(const k of [SAVE_KEY, SAVE_KEY + '.bak']){ try{ const s = localStorage.getItem(k); if(s){ const o = JSON.parse(s); if(o && o.G && o.map) return o; } }catch(e){} }
  return null;
}
function renderStrip(){
  const el = $('strip');
  let h = '', cs = null;
  if(UI.err){
    h = '<div class="txt"><b>Loading the map failed</b><span class="mut">' + esc(UI.err) + '</span></div><div class="acts"><button class="btn" data-act="retry">Try again</button></div>';
  } else if(UI.loading || !DATA){
    h = '<div class="txt"><b>Loading map…</b></div>';
  } else if(!G){ h = '';   // hoofdmenu en landkeuze: zie 11
  } else if(G.over || UI.winShown){
    h = '';
  } else if((cs = cmdStripH()) != null){ h = cs;   // de kaartjes van Commandant (13d)
  } else if(UI.target){
    const nm = UI.target === 'drop' ? 'Air drop' : SPECIALS[UI.target].name;
    const how = UI.target === 'bunker' ? 'Tap one of your own provinces'
      : UI.target === 'drop' ? 'Tap a marked province. Undefended = captured at once.'
      : UI.target === 'nuke' ? 'Tap a marked province (within ' + AIR.bo.range + ' km of a bomber). You see the consequences first.'
      : 'Tap a marked province';
    h = '<div class="txt"><b>' + nm + '</b><span class="mut">' + how + '</span></div><div class="acts"><button class="btn" data-act="cancelT">Cancel</button></div>';
  } else if(UI.selAir.size){
    const ws = [...UI.selAir].map(airById).filter(Boolean);
    const nt = {}; for(const w of ws) nt[w.t] = (nt[w.t] || 0) + 1; const ts = Object.keys(AIR).filter(q => nt[q]), mix = ts.length > 1, t = ts[0] || 'fi';   // een basis is één groep op de kaart: kies hier één soort
    const hp = Math.round(ws.reduce((s,w) => s + w.hp, 0) / Math.max(1, ws.length)), zs = new Set(ws.map(w => w.zone || ''));
    const zn = zs.size > 1 ? zs.size + ' targets' : ws[0] && ws[0].zone ? esc(plek(ws[0].zone)) : 'Over the base', ver = ts.map(q => AIR[q].range), v0 = Math.min(...ver), v1 = Math.max(...ver);
    h = '<div class="sel"><span class="sico">' + ic(t) + '</span><span class="sb"><b>' + ws.length + '× ' + (mix ? 'aircraft' : AIR[t].name) + '</b>' + meter(hp, 100, hp > 60 ? 'ok' : hp > 30 ? 'warn' : 'hot')
      + '<span class="chip2">' + ic('doel') + zn + '</span><span class="chip2">' + ic('prov') + (v0 < v1 ? v0 + '–' : '') + v1 + ' km</span></span></div>'
      + '<div class="acts">' + (mix ? ts.map(q => '<button class="btn sm" data-act="aonly:' + q + '" title="Only: ' + AIR[q].name + '">' + ic(q) + nt[q] + '</button>').join('') : '') + '<button class="btn sm" data-act="airhome" title="Back to base">' + ic('stad') + 'Base</button><button class="btn sm pri" data-act="clear">' + ic('check') + 'Done</button></div>';
  } else if(UI.seaz != null && G.navy){
    figInit(); h = seaCardH(UI.seaz);
  }
  el.hidden = !h;
  if(h === stripSig || drukt(el)) return;
  stripSig = h;
  vulIn(el, h); fuxTitles(el);
}
$('strip').addEventListener('click', async e => {
  const b = e.target.closest('[data-act],[data-map]'); if(!b || b.disabled) return;
  sfx('tap');
  const a = b.dataset.act;
  if(armyAct(a)){ stripSig = null; renderAll(); return; }   // bevelen van het legerpaneel
  if(a === 'daily'){ const dl = dailyOf(); if(MAPNAME !== dl.map){ await switchMap(dl.map); } UI.diff = dl.diff; UI.pick = dl.c; UI.dailyKey = dl.key; fitCountry(dl.c); stripSig = null; renderAll(); return; }
  if(a === 'retry'){ UI.err = null; await switchMap(MAPNAME || 'europe', true); return; }
  if(a === 'new'){ toPick(); return; }
  else if(a === 'cont'){ UI.winShown = false; if(cardBlock()) G.cardPause = true; else G.paused = false; }
  else if(a === 'cancelT'){ UI.target = null; }
  else if(a === 'clear'){ clearSel(); UI.info = null; UI.confirm = null; }
  else if(a.startsWith('aonly:')) UI.selAir = new Set([...UI.selAir].filter(id => (airById(id) || {}).t === a.slice(6)));
  else if(a === 'airhome'){ for(const id of UI.selAir){ const w = airById(id); if(w){ w.zone = null; w.man = false; } } }
  else if(a === 'drop'){ UI.target = 'drop'; UI.sheet = null; }
  else if(a === 'halt') act('halte', [...UI.sel]);
  else if(a.startsWith('war:')){
    const c = a.slice(4);
    if(UI.confirm === a){ act('oorlog', c); UI.confirm = null; }
    else UI.confirm = a;
  }
  else if(a.startsWith('decl:')){ act('oorlog', a.slice(5)); }
  else if(a.startsWith('afi:') || a.startsWith('acas:')){ const [k, p] = a.split(':'), t = k === 'afi' ? 'fi' : 'cas'; UI.selAir = new Set(G.air.filter(w => w.c === G.player && w.t === t).map(w => w.id)); orderAir(p); UI.selAir = new Set(); overDirty = true; }
  else if(a.startsWith('apara:')){ const p = a.slice(6), ps = (UBY[G.player] || []).filter(u => u.t === 'para' && canDrop(u, p)).map(u => u.id), n = act('spring', ps, p) && ps.length; if(n) toast(n + ' paratrooper divisions land in ' + plek(p), 'good'); }
  else if(a.startsWith('brk:')){
    const c = a.slice(4);
    if(UI.confirm !== a){ UI.confirm = a; }
    else { UI.confirm = null; act('breek', c); }
  }
  else if(a.startsWith('just:')){
    act('doel', a.slice(5));
  }
  stripSig = null; renderAll();
});

/* ================= uitklapvel ================= */
let sheetSig = '';
// ---- bouwstenen voor de interface: iconen en meters i.p.v. zinnen ----
const pips = (v, n = 5) => { let h = '<span class="pips" aria-label="' + v + ' of ' + n + '">'; for(let i = 0; i < n; i++) h += '<i' + (i < v ? ' class="on"' : '') + '></i>'; return h + '</span>'; };
const meter = (v, max, cls) => '<span class="meter' + (cls ? ' ' + cls : '') + '"><i style="width:' + Math.max(0, Math.min(100, 100*v/Math.max(1e-9, max))) + '%"></i></span>';
// (fabriek: de generaal kiest de beste plek; zelf kiezen kan via een provincie → Fabriek hier)
const SHORT = {rocket:'Heavy blow to one province', sabot:'Industry halved for 60 days', blitz:'+35% attack, 15 days', mobil:'Army +30%, 180 days', bunker:'+20% defence, max 3'};
const SICON = {rocket:'rocket', sabot:'sabot', blitz:'blitz', mobil:'mobil', bunker:'bunker'};
function tile(k, n, dis, sub){
  const it = ITEMS[k];
  const tip = (AIR[k] ? AIR[k].name + ': ' + AIR[k].desc + ', range ' + AIR[k].range + ' km' : NSHIP[k] ? it.name + ': ' + NSHIP[k][3] : it.name + ': ' + (ROLE_TXT[k] || '')).replace(/"/g, '');
  let stats = '';
  if(AIR[k]) stats = '<span class="st2" title="Range">' + ic('doel') + AIR[k].range + ' km</span>';
  else if(it.kind === 'tech'){ const l = n.tech[it.tech]; stats = '<span class="st2" title="Level">' + pips(l, 3) + '</span>'; }
  return '<button class="tile" title="' + tip + '" data-q="' + k + '"' + (dis ? ' disabled' : '') + '>'
    + '<span class="tico">' + qIcon(k) + '</span>'
    + '<span class="tb"><span class="tn">' + it.name + (it.kind === 'tech' && n.tech[it.tech] < 3 ? ' ' + ROMAN[n.tech[it.tech]+1] : '') + '</span>'
    + '<span class="tmeta">' + stats + '<span class="st2 tcst">' + sub + '</span></span></span></button>';
}
// inklapbare sectie: dichtgeklapt is het één regel met het belangrijkste getal
const starsH = n => '<span class="stars" aria-label="' + n + ' stars">' + ic('ster').repeat(n) + '</span>';
const punten = n => NF.format(n) + (Math.round(10*n) === 10 ? ' point' : ' points');   // oorlogspunten, afgerond op een tiende
/* vredesconferentie: elke stad een eigen knop, het platteland samen in één (na een oorlog zijn het al snel tientallen provincies). Wat zo'n provincie kost staat in de tip */
const confLand = c => c.occ.length > 12 ? c.occ.filter(p => starOf(p) < 2) : [];
function confChips(c){
  const land = confLand(c), S = new Set(land), n = land.filter(p => c.sel.has(p)).length, stad = c.occ.filter(p => !S.has(p)).sort((x, y) => starOf(y) - starOf(x) || SW[y] - SW[x]);
  const knop = (k, on, t, lab) => '<button type="button" class="pchip' + (on ? ' on' : '') + '" data-cpp="' + k + '"' + tipA(t) + '>' + lab + '</button>';
  return stad.map(p => knop(p, c.sel.has(p), plek(p) + ' keep: ' + punten(SW[p]), esc(plek(p)) + starsH(starOf(p)))).join('')
    + (land.length ? knop('land', n > 0, 'All villages and fields around it: ' + punten(starSum(land)), ic('prov') + 'Countryside ' + n + '/' + land.length) : '');
}
function confTik(c, p){   // een provincie, of het hele platteland tegelijk (zoveel als de punten toelaten)
  const L = p === 'land' ? confLand(c) : [p], weg = L.some(q => c.sel.has(q)); let vol = false;
  for(const q of L){ if(weg){ c.sel.delete(q); continue; } if(confUsed(c) + SW[q] > c.pts){ vol = true; continue; } c.sel.add(q); }
  if(vol) toast('Not enough war points' + (p === 'land' ? ' for everything' : ''), 'war', 'pts'); c.preset = null; c.rev = (c.rev || 0) + 1;
}
// onderhandelen: drie mogelijke vredes, elk met precies wat jij krijgt en wat zij krijgen of houden (de kaart kleurt mee)
function negBlock(e){
  const d = dealInfo(e), nm = esc(cname(e));
  const cur = negOpt(e, d);
  const optH = (kind, icon, title, T, why, btn, cls) => '<div class="nopt' + (cur === kind ? ' on' : '') + (T ? '' : ' off') + '" data-nopt="' + kind + '"><div class="noh">' + ic(icon) + '<b>' + title + '</b>'
    + (T ? '<button class="btn sm ' + cls + '" data-deal="' + kind + ':' + e + '">' + btn + '</button>' : '') + '</div>'
    + (T ? (cur === kind ? termsH(T) : '<p class="tvs">' + termsView(T).txt + ' <span class="mut">Tap for the details and the map.</span></p>') : '<p class="tvs mut">' + why + '</p>') + '</div>';
  let h = '<div class="neg">';
  h += optH('keep', 'check', 'They cede land', dealTerms(e, 'keep'), d.occ.length ? nm + ' won’t cede anything yet: their surrender meter (' + pct(d.mE) + '%) must rise above yours (' + pct(d.mM) + '%).' : 'You don’t occupy any of their land yet.', ic('vrede') + 'Sign', 'pri');
  h += optH('white', 'wit', 'White peace', dealTerms(e, 'white'), d.dur < WHITE_MIN ? 'Too early: the war is only ' + Math.floor(d.dur) + (Math.floor(d.dur) === 1 ? ' day old' : ' days old') + '. ' + nm + ' will only discuss a peace without gains after ' + WHITE_MIN + ' days.' : nm + ' is winning and refuses a peace without gains.', ic('wit') + 'Sign', '');
  if(d.give.length) h += optH('give', 'agr', 'Accept their demand', dealTerms(e, 'give'), '', 'Accept', 'war');
  return h + '</div>';
}
const det = (k, sum, body, def) => { const open = UI.od && UI.od[k] !== undefined ? UI.od[k] : def; return '<details class="secd" data-d="' + k + '"' + (open ? ' open' : '') + '><summary>' + sum + '<i class="chev"></i></summary>' + body + '</details>'; };
function renderSheet(){
  const el = $('sheet');
  if(!G || !UI.sheet || G.over){ el.hidden = true; sheetSig = ''; return; }
  if(hudSheet(el)) return;   // logboek en menu: zie het blok "spelschil"
  const h = cmdSheetH(UI.sheet); if(h == null){ UI.sheet = null; el.hidden = true; sheetSig = ''; return; }
  if(h === sheetSig || drukt(el) || document.activeElement && document.activeElement.dataset.dq && el.contains(document.activeElement)) return;   // niet onder je vingers verversen, ook niet terwijl je een land zoekt
  sheetSig = h;
  const st = el.scrollTop, rij = el.querySelector('.rqs.vast'), sl = rij ? rij.scrollLeft : 0;
  vulIn(el, h); fuxTitles(el); el.hidden = false; el.scrollTop = st; if(sl && el.querySelector('.rqs.vast')) el.querySelector('.rqs.vast').scrollLeft = sl;
}
$('sheet').addEventListener('change', e => {
  const i = e.target.closest('[data-set]'); if(!i) return;
  const k = i.dataset.set;
  if(k === 'sound'){ setSound(i.checked); if(i.checked){ audioInit(); sfx('tap'); } }
  else if(k === 'music'){ audioInit(); setMusic(i.checked); }
  else if(k === 'vol'){ audioInit(); setVol(+i.value); sfx('tap'); }
  else if(k === 'cb'){ SET.cb = i.checked; saveSettings(); allFills(); baseDirty = true; }
  sheetSig = '';
});
$('sheet').addEventListener('click', e => {
  if(e.target.closest('.setrow, [data-cmd]')) return;   // instellingen: het change-event doet het werk; data-cmd: zie 13d
  if(e.target.closest('button')) sfx('tap');
  const me = G && G.player; if(!me) return;
  const tb = e.target.closest('[data-tab]');
  if(tb){ UI.sheet = tb.dataset.tab || null; UI.target = null; UI.armAct = null; sheetSig = ''; renderAll(); return; }
  if(e.target.closest('summary')){ setTimeout(() => { UI.od ||= {}; $('sheet').querySelectorAll('details[data-d]').forEach(d => UI.od[d.dataset.d] = d.open); sheetSig = ''; }, 0); return; }
  const ng = e.target.closest('[data-neg]'), dl = e.target.closest('[data-deal]'), ab = e.target.closest('[data-act]');   // niet 'act' noemen: zo heet de bevelfunctie
  if(ng){ UI.neg = UI.neg === ng.dataset.neg ? null : ng.dataset.neg; UI.negOpt = null; if(UI.neg) fitDeal(); }
  else if(dl && !dl.disabled){
    const [kind, e2] = dl.dataset.deal.split(':');
    if(!act('deal', e2, kind)) toast(cname(e2) + ' refuses', 'war'); else UI.neg = null;
  }
  else if(ab && ab.dataset.act === 'endcard'){ UI.winShown = true; G.paused = true; UI.sheet = null; }
  sheetSig = ''; renderAll();
});

function renderAll(){ dipKaart(); renderBar(); renderStrip(); renderSheet(); renderEnd(); renderCard(); renderArmies(); renderOl(); overC.classList.toggle('targeting', !!UI.target); overDirty = true; }
/* ================= vrede, kernwapen en kleine landen: interface ================= */
SIL.nuke = {p:'M16.9 20.49A9.8 9.8 0 0 1 7.1 20.49L10.3 14.94A3.4 3.4 0 0 0 13.7 14.94ZM2.2 12A9.8 9.8 0 0 1 7.1 3.51L10.3 9.06A3.4 3.4 0 0 0 8.6 12ZM16.9 3.51A9.8 9.8 0 0 1 21.8 12L15.4 12A3.4 3.4 0 0 0 13.7 9.06ZM10.1 12a1.9 1.9 0 1 0 3.8 0 1.9 1.9 0 1 0-3.8 0z'};
SHORT.nuke = 'Destroys a province; the world is shocked'; SICON.nuke = 'nuke';
ROLE_TXT.nuke = 'Ammo for a nuclear strike (Actions)';
ACH.push({id:'atom', t:'Destroyer of worlds', d:'Use a nuclear weapon', ic:'nuke'});
const yrsTxt = d => { const y = d / 365; const t = NF.format(y >= 1 ? Math.round(y * 2) / 2 : Math.round(y * 10) / 10); return t + (t === '1' ? ' year' : ' years'); };
// ---- de twee kolommen: wat jij krijgt, wat zij krijgen of houden, de beperkingen en één zin in gewone taal ----
function termsH(T, noTxt){
  const v = termsView(T), me = G.player, o = v.o, on = esc(cname(o)), oc = colorOf(o), s = T.s || {}, L = T.l, mineL = L === me;
  const pv = n => n === 1 ? 'province' : 'provinces';
  const prow = (cls, lab, ps) => {
    let f = 0; for(const p of ps) f += facN(p);
    const names = ps.slice().sort((x, y) => starOf(y) - starOf(x) || facN(y) - facN(x)).map(p => '<span class="pl" title="' + esc(CITY[p] && !CAPS.has(p) ? CITY[p] + ' · ' : CAPS.has(p) ? 'capital · ' : '') + NF.format(Math.round(facN(p) * 10) / 10) + ' factories">' + esc(plek(p)) + (starOf(p) > 1 ? starsH(starOf(p)) : '') + (facN(p) >= 0.45 ? '<small>' + NF.format(Math.round(facN(p) * 10) / 10) + ic('fab') + '</small>' : '') + '</span>').join('');
    const dk = 'tv' + cls + o, open = UI.od && UI.od[dk] !== undefined ? UI.od[dk] : ps.length <= 3;
    return '<details class="tvp" data-d="' + dk + '"' + (open ? ' open' : '') + '><summary><i class="tsw ' + cls + '" style="--oc:' + oc + '"></i><span><b>' + ps.length + '</b> ' + pv(ps.length) + ' ' + lab
      + '<small>' + Math.round(starSum(ps)) + ic('ster') + ' · ' + NF.format(Math.round(f * 10) / 10) + ic('fab') + '</small></span><i class="chev"></i></summary><div class="pls">' + names + '</div></details>';
  };
  const row = (icon, txt, cls) => '<div class="tvr' + (cls ? ' ' + cls : '') + '">' + ic(icon) + '<span>' + txt + '</span></div>';
  let a = '', b = '', m = '';
  if(v.gain.length) a += prow('gain', 'gained', v.gain);
  if(v.ret.length) a += prow('ret', 'back from their occupation', v.ret);
  if(v.lose.length) b += prow('lose', 'from you', v.lose);
  if(v.back.length) b += prow('back', 'back from your occupation', v.back);
  if(v.fac) m += row('fab', '<b>+' + NF.format(v.fac) + ' factories</b>, once, from ' + (mineL ? 'your' : 'their') + ' industry');
  if(v.trib != null) m += row('tijd', '<b>+' + NF.format(Math.round(v.trib * 10) / 10) + ' production per day</b> for ' + yrsTxt(v.tribDays) + ' (' + Math.round(100 * v.rate) + '% of ' + (mineL ? 'your' : 'their') + ' production)');
  if(v.iWin) a += m; else b += m;
  if(!a) a = row('vrede', v.iWin || v.even ? 'No land' : 'Peace: the war stops', 'mut');
  if(!b) b = row('vrede', 'Nothing gained', 'mut');
  a += '<div class="tvt">After that you have <b>' + v.nMe + '</b> ' + pv(v.nMe) + '</div>';
  b += '<div class="tvt">After that they have <b>' + v.nO + '</b> ' + pv(v.nO) + '</div>';
  // beperkingen: wie moet wat, en tot wanneer
  let x = '';
  if(v.dis){
    const d = v.dis, tot = 'until ' + dTxt(d.until);
    x += row('schild', d.sur ? '<b>' + on + ' disarmed ' + tot + '</b>: the surrender already disbanded ' + d.sur[0] + ' divisions and ' + d.sur[1] + ' wings; they may build up to <b>±' + d.half + '</b> at most (without this demand ±' + d.full + ') and half as many aircraft'
      : '<b>' + (mineL ? 'You are' : on + ' is') + ' disarmed ' + tot + '</b>: disbanded at once <b>' + d.du + ' of ' + d.u + ' divisions</b> and ' + d.da + ' of ' + d.a + ' wings; after that at most ±' + d.half + ' divisions (otherwise ±' + d.full + ')', mineL ? 'bad' : '');
  }
  if(v.dmz.length) x += row('bunker', '<b>Demilitarised border until ' + dTxt(G.day + SANC.dmz.days) + '</b>: ' + v.dmz.length + ' ' + pv(v.dmz.length) + ' of ' + (mineL ? 'you' : on) + ' along the border (<i class="tsw dmz"></i> dotted blue on the map) without troops and bunkers', mineL ? 'bad' : '');
  if(s.vas) x += row('vlag', '<b>' + on + ' becomes your vassal until ' + dTxt(G.day + SANC.vas.days) + '</b>: the country remains, won’t attack you, stays out of coalitions and hands over ' + Math.round(100 * SANC.vas.rate) + '% of its production');
  else if(s.pact) x += row('vrede', '<b>Non-aggression guarantee until ' + dTxt(G.day + SANC.pact.days) + '</b>: ' + on + ' won’t attack you and stays out of coalitions');
  if(s.reg) x += row('steun', '<b>Friendly government in ' + on + '</b>: their grudge against you disappears and the neighbours calm down');
  // bestand, agressie, oorlogssteun
  const thr = COAL_THR();
  let f = row('vrede', 'Truce until <b>' + dTxt(G.day + v.days) + '</b> (' + yrsTxt(v.days) + ' without war between you)');
  if(v.ae){ const hot = v.ae.top >= thr; f += row('agr', 'Aggression with neighbours <b>' + (v.ae.v >= 0 ? '+' : '−') + Math.abs(Math.round(v.ae.v)) + '</b>' + (v.ae.who && v.ae.v > 0 ? ' · ' + esc(cname(v.ae.who)) + ' reaches ' + Math.round(v.ae.top) + '/' + thr + (hot ? ': risk of a coalition' : '') : ''), hot ? 'bad' : ''); }
  else if(v.aeDown) f += row('agr', 'Aggression with neighbours <b>−' + v.aeDown + '</b>');
  if(v.ws) f += row('steun', 'Your war support <b>+' + v.ws + '%</b>');
  else if(T.kind === 'cap') f += row('steun', 'Your war support drops to <b>45%</b>', 'bad');
  return '<div class="tv"><div class="tvc me"><h4>You get</h4>' + a + '</div><div class="tvc they"><h4><span class="cdot" style="background:' + oc + '"></span>They ' + (v.iWin ? 'keep' : 'get') + '</h4>' + b + '</div></div>'
    + (x ? '<div class="tvx">' + x + '</div>' : '') + '<div class="tvx foot">' + f + '</div>' + (noTxt ? '' : '<p class="tvs">' + v.txt + '</p>');
}
// ---- sanctieknop in de conferentie: naam, wat het voor dit land betekent, prijs ----
function sancTxt(c, k){   // wat levert deze eis bij dit land op? En kan hij hier wel?
  const e = c.e, v = termsView(Object.assign(confTerms(c), {s:Object.assign({[k]:true}, k === 'trib' && c.s.rep ? {rep:true} : {})}));   // herstel naast ontmanteling: gerekend over de kleinere industrie
  let t, dis = false;
  if(k === 'rep') t = '+' + NF.format(repAmount(e)) + ' factories for you, once';
  else if(k === 'trib') t = '+' + NF.format(Math.round(v.trib * 10) / 10) + ' production per day for 5 years (20% of theirs)';
  else if(k === 'dem') t = 'Army and air force halved for 3 years: max ±' + v.dis.half + ' i.p.v. ±' + v.dis.full + ' divisions';
  else if(k === 'dmz'){ if(v.dmz.length) t = v.dmz.length + (v.dmz.length === 1 ? ' border province' : ' border provinces') + ' without troops and bunkers for 3 years'; else { t = 'You won’t share a land border after this peace'; dis = true; } }
  else if(k === 'pact') t = 'Truce of 5 years instead of 1; no coalition against you';
  else if(k === 'reg') t = 'Aggression with neighbours −8; their grudge against you erased';
  else t = '10 years: 30% of their production, no attack, no coalition' + (c.s.trib || c.s.pact ? ' (replaces reparations and guarantee)' : '');
  return [t, dis];
}
function sancBtnH(c, k){
  const S = SANC[k], [t, dis] = sancTxt(c, k);
  return '<button class="pchip wide sx' + (c.s[k] ? ' on' : '') + '" data-cx="' + k + '"' + (dis ? ' disabled' : '') + '>' + ic(S.ic) + '<span><b>' + S.name + '</b><small>' + t + '</small></span><i>' + S.cost + '</i></button>';
}
// ---- lopende verdragen: bij het land in de contextstrook en in het overzicht ----
function treatyFacts(c, only){
  if(!only){ let all = []; for(const t of fxeTrAll(c)) all = all.concat(treatyFacts(c, t)); return all; }   // alle lopende verdragen van dit land (ook met een eerdere winnaar)
  const t = only, me = G.player;
  const bn = t.by === me ? 'you' : cname(t.by), out = [];
  if(t.vas > G.day) out.push(['vlag', 'Vassal of ' + bn + ' until ' + dTxt(t.vas), 'Vassal: won’t attack ' + bn + ', stays out of coalitions and hands over ' + Math.round(100 * (t.rate || 0.3)) + '% of its production']);
  if(t.dem > G.day) out.push(['schild', 'Disarmed until ' + dTxt(t.dem), 'Army limit and air force halved: now at most ' + armyCap(c) + ' divisions']);
  if(t.trib > G.day) out.push(['tijd', 'Pays ' + (t.vas > G.day ? 'tribute' : 'reparations') + ' to ' + bn + ': ' + NF.format(Math.round((t.flow || 0) * (t.by === me ? (D().mePp || 1) : D().pp) * 10) / 10) + '/day until ' + dTxt(t.trib), Math.round(100 * (t.rate || 0.2)) + '% of the production goes every day to ' + bn]);
  if(t.dmz > G.day) out.push(['bunker', 'Border with ' + bn + ' demilitarised until ' + dTxt(t.dmz), 'No troops and no bunkers in the provinces that border ' + bn + ' by land']);
  if(t.pact > G.day && !(t.vas > G.day)) out.push(['vrede', 'Non-aggression guarantee until ' + dTxt(t.pact), 'Won’t attack ' + bn + ' and stays out of coalitions']);
  if(t.reg) out.push(['steun', 'Friendly government since ' + dTxt(t.reg), 'After the peace a moderate government came to power here']);
  return out;
}
function treatyChips(p, c){
  let h = '';
  for(const [icn, txt, tip] of treatyFacts(c)) h += '<span class="chip2 trc" title="' + esc(tip) + '">' + ic(icn) + esc(txt) + '</span>';
  if(inDmz(p)) h += '<span class="chip2 trc" title="Demilitarised border strip: no troops or bunkers allowed here">' + ic('bunker') + 'border strip</span>';
  const rl = radLeft(p); if(rl) h += '<span class="chip2 hot" title="Contaminated after a nuclear strike: half factory output and half supply">' + ic('nuke') + 'contaminated · ' + rl + ' d</span>';
  return h;
}
// ---- landkeuze: kansinschatting en de bonus voor kleine landen ----
function pickInfoH(c, diff){
  const ch = chanceOf(c, diff), u0 = udBase(c);
  let h = '<span class="hint2 chance k' + ch.k + '" title="An estimate from your strength against your neighbours, at this level">' + ic('doel') + '<span><b>Odds: ' + ch.lab + '.</b> ' + esc(ch.why) + '</span></span>';
  if(u0 >= 0.05){
    const res = Math.round(UD.res * u0);
    h += '<span class="hint2 udl">' + ic('schild') + '<span><b>Small country, so a bonus:</b> ' + udFacts(c, u0, diff).map(x => x[2]).join(', ') + (res ? ', ' + res + ' reservist divisions' : '') + ', score ×' + NF.format(udScore(c)) + '. Shrinks as you grow.</span></span>';
  }
  return h;
}
const tipPeace = p => { const rl = radLeft(p); return (rl ? ' <span class="warc">contaminated ' + rl + ' d</span>' : '') + (inDmz(p) ? ' <span class="mut">· border strip</span>' : ''); };
$('sheet').addEventListener('click', e => {
  if(!G || G.over) return;
  const nk = e.target.closest('[data-nk]'), no = e.target.closest('[data-nopt]');
  if(nk && !nk.disabled){
    const me = G.player, had = !!nat(me).atom, on = act('atoom');
    toast(on ? (had ? 'Nuclear project resumed' : 'Nuclear project started: ' + Math.round(100 * ATOM.drain) + '% of your production goes to it. Tap again to pause') : 'Nuclear project paused: your full production is available again', on ? 'good' : '', 'atom');
  }
  else if(no && !no.classList.contains('off') && !e.target.closest('button') && !e.target.closest('summary') && negOpt(UI.neg) !== no.dataset.nopt){ UI.negOpt = no.dataset.nopt; fitDeal(); }
  else return;
  sheetSig = ''; renderAll();
});
// uitgeklapte provincielijsten blijven open als de kaart opnieuw wordt opgebouwd
$('card').addEventListener('toggle', e => { const d = e.target; if(d && d.dataset && d.dataset.d) (UI.od ||= {})[d.dataset.d] = d.open; }, true);
// ---- kernaanval: de beslissingskaart met alle gevolgen ----
function nukeCardH(cd, head, opt){
  const p = cd.p, e = cd.e, me = G.player, pl = nukePlan(me, p), thr = COAL_THR(), m0 = meterOf(e);
  const row = (icn, lab, val) => '<div>' + ic(icn) + '<span>' + lab + '</span><b>' + val + '</b></div>';
  return head('nuke', 'Nuclear strike on ' + esc(plek(p)) + '?', esc(cname(e)) + ' · this cannot be undone', 'lose')
    + '<div class="crows">'
    + row('leger', 'Divisions in the target', pl.divs ? pl.divs + ' · ' + Math.round(pl.divs * 0.75) + ' destroyed, the rest broken' : 'geen')
    + row('fab', 'Industry', NF.format(Math.round(pl.fac * 10) / 10) + ' → ' + NF.format(Math.round(pl.fac * 2.5) / 10) + ' factories')
    + row('vlag', 'Their surrender meter', pct(m0) + '% → ±' + pct(m0 + pl.shock + 0.03) + '%')
    + row('steun', 'Their war support', '−' + pl.ws + '%')
    + row('fi', 'Chance of interception', Math.round(100 * pl.icpt) + '%')
    + row('agr', 'Aggression worldwide', '+' + Math.round(pl.ae * (D().ae || 1)) + ' · neighbours +' + Math.round(pl.aeNb * (D().ae || 1)))
    + row('steun', 'Your war support', '−' + pl.wsMe + '%')
    + row('nuke', 'Contamination', Math.round(ATOM.rad / 30) + ' months half output')
    + '</div>'
    + (pl.coal ? '<div class="aeline hot">' + ic('agr') + '<span>' + pl.coal + (pl.coal === 1 ? ' country rises' : ' countries rise') + ' above the coalition threshold because of this (' + thr + ')</span></div>' : '')
    + '<div class="copts">' + opt('yes', 'nuke', 'Drop the bomb', 'Costs the nuclear bomb and ' + SPECIALS.nuke.cp + ' command points', 'war') + opt('no', 'vrede', 'Call it off', 'The bomb stays in the arsenal') + '</div>';
}
function nukeFlash(){
  const f = $('flash'), s = $('stage');
  f.classList.add('nuke'); flash('#FFF6DC'); s.classList.add('big'); shake();
  setTimeout(() => { f.classList.remove('nuke', 'on'); s.classList.remove('big'); }, 1700);
}
// ---- de kaart bij een vrede: goud = naar jou, gearceerd in hun kleur = terug naar hen, rood = jij staat af, groen = terug naar jou ----
function negOpt(e, d){
  if(!e || !G.nations[e] || !atWar(G.player, e)) return null;
  d ||= dealInfo(e);
  const ok = {keep:d.keep.length > 0, white:d.white, give:d.give.length > 0};
  return ok[UI.negOpt] ? UI.negOpt : ok.keep ? 'keep' : ok.white ? 'white' : ok.give ? 'give' : null;
}
let DMC = {k:null, v:null};
function dealMap(){
  const me = G.player, cd = kaartNu();
  const neg = !cd && (UI.sheet === 'info' || UI.sheet === 'dip') && UI.neg && G.nations[UI.neg] && atWar(me, UI.neg) ? UI.neg : null;
  if(!cd && !neg) return null;
  const key = [G.day, CTRLV, WARV, cd ? cd.k + (cd.e || '') + cd.day + (UI.conf ? UI.conf.rev : '') : 'n' + neg + (UI.negOpt || '')].join('|');
  if(DMC.k === key && DMC.g === G) return DMC.v;
  let Ts = null, v = null;
  if(cd){
    if(cd.k === 'conf' || cd.k === 'offer' || cd.k === 'demand' || cd.k === 'arm'){ const T = cardTerms(cd); Ts = T ? [T] : null; }
    else if(cd.k === 'mysurr') Ts = capTerms();
    else if(cd.k === 'nuke') v = {nuke:cd.p, gain:[], lose:[], ret:[], back:[], dmz:[]};
  } else { const k = negOpt(neg), T = k && dealTerms(neg, k); Ts = T ? [T] : null; }
  if(Ts && Ts.length){
    v = {gain:[], lose:[], ret:[], back:[], dmz:[]};
    for(const T of Ts){ const x = termsView(T), col = colorOf(x.o); v.gain.push(...x.gain); v.lose.push(...x.lose); v.ret.push(...x.ret); for(const p of x.back) v.back.push([p, col]); v.dmz.push(...x.dmz); }
  }
  DMC = {k:key, v, g:G};
  return v;
}
const DPAT = {};
function dealPat(kind){   // arcering die op het scherm even groot blijft, hoe ver je ook inzoomt
  let p = DPAT[kind];
  if(!p){
    const c = document.createElement('canvas'); c.width = c.height = 8;
    const x = c.getContext('2d');
    if(kind === 'dot'){ x.fillStyle = 'rgba(235,245,255,.9)'; x.beginPath(); x.arc(4, 4, 1.3, 0, Math.PI * 2); x.fill(); }
    else { x.strokeStyle = kind === 'rad' ? 'rgba(214,236,84,.7)' : 'rgba(255,255,255,.6)'; x.lineWidth = kind === 'rad' ? 1.4 : 2; x.beginPath(); x.moveTo(-1, 9); x.lineTo(9, -1); x.moveTo(-2, 2); x.lineTo(2, -2); x.moveTo(6, 10); x.lineTo(10, 6); x.stroke(); }
    p = DPAT[kind] = octx.createPattern(c, 'repeat');
  }
  if(p.setTransform) p.setTransform(new DOMMatrix([V.k, 0, 0, V.k, 0, 0]));
  return p;
}
function dmzDraw(ctx, px, ps, al){   // gedemilitariseerde grens: blauwe waas met stippen en een gestreepte rand
  ctx.lineWidth = 1.8*px; ctx.setLineDash([5*px, 3.5*px]);
  for(const p of ps){ if(!PATH[p]) continue; ctx.globalAlpha = al; ctx.fillStyle = 'rgba(110,180,255,.38)'; ctx.fill(PATH[p], 'evenodd'); ctx.fillStyle = dealPat('dot'); ctx.fill(PATH[p], 'evenodd'); ctx.strokeStyle = '#A9D4FF'; ctx.stroke(PATH[p]); }
  ctx.globalAlpha = 1; ctx.setLineDash([]);
}
function drawDeal(ctx, px){
  const fillP = (ps, fill, stroke, dash) => {
    ctx.fillStyle = fill; ctx.strokeStyle = stroke; ctx.setLineDash(dash || []);
    for(const p of ps) if(PATH[p]){ ctx.fill(PATH[p], 'evenodd'); ctx.stroke(PATH[p]); }
    ctx.setLineDash([]);
  };
  ctx.lineWidth = 1.2*px;
  // besmet gebied blijft zichtbaar zolang het duurt
  if(G.rad){ const ps = Object.keys(G.rad).filter(p => G.rad[p] > G.day); if(ps.length){ fillP(ps, 'rgba(160,190,40,.2)', 'rgba(214,236,84,.85)', [2*px, 3*px]); ctx.fillStyle = dealPat('rad'); for(const p of ps) if(PATH[p]) ctx.fill(PATH[p], 'evenodd'); } }
  // gedemilitariseerde grenzen van verdragen waar jij partij bent
  if(G.tr){ const me = G.player; for(const c in G.tr) for(let t = G.tr[c]; t; t = t.prev){ if(t.dmz > G.day && (c === me || t.by === me)) dmzDraw(ctx, px, dmzStrip(c, t.by), 0.6); } }
  const m = dealMap(); if(!m) return;
  ctx.lineWidth = 1.6*px;
  for(const [p, col] of m.back){ if(!PATH[p]) continue; ctx.globalAlpha = .5; ctx.fillStyle = col; ctx.fill(PATH[p], 'evenodd'); ctx.globalAlpha = 1; ctx.fillStyle = dealPat('hatch'); ctx.fill(PATH[p], 'evenodd'); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.stroke(PATH[p]); }
  fillP(m.ret, 'rgba(109,219,123,.4)', '#7FE48C');
  fillP(m.lose, 'rgba(255,94,87,.5)', '#FF9A92');
  fillP(m.gain, 'rgba(255,196,58,.45)', '#FFC43A');
  if(m.dmz.length) dmzDraw(ctx, px, m.dmz, 1);
}
// schermruimte: het doel van een kernaanval (jouw keuze of een dreiging van de AI) en het besmettingsteken
function drawMarks(ctx, u1){
  const me = G.player, marks = [];
  const cd = cardOpen() ? G.cards[0] : null;
  if(cd && cd.k === 'nuke') marks.push([cd.p, '']);
  for(const c of MAJORS){ const a = G.nations[c] && G.nations[c].nkAim; if(a && (a.e === me || friendly(me, a.e) || c === me)) marks.push([a.p, Math.max(0, a.day - G.day) + ' d']); }
  const t = performance.now() / 1000;
  for(const [p, lab] of marks){
    const [x, y] = toScreen(P[p].a[0], P[p].a[1]), r = 17*u1 + Math.sin(t * 4) * 1.5*u1;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI*2); ctx.fillStyle = 'rgba(255,94,87,.25)'; ctx.fill(); ctx.strokeStyle = '#FF9A92'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, 10*u1, 0, Math.PI*2); ctx.fillStyle = '#F2D34B'; ctx.fill();
    drawSil(ctx, 'nuke', x, y, 15*u1, '#F2D34B', '#182341');
    if(lab){ ctx.font = '700 ' + (12*u1).toFixed(1) + 'px ' + FONT_UI; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(13,19,36,.85)'; ctx.strokeText(lab, x, y + 26*u1); ctx.fillStyle = '#fff'; ctx.fillText(lab, x, y + 26*u1); }
  }
  if(marks.length){ overDirty = true; bwLaad(VUT); }   // blijft pulseren; de paddenstoelwolk staat dan alvast klaar
  if(G.rad) for(const p in G.rad){
    if(!(G.rad[p] > G.day) || !P[p]) continue;
    const bb = P[p].b; if(bb && (bb[2] - bb[0]) / V.k < 30*u1) continue;   // te klein in beeld
    const [x, y] = toScreen(P[p].a[0], P[p].a[1] ); if(x < -20 || x > CW + 20 || y < -20 || y > CH + 20) continue;
    ctx.beginPath(); ctx.arc(x, y - 16*u1, 7.5*u1, 0, Math.PI*2); ctx.fillStyle = '#F2D34B'; ctx.fill();
    drawSil(ctx, 'nuke', x, y - 16*u1, 11.5*u1, '#F2D34B', '#182341');
  }
}
function drawNukeFx(ctx, f, now){
  if(atoomTeken(ctx, f, now)) return;   // zolang de wolk nog niet geladen is: de getekende versie
  const a = (now - f.t0) / 3600, [x, y] = toScreen(P[f.p].a[0], P[f.p].a[1]), R = Math.max(REM * 3.2, 110 / KM / V.k);
  ctx.save();
  for(let i = 0; i < 3; i++){   // schokgolven
    const b = a * 1.3 - i * 0.14; if(b <= 0 || b >= 1) continue;
    ctx.globalAlpha = (1 - b) * 0.85; ctx.strokeStyle = i ? '#FFD08A' : '#fff'; ctx.lineWidth = 3.5 - i;
    ctx.beginPath(); ctx.arc(x, y, R * (0.3 + 2.6 * b), 0, Math.PI * 2); ctx.stroke();
  }
  const fb = Math.min(1, a / 0.16), fr = R * (0.25 + 0.75 * fb) * (1 - 0.35 * Math.max(0, a - 0.3)), g = ctx.createRadialGradient(x, y, 0, x, y, fr);   // vuurbal
  g.addColorStop(0, 'rgba(255,255,255,' + (1 - a) + ')'); g.addColorStop(0.35, 'rgba(255,226,140,' + 0.95 * (1 - a) + ')'); g.addColorStop(0.75, 'rgba(240,110,40,' + 0.75 * (1 - a) + ')'); g.addColorStop(1, 'rgba(120,30,10,0)');
  ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, fr, 0, Math.PI * 2); ctx.fill();
  if(a > 0.1){   // de paddenstoel stijgt op
    const m = Math.min(1, (a - 0.1) / 0.5), up = R * 1.5 * m;
    ctx.globalAlpha = Math.min(1, (1 - a) * 1.7) * 0.9; ctx.fillStyle = '#5A4A42';
    ctx.beginPath(); ctx.moveTo(x - R*0.17, y); ctx.quadraticCurveTo(x - R*0.07, y - up*0.5, x - R*0.14, y - up); ctx.lineTo(x + R*0.14, y - up); ctx.quadraticCurveTo(x + R*0.07, y - up*0.5, x + R*0.17, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7C675A'; ctx.beginPath(); ctx.ellipse(x, y - up, R * (0.3 + 0.36*m), R * (0.17 + 0.14*m), 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,170,80,' + 0.75 * (1 - a) + ')'; ctx.beginPath(); ctx.ellipse(x, y - up + R*0.05, R * (0.2 + 0.2*m), R * 0.085, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
// camera: de provincies van de beslissing in het vrije deel van het scherm (naast of boven de kaart of het vel)
function fitDeal(){
  const cd = kaartNu();
  if(cd && cd.k === 'conf'){ fitConf(cd.e); return; }
  const m = dealMap();
  let ps = m ? (m.nuke ? [m.nuke].concat(ADJ[m.nuke]) : [...m.gain, ...m.lose, ...m.ret, ...m.back.map(x => x[0])]) : [];
  if(!ps.length){ const o = cd ? (cd.e || cd.o) : UI.neg; if(o && G.nations[o] && alive(o)) ps = owned(o).filter(p => dist(p, CN[o].cap) * KM < 2600); }
  if(!ps.length) return;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for(const p of ps){ const [x, y] = P[p].a; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const mg = Math.max(30, 150 / KM); x0 -= mg; y0 -= mg; x1 += mg; y1 += mg;
  const v = vrijVak(), wide = cw() >= 900, sh = $('sheet'), kr = $('card'), r = e => e && !e.hidden && e.offsetHeight ? e.getBoundingClientRect() : null, sr = UI.sheet ? r(sh) || (wide ? {right:v.l + 30*REM, top:v.b} : null) : null;   // het vrije deel van het scherm: naast het vel (breed scherm) of boven het vel (telefoon), onder een open beslissing
  let {l, t, b} = v; if(sr){ if(wide) l = Math.max(l, sr.right); else if(sr.top > t + 120) b = Math.min(b, sr.top); } { const q = cardOpen() && r(kr); if(q) t = Math.min(b - 160, Math.max(t, q.bottom)); }
  const fw = v.r - l - 32, fh = b - t - 32, k = Math.max((x1 - x0)/Math.max(80, fw), (y1 - y0)/Math.max(80, fh))*1.06;
  tweenView((x0 + x1)/2 - ((l + v.r)/2 - cw()/2)*k, (y0 + y1)/2 - ((t + b)/2 - chh()/2)*k, k);
}

/* ---- beslissingskaart: overgave, vredesconferentie, voorstellen van de vijand ---- */
let cardSig = '';
function renderCard(){
  const el = $('card');
  if(!G || G.over || !cardOpen()){
    if(!el.hidden){ el.hidden = true; cardSig = ''; UI.conf = null; overDirty = true; }
    UI.cardFit = null;
    if(G && G.cardPause && !cardOpen()){ G.cardPause = false; if(!(G.won && UI.winShown)) G.paused = false; }
    return;
  }
  const cd = G.cards[0], me = G.player, e = cd.e;
  if(!kaartOk(cd)){ G.cards.shift(); UI.conf = null; cardSig = ''; renderCard(); return; }   // verouderd: de oorlog is al voorbij
  if(cd.k === 'conf' && !UI.conf) UI.conf = confInit(e);
  // de kaart schuift mee: het betrokken gebied komt in het vrije deel van het scherm, naast of boven de beslissing
  { const fk = cd.k + ':' + (e || cd.o || '') + ':' + cd.day; if(UI.cardFit !== fk){ UI.cardFit = fk; if(cd.k !== 'surr') fitDeal(); } }
  const head = (icon, t, sub, cls) => '<div class="chead"><span class="eico ' + (cls || '') + '">' + ic(icon) + '</span><span class="ct"><b>' + t + '</b><small>' + sub + '</small></span></div>';
  const opt = (k, icon, t, sub, cls) => '<button class="copt ' + (cls || '') + '" data-c="' + k + '">' + ic(icon) + '<span><b>' + t + '</b><small>' + sub + '</small></span></button>';
  const nm = e ? esc(cname(e)) : '';
  let h = '';
  if(cd.k === 'surr'){
    const occ = occBy(me, e), kills = (G.kill || {})[me + '>' + e] || 0;
    h = head('vlag', nm + ' offers to surrender', 'Its army lays down its arms · ' + fmtDate(G.day), 'win')
      + '<div class="crows"><div>' + ic('prov') + '<span>You occupy</span><b>' + occ.length + ' prov · ' + Math.round(starSum(occ)) + starsH(1) + '</b></div>'
      + '<div>' + ic('dood') + '<span>Divisions destroyed</span><b>' + kills + '</b></div>'
      + '<div>' + ic('vlag') + '<span>Still in their hands</span><b>' + owned(e).length + ' prov</b></div></div>'
      + '<div class="copts">' + opt('conf', 'vrede', 'Peace conference', 'The war is over: divide the spoils', 'pri') + opt('fight', 'oorlog', 'Keep fighting', 'Take everything. Costs more aggression', 'war') + '</div>';
  } else if(cd.k === 'conf'){
    const c = UI.conf, used = Math.round(confUsed(c));
    h = stratOn() ? head('vrede', 'Peace conference', nm, 'win') + cmdConfH(c) : head('vrede', 'Peace conference', nm + ' · choose your demands', 'win')
      + '<div class="pts"><span>War points<small>occupied stars + destroyed divisions</small></span><b>' + used + ' / ' + c.pts + '</b></div>' + meter(used, c.pts, used > c.pts ? 'hot' : '')
      + '<div class="seg3">' + [['alles', 'Everything', 'Keep everything you occupy'], ['grens', 'Border + reparations', 'Only provinces on your border, plus reparations and a border strip: less aggression'], ['veilig', 'Safe', 'No land, but reparations, disarmament and guarantees: almost no aggression']].map(([k, l, t]) => '<button class="btn sm' + (c.preset === k ? ' pri' : '') + '" data-cp="' + k + '" title="' + t + '">' + l + '</button>').join('') + '</div>'
      + '<div class="sub2">Provinces<small>tap to choose · a city costs more points</small></div><div class="pchips">'
      + '<div class="pchips">' + (c.occ.length ? confChips(c) : '<span class="mut">You occupy none of their land</span>') + '</div>'
      + '<div class="sub2">Sanctions<small>tap to demand · price in war points</small></div>'
      + SANC_ORDER.map(k => sancBtnH(c, k)).join('')
      + '<div class="sub2">You are signing</div>' + termsH(confTerms(c), true) + '<p class="tvs only-s">' + termsView(confTerms(c)).txt + '</p>'
      + '<div class="cfoot"><p class="tvs only-w">' + termsView(confTerms(c)).txt + '</p><div class="cbtns"><button class="btn sm" data-c="back">Back</button><button class="btn pri wide" data-c="sign">' + ic('check') + 'Sign peace</button></div></div>';
  } else if(cd.k === 'mysurr'){
    const Ts = capTerms();
    h = head('vlag', 'Your country is about to collapse', 'Surrender ' + pct(meterOf(me)) + '% · ' + fmtDate(G.day), 'lose')
      + '<div class="sub2">If you capitulate<small>these are their terms</small></div>'
      + Ts.map(T => (Ts.length > 1 ? '<div class="tvn"><span class="cdot" style="background:' + colorOf(T.w) + '"></span>' + esc(cname(T.w)) + '</div>' : '') + termsH(T)).join('')
      + '<div class="copts">' + opt('yes', 'vlag', 'Capitulate', 'You sign the terms above. The war is over', 'war')
      + opt('no', 'schild', 'Fight on', 'To the last province. This choice returns in 60 days') + '</div>';
  } else if(cd.k === 'nuke'){
    h = nukeCardH(cd, head, opt);
  }
  { const nog = G.cards.filter(ntfUrg).length - 1; if(nog > 0) h += '<div class="cmore">' + nog + ' more to decide</div>'; }
  if(h === cardSig || drukt(el)) return;
  cardSig = h; UI.cardOn = cardKey(cd); el.className = 'glass k-' + cd.k + ' dock ntf-top'; vulIn(el, h); el.hidden = false; overDirty = true;
}
$('card').addEventListener('click', e => {
  const b = e.target.closest('button'); if(!b || !G || !cardOpen()) return;
  if(UI.cardOn !== cardKey(G.cards[0])){ cardSig = ''; renderCard(); return; }   // net op dit moment kwam er een andere beslissing voor in de plaats
  sfx('tap');
  const c = UI.conf;
  if(b.dataset.c) cardPick(b.dataset.c);
  else if(c && b.dataset.cp) confPreset(c, b.dataset.cp);
  else if(c && b.dataset.cpp) confTik(c, b.dataset.cpp);
  else if(c && b.dataset.cx){ if(!confToggle(c, b.dataset.cx)) toast('Not enough war points', 'war', 'pts'); }
  cardSig = ''; stripSig = null; sheetSig = ''; renderAll();
});
/* ---- eindkaart: overwinning, capitulatie of 1946 ---- */
let endSig = '';
function renderEnd(){
  const el = $('endcard');
  const show = G && (G.over || (G.won && UI.winShown && !cardBlock()));   // één venster tegelijk: eerst de openstaande beslissing, dan het eindverslag
  if(!show){ if(!el.hidden) el.hidden = true; endSig = ''; return; }
  const sc = score(), rk = rankOf(sc), best = bestOf(MAPNAME, G.player, G.year);
  const sh = Math.round(100*owned(G.player).length/PIDS.length);
  const done = G.obj.filter(o => o.done).length;
  const win = G.won && !G.over;
  const title = win ? (G.total ? 'Total victory' : 'Victory') : 'Capitulation';
  const sub = win ? (G.total ? 'All of ' + MAPS[MAPNAME].name + ' is yours · ' + fmtDate(G.total) : 'You control ' + winTxt() + ' of the map') : esc(cname(G.player)) + ' surrenders · ' + fmtDate(G.day);
  const h = '<div class="eh">' + ic(win ? 'ster' : 'vlag') + '<span>' + (win ? 'Final report · victory' : 'Final report · defeat') + '</span><i>' + fmtDay(G.day) + '</i></div>'
    + '<span class="eico">' + ic(win ? 'medaille' : 'dood') + '</span>'
    + '<span class="et">' + title + '</span><span class="esub">' + sub + '</span>'
    + '<span class="escore">' + sc + '<small>' + rk + (best > 0 && sc >= best ? ' · record' : best ? ' · record ' + best : '') + '</small></span>'
    + '<div class="erows">'
    + '<div>' + ic('prov') + '<span>Land</span><b>' + sh + '%</b></div>'
    + '<div>' + ic('doel') + '<span>Goals reached</span><b>' + done + '/' + G.obj.length + '</b></div>'
    + '<div>' + ic('vlag') + '<span>Countries defeated</span><b>' + G.stats.caps + '</b></div>'
    + '<div>' + ic('dood') + '<span>Divisions lost</span><b>' + G.stats.lost + '</b></div>'
    + ((G.newAch || []).length ? '<div>' + ic('ster') + '<span>Achievement: ' + G.newAch.map(id => (ACH.find(z => z.id === id) || {}).t).filter(Boolean).join(', ') + '</span></div>' : '')
    + '</div><div class="ebtns">'
    + (win ? '<button class="btn" data-e="cont">' + (G.total ? 'View your empire' : 'Keep playing') + '</button>' : NET.rol === 'gast' ? '' : '<button class="btn" data-e="again">' + ic('leger') + 'Again as ' + esc(cname(G.player)) + '</button>')
    + (NET.rol === 'gast' ? '<button class="btn pri" data-e="menu">' + ic('deur') + 'Main menu</button></div>' : '<button class="btn pri" data-e="new">' + ic('vlag') + 'New game</button></div>')
    + '<div class="ebtns2"><button class="btn sm ghost" data-e="share" title="Share your score">' + ic('steun') + 'Share your score</button><button class="btn sm ghost" data-e="menu">' + ic('deur') + 'Main menu</button></div>';
  if(h === endSig) return;
  endSig = h; el.className = 'glass ' + (win ? 'win' : 'lose'); el.innerHTML = h; el.hidden = false;
  fxjEnd(el, win, sc);   // beker of witte vlag, score die optelt, sterren, confetti
}
$('endcard').addEventListener('click', e => {
  const b = e.target.closest('[data-e]'); if(!b) return;
  sfx('tap');
  if(b.dataset.e === 'new'){ toPick(); }
  else if(b.dataset.e === 'menu'){ toMenu(); }
  else if(b.dataset.e === 'share'){
    const txt = 'Iron Meridian: ' + score() + ' points (' + rankOf(score()) + ') as ' + cname(G.player) + ' on ' + DIFF[G.diff].name + (G.won ? ' — victory!' : '') + (G.daily ? ' · challenge of ' + G.daily : '') + ' · ' + location.href.split('#')[0];
    if(navigator.share){ navigator.share({title:'Iron Meridian', text:txt}).catch(() => {}); }
    else if(navigator.clipboard){ navigator.clipboard.writeText(txt).then(() => toast('Score copied to the clipboard', 'good')).catch(() => toast(txt, '')); }
    else toast(txt, '');
    return;
  }
  else if(b.dataset.e === 'again'){ const c = G.player, d = G.diff, o = G.opt, y = G.year; clearToasts(); newGame(c, d, o, y); onGameLoaded(true); }
  else { UI.winShown = false; if(cardBlock()) G.cardPause = true; else act('pauze', false); }   // doorspelen: met een open beslissing pas na die beslissing
  renderAll();
});
