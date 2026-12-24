'use strict';
/* ================= eenvoudige stand ================= */
/* Speelstijl Eenvoudig (SET.easy, standaard aan): het spel speelt mee. De generaal voert het leger en de productie loopt
   vanzelf; de speler kiest alleen wie hij aanvalt, met wie hij vrienden wordt en wanneer het vrede wordt.
   In plaats van topbalk, panelen en contextstrook: een eenvoudige balk (#ezTop), vier grote knoppen (#ezNav), bladen met
   tegels (#ezSheet), een adviseur met tekstballon (#ezAdv) en een korte speelbare uitleg (#ezRing wijst aan).
   Bewaard: SET.easy en SET.ezTut (uitleg gezien); in het spel G.ez = {atk: het land dat je wilt aanvallen}.
   Interface-toestand: UI.ezSheet (open blad: atk, fr, build, help of land:<id>), UI.ezTut (stap van de uitleg),
   UI.ezFold (ballon ingeklapt), UI.ezFull (conferentie zelf invullen).
   De rest van het spel roept alleen de haakjes aan: ezHud, ezTick, ezLoaded, ezProvince, ezCardH, ezRecs,
   ezSetH, ezSay en ezKey. Staat SET.easy uit, dan doet dit blok niets. */
if(SET.easy == null) SET.easy = true;
const ezMk = (id, tag, host) => { const el = document.createElement(tag); el.id = id; el.hidden = true; host.appendChild(el); return el; };
const EZ = { top:ezMk('ezTop', 'header', document.body), adv:ezMk('ezAdv', 'div', $('dock')), sheet:ezMk('ezSheet', 'div', $('dock')), nav:ezMk('ezNav', 'nav', $('dock')), ring:ezMk('ezRing', 'div', document.body), sig:{}, conf:null, rec:null, advK:null, advV:null, topH:0 };
EZ.nav.setAttribute('aria-label', 'Wat wil je doen'); EZ.adv.setAttribute('aria-label', 'Je generaal'); EZ.ring.setAttribute('aria-hidden', 'true');
EZ.sheet.setAttribute('role', 'dialog'); EZ.sheet.setAttribute('aria-label', 'Keuzes');

/* ---- plaatjes: eigen eenvoudige iconen, gezichtjes voor de relatie en de generaal ---- */
const EZI = {
  hart:'M12 21.3 3.5 12.6a5.3 5.3 0 0 1 7.5-7.5l1 1 1-1a5.3 5.3 0 0 1 7.5 7.5z',
  hamer:'M3.6 8.8 9.6 2.8l4.2 4.2-2 2 9.4 9.4-2.8 2.8L9 11.8l-2 2z',
  speel:'M7 4.2v15.6l13-7.8z', pauze:'M6 4.5h4.2v15H6zM13.8 4.5H18v15h-4.2z',
  menu:'M3 5h18v3H3zM3 10.5h18v3H3zM3 16h18v3H3z',
  kruis:'M6.3 4.2 12 9.9l5.7-5.7 2.1 2.1-5.7 5.7 5.7 5.7-2.1 2.1-5.7-5.7-5.7 5.7-2.1-2.1 5.7-5.7-5.7-5.7z',
  vraag:'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20zm-1.2 13.6h2.4V18h-2.4zm1.4-9.8c2.3 0 3.9 1.4 3.9 3.3 0 1.4-.7 2.2-1.8 2.9-.9.6-1.2 1-1.2 1.9v.4h-2.3v-.6c0-1.4.5-2.2 1.6-2.9.9-.6 1.3-1 1.3-1.7s-.6-1.2-1.5-1.2c-1 0-1.7.6-1.8 1.6H8c.1-2.2 1.8-3.7 4.2-3.7z',
  snel:'M3 5l8 7-8 7zM12 5l8 7-8 7z'
};
const ezIc = (k, cls) => { const s = SIL[k], d = EZI[k] || (s && s.p) || ''; return '<svg class="ez-ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="' + d + '"/>' + (!EZI[k] && s && s.d ? '<path fill="rgba(0,0,0,.38)" d="' + s.d + '"/>' : '') + '</svg>'; };
// gezichtje: 0 boos, 1 gewoon, 2 aardig, 3 beste vriend, 4 oorlog
function ezFace(m){
  const col = ['#FF9A62', '#FFD44F', '#B9E56B', '#6DDB7B', '#FF5E57'][m], mouth = ['M8 16.6q4-3 8 0', 'M8.4 15.6h7.2', 'M8 14.6q4 3.2 8 0', 'M7.2 13.8q4.8 5.4 9.6 0', 'M8 16.8q4-3.4 8 0'][m];
  return '<svg class="ez-face" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.6" fill="' + col + '" stroke="rgba(0,0,0,.28)" stroke-width="1.1"/><circle cx="8.6" cy="10.2" r="1.5" fill="#2A2233"/><circle cx="15.4" cy="10.2" r="1.5" fill="#2A2233"/>'
    + '<path d="' + mouth + '" fill="none" stroke="#2A2233" stroke-width="1.8" stroke-linecap="round"/>' + (m === 0 || m === 4 ? '<path d="M6.2 6.8l3.6 1.6M17.8 6.8l-3.6 1.6" fill="none" stroke="#2A2233" stroke-width="1.6" stroke-linecap="round"/>' : '') + '</svg>';
}
// de adviseur: een vriendelijke generaal met pet en snor (eigen tekening)
const EZ_GEN = '<svg class="ez-gsvg" viewBox="0 0 64 64" aria-hidden="true">'
  + '<path d="M8 66c0-12 10-19 24-19s24 7 24 19z" fill="#3F8A55"/><path d="M26 46h12v5l-6 5-6-5z" fill="#F1C59B"/><path d="M24 49l8 7 8-7 3 3-11 9-11-9z" fill="#2F6B41"/>'
  + '<rect x="9" y="51" width="12" height="5" rx="2.5" fill="#FFC43A"/><rect x="43" y="51" width="12" height="5" rx="2.5" fill="#FFC43A"/>'
  + '<circle cx="16.5" cy="32" r="3.4" fill="#F1C59B"/><circle cx="47.5" cy="32" r="3.4" fill="#F1C59B"/><circle cx="32" cy="31" r="15.5" fill="#F9D7B3"/>'
  + '<path d="M13.5 22C13.5 10.5 22 5 32 5s18.5 5.500 18.500 17z" fill="#3F8A55"/><path d="M12.500 21h39v4.200c0 1-.8 1.800-1.800 1.800H14.300c-1 0-1.800-.8-1.800-1.800z" fill="#2F6B41"/>'
  + '<path d="M17 27c9 3.600 21 3.600 30 0l1.600 2.600c-10 4-23.200 4-33.200 0z" fill="#1E2B4A"/><path d="M32 8.200l1.900 3.800 4.200.6-3 3 .7 4.200-3.800-2-3.800 2 .7-4.200-3-3 4.200-.6z" fill="#FFC43A"/>'
  + '<circle cx="25.600" cy="33.500" r="2.300" fill="#2A2233"/><circle cx="38.400" cy="33.500" r="2.300" fill="#2A2233"/><circle cx="26.300" cy="32.800" r=".8" fill="#fff"/><circle cx="39.100" cy="32.800" r=".8" fill="#fff"/>'
  + '<circle cx="21.500" cy="38.500" r="2.800" fill="#F5A79B" opacity=".75"/><circle cx="42.500" cy="38.500" r="2.800" fill="#F5A79B" opacity=".75"/>'
  + '<path d="M32 38.200c-3.400-2.800-8.800-2.200-11 2.400 3.600 1.800 8 1.400 11-.9 3 2.300 7.400 2.700 11 .9-2.200-4.600-7.600-5.200-11-2.400z" fill="#8A5A34"/><path d="M28.500 43.600q3.500 2.600 7 0" fill="none" stroke="#A9573F" stroke-width="1.700" stroke-linecap="round"/></svg>';

/* ---- kleine hulpjes ---- */
const ezG = () => (G.ez ||= {atk:null});
const ezDot = t => t.replace(/\.\.(?=[\s<]|$)/g, '.');   // landnamen die op een punt eindigen: geen dubbele punt
const ezMsg = (t, kind) => toast(ezDot(t), kind || '', 'ez');
const ezDays = n => n + (n === 1 ? ' dag' : ' dagen');
const ezGb = n => n + (n === 1 ? ' provincie' : ' provincies');
const ezNm = c => esc(cname(c));
const ezWg = c => G.wg[c] != null && G.wg[c] >= G.day && G.day > 0;   // is er een geldig oorlogsdoel tegen c?
const ezMapNm = () => MAPNAME === 'world' ? 'de wereld' : 'Europa';
const ezPow = c => Math.max(1, armyPow(c) * (c === G.player ? (D().meCbt || 1) : 1));   // jouw leger telt met de bonus van het niveau
const ezDivs = () => { const me = G.player; return UCNT[me] != null ? UCNT[me] : G.units.reduce((s, u) => s + (u.c === me), 0); };
const ezFlag = (c, big) => '<span class="ez-flag' + (big ? ' big' : '') + '" style="--c:' + colorOf(c) + '"></span>';
const ezShare = () => { const sh = owned(G.player).length / PIDS.length; return sh > 0 && sh < 0.001 ? 'minder dan 0,1' : NF.format(Math.floor(sh * 1000) / 10); };
const ezGoal = () => NF.format(Math.round(winShare() * 1000) / 10);
// de buren die je kunt aanvallen of te vriend kunt houden. Lange zeeroutes tellen niet mee (daar komt de generaal niet
// vlot overheen), behalve voor een eiland dat anders helemaal geen buren heeft
function ezNbrs(){
  const me = G.player, k = G.day + ':' + CTRLV;
  if(EZ.nbK === k && EZ.nbG === G) return EZ.nb;
  let nb = neighbors(me);
  if(!nb.length){ const s = new Set(); for(const p of owned(me)) for(const q of ADJ[p]){ const o = G.ctrl[q]; if(o !== me && alive(o)) s.add(o); } nb = [...s]; }
  { const s = new Set(nb), hs = dipHosts(me); for(const h of hs) for(const p of owned(h)) for(const q of ADJ[p]){ const o = G.ctrl[q]; if(o !== me && o !== h && alive(o) && !SEA.has(ek(p, q))) s.add(o); }
    for(const p of owned(me)) for(const q of ADJ[p]){ const o = G.ctrl[q]; if(o !== me && alive(o) && LONG.has(ek(p, q))) s.add(o); }   // ook over een lange zeeroute (zwaarder: zie ezFoe)
    nb = [...s]; }   // via een bondgenoot of doorgang bereikbaar
  EZ.nbK = k; EZ.nbG = G;
  return EZ.nb = nb;
}
// grenst land c over land aan jou? (anders moet je over zee: dat is zwaarder)
const ezLandNb = c => { const me = G.player, hs = dipHosts(me); return owned(c).some(p => ADJ[p].some(q => (G.ctrl[q] === me || hs.includes(G.ctrl[q])) && !SEA.has(ek(p, q)))); };
// kun je bij land c komen? buren, en landen aan de overkant van een zeeroute
const ezReach = c => ezNbrs().includes(c);
// hoe sterk is land c tegenover jou als je het aanvalt? [verhouding, beschermer die dan meedoet, coalitieleden die dan meedoen]
function ezFoe(c){
  if(EZ.foeD !== G.day || EZ.foeG !== G || EZ.foeW !== WARV + ':' + CTRLV + ':' + DIPV){ EZ.foeD = G.day; EZ.foeG = G; EZ.foeW = WARV + ':' + CTRLV + ':' + DIPV; EZ.foe = {}; }
  if(EZ.foe[c]) return EZ.foe[c];
  const me = G.player, m = aanvalKijk(c).mee, gp = m.length && m[0][0] === (G.prot && G.prot[c]) ? m[0][0] : null, vl = m.map(q => q[0]).filter(x => x !== gp);
  const zk = ezLandNb(c) ? null : zeeKans(c), zd = zk != null && zk < 0.5;   // alleen over zee, en hun vloot is sterker: zonder schepen kom je er niet
  const r = (armyPow(c) + (gp ? armyPow(gp) : 0) + vl.reduce((s, x) => s + VB_TROUW[G.diff]*armyPow(x), 0)) / ezPow(me) * (ezLandNb(c) ? 1 : 1.4);
  return EZ.foe[c] = [zd ? Math.max(1.2, r*1.3) : r, gp, vl, zd];
}
const ezLight = r => r < 0.7 ? ['g', 'zwakker dan jij'] : r < 1.15 ? ['y', 'even sterk als jij'] : ['r', 'sterker dan jij'];
// mag je land c aanvallen? '' = ja, anders de reden in gewone taal
function ezCanAtk(c){
  const me = G.player;
  if(c === me || !CN[c] || !alive(c)) return 'Dat kan niet.';
  if(atWar(me, c)) return 'Jullie zijn al in oorlog.';
  if(isAlly(c)) return cname(c) + ' is je bondgenoot. Een bondgenoot val je niet aan.';
  if(hasPact(c)) return 'Jullie hebben een niet-aanvalsverdrag.';
  const tl = truceLeft(me, c); if(tl > 0) return 'Er is net vrede gesloten. Je moet nog ' + ezDays(Math.ceil(tl)) + ' wachten.';
  if(!ezReach(c)) return cname(c) + ' is niet bereikbaar voor je divisies.';
  return '';
}
// hoe gaat de oorlog met land c? near (bijna verslagen), win, lose, strong (nog niets beslist, jij bent sterker), weak, even
function ezWarState(c){
  const mE = meterOf(c), mM = meterOf(G.player), r = armyPow(c) / ezPow(G.player);
  return mE >= 0.75 ? 'near' : mE >= mM + 0.15 ? 'win' : mM >= mE + 0.15 ? 'lose' : r < 0.7 ? 'strong' : r > 1.3 ? 'weak' : 'even';
}
const ezWarTxt = c => ({near:'bijna verslagen', win:'je staat er goed voor', lose:'je staat er slecht voor', strong:'jij bent sterker', weak:'zij zijn sterker', even:'het gaat gelijk op'})[ezWarState(c)];

/* ---- aan- en uitzetten ---- */
// de generaal en de automatische productie aan; losse bevelen en selecties vervallen
function ezApply(){
  const me = G.player, n = nat(me), g = genCfg(); ezG();
  n.auto = true; g.prod = g.air = g.act = true;
  for(const u of G.units) if(u.c === me && (u.man || u.hold || u.gst || u.g)){ u.man = false; u.hold = false; u.gst = false; u.g = null; }
  clearSel(); UI.info = null; UI.target = null; UI.confirm = null; UI.intro = 0; UI.editT = null;
  if(UI.sheet && UI.sheet !== 'set' && UI.sheet !== 'log') UI.sheet = null;
}
function ezSetMode(v){
  if(NET.rol){ toast('Samen spelen gaat in de speelstijl Commandant', '', 'hud'); return; }
  const on = v === true || v === 1; SET.strat = v === 2; SET.easy = on; saveSettings(); baseDirty = true;   // de kaart tekent in de eenvoudige stand rustiger
  if(SET.strat && G && !G.over) stratInit();
  UI.ezSheet = null; UI.ezFull = false; ezTutOff();
  if(G && !G.over && on) ezApply();
  if(!G && !UI.dailyKey) UI.diff = on ? 0 : 1;   // landkeuze: Eenvoudig begint op Makkelijk
  EZ.sig = {}; EZ.advK = null; EZ.rec = null; pickSig = null; menuSig = null; sheetSig = ''; stripSig = null; cardSig = ''; statusSig = ''; qSig = null; endSig = ''; EZ.endS = '';
  renderAll();
}
// na het starten of laden van een spel; true = nieuw spel in de eenvoudige stand (de gewone welkomstmelding vervalt)
function ezLoaded(){
  UI.ezSheet = null; UI.ezFull = false; UI.ezFold = false; ezTutOff(); EZ.sig = {}; EZ.advK = null; EZ.conf = null;
  if(!SET.easy || !G) return false;
  ezApply();
  const fresh = G.day === 0;
  if(fresh){ G.paused = true; if(!SET.ezTut) ezTutStart(); }
  renderAll();
  return fresh;
}

/* ---- elke dag: productie die vanzelf loopt en de aanval die je besteld hebt ---- */
function ezTick(){
  if(!SET.easy || !G || G.over) return;
  const me = G.player, n = nat(me);
  if(!n.alive) return;
  if(!n.auto || !genCfg().prod) ezApply();
  for(const u of UBY[me] || []) if(u.man || u.hold || u.gst){ u.man = false; u.hold = false; u.gst = false; u.g = null; }
  // een bestelling die niet af kan (limiet bereikt, geen plek): opzij, het werk gaat naar de volgende
  const head = n.q[0];
  if(head && head.wait){ n.q.shift(); const nx = n.q[0]; if(nx && head.p) nx.p = Math.min(itemCost(me, nx.k), (nx.p || 0) + head.p); qSig = null; }
  ezProduce(me);
  ezAtkStep();
}
// een verstandige mix: in vredestijd altijd één fabriek in de rij (als er plek is), de rest kiest de generaal (aiProduce)
function ezProduce(c){
  const n = nat(c);
  if(n.q.length < 4 && !enemiesOf(c).length && !n.q.some(q => q.k === 'fab') && fabSpots(c) > 0 && (UCNT[c] || 0) >= 0.5 * armyCap(c)) n.q.push({k:'fab', p:0});
  if(n.q.length < 2) aiProduce(c);
}

/* ---- aanvallen: het spel regelt het oorlogsdoel, het wachten en de oorlogsverklaring ---- */
function ezAtkLeft(c){   // over hoeveel dagen begint de aanval?
  const n = nat(G.player);
  if(ezWg(c)) return 0;
  if(G.just && G.just.c === c) return Math.max(1, Math.ceil(G.just.until - G.day));
  return (G.just ? Math.max(1, Math.ceil(G.just.until - G.day)) : 0) + Math.max(0, Math.ceil((25 - n.cp) / 0.5)) + 30;
}
function ezAttack(c){
  const me = G.player, z = ezG(), why = ezCanAtk(c);
  if(why){ ezMsg(why, 'war'); return; }
  if(z.atk && z.atk !== c) ezStop(z.atk);
  z.atk = c; genCfg().prep = c;
  ezAtkStep();
  if(z.atk === c) ezMsg('De aanval wordt voorbereid. Over ' + ezDays(ezAtkLeft(c)) + ' begint de aanval op ' + cname(c) + '.', 'good');
}
function ezStop(c, say){
  const z = ezG(), n = nat(G.player);
  if(z.atk === c) z.atk = null;
  if(G.just && G.just.c === c){ G.just = null; n.cp = Math.min(100, n.cp + 25); }
  delete G.wg[c];
  if(genCfg().prep === c) genCfg().prep = null;
  dipChanged();
  if(say) ezMsg('De voorbereiding is afgebroken. Je valt ' + cname(c) + ' niet aan.', '');
}
function ezAtkStep(){
  const z = ezG(), c = z.atk, me = G.player, n = nat(me);
  if(!c) return;
  if(ezCanAtk(c)){ z.atk = null; if(genCfg().prep === c) genCfg().prep = null; return; }
  if(ezWg(c)){ z.atk = null; if(genCfg().prep === c) genCfg().prep = null; declare(me, c); return; }
  if(!G.just && n.cp >= 25){ n.cp -= 25; G.just = {c, until:G.day + 30}; dipChanged(); }
}

/* ---- vrienden: verdrag, bondgenootschap of eerst een cadeau; en hulp vragen ---- */
function ezFriendOpt(c){   // wat kan er nu? {k: ally | pact | imp | null, wait: dagen tot het kan}
  const me = G.player, n = nat(me);
  if(!CN[c] || !alive(c) || atWar(me, c) || isAlly(c)) return {k:null};
  const need = k => n.cp >= DCP[k] ? 0 : Math.ceil((DCP[k] - n.cp) / 0.5);
  if(dipEval('ally', c).ok) return {k:'ally', wait:need('ally')};
  if(!hasPact(c) && dipEval('pact', c).ok) return {k:'pact', wait:need('pact')};
  if(((G.relM[c] || {}).verb || 0) < 40) return {k:'imp', wait:Math.max(need('imp'), Math.ceil((G.dipCd['imp:' + c] || 0) - G.day), 0)};
  return {k:null};
}
function ezFriend(c){
  const me = G.player, z = ezG(), nm = cname(c);
  if(!CN[c] || !alive(c)) return;
  if(atWar(me, c)){ ezMsg('Jullie zijn in oorlog. Sluit eerst vrede.', 'war'); return; }
  if(isAlly(c)){ ezMsg(nm + ' is al je bondgenoot.', 'good'); return; }
  if(z.atk === c || (G.just && G.just.c === c) || G.wg[c] != null) ezStop(c);   // wie vrienden wil worden, maakt geen aanvalsplan
  const o = ezFriendOpt(c);
  if(!o.k){ ezMsg(nm + ' gaat nu niet verder. Probeer het later opnieuw.', ''); return; }
  if(o.wait){ ezMsg('Er loopt al een voorstel. Probeer het over ' + ezDays(o.wait) + ' opnieuw.', ''); return; }
  dipDo(o.k, c);
  if(o.k === 'ally') ezMsg(isAlly(c) ? nm + ' is nu je bondgenoot. Jullie steunen elkaar in een oorlog.' : nm + ' ziet er toch van af.', isAlly(c) ? 'good' : '');
  else if(o.k === 'pact') ezMsg(hasPact(c) ? 'Jij en ' + nm + ' hebben nu een niet-aanvalsverdrag.' : nm + ' ziet er toch van af.', hasPact(c) ? 'good' : '');
  else { const o2 = ezFriendOpt(c); ezMsg('Je verbetert de relatie met ' + nm + '. ' + (o2.k && o2.k !== 'imp' ? 'Ze staan nu open voor een verdrag.' : 'De relatie is verbeterd.'), 'good'); }
}
// wie kan je te hulp komen? [land, soort, vijand] of null
function ezHelpFind(only){
  const me = G.player, n = nat(me), ens = enemiesOf(me).slice().sort((a, b) => armyPow(b) - armyPow(a));
  if(!ens.length) return null;
  const cands = only ? [only] : Object.keys(G.ally || {});
  if(!only) for(const e of ens) for(const y of enemiesOf(e)) if(y !== me && !cands.includes(y)) cands.push(y);
  for(const y of cands){
    if(!CN[y] || !alive(y) || atWar(me, y)) continue;
    if(isAlly(y) && n.cp >= DCP.call) for(const e of ens) if(dipEval('call', y, e).ok) return [y, 'call', e];
    if(dipEval('ask', y).ok) return [y, 'ask'];
  }
  return null;
}
function ezHelp(only){
  const h = ezHelpFind(only);
  if(!h){ ezMsg(!enemiesOf(G.player).length ? 'Je bent niet in oorlog; steun is niet nodig.' : only ? cname(only) + ' kan nu geen steun sturen.' : 'Geen enkel land kan nu steun sturen.', ''); return; }
  dipDo(h[1], h[0], h[2]);
  if(h[1] === 'ask') ezMsg(cname(h[0]) + ' stuurt steun.', 'good');
}

/* ---- bouwen: één ding vooraan in de rij ---- */
const EZB = [
  ['inf', 'Infanterie', 'Houdt het front en neemt gebied in.'],
  ['tank', 'Pantser', 'Snel en sterk in de aanval.'],
  ['art', 'Artillerie', 'Breekt verdedigde steden en stellingen.'],
  ['fi', 'Jagers', 'Luchtdekking boven het front.'],
  ['fab', 'Fabriek', 'Verhoogt je productie.']
];
const EZV = [
  ['dd', 'Torpedobootjager', 'Snel klaar. Beschermt je handel tegen onderzeeboten.'],
  ['sub', 'Onderzeeboot', 'Valt de handel van de vijand aan: die produceert dan minder.'],
  ['cr', 'Kruiser', 'De kern van je vloot.'],
  ['bb', 'Slagschip', 'Duur, maar beslist zeeslagen.']
];
const EZQN = {inf:'Infanterie', mot:'Gemotoriseerde infanterie', tank:'Pantser', art:'Artillerie', mar:'Mariniers', para:'Parachutisten', aa:'Luchtafweer', fi:'Jagers', cas:'Grondaanvalsvliegtuigen', bo:'Bommenwerpers', fab:'Fabriek', dd:SCHIP.dd, sub:SCHIP.sub, cr:SCHIP.cr, bb:SCHIP.bb, rocket:'Raket', nuke:'Kernbom', tech:'Betere uitrusting'};
const ezQKind = k => { const it = ITEMS[k]; return !it ? 'inf' : it.kind === 'tech' ? 'tech' : it.kind === 'unit' ? domOfKey(k) : k; };
function ezBuildKey(k){ if(ITEMS[k].kind !== 'unit' || !G.tmpl) return k; for(let i = 0; i < G.tmpl.length; i++) if(domOf(G.tmpl[i].comp) === k) return 'p' + i; return k; }
function ezCanBuild(k){   // '' = mag, anders waarom niet
  const me = G.player, n = nat(me), kind = ITEMS[k].kind;
  if(n.q.length >= 10) return 'De productie zit vol. Wacht tot er iets klaar is.';
  if(kind === 'unit' && ezDivs() + unitsQueued(me) >= armyCap(me)) return 'Je legerlimiet is bereikt. Meer grondgebied verhoogt de limiet.';
  if(kind === 'air'){ let a = ACNT[me] || 0; for(const q of n.q) if((ITEMS[q.k] || {}).kind === 'air') a++; if(a >= airCap(me)) return 'Je luchtmachtlimiet is bereikt. Meer fabrieken verhogen de limiet.'; }
  if(kind === 'ship' && !navCoast(me).length) return 'Je hebt geen kust, dus ook geen haven.';
  if(k === 'fab' && fabSpots(me) <= 0) return 'Er zijn geen bouwplekken meer vrij. Meer grondgebied geeft nieuwe plekken.';
  return '';
}
const ezBuildDays = k => Math.max(1, Math.ceil(itemCost(G.player, ezBuildKey(k)) / Math.max(0.1, nat(G.player).ppd)));
function ezBuild(k){
  const n = nat(G.player), why = ezCanBuild(k), row = EZB.concat(EZV).find(b => b[0] === k);
  if(!row) return;
  if(why){ ezMsg(why, ''); return; }
  n.q.unshift({k:ezBuildKey(k), p:0, ez:1}); qSig = null;
  ezMsg(row[1] + ' in productie. Klaar over ongeveer ' + ezDays(ezBuildDays(k)) + '.', 'good');
}

/* ---- de adviseur: altijd één korte zin over een goede zet, met een knop die het meteen doet ---- */
function ezAdvice(){
  const me = G.player, n = nat(me), z = ezG(), ens = enemiesOf(me);
  // wachten: de tijd moet lopen (Start), of mag sneller
  const wait = t => G.paused ? {t:t + ' Druk op Start.', b:'Start', a:'play'} : G.speed < 2 ? {t, b:'Sneller', a:'go'} : {t};
  const busy = !!(n.q[0] && (ITEMS[n.q[0].k] || {}).kind === 'unit' && n.q[0].ez);
  const soldiers = t => busy ? wait(t + ' Er zijn divisies in aanbouw.') : ezCanBuild('inf') ? wait(t + ' Je divisies houden stand.') : {t:t + ' Bouw extra infanterie.', b:'Bouw infanterie', a:'build:inf'};
  // een coalitie tegen jou: welk land haal je er het makkelijkst uit?
  const D = dreiging(), zw = D.l.length ? vbZwak(D.l) : null, wie = esc(bondKort(D.l));
  const los = zw && (zw[1].k !== 'imp' || D.go != null) ? {t:(D.go != null ? 'Een coalitie valt over ' + ezDays(D.go) + ' aan: ' + wie + '.' : wie + (D.l.length > 1 ? ' vormen' : ' zit in') + ' een coalitie tegen jou.') + (zw[1].k === 'imp' ? ' Verbeter de relatie met ' + ezNm(zw[0]) + ', dan stapt dat land er eerder uit.' : ' Met een verdrag haal je ' + ezNm(zw[0]) + ' eruit.'), b:zw[1].k === 'imp' ? 'Verbeter relatie' : zw[1].k === 'ally' ? 'Sluit bondgenootschap' : 'Sluit verdrag', a:'fr:' + zw[0]} : null;
  if(ens.length){
    const mM = meterOf(me); let ep = 0; for(const e of ens) ep += armyPow(e);
    const byPow = ens.slice().sort((a, b) => armyPow(b) - armyPow(a)), top = ens.slice().sort((a, b) => meterOf(b) - meterOf(a))[0], mE = meterOf(top);
    const hard = ep > 1.8 * ezPow(me) && mE < 0.3;   // een veel sterkere vijand: niet wachten tot het misgaat
    if(mM >= 0.4 || (mM >= 0.15 && mM > mE + 0.1 && ep > 1.3 * ezPow(me)) || hard){   // een nederlaag dreigt: vrede, hulp of soldaten
      for(const e of byPow){
        const d = dealInfo(e);
        if(d.white) return {t:(hard && mM < 0.15 ? ezNm(e) + ' is veel sterker dan jij.' : 'Je verliest van ' + ezNm(e) + '.') + ' Sluit vrede om verder verlies te voorkomen.', b:'Sluit vrede', a:'deal:white:' + e};
        if(d.give.length) return {t:'Je verliest van ' + ezNm(e) + '. Geef ' + ezGb(d.give.length) + ' weg, dan stopt de oorlog.', b:'Sluit vrede', a:'deal:give:' + e};
      }
      const h = ezHelpFind();
      if(h) return {t:'Je verliest deze oorlog. Vraag ' + ezNm(h[0]) + ' om steun.', b:'Vraag steun', a:'help'};
      return soldiers('De oorlog verloopt slecht.');
    }
    if(los && D.go != null) return los;   // er komt een tweede front bij: dat gaat voor
    if(mE >= 0.75) return wait(ezNm(top) + ' is bijna verslagen.');
    for(const e of ens){   // een oorlog die al lang stilligt
      const k = wk(me, e), dur = G.day - (G.wars[k] ?? G.day), quiet = G.day - Math.max(G.wars[k] ?? G.day, (G.wlast || {})[k] || 0);
      if(dur < 200 || quiet < 90) continue;
      const d = dealInfo(e);
      if(d.keep.length) return {t:'De oorlog met ' + ezNm(e) + ' zit vast. Sluit vrede: jij krijgt ' + ezGb(d.keep.length) + '.', b:'Sluit vrede', a:'deal:keep:' + e};
      if(d.white) return {t:'De oorlog met ' + ezNm(e) + ' zit al lang vast. Overweeg vrede.', b:'Sluit vrede', a:'deal:white:' + e};
    }
    { const zd = zeeDicht()[0]; if(zd){ const k = schipKies(vlootNu(n.q)), bezig = n.q.some(q => SHIPC[q.k]), t = 'Je troepen kunnen nog niet landen in ' + ezNm(zd) + ': hun vloot is sterker.';
      return bezig || ezCanBuild(k) ? wait(t + (bezig ? ' Er is een schip in aanbouw.' : '')) : {t:t + ' Bouw schepen.', b:'Bouw een schip', a:'build:' + k}; } }
    const us = UBY[me] || []; let hp = 0; for(const u of us) hp += u.hp;
    if(us.length && hp / us.length < 55 && !busy && !ezCanBuild('inf')) return {t:'Je divisies zijn verzwakt. Bouw versterkingen.', b:'Bouw infanterie', a:'build:inf'};
    const ws = ezWarState(top);
    if(ws === 'win') return wait('Je bent aan de winnende hand.');
    if(ws === 'strong' && ep < 0.8 * ezPow(me)) return wait('Je leger is sterker dan dat van ' + ezNm(top) + '.');
    return wait('Je divisies vechten tegen ' + ezNm(byPow[0]) + '.');
  }
  if(z.atk && CN[z.atk]) return wait('De aanval wordt voorbereid. Over ' + ezDays(ezAtkLeft(z.atk)) + ' begint de aanval op ' + ezNm(z.atk) + '.');
  if(los) return los; if(D.go != null) return soldiers('Een coalitie valt over ' + ezDays(D.go) + ' aan: ' + wie + '.');   // anders: doorbouwen
  let thr = null; for(const [x] of D.los) if(!thr || armyPow(x) > armyPow(thr)) thr = x;
  if(thr) return busy || ezCanBuild('inf') ? wait(ezNm(thr) + ' bereidt een aanval op je voor. Je divisies staan aan de grens.') : {t:ezNm(thr) + ' bereidt een aanval op je voor. Versterk je leger.', b:'Bouw infanterie', a:'build:inf'};
  if(n.ws < 30) return wait('De oorlogssteun is laag. Wacht met een nieuwe aanval.');
  if(hotCount(COAL_THR() * 0.7) >= 2 || maxAE().m >= COAL_THR() * 0.9) return wait('De spanning met andere landen is hoog. Een nieuwe aanval kan een coalitie tegen je uitlokken.');
  const nb = ezNbrs(); let best = null, br = 99, big = null;
  for(const c of nb){
    if(ezCanAtk(c)) continue;
    const r = ezFoe(c)[0];
    if(r < br){ br = r; best = c; }
    if(r >= 1.15 && (!big || armyPow(c) > armyPow(big))){ const o = ezFriendOpt(c); if(o.k && !o.wait) big = c; }
  }
  if(best && br < 0.7 && ezDivs() > 0) return {t:ezNm(best) + ' is zwakker dan jij. Een aanval is kansrijk.', b:'Val aan', a:'atk:' + best};
  if(big){ const o = ezFriendOpt(big); return o.k === 'imp' ? {t:ezNm(big) + ' is sterker dan jij. Verbeter de relatie om een aanval te voorkomen.', b:'Verbeter relatie', a:'fr:' + big} : {t:ezNm(big) + ' is sterker dan jij. Een niet-aanvalsverdrag dekt die grens af.', b:'Sluit verdrag', a:'fr:' + big}; }
  if(ezDivs() < 0.6 * armyCap(me) && !ezCanBuild('inf')) return busy ? wait('Je leger groeit. Er zijn divisies in aanbouw.') : {t:'Je leger is klein. Bouw infanterie.', b:'Bouw infanterie', a:'build:inf'};
  if(!n.q.some(q => q.k === 'fab') && !ezCanBuild('fab')) return {t:'Een extra fabriek verhoogt je productie.', b:'Bouw een fabriek', a:'build:fab'};
  return wait(best ? 'Je buren zijn nu te sterk voor een aanval. De opbouw gaat door.' : 'Geen bijzonderheden. De opbouw gaat door.');
}

/* ---- de korte uitleg bij het eerste spel: de adviseur wijst aan waar je moet tikken ---- */
function ezTutStart(){ UI.ezTut = 1; UI.ezFold = false; UI.ezSheet = null; if(G && !cardBlock()) G.paused = true; if(!EZ.loop){ EZ.loop = true; requestAnimationFrame(ezRingLoop); } }
function ezTutOff(){ UI.ezTut = 0; EZ.ring.hidden = true; }
function ezTutEnd(done){ ezTutOff(); SET.ezTut = 1; saveSettings(); if(done) ezMsg('Uitleg afgerond. Hier verschijnt advies zodra er iets te beslissen valt.', 'good'); }
function ezTutStep(){   // gaat vanzelf verder zodra je het gevraagde gedaan hebt
  let t = UI.ezTut; if(!t) return;
  const me = G.player;
  if(t <= 3 && !G.paused) t = 4;
  if(t === 4 && UI.ezSheet === 'atk') t = 5;
  if(t === 5 && UI.ezSheet !== 'atk') t = 4;
  if(t >= 4 && (ezG().atk || enemiesOf(me).length)){ ezTutEnd(true); return; }
  if(t >= 4 && !ezNbrs().some(c => !ezCanAtk(c))){ ezTutEnd(false); return; }
  UI.ezTut = t;
}
function ezTutSay(){
  const t = UI.ezTut, me = G.player;
  return t === 1 ? {t:'Dit is je land: <b>' + ezNm(me) + '</b>.', b:'Verder', a:'tut:next'}
    : t === 2 ? {t:'Doel: breid je land uit tot <b>' + ezGoal() + '%</b> van ' + ezMapNm() + '.', b:'Verder', a:'tut:next'}
    : t === 3 ? {t:'Druk op <b>Start</b> om de tijd te laten lopen.'}
    : t === 4 ? {t:'Open <b>Aanvallen</b> en kies een buurland.'}
    : {t:'Kies een land met een <b>groene</b> stip en kies <b>Val aan</b>.'};
}
// de aanwijzer: een pulserende ring om het echte bedieningselement (of om je land op de kaart)
function ezRingAt(){
  const r = EZ.ring, t = UI.ezTut;
  if(!t || !SET.easy || !G || G.over || cardBlock() || UI.sheet || hudMode() !== 'game'){ r.hidden = true; return; }
  let x, y, w, h, dot = false;
  if(t === 1){
    const a = P[CN[G.player].cap].a, s = toScreen(a[0], a[1]), sr = stage.getBoundingClientRect(), d = Math.max(64, 5 * REM);
    x = s[0] + sr.left - d / 2; y = s[1] + sr.top - d / 2; w = h = d; dot = true;
  } else {
    const el = t === 2 ? EZ.top.querySelector('.ez-goal') : t === 3 ? EZ.top.querySelector('[data-eza="play"]') : t === 4 ? EZ.nav.querySelector('[data-eza="sheet:atk"]') : (EZ.sheet.querySelector('.ez-land.g [data-eza^="atk:"]') || EZ.sheet.querySelector('[data-eza^="atk:"]'));
    if(!el){ r.hidden = true; return; }
    const b = el.getBoundingClientRect(), pad = 0.35 * REM;
    if(!b.width || b.bottom < 0 || b.top > innerHeight){ r.hidden = true; return; }
    x = b.left - pad; y = b.top - pad; w = b.width + 2 * pad; h = b.height + 2 * pad;
  }
  const st = 'left:' + Math.round(x) + 'px;top:' + Math.round(y) + 'px;width:' + Math.round(w) + 'px;height:' + Math.round(h) + 'px';
  if(EZ.ringS !== st){ EZ.ringS = st; r.style.cssText = st; }
  r.className = (dot ? 'dot' : '') + (y + h / 2 < innerHeight * 0.3 ? ' low' : '');
  r.hidden = false;
}
function ezRingLoop(){ if(UI.ezTut && SET.easy && G){ ezRingAt(); requestAnimationFrame(ezRingLoop); } else { EZ.loop = false; EZ.ring.hidden = true; } }

/* ---- tekenen: balk, knoppen, adviseur en bladen (aangeroepen vanuit renderHud) ---- */
// alleen opnieuw opbouwen als er iets veranderd is en er niet net op gedrukt wordt; de focus blijft op dezelfde knop
function ezPut(el, k, h){
  if(EZ.sig[k] === h || drukt(el)) return;
  EZ.sig[k] = h;
  const act = document.activeElement, fa = act && el.contains(act) ? act.getAttribute('data-eza') : null, st = el.scrollTop;
  el.innerHTML = h; el.scrollTop = st;
  if(fa){ const nb = el.querySelector('[data-eza="' + fa + '"]'); if(nb) nb.focus({preventScroll:true}); }
}
function ezHud(mode){
  const b = document.body, on = !!(SET.easy && G);
  if(b.classList.contains('ez') !== on){ b.classList.toggle('ez', on); EZ.sig = {}; EZ.topH = 0; if(!on) b.style.removeProperty('--ez-top'); }
  if(!on || mode !== 'game'){
    EZ.top.hidden = EZ.nav.hidden = EZ.adv.hidden = EZ.sheet.hidden = EZ.ring.hidden = true;
    b.classList.remove('ez-sh', 'ez-co');
    if(on) ezEnd();
    return;
  }
  if(UI.intro){ UI.intro = 0; ezTutStart(); }   // "Snelstart" in het menu: hier de eigen uitleg
  if(UI.sel.size || UI.selAir.size) clearSel();
  const co = cardBlock() || !!UI.winShown;
  if(UI.sheet || co) UI.ezSheet = null;
  if(EZ.wasCo && !co && EZ.lastCard === 'treaty' && alive(G.player)) fitCountry(G.player);   // na een vrede: terug naar je eigen land
  EZ.wasCo = co; if(!co) EZ.lastCard = null;
  ezEnd();
  b.classList.toggle('ez-co', co); b.classList.toggle('ez-sh', !!UI.ezSheet);
  EZ.top.hidden = false; ezTopR();
  EZ.nav.hidden = co; EZ.adv.hidden = co || !!UI.sheet; EZ.sheet.hidden = co || !UI.ezSheet;
  if(!co){
    ezTutStep();
    ezPut(EZ.nav, 'nav', [['atk', 'war', 'zwaard', 'Aanvallen'], ['fr', '', 'vrede', 'Diplomatie'], ['build', 'gold', 'hamer', 'Productie'], ['help', 'ghost', 'vraag', 'Uitleg']].map(([k, cls, icon, l]) => '<button type="button" class="kbtn big ' + cls + (UI.ezSheet === k ? ' on' : '') + '" data-eza="sheet:' + k + '" aria-pressed="' + (UI.ezSheet === k) + '">' + ezIc(icon) + '<span>' + l + '</span></button>').join(''));
    ezAdvR();
    if(UI.ezSheet) ezPut(EZ.sheet, 'sheet', ezSheetH());
  }
  const th = EZ.top.offsetTop + EZ.top.offsetHeight;
  if(th && Math.abs(th - EZ.topH) > 1){ EZ.topH = th; b.style.setProperty('--ez-top', th + 'px'); }
  ezRingAt();
}
// de eindkaart (gewonnen of verslagen) in gewone taal; de knoppen zijn die van de gewone eindkaart
function ezEnd(){
  const el = $('endcard');
  if(!(G.over || (G.won && UI.winShown))){ EZ.endS = ''; return; }
  renderEnd(); if(el.hidden) return;
  const win = G.won && !G.over, sc = score(), rk = rankOf(sc);
  const medal = rk === 'Goud' ? ' Gouden medaille.' : rk === 'Zilver' ? ' Zilveren medaille.' : rk === 'Brons' ? ' Bronzen medaille.' : '';
  const h = '<div class="ez-end">' + (win ? ezIc('ster', 'ez-endi') : '<span class="ez-endg">' + EZ_GEN + '</span>') + '<b class="ez-ct">' + (win ? (G.total ? 'Totale overwinning' : 'Overwinning') : 'Je land is verslagen.') + '</b>'
    + '<p class="ez-cp">' + (win ? (G.total ? 'Heel ' + ezMapNm() + ' is van jou, op dag ' + G.total + '.' : 'Je hebt <b>' + ezShare() + '%</b> van ' + ezMapNm() + '.') : 'Je vijanden waren te sterk.') + '</p>'
    + '<p class="ez-cp">Je score: <b>' + sc + '</b> punten.' + medal + '</p><div class="ez-cb">'
    + (win ? '<button type="button" class="kbtn go big wide" data-e="cont">' + (G.total ? 'Bekijk je rijk' : 'Speel verder') + '</button><button type="button" class="kbtn gold big wide" data-e="cmd" title="Hetzelfde land, maar nu maak jij de plannen voor je legers">' + ezIc('zwaard') + '<span>Volgende stap: Commandant</span></button><button type="button" class="kbtn big wide" data-e="new">Nieuw spel</button>'
      : '<button type="button" class="kbtn go big wide" data-e="again">Opnieuw met ' + ezNm(G.player) + '</button><button type="button" class="kbtn big wide" data-e="new">Kies een ander land</button>')
    + '<button type="button" class="kbtn ghost wide" data-e="menu">Hoofdmenu</button></div></div>';
  if(EZ.endS !== h || !el.querySelector('.ez-end')){ EZ.endS = h; el.innerHTML = h; }
}
function ezTopR(){
  const me = G.player, n = nat(me), T = EZ.top;
  if(!T.firstChild) T.innerHTML = '<div class="ez-me"></div><div class="ez-goal"></div><div class="ez-stats"></div><div class="ez-date"></div><div class="ez-clock"></div><button class="kbtn ghost ez-menu" data-eza="menu" type="button" aria-label="Menu">' + ezIc('menu') + '<span>Menu</span></button><div class="ez-warn"></div>';
  const ch = T.children, sh = owned(me).length / PIDS.length, pc = pct(sh / winShare()), run = !G.paused;
  ezPut(ch[0], 'me', ezFlag(me) + '<b>' + ezNm(me) + '</b>');
  ezPut(ch[1], 'goal', '<div class="ez-goalbar" role="progressbar" aria-label="Hoe dicht je bij de overwinning bent" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pc + '"><i style="width:' + pc + '%"></i></div>'
    + '<span class="ez-goaltxt">' + (G.total ? 'Totale overwinning: heel ' + ezMapNm() + ' is van jou' : G.won ? 'Gewonnen. Je kunt doorspelen.' : '<b>' + ezShare() + '%</b> van ' + ezMapNm() + ' · doel <b>' + ezGoal() + '%</b>') + '</span>');
  const divs = ezDivs(), fabs = Math.round(slotTot(me)[0]), ships = Math.round(shipN(vlootNu()));
  ezPut(ch[2], 'stats', '<span class="ez-stat">' + ezIc('leger') + '<b>' + divs + '</b><small>' + (divs === 1 ? 'divisie' : 'divisies') + '</small></span><span class="ez-stat">' + ezIc('fab') + '<b>' + fabs + '</b><small>' + (fabs === 1 ? 'fabriek' : 'fabrieken') + '</small></span>'
    + (ships || navCoast(me).length ? '<button type="button" class="ez-stat ez-vst' + (UI.ezSheet === 'vloot' ? ' on' : '') + '" data-eza="sheet:vloot" title="Je vloot: waar ligt hij, en hoe sterk is hij?" aria-label="Vloot: ' + ships + (ships === 1 ? ' schip' : ' schepen') + '">' + ezIc('vloot') + '<b>' + ships + '</b><small>' + (ships === 1 ? 'schip' : 'schepen') + '</small></button>' : ''));
  ezPut(ch[3], 'date', '<b>Dag ' + Math.floor(G.day) + '</b><small>jaar ' + (Math.floor(G.day / 365) + 1) + '</small>');
  ezPut(ch[4], 'clock', '<button type="button" class="kbtn big ez-play ' + (run ? 'gold' : 'go ez-blink') + '" data-eza="play" aria-label="' + (run ? 'Pauze: zet de tijd stil' : 'Start: laat de tijd lopen') + '">' + ezIc(run ? 'pauze' : 'speel') + '<span>' + (run ? 'Pauze' : 'Start') + '</span></button>'
    + '<span class="ez-spds" role="group" aria-label="Snelheid">' + [1, 2, 3, 4].map(v => '<button type="button" class="kbtn ez-spd ' + (G.speed === v ? 'gold' : 'ghost') + '" data-eza="spd:' + v + '" aria-pressed="' + (G.speed === v) + '" title="Snelheid ' + v + ' (toets ' + v + ')" aria-label="Snelheid ' + v + '">' + v + '×</button>').join('') + '</span>'
    + '<button type="button" class="kbtn ghost ez-gbtn" data-eza="gen" title="Generaal: ' + EZ_HOUD[genCfg().mode || 'bal'][1] + '. Tik om te wisselen (aanval, evenwicht, verdediging)." aria-label="Houding van de generaal: ' + EZ_HOUD[genCfg().mode || 'bal'][0] + '">' + ezIc(EZ_HOUD[genCfg().mode || 'bal'][2]) + '<span>' + EZ_HOUD[genCfg().mode || 'bal'][0] + '</span></button>');
  // waarschuwingen in gewone taal: je oorlogen, een geplande aanval en wat er echt misgaat
  const z = ezG(), w = [], ens = enemiesOf(me);
  for(const e of ens.slice(0, 3)) w.push('<button type="button" class="ez-pill war" data-eza="land:' + e + '" title="Oorlog met ' + ezNm(e) + ': ' + ezWarTxt(e) + '">' + ezIc('zwaard') + ezFlag(e) + '<span class="ezx-pnm">' + ezNm(e) + '</span><span class="ezx-pbar"><i style="width:' + pct(meterOf(e)) + '%"></i></span></button>');
  if(ens.length > 3) w.push('<span class="ez-pill war">en nog ' + (ens.length - 3) + '</span>');
  if(!ens.length && z.atk && CN[z.atk]) w.push('<button type="button" class="ez-pill gold" data-eza="land:' + z.atk + '">' + ezIc('zwaard') + ezFlag(z.atk) + '<span>' + ezAtkLeft(z.atk) + ' d</span></button>');
  if(ens.length && meterOf(me) >= 0.5) w.push('<span class="ez-pill war">' + ezIc('agr') + '<span>Verliezend</span></span>');
  if(n.ws < 25) w.push('<span class="ez-pill war">' + ezIc('agr') + '<span>Steun ' + Math.round(n.ws) + '%</span></span>');
  const D = dreiging();   // de coalitie tegen jou (met aftelling zodra ze een dag gekozen hebben) en landen die alleen een aanval voorbereiden
  if(D.l.length) w.push('<button type="button" class="ez-pill war" data-eza="land:' + (vbZwak(D.l) || D.l)[0] + '" title="' + esc(vbTip(D)) + '" aria-label="' + esc(vbTip(D)) + '">' + ezIc('verbond') + D.l.slice(0, 5).map(x => ezFlag(x)).join('') + (D.l.length > 5 ? '<span>+' + (D.l.length - 5) + '</span>' : '') + (D.go != null ? '<span>' + D.go + ' d</span>' : '') + '</button>');
  for(const [x, d] of D.los.slice(0, 2)){ const t = cname(x) + ' bereidt een aanval op je voor' + (d ? ': nog ' + ezDays(d) : ''); w.push('<button type="button" class="ez-pill war" data-eza="land:' + x + '" title="' + esc(t) + '" aria-label="' + esc(t) + '">' + ezIc('agr') + ezFlag(x) + '<span>' + (d ? d + ' d' : 'dreigt') + '</span></button>'); }
  if(!D.l.length && hotCount(COAL_THR() * 0.7) >= 2) w.push('<span class="ez-pill war">' + ezIc('verbond') + '<span>Coalitie dreigt</span></span>');
  ezPut(ch[6], 'warn', w.join('')); ch[6].hidden = !w.length;
  document.body.classList.toggle('ez-warned', w.length > 0);   // meldingen schuiven dan onder de rij met waarschuwingen
}
function ezAdvR(){
  const tut = !!UI.ezTut;
  let a;
  if(tut) a = ezTutSay();
  else {
    const n = nat(G.player), z = ezG(), k = [Math.floor(G.day), G.paused, G.speed, WARV, DIPV, CTRLV, z.atk, n.q.length, n.q[0] && n.q[0].k, Math.floor(n.cp), Math.floor(n.ws)].join('|');
    if(EZ.advK !== k || EZ.advG !== G){ EZ.advK = k; EZ.advG = G; EZ.advV = ezAdvice(); }
    a = EZ.advV;
  }
  const fold = UI.ezFold && !tut;
  ezPut(EZ.adv, 'adv', '<button type="button" class="ez-gen" data-eza="fold" aria-expanded="' + !fold + '" aria-label="Advies. Tik om het te ' + (fold ? 'tonen' : 'verbergen') + '">' + EZ_GEN + '</button>'
    + (fold ? '' : '<div class="ez-bub"><span class="ez-bt">' + ezDot(a.t) + '</span>' + (a.b || tut ? '<span class="ez-bb">' + (a.b ? '<button type="button" class="kbtn go" data-eza="' + a.a + '" data-ezadv="1">' + a.b + '</button>' : '') + (tut ? '<button type="button" class="ez-skip" data-eza="tut:skip">Uitleg overslaan</button>' : '') + '</span>' : '') + '</div>'));
}

/* ---- de bladen: Aanvallen, Vrienden, Bouwen, Hulp en het kaartje van één land ---- */
/* ---- iconen in plaats van zinnen: sterktemeter, statustekens en een rij iconknoppen per land (alles wat de volledige stand ook kan) ---- */
function ezxStr(c){   // vijf streepjes: hoe sterk land c is tegenover jou
  const [r, g, vl] = ezFoe(c), L = ezLight(r), n = r < 0.4 ? 1 : r < 0.7 ? 2 : r < 1.15 ? 3 : r < 1.7 ? 4 : 5;
  const t = 'Sterkte: ' + NF.format(r) + '× jouw leger (' + L[1] + ')' + (g ? ', met de garantie van ' + cname(g) + ' meegerekend' : '') + (vl.length ? ', met de coalitie (' + bondNm(vl) + ') meegerekend' : '');
  return '<span class="ezx-str ' + L[0] + '" title="' + esc(t) + '" aria-label="' + esc(t) + '">' + [1, 2, 3, 4, 5].map(i => '<i' + (i <= n ? ' class="on"' : '') + '></i>').join('') + '</span>';
}
function ezxRel(c){   // vijf puntjes: de relatie
  const v = relOf(c).v, n = v >= 40 ? 5 : v >= 15 ? 4 : v > -15 ? 3 : v > -40 ? 2 : 1, t = 'Relatie ' + sgn(v) + ' (' + relWord(v) + ')';
  return '<span class="ezx-rel r' + n + '" title="' + esc(t) + '" aria-label="' + esc(t) + '">' + [1, 2, 3, 4, 5].map(i => '<i' + (i <= n ? ' class="on"' : '') + '></i>').join('') + '</span>';
}
function ezxTags(c){   // kleine tekens: oorlog, bondgenoot, verdrag, doorgang, garantie, dreiging
  const me = G.player, T = [], tag = (icon, cls, t) => T.push('<span class="ezx-tag ' + cls + '" title="' + esc(t) + '" aria-label="' + esc(t) + '">' + ezIc(icon) + '</span>');
  if(atWar(me, c)) tag('zwaard', 'war', 'In oorlog: ' + ezWarTxt(c));
  if(isAlly(c)) tag('schild', 'ok', 'Bondgenoot');
  else if(hasPact(c)) tag('vrede', 'ok', 'Niet-aanvalsverdrag, nog ' + (G.pact[c] - G.day) + ' d');
  if(hasAccess(c)) tag('prov', 'ok', 'Doorgangsrecht');
  const g = G.prot && G.prot[c]; if(g && CN[g] && alive(g) && g !== me) tag('schild', 'warn', 'Gegarandeerd door ' + cname(g) + ': een aanval betekent ook oorlog met ' + cname(g));
  const vb = bondVan(c); if(vb && vb.t === me && !atWar(me, c)) tag('verbond', 'war', bondTeken(c)[2]);
  else if(G.aiJust && G.aiJust[c] != null && !atWar(me, c)) tag('agr', 'war', cname(c) + ' bereidt een aanval op jou voor' + (G.aiJust[c] > G.day ? ' (nog ' + ezDays(Math.ceil(G.aiJust[c] - G.day)) + ')' : ''));
  if(!atWar(me, c) && ezReach(c) && ezFoe(c)[3]) tag('vloot', 'warn', 'Alleen over zee te bereiken, en hun vloot is sterker: bouw eerst schepen'); else if(atWar(me, c) && zeeDicht().includes(c)) tag('vloot', 'war', 'Landen kan nog niet: hun vloot is sterker. Bouw schepen');
  if(ezG().atk === c) tag('tijd', 'warn', 'Aanval in voorbereiding: begint over ' + ezAtkLeft(c) + ' d');
  else if(genCfg().prep === c && !atWar(me, c)) tag('gen', 'warn', 'Je leger staat klaar aan deze grens');
  return T.join('');
}
// één iconknop: icoon + één woord; uitleg en (als het niet kan) de reden in de tooltip
function ezxB(attr, icon, word, tip, dis, cls){
  return '<button type="button" class="ezx-b' + (cls ? ' ' + cls : '') + '" ' + attr + (dis ? ' aria-disabled="true"' : '') + ' title="' + esc(tip) + '" aria-label="' + esc(word + ': ' + tip) + '">' + ezIc(icon) + '<span>' + word + '</span></button>';
}
function ezxActs(c){
  const me = G.player, n = nat(me), z = ezG(), B = [], dip = (k, icon, word, okTip, kind, e) => {
    const ev = dipEval(kind, c, e), cost = DCP[kind] || 0, low = n.cp < cost;
    B.push(ezxB('data-dip="' + k + ':' + c + (e ? ':' + e : '') + '"', icon, word, ev.ok ? (low ? 'Te weinig bevelpunten (' + cost + ' nodig, je hebt ' + Math.floor(n.cp) + ')' : okTip + (cost ? ' · ' + cost + ' bevelpunten' : '')) : evWhy(ev), !ev.ok || low, ev.ok && !low ? 'ok' : ''));
  };
  if(atWar(me, c)){
    const d = dealInfo(c);
    B.push(ezxB('data-eza="deal:keep:' + c + '"', 'vrede', 'Vrede', d.keep.length ? 'Vrede: jij houdt ' + ezGb(d.keep.length) : c + ' wil nu geen vrede waarbij jij land houdt', !d.keep.length, d.keep.length ? 'ok' : ''));
    B.push(ezxB('data-eza="deal:white:' + c + '"', 'wit', 'Wit', d.white ? 'Witte vrede: grenzen als voor de oorlog' : 'Witte vrede kan nu niet', !d.white));
    B.push(ezxB('data-eza="deal:give:' + c + '"', 'vlag', 'Opgeven', d.give.length ? 'Geef op: jij staat ' + ezGb(d.give.length) + ' af' : 'Opgeven kan nu niet', !d.give.length, 'war'));
    for(const a in G.ally || {}) if(isAlly(a) && alive(a) && !atWar(a, c)){ const ev = dipEval('call', a, c); B.push(ezxB('data-dip="call:' + a + ':' + c + '"', 'zwaard', 'Te wapen', ev.ok ? 'Roep ' + cname(a) + ' te wapen tegen ' + cname(c) + ' · ' + DCP.call + ' bevelpunten' : cname(a) + ': ' + evWhy(ev), !ev.ok || n.cp < DCP.call)); break; }
    return B.join('');
  }
  const why = ezCanAtk(c);
  if(z.atk === c) B.push(ezxB('data-eza="stop:' + c + '"', 'stop', 'Stop', 'Breek de voorbereide aanval af', false));
  else B.push(ezxB('data-eza="atk:' + c + '"', 'zwaard', 'Val aan', why || 'Oorlogsdoel maken, leger naar de grens en daarna de oorlog verklaren', !!why, why ? '' : 'war'));
  const prep = genCfg().prep === c;
  B.push(ezxB('data-eza="prep:' + c + '"', 'gen', prep ? 'Klaar' : 'Opmars', prep ? 'Je leger staat klaar aan deze grens. Tik om te stoppen.' : 'Zet je leger klaar aan de grens zonder aan te vallen', false, prep ? 'on' : ''));
  if(!isAlly(c)){
    if(!hasPact(c)) dip('pact', 'vrede', 'Verdrag', 'Niet-aanvalsverdrag: twee jaar geen oorlog', 'pact');
    dip('ally', 'schild', 'Bondgenoot', 'Bondgenootschap: jullie vechten mee in elkaars oorlogen; doorgang inbegrepen', 'ally');
    if(!hasAccess(c)) dip('access', 'prov', 'Doorgang', 'Doorgangsrecht: je divisies mogen door hun land', 'access');
  }
  { const cf = k => UI.confirm === k + ':' + c, X = (k, word, tip) => B.push(ezxB('data-dip="' + k + ':' + c + '"', 'wit', cf(k) ? 'Zeker?' : word, cf(k) ? 'Tik nog een keer om op te zeggen' : tip, false, cf(k) ? 'war on' : ''));
    if(isAlly(c)) X('allyx', 'Opzeggen', 'Bondgenootschap opzeggen: relatie −25, daarna 90 dagen een niet-aanvalsverdrag');
    else if(hasPact(c)){ const left = G.pact[c] - G.day; if(left > 60) X('pactx', 'Opzeggen', 'Niet-aanvalsverdrag opzeggen: vervalt na 60 dagen, relatie −15'); else B.push(ezxB('data-dip="pactx:' + c + '"', 'wit', 'Loopt af', 'Het verdrag loopt over ' + left + ' d vanzelf af', true)); }
    if(hasAccess(c) && !isAlly(c)) X('accessx', 'Doorgang×', 'Doorgang opzeggen: je divisies keren terug, relatie −5'); }
  { const cdl = (G.dipCd['imp:' + c] || 0) - G.day, cap = ((G.relM[c] || {}).verb || 0) >= 40;
    B.push(ezxB('data-dip="imp:' + c + '"', 'steun', 'Relatie', cdl > 0 ? 'Gezanten onderweg, weer over ' + cdl + ' d' : cap ? 'Gezanten kunnen niet meer doen' : 'Relatie verbeteren: +12 · ' + DCP.imp + ' bevelpunten', cdl > 0 || cap || n.cp < DCP.imp)); }
  { const ev = dipEval('ask', c); B.push(ezxB('data-dip="ask:' + c + '"', 'fab', 'Steun', ev.ok ? 'Vraag steun: 10% van hun productie, 90 dagen' : evWhy(ev), !ev.ok)); }
  const can = dipCanAid(c), cur = G.lend.find(l => l.from === me && l.to === c);
  B.push(ezxB('data-dip="lend:' + c + ':' + (cur ? 0 : 20) + '"', 'fab', cur ? 'Stop hulp' : 'Lend-lease', cur ? 'Stop de lend-lease aan ' + cname(c) : can ? 'Lend-lease: 20% van je productie, 90 dagen' : 'Alleen aan bondgenoten en aan wie tegen jouw vijand vecht', !cur && !can, cur ? 'on' : ''));
  return B.join('');
}
// houding van de generaal: [kort woord, uitleg, icoon]
const EZ_HOUD = {att:['Aanval', 'valt eerder en vaker aan, ook met kleinere overmacht', 'zwaard'], bal:['Evenwicht', 'valt aan waar het kan en houdt genoeg achter de hand', 'gen'], def:['Verdediging', 'houdt eigen land vast en valt alleen bij grote overmacht aan', 'schild']};
function ezAtkRow(c){
  const me = G.player, z = ezG();
  let sub, btn = '', cls = '';
  if(atWar(me, c)){ sub = '<span class="ez-light r"><i></i>Oorlog: ' + ezWarTxt(c) + '</span>'; btn = '<button type="button" class="kbtn ghost" data-eza="land:' + c + '" title="Vrede, steun en de stand van de oorlog">' + ezIc('vrede') + 'Vrede</button>'; }
  else {
    const why = ezCanAtk(c), [r, g, vl] = ezFoe(c), L = ezLight(r);
    cls = ' ' + L[0];
    sub = '<span class="ez-light ' + L[0] + '"><i></i>' + L[1] + '</span>' + (g ? '<small>Let op: ' + ezNm(g) + ' garandeert dit land.</small>' : '') + (vl.length ? '<small>Let op: ' + esc(bondNm(vl)) + (vl.length > 1 ? ' helpen' : ' helpt') + ' mee.</small>' : '');
    if(z.atk === c) btn = '<button type="button" class="kbtn ghost" data-eza="stop:' + c + '" title="Breek de voorbereide aanval af">' + ezIc('tijd') + ezAtkLeft(c) + ' d</button>';
    else if(why){ btn = '<button type="button" class="kbtn ghost" aria-disabled="true" data-eza="land:' + c + '" title="' + esc(why) + '">' + ezIc('stop') + '<span class="ezx-hide">' + esc(why) + '</span></button>'; cls = ''; }
    else btn = '<button type="button" class="kbtn war" data-eza="atk:' + c + '" title="Oorlogsdoel maken, leger naar de grens en daarna de oorlog verklaren">' + ezIc('zwaard') + 'Val aan</button>';
  }
  return '<div class="ez-land ezx-row' + cls + '">' + ezFlag(c, 1) + '<button type="button" class="ezx-nm" data-eza="land:' + c + '" title="Alle mogelijkheden met ' + ezNm(c) + '">' + ezNm(c) + '</button>' + (atWar(me, c) ? '' : ezxStr(c)) + '<span class="ezx-tags">' + ezxTags(c) + '</span>' + btn + '</div>';
}
function ezRel(c){   // [gezichtje, zin] over hoe land c over jou denkt
  const st = dipState(c), rel = relOf(c).v;
  return st === 'war' ? [4, 'In oorlog.'] : st === 'ally' ? [3, 'Bondgenoot.'] : st === 'pact' ? [2, 'Niet-aanvalsverdrag.']
    : rel >= 15 ? [2, 'Goede relatie.'] : rel > -15 ? [1, 'Neutrale relatie.'] : (G.ae[c] || 0) >= 15 ? [0, 'Voelt zich bedreigd.'] : [0, 'Slechte relatie.'];
}
function ezFrBtn(c){
  const me = G.player;
  if(atWar(me, c)) return '';
  if(isAlly(c)) return enemiesOf(me).length && ezHelpFind(c) ? '<button type="button" class="kbtn go" data-eza="help:' + c + '" title="Vraag je bondgenoot om steun in de oorlog">' + ezIc('zwaard') + 'Steun</button>' : '';
  const o = ezFriendOpt(c);
  if(!o.k) return '';
  const lab = o.k === 'ally' ? 'Bondgenoot' : o.k === 'pact' ? 'Verdrag' : 'Relatie', icon = o.k === 'ally' ? 'schild' : o.k === 'pact' ? 'vrede' : 'steun';
  const tip = o.k === 'ally' ? 'Sluit een bondgenootschap' : o.k === 'pact' ? 'Sluit een niet-aanvalsverdrag' : 'Verbeter de relatie';
  return o.wait ? '<button type="button" class="kbtn ghost ez-wait" data-eza="fr:' + c + '" title="' + tip + ': kan over ' + ezDays(o.wait) + '"><span>' + ezIc('tijd') + o.wait + ' d</span></button>' : '<button type="button" class="kbtn go" data-eza="fr:' + c + '" title="' + tip + '">' + ezIc(icon) + lab + '</button>';
}
function ezFrRow(c){
  const [f, t] = ezRel(c), btn = atWar(G.player, c) ? '<button type="button" class="kbtn ghost" data-eza="land:' + c + '">Bekijk</button>' : ezFrBtn(c);
  return '<div class="ez-land ezx-row">' + ezFlag(c, 1) + '<button type="button" class="ezx-nm" data-eza="land:' + c + '" title="' + esc(t) + ' Tik voor alle mogelijkheden.">' + ezNm(c) + '</button>' + ezxRel(c) + '<span class="ezx-tags">' + ezxTags(c) + '</span>' + btn + '</div>';
}
function ezLandH(c){
  const me = G.player, z = ezG();
  if(c === me) return '<div class="ezx-acts">' + ezxB('data-eza="sheet:build"', 'hamer', 'Productie', 'Bestel divisies of fabrieken', false) + ezxB('data-eza="sheet:atk"', 'zwaard', 'Aanvallen', 'Kies een land om aan te vallen', false) + ezxB('data-eza="sheet:fr"', 'vrede', 'Diplomatie', 'Verdragen en bondgenoten', false) + '</div>';
  if(!alive(c)) return '<p class="ez-p">Dit land bestaat niet meer.</p>';
  let h = '<div class="ezx-head">' + (atWar(me, c) ? '' : ezxStr(c)) + ezxRel(c) + '<span class="ezx-tags">' + ezxTags(c) + '</span></div>';
  if(atWar(me, c)){
    const mE = meterOf(c), mM = meterOf(me);
    h += '<div class="ezx-war" title="Hoe ver ' + ezNm(c) + ' verslagen is (links) en hoe ver jij verslagen bent (rechts)"><span>' + ezIc('vlag') + pct(mE) + '%</span><div class="ez-goalbar"><i style="width:' + pct(mE) + '%"></i></div><span class="warc">' + pct(mM) + '%</span></div>';
  }
  else h += kijkH(c);
  return h + '<div class="ezx-acts">' + ezxActs(c) + '</div>';
}
function ezSheetH(){
  const k = UI.ezSheet, me = G.player, n = nat(me);
  const head = (icon, t) => '<div class="ez-sh">' + icon + '<b>' + t + '</b><button type="button" class="ez-x" data-eza="close" aria-label="Sluiten">' + ezIc('kruis') + '</button></div>';
  const tip = t => '<div class="ez-tip">' + EZ_GEN + '<span>' + t + '</span></div>';
  if(k === 'atk'){
    const ens = enemiesOf(me), nb = ezNbrs().filter(c => !atWar(me, c)).sort((a, b) => (ezCanAtk(a) ? 1 : 0) - (ezCanAtk(b) ? 1 : 0) || ezFoe(a)[0] - ezFoe(b)[0]);
    const hd = '<div class="ezx-houd" role="group" aria-label="Houding van de generaal"><span>Generaal</span>' + ['att', 'bal', 'def'].map(m => '<button type="button" class="ez-seg' + ((genCfg().mode || 'bal') === m ? ' on' : '') + '" data-eza="gen:' + m + '" title="' + EZ_HOUD[m][1] + '">' + ezIc(EZ_HOUD[m][2]) + EZ_HOUD[m][0] + '</button>').join('') + '</div>';
    return head(ezIc('zwaard'), 'Aanvallen') + hd + tip(UI.ezTut === 5 ? ezTutSay().t : ens.length ? 'Je bent al in oorlog. Rond die eerst af.' : 'Streepjes: hun sterkte tegenover jou. Tik op een land voor alle mogelijkheden.')
      + '<div class="ez-list">' + ens.map(ezAtkRow).join('') + nb.map(ezAtkRow).join('') + (!ens.length && !nb.length ? '<p class="ez-p">Er is nu geen land binnen bereik.</p>' : '') + '</div>';
  }
  if(k === 'fr'){
    const s = new Set(ezNbrs()); for(const c in G.ally || {}) s.add(c); for(const c in G.pact || {}) if(hasPact(c)) s.add(c); for(const c of enemiesOf(me)) s.add(c);
    const rank = c => { const st = dipState(c); return st === 'ally' ? 0 : st === 'pact' ? 1 : st === 'war' ? 3 : 2; };
    const list = [...s].filter(c => CN[c] && alive(c) && c !== me).sort((a, b) => rank(a) - rank(b) || relOf(b).v - relOf(a).v);
    return head(ezIc('vrede'), 'Diplomatie') + tip('Tik op een land voor alle mogelijkheden.')
      + '<div class="ez-list">' + (list.length ? list.map(ezFrRow).join('') : '<p class="ez-p">Er zijn nu geen landen in de buurt.</p>') + '</div>';
  }
  if(k === 'build'){
    const tiles = EZB.map(([key, nm, txt]) => { const why = ezCanBuild(key);
      return '<button type="button" class="ez-tile' + (why ? ' off' : '') + '" data-eza="build:' + key + '" aria-disabled="' + !!why + '" title="' + esc(why || txt) + '">' + ezIc(key) + '<b>' + nm + '</b><small>' + (why ? '<span>' + esc(why) + '</span>' : ezIc('tijd') + ezBuildDays(key) + ' d') + '</small></button>'; }).join('');
    let acc = 0;
    const q = n.q.slice(0, 4).map(it => { acc += itemCost(me, it.k) - it.p; const kd = ezQKind(it.k); return '<span class="ez-qi">' + ezIc(kd === 'tech' ? 'tech' : kd) + '<span>' + (EZQN[kd] || 'Bestelling') + '<small>' + (it.wait ? 'wacht' : 'nog ' + ezDays(Math.max(1, Math.ceil(acc / Math.max(0.1, n.ppd))))) + '</small></span></span>'; }).join('');
    const sn = Math.round(shipN(vlootNu())), schip = navCoast(me).length ? '<button type="button" class="ez-tile" data-eza="sheet:vloot" title="Kies zelf een schip">' + ezIc('vloot') + '<b>Schepen</b><small>je hebt er ' + sn + '</small></button>' : '';
    return head(ezIc('hamer'), 'Productie') + tip('Extra bestelling; de rest loopt automatisch.') + '<div class="ez-tiles">' + tiles + schip + '</div>'
      + '<div class="ez-q"><b>Nu in de maak</b>' + (q || '<span class="ez-qi"><span>Nog niets</span></span>') + '</div>';
  }
  if(k === 'vloot') return head(ezIc('vloot'), 'Vloot') + ezVlootH(tip);
  if(k === 'help'){
    const row = (icon, t, x) => '<div class="ez-land">' + icon + '<div class="ez-lt"><b>' + t + '</b><span>' + x + '</span></div></div>';
    return head(ezIc('vraag'), 'Uitleg') + '<div class="ez-list">'
      + row(ezIc('ster'), 'Doel', 'Breid je land uit. Met ' + ezGoal() + '% van ' + ezMapNm() + ' heb je gewonnen. De balk bovenaan toont je voortgang.')
      + row(ezIc('speel'), 'De tijd', 'Start laat de tijd lopen, Pauze zet hem stil, Snel versnelt.')
      + row(ezIc('zwaard'), 'Aanvallen', 'Kies een buurland. Na de voorbereiding voert de generaal de aanval uit. Groen is zwakker dan jij, rood is sterker.')
      + row(ezIc('vrede'), 'Diplomatie', 'Een niet-aanvalsverdrag voorkomt een aanval. Een bondgenoot vecht mee als je in oorlog bent.')
      + row(ezIc('hamer'), 'Productie', 'Divisies en fabrieken worden automatisch gebouwd. Via Productie bestel je iets extra.')
      + row(ezIc('vloot'), 'Vloot', 'Je admiraal kiest zelf waar je schepen varen. Landen over zee kan alleen waar jouw vloot sterker is.')
      + row(ezIc('prov'), 'De kaart', 'Tik op een land voor de mogelijkheden. Sleep om de kaart te verschuiven.')
      + row('<span class="ez-minigen">' + EZ_GEN + '</span>', 'Je generaal', 'Toont steeds een aanbevolen zet. De knop voert die direct uit.')
      + '</div><div class="ez-acts"><button type="button" class="kbtn" data-eza="tut:again">Uitleg opnieuw</button><button type="button" class="kbtn ghost" data-eza="log">Logboek</button><button type="button" class="kbtn ghost" data-eza="home">Naar mijn land</button><button type="button" class="kbtn ghost" data-eza="menu">Menu</button></div>';
  }
  if(k.startsWith('land:')){ const c = k.slice(5); if(!CN[c]) return ''; return head(ezFlag(c, 1), ezNm(c)) + ezLandH(c); }
  return '';
}

// jouw vloot: waar ligt hij, wie is er de baas op zee, en een schip bijbestellen. De admiraal vaart zelf
function ezVlootH(tip){
  const me = G.player, Z = navZones(), en = enemiesOf(me), naam = id => esc(Z[id].nm.replace('Zee bij ', '')), T = ['bb', 'cr', 'dd', 'sub'], sl = G.navS || [0, 0]; if(!ZP) navCalc(); figInit();
  if(!navCoast(me).length) return tip('Je hebt geen kust. Verover land aan zee, dan kun je schepen bouwen.');
  const fl = G.fleets.map(f => '<button type="button" class="ez-land ez-vl" data-eza="zee:' + f.id + '" title="Toon op de kaart">' + figH(T.find(t => f.ships[t] >= 0.5) || 'dd') + '<span class="ez-lt"><b>' + esc(f.nm) + '</b><span>' + (f.zone != null && Z[f.zone] ? esc(Z[f.zone].nm) : 'In de haven') + '</span></span><span class="ez-vn">' + T.filter(t => f.ships[t] >= 0.5).map(t => '<i title="' + NSHIP[t][0] + '">' + ezIc(t) + Math.round(f.ships[t]) + '</i>').join('') + '</span></button>').join('');
  // in oorlog: per zee voor je kust wie er sterker is. In vrede: de vloten om je heen
  let h = ''; if(en.length){
    for(const z of Z){ const {A, X} = seaSides(z.id); if(X < 0.5 || !(ZP.zw[me] && ZP.zw[me].has(z.id)) && !G.fleets.some(f => f.zone === z.id)) continue; const s = A/(A + X);
      h += '<div class="ez-zee"><span>' + naam(z.id) + '</span><div class="ez-zb"><i style="width:' + pct(s) + '%"></i></div><b class="' + (s >= 0.5 ? 'g' : 'r') + '">' + (s >= 0.5 ? 'jij bent sterker' : 'vijand is sterker') + '</b></div>'; }
    if(Math.round(sl[0]) + Math.round(sl[1])) h += '<p class="ez-p">Gezonken: <b>' + Math.round(sl[1]) + '</b> van de vijand, <b>' + Math.round(sl[0]) + '</b> van jou.</p>';
  } else {
    const jij = shipPow(vlootNu()), L = [...new Set([...ezNbrs(), ...(ZP.zw[me] ? [...ZP.zw[me]] : []).flatMap(id => [...Z[id].ps].map(p => G.ctrl[p]))])].filter(c => c !== me && G.navy[c] && alive(c) && shipN(G.navy[c]) >= 1).sort((a, b) => shipPow(G.navy[b]) - shipPow(G.navy[a])).slice(0, 5), m = Math.max(jij, ...L.map(c => shipPow(G.navy[c])), 1);
    h = [me, ...L].sort((a, b) => (b === me ? jij : shipPow(G.navy[b])) - (a === me ? jij : shipPow(G.navy[a]))).map(c => { const s = c === me ? jij : shipPow(G.navy[c]), n = Math.round(c === me ? shipN(vlootNu()) : shipN(G.navy[c])); return '<div class="ez-zee' + (c === me ? ' ik' : '') + '"><span>' + ezFlag(c) + ezNm(c) + '</span><div class="ez-zb n"><i style="width:' + pct(s/m) + '%;background:' + colorOf(c) + '"></i></div><b>' + n + (n === 1 ? ' schip' : ' schepen') + '</b></div>'; }).join('');
  }
  const tl = EZV.map(([k, nm, txt]) => { const why = ezCanBuild(k); return '<button type="button" class="ez-tile' + (why ? ' off' : '') + '" data-eza="build:' + k + '" aria-disabled="' + !!why + '" title="' + esc(why || txt) + '">' + figH(k) + '<b>' + nm + '</b><small>' + (why ? '<span>' + esc(why) + '</span>' : ezIc('tijd') + ezBuildDays(k) + ' d') + '</small></button>'; }).join('');
  return tip(en.length ? 'Landen over zee kan alleen waar jij sterker bent.' : 'Je admiraal vaart zelf en bouwt de vloot langzaam op.') + (fl ? '<div class="ez-list">' + fl + '</div>' : '<p class="ez-p">Je hebt nog geen schepen.</p>') + (h ? '<b class="ez-vk">' + (en.length ? 'Wie is de baas op zee?' : 'Vloten om je heen') + '</b>' + h : '') + '<b class="ez-vk">Schip bijbouwen</b><div class="ez-tiles ez-vt">' + tl + '</div>';
}

/* ---- knoppen, kaart en toetsen ---- */
function ezAct(a){
  if(!G || G.over) return;
  const me = G.player, i = a.indexOf(':'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1);
  if(k === 'play') togglePause();
  else if(k === 'slow') G.speed = 1;
  else if(k === 'fast') G.speed = 2;
  else if(k === 'spd'){ G.speed = clamp(+v || 1, 1, 4); if(G.paused && !cardBlock()) G.paused = false; }
  else if(k === 'gen'){ const g = genCfg(), o = ['att', 'bal', 'def'], m = v && EZ_HOUD[v] ? v : o[(o.indexOf(g.mode || 'bal') + 1) % 3]; g.mode = m; ezMsg('Generaal: ' + EZ_HOUD[m][1] + '.', 'good'); }
  else if(k === 'go'){ G.speed = 2; if(!cardBlock()) G.paused = false; }
  else if(k === 'menu'){ UI.ezSheet = null; UI.sheet = UI.sheet === 'set' ? null : 'set'; }
  else if(k === 'log'){ UI.ezSheet = null; UI.sheet = 'log'; }
  else if(k === 'sheet'){ UI.sheet = null; UI.ezSheet = UI.ezSheet === v ? null : v; }
  else if(k === 'close') UI.ezSheet = null;
  else if(k === 'land'){ if(CN[v]){ UI.sheet = null; UI.ezSheet = 'land:' + v; if(owned(v).length) fitCountry(v); } }
  else if(k === 'atk'){ ezAttack(v); if(ezG().atk === v || atWar(me, v)) UI.ezSheet = null; }
  else if(k === 'stop') ezStop(v, true);
  else if(k === 'prep'){ const g = genCfg(); if(CN[v] && !atWar(me, v)){ g.prep = g.prep === v ? null : v; if(g.prep){ nat(me).auto = true; ezMsg('Opmars naar de grens met ' + cname(v) + '.', 'good'); } else ezMsg('Opmars gestopt.', ''); } }
  else if(k === 'zee'){ const f = G.fleets.find(x => x.id === +v), z = f && navZones()[f.zone]; if(z){ navGrid(); tweenView(z.lx ?? z.x, z.ly ?? z.y, Math.min(V.k, .3/kz(1))); } }
  else if(k === 'fr') ezFriend(v);
  else if(k === 'help') ezHelp(v || null);
  else if(k === 'build') ezBuild(v);
  else if(k === 'deal'){
    const j = v.indexOf(':'), kind = v.slice(0, j), c = v.slice(j + 1);
    if(CN[c] && atWar(me, c) && playerDeal(c, kind)) UI.ezSheet = null; else if(CN[c]) ezMsg(cname(c) + ' weigert.', 'war');
  }
  else if(k === 'home'){ fitCountry(me); UI.ezSheet = null; }
  else if(k === 'fold') UI.ezFold = !UI.ezFold;
  else if(k === 'tut'){ if(v === 'next') UI.ezTut++; else if(v === 'again') ezTutStart(); else ezTutEnd(false); }
  EZ.advK = null; sheetSig = ''; cardSig = ''; renderAll();
}
// tik op de kaart: een eenvoudig kaartje van dat land met dezelfde keuzes
function ezProvince(p){
  const c = G.ctrl[p], k = 'land:' + c;
  if(cardBlock()) return;
  sfx('tap'); UI.sheet = null; UI.info = null;
  UI.ezSheet = UI.ezSheet === k ? null : k;
  renderAll();
}
function ezKey(e, lk, tn){
  if(e.ctrlKey || e.metaKey || e.altKey) return false;
  const k = e.key;
  if(k === 'Escape'){
    if(UI.ezSheet) UI.ezSheet = null; else if(UI.ezTut && !UI.sheet) ezTutEnd(false); else return false;
    renderAll(); return true;
  }
  if(k === 'Tab') return true;   // Tab loopt hier gewoon langs de knoppen
  const m = {a:'atk', v:'fr', b:'build', h:'help', p:'build', d:'fr', o:'help'}[lk];
  if(m){ if(!cardBlock() && !UI.winShown){ sfx('tap'); UI.sheet = null; UI.ezSheet = UI.ezSheet === m ? null : m; sheetSig = ''; renderAll(); } return true; }
  if(k === 'Enter' && tn !== 'BUTTON' && tn !== 'SUMMARY'){ const b = !EZ.adv.hidden && EZ.adv.querySelector('[data-ezadv]'); if(b){ e.preventDefault(); b.click(); return true; } }
  return 'fgc'.includes(lk);   // bevelen aan een selectie bestaan hier niet
}
document.addEventListener('click', e => {
  const t = e.target.closest ? e.target : null; if(!t) return;
  const m = t.closest('[data-ezmode]');
  if(m){ sfx('tap'); ezSetMode(+m.dataset.ezmode); return; }
  const b = t.closest('[data-eza]');
  if(b){ if(b.getAttribute('aria-disabled') === 'true'){ const s = b.querySelector('span'); if(s) ezMsg(s.textContent, ''); return; } sfx('tap'); ezAct(b.dataset.eza); return; }
  const d = t.closest('#ezSheet [data-dip]');
  if(d && G && !G.over){ if(d.getAttribute('aria-disabled') === 'true'){ ezMsg(d.title, ''); return; } sfx('tap'); dipAct(d.dataset.dip); EZ.sig = {}; EZ.advK = null; sheetSig = ''; renderAll(); return; }
  const c = t.closest('[data-ezc]');
  if(c && G && cardOpen()) ezCardAct(c.dataset.ezc);
});

/* ---- beslissingskaarten in gewone taal: één zin, twee grote knoppen en het advies van de generaal ---- */
// wat een vrede betekent, in gewone zinnen
function ezTerms(T){
  if(!T) return '';
  const v = termsView(T), on = ezNm(v.o), s = T.s || {}, out = [];
  if(T.kind === 'white') out.push('De grenzen worden hersteld als voor de oorlog.');
  else if(v.even) out.push('Ieder houdt wat hij nu bezet.' + (v.gain.length ? ' Jij krijgt ' + ezGb(v.gain.length) + ' erbij.' : '') + (v.lose.length ? ' Je raakt ' + ezGb(v.lose.length) + ' kwijt.' : ''));
  else if(v.iWin){
    out.push(v.gain.length ? 'Je krijgt ' + ezGb(v.gain.length) + ' van ' + on + ' erbij.' : 'Je krijgt geen grondgebied.');
    if(s.vas) out.push(on + ' wordt een vazalstaat.');
    if(v.fac) out.push('Je krijgt ook industrie van ' + on + '.');
    if(s.trib && !s.vas) out.push(on + ' betaalt herstelbetalingen.');
    if(v.dis) out.push(on + ' moet ontwapenen.');
  } else {
    out.push(v.lose.length ? 'Je moet ' + ezGb(v.lose.length) + ' weggeven.' : 'Je staat geen grondgebied af.');
    if(v.ret.length) out.push('Je krijgt ' + ezGb(v.ret.length) + ' terug.');
    if(v.fac) out.push('Je staat ook industrie af.');
    if(s.trib) out.push('Je moet ' + on + ' herstelbetalingen betalen.');
    if(v.dis) out.push('Je moet ontwapenen.');
  }
  return out.join(' ');
}
// de verstandige voorinstelling van de vredesconferentie: alles houden, tenzij de buren daar te boos van worden
function ezConfPick(c){
  confPreset(c, 'alles');
  const v = termsView(confTerms(c));
  if(v.ae && v.ae.top >= COAL_THR() * 0.85 && hotCount(COAL_THR() * 0.6) >= 1){ confPreset(c, 'grens'); if(!c.sel.size) confPreset(c, 'alles'); }
}
function ezConf(e){
  const k = e + ':' + G.day;
  if(!EZ.conf || EZ.conf.k !== k || EZ.conf.g !== G){ const c = confInit(e); ezConfPick(c); EZ.conf = {k, g:G, c}; }
  return EZ.conf.c;
}
function ezCardAct(k){
  const cd = G.cards[0]; if(!cd) return;
  if(k === 'full'){ UI.ezFull = true; if(cd.k === 'surr') resolveCard('conf'); }
  else if(k === 'sign' && (cd.k === 'surr' || cd.k === 'conf')){
    if(cd.k === 'surr') resolveCard('conf');
    if(UI.conf) ezConfPick(UI.conf);
    resolveCard('sign');
  }
  cardSig = ''; stripSig = null; sheetSig = ''; EZ.sig = {}; EZ.advK = null; renderAll();
}
function ezCardH(cd){
  const me = G.player, e = cd.e, x = cd.x;
  EZ.lastCard = cd.k;
  if(cd.k !== 'conf') UI.ezFull = false;
  if(cd.k === 'nuke' || (cd.k === 'conf' && UI.ezFull)) return '';
  const head = (c, title) => '<div class="ez-ch">' + (c && CN[c] ? ezFlag(c, 1) : '') + '<b class="ez-ct">' + ezDot(title) + '</b></div>';
  const adv = (t, btn) => '<div class="ez-cadv"><div class="ez-cav">' + EZ_GEN + '<span><b>Advies:</b> ' + t + '</span></div>' + btn + '</div>';
  const B = (k, t, rec) => '<button type="button" class="kbtn big wide ' + (rec ? 'go' : 'ghost') + '" data-c="' + k + '"' + (rec ? ' data-ezrec="1"' : '') + '>' + t + '</button>';
  // twee keuzes; de verstandigste staat in het vak van de generaal
  const two = (c, title, text, yes, ty, tn, ay, an) => head(c, title) + '<p class="ez-cp">' + ezDot(text) + '</p>' + (yes ? adv(ezDot(ay), B('yes', ty, 1)) + B('no', tn) : B('yes', ty) + adv(ezDot(an), B('no', tn, 1)));
  if(cd.k === 'surr' || cd.k === 'conf'){
    const c = cd.k === 'conf' && UI.conf && UI.conf.e === e ? UI.conf : ezConf(e);
    if(cd.k === 'conf' && !c.ezp){ c.ezp = 1; ezConfPick(c); }
    return head(e, ezNm(e) + ' capituleert.') + '<p class="ez-cp">' + ezTerms(confTerms(c)) + '</p>'
      + adv('Teken de vrede. De oorlog eindigt en je land groeit.', '<button type="button" class="kbtn big wide go" data-ezc="sign" data-ezrec="1">' + ezIc('check') + 'Teken de vrede</button>')
      + '<div class="ez-acts"><button type="button" class="kbtn ghost" data-ezc="full" style="flex:1">Voorwaarden kiezen</button>'
      + (cd.k === 'surr' ? '<button type="button" class="kbtn ghost" data-c="fight" style="flex:1" title="Geen vrede: vecht door tot het hele land veroverd is (kost meer agressie)">' + ezIc('zwaard') + 'Vecht door</button>' : '') + '</div>';
  }
  if(cd.k === 'mysurr'){
    let lose = 0; for(const T of capTerms()) lose += T.keep.length;
    return two(null, 'Je land is bijna verslagen.', 'Je vijanden zijn te sterk. Bij capitulatie verlies je ' + ezGb(lose) + '. De rest houd je en je speelt door.', true, 'Capituleer', 'Vecht door',
      'Capituleer. Zo behoud je de rest van je land.', '');
  }
  if(cd.k === 'offer'){
    const mE = meterOf(e);
    return two(e, ezNm(e) + ' biedt vrede aan.', ezTerms(cardTerms(cd)) + ' Daarmee eindigt de oorlog.', mE < 0.8, 'Sluit vrede', 'Vecht door',
      'Neem aan. De oorlog eindigt in jouw voordeel.', 'Vecht door. ' + ezNm(e) + ' is bijna verslagen; later is er meer te halen.');
  }
  if(cd.k === 'demand'){
    let ep = 0; for(const y of enemiesOf(me)) ep += armyPow(y);
    return two(e, ezNm(e) + ' eist je overgave.', ezTerms(cardTerms(cd)) + ' Daarmee eindigt de oorlog.', meterOf(me) >= 0.5 || ep > 1.5 * ezPow(me), 'Geef toe', 'Vecht door',
      'Ga akkoord. Deze oorlog is niet te winnen; zo behoud je de rest.', 'Vecht door. De oorlog is nog te winnen.');
  }
  if(cd.k === 'arm'){
    const mE = meterOf(e), mM = meterOf(me);
    return two(e, ezNm(e) + ' stelt een wapenstilstand voor.', ezTerms(cardTerms(cd)), !(mE >= 0.4 && mE > mM + 0.2), 'Beëindig de oorlog', 'Vecht door',
      'Neem aan. Deze oorlog levert niets meer op.', 'Vecht door. Je staat er goed voor.');
  }
  if(cd.k === 'treaty'){
    const lost = /^Capitulatie/.test(cd.t || '');
    return head(cd.o, lost ? 'Je hebt de oorlog verloren.' : 'Het is vrede' + (cd.o && CN[cd.o] ? ' met ' + ezNm(cd.o) : '') + '!')
      + '<p class="ez-cp">Je hebt nu <b>' + ezShare() + '%</b> van ' + ezMapNm() + '. ' + (lost ? 'Bouw je land weer op.' : 'Er geldt een bestand.') + '</p>'
      + '<button type="button" class="kbtn big wide go" data-c="ok" data-ezrec="1">Verder</button>';
  }
  if(cd.k === 'dipcall'){
    const y = cd.y, ok = !enemiesOf(me).length && armyPow(y) < 1.2 * (armyPow(me) + armyPow(x));
    return two(x, 'Je bondgenoot ' + ezNm(x) + ' wordt aangevallen.', ezNm(y) + ' valt ' + ezNm(x) + ' aan. ' + ezNm(x) + ' roept je te wapen. Je raakt dan ook in oorlog met ' + ezNm(y) + '.', ok, 'Help ' + ezNm(x), 'Doe niet mee',
      'Doe mee. Samen zijn jullie sterker dan ' + ezNm(y) + '.', 'Doe niet mee. ' + (enemiesOf(me).length ? 'Je hebt zelf al oorlog.' : ezNm(y) + ' is te sterk.'));
  }
  if(cd.k === 'dipally') return two(x, ezNm(x) + ' stelt een bondgenootschap voor.', 'Bij een aanval op een van beide vecht de ander mee.', true, 'Sluit bondgenootschap', 'Weiger', 'Neem aan. Een bondgenoot maakt je sterker.', '');
  if(cd.k === 'dippact'){
    const prey = ezG().atk === x, only = !prey && !ezCanAtk(x) && ezFoe(x)[0] < 1.15 && !ezNbrs().some(c => c !== x && !ezCanAtk(c));   // het enige land dat je nog kunt aanvallen
    return two(x, ezNm(x) + ' stelt een niet-aanvalsverdrag voor.', 'Twee jaar lang vallen jullie elkaar niet aan.', !prey && !only, 'Sluit verdrag', 'Weiger', 'Neem aan. Dan is de grens met ' + ezNm(x) + ' gedekt.',
      prey ? 'Weiger. Je bereidt een aanval op dit land voor.' : 'Weiger. Anders kun je twee jaar lang niemand aanvallen.');
  }
  if(cd.k === 'diplend'){
    const ok = !enemiesOf(me).length;
    return two(x, 'Je bondgenoot ' + ezNm(x) + ' vraagt steun.', ezNm(x) + ' vraagt 90 dagen een deel van je productie. Je eigen productie daalt in die tijd.', ok, 'Stuur steun', 'Weiger',
      'Stuur steun. Een sterke bondgenoot is in je voordeel.', 'Weiger. Je bent zelf in oorlog en hebt de productie nodig.');
  }
  return '';
}

/* ---- meldingen in gewone taal: vertalen, of weglaten wat een beginner niet nodig heeft ---- */
const EZ_SAY = [
  [/^(Welkom in|Eerste stappen|Oorlogsdoel tegen|Te veel troepen|Fabriek geschrapt|Gedemilitariseerde grens|Raket gereed|Kernbom gereed|Basis verplaatst|Missiezone|Legergroep|Generaal: (belegering|het front|het leger)|Je bondgenoot .* sluit ook vrede|Volksleger|Luchtlanding)/, null],
  [/^Blitzoffensief:/, 'Offensief gestart: je divisies vallen tijdelijk sterker aan.'],
  [/^Mobilisatie:/, 'Mobilisatie: extra divisies opgeroepen.'],
  [/^(Raketaanval|Sabotage|Bunkerlinie)( ·| bij|:)/, null],
  [/^(.+): (?:raketaanval|sabotage) op (.+)$/, '$1 heeft fabrieken van jou beschadigd bij $2.'],
  [/^Je bent in oorlog met (.+)$/, 'De oorlog met $1 is begonnen.', 'Oorlog'],
  [/^(.+) verklaart jou de oorlog$/, '$1 verklaart je de oorlog.', 'Oorlog'],
  [/^(.+) sluit zich aan tegen jou$/, '$1 sluit zich aan bij je vijanden.', 'Oorlog'],
  [/^Coalitie tegen jou: (.+)$/, 'Coalitie: $1.', 'Coalitie'],
  [/^De coalitie valt aan: (.+)$/, 'De coalitie valt aan: $1.', 'Oorlog'],
  [/^(.+) vormen een coalitie tegen jou$/, '$1 vormen een coalitie tegen jou.', 'Coalitie'],
  [/^(\d+) provincies ingenomen$/, '$1 provincies veroverd.'],
  [/^(.+) ingenomen$/, '$1 veroverd.'],
  [/^(.+) verloren aan (.+)$/, '$1 verloren aan $2.'],
  [/^(\d+) provincies verloren$/, '$1 provincies verloren.'],
  [/^Divisie (?:gesneuveld bij|omsingeld in) (.+)$/, 'Divisie verloren bij $1.'],
  [/^Eskader .* neergeschoten boven (.+)$/, 'Eskader verloren boven $1.'],
  [/^(.+) capituleert: beslis/, null],   // de kaart zegt het al
  [/^(.+) capituleert voor (.+)$/, '$1 capituleert voor $2.'],
  [/^(.+) is volledig veroverd door jou$/, '$1 is volledig veroverd.', 'Veroverd'],
  [/^(.+) is volledig veroverd door (.+)$/, '$1 is ingelijfd door $2.'],
  [/^(.+) is volledig veroverd$/, '$1 is ingelijfd.'],
  [/^Vrede tussen (.+) en (.+)$/, 'Vrede tussen $1 en $2.'],
  [/^(?:Vrede|Witte vrede|Wapenstilstand) met (.+?):.*$/, null],
  [/^Vrede: (.+) staat \d+ provincies? af aan (.+)$/, '$2 heeft de oorlog tegen $1 gewonnen.'],
  [/^Wapenstilstand: (.+) en (.+) zijn uitgeput$/, 'Wapenstilstand tussen $1 en $2.'],
  [/^(.+) komt (.+) te hulp tegen (.+)$/, '$1 helpt $2 tegen $3.'],
  [/^(.+) verklaart (.+) de oorlog$/, '$1 valt $2 aan.'],
  [/^Doel behaald: /, 'Doel behaald: je land krijgt een beloning.'],
  [/^Onderscheiding: (.+?) ·.*$/, 'Onderscheiding: $1.', 'Medaille'],
  [/^Overwinning:/, 'Je hebt gewonnen: je land is groot genoeg.'],
  [/^Bijna: nog (\d+) provincies.*$/, 'Bijna gewonnen: nog $1 provincies nodig.'],
  [/^Nieuwe fabriek/, 'Nieuwe fabriek gereed.'],
  [/^(Jagers|Grondaanval|Bommenwerpers) gereed/, 'Nieuw eskader gereed.'],
  [/^(Torpedobootjager|Onderzeeboot|Kruiser|Slagschip) gereed/, 'Nieuw schip voor je vloot: $1.'],
  [/^(\d+e Vloot|Onderzeedienst) is vernietigd$/, 'Je bent een vloot kwijt: $1.'],
  [/^(\d+e Vloot|Onderzeedienst)(:| opgericht)/, null],
  [/ontwikkeld$/, 'Onderzoek afgerond: betere uitrusting.'],
  [/ gereed( ·|$)/, 'Nieuwe divisie gereed.'],
  [/geïntegreerd/, 'Veroverd gebied is geïntegreerd: je legerlimiet stijgt.'],
  [/^(.+) rechtvaardigt een oorlog tegen jou/, '$1 bereidt een aanval op je voor.'],
  [/^(.+) roept de noodtoestand uit/, '$1 staat op instorten en mobiliseert zijn laatste reserves.'],
  [/^Noodtoestand:/, 'Je land is in gevaar: laatste reserves gemobiliseerd.'],
  [/^Generaal: geen front met (.+?)\. .*$/, 'Je divisies kunnen $1 niet bereiken.'],
  [/^Niet-aanvalsverdrag met (.+) getekend/, 'Niet-aanvalsverdrag met $1 gesloten.'],
  [/^Bondgenootschap met (.+?)(?::| gesloten).*$/, 'Bondgenootschap met $1 gesloten.'],
  [/^Het niet-aanvalsverdrag met (.+) is afgelopen$/, 'Het niet-aanvalsverdrag met $1 is verlopen.'],
  [/^(.+) zegt het niet-aanvalsverdrag op/, '$1 zegt het verdrag op.'],
  [/^(.+?) (?:zegt het bondgenootschap op|voelt zich in de steek gelaten)/, 'Het bondgenootschap met $1 is beëindigd.'],
  [/^(.+) is teleurgesteld/, 'De relatie met $1 is verslechterd.'],
  [/^(.+) trekt het doorgangsrecht in/, 'Doorgangsrecht door $1 ingetrokken.'],
  [/^(.+) viel je bondgenoot aan/, '$1 viel je bondgenoot aan; het verdrag vervalt.'],
  [/^Je bondgenoot (.+) valt (.+) aan\..*$/, 'Je bondgenoot $1 valt $2 aan. Je bent niet verplicht mee te doen.'],
  [/^Je komt (.+) te hulp tegen (.+)$/, 'Je steunt je bondgenoot $1 tegen $2.'],
  [/^(.+) stuurt (?:industriële )?steun/, '$1 stuurt steun.'],
  [/^(.+) stuurt een expeditiekorps/, '$1 stuurt divisies.'],
  [/^Lend-lease aan (.+?):/, 'Je stuurt steun naar $1.'],
  [/^(?:De steun van|Je steun aan) (.+) is afgelopen$/, 'De steun van en aan $1 is beëindigd.'],
  [/^(?:Het expeditiekorps van (.+) keert|Je expeditieleger keert terug uit (.+?):)/, 'Het expeditiekorps keert terug.'],
  [/^(.+) zoekt uit angst voor jou bescherming bij (.+?):.*$/, '$2 garandeert nu $1: een aanval op $1 betekent oorlog met $2.'],
  [/^(.+) zoekt bescherming bij /, null],
  [/^Verdragbreuk/, 'Je hebt een verdrag gebroken: andere landen vertrouwen je minder.'],
  [/^Je capituleert/, 'Je hebt de oorlog verloren.'],
  [/^Je vecht door/, 'Je vecht door.'],
  [/^Onvoorwaardelijke overgave: verover de rest van (.+?)\..*$/, 'Je vecht door tot heel $1 van jou is.'],
  [/^Het verdrag met (.+) is vervallen/, 'Het verdrag met $1 is gebroken: opnieuw oorlog.'],
  [/^(?:De ontwapening|De herstelbetalingen|De gedemilitariseerde grens|De vazalstatus) van /, null],
  [/^(.+) (?:dreigt met een kernaanval|werpt een kernbom) op (.+?)[ :(].*$/, '$1 zet een kernwapen in bij $2.'],
  [/^Inlichtingen: (.+?) (?:heeft de atoombom|werkt aan)/, '$1 werkt aan een kernwapen.'],
  [/^Neem eerst een beslissing$/, 'Neem eerst een beslissing.'],
  [/^(.+) bevrijd voor (.+)$/, '$1 is weer van $2.'],
  [/^(.+) bevrijdt (.+) voor jou$/, '$1 heeft $2 voor jou terugveroverd.'],
  [/^(.+) weigert$/, '$1 weigert.']
];
const EZ_WORDS = [];   // geen woordvervanging: de meldingen gebruiken de gewone termen
// gaat deze melding over de speler (of over een land waarmee hij in oorlog of bevriend is)?
function ezMine(msg){
  if(typeof msg !== 'string' || /\b(je|jij|jou|jouw|jullie)\b/i.test(msg)) return true;
  const me = G.player; if(msg.includes(cname(me))) return true;
  for(const c of CIDS) if(c !== me && (atWar(me, c) || isAlly(c)) && msg.includes(cname(c))) return true;
  return false;
}
function ezSay(msg, kind, key){
  if(key === 'ez' || typeof msg !== 'string') return msg;
  if(key === 'dip' || key === 'odds' || key === 'sel' || key === 'fs') return null;   // de eenvoudige stand zegt dit zelf, of het hoort bij bediening die hier niet bestaat
  for(const [re, to, big] of EZ_SAY){
    if(!re.test(msg)) continue;
    if(to == null) return null;
    const m = re.exec(msg), t = ezDot(to.replace(/\$(\d)/g, (_, i) => m[+i] || '')).replace(' helpt ' + cname(G.player) + ' tegen ', ' helpt jou tegen ');
    if(big && SET.banner === true && fxjBigOk(big)){ logAdd(t, kind, key); showBanner(big, t, kind === 'war' ? 'war' : 'good'); return null; }
    return t;
  }
  let t = msg; for(const [re, to] of EZ_WORDS) t = t.replace(re, to);
  return t;
}

/* ---- instellingen en landkeuze ---- */
const styleOf = () => SET.easy ? 1 : SET.strat ? 2 : 0;   // 1 eenvoudig · 0 volledig · 2 strategisch (legers, productielijnen, marine)
const ezModeH = cls => [[1, 'Eenvoudig', 'Leger en productie lopen automatisch; jij kiest de grote zetten'], [2, 'Commandant', 'Jij maakt de plannen voor je legers: aanvallen, verdedigen, bouwen'], [0, 'Klassiek', 'De oude panelen: alles zelf in lijsten, de generaal stuurt het leger']].map(([v, l, t]) => '<button type="button" class="' + cls + (styleOf() === v ? ' on' : '') + '" data-ezmode="' + v + '" aria-pressed="' + (styleOf() === v) + '" title="' + t + '">' + l + '</button>').join('');
const ezSetH = () => '<div class="gord"><span class="gl">Speelstijl</span><span class="gsegs">' + ezModeH('gseg') + '</span></div>';
// drie aanraders: het sterkste land dat op dit niveau makkelijk, gemiddeld en moeilijk is
function ezRecs(){
  const k = MAPNAME + ':' + UI.diff;
  if(EZ.rec && EZ.rec.k === k) return EZ.rec.v;
  const v = [null, null, null];
  for(const c of powRank().o){ const i = Math.min(2, chanceOf(c, UI.diff).k); if(!v[i]) v[i] = c; if(v[0] && v[1] && v[2]) break; }
  EZ.rec = {k, v};
  return v;
}
