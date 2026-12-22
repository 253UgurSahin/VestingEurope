'use strict';
/* ================= Commandant: de schermen Acties, Wereld en Overzicht =================
   Dezelfde tegels als Troepen en Opbouw (13d): een plaatje, een woord en een getal. De uitleg staat in de tooltip. */

/* ---- Acties: zes plaatjes met hun prijs in bevelpunten ---- */
const SPF = {rocket:['raket', 'Raket'], sabot:['dyn', 'Sabotage'], blitz:['tank', 'Blitz'], mobil:['inf', 'Mobiliseren'], bunker:['bunker2', 'Bunker'], nuke:['bom', 'Kernbom']}, SPDUR = {blitz:15, mobil:180};
function actiesH(){
  const me = G.player, n = nat(me);
  let h = headH('bevel', 'Acties', swH('act', genCfg().act, 'De generaal zet zelf acties in')) + '<div class="mbs">' + barH('bevel', Math.floor(n.cp), 100, 'Bevelpunten: +0,5 per dag') + '</div><div class="ttg">';
  for(const k of Object.keys(SPECIALS)){
    const sp = SPECIALS[k], st = specStatus(me, k), rem = k === 'blitz' ? n.blitz - G.day : k === 'mobil' ? (n.mobil || 0) - G.day : 0, cd = (n.cd[k] || 0) - G.day, arm = UI.armAct === k, stock = k === 'rocket' ? n.ro : k === 'nuke' ? n.nk || 0 : 0;
    h += '<button type="button" class="tt rs' + (rem > 0 ? ' on' : '') + (arm ? ' arm' : '') + (st && !(rem > 0) ? ' uit' : '') + '" data-cmd="sp:' + k + '" style="--p:' + Math.round(rem > 0 ? 100*rem/SPDUR[k] : cd > 0 && sp.cd ? 100*(1 - cd/sp.cd) : 0) + '"' + tipA(sp.name + '\n' + sp.desc + (st ? '\n' + st : '')) + '>'
      + figH(SPF[k][0]) + (stock ? '<b>' + stock + '</b>' : '') + '<small>' + (arm ? 'Nog eens = ja' : SPF[k][1]) + '</small><span' + (n.cp < sp.cp && !(rem > 0) ? ' class="warc"' : '') + '>' + (rem > 0 ? ic('tijd') + Math.ceil(rem) : cd > 0 ? ic('tijd') + Math.ceil(cd) : ic('bevel') + sp.cp) + '</span></button>';
  }
  return h + '</div>';
}
function specTap(k){   // tegel aangetikt: meteen (blitz, mobiliseren: twee keer tikken) of eerst een plek op de kaart kiezen
  const st = specStatus(G.player, k); if(st){ UI.armAct = null; toast(SPECIALS[k].name + ': ' + st.toLowerCase(), 'war', 'bad'); return; }
  if(k === 'blitz' || k === 'mobil'){ if(UI.armAct === k){ UI.armAct = null; if(act('spec', k, null)) sfx('order'); } else UI.armAct = k; return; }
  UI.armAct = null; UI.target = k; UI.army = null; UI.fleet = null; clearSel(); UI.info = null; if(innerWidth < 900) UI.sheet = null;
}

/* ---- Wereld: landen en wat je ermee kunt ---- */
const DPF = [['nb', 'prov', 'Buren'], ['tr', 'vrede', 'Verdragen'], ['war', 'oorlog', 'Oorlog'], ['all', 'wereld', 'Alle landen']], DPT = {war:['oorlog', 'In oorlog', 'w'], ally:['schild', 'Bondgenoot', 'a'], pact:['vrede', 'Niet-aanvalsverdrag', ''], access:['pijl', 'Doorgangsrecht', 'a']};
const chipH = (icon, t, tip, cls) => '<span class="chip2' + (cls ? ' ' + cls : '') + '"' + tipA(tip) + '>' + ic(icon) + t + '</span>', dotH = c => '<span class="cdot" style="background:' + colorOf(c) + '"></span>';
function wereldH(){
  const me = G.player, nbs = new Set(neighbors(me)), F = UI.dipF || 'nb', aid = new Set(); for(const l of G.lend) if(l.from === me) aid.add(l.to); else if(l.to === me) aid.add(l.from);
  let h = headH('vrede', 'Wereld') + '<div class="dst">' + DPF.map(([k, i, l]) => '<button type="button" class="ach gt' + (F === k ? ' on' : '') + '" data-dip="f:' + k + '"' + tipA(l) + ' aria-pressed="' + (F === k) + '">' + ic(i) + (F === k ? '<b>' + l + '</b>' : '') + '</button>').join('') + '</div>';
  const rows = [];
  for(const c of CIDS){ if(c === me || !alive(c)) continue; const st = dipState(c), nb = nbs.has(c), tr = st === 'ally' || st === 'access' || st === 'pact' || aid.has(c); if(c !== UI.dipC && (F === 'nb' ? !(nb || tr || st === 'war') : F === 'tr' ? !tr : F === 'war' ? st !== 'war' : false)) continue; rows.push({c, st, nb, r:relOf(c).v, p:armyPow(c), nm:cname(c)}); }
  rows.sort((a, b) => (b.st === 'war') - (a.st === 'war') || (b.nb - a.nb) || b.p - a.p || (a.nm < b.nm ? -1 : 1));
  if(!rows.length) h += '<div class="blk empty">' + ic(F === 'war' ? 'vrede' : 'info') + '<span>' + (F === 'war' ? 'Vrede.' : F === 'tr' ? 'Nog geen verdragen.' : 'Geen landen.') + '</span></div>';
  const mp = Math.max(1, armyPow(me)); h += '<div class="dplist">';
  const vis = rows.slice(0, 60), kz = rows.find(o => o.c === UI.dipC); if(kz && !vis.includes(kz)) vis.unshift(kz);   // het land dat je koos hoort er altijd bij
  for(const o of vis){
    const c = o.c, open = UI.dipC === c, tg = (o.st !== 'neutral' && DPT[o.st] ? [DPT[o.st]] : []).concat(o.st !== 'pact' && hasPact(c) ? [DPT.pact] : [], aid.has(c) ? [['fab', 'Productiesteun', '']] : [], G.aiJust[c] != null ? [['alarm', 'Bereidt oorlog tegen jou voor', 'w']] : []);
    h += '<button type="button" class="dprow' + (open ? ' on' : '') + (o.nb ? '' : ' far') + '" data-dip="open:' + c + '" aria-expanded="' + open + '">' + dotH(c) + '<span class="wn">' + esc(o.nm) + '</span><span class="dpt">' + tg.map(([i, l, w]) => '<i class="dpb ' + w + '"' + tipA(l) + '>' + ic(i) + '</i>').join('')
      + '<i class="dpb pw"' + tipA('Leger: ' + NF.format(Math.round(10*o.p/mp)/10) + '× het jouwe') + '>' + ic('leger') + NF.format(Math.round(10*o.p/mp)/10) + '</i></span>' + (o.st === 'war' ? '<span class="dpm"></span><span class="num rh">' + pct(meterOf(c)) + '%</span>' : relBar(o.r) + '<span class="num ' + relCls(o.r) + '">' + sgn(o.r) + '</span>') + '</button>';
    if(open) h += landH(c);
  }
  return h + '</div>' + (rows.length > 60 ? '<p class="help">+' + (rows.length - 60) + ' landen: tik er een aan op de kaart.</p>' : '');
}
// alles wat je met één land kunt. Groen = ze zeggen ja, rood = nog niet (de tooltip zegt waarom).
function landH(c){
  const me = G.player, n = nat(me), d = G.day, rel = relOf(c), st = dipState(c), pm = Math.max(1, armyPow(me)), th = dipThreat(c), can = dipCanAid(c), cf = k => UI.confirm === k + ':' + c, prs = []; for(const x in G.prot) if(G.prot[x] === c && alive(x)) prs.push(cname(x));
  let h = '<div class="dpd"><div class="dpc">' + chipH('steun', sgn(rel.v), 'Relatie: ' + relWord(rel.v) + (rel.why.length ? '\n' + rel.why.map(([t, v]) => sgn(v) + ' ' + t).join('\n') : ''), relCls(rel.v)) + chipH('leger', NF.format(Math.round(10*armyPow(c)/pm)/10) + '×', 'Hun leger vergeleken met het jouwe')
    + (G.prot[c] ? chipH('schild', esc(cname(G.prot[c])), 'Beschermer: doet mee als je dit land aanvalt', dipBound(G.prot[c]) ? '' : 'hot') : '') + (prs.length ? chipH('schild', prs.length, 'Beschermt ' + prs.join(', ')) : '')
    + (th ? chipH('agr', esc(cname(th[0])), (th[1] >= 30 ? 'In oorlog met ' : 'Vreest ') + cname(th[0])) : '') + (G.aiJust[c] != null ? chipH('alarm', 'oorlog', 'Bereidt oorlog tegen jou voor', 'hot') : '') + '<span class="spc"></span><button type="button" class="cb" data-dip="go:' + c + '"' + tipA('Toon op de kaart') + '>' + ic('oog') + '</button></div>';
  if(st === 'war') return h + oorlogH(c) + '</div>';
  // tegel: s = ok (kan), x (weigert), cp (te weinig bevel), on (loopt al)
  const T = (k, icon, t, s, tip, sub, cls) => '<button type="button" class="dt ' + s + (cls ? ' ' + cls : '') + '" data-dip="' + k.replace('#', c) + '"' + (s === 'x' || s === 'cp' || s === 'on' ? ' aria-disabled="true"' : '') + tipA(tip) + '>' + ic(icon) + '<small>' + t + '</small>' + (sub ? '<span>' + sub + '</span>' : '') + '</button>';
  const E = (kind, k, icon, t, e) => { const ev = dipEval(kind, c, e), cost = DCP[kind] || 0; return T(k, icon, t, !ev.ok ? 'x' : n.cp < cost ? 'cp' : 'ok', t + ': ' + (ev.ok ? n.cp < cost ? 'te weinig bevelpunten' : 'ze zeggen ja' : evWhy(ev)) + '\n' + evTip(ev), cost ? ic('bevel') + cost : ''); };
  h += '<div class="dtg">';
  { const cdl = (G.dipCd['imp:' + c] || 0) - d, cap = ((G.relM[c] || {}).verb || 0) >= 40; h += T('imp:#', 'steun', 'Gezant', cdl > 0 || cap ? 'x' : n.cp < DCP.imp ? 'cp' : 'ok', 'Gezant sturen: relatie +12' + (cdl > 0 ? '\nWeer over ' + cdl + ' dagen' : cap ? '\nMeer kan een gezant niet doen' : ''), cdl > 0 ? ic('tijd') + cdl : ic('bevel') + DCP.imp); }
  if(hasPact(c)){ const left = G.pact[c] - d; h += left < 180 ? E('pact', 'pact:#', 'vrede', 'Verlengen') : T('pactx:#', cf('pactx') ? 'wit' : 'vrede', cf('pactx') ? 'Zeker?' : 'Pact', 'aan', 'Niet-aanvalsverdrag, nog ' + left + ' dagen\nTik om op te zeggen: vervalt na 60 dagen, relatie −15', ic('tijd') + left, cf('pactx') ? 'war' : ''); }
  else if(!isAlly(c)) h += E('pact', 'pact:#', 'vrede', 'Pact');
  if(isAlly(c)){
    for(const e of enemiesOf(me)) if(!atWar(c, e)) h += E('call', 'call:#:' + e, 'zwaard', 'Te wapen', e);
    h += T('allyx:#', cf('allyx') ? 'wit' : 'schild', cf('allyx') ? 'Zeker?' : 'Bond', 'aan', 'Bondgenoot: jullie verdedigen elkaar\nTik om op te zeggen: relatie −25, daarna 90 dagen pact', '', cf('allyx') ? 'war' : '');
  } else {
    h += hasAccess(c) ? T('accessx:#', cf('accessx') ? 'wit' : 'pijl', cf('accessx') ? 'Zeker?' : 'Doorgang', 'aan', 'Doorgangsrecht: jullie troepen mogen door elkaars land\nTik om op te zeggen: relatie −5', '', cf('accessx') ? 'war' : '') : E('access', 'access:#', 'pijl', 'Doorgang');
    h += E('ally', 'ally:#', 'schild', 'Bond');
  }
  const cur = G.lend.find(l => l.from === me && l.to === c), inc = G.lend.find(l => l.from === c && l.to === me), ask = dipEval('ask', c), ns = dipSel().length, out = G.units.filter(u => u.home === me && u.c === c).length;
  if(ask.ok) h += T('ask:#', 'fab', 'Vraag steun', 'ok', 'Zij geven je 90 dagen lang 10% van hun productie');
  if(can) h += T('fab:#', 'fab', cf('fab') ? 'Zeker?' : 'Fabriek', 'ok', 'Schenk een fabriek: relatie +10', '−1', cf('fab') ? 'war' : '');
  if(ns && isAlly(c) && enemiesOf(c).length) h += T('loan:#', 'leger', 'Leen uit', 'ok', 'Leen ' + ns + ' divisies uit: ze komen terug na de oorlog', ns);
  if(ns && can) h += T('give:#', 'leger', cf('give') ? 'Zeker?' : 'Schenk', 'ok', 'Schenk ' + ns + ' divisies voorgoed: relatie +3 per divisie', ns, cf('give') ? 'war' : '');
  if(out) h += T('recall:#', 'leger', 'Terug', 'ok', 'Roep je uitgeleende divisies terug', out);
  h += '</div>';
  if(can) h += '<div class="dst lnd"><span' + tipA('Productiesteun: een deel van je productie, 90 dagen') + '>' + ic('fab') + '</span>' + [0, 10, 20, 30].map(f => '<button type="button" class="ach gt' + ((cur ? Math.round(100*cur.f) : 0) === f ? ' on' : '') + '" data-dip="lend:' + c + ':' + f + '"><b>' + f + '%</b></button>').join('') + '</div>';
  if(inc) h += '<div class="dpc">' + chipH('fab', '+' + NF.format(inc.amt || 0) + ' · ' + (inc.until - d) + ' d', 'Zij steunen jou met productie', 'rg') + '</div>';
  return h + '</div>';
}
// één oorlog: hoe dicht zij bij overgave zijn, hoe dicht jij, en de knop om te praten
function oorlogH(e){
  const me = G.player, w = G.aggr[wk(me, e)], mE = meterOf(e), mM = meterOf(me);
  return '<div class="owr">' + '<span class="chip2"' + tipA((w ? w.a === me ? 'Jij viel aan' : 'Zij vielen aan' : 'Oorlog') + ', ' + (G.day - G.wars[wk(me, e)]) + ' dagen geleden') + '>' + ic(w && w.a !== me ? 'schild' : 'zwaard') + (G.day - G.wars[wk(me, e)]) + ' d</span>' + (nat(e).total ? chipH('vlag', 'alles', 'Onvoorwaardelijk: verover alles', 'hot') : '')
    + '<span class="cpk"' + tipA('Zo dicht zijn zij bij overgave. Neem steden met sterren in.') + '>' + ringH(mE, pct(mE), mE >= .75 ? 'r' : 'g') + '<small>zij</small></span><span class="cpk"' + tipA('Zo dicht ben jij bij overgave') + '>' + ringH(mM, pct(mM), mM >= .3 ? 'war' : 'off') + '<small>jij</small></span>'
    + '<button type="button" class="btn sm' + (UI.neg === e ? ' pri' : '') + '" data-neg="' + e + '">' + ic('vrede') + 'Vrede</button></div>' + (UI.neg === e ? negBlock(e) : '');
}

// één doel: ring met teken en voortgang, een paar woorden, de beloning in tekens (de hele zin staat in de tip)
const DOELLOON = {cap:[['fab', '+2']], pp:[['leger', '+4']], share:[['bevel', '+50'], ['vlag', '+15%']], win:[['vlag', '+20%']], calm:[['fab', '+1']]};
function doelH(o){
  const me = G.player;
  const [t, icon, f] = o.k === 'cap' ? ['Hoofdstad van ' + cname(o.c), 'ster', 0] : o.k === 'pp' ? [NF.format(o.v) + ' productie', 'fab', nat(me).ppd/o.v] : o.k === 'share' ? [Math.round(100*o.v) + '% van de kaart', 'prov', owned(me).length/PIDS.length/o.v]
    : o.k === 'win' ? ['Win een oorlog', 'medaille', 0] : o.k === 'calm' ? ['3 jaar geen coalitie', 'vrede', G.day/1096] : [o.t, 'doel', 0];
  return '<div class="drow' + (o.done ? ' done' : o.fail ? ' fail' : '') + '"' + tipA(o.t + '\n' + o.r) + '>' + ringH(o.done ? 1 : o.fail ? 0 : f, o.fail ? '×' : ic(o.done ? 'check' : icon), o.done ? 'g' : '') + '<b>' + esc(t) + '</b>' + (o.fail ? '' : (DOELLOON[o.k] || []).map(([i, n]) => '<span class="chip2">' + ic(i) + n + '</span>').join('')) + '</div>';
}

/* ---- Overzicht: hoe ver ben je, waar vecht je, wat zijn je doelen ---- */
function overzichtH(){
  const me = G.player, n = nat(me), mine = owned(me).length, wsh = winShare(), sh = mine/PIDS.length, sc = score(), rk = rankOf(sc), thr = COAL_THR(), am = maxAE(), ens = enemiesOf(me);
  let h = headH('vlag', 'Overzicht', '<span class="smal">' + cbtn('sheet:log', 'boek', 'Logboek') + cbtn('sheet:set', 'wiel', 'Menu en instellingen') + '</span>');
  h += '<div class="mbs">' + (G.won ? '<button type="button" class="mb2" data-act="endcard"' + tipA('Gewonnen! Tik voor de eindkaart') + '>' + ic('medaille') + '<b>gewonnen</b></button>' : '<span class="mb2 win"' + tipA('Overwinning: beheers ' + Math.round(100*wsh) + '% van de kaart (' + Math.ceil(PIDS.length*wsh) + ' provincies). Je hebt er ' + mine + '.') + '>' + ic('vlag') + '<b>' + Math.round(100*sh) + '%</b><small>/' + Math.round(100*wsh) + '%</small><i><i style="width:' + Math.round(100*clamp(sh/wsh, 0, 1)) + '%"></i></i></span>')
    + '<span class="mb2 medal m-' + rk.split(' ')[0].toLowerCase() + '"' + tipA('Score: gebied, doelen en verslagen landen\n' + rk) + '>' + ic('medaille') + '<b>' + sc + '</b></span></div>';
  for(const x of Object.keys(G.aiJust || {})) if(alive(x) && !atWar(x, me)) h += '<div class="alert">' + ic('alarm') + '<span><b>' + esc(cname(x)) + '</b> bereidt oorlog voor</span><span class="num">' + (G.aiJust[x] > G.day ? (G.aiJust[x] - G.day) + ' d' : 'nu') + '</span></div>';
  if(G.just) h += '<div class="alert own">' + ic('zwaard') + '<span>Oorlogsdoel <b>' + esc(cname(G.just.c)) + '</b></span><span class="num">' + (G.just.until - G.day) + ' d</span></div>';
  for(const x in G.wg) if(G.wg[x] >= G.day && alive(x) && !atWar(me, x)) h += '<div class="alert own">' + ic('check') + '<span>Oorlogsdoel klaar: <b>' + esc(cname(x)) + '</b></span><span class="num">' + (G.wg[x] - G.day) + ' d</span></div>';
  h += peaceAlertsH();
  for(const e of ens) h += '<div class="owb"><span class="owt">' + dotH(e) + '<b>' + esc(cname(e)) + '</b></span>' + oorlogH(e) + '</div>';
  h += '<div class="sec">' + ic('doel') + 'Doelen <small>' + G.obj.filter(o => o.done).length + '/' + G.obj.length + '</small></div>' + G.obj.map(doelH).join('');
  const fear = CIDS.filter(x => x !== me && alive(x) && !atWar(x, me) && (G.ae[x] || 0) >= 5).sort((a, b) => G.ae[b] - G.ae[a]).slice(0, 6);
  h += det('dreiging', ic('agr') + 'Dreiging<span class="sumv' + (am.m >= thr*0.8 ? ' hotv' : '') + '">' + Math.round(am.m) + '/' + thr + '</span>', '<div class="blk">' + (fear.map(x => '<div class="aerow">' + dotH(x) + '<span class="wn">' + esc(cname(x)) + '</span>' + meter(G.ae[x], thr, G.ae[x] >= thr ? 'hot' : G.ae[x] >= thr*0.7 ? 'warn' : 'ok') + '<span class="num">' + Math.round(G.ae[x]) + '</span></div>').join('') || '<div class="empty">' + ic('check') + '<span>Niemand is bang voor je.</span></div>') + '<p class="help">Drie landen boven ' + thr + ' = coalitie tegen jou.</p></div>', am.m >= thr*0.8);
  if(fxeTrAll(me).length || Object.keys(G.tr || {}).length || Object.keys(G.truce || {}).length) h += treatySecH();
  const rank = CIDS.filter(alive).map(c => ({c, n:owned(c).length})).sort((a, b) => b.n - a.n).slice(0, 5);
  h += det('machten', ic('medaille') + 'Grootste machten<span class="sumv">' + esc(cname(rank[0].c)) + '</span>', '<div class="blk">' + rank.map(r => '<div class="rrow">' + dotH(r.c) + '<span class="wn">' + esc(cname(r.c)) + '</span>' + meter(r.n, rank[0].n) + '<span class="num">' + r.n + '</span></div>').join('') + '</div>', false);
  const a = achGet(), got = ACH.filter(z => a[z.id]).length;
  h += det('ach', ic('ster') + 'Onderscheidingen<span class="sumv">' + got + '/' + ACH.length + '</span>', '<div class="bdg">' + ACH.map(z => '<span class="' + (a[z.id] ? 'got' : '') + '"' + tipA(z.t + '\n' + z.d + (a[z.id] ? '\n' + a[z.id] : '')) + '>' + ic(z.ic) + '</span>').join('') + '</div>', false);
  return h + det('how', ic('info') + 'Hoe werkt het?', cmdRulesH(), false);
}
const cmdSheetH = k => k === 'prod' ? troepH() : k === 'build' ? opbouwH() : k === 'spec' ? actiesH() : k === 'dip' ? wereldH() : k === 'info' ? overzichtH() : k === 'ol' ? olPaneelH() : null;

/* ---- vredesconferentie: drie voorstellen, tegels voor de eisen en in tekens wat je tekent (de uitleg staat in de tips) ---- */
const CONFP = [['alles', 'kist', 'Alles', 'Houd alles wat je bezet'], ['grens', 'prov', 'Grens', 'Alleen provincies aan je grens, plus herstel en een lege grensstrook: minder agressie'], ['veilig', 'schild', 'Veilig', 'Geen land, wel herstel, ontwapening en garanties: bijna geen agressie']];
const SANCK = {rep:['fab', 'Fabrieken'], trib:['tijd', 'Betalen'], dem:['leger', 'Ontwapen'], dmz:['bunker', 'Lege grens'], pact:['vrede', 'Bestand'], reg:['stad', 'Bevriend'], vas:['vlag', 'Vazal']};
function cmdConfH(c){
  const used = confUsed(c), T = confTerms(c), v = termsView(T), thr = COAL_THR(), n1 = x => NF.format(Math.round(10*x)/10), punt = n => n + (n === 1 ? ' punt' : ' punten');
  let r = chipT('prov', v.gain.length ? '+' + v.gain.length : 0, 'Provincies erbij: ' + (v.gain.map(plek).join(', ') || 'geen') + '\nDaarna heb jij er ' + v.nMe + ' en ' + cname(v.o) + ' ' + v.nO, v.gain.length ? 'good' : '');
  if(v.fac) r += chipT('fab', '+' + n1(v.fac), 'Fabrieken uit hun industrie, eenmalig', 'good'); if(v.trib != null) r += chipT('tijd', '+' + n1(v.trib) + '/d', 'Productie per dag, ' + yrsTxt(v.tribDays) + ' lang', 'good');
  if(v.ws) r += chipT('steun', '+' + v.ws + '%', 'Jouw oorlogssteun', 'good'); r += chipT('vrede', yrsTxt(v.days), 'Bestand: zo lang geen oorlog tussen jullie');
  if(v.ae) r += chipT('agr', (v.ae.v >= 0 ? '+' : '−') + Math.abs(Math.round(v.ae.v)), 'Agressie bij de buren' + (v.ae.who && v.ae.v > 0 ? ': ' + cname(v.ae.who) + ' komt op ' + Math.round(v.ae.top) + ' (coalitie bij ' + thr + ')' : ''), v.ae.top >= thr ? 'hot' : '');
  return '<div class="cfp"' + tipA('Oorlogspunten: bezette sterren en vernietigde divisies.\nElke eis kost punten') + '>' + ic('ster') + meter(used, c.pts, used > c.pts ? 'hot' : '') + '<b>' + used + '/' + c.pts + '</b></div>'
    + '<div class="cfv">' + CONFP.map(([k, icon, l, t]) => '<button type="button" class="btn' + (c.preset === k ? ' pri' : '') + '" data-cp="' + k + '"' + tipA(t) + '>' + ic(icon) + l + '</button>').join('') + '</div>'
    + (c.occ.length ? '<div class="pchips">' + c.occ.slice().sort((x, y) => starOf(y) - starOf(x)).map(p => '<button type="button" class="pchip' + (c.sel.has(p) ? ' on' : '') + '" data-cpp="' + p + '"' + tipA(plek(p) + ' houden: ' + punt(starOf(p))) + '>' + esc(plek(p)) + starsH(starOf(p)) + '</button>').join('') + '</div>' : '')
    + '<div class="cfg">' + SANC_ORDER.map(k => { const [t, dis] = sancTxt(c, k), S = SANC[k]; return '<button type="button" class="cft' + (c.s[k] ? ' on' : '') + '" data-cx="' + k + '"' + (dis ? ' disabled' : '') + tipA(S.name + ' (' + punt(S.cost) + ')\n' + t) + '>' + ic(SANCK[k][0]) + '<span>' + SANCK[k][1] + '</span><i>' + S.cost + '</i></button>'; }).join('') + '</div>'
    + '<div class="chips cfr">' + r + '</div>'
    + '<div class="cfoot"><div class="cbtns"><button type="button" class="btn sm" data-c="back">Terug</button><button type="button" class="btn pri wide" data-c="sign">' + ic('check') + 'Teken vrede</button></div></div>';
}
