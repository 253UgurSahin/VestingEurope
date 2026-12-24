'use strict';
/* ================= De schermen Acties en Overzicht =================
   Dezelfde tegels als Troepen en Opbouw (13d): een plaatje, een woord en een getal. De uitleg staat in de tooltip. */

/* ---- Acties: zes plaatjes met hun prijs in bevelpunten ---- */
const SPF = {rocket:['raket', 'Rocket'], sabot:['dyn', 'Sabotage'], blitz:['tank', 'Blitz'], mobil:['inf', 'Mobilise'], bunker:['bunker2', 'Bunker'], nuke:['bom', 'Nuclear bomb']}, SPDUR = {blitz:15, mobil:180};
function actiesH(){
  const me = G.player, n = nat(me);
  let h = headH('bevel', 'Actions', swH('act', genCfg().act, 'Who uses the actions?\nTap to switch')) + '<div class="mbs">' + barH('bevel', Math.floor(n.cp), 100, 'Command points: +0.5 per day') + '</div><div class="ttg">';
  for(const k of Object.keys(SPECIALS)){
    const sp = SPECIALS[k], st = specStatus(me, k), rem = k === 'blitz' ? n.blitz - G.day : k === 'mobil' ? (n.mobil || 0) - G.day : 0, cd = (n.cd[k] || 0) - G.day, arm = UI.armAct === k, stock = k === 'rocket' ? n.ro : k === 'nuke' ? n.nk || 0 : 0;
    h += '<button type="button" class="tt rs' + (rem > 0 ? ' on' : '') + (arm ? ' arm' : '') + (st && !(rem > 0) ? ' uit' : '') + '" data-cmd="sp:' + k + '" style="--p:' + Math.round(rem > 0 ? 100*rem/SPDUR[k] : cd > 0 && sp.cd ? 100*(1 - cd/sp.cd) : 0) + '"' + tipA(sp.name + '\n' + sp.desc + (st ? '\n' + st : '')) + '>'
      + figH(SPF[k][0]) + (stock ? '<b>' + stock + '</b>' : '') + '<small>' + (arm ? 'Again = yes' : SPF[k][1]) + '</small><span' + (n.cp < sp.cp && !(rem > 0) ? ' class="warc"' : '') + '>' + (rem > 0 ? ic('tijd') + Math.ceil(rem) : cd > 0 ? ic('tijd') + Math.ceil(cd) : ic('bevel') + sp.cp) + '</span></button>';
  }
  return h + '</div>';
}
function specTap(k){   // tegel aangetikt: meteen (blitz, mobiliseren: twee keer tikken) of eerst een plek op de kaart kiezen
  const st = specStatus(G.player, k); if(st){ UI.armAct = null; toast(SPECIALS[k].name + ': ' + st.toLowerCase(), 'war', 'bad'); return; }
  if(k === 'blitz' || k === 'mobil'){ if(UI.armAct === k){ UI.armAct = null; if(act('spec', k, null)) sfx('order'); } else UI.armAct = k; return; }
  UI.armAct = null; UI.target = k; UI.army = null; UI.fleet = null; clearSel(); UI.info = null; if(innerWidth < 900) UI.sheet = null;
}

// één doel: ring met teken en voortgang, een paar woorden, de beloning in tekens (de hele zin staat in de tip)
const DOELLOON = {cap:[['fab', '+2']], pp:[['leger', '+4']], share:[['bevel', '+50'], ['vlag', '+15%']], win:[['vlag', '+20%']], calm:[['fab', '+1']]};
function doelH(o){
  const me = G.player;
  const [t, icon, f] = o.k === 'cap' ? ['Capital of ' + cname(o.c), 'ster', 0] : o.k === 'pp' ? [NF.format(o.v) + ' production', 'fab', nat(me).ppd/o.v] : o.k === 'share' ? [Math.round(100*o.v) + '% of the map', 'prov', owned(me).length/PIDS.length/o.v]
    : o.k === 'win' ? ['Win a war', 'medaille', 0] : o.k === 'calm' ? ['3 years without a coalition', 'vrede', G.day/1096] : [o.t, 'doel', 0];
  return '<div class="drow' + (o.done ? ' done' : o.fail ? ' fail' : '') + '"' + tipA(o.t + '\n' + o.r) + '>' + ringH(o.done ? 1 : o.fail ? 0 : f, o.fail ? '×' : ic(o.done ? 'check' : icon), o.done ? 'g' : '') + '<b>' + esc(t) + '</b>' + (o.fail ? '' : (DOELLOON[o.k] || []).map(([i, n]) => '<span class="chip2">' + ic(i) + n + '</span>').join('')) + '</div>';
}

/* ---- Overzicht: hoe ver ben je, waar vecht je, wat zijn je doelen ---- */
function overzichtH(){
  const me = G.player, n = nat(me), mine = owned(me).length, wsh = winShare(), sh = mine/PIDS.length, sc = score(), rk = rankOf(sc), thr = COAL_THR(), am = maxAE(), ens = enemiesOf(me);
  let h = headH('vlag', 'Overview', '<span class="smal">' + cbtn('sheet:log', 'boek', 'Log') + cbtn('sheet:set', 'wiel', 'Menu and settings') + '</span>');
  h += '<div class="mbs">' + (G.won ? '<button type="button" class="mb2" data-act="endcard"' + tipA('You won! Tap for the final report') + '>' + ic('medaille') + '<b>won</b></button>' : '<span class="mb2 win"' + tipA('Victory: control ' + Math.round(100*wsh) + '% of the map (' + Math.ceil(PIDS.length*wsh) + ' provinces). You have ' + mine + '.') + '>' + ic('vlag') + '<b>' + Math.round(100*sh) + '%</b><small>/' + Math.round(100*wsh) + '%</small><i><i style="width:' + Math.round(100*clamp(sh/wsh, 0, 1)) + '%"></i></i></span>')
    + '<span class="mb2 medal m-' + rk.split(' ')[0].toLowerCase() + '"' + tipA('Score: land, goals and defeated countries\n' + rk) + '>' + ic('medaille') + '<b>' + sc + '</b></span></div>';
  h += dreigH();
  if(G.just) h += '<div class="alert own">' + ic('zwaard') + '<span>War goal <b>' + esc(cname(G.just.c)) + '</b></span><span class="num">' + (G.just.until - G.day) + ' d</span></div>';
  for(const x in G.wg) if(G.wg[x] >= G.day && alive(x) && !atWar(me, x)) h += '<div class="alert own">' + ic('check') + '<span>War goal ready: <b>' + esc(cname(x)) + '</b></span><span class="num">' + (G.wg[x] - G.day) + ' d</span></div>';
  for(const e of ens) h += '<div class="owb"><span class="owt">' + dotH(e) + '<b>' + esc(cname(e)) + '</b></span>' + oorlogH(e) + '</div>';
  h += '<div class="sec">' + ic('doel') + 'Goals <small>' + G.obj.filter(o => o.done).length + '/' + G.obj.length + '</small></div>' + G.obj.map(doelH).join('');
  const fear = CIDS.filter(x => x !== me && alive(x) && !atWar(x, me) && (G.ae[x] || 0) >= 5).sort((a, b) => G.ae[b] - G.ae[a]).slice(0, 6);
  h += det('dreiging', ic('agr') + 'Threat<span class="sumv' + (am.m >= thr*0.8 ? ' hotv' : '') + '">' + Math.round(am.m) + '/' + thr + '</span>', '<div class="blk">' + (fear.map(x => '<div class="aerow">' + dotH(x) + '<span class="wn">' + esc(cname(x)) + '</span>' + meter(G.ae[x], thr, G.ae[x] >= thr ? 'hot' : G.ae[x] >= thr*0.7 ? 'warn' : 'ok') + '<span class="num">' + Math.round(G.ae[x]) + '</span></div>').join('') || '<div class="empty">' + ic('check') + '<span>Nobody is afraid of you.</span></div>') + '<p class="help">Three countries above ' + thr + ': they attack together.</p></div>', am.m >= thr*0.8);
  h += treatySecH();
  const rank = CIDS.filter(alive).map(c => ({c, n:owned(c).length})).sort((a, b) => b.n - a.n).slice(0, 5);
  h += det('machten', ic('medaille') + 'Greatest powers<span class="sumv">' + esc(cname(rank[0].c)) + '</span>', '<div class="blk">' + rank.map(r => '<div class="rrow">' + dotH(r.c) + '<span class="wn">' + esc(cname(r.c)) + '</span>' + meter(r.n, rank[0].n) + '<span class="num">' + r.n + '</span></div>').join('') + '</div>', false);
  const a = achGet(), got = ACH.filter(z => a[z.id]).length;
  h += det('ach', ic('ster') + 'Achievements<span class="sumv">' + got + '/' + ACH.length + '</span>', '<div class="bdg">' + ACH.map(z => '<span class="' + (a[z.id] ? 'got' : '') + '"' + tipA(z.t + '\n' + z.d + (a[z.id] ? '\n' + a[z.id] : '')) + '>' + ic(z.ic) + '</span>').join('') + '</div>', false);
  return h + det('how', ic('info') + 'How do you play?', cmdRulesH(), false);
}
const cmdSheetH = k => k === 'prod' ? troepH() : k === 'build' ? opbouwH() : k === 'spec' ? actiesH() : k === 'dip' ? wereldH() : k === 'auto' ? autoH() : k === 'info' ? overzichtH() : k === 'ol' ? olPaneelH() : null;

/* ---- vredesconferentie: drie voorstellen, tegels voor de eisen en in tekens wat je tekent (de uitleg staat in de tips) ---- */
const CONFP = [['alles', 'kist', 'All', 'Keep everything you occupy'], ['grens', 'prov', 'Border', 'Only provinces on your border, plus reparations and an empty border strip: less aggression'], ['veilig', 'schild', 'Safe', 'No land, but reparations, disarmament and guarantees: almost no aggression']];
const SANCK = {rep:['fab', 'Factories'], trib:['tijd', 'Payments'], dem:['leger', 'Disarm'], dmz:['bunker', 'Empty border'], pact:['vrede', 'Truce'], reg:['stad', 'Friendly'], vas:['vlag', 'Vassal']};
function cmdConfH(c){
  const used = Math.round(confUsed(c)), T = confTerms(c), v = termsView(T), thr = COAL_THR(), n1 = x => NF.format(Math.round(10*x)/10);
  let r = chipT('prov', v.gain.length ? '+' + v.gain.length : 0, 'Provinces gained: ' + (v.gain.length > 12 ? v.gain.filter(p => starOf(p) > 1).slice(0, 12).map(plek).join(', ') + ' and ' + (v.gain.length - Math.min(12, v.gain.filter(p => starOf(p) > 1).length)) + ' more' : v.gain.map(plek).join(', ') || 'geen') + '\nAfter that you have ' + v.nMe + ' and ' + cname(v.o) + ' ' + v.nO, v.gain.length ? 'good' : '');
  if(v.fac) r += chipT('fab', '+' + n1(v.fac), 'Factories from their industry, once', 'good'); if(v.trib != null) r += chipT('tijd', '+' + n1(v.trib) + '/d', 'Production per day for ' + yrsTxt(v.tribDays), 'good');
  if(v.ws) r += chipT('steun', '+' + v.ws + '%', 'Your war support', 'good'); r += chipT('vrede', yrsTxt(v.days), 'Truce: no war between you for this long');
  if(v.ae) r += chipT('agr', (v.ae.v >= 0 ? '+' : '−') + Math.abs(Math.round(v.ae.v)), 'Aggression with neighbours' + (v.ae.who && v.ae.v > 0 ? ': ' + cname(v.ae.who) + ' reaches ' + Math.round(v.ae.top) + ' (coalition at ' + thr + ')' : ''), v.ae.top >= thr ? 'hot' : '');
  return '<div class="cfp"' + tipA('War points: occupied stars and destroyed divisions.\nEvery demand costs points') + '>' + ic('ster') + meter(used, c.pts, used > c.pts ? 'hot' : '') + '<b>' + used + '/' + c.pts + '</b></div>'
    + '<div class="cfv">' + CONFP.map(([k, icon, l, t]) => '<button type="button" class="btn' + (c.preset === k ? ' pri' : '') + '" data-cp="' + k + '"' + tipA(t) + '>' + ic(icon) + l + '</button>').join('') + '</div>'
    + (c.occ.length ? '<div class="pchips">' + confChips(c) + '</div>' : '')
    + '<div class="cfg">' + SANC_ORDER.map(k => { const [t, dis] = sancTxt(c, k), S = SANC[k]; return '<button type="button" class="cft' + (c.s[k] ? ' on' : '') + '" data-cx="' + k + '"' + (dis ? ' disabled' : '') + tipA(S.name + ' (' + punten(S.cost) + ')\n' + t) + '>' + ic(SANCK[k][0]) + '<span>' + SANCK[k][1] + '</span><i>' + S.cost + '</i></button>'; }).join('') + '</div>'
    + '<div class="chips cfr">' + r + '</div>'
    + '<div class="cfoot"><div class="cbtns"><button type="button" class="btn sm" data-c="back">Back</button><button type="button" class="btn pri wide" data-c="sign">' + ic('check') + 'Sign peace</button></div></div>';
}
