'use strict';
/* ================= geluid: synthetisch (WebAudio), geen bestanden nodig ================= */
// instellingen (ook voor latere opties) in één opslagsleutel
const SETTINGS_KEY = 've_settings';
const SET = Object.assign({sound:true, music:true, vol:0.6, cb:false, nato:true}, (() => { try{ return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'); }catch(e){ return {}; } })());
function saveSettings(){ try{ localStorage.setItem(SETTINGS_KEY, JSON.stringify(SET)); }catch(e){} }
let AC = null, MASTER = null, MUSIC = null, musicTimer = 0;
const SFX_LAST = {};
const SFX_MIN = {tap:60, cap:140, capbig:300, lossmin:400, loss:600, build:300, battle:3000, order:120, attack:200, card:500, war:600, win:2000, lose:2000, ach:800};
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
  if(!SET.sound || !AC || AC.state !== 'running') return;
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
  if(SET.easy && G && (msg = ezSay(msg, kind, key)) == null) return;   // eenvoudige stand: meldingen in gewone taal
  if(SET.easy && G && key !== 'ez' && !ezMine(msg)){ logAdd(msg, kind, key); return; }   // nieuws over andere landen staat alleen in het logboek
  if(G && !window.event && !ntfShow(msg, kind, key)){ logAdd(msg, kind, key); return; }   // routine en nieuws over anderen: alleen logboek
  if(logAdd(msg, kind, key)) return;   // logboek en nieuwsregel; grote gebeurtenissen krijgen een banier in plaats van een melding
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
// welke meldingen verschijnen bovenaan? Wat de speler direct raakt; routine (productie, onderzoek, integratie, tellingen) en wat
// tussen andere landen gebeurt gaat alleen naar het logboek. Antwoorden op een eigen klik verschijnen altijd (window.event).
const NTF_QUIET = /gereed|geïntegreerd|ontwikkeld|Onderzoek afgerond|^Onderscheiding|^Doel behaald|zoekt.*bescherming|garandeert|sabotage|beschadigd|offensief|noodtoestand|instorten|mobilis|Mobilisatie|provincies? ingenomen|ingenomen$|veroverd\.?$|^Nieuwe (fabriek|divisie|eskader)|Eerste stappen|Welkom/i;
function ntfShow(msg, kind, key){
  if(typeof msg !== 'string') return true;
  if(key === 'ez' || key === 'treaty' || key === 'beslis') return true;
  if(NTF_QUIET.test(msg)) return false;
  return ezMine(msg);
}
// minder tekst in de volledige stand: de tweede regel van een knop en lange uitlegregels gaan naar de tooltip (aanwijzen of lang drukken)
function fuxTitles(el){
  for(const b of el.querySelectorAll('.btn.two, .fsb')){
    const sm = b.querySelector('small'); if(!sm) continue;
    const t = sm.textContent.trim(); if(t && !b.title) b.title = t;
    if(!b.getAttribute('aria-label')) b.setAttribute('aria-label', b.textContent.replace(t, '').trim() + (t ? ': ' + t : ''));
  }
  for(const p of el.querySelectorAll('p.help')){ const t = p.textContent.trim(); if(t.length < 70) continue; p.classList.add('fux-long'); const i = document.createElement('button'); i.type = 'button'; i.className = 'fux-i'; i.title = t; i.setAttribute('aria-label', 'Uitleg: ' + t); i.textContent = 'i'; i.onclick = ev => { ev.stopPropagation(); p.classList.toggle('fux-open'); }; p.before(i); }
}
function fade(el){ if(!el) return; el.classList.add('out'); setTimeout(() => el.remove(), 420); }

/* ================= balk ================= */
const ICON_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
const ICON_PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="5" width="3.6" height="14" rx="1"/><rect x="13.9" y="5" width="3.6" height="14" rx="1"/></svg>';
function renderBar(){
  const pb = $('playBtn');
  const running = G && !G.paused && !G.over;
  pb.innerHTML = running ? ICON_PAUSE : ICON_PLAY;
  pb.classList.toggle('pulse', !!(G && G.paused && !G.over));
  pb.disabled = !G || !!G.over;
  { const d = G ? Math.floor(G.day) : 0, dh = G ? '<b>Dag ' + d + '</b><small>jaar ' + (Math.floor(d / 365) + 1) + '</small>' : ''; const de = $('date'); if(de._h !== dh){ de._h = dh; de.innerHTML = dh; } }
  { const pt = running ? 'Pauzeer (spatie)' : 'Verder (spatie)'; if(pb.dataset.tip !== pt){ pb.dataset.tip = pt; pb.setAttribute('aria-label', pt); } }
  const lit = G ? G.speed : 0;
  [...$('speedBtn').querySelectorAll('i')].forEach((i,k) => i.classList.toggle('lit', k < lit));
  $('speedBtn').disabled = !G;
  $('myDot').style.background = G ? colorOf(G.player) : '#A9B9DB';
  for(const b of document.querySelectorAll('[data-sheet]')){ b.classList.toggle('on', UI.sheet === b.dataset.sheet); b.disabled = !G || !!G.over; }
  const wb = $('warBtn');
  const ens = G && !G.over ? enemiesOf(G.player) : [];
  const ms = ens.map(c => pct(meterOf(c)));
  const wsig = ens.map((c, i) => c + ':' + ms[i]).join(',');
  if(wb.dataset.sig !== wsig){
    wb.dataset.sig = wsig;
    wb.hidden = !ens.length;
    wb.title = ens.length ? 'In oorlog met ' + ens.map((c, i) => cname(c) + ' (geeft op ' + ms[i] + '%)').join(', ') : '';
    wb.setAttribute('aria-label', wb.title || 'Oorlogen');
    // lopende oorlogen als rode vaandels: kleur van de vijand en hoe dicht hij bij overgave is
    wb.innerHTML = ens.slice(0, 4).map((c, i) => '<span class="pen"><span class="cdot" style="background:' + colorOf(c) + '"></span><b>' + ms[i] + '%</b></span>').join('')
      + (ens.length > 4 ? '<span class="pen more">+' + (ens.length - 4) + '</span>' : '');
  }
  renderQueue();
  renderStatus();
  renderHud();
}
$('playBtn').addEventListener('click', togglePause);
$('speedBtn').addEventListener('click', () => { if(!G) return; G.speed = G.speed % 4 + 1; renderBar(); });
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
  if(!G || G.over){ if(!el.hidden){ el.hidden = true; statusSig = ''; } return; }
  const n = nat(G.player), me = G.player;
  const divs = UCNT[me] != null ? UCNT[me] : G.units.filter(u => u.c === me).length;
  const wings = ACNT[me] != null ? ACNT[me] : G.air.filter(w => w.c === me).length;
  const cap = armyCap(me), full = divs >= cap, aeM = maxAE(), aeHot = hotCount(COAL_THR()*0.8) >= 2, mM = meterOf(me);
  const acap = airCap(me), mine = owned(me).length, sc = score(), wsh = winShare(), [su, st] = slotTot(me);
  const cell = (go, cls, icon, val, lbl, tip) => '<span class="hc' + (cls ? ' ' + cls : '') + '" data-go="' + go + '" data-tip="' + esc(tip) + '">' + icon + '<span class="hv"><b>' + val + '</b><small>' + lbl + '</small></span></span>';
  const h = cell('info', '', ic('prov'), mine + '<em>' + Math.round(100*mine/PIDS.length) + '%</em>' + trendH(4, mine, 0.5), 'gebied', 'Gebied: ' + mine + ' van de ' + PIDS.length + ' provincies (' + Math.round(100*mine/PIDS.length) + '%).\nOverwinning bij ' + Math.round(100*wsh) + '% van de kaart: ' + Math.ceil(PIDS.length*wsh) + ' provincies.')
    + cell('prod', '', SI.pp, NF.format(n.ppd) + trendH(1, n.ppd, 0.15), 'per dag', 'Productie per dag: hiermee bouw je alles.\nFabrieken ' + NF.format(facTot(me)) + ' · bouwplekken ' + NF.format(su) + '/' + st + ' · wachtrij ' + n.q.length + '/10\nSneltoets P')
    + cell('prod', full ? 'low' : '', SI.dv, divs + '<em>/' + cap + '</em>' + trendH(2, divs, 0.5), 'leger', 'Divisies / legerlimiet.\nDe limiet komt uit je mankracht (' + NF.format(n.man || 0) + ' mln) en een beetje uit je fabrieken, maal je oorlogssteun.' + (full ? '\nLimiet bereikt: verover en integreer land, of gebruik Mobilisatie.' : ''))
    + cell('prod', wings >= acap ? 'low' : '', SI.air, wings + '<em>/' + acap + '</em>', 'lucht', 'Eskaders / luchtmachtlimiet. De limiet groeit met je fabrieken.')
    + cell('info', n.ws < 25 ? 'low' : '', SI.ws, Math.round(n.ws) + '%' + trendH(3, n.ws, 1.5), 'steun', 'Oorlogssteun: vermenigvuldigt je legerlimiet.\nStijgt als je wordt aangevallen; daalt bij aanvalsoorlogen, verlies en bombardementen. Lage steun: je geeft sneller op.')
    + cell('spec', n.cp >= 95 ? 'full' : '', SI.cp, Math.floor(n.cp) + '', 'bevel', 'Bevelpunten (max 100, +0,5 per dag): voor speciale acties en het rechtvaardigen van een oorlog.\nSneltoets A')
    + cell('info', '', ic('medaille'), sc + '', 'score', 'Score (' + rankOf(sc).toLowerCase() + '): gebied, doelen en verslagen landen. Geen tijdslimiet.\nBrons vanaf 350 · zilver 800 · goud 1400')
    + (aeM.m >= 1 ? cell('info', aeHot ? 'low' : '', SI.ae, Math.round(aeM.m) + '<em>/' + COAL_THR() + '</em>', 'agressie', 'Agressie: hoe bang andere landen voor je zijn (hoogste: ' + (aeM.who ? cname(aeM.who) : '—') + ').\nBij ' + COAL_THR() + ' of meer bij 3 landen tegelijk volgt een coalitie tegen jou.') : '')
    + (mM >= 0.4 ? cell('info', 'low', ic('vlag'), pct(mM) + '%', 'overgave', 'Je overgavemeter: bij 100% moet je capituleren of doorvechten tot het einde.') : '');
  el.hidden = false;
  if(h !== statusSig){ statusSig = h; el.innerHTML = h; }
}
$('status').addEventListener('click', e => { if(!G) return; const c = e.target.closest('[data-go]'), k = c ? c.dataset.go : 'info'; sfx('tap'); UI.sheet = UI.sheet === k ? null : k; sheetSig = ''; renderAll(); });

/* ================= wachtrij ================= */
const SVGI = (inner, fill) => '<svg viewBox="0 0 24 24" ' + (fill ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"') + '>' + inner + '</svg>';
const QICON = {
  inf:  SVGI('<circle cx="12" cy="5" r="2.6"/><path d="M12 8.5c-2 0-3.2 1.2-3.2 3.2V15h2v6h2.4v-6h2v-3.3c0-2-1.2-3.2-3.2-3.2z"/>', 1),
  mot:  SVGI('<rect x="2" y="7" width="12" height="9" rx="1"/><path d="M14 10h4l3 3.5V16h-7z"/><circle cx="6.5" cy="17.5" r="2.2" fill="#17213E" stroke="currentColor" stroke-width="1.6"/><circle cx="17" cy="17.5" r="2.2" fill="#17213E" stroke="currentColor" stroke-width="1.6"/>', 1),
  tank: SVGI('<rect x="2.5" y="13" width="19" height="6" rx="3"/><rect x="7" y="8.5" width="9" height="4.5" rx="1.2"/><path d="M15.5 10h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>', 1),
  art:  SVGI('<circle cx="8" cy="15" r="4"/><path d="M9.5 13.5L21 4M3 20.5h12"/>'),
  mar:  SVGI('<circle cx="12" cy="4.5" r="1.8"/><path d="M12 6.3V21M8 10h8M4 14c0 4 4 7 8 7s8-3 8-7"/>'),
  para: SVGI('<path d="M3 11a9 9 0 0 1 18 0M3 11l9 7 9-7M12 18v3"/>'),
  aa:   SVGI('<path d="M3 20h18M7 20l3-15M14 20l3-15"/><rect x="8" y="14" width="8" height="3" rx="1"/>'),
  fi:   SVGI('<path d="M12 2l1.6 7 7.4 4v2l-7.4-2-.6 5 2.5 2v1.5L12 20.5 8.5 21.5V20l2.5-2-.6-5L3 15v-2l7.4-4z"/>', 1),
  cas:  SVGI('<path d="M12 2.5l1.3 4.5H21v2.5l-7.7 1.5-.5 6 2.7 2v1.5L12 19.8l-3.5 1v-1.5l2.7-2-.5-6L3 9.5V7h7.7z"/><circle cx="6.5" cy="13" r="1.4"/><circle cx="17.5" cy="13" r="1.4"/>', 1),
  bo:   SVGI('<path d="M12 2.5l1.3 6 8.2 3.5v2.5l-8.2-1.5-.5 5 2.7 2v1.6L12 20.6l-3.5 1v-1.6l2.7-2-.5-5-8.2 1.5V12l8.2-3.5z"/><circle cx="7" cy="17.5" r="1.4"/><circle cx="17" cy="17.5" r="1.4"/>', 1),
  rocket:SVGI('<path d="M12 2c2.6 2.2 3.6 5.4 3.6 9v6h-7.2v-6c0-3.6 1-6.8 3.6-9z"/><path d="M8.4 13l-3 3.5V19l3-1.5zM15.6 13l3 3.5V19l-3-1.5zM10.5 18h3l-1.5 4z"/>', 1),
  fab:  SVGI('<path d="M3 20V11l5 3v-3l5 3V8l3-4h3v16z"/><path d="M3 20h18"/>'),
  tech: SVGI('<path d="M9 3h6M10 3v6L5 19a1.5 1.5 0 0 0 1.3 2h11.4A1.5 1.5 0 0 0 19 19l-5-10V3"/><path d="M7.5 15h9"/>')
};
const qIcon = k => ic(ITEMS[k].kind === 'tech' ? 'tech' : ITEMS[k].kind === 'unit' ? domOfKey(k) : k);
let qArm = -1, qArmT = 0, qSig = '';
function renderQueue(){
  const host = $('queue');
  if(!G || G.over){ if(qSig !== ''){ host.innerHTML = ''; qSig = ''; } return; }
  const n = nat(G.player);
  if(qArm >= 0 && performance.now() - qArmT > 2500) qArm = -1;
  let acc = 0, h = '';
  n.q.forEach((q, i) => {
    const it = ITEMS[q.k], cost = itemCost(G.player, q.k);
    acc += cost - q.p;
    const days = Math.ceil(acc / Math.max(0.1, n.ppd));
    const nm = it.kind === 'tech' ? it.name + ' ' + ROMAN[n.tech[it.tech] + 1] : it.name;
    h += '<button class="qb glass' + (q.wait ? ' wait' : '') + (qArm === i ? ' arm' : '') + '" data-i="' + i + '" title="' + nm + ' · ' + (q.wait === 'air' ? 'luchtmachtlimiet bereikt: meer fabrieken nodig' : q.wait === 'slot' ? 'geen bouwplek vrij: verover of integreer land' : q.wait ? 'legerlimiet bereikt: meer mankracht nodig (verover en integreer land) of Mobilisatie' : '~' + days + ' d') + (q.at ? ' · ' + P[q.at].n : '') + ' · tik 2× om te annuleren" aria-label="' + nm + '">'
      + '<span class="fill" style="height:' + Math.round(100*q.p/cost) + '%"></span>' + qIcon(q.k)
      + '<span class="d">' + (q.wait ? '!' : days) + '</span></button>';
  });
  // lege wachtrij: je fabrieken staan stil; een knipperende knop opent Productie
  if(!n.q.length) h = '<button class="qb glass idle" data-i="-1" title="De wachtrij is leeg: je fabrieken staan stil. Open Productie (P)" aria-label="Wachtrij leeg: open Productie">' + ic('fab') + '<span class="d">leeg</span></button>';
  if(h === qSig) return;
  qSig = h; host.innerHTML = h;
}
$('queue').addEventListener('pointerup', e => {
  const b = e.target.closest('.qb'); if(!b || !G) return;
  const i = +b.dataset.i;
  if(i < 0){ sfx('tap'); UI.sheet = 'prod'; sheetSig = ''; renderAll(); return; }
  if(qArm === i){ nat(G.player).q.splice(i, 1); qArm = -1; }
  else { qArm = i; qArmT = performance.now(); }
  qSig = null; renderQueue(); sheetSig = '';
});

/* ================= contextstrook ================= */
const INTRO = [
  ['Fabrieken bouwen alles', 'Meer fabrieken = sneller bouwen, maar elke provincie heeft beperkte <b>bouwplekken</b>. Nieuw land = nieuwe plekken en meer mankracht.', ['fab','tijd','inf']],
  ['Bevel geven', 'Tik een stapel en sleep naar een doel. Je ziet meteen je kans.', ['leger','zwaard','berg']],
  ['Oorlog met beleid', '<b>Rechtvaardig</b> een oorlog voor halve agressie. Neem steden met <b>sterren</b> in tot de vijand opgeeft.', ['vrede','ster','vlag']],
  ['Haal je doelen', 'Doelen en score staan in <b>Overzicht</b>. Speel zo lang je wilt.', ['doel','medaille','vlag']]
];
let stripSig = null, stripPress = false;
/* ---- eerste stappen: spelen in plaats van uitleggen. Vier dingen die je doet, met een vinkje zodra het gelukt is ---- */
const FS = [
  {k:'prod', t:'Bouw iets', s:'Open Productie en tik een tegel', ic:'fab', done: () => nat(G.player).q.length > 0},
  {k:'order', t:'Geef een bevel', s:'Tik je stapel, dan een provincie', ic:'leger', done: () => G.units.some(u => u.c === G.player && (u.man || u.path.length))},
  {k:'war', t:'Kies een doel', s:'Tik een buurland: Rechtvaardig', ic:'vrede', done: () => !!G.just || Object.keys(G.wg || {}).some(x => G.wg[x] >= G.day) || enemiesOf(G.player).length > 0},
  {k:'gen', t:'Zet de generaal aan', s:'Hij regelt de rest', ic:'gen', done: () => !!nat(G.player).auto}
];
const fsDone = () => FS.every(f => f.done());
const fsOpen = () => G && !G.over && !stratOn() && !UI.winShown && !UI.target && !UI.selAir.size && !UI.sel.size && !UI.info && !cardBlock() && !G.fsHide && G.day < 365 && !fsDone();
function fsH(){
  const n = FS.filter(f => f.done()).length;
  return '<div class="fsrow"><span class="fst"><b>Eerste stappen</b><small>' + n + '/' + FS.length + '</small></span>'
    + FS.map(f => '<button class="fsb' + (f.done() ? ' done' : '') + '" data-act="fs:' + f.k + '" title="' + f.s + '">' + ic(f.done() ? 'check' : f.ic) + '<span>' + f.t + '<small>' + f.s + '</small></span></button>').join('')
    + '<button class="btn sm ghost" data-act="fs:hide" aria-label="Verbergen">×</button></div>';
}
function fsTick(){   // beloning als alles gelukt is (één keer)
  if(!G || G.fsRew || !fsDone()) return;
  G.fsRew = 1; nat(G.player).cp = Math.min(100, nat(G.player).cp + 15);
  toast('Eerste stappen gezet: +15 bevelpunten. Verder gaat het vanzelf: de generaal regelt het leger, jij kiest de oorlogen', 'good', 'fs');
}
function readSave(){
  for(const k of [SAVE_KEY, SAVE_KEY + '.bak']){ try{ const s = localStorage.getItem(k); if(s){ const o = JSON.parse(s); if(o && o.G && o.map) return o; } }catch(e){} }
  return null;
}
// provinciekaartje (strategische stand): de knoppen die je hier echt nodig hebt
function stratStripH(p, c){
  const me = G.player; let h = '';
  const ars = (G.armies || []).filter(a => a.ids.length);
  if(c !== me && atWar(me, c) && ars.length){
    h += '<span class="aolbl">' + ic('doel') + 'Stuur</span>' + ars.slice(0, 6).map(a => '<button class="btn sm aob" data-act="ao:' + a.id + ':' + p + '" style="--ac:' + a.col + '" title="' + esc(a.nm + (a.ctl === 'zelf' ? ': gaat er meteen heen' : ': slagplan, de generaal voert het uit') + ' (' + a.ids.length + ' divisies)') + '"><i class="abno">' + a.id + '</i>' + a.ids.length + '</button>').join('')
      + (ars.length > 1 ? '<button class="btn sm war" data-act="aoall:' + p + '" title="Alle legers op dit doel">' + ic('oorlog') + 'Alle</button>' : '');
    let nb = null; for(const q of owned(me)) for(const n of ADJ[q]) if(n === p && SEA.has(ek(q, n))){ const b = navBlock(me, q, n); if(b && !ADJ[p].some(x => G.ctrl[x] === me && !SEA.has(ek(x, p)))) nb = b; }
    if(nb) h += '<span class="chip2 hot" title="' + esc(nb) + '">' + ic('vloot') + 'geen zeeoverwicht</span>';
  }
  if(c === me){
    const lv = infLv(p), q = (G.ib || []).some(b => b.p === p);
    h += lv < 5 ? '<button class="btn two" data-act="infq:' + p + '" title="Wegen en spoor: sneller rijden en meer aanvoer">' + ic('prov') + '<span>' + (q ? 'Wegen in aanleg' : 'Wegen ' + lv + '→' + (lv + 1)) + '<small>' + (q ? 'tik om te schrappen' : 'infrastructuur') + '</small></span></button>' : '<span class="chip2" title="Beste wegen">' + ic('prov') + 'wegen 5</span>';
  }
  return h;
}
function renderStrip(){
  const el = $('strip');
  let h = '';
  if(UI.err){
    h = '<div class="txt"><b>Kaart laden mislukt</b><span class="mut">' + esc(UI.err) + '</span></div><div class="acts"><button class="btn" data-act="retry">Opnieuw</button></div>';
  } else if(UI.loading || !DATA){
    h = '<div class="txt"><b>Kaart laden…</b></div>';
  } else if(!G){
    const save = saveInfo();   // de gecachete samenvatting: niet bij elke render de hele save parsen
    const seg = '<div class="segrow">'
      + Object.keys(MAPS).map(m => '<button class="btn sm' + (MAPNAME === m ? ' pri' : '') + '" data-map="' + m + '">' + MAPS[m].name + '</button>').join('')
      + '<button class="btn sm" data-act="diff" title="Moeilijkheid">' + DIFF[UI.diff].name + '</button></div>';
    if(UI.pick){
      const c = UI.pick, cc = CN[c];
      const divs = Math.max(1, Math.round(popE(c)/9 + cc.f*0.25)) + Math.floor(cc.f/5) + Math.floor(cc.f/6) + Math.floor(cc.f/7);
      const best = bestOf(MAPNAME, c);
      h = '<div class="sel"><span class="sb"><span class="cdot big" style="background:' + colorOf(c) + '"></span><b style="font:700 1.25rem var(--f-ui)">' + esc(cname(c)) + '</b></span>'
        + '<span class="chips"><span class="chip2" title="Provincies">' + ic('prov') + CPROV[c].length + '</span><span class="chip2" title="Fabrieken">' + ic('fab') + Math.round(cc.f/FAB_ADD) + '</span><span class="chip2" title="Divisies bij de start">' + ic('leger') + divs + '</span>'
        + (best ? '<span class="chip2" title="Je beste score met dit land">' + ic('medaille') + best + '</span>' : '') + '</span>'
        + '<span class="hint2">' + ic('info') + DIFF[UI.diff].name + ': ' + DIFF[UI.diff].desc + '</span>' + pickInfoH(c, UI.diff) + '</div>'
        + '<div class="acts">' + seg + '<button class="btn pri" data-act="start">' + ic('vlag') + 'Speel</button></div>';
    } else {
      h = '<div class="txt"><b>Kies je land</b><span class="mut">Tik een land op de kaart</span><span class="hint2">' + DIFF[UI.diff].name + ': ' + DIFF[UI.diff].desc + '</span></div><div class="acts">' + seg + '</div>';
      { const dl = dailyOf();
        h += '<div class="acts"><button class="btn sm' + (dailyDone() ? '' : ' pri') + '" data-act="daily" title="Elke dag hetzelfde land en niveau voor iedereen">' + ic('tijd') + 'Uitdaging van vandaag: ' + esc(dl.name) + ' (' + MAPS[dl.map].name + ') · ' + DIFF[dl.diff].name + (dailyDone() ? ' ✓' : '') + '</button></div>'; }
      if(save) h += '<div class="acts"><button class="btn" data-act="resume">Doorgaan: ' + esc(save.name) + ', ' + fmtDate(save.day) + '</button></div>';
    }
  } else if(SET.easy){ h = '';   // eenvoudige stand: de adviseur en het landkaartje nemen de strook over
  } else if(UI.intro){
    const [t, x, icons] = INTRO[UI.intro - 1];
    h = '<div class="intro"><span class="iicons">' + icons.map(k => ic(k)).join('') + '</span><span class="ib2"><b>' + t + '</b><span>' + x + '</span><span class="dots">' + INTRO.map((_, i) => '<i' + (i === UI.intro - 1 ? ' class="on"' : '') + '></i>').join('') + '</span></span></div>'
      + '<div class="acts"><button class="btn sm" data-act="introSkip">Overslaan</button><button class="btn sm pri" data-act="introNext">' + (UI.intro < INTRO.length ? 'Volgende' : 'Begin') + '</button></div>';
  } else if(G.over || UI.winShown){
    h = '';
  } else if(fsOpen()){
    h = fsH();
  } else if(UI.target){
    const nm = UI.target === 'drop' ? 'Luchtlanding' : SPECIALS[UI.target].name;
    const how = UI.target === 'bunker' ? 'Tik een eigen provincie'
      : UI.target === 'drop' ? 'Tik een gemarkeerde provincie. Onverdedigd = direct ingenomen.'
      : UI.target === 'nuke' ? 'Tik een gemarkeerde provincie (binnen ' + AIR.bo.range + ' km van een bommenwerper). Je ziet eerst de gevolgen.'
      : 'Tik een gemarkeerde provincie';
    h = '<div class="txt"><b>' + nm + '</b><span class="mut">' + how + '</span></div><div class="acts"><button class="btn" data-act="cancelT">Annuleer</button></div>';
  } else if(UI.selAir.size){
    const ws = [...UI.selAir].map(airById).filter(Boolean);
    const t = ws[0] ? ws[0].t : 'fi';
    const hp = Math.round(ws.reduce((s,w) => s + w.hp, 0) / Math.max(1, ws.length));
    const zn = ws[0] && ws[0].zone ? esc(P[ws[0].zone].n) : 'Boven de basis';
    h = '<div class="sel"><span class="sico">' + ic(t) + '</span><span class="sb"><b>' + ws.length + '× ' + AIR[t].name + '</b>' + meter(hp, 100, hp > 60 ? 'ok' : hp > 30 ? 'warn' : 'hot')
      + '<span class="chip2">' + ic('doel') + zn + '</span><span class="chip2">' + ic('prov') + AIR[t].range + ' km</span></span></div>'
      + '<div class="acts"><button class="btn sm" data-act="airhome" title="Terug naar de basis">' + ic('stad') + 'Basis</button><button class="btn sm pri" data-act="clear">' + ic('check') + 'Klaar</button></div>';
  } else if(UI.sel.size){
    h = armyPanelH();   // legerpaneel: zie het blok "spelschil"
  } else if(UI.seaz != null && G.navy && stratOn()){
    h = seaCardH(UI.seaz);
  } else if(UI.info){
    const p = UI.info, c = G.ctrl[p], core = P[p].c, me = G.player;
    const TI = {m:'berg', h:'heuvel', d:'woest', w:'moeras'};
    let chips = '<span class="chip2" title="Eigenaar"><span class="cdot" style="background:' + colorOf(c) + '"></span>' + esc(cname(c)) + (core !== c ? ' (bezet)' : '') + '</span>';
    if(TER[p]) chips += '<span class="chip2" title="Terrein: aanvallen hier is zwaarder">' + ic(TI[TER[p]]) + TER_NM[TER[p]] + '</span>';
    if(CAPS.has(p)) chips += '<span class="chip2" title="Stad: aanvallen −20%">' + ic('stad') + 'stad</span>';
    if(STAR[p] >= 2) chips += '<span class="chip2 starc" title="Sterren: tellen mee voor de overgave van het land">' + starsH(STAR[p]) + (CITY[p] && !CAPS.has(p) ? esc(CITY[p]) : '') + '</span>';
    chips += '<span class="chip2" title="Fabrieken / bouwplekken">' + ic('fab') + NF.format(Math.round(facN(p)*10)/10) + '/' + SLOTS[p] + '</span>';
    if(core !== c){ const il = integLeft(p); chips += '<span class="chip2' + (il ? '' : ' good') + '" title="Bezet land levert 40% productie en 30% mankracht; geïntegreerd 75% en 70%. Integreren: een jaar houden zonder oorlog met de oude eigenaar.">' + (il === 0 ? 'geïntegreerd' : il < 0 ? 'bezet · oorlog' : 'bezet · ' + il + ' d') + '</span>'; }
    if(G.forts[p]) chips += '<span class="chip2" title="Bunkerlinie">' + ic('bunker') + G.forts[p] + '</span>';
    chips += treatyChips(p, c);   // lopende verdragen van dit land, grensstrook, besmetting
    if(c === me){ const nu = (IDX[p] || []).filter(u => u.c === me).length, sc = supCap(p, me), ov = G.over2 && G.over2[p];
      chips += '<span class="chip2' + (ov ? ' hot' : '') + '" title="Aanvoer: zoveel divisies kan deze provincie voeden' + (ov ? '. Te vol: slijtage en geen herstel' : '') + '. Frontbreedte hier: ' + widthOf(p) + '">' + ic('prov') + nu + '/' + sc + '</span>'; }
    if((G.dmg[p]||0) > G.day) chips += '<span class="chip2 hot" title="Beschadigd: halve productie">' + ic('rocket') + '</span>';
    if(c !== me && atWar(me, c)){ const n = defNow(p).length; chips += '<span class="chip2 hot" title="Vijandelijke divisies">' + ic('oorlog') + n + '</span><span class="chip2" title="Hoe dicht ' + esc(cname(c)) + ' bij overgave is">' + ic('vlag') + pct(meterOf(c)) + '%</span>'; }
    h = '<div class="sel"><span class="sb"><b>' + esc(P[p].n) + '</b></span><span class="chips">' + chips + '</span></div><div class="acts">';
    const tl = c !== me && alive(c) && !atWar(me, c) ? truceLeft(me, c) : 0;
    if(tl > 0){
      h += '<span class="chip2" title="Bestand: geen oorlog tussen jullie tot deze dag (nog ' + tl + ' dagen)">' + ic('vrede') + 'Bestand tot ' + dTxt(G.day + tl) + '</span>';
      h += '<button class="btn two' + (UI.confirm === 'brk:' + c ? ' war' : '') + '" data-act="brk:' + c + '" title="Verbreek het verdrag: meteen oorlog, veel agressie en −15% oorlogssteun.">' + ic('oorlog') + '<span>' + (UI.confirm === 'brk:' + c ? 'Bevestig' : 'Verbreek verdrag') + '<small>nu · −15% steun</small></span></button>';
    }
    if(c === me){
      const full2 = nat(me).q.length >= 10, qd = nat(me).q.filter(q => q.at === p).length, sp = slotSpots(p) - qd;
      h += sp > 0 ? '<button class="btn two" data-act="fabq:' + p + '"' + (full2 ? ' disabled' : '') + ' title="Bouw een fabriek in deze provincie (' + Math.round(100*yieldOf(p)) + '% opbrengst)">' + ic('fab') + '<span>Fabriek hier<small>' + (qd ? qd + ' in wachtrij · ' : '') + sp + ' plek' + (sp === 1 ? '' : 'ken') + ' vrij</small></span></button>'
        : '<span class="chip2" title="Alle bouwplekken in gebruik">' + ic('fab') + 'plekken vol</span>';
    }
    if(c !== me && !atWar(me, c) && alive(c) && !tl && !dipBound(c)){
      const wg = (G.wg[c] || 0) >= G.day, busy = G.just && G.just.c === c;
      const ae = Math.round(G.ae[c] || 0);
      if(ae) h = h.replace('</span></div><div class="acts">', '<span class="chip2' + (ae >= COAL_THR()*0.7 ? ' hot' : '') + '" title="Hoe bang ' + esc(cname(c)) + ' voor je is (coalitie bij ' + COAL_THR() + ')">' + ic('agr') + ae + '</span></span></div><div class="acts">');
      if(prepOf(me) === c) h += '<span class="chip2" title="Deel van je leger aan de grens met ' + esc(cname(c)) + '">' + ic('gen') + pct(prepReady(me, c)) + '% klaar</span>';
      else h += '<button class="btn two" data-act="prep:' + c + '" title="De generaal zet je leger klaar aan deze grens">' + ic('gen') + '<span>Voorbereiden<small>leger naar de grens</small></span></button>';
      if(wg) h += '<button class="btn war" data-act="decl:' + c + '">' + ic('oorlog') + 'Verklaar oorlog</button>';
      else if(busy) h += '<span class="chip2">' + ic('tijd') + 'Doel over ' + (G.just.until - G.day) + ' d</span>';
      else {
        h += '<button class="btn two" data-act="just:' + c + '"' + (G.just || nat(me).cp < 25 ? ' disabled' : '') + ' title="Rechtvaardig een oorlogsdoel: 30 dagen en 25 bevelpunten. Daarna halve agressie en geen verlies aan steun.">' + ic('vrede') + '<span>Rechtvaardig<small>' + (G.just ? 'al een doel bezig' : '30 d · ' + '½ agressie') + '</small></span></button>';
        h += '<button class="btn two' + (UI.confirm === 'war:' + c ? ' war' : '') + '" data-act="war:' + c + '" title="Verrassingsaanval: meteen oorlog, maar veel agressie en −10% oorlogssteun.">' + ic('oorlog') + '<span>' + (UI.confirm === 'war:' + c ? 'Bevestig' : 'Verrassing') + '<small>nu · −10% steun</small></span></button>';
      }
    }
    if(stratOn()) h += stratStripH(p, c) + airChipsH(p);   // strategische stand: legers hierheen sturen, wegen aanleggen
    if(c !== me && alive(c)) h += dipStripH(c);
    h += '<button class="btn sm ghost" data-act="clear" aria-label="Sluiten">×</button></div>';
  }
  el.hidden = !h;
  if(h === stripSig || stripPress) return;
  stripSig = h;
  el.innerHTML = h; fuxTitles(el);
}
$('strip').addEventListener('pointerdown', () => { stripPress = true; });
{ const rel = () => { stripPress = false; sheetPress = false; }; addEventListener('pointerup', rel); addEventListener('pointercancel', rel); }   // een veeg om te scrollen eindigt met pointercancel, niet met pointerup
$('strip').addEventListener('click', async e => {
  const b = e.target.closest('[data-act],[data-map]'); if(!b || b.disabled) return;
  sfx('tap');
  if(b.dataset.map){ await switchMap(b.dataset.map); return; }
  const a = b.dataset.act;
  if(armyAct(a)){ stripSig = null; renderAll(); return; }   // bevelen van het legerpaneel
  if(a === 'start'){ const c = UI.pick; UI.pick = null; newGame(c, UI.diff); if(UI.dailyKey){ G.daily = UI.dailyKey; UI.dailyKey = null; } onGameLoaded(true); return; }
  if(a === 'daily'){ const dl = dailyOf(); if(MAPNAME !== dl.map){ await switchMap(dl.map); } UI.diff = dl.diff; UI.pick = dl.c; UI.dailyKey = dl.key; fitCountry(dl.c); stripSig = null; renderAll(); return; }
  if(a === 'resume'){ loadSaved(); return; }
  if(a === 'retry'){ UI.err = null; await switchMap(MAPNAME || 'europe', true); return; }
  if(a === 'new'){ toPick(); return; }
  if(a === 'diff'){ UI.diff = (UI.diff + 1) % DIFF.length; }
  else if(a === 'introNext' || a === 'introSkip'){
    if(a === 'introNext' && UI.intro < INTRO.length) UI.intro++;
    else { UI.intro = 0; G.paused = false; try{ localStorage.setItem('ve_intro_seen', '1'); }catch(e){} }
  }
  else if(a === 'cont'){ UI.winShown = false; if(cardBlock()) G.cardPause = true; else G.paused = false; }
  else if(a === 'cancelT'){ UI.target = null; }
  else if(a.startsWith('fs:')){
    const k = a.slice(3), me = G.player;
    if(k === 'hide') G.fsHide = 1;
    else if(k === 'prod'){ UI.sheet = 'prod'; sheetSig = ''; }
    else if(k === 'order'){
      const cnt = {}; for(const u of G.units) if(u.c === me) cnt[u.loc] = (cnt[u.loc] || 0) + 1;
      const big = Object.keys(cnt).sort((x, y) => cnt[y] - cnt[x])[0];
      const grp = big ? G.units.filter(u => u.c === me && u.loc === big) : [];
      if(grp.length){ UI.sel = new Set(grp.map(u => u.id)); UI.info = null; toast('Tik nu een provincie: daar gaan ze heen (een vijandelijke = aanval)', 'good', 'fs'); fitBox(P[grp[0].loc].a[0] - 120, P[grp[0].loc].a[1] - 90, P[grp[0].loc].a[0] + 120, P[grp[0].loc].a[1] + 90, 1.3); }
    }
    else if(k === 'war'){
      const nb = neighbors(me).filter(x => !atWar(me, x)).sort((x, y) => armyPow(x) - armyPow(y))[0];
      if(nb){ const p = owned(nb).find(q => ADJ[q].some(n => G.ctrl[n] === me)) || CN[nb].cap; UI.info = p; UI.confirm = null; fitCountry(nb); toast('Rechtvaardig een oorlog tegen ' + cname(nb) + ' (30 dagen) of val meteen aan', '', 'fs'); }
    }
    else if(k === 'gen'){ const n = nat(me); n.auto = true; for(const u of G.units) if(u.c === me){ u.man = false; u.g = null; } UI.sheet = 'info'; sheetSig = ''; toast('De generaal neemt het leger over. Zijn opdrachten staan in Overzicht', 'good', 'fs'); }
  }
  else if(a === 'clear'){ clearSel(); UI.info = null; UI.confirm = null; }
  else if(a === 'airhome'){ for(const id of UI.selAir){ const w = airById(id); if(w){ w.zone = null; w.man = false; } } }
  else if(a === 'drop'){ UI.target = 'drop'; UI.sheet = null; }
  else if(a === 'halt'){ const au = nat(G.player).auto; for(const id of UI.sel){ const u = unitById(id); if(u && !u.air && u.c === G.player){ u.path = []; u.att = null; u.prog = 0; u.man = true; u.g = null; if(au) u.hold = true; } } }   // met de generaal aan: Halt = positie houden (anders zet hij ze na een dag weer in)
  else if(a === 'front'){
    // verdeel de selectie over de frontprovincies, de leegste eerst
    const us2 = [...UI.sel].map(unitById).filter(u => u && !u.air);
    buildIdx();
    const ens2 = enemiesOf(G.player);
    const front = owned(G.player).filter(p => ADJ[p].some(n2 => ens2.length ? atWar(G.player, G.ctrl[n2]) : G.ctrl[n2] !== G.player));
    if(front.length && us2.length){
      const have = {}; front.forEach(f2 => have[f2] = defNow(f2).length);
      for(const u of us2){
        u.man = true; u.g = null; u.att = null;
        let best = null, bs = Infinity;
        for(const f2 of front){ const sc2 = have[f2]*1e6 + dist(u.loc, f2); if(sc2 < bs){ bs = sc2; best = f2; } }
        have[best]++;
        if(u.loc === best){ u.path = []; continue; }
        const path = findPath(G.player, u.loc, best, false);
        if(path){ if(u.path[0] !== path[0]) u.prog = 0; u.path = path; }
      }
      toast(us2.length + ' divisies verdelen zich over het front (' + front.length + ' provincies)', 'good');
      clearSel();
    } else toast('Geen frontprovincies gevonden', 'war', 'bad');
  }
  else if(a === 'toai'){ for(const id of UI.sel){ const u = unitById(id); if(u){ u.man = false; u.hold = false; u.g = null; u.gst = false; } } toast('De generaal neemt deze troepen over', 'good'); clearSel(); }
  else if(a.startsWith('tt:')){ const t = a.slice(3); const rest = [...UI.sel].filter(id => { const u = unitById(id); return u && u.t !== t; }); if(rest.length) UI.sel = new Set(rest); }
  else if(a.startsWith('war:')){
    const c = a.slice(4);
    if(UI.confirm === a){ declare(G.player, c); UI.confirm = null; }
    else UI.confirm = a;
  }
  else if(a.startsWith('decl:')){ declare(G.player, a.slice(5)); }
  else if(a.startsWith('ao:')){ const [, id, p] = a.split(':'), ar = G.armies.find(x => x.id === +id); if(ar){ if(ar.ctl === 'zelf') armyOrder(ar, p); else { ar.goal = p; ar.front = G.ctrl[p]; sfx('order'); toast(ar.nm + ': slagplan naar ' + P[p].n + ' · de generaal voert het uit', 'good', 'goal'); } UI.info = null; overDirty = true; AB.sig = ''; } }
  else if(a.startsWith('aoall:')){ const p = a.slice(6); for(const ar of G.armies){ if(!ar.ids.length) continue; if(ar.ctl === 'zelf') armyOrder(ar, p); else { ar.goal = p; ar.front = G.ctrl[p]; } } sfx('order'); toast('Alle legers: aanval op ' + P[p].n, 'good', 'goal'); UI.info = null; overDirty = true; AB.sig = ''; }
  else if(a.startsWith('infq:')){ infraClick(a.slice(5)); }
  else if(a.startsWith('sz:') || a.startsWith('szr:')){ const [k, fid, z] = a.split(':'), f = G.fleets.find(x => x.id === +fid); if(f){ f.zone = +z; f.mode = k === 'szr' ? 'raid' : 'sup'; f.task = f.mode; ZP = null; sfx('order'); toast(f.nm + ' gaat naar ' + navZones()[+z].nm + (k === 'szr' ? ' (konvooien)' : ' (overwicht)'), 'good', 'fleet'); overDirty = true; baseDirty = true; AB.sig = ''; } }
  else if(a.startsWith('afi:') || a.startsWith('acas:')){ const [k, p] = a.split(':'), t = k === 'afi' ? 'fi' : 'cas'; UI.selAir = new Set(G.air.filter(w => w.c === G.player && w.t === t).map(w => w.id)); orderAir(p); UI.selAir = new Set(); overDirty = true; }
  else if(a.startsWith('apara:')){ const p = a.slice(6); let n = 0; for(const u of (UBY[G.player] || []).filter(u => u.t === 'para')) if(canDrop(u, p)){ doDrop(u, p); n++; } if(n) toast(n + ' divisies parachutisten landen in ' + P[p].n, 'good'); }
  else if(a.startsWith('sto:') || a === 'snew'){ const ids = [...UI.sel].map(unitById).filter(u => u && u.c === G.player && !u.air).map(u => u.id); if(ids.length){ for(const x of G.armies) x.ids = x.ids.filter(id => !ids.includes(id)); let ar; if(a === 'snew'){ ar = stratNewArmy(ids); G.armies.push(ar); } else { ar = G.armies.find(x => x.id === +a.slice(4)); ar && ar.ids.push(...ids); } if(ar){ for(const id of ids){ const u = unitById(id); if(u && ar.ctl !== 'zelf'){ u.man = false; u.hold = false; } } stratSync(); toast(ids.length + ' divisies naar ' + ar.nm, 'good', 'army'); UI.army = ar.id; clearSel(); AB.sig = ''; AB.psig = ''; overDirty = true; } } }
  else if(a.startsWith('fabq:')){
    const p = a.slice(5), n = nat(G.player);
    if(n.q.length < 10 && G.ctrl[p] === G.player){ n.q.push({k:'fab', p:0, at:p}); qSig = null; toast('Fabriek in de wachtrij · ' + P[p].n, 'good'); }
  }
  else if(a.startsWith('prep:')){
    const c = a.slice(5), n = nat(G.player); genCfg().prep = c;
    if(!n.auto){ n.auto = true; for(const u of G.units) if(u.c === G.player){ u.man = false; u.g = null; } }
    toast('Generaal: het leger marcheert naar de grens met ' + cname(c), 'good');
  }
  else if(a.startsWith('brk:')){
    const c = a.slice(4);
    if(UI.confirm !== a){ UI.confirm = a; }
    else { UI.confirm = null; delete G.truce[wk(G.player, c)]; for(const x of neighbors(c)) addAE(x, 10); nat(G.player).ws = clamp(nat(G.player).ws - 5, 0, 100); declare(G.player, c); }
  }
  else if(a.startsWith('just:')){
    const c = a.slice(5), n = nat(G.player);
    if(!G.just && n.cp >= 25){ n.cp -= 25; G.just = {c, until: G.day + 30}; toast('Oorlogsdoel tegen ' + cname(c) + ': klaar over 30 dagen', 'good'); }
  }
  stripSig = null; renderAll();
});

/* ================= uitklapvel ================= */
let sheetSig = '', sheetPress = false;
// ---- bouwstenen voor de interface: iconen en meters i.p.v. zinnen ----
const pips = (v, n = 5) => { let h = '<span class="pips" aria-label="' + v + ' van ' + n + '">'; for(let i = 0; i < n; i++) h += '<i' + (i < v ? ' class="on"' : '') + '></i>'; return h + '</span>'; };
const meter = (v, max, cls) => '<span class="meter' + (cls ? ' ' + cls : '') + '"><i style="width:' + Math.max(0, Math.min(100, 100*v/Math.max(1e-9, max))) + '%"></i></span>';
// (fabriek: de generaal kiest de beste plek; zelf kiezen kan via een provincie → Fabriek hier)
const SHORT = {rocket:'Zware klap op één provincie', sabot:'Industrie 60 dagen half stil', blitz:'+35% aanval, 15 dagen', mobil:'Leger +30%, 180 dagen', bunker:'+20% verdediging, max 3'};
const SICON = {rocket:'rocket', sabot:'sabot', blitz:'blitz', mobil:'mobil', bunker:'bunker'};
function tile(k, n, dis, sub){
  const it = ITEMS[k];
  const tip = (AIR[k] ? AIR[k].name + ': ' + AIR[k].desc + ', bereik ' + AIR[k].range + ' km' : it.name + ': ' + (ROLE_TXT[k] || '')).replace(/"/g, '');
  let stats = '';
  if(AIR[k]) stats = '<span class="st2" title="Bereik">' + ic('doel') + AIR[k].range + ' km</span>';
  else if(it.kind === 'tech'){ const l = n.tech[it.tech]; stats = '<span class="st2" title="Niveau">' + pips(l, 3) + '</span>'; }
  return '<button class="tile" title="' + tip + '" data-q="' + k + '"' + (dis ? ' disabled' : '') + '>'
    + '<span class="tico">' + qIcon(k) + '</span>'
    + '<span class="tb"><span class="tn">' + it.name + (it.kind === 'tech' && n.tech[it.tech] < 3 ? ' ' + ROMAN[n.tech[it.tech]+1] : '') + '</span>'
    + '<span class="tmeta">' + stats + '<span class="st2 tcst">' + sub + '</span></span></span></button>';
}
// tegel voor een divisieontwerp: silhouet, naam, aanval/verdediging, bouwtijd; ✎ opent de ontwerper
function tileT(k, dis){
  const me2 = G.player, n2 = nat(me2), comp = compByKey(k), ts = tstat(me2, k), cost = tplCost(k);
  const nm = k[0] === 'p' && k.length <= 3 ? G.tmpl[+k.slice(1)].name : FIXT[k].name;
  const tip = Object.keys(comp).map(k2 => comp[k2] + '× ' + BAT[k2].name.toLowerCase()).join(', ');
  const pa = clamp(Math.round(ts.a/6), 1, 5), pd = clamp(Math.round(ts.d/7), 1, 5);
  return '<button class="tile" title="' + tip + '" data-q="' + k + '"' + (dis ? ' disabled' : '') + '>'
    + '<span class="tico">' + ic(domOf(comp)) + '</span>'
    + '<span class="tb"><span class="tn"><span>' + esc(nm) + '</span>' + (k[0] === 'p' && k.length <= 3 ? '<span class="tedit" data-edit="' + k.slice(1) + '" role="button" aria-label="Ontwerp aanpassen" title="Ontwerp aanpassen">✎</span>' : '') + '</span>'
    + '<span class="tmeta"><span class="st2" title="Aanval">' + ic('zwaard') + pips(pa) + '</span><span class="st2" title="Verdediging">' + ic('schild') + pips(pd) + '</span><span class="st2 tcst">' + ic('tijd') + Math.ceil(cost / Math.max(0.1, n2.ppd)) + ' d</span></span></span></button>';
}
// wat deze samenstelling kan (en waar ze zwak is): de rollen in gewone woorden
function roleH(fr, comp){
  const it = [];
  if(fr.tank >= 0.05) it.push(['good', ic('tank') + 'Open terrein +' + Math.round(60*fr.tank) + '% aanval']);
  if(fr.art >= 0.05) it.push(['good', ic('art') + 'Tegen bunkers, steden, heuvels +' + Math.round(120*fr.art) + '%']);
  if(comp.aa) it.push(['good', ic('aa') + 'Vijandelijke luchtsteun −' + Math.min(75, 5*comp.aa) + '%']);
  if(fr.arm >= 0.05) it.push(['bad', ic('berg') + 'Bergen −' + Math.round(45 + 25*fr.arm) + '%, steden −' + Math.round(20 + 20*fr.arm) + '%']);
  else it.push(['', ic('berg') + 'Bergen −45%, steden −20% (als infanterie)']);
  it.push(['', ic('schild') + 'Frontbreedte 1 (vlak 12, heuvels 10, bergen/moeras 8)']);
  return '<div class="roles">' + it.map(([c, t]) => '<span class="role' + (c ? ' ' + c : '') + '">' + t + '</span>').join('') + '</div>';
}
function unitTable(){
  const bp = t => ({a: clamp(Math.round(BAT[t].a*1.1), 1, 5), d: clamp(Math.round(BAT[t].d*1.4), 1, 5)});
  let b2 = '<div class="utab2">';
  for(const t of UTYPES){ const p = bp(t); b2 += '<div class="ur">' + ic(t) + '<span class="un">' + BAT[t].name + '<small>' + BDESC[t] + '</small></span><span class="up">' + ic('zwaard') + pips(p.a) + ic('schild') + pips(p.d) + '</span></div>'; }
  b2 += '<div class="ur">' + ic('fi') + '<span class="un">Jagers<small>Luchtoverwicht in hun zone (' + AIR.fi.range + ' km)</small></span></div>'
    + '<div class="ur">' + ic('cas') + '<span class="un">Grondaanval<small>Extra schade in gevechten (' + AIR.cas.range + ' km)</small></span></div>'
    + '<div class="ur">' + ic('bo') + '<span class="un">Bommenwerpers<small>Halveren vijandelijke productie (' + AIR.bo.range + ' km)</small></span></div>'
    + '</div>';
  return b2;
}
// inklapbare sectie: dichtgeklapt is het één regel met het belangrijkste getal
const starsH = n => '<span class="stars" aria-label="' + n + ' sterren">' + ic('ster').repeat(n) + '</span>';
const pchipsH = ps => '<div class="pls">' + ps.slice(0, 10).map(p => '<span class="pl">' + esc(P[p].n) + starsH(starOf(p)) + '</span>').join('') + (ps.length > 10 ? '<span class="pl mut">+' + (ps.length - 10) + '</span>' : '') + '</div>';
// onderhandelen: drie mogelijke vredes, elk met precies wat jij krijgt en wat zij krijgen of houden (de kaart kleurt mee)
function negBlock(e){
  const d = dealInfo(e), nm = esc(cname(e));
  const cur = negOpt(e, d);
  const optH = (kind, icon, title, T, why, btn, cls) => '<div class="nopt' + (cur === kind ? ' on' : '') + (T ? '' : ' off') + '" data-nopt="' + kind + '"><div class="noh">' + ic(icon) + '<b>' + title + '</b>'
    + (T ? '<button class="btn sm ' + cls + '" data-deal="' + kind + ':' + e + '">' + btn + '</button>' : '') + '</div>'
    + (T ? (cur === kind ? termsH(T) : '<p class="tvs">' + termsView(T).txt + ' <span class="mut">Tik voor de details en de kaart.</span></p>') : '<p class="tvs mut">' + why + '</p>') + '</div>';
  let h = '<div class="neg">';
  h += optH('keep', 'check', 'Zij staan land af', dealTerms(e, 'keep'), d.occ.length ? nm + ' staat nog niets af: hun overgavemeter (' + pct(d.mE) + '%) moet boven de jouwe (' + pct(d.mM) + '%) komen.' : 'Je bezet nog niets van hun land.', ic('vrede') + 'Teken', 'pri');
  h += optH('white', 'wit', 'Witte vrede', dealTerms(e, 'white'), d.dur < WHITE_MIN ? 'Te vroeg: de oorlog duurt pas ' + Math.floor(d.dur) + (Math.floor(d.dur) === 1 ? ' dag' : ' dagen') + '. ' + nm + ' praat pas na ' + WHITE_MIN + ' dagen over een vrede zonder winst.' : nm + ' is aan de winnende hand en weigert een vrede zonder winst.', ic('wit') + 'Teken', '');
  if(d.give.length) h += optH('give', 'agr', 'Hun eis aanvaarden', dealTerms(e, 'give'), '', 'Accepteer', 'war');
  return h + '</div>';
}
const det = (k, sum, body, def) => { const open = UI.od && UI.od[k] !== undefined ? UI.od[k] : def; return '<details class="secd" data-d="' + k + '"' + (open ? ' open' : '') + '><summary>' + sum + '<i class="chev"></i></summary>' + body + '</details>'; };
function renderSheet(){
  const el = $('sheet');
  if(!G || !UI.sheet || G.over){ el.hidden = true; sheetSig = ''; return; }
  if(SET.easy && UI.sheet !== 'set' && UI.sheet !== 'log'){ UI.sheet = null; el.hidden = true; sheetSig = ''; return; }   // eenvoudige stand: alleen menu en logboek
  if(hudSheet(el)) return;   // logboek en menu: zie het blok "spelschil"
  if(['army', 'air', 'navy', 'res', 'build'].includes(UI.sheet) && !stratOn()) UI.sheet = 'prod';   // die schermen horen bij de strategische stand
  const n = nat(G.player), me = G.player;
  const full = n.q.length >= 10;
  const dd = k => Math.ceil(itemCost(me,k) / Math.max(0.1, n.ppd));
  const tsub = k => ic('tijd') + dd(k) + ' d';
  const divs = UCNT[me] != null ? UCNT[me] : G.units.filter(u => u.c === me).length, cap = armyCap(me);
  const st0 = stratOn() && SCR_TABS.find(t => t[0] === UI.sheet);   // strategische stand: de balk heeft de knoppen al, hier alleen een kop
  let h = st0 ? '<div class="shk">' + ic(st0[2]) + '<b>' + st0[1] + '</b><button class="xclose" data-tab="" aria-label="Sluiten">×</button></div>' : '<div class="tabs" role="tablist">'
    + (stratOn() ? SCR_TABS : [['prod','Productie','fab'],['spec','Acties','bevel'],['dip','Diplomatie','vrede'],['info','Overzicht','vlag']]).map(([k,l,i]) => '<button class="tab' + (UI.sheet === k ? ' on' : '') + '" role="tab" aria-selected="' + (UI.sheet === k) + '" data-tab="' + k + '">' + ic(i) + '<span>' + l + '</span></button>').join('')
    + '<button class="xclose" data-tab="" aria-label="Sluiten">×</button></div>';
  if(UI.sheet === 'prod' && UI.editT != null){
    // de divisieontwerper: stel je divisie samen uit bataljons
    const T = G.tmpl[UI.editT], tpk = 'p' + UI.editT, nb = totBat(T.comp), ts = tstat(me, tpk), cost = tplCost(tpk);
    h += '<div class="flow2"><span class="fl">' + ic(domOf(T.comp)) + '<b>' + esc(T.name) + '</b></span><span class="fl mut2" style="margin-left:auto">' + nb + '/9 bataljons</span></div>';
    for(const k of ['inf','mot','tank','art','aa']){
      h += '<div class="trow">' + ic(k) + '<span class="un">' + BAT[k].name + '<small>' + BDESC[k] + '</small></span>'
        + '<span class="tctr"><button data-tb="sub:' + k + '"' + (T.comp[k] ? '' : ' disabled') + ' aria-label="Minder ' + BAT[k].name + '">−</button><b>' + (T.comp[k] || 0) + '</b><button data-tb="add:' + k + '"' + (nb >= 9 ? ' disabled' : '') + ' aria-label="Meer ' + BAT[k].name + '">+</button></span></div>';
    }
    h += '<div class="blk" style="margin-top:.6rem"><div class="tsum">'
      + '<span class="st2" title="Aanval">' + ic('zwaard') + NF.format(ts.a) + '</span>'
      + '<span class="st2" title="Verdediging">' + ic('schild') + NF.format(ts.d) + '</span>'
      + '<span class="st2" title="Snelheid">' + ic('mot') + ts.s + ' km/d</span>'
      + '<span class="st2" title="Bouwtijd">' + ic('tijd') + '~' + Math.ceil(cost / Math.max(0.1, n.ppd)) + ' d</span></div>'
      + '</div>' + roleH(ts.fr, T.comp)
      + '<p class="help" style="margin:.35rem 0 0">De divisie is zo snel als het traagste bataljon. Wijzigingen gelden meteen ook voor je bestaande divisies van dit ontwerp.</p></div>';
    h += '<div class="foot"><button class="btn pri" data-act="tdone">' + ic('check') + 'Klaar</button></div>';
  } else if(UI.sheet === 'prod' && stratOn()){
    h += stratProdH();
  } else if(UI.sheet === 'res' && stratOn()){
    h += resH();
  } else if(UI.sheet === 'build' && stratOn()){
    h += buildH();
  } else if(UI.sheet === 'army' && stratOn()){
    h += armyScrH();
  } else if(UI.sheet === 'air' && stratOn()){
    h += airScrH();
  } else if(UI.sheet === 'navy' && stratOn()){
    h += navyScrH();
  } else if(UI.sheet === 'prod'){
    const facT = facTot(me), [su, st] = slotTot(me), wings = ACNT[me] || 0, acap = airCap(me);
    h += '<div class="flow2" title="Fabrieken maken productie; de wachtrij bouwt één ding tegelijk; je leger groeit tot de legerlimiet (mankracht)">'
      + '<span class="fl" title="Fabrieken (bezet land telt minder)">' + ic('fab') + '<b>' + NF.format(facT) + '</b></span><i>›</i>'
      + '<span class="fl">' + ic('tijd') + '<b>' + NF.format(n.ppd) + '</b><small>/dag</small></span><i>›</i>'
      + '<span class="fl fl-army">' + ic('leger') + '<b>' + divs + '<small>/' + cap + '</small></b>' + meter(divs, cap, divs >= cap ? 'hot' : '') + '</span></div>';
    h += '<div class="sec">' + ic('inf') + 'Landmacht<span class="sr">✎ = ontwerp aanpassen</span></div><div class="grid">';
    for(const i2 of [0, 1, 2]) h += tileT('p' + i2, full);
    h += tileT('mar', full) + tileT('para', full);
    h += '</div><p class="help capx">' + ic('leger') + '<span>Legerlimiet ' + cap + ' komt uit je <b>mankracht</b> (' + NF.format(n.man || 0) + ' mln) plus een beetje uit je fabrieken. Eigen land telt helemaal, bezet land ' + Math.round(100*(D().occ || 0.3)) + '%, geïntegreerd land 70%.</span></p>';
    h += '<div class="sec">' + ic('fi') + 'Luchtmacht<span class="sr">' + wings + '/' + acap + ' eskaders</span></div><div class="grid">';
    for(const k of ['fi','cas','bo']) h += tile(k, n, full, tsub(k));
    const fs = fabSpots(me);
    h += '</div><div class="sec">' + ic('fab') + 'Economie en onderzoek<span class="sr">bouwplekken ' + NF.format(su) + '/' + st + '</span></div><div class="grid">';
    h += tile('fab', n, full || fs <= 0, fs <= 0 ? 'plekken vol' : '+' + Math.round(100*FAB_ADD*0.6/Math.max(0.3, n.ppd)) + '% · ' + tsub('fab'));
    h += tile('rocket', n, full, n.ro + '× · ' + tsub('rocket'));
    for(const k of ['t_inf','t_arm','t_air']){
      const it = ITEMS[k], lvl = n.tech[it.tech], queued = n.q.some(q => q.k === k);
      h += tile(k, n, lvl >= 3 || queued || full, lvl >= 3 ? 'max' : queued ? 'in wachtrij' : tsub(k));
    }
    h += nukeTilesH(n, full);   // atoomproject en kernbom
    h += '</div><div class="sec">' + ic('prov') + 'Nieuwe troepen naar</div><div class="seg">'
      + '<button class="btn sm' + (G.rally !== 'front' ? ' pri' : '') + '" data-rally="cap">' + ic('stad') + 'Hoofdstad</button>'
      + '<button class="btn sm' + (G.rally === 'front' ? ' pri' : '') + '" data-rally="front">' + ic('zwaard') + 'Front</button></div>';
  } else if(UI.sheet === 'spec'){
    h += '<div class="flow2"><span class="fl fl-army">' + ic('bevel') + '<b>' + Math.floor(n.cp) + '<small>/100</small></b>' + meter(n.cp, 100) + '</span><span class="fl mut2">+0,5/dag</span></div>';
    h += '<div class="grid" style="margin-top:.55rem">';
    for(const k of Object.keys(SPECIALS)){
      const sp = SPECIALS[k], st = specStatus(me, k);
      const rem = k === 'blitz' ? n.blitz - G.day : k === 'mobil' ? (n.mobil || 0) - G.day : 0;
      const short = st === 'Te weinig bevelpunten' ? 'te weinig bevel' : st === 'Bouw eerst een raket' ? 'eerst raket bouwen' : (st || '').toLowerCase();
      const arm = UI.armAct === k;
      const line = rem > 0 ? '<span class="st2 okc">actief · nog ' + Math.ceil(rem) + ' d</span>'
        : arm ? '<span class="st2" style="color:var(--accent)">tik nogmaals</span>'
        : st ? '<span class="st2" style="color:var(--war)">' + short + '</span>'
        : '<span class="st2">' + SHORT[k] + '</span>';
      h += '<button class="tile act' + (arm ? ' arm' : '') + '" data-s="' + k + '"' + (st ? ' disabled' : '') + ' title="' + sp.desc + '">'
        + '<span class="tico">' + ic(SICON[k]) + '</span>'
        + '<span class="tb"><span class="tn">' + sp.name + '<span class="tcost">' + ic('bevel') + sp.cp + '</span></span>'
        + '<span class="tmeta">' + line + '</span></span></button>';
    }
    h += '</div><p class="help" style="margin-top:.55rem">Raket, sabotage en bunker: tik hierna een provincie op de kaart.</p>';
  } else if(UI.sheet === 'dip'){ h += dipSheetH();
  } else if(UI.sheet === 'info'){
    const mineP = owned(me).length;
    const wings = {fi:0, cas:0, bo:0}; for(const w of G.air) if(w.c === me) wings[w.t]++;
    const sc = score(), rk = rankOf(sc);
    h += '<div class="hero"><span class="cdot big" style="background:' + colorOf(me) + '"></span><span class="hn"><b>' + esc(cname(me)) + '</b><small>' + fmtDay(G.day) + ' · ' + DIFF[G.diff].name + '</small></span>'
      + '<span class="medal m-' + rk.split(' ')[0].toLowerCase() + '" title="Score: gebied, doelen en verslagen landen. Geen tijdslimiet.">' + ic('medaille') + '<b>' + sc + '</b></span></div>';
    h += '<div class="tiles">'
      + (G.won
        ? '<button class="kt win" data-act="endcard" title="Overwinning behaald: je beheerst ' + winTxt() + ' van de kaart. Tik voor de eindkaart"><span class="kti">' + ic('medaille') + '</span><b>' + mineP + '</b><small>' + Math.round(100*mineP/PIDS.length) + '% · gewonnen</small></button>'
        : '<div class="kt" title="Provincies · overwinning bij ' + Math.round(100*winShare()) + '% van de kaart (' + Math.ceil(PIDS.length*winShare()) + ' provincies)"><span class="kti">' + ic('prov') + '</span><b>' + mineP + '</b><small>' + Math.round(100*mineP/PIDS.length) + '% / ' + Math.round(100*winShare()) + '%</small>' + meter(mineP, Math.ceil(PIDS.length*winShare()), 'ok') + '</div>')
      + '<div class="kt" title="Productie per dag"><span class="kti">' + ic('fab') + '</span><b>' + NF.format(n.ppd) + '</b><small>per dag</small></div>'
      + '<div class="kt" title="Divisies en legerlimiet"><span class="kti">' + ic('leger') + '</span><b>' + divs + '<small>/' + cap + '</small></b>' + meter(divs, cap, divs >= cap ? 'hot' : '') + '</div>'
      + '<div class="kt" title="Oorlogssteun: bepaalt je legerlimiet. Stijgt als je wordt aangevallen, daalt bij aanvalsoorlogen en verlies."><span class="kti">' + ic('steun') + '</span><b>' + Math.round(n.ws) + '%</b>' + meter(n.ws, 100, n.ws < 25 ? 'hot' : 'ok') + '</div>'
      + '<div class="kt" title="Eskaders: jagers / grondaanval / bommenwerpers"><span class="kti">' + ic('fi') + '</span><b>' + (wings.fi + wings.cas + wings.bo) + '</b><small>' + wings.fi + ' · ' + wings.cas + ' · ' + wings.bo + '</small></div>'
      + '<div class="kt" title="Bevelpunten"><span class="kti">' + ic('bevel') + '</span><b>' + Math.floor(n.cp) + '</b>' + meter(n.cp, 100) + '</div>'
      + '</div>';
    const threats = Object.keys(G.aiJust || {}).filter(x => alive(x) && !atWar(x, me));
    for(const x of threats) h += '<div class="alert">' + ic('oorlog') + '<span><b>' + esc(cname(x)) + '</b> bereidt oorlog voor</span><span class="num">' + (G.aiJust[x] > G.day ? (G.aiJust[x] - G.day) + ' d' : 'nu') + '</span></div>';
    if(G.just) h += '<div class="alert own">' + ic('vrede') + '<span>Oorlogsdoel tegen <b>' + esc(cname(G.just.c)) + '</b></span><span class="num">' + (G.just.until - G.day) + ' d</span></div>';
    for(const x in G.wg) if(G.wg[x] >= G.day && alive(x) && !atWar(me, x)) h += '<div class="alert own">' + ic('check') + '<span>Oorlogsdoel klaar: <b>' + esc(cname(x)) + '</b></span><span class="num">' + (G.wg[x] - G.day) + ' d</span></div>';
    h += peaceAlertsH();   // kerndreiging, atoomproject, bonus voor kleine landen
    h += '<div class="blk slim"><div class="tog"><span><span class="tgt">' + ic('gen') + 'Auto-generaal</span><small>Jouw bevelen gaan voor, daarna neemt hij het over</small></span><button class="sw" role="switch" aria-checked="' + (n.auto ? 'true' : 'false') + '" data-auto="1" aria-label="Auto-generaal"></button></div>' + (n.auto ? genStatusH(me) + genOrdersH(me) : '') + '</div>';
    const done = G.obj.filter(o => o.done).length;
    let b = '<div class="blk">';
    for(const o of G.obj) b += '<div class="orow' + (o.done ? ' done' : o.fail ? ' fail' : '') + '"><span class="ock">' + (o.done ? ic('check') : o.fail ? '×' : '') + '</span><span class="ot">' + esc(o.t) + '<small>' + esc(o.r) + '</small></span></div>';
    b += '</div>';
    { const sh = owned(me).length / PIDS.length; h += '<div class="alert own">' + ic('vlag') + '<span>Overwinning: beheers <b>' + Math.round(100*winShare()) + '%</b> van de kaart</span><span class="num">nu ' + Math.round(100*sh) + '%</span></div>'; }
    h += det('doelen', ic('doel') + 'Doelen<span class="sumv">' + done + '/' + G.obj.length + '</span>', b, false);
    const ens = enemiesOf(me);
    if(!ens.length) b = '<div class="blk empty">' + ic('vrede') + '<span>In vrede. Tik een buitenlandse provincie om een oorlog voor te bereiden.</span></div>';
    else {
      b = '<div class="blk">';
      for(const e of ens){
        const w = G.aggr[wk(me, e)], mE = meterOf(e), mM = meterOf(me);
        b += '<div class="war2"><div class="wtop"><span class="cdot" style="background:' + colorOf(e) + '"></span><span class="wn">' + esc(cname(e)) + '</span>'
          + (w ? '<span class="tagw" title="' + (w.a === me ? 'Jij viel aan' : 'Zij vielen aan') + '">' + ic(w.a === me ? 'zwaard' : 'schild') + '</span>' : '')
          + (nat(e).total ? '<span class="tagw war" title="Onvoorwaardelijke overgave: verover alles">' + ic('vlag') + '</span>' : '')
          + '<span class="wd" title="Duur van de oorlog">' + ic('tijd') + (G.day - G.wars[wk(me, e)]) + ' d</span></div>'
          + '<div class="mrow" title="Hoe dicht ' + esc(cname(e)) + ' bij overgave is. Vult met bezette sterren, sneller bij lage oorlogssteun."><span class="ml">Zij</span>' + meter(mE, 1, mE >= 0.75 ? 'warn' : 'ok') + '<b>' + pct(mE) + '%</b></div>'
          + '<div class="mrow" title="Hoe dicht jij bij overgave bent"><span class="ml">Jij</span>' + meter(mM, 1, 'hot') + '<b>' + pct(mM) + '%</b></div>'
          + '<div class="wacts"><button class="btn sm' + (UI.neg === e ? ' pri' : '') + '" data-neg="' + e + '">' + ic('vrede') + 'Onderhandel</button></div>'
          + (UI.neg === e ? negBlock(e) : '') + '</div>';
      }
      b += '<p class="help" style="margin:.45rem 0 0">Bij 75% roept een land de noodtoestand uit, bij 100% geeft het zich over.</p></div>';
    }
    const topM = ens.reduce((m2, e) => Math.max(m2, meterOf(e)), 0);
    h += det('oorlog', ic('oorlog') + 'Oorlogen<span class="sumv">' + (ens.length ? ens.length + ' · ' + pct(topM) + '%' : 'vrede') + '</span>', b, ens.length > 0);
    h += treatySecH();   // lopende verdragen: ontwapening, herstelbetalingen, grensstroken, vazallen, bestanden
    const thr = COAL_THR(), am = maxAE();
    const fear = CIDS.filter(x => x !== me && alive(x) && !atWar(x, me) && (G.ae[x] || 0) >= 5).sort((a2, b2) => G.ae[b2] - G.ae[a2]).slice(0, 6);
    b = '<div class="blk">';
    if(!fear.length) b += '<div class="empty">' + ic('check') + '<span>Niemand is bang voor je.</span></div>';
    for(const x of fear){ const v = G.ae[x]; b += '<div class="aerow" title="Agressie: hoe bang ' + esc(cname(x)) + ' voor je is"><span class="cdot" style="background:' + colorOf(x) + '"></span><span class="wn">' + esc(cname(x)) + '</span>' + meter(v, thr, v >= thr ? 'hot' : v >= thr*0.7 ? 'warn' : 'ok') + '<span class="num">' + Math.round(v) + '</span></div>'; }
    b += '<p class="help" style="margin:.4rem 0 0">Coalitie zodra 3 landen boven ' + thr + ' komen. Rechtvaardigen halveert agressie; in vrede zakt ze sneller.</p></div>';
    h += det('dreiging', ic('agr') + 'Dreiging<span class="sumv' + (am.m >= thr*0.8 ? ' hotv' : '') + '">' + Math.round(am.m) + '/' + thr + '</span>', b, am.m >= thr*0.8);
    const rank = CIDS.filter(alive).map(c => ({c, n: owned(c).length})).sort((a2, b2) => b2.n - a2.n).slice(0, 5);
    b = '<div class="blk">';
    for(const r of rank) b += '<div class="rrow"><span class="cdot" style="background:' + colorOf(r.c) + '"></span><span class="wn">' + esc(cname(r.c)) + (r.c === me ? ' <span class="mut">(jij)</span>' : '') + '</span>' + (atWar(me, r.c) ? '<span class="tagw war">' + ic('oorlog') + '</span>' : '') + meter(r.n, rank[0].n) + '<span class="num">' + r.n + '</span></div>';
    b += '</div>';
    h += det('machten', ic('prov') + 'Grootste machten<span class="sumv">' + esc(cname(rank[0].c)) + '</span>', b, false);
    b = '<div class="rules">'
      + '<p>' + ic('fab') + '<span><b>Fabrieken</b> maken productie. Elke provincie heeft <b>bouwplekken</b>: dorp 2, grote stad 5, hoofdstad 8. Vol? Dan groei je alleen nog met nieuw land. Kies zelf de plek via een provincie → Fabriek hier.</span></p>'
      + '<p>' + ic('leger') + '<span><b>Legerlimiet</b> = vooral mankracht (plus 0,3 per fabriek). Eigen land telt helemaal, bezet land 30%. Na een jaar zonder oorlog met de oude eigenaar is land <b>geïntegreerd</b>: 70% mankracht en 75% van de fabrieken. Vliegtuigen hebben fabrieken nodig.</span></p>'
      + '<p>' + ic('schild') + '<span><b>Frontbreedte</b>: per gevecht vechten er maximaal 12 divisies per kant (heuvels en steden 10, bergen en moeras 8). De rest staat in reserve en valt in als de voorste linie breekt.</span></p>'
      + '<p>' + ic('prov') + '<span><b>Aanvoer</b>: elke provincie voedt een beperkt aantal divisies (eigen dorp 9, stad 12, hoofdstad 19; bezet minder; aan het front mag het 60% voller). Te veel = slijtage. Ben je minstens anderhalf keer zo sterk als een vijand overzee, dan mag je in je havens dubbel zoveel verzamelen voor de landing.</span></p>'
      + '<p>' + ic('steun') + '<span><b>Oorlogssteun</b> vermenigvuldigt je limiet. Aangevallen worden geeft steun; zelf aanvallen, steden en divisies verliezen kost steun. Lage steun = sneller opgeven.</span></p>'
      + '<p>' + ic('agr') + '<span><b>Agressie</b>: veroveren maakt buren bang. 3 landen boven de grens = coalitie. Een gerechtvaardigde oorlog geeft de helft.</span></p>'
      + '<p>' + ic('berg') + '<span><b>Terrein</b>: aanvallen in bergen −40%, heuvels −15%, moeras −20%, steden −15%, over een rivier −20 tot −35%. Pantser lijdt extra, maar is in open terrein tot 60% sterker. Artillerie breekt bunkers, steden en heuvels; onder vuur brokkelen ingraven en bunkers af.</span></p>'
      + '<p>' + ic('ster') + '<span><b>Sterren</b>: hoofdstad en wereldsteden 3, grote steden 2, de rest 1. Hoe meer sterren een land kwijt is, hoe voller zijn <b>overgavemeter</b>. Overzees gebied telt voor een vijfde.</span></p>'
      + '<p>' + ic('schild') + '<span><b>Laatste verzet</b>: bij 75% roept een land de noodtoestand uit: milities en steden +25% verdediging. Het einde is het zwaarst.</span></p>'
      + '<p>' + ic('vlag') + '<span><b>Overgave</b>: bij 100% legt het leger de wapens neer. Jij kiest: vredesconferentie (verdeel de buit) of doorvechten tot je alles hebt.</span></p>'
      + '<p>' + ic('vrede') + '<span><b>Onderhandelen</b> kan altijd: een vijand staat af wat zijn meter aangeeft (op 40% houd je 40% van wat je bezet). Een witte vrede (terug naar de oude grenzen) kan pas na ' + WHITE_MIN + ' dagen oorlog. Na elke vrede volgt een verdrag van een jaar.</span></p>'
      + rulesExtraH()
      + '<p>' + ic('schild') + '<span><b>Ingraven</b>: stilstaande troepen tot +20% verdediging.</span></p>'
      + '<p>' + ic('prov') + '<span><b>Bevoorrading</b>: afgesneden troepen (oranje) vechten op 65% en slijten.</span></p>'
      + '<p>' + ic('zwaard') + '<span>' + (isTouch ? 'Tik een stapel, tik of sleep naar een doel. Lang vasthouden voegt toe. Dubbel tikken = inzoomen.' : 'Klik een stapel, klik, rechtsklik of sleep naar een doel. Shift+klik voegt toe. Spatie = pauze, 1–4 = snelheid, Esc = selectie wissen, Shift+slepen = kader selecteren.') + '</span></p>'
      + '</div>' + unitTable();
    h += det('how', ic('info') + 'Hoe werkt het?', b, false);
    { const a = achGet(), got = ACH.filter(z => a[z.id]).length;
      const ab = '<div class="achs">' + ACH.map(z => '<div class="arow2' + (a[z.id] ? ' got' : '') + '">' + ic(z.ic) + '<span><b>' + z.t + '</b><small>' + z.d + (a[z.id] ? ' · ' + a[z.id] : '') + '</small></span></div>').join('') + '</div>';
      h += det('ach', ic('ster') + 'Onderscheidingen<span class="sumv">' + got + '/' + ACH.length + '</span>', ab, false); }
    { const sb = '<div class="setrow"><label><input type="checkbox" data-set="sound"' + (SET.sound ? ' checked' : '') + '> Geluidseffecten</label><label><input type="checkbox" data-set="music"' + (SET.music ? ' checked' : '') + '> Muziek</label>'
      + '<label class="vol">' + ic('steun') + '<input type="range" min="0" max="1" step="0.05" value="' + SET.vol + '" data-set="vol" aria-label="Volume"></label>'
      + '<label><input type="checkbox" data-set="cb"' + (SET.cb ? ' checked' : '') + '> Kleurenblind: dikke grenzen en patronen</label></div>';
      h += det('set', ic('bevel') + 'Instellingen', sb, false); }
    h += '<div class="foot"><button class="btn sm" data-act="focus">' + ic('prov') + 'Mijn land</button><button class="btn sm" data-act="intro">' + ic('info') + 'Snelstart</button>'
      + (UI.confirm === 'new' ? '<button class="btn sm war" data-act="new">Bevestig nieuw spel</button>' : '<button class="btn sm" data-act="new">' + ic('vlag') + 'Nieuw spel</button>') + '</div>';
  }
  if(h === sheetSig || sheetPress) return;
  sheetSig = h;
  const st = el.scrollTop;
  el.innerHTML = h; fuxTitles(el); el.hidden = false; el.scrollTop = st;
}
$('sheet').addEventListener('pointerdown', () => { sheetPress = true; });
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
  if(e.target.closest('.setrow')) return;   // instellingen: het change-event doet het werk, niet opnieuw renderen
  if(e.target.closest('button')) sfx('tap');
  const me = G && G.player; if(!me) return;
  const n = nat(me);
  const tb = e.target.closest('[data-tab]');
  if(tb){ UI.sheet = tb.dataset.tab || null; UI.target = null; UI.armAct = null; UI.editT = null; sheetSig = ''; sheetPress = false; renderAll(); return; }
  if(e.target.closest('summary')){ setTimeout(() => { UI.od ||= {}; $('sheet').querySelectorAll('details[data-d]').forEach(d => UI.od[d.dataset.d] = d.open); sheetSig = ''; }, 0); return; }
  const ed = e.target.closest('[data-edit]');
  if(ed){ UI.editT = +ed.dataset.edit; sheetSig = ''; sheetPress = false; renderAll(); return; }
  const tbn = e.target.closest('[data-tb]');
  if(tbn && !tbn.disabled && UI.editT != null){
    const [op, k2] = tbn.dataset.tb.split(':'), T = G.tmpl[UI.editT];
    T.comp[k2] = Math.max(0, (T.comp[k2] || 0) + (op === 'add' ? 1 : -1));
    if(!T.comp[k2]) delete T.comp[k2];
    if(!totBat(T.comp)) T.comp.inf = 1;
    T.name = autoName(T.comp); TPC = {};
    const tpk = 'p' + UI.editT, d2 = domOf(T.comp);
    for(const u of G.units) if(u.tp === tpk) u.t = d2;
    qSig = null; sheetSig = ''; sheetPress = false; renderAll(); return;
  }
  const q = e.target.closest('[data-q]'), s = e.target.closest('[data-s]'), ral = e.target.closest('[data-rally]');
  const ng = e.target.closest('[data-neg]'), dl = e.target.closest('[data-deal]'), au = e.target.closest('[data-auto]'), act = e.target.closest('[data-act]');
  if(ral){ G.rally = ral.dataset.rally; }
  else if(q && !q.disabled){ n.q.push({k:q.dataset.q, p:0}); qSig = null; }
  else if(s && !s.disabled){
    const k = s.dataset.s;
    if(k === 'blitz' || k === 'mobil'){
      if(UI.armAct === k){ UI.armAct = null; doSpecial(me, k, null); }   // twee keer tikken: geen kostbare misklikken
      else UI.armAct = k;
    }
    else { UI.armAct = null; UI.target = k; UI.sheet = null; clearSel(); UI.info = null; }
  }
  else if(ng){ UI.neg = UI.neg === ng.dataset.neg ? null : ng.dataset.neg; UI.negOpt = null; if(UI.neg) fitDeal(); }
  else if(dl && !dl.disabled){
    const [kind, e2] = dl.dataset.deal.split(':');
    if(!playerDeal(e2, kind)) toast(cname(e2) + ' weigert', 'war'); else UI.neg = null;
  }
  else if(au){ n.auto = !n.auto; if(n.auto) for(const u of G.units) if(u.c === me){ u.man = false; u.g = null; } }
  else if(e.target.closest('[data-gen]')){
    const [k, v] = e.target.closest('[data-gen]').dataset.gen.split(':'), g = genCfg();
    if(k === 'mode') g.mode = v; else if(k === 'focus') g.focus = v || null; else if(k === 'prep') g.prep = v || null; else if(k === 'own') g[v] = !g[v];
  }
  else if(act){
    if(act.dataset.act === 'focus'){ fitCountry(me); }
    else if(act.dataset.act === 'intro'){ UI.intro = 1; UI.sheet = null; G.paused = true; stripSig = null; }
    else if(act.dataset.act === 'endcard'){ UI.winShown = true; G.paused = true; UI.sheet = null; }
    else if(act.dataset.act === 'tdone'){ UI.editT = null; }
    else if(act.dataset.act === 'new'){ if(UI.confirm === 'new'){ UI.confirm = null; toPick(); return; } UI.confirm = 'new'; }
  }
  sheetSig = ''; sheetPress = false; renderAll();
});

function renderAll(){ renderBar(); renderStrip(); renderSheet(); renderEnd(); renderCard(); renderArmies(); overC.classList.toggle('targeting', !!(UI.target || UI.armyGoal)); overDirty = true; }
/* ================= vrede, kernwapen en kleine landen: interface ================= */
SIL.nuke = {p:'M16.9 20.49A9.8 9.8 0 0 1 7.1 20.49L10.3 14.94A3.4 3.4 0 0 0 13.7 14.94ZM2.2 12A9.8 9.8 0 0 1 7.1 3.51L10.3 9.06A3.4 3.4 0 0 0 8.6 12ZM16.9 3.51A9.8 9.8 0 0 1 21.8 12L15.4 12A3.4 3.4 0 0 0 13.7 9.06ZM10.1 12a1.9 1.9 0 1 0 3.8 0 1.9 1.9 0 1 0-3.8 0z'};
SHORT.nuke = 'Vernietigt een provincie; de wereld schrikt'; SICON.nuke = 'nuke';
ROLE_TXT.nuke = 'Munitie voor een kernaanval (Acties)';
ACH.push({id:'atom', t:'Vernietiger van werelden', d:'Zet een kernwapen in', ic:'nuke'});
const yrsTxt = d => { const y = d / 365; return (y >= 1 ? NF.format(Math.round(y * 2) / 2) : NF.format(Math.round(y * 10) / 10)) + ' jaar'; };
// ---- de twee kolommen: wat jij krijgt, wat zij krijgen of houden, de beperkingen en één zin in gewone taal ----
function termsH(T, noTxt){
  const v = termsView(T), me = G.player, o = v.o, on = esc(cname(o)), oc = colorOf(o), s = T.s || {}, L = T.l, mineL = L === me;
  const pv = n => n === 1 ? 'provincie' : 'provincies';
  const prow = (cls, lab, ps) => {
    let f = 0; for(const p of ps) f += facN(p);
    const names = ps.slice().sort((x, y) => starOf(y) - starOf(x) || facN(y) - facN(x)).map(p => '<span class="pl" title="' + esc(CITY[p] && !CAPS.has(p) ? CITY[p] + ' · ' : CAPS.has(p) ? 'hoofdstad · ' : '') + NF.format(Math.round(facN(p) * 10) / 10) + ' fabrieken">' + esc(P[p].n) + (starOf(p) > 1 ? starsH(starOf(p)) : '') + (facN(p) >= 0.45 ? '<small>' + NF.format(Math.round(facN(p) * 10) / 10) + ic('fab') + '</small>' : '') + '</span>').join('');
    const dk = 'tv' + cls + o, open = UI.od && UI.od[dk] !== undefined ? UI.od[dk] : ps.length <= 3;
    return '<details class="tvp" data-d="' + dk + '"' + (open ? ' open' : '') + '><summary><i class="tsw ' + cls + '" style="--oc:' + oc + '"></i><span><b>' + ps.length + '</b> ' + pv(ps.length) + ' ' + lab
      + '<small>' + starSum(ps) + ic('ster') + ' · ' + NF.format(Math.round(f * 10) / 10) + ic('fab') + '</small></span><i class="chev"></i></summary><div class="pls">' + names + '</div></details>';
  };
  const row = (icon, txt, cls) => '<div class="tvr' + (cls ? ' ' + cls : '') + '">' + ic(icon) + '<span>' + txt + '</span></div>';
  let a = '', b = '', m = '';
  if(v.gain.length) a += prow('gain', 'erbij', v.gain);
  if(v.ret.length) a += prow('ret', 'terug van hun bezetting', v.ret);
  if(v.lose.length) b += prow('lose', 'van jou', v.lose);
  if(v.back.length) b += prow('back', 'terug uit jouw bezetting', v.back);
  if(v.fac) m += row('fab', '<b>+' + NF.format(v.fac) + ' fabrieken</b>, eenmalig uit ' + (mineL ? 'jouw' : 'hun') + ' industrie');
  if(v.trib != null) m += row('tijd', '<b>+' + NF.format(Math.round(v.trib * 10) / 10) + ' productie per dag</b>, ' + yrsTxt(v.tribDays) + ' lang (' + Math.round(100 * v.rate) + '% van ' + (mineL ? 'jouw' : 'hun') + ' productie)');
  if(v.iWin) a += m; else b += m;
  if(!a) a = row('vrede', v.iWin || v.even ? 'Geen land' : 'Vrede: de oorlog stopt', 'mut');
  if(!b) b = row('vrede', 'Niets erbij', 'mut');
  a += '<div class="tvt">Daarna heb jij <b>' + v.nMe + '</b> ' + pv(v.nMe) + '</div>';
  b += '<div class="tvt">Daarna hebben zij <b>' + v.nO + '</b> ' + pv(v.nO) + '</div>';
  // beperkingen: wie moet wat, en tot wanneer
  let x = '';
  if(v.dis){
    const d = v.dis, tot = 'tot ' + dTxt(d.until);
    x += row('schild', d.sur ? '<b>' + on + ' ontwapend ' + tot + '</b>: bij de overgave zijn al ' + d.sur[0] + ' divisies en ' + d.sur[1] + ' eskaders ontbonden; ze mogen er hooguit <b>±' + d.half + '</b> opbouwen (zonder deze eis ±' + d.full + ') en half zoveel vliegtuigen'
      : '<b>' + (mineL ? 'Jij wordt' : on + ' wordt') + ' ontwapend ' + tot + '</b>: direct ontbonden <b>' + d.du + ' van ' + d.u + ' divisies</b> en ' + d.da + ' van ' + d.a + ' eskaders; daarna hooguit ±' + d.half + ' divisies (anders ±' + d.full + ')', mineL ? 'bad' : '');
  }
  if(v.dmz.length) x += row('bunker', '<b>Gedemilitariseerde grens tot ' + dTxt(G.day + SANC.dmz.days) + '</b>: ' + v.dmz.length + ' ' + pv(v.dmz.length) + ' van ' + (mineL ? 'jou' : on) + ' langs de grens (<i class="tsw dmz"></i> blauw gestippeld op de kaart) zonder troepen en bunkers', mineL ? 'bad' : '');
  if(s.vas) x += row('vlag', '<b>' + on + ' wordt jouw vazal tot ' + dTxt(G.day + SANC.vas.days) + '</b>: het land blijft bestaan, valt je niet aan, doet niet mee aan coalities en draagt ' + Math.round(100 * SANC.vas.rate) + '% van zijn productie af');
  else if(s.pact) x += row('vrede', '<b>Niet-aanvalsgarantie tot ' + dTxt(G.day + SANC.pact.days) + '</b>: ' + on + ' valt je niet aan en doet niet mee aan coalities');
  if(s.reg) x += row('steun', '<b>Bevriend bewind in ' + on + '</b>: hun wrok tegen jou verdwijnt en de buren kalmeren');
  // bestand, agressie, oorlogssteun
  const thr = COAL_THR();
  let f = row('vrede', 'Bestand tot <b>' + dTxt(G.day + v.days) + '</b> (' + yrsTxt(v.days) + ' geen oorlog tussen jullie)');
  if(v.ae){ const hot = v.ae.top >= thr; f += row('agr', 'Agressie bij de buren <b>' + (v.ae.v >= 0 ? '+' : '−') + Math.abs(Math.round(v.ae.v)) + '</b>' + (v.ae.who && v.ae.v > 0 ? ' · ' + esc(cname(v.ae.who)) + ' komt op ' + Math.round(v.ae.top) + '/' + thr + (hot ? ': coalitiegevaar' : '') : ''), hot ? 'bad' : ''); }
  else if(v.aeDown) f += row('agr', 'Agressie bij de buren <b>−' + v.aeDown + '</b>');
  if(v.ws) f += row('steun', 'Jouw oorlogssteun <b>+' + v.ws + '%</b>');
  else if(T.kind === 'cap') f += row('steun', 'Jouw oorlogssteun zakt naar <b>45%</b>', 'bad');
  return '<div class="tv"><div class="tvc me"><h4>Jij krijgt</h4>' + a + '</div><div class="tvc they"><h4><span class="cdot" style="background:' + oc + '"></span>Zij ' + (v.iWin ? 'houden' : 'krijgen') + '</h4>' + b + '</div></div>'
    + (x ? '<div class="tvx">' + x + '</div>' : '') + '<div class="tvx foot">' + f + '</div>' + (noTxt ? '' : '<p class="tvs">' + v.txt + '</p>');
}
// ---- sanctieknop in de conferentie: naam, wat het voor dit land betekent, prijs ----
function sancBtnH(c, k){
  const S = SANC[k], e = c.e, on = !!c.s[k], v = termsView(Object.assign(confTerms(c), {s:Object.assign({[k]:true}, k === 'trib' && c.s.rep ? {rep:true} : {})}));   // herstel naast ontmanteling: gerekend over de kleinere industrie
  let t, dis = false;
  if(k === 'rep') t = '+' + NF.format(repAmount(e)) + ' fabrieken voor jou, eenmalig';
  else if(k === 'trib') t = '+' + NF.format(Math.round(v.trib * 10) / 10) + ' productie per dag, 5 jaar (20% van de hunne)';
  else if(k === 'dem') t = 'Leger en luchtmacht 3 jaar gehalveerd: max ±' + v.dis.half + ' i.p.v. ±' + v.dis.full + ' divisies';
  else if(k === 'dmz'){ if(v.dmz.length) t = v.dmz.length + (v.dmz.length === 1 ? ' grensprovincie' : ' grensprovincies') + ' 3 jaar zonder troepen en bunkers'; else { t = 'Jullie grenzen na deze vrede niet over land'; dis = true; } }
  else if(k === 'pact') t = 'Bestand 5 jaar in plaats van 1; geen coalitie tegen jou';
  else if(k === 'reg') t = 'Agressie bij de buren −8; hun wrok tegen jou gewist';
  else t = '10 jaar: 30% van hun productie, geen aanval, geen coalitie' + (c.s.trib || c.s.pact ? ' (vervangt herstel en garantie)' : '');
  return '<button class="pchip wide sx' + (on ? ' on' : '') + '" data-cx="' + k + '"' + (dis ? ' disabled' : '') + '>' + ic(S.ic) + '<span><b>' + S.name + '</b><small>' + t + '</small></span><i>' + S.cost + '</i></button>';
}
// ---- lopende verdragen: bij het land in de contextstrook en in het overzicht ----
function treatyFacts(c, only){
  if(!only){ let all = []; for(const t of fxeTrAll(c)) all = all.concat(treatyFacts(c, t)); return all; }   // alle lopende verdragen van dit land (ook met een eerdere winnaar)
  const t = only, me = G.player;
  const bn = t.by === me ? 'jou' : cname(t.by), out = [];
  if(t.vas > G.day) out.push(['vlag', 'Vazal van ' + bn + ' tot ' + dTxt(t.vas), 'Vazal: valt ' + bn + ' niet aan, doet niet mee aan coalities en draagt ' + Math.round(100 * (t.rate || 0.3)) + '% van zijn productie af']);
  if(t.dem > G.day) out.push(['schild', 'Ontwapend tot ' + dTxt(t.dem), 'Legerlimiet en luchtmacht gehalveerd: nu hooguit ' + armyCap(c) + ' divisies']);
  if(t.trib > G.day) out.push(['tijd', 'Betaalt ' + (t.vas > G.day ? 'tribuut' : 'herstel') + ' aan ' + bn + ': ' + NF.format(Math.round((t.flow || 0) * (t.by === me ? (D().mePp || 1) : D().pp) * 10) / 10) + '/dag tot ' + dTxt(t.trib), Math.round(100 * (t.rate || 0.2)) + '% van de productie gaat elke dag naar ' + bn]);
  if(t.dmz > G.day) out.push(['bunker', 'Grens met ' + bn + ' gedemilitariseerd tot ' + dTxt(t.dmz), 'Geen troepen en geen bunkers in de provincies die over land aan ' + bn + ' grenzen']);
  if(t.pact > G.day && !(t.vas > G.day)) out.push(['vrede', 'Niet-aanvalsgarantie tot ' + dTxt(t.pact), 'Valt ' + bn + ' niet aan en doet niet mee aan coalities']);
  if(t.reg) out.push(['steun', 'Bevriend bewind sinds ' + dTxt(t.reg), 'Na de vrede is hier een gematigd bewind aan de macht gekomen']);
  return out;
}
function treatyChips(p, c){
  let h = '';
  for(const [icn, txt, tip] of treatyFacts(c)) h += '<span class="chip2 trc" title="' + esc(tip) + '">' + ic(icn) + esc(txt) + '</span>';
  if(inDmz(p)) h += '<span class="chip2 trc" title="Gedemilitariseerde grensstrook: hier mogen geen troepen en bunkers staan">' + ic('bunker') + 'grensstrook</span>';
  const rl = radLeft(p); if(rl) h += '<span class="chip2 hot" title="Radioactief besmet na een kernaanval: halve fabrieksopbrengst en halve aanvoer">' + ic('nuke') + 'besmet · ' + rl + ' d</span>';
  return h;
}
function treatySecH(){
  const me = G.player, rows = [];
  const blk = (c, facts, note) => '<div class="trow2"><div class="wtop"><span class="cdot" style="background:' + colorOf(c) + '"></span><span class="wn">' + esc(cname(c)) + '</span>' + (note ? '<span class="wd">' + note + '</span>' : '') + '</div>'
    + facts.map(([icn, txt, tip]) => '<div class="tvr" title="' + esc(tip) + '">' + ic(icn) + '<span>' + esc(txt) + '</span></div>').join('') + '</div>';
  const mineT = treatyOf(me);
  for(const t of fxeTrAll(me)) rows.push(blk(me, treatyFacts(me, t), 'opgelegd door ' + esc(cname(t.by))));
  for(const c in (G.tr || {})) for(const t of fxeTrAll(c)) if(t.by === me && alive(c)) rows.push(blk(c, treatyFacts(c, t), 'sinds ' + dTxt(t.day)));
  const seen = new Set(Object.keys(G.tr || {}).filter(c => G.tr[c].by === me)); if(mineT) seen.add(mineT.by);
  const tr = [];
  for(const k in (G.truce || {})){ const [a, b] = k.split('|'); if(a !== me && b !== me) continue; const o = a === me ? b : a; if(!G.nations[o] || !alive(o) || atWar(me, o)) continue; const tl = truceLeft(me, o); if(tl > 0) tr.push([o, tl]); }
  tr.sort((x, y) => x[1] - y[1]);
  let b2 = '<div class="blk">' + rows.join('');
  if(tr.length) b2 += '<div class="trow2">' + tr.map(([o, tl]) => '<div class="tvr">' + ic('vrede') + '<span><b>' + esc(cname(o)) + '</b>: bestand tot ' + dTxt(G.day + tl) + ' <span class="mut">(' + tl + ' d)</span></span></div>').join('') + '</div>';
  if(!rows.length && !tr.length) b2 += '<div class="empty">' + ic('vrede') + '<span>Geen lopende verdragen. Na een vrede zie je hier wat er geldt en tot wanneer.</span></div>';
  b2 += '</div>';
  return det('verdrag', ic('vrede') + 'Verdragen<span class="sumv">' + (rows.length + tr.length || '–') + '</span>', b2, rows.length > 0);
}
// ---- meldingen bovenaan het overzicht: kerndreiging, atoommachten, eigen project, bonus als klein land ----
function peaceAlertsH(){
  const me = G.player, n = nat(me);
  let h = '';
  const have = [];
  for(const c of MAJORS){
    if(c === me || !alive(c)) continue;
    const m = nat(c), a = m.nkAim;
    if(a && (a.e === me || friendly(me, a.e))) h += '<div class="alert">' + ic('nuke') + '<span><b>' + esc(cname(c)) + '</b> dreigt met een kernaanval op <b>' + esc(P[a.p].n) + '</b>' + (a.e !== me ? ' (' + esc(cname(a.e)) + ')' : '') + '</span><span class="num">' + Math.max(0, a.day - G.day) + ' d</span></div>';
    if(m.atom && m.atom.done) have.push(cname(c));
  }
  if(have.length) h += '<div class="alert" title="Wie zelf een kernbom heeft, wordt alleen in uiterste nood getroffen">' + ic('nuke') + '<span>Atoommacht' + (have.length > 1 ? 'en' : '') + ': <b>' + esc(have.join(', ')) + '</b></span></div>';
  if(n.atom && !n.atom.done) h += '<div class="alert own">' + ic('nuke') + '<span>Atoomproject' + (!n.atom.on ? ' (gepauzeerd)' : atomCan(me) ? '' : ' (stilgelegd: minder dan ' + ATOM.fabs + ' fabrieken)') + '</span><span class="num">' + Math.round(100 * n.atom.p / ATOM.cost) + '%</span></div>';
  else if(n.nk > 0) h += '<div class="alert own">' + ic('nuke') + '<span>Kernbommen op voorraad</span><span class="num">' + n.nk + '</span></div>';
  const u0 = udBase(me);
  if(u0 > 0){
    D(); const ud = DC.ud, facts = udFacts(me, ud, G.diff);
    h += ud > 0 ? '<div class="alert own ud" title="Bonus voor kleine landen. Hij slinkt met de bevolking die je verovert en verdwijnt bij ' + UD.pop + ' miljoen erbij.">' + ic('schild') + '<span><b>Klein land</b> · bonus nu ' + Math.round(100 * ud / u0) + '%<small>' + facts.map(x => x[2]).join(' · ') + ' · score ×' + NF.format(udScore(me)) + '</small></span></div>'
      : '<div class="alert own ud">' + ic('schild') + '<span><b>Geen klein land meer</b><small>Je bent te groot geworden voor de bonus; je score telt nog wel ×' + NF.format(udScore(me)) + '</small></span></div>';
  }
  return h;
}
function rulesExtraH(){
  return '<p>' + ic('vrede') + '<span><b>Sancties</b>: in een vredesconferentie koop je met oorlogspunten ook eisen: herstelbetalingen (20% van hun productie, 5 jaar), ontwapening (leger en luchtmacht direct gehalveerd, 3 jaar een halve limiet), een gedemilitariseerde grens, een niet-aanvalsgarantie, een bevriend bewind of een vazalstaat. Een winnende vijand eist hetzelfde van jou. Lopende verdragen staan onder Verdragen.</span></p>'
    + '<p>' + ic('nuke') + '<span><b>Kernwapen</b>: met ' + ATOM.fabs + ' fabrieken start je het atoomproject (Productie). Het kost ' + Math.round(100 * ATOM.drain) + '% van je productie tot het af is. Daarna bouw je kernbommen; een bommenwerper brengt er één naar een doel binnen ' + AIR.bo.range + ' km (jagers kunnen hem onderscheppen). De klap is enorm, maar de hele wereld schrikt (+22 agressie, buren +35). Grootmachten bouwen ze laat in het spel ook, en waarschuwen ' + ATOM.warn + ' dagen vooraf. Wie zelf een bom heeft, wordt minder snel getroffen.</span></p>'
    + '<p>' + ic('schild') + '<span><b>Kleine landen</b> krijgen een bonus: extra productie en legerlimiet, sterke verdediging van eigen land, snellere integratie, minder agressie en een hogere score. De bonus slinkt naarmate je groeit en is weg als je ' + UD.pop + ' miljoen inwoners hebt veroverd.</span></p>';
}
// ---- landkeuze: kansinschatting en de bonus voor kleine landen ----
function pickInfoH(c, diff){
  const ch = chanceOf(c, diff), u0 = udBase(c);
  let h = '<span class="hint2 chance k' + ch.k + '" title="Inschatting op basis van jouw kracht tegenover je buren, op dit niveau">' + ic('doel') + '<span><b>Kans: ' + ch.lab + '.</b> ' + esc(ch.why) + '</span></span>';
  if(u0 >= 0.05){
    const res = Math.round(UD.res * u0);
    h += '<span class="hint2 udl">' + ic('schild') + '<span><b>Klein land, dus een bonus:</b> ' + udFacts(c, u0, diff).map(x => x[2]).join(', ') + (res ? ', ' + res + ' divisies reservisten' : '') + ', score ×' + NF.format(udScore(c)) + '. Slinkt naarmate je groeit.</span></span>';
  }
  return h;
}
const tipPeace = p => { const rl = radLeft(p); return (rl ? ' <span class="warc">besmet ' + rl + ' d</span>' : '') + (inDmz(p) ? ' <span class="mut">· grensstrook</span>' : ''); };
// ---- productie: atoomproject (loopt naast de wachtrij) en kernbom ----
function nukeTilesH(n, full){
  const me = G.player, a = n.atom;
  let sub, dis = false;
  if(a && a.done) sub = '<span class="st2 okc">voltooid</span>';
  else if(a){
    const rate = a.on ? n.ppd / (1 - ATOM.drain) * ATOM.drain : n.ppd * ATOM.drain;
    sub = meter(a.p, ATOM.cost) + '<span class="st2">' + Math.round(100 * a.p / ATOM.cost) + '% · ' + (!a.on ? 'gepauzeerd' : atomCan(me) ? '~' + Math.ceil((ATOM.cost - a.p) / Math.max(0.05, rate)) + ' d' : NF.format(Math.floor(facTot(me) * 10) / 10) + '/' + ATOM.fabs + ' fabrieken · stilgelegd') + '</span>';
  }
  else if(atomCan(me)) sub = '<span class="st2">kost ' + Math.round(100 * ATOM.drain) + '% van je productie</span>';
  else { sub = '<span class="st2" style="color:var(--war)">' + NF.format(Math.floor(facTot(me) * 10) / 10) + '/' + ATOM.fabs + ' fabrieken</span>'; dis = true; }
  let h = '<button class="tile atomt' + (a && a.on ? ' arm' : '') + '" data-nk="atom"' + (dis || (a && a.done) ? ' disabled' : '')
    + ' title="Atoomproject: nodig voor kernbommen. Vereist ' + ATOM.fabs + ' fabrieken. Loopt naast de wachtrij en gebruikt ' + Math.round(100 * ATOM.drain) + '% van je productie tot het af is. Tik om te starten of te pauzeren.">'
    + '<span class="tico">' + ic('nuke') + '</span><span class="tb"><span class="tn">Atoomproject</span><span class="tmeta">' + sub + '</span></span></button>';
  if(a && a.done) h += tile('nuke', n, full, (n.nk || 0) + '× · ' + ic('tijd') + Math.ceil(ITEMS.nuke.pp / Math.max(0.1, n.ppd)) + ' d');
  return h;
}
$('sheet').addEventListener('click', e => {
  if(!G || G.over) return;
  const nk = e.target.closest('[data-nk]'), no = e.target.closest('[data-nopt]');
  if(nk && !nk.disabled){
    const me = G.player, had = !!nat(me).atom, on = atomToggle(me);
    toast(on ? (had ? 'Atoomproject hervat' : 'Atoomproject gestart: ' + Math.round(100 * ATOM.drain) + '% van je productie gaat erheen. Tik nogmaals om te pauzeren') : 'Atoomproject gepauzeerd: je productie is weer helemaal beschikbaar', on ? 'good' : '', 'atom');
  }
  else if(no && !no.classList.contains('off') && !e.target.closest('button') && !e.target.closest('summary') && negOpt(UI.neg) !== no.dataset.nopt){ UI.negOpt = no.dataset.nopt; fitDeal(); }
  else return;
  sheetSig = ''; sheetPress = false; renderAll();
});
// uitgeklapte provincielijsten blijven open als de kaart opnieuw wordt opgebouwd
$('card').addEventListener('toggle', e => { const d = e.target; if(d && d.dataset && d.dataset.d) (UI.od ||= {})[d.dataset.d] = d.open; }, true);
// ---- kernaanval: de beslissingskaart met alle gevolgen ----
function nukeCardH(cd, head, opt){
  const p = cd.p, e = cd.e, me = G.player, pl = nukePlan(me, p), thr = COAL_THR(), m0 = meterOf(e);
  const row = (icn, lab, val) => '<div>' + ic(icn) + '<span>' + lab + '</span><b>' + val + '</b></div>';
  return head('nuke', 'Kernaanval op ' + esc(P[p].n) + '?', esc(cname(e)) + ' · dit is niet terug te draaien', 'lose')
    + '<div class="crows">'
    + row('leger', 'Divisies in het doel', pl.divs ? pl.divs + ' · ' + Math.round(pl.divs * 0.75) + ' vernietigd, de rest gebroken' : 'geen')
    + row('fab', 'Industrie', NF.format(Math.round(pl.fac * 10) / 10) + ' → ' + NF.format(Math.round(pl.fac * 2.5) / 10) + ' fabrieken')
    + row('vlag', 'Hun overgavemeter', pct(m0) + '% → ±' + pct(m0 + pl.shock + 0.03) + '%')
    + row('steun', 'Hun oorlogssteun', '−' + pl.ws + '%')
    + row('fi', 'Kans op onderschepping', Math.round(100 * pl.icpt) + '%')
    + row('agr', 'Agressie in de hele wereld', '+' + Math.round(pl.ae * (D().ae || 1)) + ' · buren +' + Math.round(pl.aeNb * (D().ae || 1)))
    + row('steun', 'Jouw oorlogssteun', '−' + pl.wsMe + '%')
    + row('nuke', 'Besmetting', Math.round(ATOM.rad / 30) + ' maanden halve opbrengst')
    + '</div>'
    + (pl.coal ? '<div class="aeline hot">' + ic('agr') + '<span>' + pl.coal + (pl.coal === 1 ? ' land komt' : ' landen komen') + ' hierdoor boven de coalitiegrens (' + thr + ')</span></div>' : '')
    + '<div class="copts">' + opt('yes', 'nuke', 'Werp de bom', 'Kost de kernbom en ' + SPECIALS.nuke.cp + ' bevelpunten', 'war') + opt('no', 'vrede', 'Zie ervan af', 'De bom blijft in het arsenaal') + '</div>';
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
  const me = G.player, cd = cardOpen() ? G.cards[0] : null;
  const neg = !cd && UI.sheet === 'info' && UI.neg && G.nations[UI.neg] && atWar(me, UI.neg) ? UI.neg : null;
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
  if(marks.length) overDirty = true;   // blijft pulseren
  if(G.rad) for(const p in G.rad){
    if(!(G.rad[p] > G.day) || !P[p]) continue;
    const bb = P[p].b; if(bb && (bb[2] - bb[0]) / V.k < 30*u1) continue;   // te klein in beeld
    const [x, y] = toScreen(P[p].a[0], P[p].a[1] ); if(x < -20 || x > CW + 20 || y < -20 || y > CH + 20) continue;
    ctx.beginPath(); ctx.arc(x, y - 16*u1, 7.5*u1, 0, Math.PI*2); ctx.fillStyle = '#F2D34B'; ctx.fill();
    drawSil(ctx, 'nuke', x, y - 16*u1, 11.5*u1, '#F2D34B', '#182341');
  }
}
function drawNukeFx(ctx, f, now){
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
  const cd = cardOpen() ? G.cards[0] : null;
  if(cd && cd.k === 'conf'){ fitConf(cd.e); return; }
  const m = dealMap();
  let ps = m ? (m.nuke ? [m.nuke].concat(ADJ[m.nuke]) : [...m.gain, ...m.lose, ...m.ret, ...m.back.map(x => x[0])]) : [];
  if(!ps.length){ const o = cd ? (cd.e || cd.o) : UI.neg; if(o && G.nations[o] && alive(o)) ps = owned(o).filter(p => dist(p, CN[o].cap) * KM < 2600); }
  if(!ps.length) return;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for(const p of ps){ const [x, y] = P[p].a; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const mg = Math.max(30, 150 / KM); x0 -= mg; y0 -= mg; x1 += mg; y1 += mg;
  // het vrije deel van het scherm: links van de kaart of het vel (breed scherm) of erboven (telefoon)
  const wide = cw() >= 900, sh = $('sheet'), top = 4 * REM;
  const sideW = cd ? Math.min(25 * REM, cw() - 32) + 40 : (cw() + (sh.offsetWidth || Math.min(29 * REM, cw()))) / 2 + 12;   // zoveel is rechts bezet
  const lowH = cd ? Math.min(chh() * 0.6, 36 * REM) + 5 * REM : (sh.offsetHeight || Math.min(chh() * 0.56, 33 * REM)) + 5.5 * REM;   // zoveel is onderaan bezet
  const fw = wide ? cw() - sideW - 24 : cw() - 32, fh = wide ? chh() - top - 5 * REM : Math.max(120, chh() - lowH - top);
  const fx0 = wide ? 12 : 16, k = Math.max((x1 - x0) / fw, (y1 - y0) / fh) * 1.06;
  tweenView((x0 + x1) / 2 - (fx0 + fw / 2 - cw() / 2) * k, (y0 + y1) / 2 - (top + fh / 2 - chh() / 2) * k, k);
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
  if(e && (!alive(e) || !atWar(me, e))){ G.cards.shift(); UI.conf = null; cardSig = ''; renderCard(); return; }
  if(cd.dip && !dipCardOk(cd)){ G.cards.shift(); cardSig = ''; renderCard(); return; }
  if(cd.k === 'mysurr' && !enemiesOf(me).length){ G.cards.shift(); cardSig = ''; renderCard(); return; }   // verouderde capitulatiekaart (de oorlog is al voorbij)
  if(!ntfUrg(cd) && G.day - (cd.day || 0) > NTF_TTL){ logAdd('Niet beantwoord, vervallen: ' + (cd.dip ? 'voorstel van ' + cname(cd.x) : cd.k === 'arm' ? 'wapenstilstand met ' + cname(e) : 'aanbod van ' + cname(e)), '', 'ntfx'); resolveCard('no'); cardSig = ''; renderCard(); return; }
  const mini = !ntfUrg(cd) && !cd.open;
  if(G.cardPause && !cardBlock()){ G.cardPause = false; if(!(G.won && UI.winShown)) G.paused = false; }
  if(cd.k === 'conf' && !UI.conf) UI.conf = confInit(e);
  // de kaart schuift mee: het betrokken gebied komt in het vrije deel van het scherm, naast of boven de beslissing
  if(!mini){ const fk = cd.k + ':' + (e || cd.o || '') + ':' + cd.day; if(UI.cardFit !== fk){ UI.cardFit = fk; if(cd.k !== 'surr') fitDeal(); } }
  const head = (icon, t, sub, cls) => '<div class="chead"><span class="eico ' + (cls || '') + '">' + ic(icon) + '</span><span class="ct"><b>' + t + '</b><small>' + sub + '</small></span></div>';
  const opt = (k, icon, t, sub, cls) => '<button class="copt ' + (cls || '') + '" data-c="' + k + '">' + ic(icon) + '<span><b>' + t + '</b><small>' + sub + '</small></span></button>';
  const nm = e ? esc(cname(e)) : '';
  let h = '';
  if(SET.easy && (h = ezCardH(cd))){ /* eenvoudige stand: de kaart in gewone taal */ } else
  if(cd.dip) h = dipCardH(cd, head, opt); else
  if(cd.k === 'surr'){
    const occ = occBy(me, e), kills = (G.kill || {})[me + '>' + e] || 0;
    h = head('vlag', nm + ' biedt overgave aan', 'Het leger legt de wapens neer · ' + fmtDate(G.day), 'win')
      + '<div class="crows"><div>' + ic('prov') + '<span>Jij bezet</span><b>' + occ.length + ' prov · ' + starSum(occ) + starsH(1) + '</b></div>'
      + '<div>' + ic('dood') + '<span>Divisies vernietigd</span><b>' + kills + '</b></div>'
      + '<div>' + ic('vlag') + '<span>Nog in hun handen</span><b>' + owned(e).length + ' prov</b></div></div>'
      + '<div class="copts">' + opt('conf', 'vrede', 'Vredesconferentie', 'Oorlog voorbij: verdeel de buit', 'pri') + opt('fight', 'oorlog', 'Doorvechten', 'Neem alles in. Kost meer agressie', 'war') + '</div>';
  } else if(cd.k === 'conf'){
    const c = UI.conf, used = confUsed(c);
    h = head('vrede', 'Vredesconferentie', nm + ' · kies je eisen', 'win')
      + '<div class="pts"><span>Oorlogspunten<small>bezette sterren + vernietigde divisies</small></span><b>' + used + ' / ' + c.pts + '</b></div>' + meter(used, c.pts, used > c.pts ? 'hot' : '')
      + '<div class="seg3">' + [['alles', 'Alles', 'Houd alles wat je bezet'], ['grens', 'Grens + herstel', 'Alleen provincies aan je grens, plus herstel en een grensstrook: minder agressie'], ['veilig', 'Veilig', 'Geen land, wel herstel, ontwapening en garanties: bijna geen agressie']].map(([k, l, t]) => '<button class="btn sm' + (c.preset === k ? ' pri' : '') + '" data-cp="' + k + '" title="' + t + '">' + l + '</button>').join('') + '</div>'
      + '<div class="sub2">Provincies<small>tik om te kiezen · kost hun sterren</small></div>'
      + '<div class="pchips">' + (c.occ.length ? c.occ.slice().sort((x, y) => starOf(y) - starOf(x)).map(p => '<button class="pchip' + (c.sel.has(p) ? ' on' : '') + '" data-cpp="' + p + '">' + esc(P[p].n) + starsH(starOf(p)) + '</button>').join('') : '<span class="mut">Je bezet niets van hun land</span>') + '</div>'
      + '<div class="sub2">Sancties<small>tik om te eisen · prijs in oorlogspunten</small></div>'
      + SANC_ORDER.map(k => sancBtnH(c, k)).join('')
      + '<div class="sub2">Dit teken je</div>' + termsH(confTerms(c), true) + '<p class="tvs only-s">' + termsView(confTerms(c)).txt + '</p>'
      + '<div class="cfoot"><p class="tvs only-w">' + termsView(confTerms(c)).txt + '</p><div class="cbtns"><button class="btn sm" data-c="back">Terug</button><button class="btn pri wide" data-c="sign">' + ic('check') + 'Teken vrede</button></div></div>';
  } else if(cd.k === 'mysurr'){
    const Ts = capTerms();
    h = head('vlag', 'Je land staat op instorten', 'Overgave ' + pct(meterOf(me)) + '% · ' + fmtDate(G.day), 'lose')
      + '<div class="sub2">Als je capituleert<small>dit zijn hun voorwaarden</small></div>'
      + Ts.map(T => (Ts.length > 1 ? '<div class="tvn"><span class="cdot" style="background:' + colorOf(T.w) + '"></span>' + esc(cname(T.w)) + '</div>' : '') + termsH(T)).join('')
      + '<div class="copts">' + opt('yes', 'vlag', 'Capituleer', 'Je tekent de voorwaarden hierboven. De oorlog is voorbij', 'war')
      + opt('no', 'schild', 'Vecht door', 'Tot de laatste provincie. Over 60 dagen komt deze keuze terug') + '</div>';
  } else if(cd.k === 'offer'){
    h = head('vrede', nm + ' biedt vrede aan', 'Dit is hun voorstel · ' + fmtDate(G.day), 'win')
      + termsH(cardTerms(cd))
      + '<div class="copts">' + opt('yes', 'check', 'Accepteer', 'Teken deze vrede', 'pri') + opt('no', 'oorlog', 'Vecht door', 'Wie weet krijg je straks meer') + '</div>';
  } else if(cd.k === 'demand'){
    h = head('agr', nm + ' eist vrede', 'Dit zijn hun voorwaarden · ' + fmtDate(G.day), 'lose')
      + termsH(cardTerms(cd))
      + '<div class="copts">' + opt('yes', 'vrede', 'Accepteer', 'Je tekent hun voorwaarden. De oorlog is voorbij', 'war') + opt('no', 'schild', 'Vecht door', 'Weiger en vecht verder') + '</div>';
  } else if(cd.k === 'arm'){
    const k2 = wk(me, e), quiet = G.day - Math.max(G.wars[k2] ?? G.day, (G.wlast || {})[k2] || 0);
    h = head('wit', 'Wapenstilstand met ' + nm + '?', 'Het front ligt al ' + quiet + (quiet === 1 ? ' dag' : ' dagen') + ' stil', '')
      + termsH(cardTerms(cd))
      + '<div class="copts">' + opt('yes', 'check', 'Accepteer', 'Iedereen houdt wat hij nu heeft', 'pri') + opt('no', 'oorlog', 'Vecht door', 'De oorlog gaat verder') + '</div>';
  } else if(cd.k === 'treaty'){
    h = head('vrede', esc(cd.t || 'Vrede getekend'), 'Getekend op ' + fmtDate(cd.day) + ' · zo is het geworden', 'win')
      + (cd.h || '') + (cd.r && cd.r.length ? '<div class="tvx done">' + cd.r.map(x => '<div class="tvr">' + ic('check') + '<span>' + x + '</span></div>').join('') + '</div>' : '')
      + '<p class="tvs mut">Lopende verdragen vind je terug in Overzicht → Verdragen en bij het land op de kaart.</p>'
      + '<div class="cbtns"><button class="btn pri wide" data-c="ok">' + ic('check') + 'Sluiten</button></div>';
  } else if(cd.k === 'nuke'){
    h = nukeCardH(cd, head, opt);
  }
  if(G.cards.length > 1) h += '<div class="cmore">Nog ' + (G.cards.length - 1) + (G.cards.length > 2 ? ' beslissingen' : ' beslissing') + '</div>';
  if(!ntfUrg(cd)){   // in- en uitklappen; ingeklapt is het één regel bovenaan
    const left = Math.max(0, NTF_TTL - (G.day - (cd.day || 0)));
    h = '<button type="button" class="cmin" data-cmin="1" aria-expanded="' + !mini + '" title="' + (mini ? 'Openen' : 'Inklappen') + ' · vervalt over ' + left + ' d" aria-label="' + (mini ? 'Beslissing openen' : 'Beslissing inklappen') + '">' + (G.cards.length > 1 ? '<i>' + G.cards.length + '</i>' : '') + '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="' + (mini ? 'M7 9.5 12 14.5 17 9.5 18.4 10.9 12 17.3 5.6 10.9z' : 'M7 14.5 12 9.5 17 14.5 18.4 13.1 12 6.7 5.6 13.1z') + '"/></svg></button>' + h;
  }
  if(h === cardSig) return;
  cardSig = h; el.className = 'glass k-' + cd.k + ' dock ntf-top' + (mini ? ' mini' : ''); el.innerHTML = h; el.hidden = false; overDirty = true;
}
$('card').addEventListener('click', e => {
  if(G && cardOpen() && !ntfUrg(G.cards[0]) && !G.cards[0].open && !e.target.closest('button')){ sfx('tap'); G.cards[0].open = true; cardSig = ''; renderCard(); return; }   // tik op de ingeklapte regel: openen
  const b = e.target.closest('button'); if(!b || !G || !cardOpen()) return;
  sfx('tap');
  if(b.dataset.cmin){ const cd = G.cards[0]; cd.open = !cd.open; cardSig = ''; renderCard(); return; }
  const c = UI.conf;
  if(b.dataset.c) resolveCard(b.dataset.c);
  else if(c && b.dataset.cp) confPreset(c, b.dataset.cp);
  else if(c && b.dataset.cpp){
    const p = b.dataset.cpp;
    if(c.sel.has(p)) c.sel.delete(p);
    else { c.sel.add(p); if(confUsed(c) > c.pts){ c.sel.delete(p); toast('Te weinig oorlogspunten', 'war', 'pts'); } }
    c.preset = null; c.rev = (c.rev || 0) + 1;
  }
  else if(c && b.dataset.cx){ if(!confToggle(c, b.dataset.cx)) toast('Te weinig oorlogspunten', 'war', 'pts'); }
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
  const title = win ? (G.total ? 'Totale overwinning' : 'Overwinning') : 'Capitulatie';
  const sub = win ? (G.total ? 'Heel ' + MAPS[MAPNAME].name + ' is van jou · ' + fmtDate(G.total) : 'Je beheerst ' + winTxt() + ' van de kaart') : esc(cname(G.player)) + ' geeft zich over · ' + fmtDate(G.day);
  const h = '<div class="eh">' + ic(win ? 'ster' : 'vlag') + '<span>' + (win ? 'Eindverslag · zege' : 'Eindverslag · nederlaag') + '</span><i>' + fmtDay(G.day) + '</i></div>'
    + '<span class="eico">' + ic(win ? 'medaille' : 'dood') + '</span>'
    + '<span class="et">' + title + '</span><span class="esub">' + sub + '</span>'
    + '<span class="escore">' + sc + '<small>' + rk + (best > 0 && sc >= best ? ' · record' : best ? ' · record ' + best : '') + '</small></span>'
    + '<div class="erows">'
    + '<div>' + ic('prov') + '<span>Gebied</span><b>' + sh + '%</b></div>'
    + '<div>' + ic('doel') + '<span>Doelen behaald</span><b>' + done + '/' + G.obj.length + '</b></div>'
    + '<div>' + ic('vlag') + '<span>Landen verslagen</span><b>' + G.stats.caps + '</b></div>'
    + '<div>' + ic('dood') + '<span>Divisies verloren</span><b>' + G.stats.lost + '</b></div>'
    + ((G.newAch || []).length ? '<div>' + ic('ster') + '<span>Onderscheiding: ' + G.newAch.map(id => (ACH.find(z => z.id === id) || {}).t).filter(Boolean).join(', ') + '</span></div>' : '')
    + '</div><div class="ebtns">'
    + (win ? '<button class="btn" data-e="cont">' + (G.total ? 'Bekijk je rijk' : 'Doorspelen') + '</button>' : '<button class="btn" data-e="again">' + ic('leger') + 'Opnieuw met ' + esc(cname(G.player)) + '</button>')
    + '<button class="btn pri" data-e="new">' + ic('vlag') + 'Nieuw spel</button></div>'
    + '<div class="ebtns2"><button class="btn sm ghost" data-e="share" title="Deel je score">' + ic('steun') + 'Deel je score</button><button class="btn sm ghost" data-e="menu">' + ic('deur') + 'Hoofdmenu</button></div>';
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
    const txt = 'Vesting Europa: ' + score() + ' punten (' + rankOf(score()) + ') met ' + cname(G.player) + ' op ' + DIFF[G.diff].name + (G.won ? ' — overwinning!' : '') + (G.daily ? ' · uitdaging van ' + G.daily : '') + ' · ' + location.href.split('#')[0];
    if(navigator.share){ navigator.share({title:'Vesting Europa', text:txt}).catch(() => {}); }
    else if(navigator.clipboard){ navigator.clipboard.writeText(txt).then(() => toast('Score gekopieerd naar het klembord', 'good')).catch(() => toast(txt, '')); }
    else toast(txt, '');
    return;
  }
  else if(b.dataset.e === 'again'){ const c = G.player, d = G.diff, o = G.opt, y = G.year; clearToasts(); newGame(c, d, o, y); onGameLoaded(true); }
  else { UI.winShown = false; if(cardBlock()) G.cardPause = true; else G.paused = false; }   // doorspelen: met een open beslissing pas na die beslissing
  renderAll();
});
