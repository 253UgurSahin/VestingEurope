'use strict';
/* ================= Diplomatie =================
   Van boven naar beneden: wat anderen jou aanbieden, je oorlogen, wat je nu meteen kunt sluiten, je verdragen, en alle landen.
     aanbod    G.cards zonder de dringende: ze openen nooit vanzelf, ze wachten hier (OFR_TTL dagen) en geven een getal op de knop
     streven   G.dipDoel[land] = 'pact' | 'access' | 'ally': het spel stuurt gezanten en tekent zodra het land ja zegt */
/* ---- Diplomatie: wie heeft met wie een verdrag, en wat kun je met een land? ---- */
const DPF = [['nb', 'prov', 'Neighbours'], ['tr', 'vrede', 'Treaties'], ['war', 'oorlog', 'War'], ['all', 'wereld', 'All']], DPT = {war:['oorlog', 'At war', 'w'], ally:['schild', 'Ally', 'a'], pact:['vrede', 'Non-aggression pact', 'p'], access:['pijl', 'Military access', 'a']};
const chipH = (icon, t, tip, cls) => '<span class="chip2' + (cls ? ' ' + cls : '') + '"' + tipA(tip) + '>' + ic(icon) + t + '</span>', dotH = c => '<span class="cdot" style="background:' + colorOf(c) + '"></span>';
// alle banden van een land in gewone woorden: [teken, tekst, soort, uitleg]. Eerst wat jou aangaat.
const jaarT = d => d >= 700 ? Math.round(d/365) + ' years' : d >= 60 ? Math.round(d/30) + ' months' : d + (d === 1 ? ' day' : ' days');
function bandenVan(c){
  const me = G.player, d = G.day, r = [], st = dipState(c), pr = G.prot || {}, nm = l => l.slice(0, 3).map(cname).join(', ') + (l.length > 3 ? ' and ' + (l.length - 3) + ' more' : '');
  if(st === 'war') r.push(['oorlog', 'At war with you', 'w']);
  if(isAlly(c)) r.push(['schild', 'Your ally', 'a', 'You defend each other and may cross each other’s land']);
  if(hasPact(c)) r.push(['vrede', 'Won’t attack you, for another ' + jaarT(G.pact[c] - d), 'p', 'Non-aggression pact']);
  if(hasAccess(c) && !isAlly(c)) r.push(['pijl', 'Access with you', 'a', 'Your troops may cross each other’s land']);
  if(st !== 'war' && G.truce && truceLeft(me, c) > 0) r.push(['wit', 'Truce with you, for another ' + jaarT(truceLeft(me, c)), 't', 'No war until then']);
  for(const l of G.lend) if(l.from === me && l.to === c) r.push(['fab', 'Gets ' + Math.round(100*l.f) + '% of your production', 'a']); else if(l.from === c && l.to === me) r.push(['fab', 'Gives you production', 'a']);
  for(const [i, t, tip] of treatyFacts(c)) r.push([i, t, 'v', tip]);
  const vb = bondVan(c); if(vb) r.push(['verbond', 'Coalition with ' + nm(vb.l.filter(x => x !== c)) + ' against ' + (vb.t === me ? 'you' : cname(vb.t)), vb.t === me ? 'w' : 'a', 'Attack one and the others help']);
  if(pr[c]) r.push(['schild', 'Protected by ' + (pr[c] === me ? 'you' : cname(pr[c])), 'a', 'Joins in if you attack this country']);
  const b = Object.keys(pr).filter(x => pr[x] === c && alive(x)); if(b.length) r.push(['schild', 'Protects ' + nm(b), 'a', b.map(cname).join(', ')]);
  const w = enemiesOf(c).filter(x => x !== me && alive(x)); if(w.length) r.push(['zwaard', 'At war with ' + nm(w), 'o', w.map(cname).join(', ')]);
  if(G.aiJust[c] != null && !(vb && vb.t === me)) r.push(['alarm', 'Is preparing war against you', 'w']);
  return r;
}
const bandH = (c, n) => { const l = bandenVan(c), k = n || 99; return '<div class="bdn">' + (l.length ? l.slice(0, k).map(([i, t, s, tip]) => '<span class="b-' + s + '"' + (tip ? tipA(tip) : '') + '>' + ic(i) + esc(t) + '</span>').join('') + (l.length > k ? '<span>+' + (l.length - k) + '</span>' : '') : '<span class="b-n">' + ic('info') + 'Has no treaties with anyone</span>') + '</div>'; };
// jouw lopende verdragen bij elkaar, voor Diplomatie en Overzicht
const mijnBand = c => dipState(c) !== 'neutral' && dipState(c) !== 'war' || G.lend.some(l => l.from === c || l.to === c) || fxeTrAll(c).some(t => t.by === G.player) || !atWar(G.player, c) && !!G.truce && truceLeft(G.player, c) > 0;
function treatySecH(){
  const me = G.player, l = CIDS.filter(c => c !== me && alive(c) && mijnBand(c)), ik = treatyFacts(me);
  return '<div class="sec">' + ic('vrede') + 'Your treaties <small>' + (l.length + ik.length) + '</small></div>' + (ik.length ? '<div class="bdn">' + ik.map(([i, t, tip]) => '<span class="b-w"' + tipA(tip) + '>' + ic(i) + esc(t.replace(/^Pays/, 'You pay').replace(/^Disarmed/, 'You are disarmed')) + '</span>').join('') + '</div>' : '')
    + (l.length ? '<div class="mvd">' + l.slice(0, 12).map(c => { const b = bandenVan(c)[0]; return '<button type="button" data-dip="sheet:' + c + '">' + dotH(c) + '<b>' + esc(cname(c)) + '</b><small class="b-' + (b ? b[2] : 'n') + '">' + esc(b ? b[1] : '') + '</small></button>'; }).join('') + '</div>' : ik.length ? '' : '<p class="pz leegv">You have no treaties yet. Choose a country below to sign one.</p>');
}
// zolang Diplomatie open staat, laat de kaart de verdragen zien. Daarna komt de vorige kaart terug.
let DIPK = '';
function dipKaart(){
  if(!G || !G.player){ DIPK = ''; return; } const aan = !G.over && UI.sheet === 'dip';
  if(aan && !UI.dipM){ UI.dipM = mapMode(); if(mapMode() !== 'dip') setMode('dip'); } else if(!aan && UI.dipM){ const m = UI.dipM; UI.dipM = null; UI.dipC = null; if(mapMode() === 'dip') setMode(m); }
  const k = mapMode() === 'dip' ? [UI.dipC || '', DIPV, WARV].join('|') : ''; if(k === DIPK) return; DIPK = k; if(k){ if(modeFills()){ DIRTYP.clear(); baseDirty = true; MM.full = true; } renderModes(); }
}

/* ---- wat anderen jou aanbieden ---- */
const kaartOk = cd => { const me = G.player; return cd.dip ? dipCardOk(cd) : cd.k === 'mysurr' ? enemiesOf(me).length > 0 : cd.k !== 'geb' && cd.k !== 'treaty' && (!cd.e ? cd.k === 'nuke' : alive(cd.e) && atWar(me, cd.e)); };
const aanbod = () => (G.cards || []).filter(cd => !ntfUrg(cd) && kaartOk(cd));
// elke dag: weg met wat niet meer geldt of te lang ligt
function aanbodDag(){
  const L = G.cards || []; if(!L.length) return; const uit = [];
  G.cards = L.filter(cd => { if(!kaartOk(cd)) return false; if(ntfUrg(cd) || G.day - (cd.day || 0) <= OFR_TTL) return true; uit.push(cd); return false; });
  for(const cd of uit){ logAdd('Offer expired: ' + cname(cd.x || cd.e), '', 'ntfx'); if(cd.dip) dipResolve(cd, 'laat'); }
  if(G.cards.length !== L.length) cardSig = sheetSig = '';
}
function aanbodInfo(cd){   // {i: teken, t: titel, s: uitleg, ja, nee, war: ja is het zware antwoord}
  const me = G.player, x = cd.x || cd.e, nm = esc(cname(x)), pm = Math.max(1, armyPow(me)), th = dipThreat(x), maal = c => NF.format(Math.round(10*armyPow(c)/pm)/10) + '× yours';
  if(cd.k === 'dipcall'){ const y = esc(cname(cd.y)); return {i:'zwaard', t:nm + ' asks you to join its war', s:y + ' attacked your ally. ' + y + '’s army is ' + maal(cd.y) + (hasPact(cd.y) ? '. Your pact with ' + y + ' ends' : '') + '. Refusing costs 30 relations.', ja:'Join war', nee:'Refuse', war:1}; }
  if(cd.k === 'dipally') return {i:'schild', t:nm + ' offers an alliance', s:'Attack one, fight both. Their army is ' + maal(x) + (th ? '. They fear ' + esc(cname(th[0])) : '') + '.', ja:'Sign', nee:'Decline'};
  if(cd.k === 'dippact') return {i:'vrede', t:nm + ' offers a non-aggression pact', s:'Two years without war between you.', ja:'Sign', nee:'Decline'};
  if(cd.k === 'diplend') return {i:'fab', t:nm + ' asks for supplies', s:'Your ally is losing. 15% of your production for 90 days (−' + NF.format(nat(me).ppd*.15) + ' per day). Refusing costs 8 relations.', ja:'Send', nee:'Refuse'};
  const T = cardTerms(cd), txt = T ? termsView(T).txt : '';
  return {i:cd.k === 'arm' ? 'wit' : 'vrede', t:nm + (cd.k === 'demand' ? ' demands peace' : cd.k === 'arm' ? ' offers a ceasefire' : ' offers peace'), s:txt, ja:cd.k === 'demand' ? 'Accept' : 'Sign', nee:'Fight on', war:cd.k === 'demand', T};
}
function aanbodH(){
  const L = aanbod(); if(!L.length) return ''; let h = '<div class="sec">' + ic('duif') + 'Offers for you <small>' + L.length + '</small></div>';
  for(const cd of L){ const o = aanbodInfo(cd), k = cardKey(cd), c = cd.x || cd.e, op = UI.ofr === k, left = Math.max(1, OFR_TTL - (G.day - (cd.day || 0)));
    h += '<div class="ofr"><div class="ofk">' + ic(o.i) + '<span><b>' + o.t + '</b><small>' + o.s + '</small></span><em' + tipA('Expires in ' + left + ' days') + '>' + left + ' d</em></div>' + (op && o.T ? termsH(o.T, true) : '')
      + '<div class="ofb">' + kn('ofr:yes:' + k, 'check', o.ja, '', o.war ? 'war' : 'pri') + kn('ofr:no:' + k, 'wit', o.nee) + (o.T ? kn('ofr:zie:' + k, 'oog', op ? 'Hide terms' : 'Show terms', '', op ? 'on' : '') : kn('land:' + c, 'info', 'Details')) + '</div></div>'; }
  return h;
}
function aanbodDo(w, k){ if(w === 'zie'){ UI.ofr = UI.ofr === k ? null : k; if(UI.ofr) fitDeal(); return; } UI.ofr = null; act('kaart', k, w, null); }
// de beslissing die nu op de kaart te zien is: een dringende, of het aanbod waarvan je de voorwaarden bekijkt
const kaartNu = () => !G ? null : cardOpen() ? G.cards[0] : UI.sheet === 'dip' && UI.ofr ? aanbod().find(cd => cardKey(cd) === UI.ofr) || null : null;

/* ---- streven naar een verdrag: gezanten sturen tot het land ja zegt, en dan tekenen ---- */
const VKIND = {pact:['vrede', 'Non-aggression pact', 'No war between you for two years'], access:['pijl', 'Military access', 'Your troops may cross each other’s land'], ally:['schild', 'Alliance', 'Attack one, fight both. Includes access']}, DOEL_MAX = 6;
const heeftV = (k, c) => k === 'pact' ? hasPact(c) || isAlly(c) : k === 'access' ? hasAccess(c) || isAlly(c) : isAlly(c);
function dipDoelDag(){
  const D = G.dipDoel; if(!D) return; const me = G.player, n = nat(me), cd = G.dipCd;
  for(const c in D){
    const k = D[c]; if(!VKIND[k] || !hasK(CN, c) || !alive(c) || atWar(me, c) || heeftV(k, c)){ delete D[c]; continue; }
    const ev = dipEval(k, c); if(ev.ok){ if(n.cp >= DCP[k]){ dipDo(k, c); delete D[c]; } continue; }
    if(!ev.hard && n.cp >= DCP.imp + 5 && (cd['imp:' + c] || 0) <= G.day && ((G.relM[c] || {}).verb || 0) < 40) dipDo('imp', c);
  }
}
/* ---- wat kan er nu meteen? ---- */
let SNEL = {k:null, l:[]};
function snelDeals(){   // [land, soort, waarde]: landen die nu ja zeggen, de belangrijkste eerst
  const key = [G.day, G.player, DIPV, WARV, CTRLV].join('|'); if(SNEL.k === key) return SNEL.l; const me = G.player, nb = new Set(neighbors(me)), pm = Math.max(1, armyPow(me)), out = [];
  const C = CIDS.filter(c => c !== me && alive(c) && !atWar(me, c)), ver = C.filter(c => !nb.has(c)).sort((a, b) => armyPow(b) - armyPow(a)).slice(0, 25);
  for(const c of C.filter(c => nb.has(c)).concat(ver)){ const s = Math.min(2, armyPow(c)/pm) + (nb.has(c) ? 1 : 0) + (dipThreat(c) ? .3 : 0);
    if(!isAlly(c) && dipEval('ally', c).ok) out.push([c, 'ally', s + 2]); else if(nb.has(c) && !dipBound(c) && dipEval('pact', c).ok) out.push([c, 'pact', s]); else if(!isAlly(c) && !hasAccess(c) && enemiesOf(me).some(e => atWar(c, e)) && dipEval('access', c).ok) out.push([c, 'access', s]); }
  out.sort((a, b) => b[2] - a[2]); SNEL = {k:key, l:out}; return out;
}
const vKnop = (k, c, cls) => { const cp = nat(G.player).cp, te = cp < DCP[k]; return '<button type="button" class="kn vk' + (te ? '' : ' pri') + (cls ? ' ' + cls : '') + '" data-dip="' + k + ':' + c + '"' + (te ? ' aria-disabled="true"' : '') + tipA((te ? 'You need ' + DCP[k] + ' command points, you have ' + Math.floor(cp) : VKIND[k][1] + ' with ' + cname(c) + ': they say yes') + '\n' + VKIND[k][2]) + '><span>Sign</span><em>' + ic('bevel') + DCP[k] + '</em></button>'; };
function snelH(){
  const L = snelDeals(); if(!L.length) return ''; const vis = UI.dipAl ? L.slice(0, 30) : L.slice(0, 4), P2 = L.filter(x => x[1] === 'pact'), n = Math.min(P2.length, Math.floor(nat(G.player).cp/DCP.pact));
  return '<div class="sec">' + ic('check') + 'They say yes <small>' + L.length + '</small></div><div class="sdl">' + vis.map(([c, k]) => '<div class="sdr">' + dotH(c) + '<button type="button" class="sdn" data-dip="open:' + c + '"><b>' + esc(cname(c)) + '</b><small>' + VKIND[k][1] + '</small></button>' + vKnop(k, c) + '</div>').join('') + '</div>'
    + '<div class="ofb">' + (n > 1 ? kn('pacts', 'vrede', 'Sign ' + n + ' pacts', 'Non-aggression pacts with your neighbours\nCosts ' + n*DCP.pact + ' command points') : '') + (L.length > 4 ? kn('dipal', 'info', UI.dipAl ? 'Show fewer' : 'Show all ' + L.length) : '') + '</div>';
}
function pactsDo(){ let n = 0; for(const [c, k] of snelDeals().slice()) if(k === 'pact' && nat(G.player).cp >= DCP.pact && act('dip', 'pact', c)) n++; return n; }

/* ---- het scherm ---- */
function oorlogenH(){
  const me = G.player, L = enemiesOf(me).slice().sort((a, b) => meterOf(b) - meterOf(a)); if(!L.length) return '';
  return '<div class="sec">' + ic('oorlog') + 'At war <small>' + L.length + '</small></div>' + (L.length > 1 ? '<div class="ofb">' + kn('vraag', 'duif', 'Ask everyone for peace', 'White peace: nobody gains or loses land') + '</div>' : '')
    + L.map(e => '<div class="owb"><div class="owt">' + dotH(e) + '<b>' + esc(cname(e)) + '</b></div>' + oorlogH(e) + '</div>').join('');
}
function wereldH(){
  const cp = nat(G.player).cp;
  return headH('vrede', 'Diplomacy', '<span class="smal">' + barH('bevel', Math.floor(cp), 100, 'Command points: treaties and envoys cost these\n+0.5 per day') + '</span>') + aanbodH() + oorlogenH() + snelH() + treatySecH()
    + '<div class="sec">' + ic('wereld') + 'Countries</div><input class="dq" type="search" data-dq="1" placeholder="Search a country" aria-label="Search a country" autocomplete="off" spellcheck="false" value="' + esc(UI.dipQ || '') + '">'
    + '<div class="dst">' + DPF.map(([k, i, l]) => '<button type="button" class="ach gt' + ((UI.dipF || 'nb') === k && !UI.dipQ ? ' on' : '') + '" data-dip="f:' + k + '" aria-pressed="' + ((UI.dipF || 'nb') === k) + '">' + ic(i) + '<b>' + l + '</b></button>').join('') + '</div><div id="dpl">' + landenH() + '</div>';
}
function landenH(){
  const me = G.player, nbs = new Set(neighbors(me)), F = UI.dipF || 'nb', Q = (UI.dipQ || '').trim().toLowerCase(), aid = new Set(), rows = []; for(const l of G.lend) if(l.from === me) aid.add(l.to); else if(l.to === me) aid.add(l.from);
  for(const c of CIDS){ if(c === me || !alive(c)) continue; const st = dipState(c), nb = nbs.has(c), tr = st === 'ally' || st === 'access' || st === 'pact' || aid.has(c), nm = cname(c); if(Q ? !nm.toLowerCase().includes(Q) : c !== UI.dipC && (F === 'nb' ? !(nb || tr || st === 'war') : F === 'tr' ? !tr : F === 'war' ? st !== 'war' : false)) continue; rows.push({c, st, nb, r:relOf(c).v, p:armyPow(c), nm}); }
  rows.sort((a, b) => (b.st === 'war') - (a.st === 'war') || (b.nb - a.nb) || b.p - a.p || (a.nm < b.nm ? -1 : 1));
  if(!rows.length) return '<div class="blk empty">' + ic('info') + '<span>' + (Q ? 'No country with that name.' : F === 'war' ? 'You are at peace.' : F === 'tr' ? 'No treaties yet.' : 'No countries.') + '</span></div>';
  const mp = Math.max(1, armyPow(me)), vis = rows.slice(0, 60), kz = rows.find(o => o.c === UI.dipC), ja = new Map(snelDeals().map(([c, k]) => [c, k])); if(kz && !vis.includes(kz)) vis.unshift(kz);   // het land dat je koos hoort er altijd bij
  let h = '<div class="dplist">';
  for(const o of vis){
    const c = o.c, open = UI.dipC === c, bn = bandenVan(c), zin = bn.length ? bn.slice(0, 2).map(b => '<i class="b-' + b[2] + '">' + ic(b[0]) + esc(b[1]) + '</i>').join('') : '<i class="b-n">No treaties</i>', k = !open && ja.get(c);
    h += '<div class="dl' + (open ? ' op' : '') + '"><button type="button" class="dprow' + (open ? ' on' : '') + (o.nb ? '' : ' far') + '" data-dip="open:' + c + '" aria-expanded="' + open + '">' + dotH(c) + '<span class="wn"><b>' + esc(o.nm) + '</b><small>' + zin + '</small></span><i class="dpb pw"' + tipA('Army: ' + NF.format(Math.round(10*o.p/mp)/10) + '× yours') + '>' + ic('leger') + NF.format(Math.round(10*o.p/mp)/10) + '×</i>' + (o.st === 'war' ? '<span class="rw warc"' + tipA('How close they are to surrender') + '>' + pct(meterOf(c)) + '%</span>' : '<span class="rw ' + relCls(o.r) + '"' + tipA('Relations: ' + sgn(o.r)) + '>' + relWord(o.r) + '</span>') + '</button>' + (k ? '<button type="button" class="cb dja" data-dip="' + k + ':' + c + '"' + (nat(me).cp < DCP[k] ? ' aria-disabled="true"' : '') + tipA((nat(me).cp < DCP[k] ? 'You need ' + DCP[k] + ' command points' : 'Sign: ' + VKIND[k][1].toLowerCase()) + '\nThey say yes · ' + DCP[k] + ' command points') + '>' + ic(VKIND[k][0]) + '</button>' : '') + '</div>';
    if(open) h += landH(c);
  }
  return h + '</div>' + (rows.length > 60 ? '<p class="help">+' + (rows.length - 60) + ' more: use the search box or tap the map.</p>' : '');
}
// alles wat je met één land kunt, als regels: wat het doet, of ze ja zeggen, en één knop
function landH(c){
  const me = G.player, n = nat(me), d = G.day, rel = relOf(c), st = dipState(c), pm = Math.max(1, armyPow(me)), th = dipThreat(c), can = dipCanAid(c), cf = k => UI.confirm === k + ':' + c, nm = esc(cname(c));
  let h = '<div class="dpd">' + bandH(c) + '<div class="dpc">' + chipH('steun', relWord(rel.v) + ' (' + sgn(rel.v) + ')', 'Relations: ' + relWord(rel.v) + (rel.why.length ? '\n' + rel.why.map(([t, v]) => sgn(v) + ' ' + t).join('\n') : ''), relCls(rel.v)) + chipH('leger', NF.format(Math.round(10*armyPow(c)/pm)/10) + '× your army', 'Their army compared with yours')
    + (th ? chipH('agr', esc(cname(th[0])), (th[1] >= 30 ? 'At war with ' : 'Fears ') + cname(th[0])) : '') + chipH(...karTeken(c)) + '<span class="spc"></span><button type="button" class="cb" data-dip="go:' + c + '"' + tipA('Show on the map') + '>' + ic('oog') + '</button></div>';
  if(st === 'war') return h + oorlogH(c) + '</div>';
  const R = (icon, t, s, b, cls) => '<div class="ar' + (cls ? ' ' + cls : '') + '">' + ic(icon) + '<span><b>' + t + '</b><small>' + s + '</small></span>' + (b || '') + '</div>';
  const B = (k, t, cost, cls, uit) => '<button type="button" class="kn vk' + (cls ? ' ' + cls : '') + '" data-dip="' + k.replace('#', c) + '"' + (uit ? ' aria-disabled="true"' + tipA(uit) : '') + '><span>' + t + '</span>' + (cost ? '<em>' + ic('bevel') + cost + '</em>' : '') + '</button>';
  const V = k => { const [i, t, u] = VKIND[k], ev = dipEval(k, c), wil = (G.dipDoel || {})[c] === k;
    if(ev.ok) return R(i, t, u + '. <i class="b-ja">They say yes.</i>', vKnop(k, c), 'ok'); if(ev.hard) return R(i, t, '<i class="b-w">Not possible: ' + esc(ev.hard) + '</i>', '', 'uit');
    return R(i, t, u + '. <i class="b-v"' + tipA(evTip(ev)) + '>Needs ' + Math.ceil(-ev.s) + ' more relations.</i>' + (wil ? ' Envoys are on it.' : ''), B('goal:#:' + k, wil ? 'Stop' : 'Work on it', 0, wil ? 'on' : '')); };
  const weg = (k, i, t, s, x) => R(i, t, s + (cf(k) ? ' <i class="b-w">' + x + '</i>' : ''), B(k + ':#', cf(k) ? 'Sure?' : 'Cancel', 0, cf(k) ? 'war' : ''), 'aan');
  h += '<div class="arl">';
  if(isAlly(c)){
    h += weg('allyx', 'schild', 'Alliance', 'You defend each other.', '−25 relations. A 90-day pact remains.');
    for(const e of enemiesOf(me)) if(!atWar(c, e)){ const ev = dipEval('call', c, e), ne = esc(cname(e)); h += R('zwaard', 'Call to war against ' + ne, ev.ok ? '<i class="b-ja">They will join.</i>' : '<i class="b-v"' + tipA(evTip(ev)) + '>' + esc(evWhy(ev)) + '</i>', ev.ok ? B('call:#:' + e, 'Call', DCP.call, 'pri', n.cp < DCP.call ? 'You need ' + DCP.call + ' command points' : '') : '', ev.ok ? 'ok' : 'uit'); }
  } else {
    h += V('ally');
    if(hasPact(c)){ const left = G.pact[c] - d; h += left < 180 && dipEval('pact', c).ok ? R('vrede', VKIND.pact[1], left + ' days left. <i class="b-ja">They will renew it.</i>', vKnop('pact', c), 'ok') : left <= 60 ? R('vrede', VKIND.pact[1], left + ' days left', '', 'aan') : weg('pactx', 'vrede', VKIND.pact[1], 'Active, ' + jaarT(left) + ' left.', 'It ends in 60 days. −15 relations.'); } else h += V('pact');
    h += hasAccess(c) ? weg('accessx', 'pijl', VKIND.access[1], 'Active. ' + VKIND.access[2] + '.', '−5 relations.') : V('access');
  }
  { const cdl = (G.dipCd['imp:' + c] || 0) - d, cap = ((G.relM[c] || {}).verb || 0) >= 40, uit = cap ? 'Envoys have done all they can here' : cdl > 0 ? 'Next envoy in ' + cdl + ' days' : n.cp < DCP.imp ? 'You need ' + DCP.imp + ' command points' : ''; h += R('steun', 'Send an envoy', uit && (cap || cdl > 0) ? uit + '.' : '+12 relations. Once every 30 days.', B('imp:#', 'Send', DCP.imp, '', uit)); }
  const cur = G.lend.find(l => l.from === me && l.to === c), inc = G.lend.find(l => l.from === c && l.to === me), ask = dipEval('ask', c), ns = dipSel().length, out = G.units.filter(u => u.home === me && u.c === c).length, dv = k => k + (k === 1 ? ' division' : ' divisions');
  if(ask.ok) h += R('fab', 'Ask for support', '10% of their production for 90 days.', B('ask:#', 'Ask', 0, 'pri'), 'ok');
  if(inc) h += R('fab', 'They support you', '+' + NF.format(inc.amt || 0) + ' production per day, ' + (inc.until - d) + ' days left.', '', 'aan');
  if(can) h += R('fab', 'Send production', 'Share of your production, for 90 days.', '<span class="lnd">' + [0, 10, 20, 30].map(f => '<button type="button" class="ach gt' + ((cur ? Math.round(100*cur.f) : 0) === f ? ' on' : '') + '" data-dip="lend:' + c + ':' + f + '"><b>' + f + '%</b></button>').join('') + '</span>') + R('fab', 'Give a factory', '+10 relations. You lose one factory.', B('fab:#', cf('fab') ? 'Sure?' : 'Give', 0, cf('fab') ? 'war' : ''));
  if(ns && isAlly(c) && enemiesOf(c).length) h += R('leger', 'Lend ' + dv(ns), 'Your selected divisions fight for ' + nm + ' and return after the war.', B('loan:#', 'Lend'));
  if(ns && can) h += R('leger', 'Give ' + dv(ns), 'Your selected divisions, for good. +3 relations each.', B('give:#', cf('give') ? 'Sure?' : 'Give', 0, cf('give') ? 'war' : ''));
  if(out) h += R('leger', dv(out) + ' on loan', 'They fight for ' + nm + '.', B('recall:#', 'Recall'), 'aan');
  if(!G.truce || !(truceLeft(me, c) > 0)) h += R('oorlog', 'Declare war', dipBound(c) ? '<i class="b-w">Breaks your treaty with ' + nm + '.</i>' : 'You choose when and how.', kn('info:' + CN[c].cap, 'oorlog', 'Go to map'));
  return h + '</div></div>';
}
document.addEventListener('input', e => { const b = e.target; if(!b || !b.dataset || !b.dataset.dq || !G) return; UI.dipQ = b.value; UI.dipC = null; const l = $('dpl'); if(l) l.innerHTML = landenH(); sheetSig = ''; });
// één oorlog: hoe dicht zij bij overgave zijn, hoe dicht jij, en de knop om te praten
function oorlogH(e){
  const me = G.player, w = G.aggr[wk(me, e)], mE = meterOf(e), mM = meterOf(me);
  return '<div class="owr">' + '<span class="chip2"' + tipA((w ? w.a === me ? 'You attacked' : 'They attacked' : 'War') + ', ' + (G.day - G.wars[wk(me, e)]) + ' days ago') + '>' + ic(w && w.a !== me ? 'schild' : 'zwaard') + (G.day - G.wars[wk(me, e)]) + ' d</span>' + (nat(e).total ? chipH('vlag', 'alles', 'Unconditional: conquer everything', 'hot') : '')
    + '<span class="cpk"' + tipA('This is how close they are to surrender. Take cities with stars.') + '>' + ringH(mE, pct(mE), mE >= .75 ? 'r' : 'g') + '<small>they</small></span><span class="cpk"' + tipA('This is how close you are to surrender') + '>' + ringH(mM, pct(mM), mM >= .3 ? 'war' : 'off') + '<small>you</small></span>'
    + '<button type="button" class="btn sm' + (UI.neg === e ? ' pri' : '') + '" data-neg="' + e + '">' + ic('vrede') + 'Peace</button></div>' + (UI.neg === e ? negBlock(e) : '');
}

