'use strict';
/* ================= strategische stand: legers met generaals, fronten en slagplannen ================= */
/* Zoals in Hearts of Iron: je divisies zitten in legers. Elk leger heeft een generaal (vaardigheid 1-5, één eigenschap, ervaring),
   een houding (aanval, evenwicht, verdediging), een front (het land waartegen het vecht of zich opstelt) en eventueel een slagplan:
   een doelprovincie waar de aanval naartoe gaat. De generaal-AI voert elk leger apart uit. Nieuwe divisies gaan naar het kleinste leger. */
let FRONT_ONLY = null, ARMYOF = new Map();
const GEN_NM = ['Van Dijk', 'De Wit', 'Bakker', 'Visser', 'Smit', 'Mulder', 'De Boer', 'Hendriks', 'Dekker', 'Brouwer', 'Kramer', 'Vermeulen', 'Peeters', 'Jacobs', 'Willems', 'Claes', 'Maes', 'Janssens', 'Wouters', 'Dubois', 'Lambert', 'Moreau', 'Schulz', 'Keller', 'Brandt', 'Weber', 'Novak', 'Horvat', 'Kowalski', 'Nowak', 'Rossi', 'Bianchi', 'Ortega', 'Navarro', 'Lindqvist', 'Berg', 'Hansen', 'Larsen', 'Murphy', 'Kelly', 'Walsh', 'Hughes', 'Grant', 'Sinclair'];
const GEN_TR = {off:['Offensief', '+10% aanval', 'zwaard'], def:['Verdediger', '+10% verdediging', 'schild'], pan:['Pantserleider', 'pantser en gemotoriseerd +12% aanval', 'tank'], log:['Logisticus', 'herstel +50%, minder slijtage', 'prov'], ber:['Bergstrijder', '+15% in bergen en heuvels', 'berg']};
const GEN_RK = ['Kolonel', 'Generaal-majoor', 'Luitenant-generaal', 'Generaal', 'Veldmaarschalk'];
const ARMY_COL = ['#D6B35C', '#8FB0C8', '#C77B5A', '#9BBF6A', '#B48AC8', '#D0C08A', '#7FB8A8', '#C88A8A'];
const stratOn = () => !!(G && SET.strat && !SET.easy && G.armies);
function stratGen(){
  const used = new Set((G.armies || []).map(a => a.gen.nm)), pool = GEN_NM.filter(n => !used.has(n)), k = (G.aid || 0) * 7 + G.nid + G.day;
  const nm = pool.length ? pool[k % pool.length] : 'Reserve', tk = Object.keys(GEN_TR);
  return {nm, sk:1 + (k % 3), tr:tk[(k * 3 + nm.length) % tk.length], xp:0};
}
function stratNewArmy(ids){ G.aid = (G.aid || 0) + 1; return {id:G.aid, nm:G.aid + 'e Leger', gen:stratGen(), ids:ids.slice(), front:null, goal:null, mode:'bal', col:ARMY_COL[(G.aid - 1) % ARMY_COL.length]}; }
function stratInit(){
  if(!G) return;
  G.armies ||= [];
  const me = G.player;
  if(!G.armies.length){   // begin: twee legers, verdeeld van west naar oost
    const us = G.units.filter(u => u.c === me).sort((a, b) => P[a.loc].a[0] - P[b.loc].a[0]), h = Math.ceil(us.length / 2);
    G.armies.push(stratNewArmy(us.slice(0, h).map(u => u.id)));
    if(us.length >= 6) G.armies.push(stratNewArmy(us.slice(h).map(u => u.id)));
  }
  const n = nat(me); if(!n.auto){ n.auto = true; for(const u of G.units) if(u.c === me){ u.man = false; u.g = null; } }
  navInit(); resInit(); infraInit();
  stratSync();
}
function stratSync(){
  if(!G || !G.armies) return;
  const me = G.player, mineU = new Map(); for(const u of G.units) if(u.c === me) mineU.set(u.id, u);
  const seen = new Set();
  for(const a of G.armies) a.ids = a.ids.filter(id => { if(!mineU.has(id) || seen.has(id)) return false; seen.add(id); return true; });
  if(!G.armies.length) G.armies.push(stratNewArmy([]));
  for(const [id] of mineU) if(!seen.has(id)){ let m = G.armies[0]; for(const a of G.armies) if(a.ids.length < m.ids.length) m = a; m.ids.push(id); }
  ARMYOF = new Map(); for(const a of G.armies) for(const id of a.ids) ARMYOF.set(id, a);
  for(const a of G.armies){
    if(a.front && (!G.nations[a.front] || !alive(a.front))){ a.front = null; a.goal = null; }
    if(a.goal && G.ctrl[a.goal] === me){ toast(a.nm + ': doel ' + P[a.goal].n + ' bereikt', 'good', 'goal' + a.id); a.goal = null; }
    if(a.ord && a.ids.every(id => { const u = mineU.get(id); return !u || (!u.path.length && !u.att); })) a.ord = null;
  }
}
// gevechtswaarde: vaardigheid +3% per niveau, eigenschap erbovenop
function genMul(u, att, p){
  if(!SET.strat || SET.easy || u.c !== G.player || !ARMYOF.size) return 1;
  const a = ARMYOF.get(u.id); if(!a) return 1;
  const g = a.gen; let m = 1 + 0.03 * g.sk + 0.03 * resLv('doc');
  if(att && g.tr === 'off') m += 0.1;
  if(!att && g.tr === 'def') m += 0.1;
  if(att && g.tr === 'pan' && (u.t === 'tank' || u.t === 'mot')) m += 0.12;
  if(g.tr === 'ber' && p && (TER[p] === 'm' || TER[p] === 'h')) m += 0.15;
  return m;
}
// elke twee dagen: per leger de generaal-AI, met de eigen houding, het eigen front en het slagplan
function stratArmies(){
  const me = G.player; stratSync();
  const saveU = UBY[me], saveG = G.gen, base = Object.assign({}, genCfg());
  try{
    for(const a of G.armies){
      if(!a.ids.length || a.ctl === 'zelf') continue;   // zelf bestuurd: de generaal blijft eraf
      UBY[me] = a.ids.map(unitById).filter(Boolean);
      const atw = !!(a.front && atWar(me, a.front));
      G.gen = Object.assign({}, base, {mode:a.mode, focus:atw ? a.front : null, prep:!atw && a.front ? a.front : null, goal:atw ? a.goal : null});
      FRONT_ONLY = atw ? a.front : null;
      aiArmy(me);
    }
  } finally { UBY[me] = saveU; G.gen = saveG; FRONT_ONLY = null; }
  // ervaring: wie vecht, leert; bij genoeg ervaring een bevordering
  const fought = new Set(); for(const b of G.battles) for(const u of IDX[b.t] || []) if(u.c === me && ARMYOF.has(u.id)) fought.add(ARMYOF.get(u.id));
  for(const b of G.battles){ if(b.att !== me) continue; for(const u of IDX[b.from] || []) if(u.att === b.t && ARMYOF.has(u.id)) fought.add(ARMYOF.get(u.id)); }
  for(const a of fought){ const g = a.gen; g.xp += 2; if(g.sk < 5 && g.xp >= 40 * g.sk){ g.xp = 0; g.sk++; toast(a.nm + ': ' + g.nm + ' bevorderd tot ' + GEN_RK[g.sk - 1], 'good', 'promo' + a.id); } }
}
function stratGoalAt(p){
  const a = (G.armies || []).find(x => x.id === UI.army); UI.armyGoal = false;
  if(!a){ renderAll(); return; }
  if(G.ctrl[p] === G.player){ toast('Kies een vijandelijke provincie als doel', '', 'goal'); renderAll(); return; }
  a.goal = p; if(!a.front || G.ctrl[p] !== a.front) a.front = G.ctrl[p];
  sfx('order'); toast(a.nm + ': slagplan naar ' + P[p].n + (atWar(G.player, a.front) ? '' : ' (eerst in oorlog komen: tot dan stelt het leger zich op aan de grens)'), 'good', 'goal');
  overDirty = true; stripSig = null; renderAll();
}
// kaart: per leger een pijl van het zwaartepunt van zijn divisies naar het doel
function drawArmies(ctx, u1){
  for(const a of G.armies){
    const tg = a.ctl === 'zelf' ? a.ord : a.goal;
    if(!tg || !P[tg] || !a.ids.length) continue;
    let x = 0, y = 0, n = 0; for(const id of a.ids){ const u = unitById(id); if(!u) continue; x += P[u.loc].a[0]; y += P[u.loc].a[1]; n++; }
    if(!n) continue;
    const A = toScreen(x/n, y/n), B = toScreen(P[tg].a[0], P[tg].a[1]), dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy); if(L < 20) continue;
    const ux = dx/L, uy = dy/L, hw = 9*u1, hl = 16*u1, mx = (A[0] + B[0])/2 - uy*L*0.12, my = (A[1] + B[1])/2 + ux*L*0.12;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for(const [w, col] of [[9*u1, 'rgba(10,10,6,.55)'], [5.5*u1, a.col]]){
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.quadraticCurveTo(mx, my, B[0] - ux*hl*0.8, B[1] - uy*hl*0.8); ctx.stroke();
    }
    const bx = B[0] - ux*hl, by = B[1] - uy*hl;
    ctx.beginPath(); ctx.moveTo(B[0], B[1]); ctx.lineTo(bx - uy*hw, by + ux*hw); ctx.lineTo(bx + uy*hw, by - ux*hw); ctx.closePath();
    ctx.fillStyle = a.col; ctx.fill(); ctx.lineWidth = 1.5*u1; ctx.strokeStyle = 'rgba(10,10,6,.8)'; ctx.stroke();
    ctx.font = '600 ' + (11*u1).toFixed(1) + 'px ' + FONT_UI; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(10,10,6,.85)'; ctx.strokeText(a.nm.toUpperCase(), A[0], A[1] - 16*u1); ctx.fillStyle = a.col; ctx.fillText(a.nm.toUpperCase(), A[0], A[1] - 16*u1);
    ctx.restore();
  }
}

/* ---- strategische stand: productielijnen en uitrusting ----
   Je fabrieken staan op lijnen. Een lijn voor uitrusting vult de voorraad; een lijn voor vliegtuigen levert eskaders; de civiele lijn
   bouwt fabrieken en onderzoek (de gewone wachtrij). Een nieuwe lijn begint op 30% efficiëntie en groeit naar 100%. Divisies train je
   uit de voorraad (20 dagen); herstel na gevechten kost ook uitrusting, dus bij een tekort blijven divisies verzwakt. */
const EQ = {gun:['Infanteriewapens', 12, 'inf'], art:['Artillerie', 18, 'art'], mot:['Vrachtwagens', 20, 'mot'], tank:['Pantser', 34, 'tank'], aa:['Luchtafweer', 15, 'aa']};
const BATEQ = {inf:{gun:1}, mar:{gun:1.7}, para:{gun:2}, art:{art:1}, mot:{mot:1}, tank:{tank:1}, aa:{aa:1}};
const LINE_K = {gun:'Infanteriewapens', art:'Artillerie', mot:'Vrachtwagens', tank:'Pantser', aa:'Luchtafweer', fi:'Jagers', cas:'Grondaanval', bo:'Bommenwerpers', dd:'Torpedobootjagers', cr:'Kruisers', bb:'Slagschepen', sub:'Onderzeeboten', civ:'Civiel: bouw en onderzoek'};
const LINE_IC = {gun:'inf', art:'art', mot:'mot', tank:'tank', aa:'aa', fi:'fi', cas:'cas', bo:'bo', dd:'dd', cr:'cr', bb:'bb', sub:'sub', civ:'fab'};
const TRAIN_D = 20;
const stratF = () => Math.max(1, Math.round(slotTot(G.player)[0]));
function stratProdInit(){
  G.stock ||= {gun:30, art:8, mot:4, tank:2, aa:2};
  G.train ||= [];
  if(!G.lines){ const F = stratF(); G.lines = [{k:'gun', f:Math.max(1, Math.round(F*0.35)), eff:1, p:0}, {k:'art', f:Math.max(1, Math.round(F*0.15)), eff:1, p:0}, {k:'fi', f:Math.max(0, Math.round(F*0.1)), eff:1, p:0}, {k:'civ', f:Math.max(1, Math.round(F*0.3)), eff:1, p:0}]; stratFit(); }
}
function stratFit(){   // meer toegewezen dan er fabrieken zijn: van onderen af inkorten
  const F = stratF(); let tot = 0; for(const L of G.lines) tot += L.f;
  for(let i = G.lines.length - 1; i >= 0 && tot > F; i--){ const d = Math.min(G.lines[i].f, tot - F); G.lines[i].f -= d; tot -= d; }
}
const eqNeed = tp => { const c = compByKey(tp), r = {}; for(const b in c) for(const e in BATEQ[b] || {}) r[e] = (r[e] || 0) + c[b] * BATEQ[b][e]; return r; };
function stratCanTrain(tp){
  const me = G.player, need = eqNeed(tp);
  if((UCNT[me] || 0) + G.train.length >= armyCap(me)) return 'Legerlimiet bereikt (' + armyCap(me) + ')';
  for(const e in need) if((G.stock[e] || 0) < need[e] - 1e-9) return 'Te weinig ' + EQ[e][0].toLowerCase() + ': ' + Math.floor(G.stock[e] || 0) + ' van ' + Math.ceil(need[e]);
  return '';
}
function stratTrain(tp){ if(stratCanTrain(tp)) return false; const need = eqNeed(tp); for(const e in need) G.stock[e] -= need[e]; G.train.push({tp, d:TRAIN_D}); return true; }
// per dag (vanuit economy): verdeelt de productie over de lijnen; geeft het civiele deel terug voor de wachtrij
function stratEconomy(n){
  stratProdInit(); stratFit();
  const me = G.player, F = stratF(), per = n.ppd * (1 - navRaid(me)) / F; let civ = 0;
  G.short = {};
  for(const L of G.lines){
    if(!L.f) continue;
    const out = per * L.f * L.eff * (1 + 0.05 * resLv('ind')); L.eff = Math.min(1, L.eff + 0.01 + 0.004 * resLv('ind'));
    if(L.k === 'civ') civ += out;
    else if(EQ[L.k]) G.stock[L.k] = (G.stock[L.k] || 0) + out / EQ[L.k][1];
    else if(NSHIP[L.k]){ const cost = NSHIP[L.k][1]; L.p = Math.min(cost * 3, (L.p || 0) + out); while(L.p >= cost){ L.p -= cost; navAddShip(L.k); } }
    else if(ITEMS[L.k]){ const cost = itemCost(me, L.k); L.p = Math.min(cost * 3, (L.p || 0) + out); if(L.p >= cost && (ACNT[me] || 0) < airCap(me)){ L.p -= cost; complete(me, L.k); ACNT[me] = (ACNT[me] || 0) + 1; } }
  }
  // opleiding: na twintig dagen staat de divisie klaar
  for(const t of G.train) t.d--;
  while(G.train.length && G.train[0].d <= 0 && (UCNT[me] || 0) < armyCap(me)){ const t = G.train.shift(); complete(me, t.tp); UCNT[me] = (UCNT[me] || 0) + 1; }
  return infraBuild(civ);
}
// herstel kost uitrusting naar rato van het ontwerp; een tekort remt het herstel
function stratHeal(u, amt){
  if(!stratOn() || u.c !== G.player || !G.stock) return amt;
  const a = ARMYOF.get(u.id); if(a && a.gen.tr === 'log') amt *= 1.5;
  amt *= 1 + 0.2 * resLv('log');
  amt = Math.min(amt, 100 - u.hp); if(amt <= 0) return 0;
  const need = eqNeed(u.tp); let f = 1;
  for(const e in need){ const v = need[e] * amt / 100; if(v > 0) f = Math.min(f, (G.stock[e] || 0) / v); }
  f = clamp(f, 0, 1);
  for(const e in need){ G.stock[e] = Math.max(0, (G.stock[e] || 0) - need[e] * amt / 100 * f); if(f < 1) (G.short ||= {})[e] = 1; }
  return amt * f;
}
// de generaal regelt de productie (instelbaar): lijnen in verhouding, en traint divisies zodra de voorraad het toelaat
function stratAutoProd(){
  stratProdInit();
  const me = G.player, F = stratF(), war = enemiesOf(me).length > 0, f = nat(me).f || 0;
  if((G.prodT || 0) <= G.day){
    G.prodT = G.day + 6;
    const want = {gun:0.3, art:0.15, tank:f >= 3 ? 0.12 : 0.04, mot:f >= 4 ? 0.07 : 0.03, aa:0.04, fi:0.1, cas:war ? 0.06 : 0.03, civ:war ? 0.12 : 0.3};
    // tekort aan iets: die lijn krijgt er wat bij
    for(const e in G.short || {}) if(want[e] != null) want[e] += 0.08;
    if(G.navy && navCoast(me).length){   // marine: jagers en onderzeeboten; zware schepen alleen voor grote industrielanden
      const navW = enemiesOf(me).some(e => navCoast(e).length) ? 1.6 : 1;
      want.dd = 0.035 * navW; want.sub = 0.035 * navW; if(f >= 4) want.cr = 0.025 * navW; if(f >= 7) want.bb = 0.02 * navW;
      if(navRaid(me) > 0.03) want.dd += 0.06;
    }
    let sum = 0; for(const k in want) sum += want[k];
    const alloc = {}, rest = []; let used = 0; for(const k in want){ const x = F * want[k] / sum; alloc[k] = Math.floor(x); used += alloc[k]; rest.push([k, x - alloc[k]]); }
    rest.sort((a, b) => b[1] - a[1]); for(const [k] of rest) if(used < F){ alloc[k]++; used++; }
    for(const k in alloc){ let L = G.lines.find(x => x.k === k); if(!L && alloc[k] > 0){ L = {k, f:0, eff:0.3, p:0}; G.lines.push(L); } if(L) L.f = alloc[k]; }
    G.lines = G.lines.filter(L => L.f > 0);
    infraAuto();
    const n = nat(me);
    if(!n.q.some(q => q.k === 'fab') && fabSpots(me) > 0 && n.q.length < 3) n.q.push({k:'fab', p:0});
  }
  // trainen: infanterie als basis, pantser/artillerie/gemotoriseerd zodra die uitrusting er ruim is
  for(let i = 0; i < 4; i++){
    const st = G.stock, paraW = f >= 3 && (UBY[me] || []).filter(u => u.t === 'para').length + G.train.filter(t => t.tp === 'para').length < 1 + Math.floor(F / 12), pick = paraW && (st.gun || 0) >= 6 ? 'para' : (st.tank || 0) >= 8 && (st.mot || 0) >= 3 ? 'tank' : (st.art || 0) >= 7 && (st.gun || 0) >= 6 ? 'art' : (st.mot || 0) >= 8 && (st.tank || 0) >= 2 ? 'mot' : 'inf';
    if(!stratTrain(pick) && !(pick !== 'inf' && stratTrain('inf'))) break;
  }
}
function trainH(){
  stratProdInit();
  const me = G.player; let h = '';
  const tps = ['inf', 'art', 'mot', 'tank', 'mar', 'para'].concat((G.tmpl || []).map((t, i) => 'p' + i));
  h += '<div class="sec">Divisies trainen<span class="sr">' + ((UCNT[me] || 0) + G.train.length) + '/' + armyCap(me) + '</span></div><div class="sptr">' + tps.map(tp => {
    const why = stratCanTrain(tp), need = eqNeed(tp), nm = tp[0] === 'p' && tp.length <= 3 ? ((G.tmpl[+tp.slice(1)] || {}).name || 'Ontwerp') : FIXT[tp].name;
    return '<button class="tile spd" data-sp="train:' + tp + '"' + (why ? ' disabled' : '') + ' title="' + esc(why || 'Trainen: ' + TRAIN_D + ' dagen') + '"><span class="tico">' + ic(domOfKey(tp)) + '</span><span class="tn">' + esc(nm) + '</span>' + '<span class="tstat">' + (why && why.startsWith('Legerlimiet') ? '<span class="sho">' + ic('leger') + 'limiet</span>' : Object.keys(need).map(e => (G.stock[e] || 0) < need[e] - 1e-9 ? '<span class="sho">' + ic(EQ[e][2]) + Math.floor(G.stock[e] || 0) + '/' + Math.ceil(need[e]) + '</span>' : ic(EQ[e][2]) + Math.ceil(need[e])).join(' ')) + '</span>' + '</button>'; }).join('') + '</div>';
  if(G.train.length) h += '<div class="spq">' + G.train.map(t => '<span>' + ic(domOfKey(t.tp)) + t.d + ' d</span>').join('') + '</div>';
  return h;
}
function buildH(){
  stratProdInit();
  const me = G.player, n = nat(me); let h = '';
  h += infraH();
  h += '<div class="sec">Civiele wachtrij<span class="sr">fabrieken</span></div><div class="spq">' + (n.q.length ? n.q.slice(0, 6).map(q => '<span>' + ic(ITEMS[q.k] && ITEMS[q.k].kind === 'fab' ? 'fab' : 'tech') + Math.round(100 * q.p / itemCost(me, q.k)) + '%</span>').join('') : '<span class="mut">leeg</span>')
    + '<button class="btn sm" data-sp="fab"' + (fabSpots(me) > 0 && n.q.length < 10 ? '' : ' disabled') + '>' + ic('fab') + '+ Fabriek</button></div>';
  return h;
}
function stratProdH(){
  stratProdInit();
  const me = G.player, n = nat(me), F = stratF(); let used = 0; for(const L of G.lines) used += L.f;
  const per = n.ppd / F, auto = G.prodAuto !== false;
  let h = '<div class="spt"><span class="spf" title="Fabrieken: elke fabriek levert ' + NF.format(per) + ' productie per dag">' + ic('fab') + '<b>' + used + '/' + F + '</b><small>fabrieken in gebruik</small></span>'
    + '<label class="spa" title="De generaal verdeelt de fabrieken en traint divisies zodra de voorraad het toelaat"><input type="checkbox" data-sp="auto"' + (auto ? ' checked' : '') + '> Generaal regelt de productie</label></div>' + distH();
  h += '<div class="sec">Productielijnen</div><div class="spl">' + G.lines.map((L, i) => {
    const out = per * L.f * L.eff, unit = EQ[L.k] ? NF.format(out / EQ[L.k][1] * 30) + '/mnd' : ITEMS[L.k] ? NF.format(out * 30 / itemCost(me, L.k)) + ' eskader/mnd' : NSHIP[L.k] ? NF.format(out * 30 / NSHIP[L.k][1]) + ' schip/mnd' : NF.format(out) + '/dag';
    return '<div class="spr"><span class="spi">' + ic(LINE_IC[L.k]) + '</span><span class="spn"><b>' + LINE_K[L.k] + '</b><small><i class="speb"><i style="width:' + Math.round(L.eff*100) + '%"></i></i>' + Math.round(L.eff*100) + '% · ' + unit + '</small></span>'
      + '<button class="btn sm" data-sp="f:' + i + ':-1"' + (L.f ? '' : ' disabled') + ' aria-label="Een fabriek minder">−</button><b class="spc">' + L.f + '</b><button class="btn sm" data-sp="f:' + i + ':1"' + (used < F ? '' : ' disabled') + ' aria-label="Een fabriek meer">+</button></div>'; }).join('')
    + '</div><div class="spadd">' + Object.keys(LINE_K).filter(k => !G.lines.some(L => L.k === k) && (k !== 'tank' || true)).map(k => '<button class="btn sm" data-sp="add:' + k + '" title="Nieuwe lijn: ' + LINE_K[k] + '">' + ic(LINE_IC[k]) + '+</button>').join('') + '</div>';
  h += '<div class="sec">Voorraad</div><div class="spst">' + Object.keys(EQ).map(e => '<span class="' + ((G.short || {})[e] ? 'warc' : '') + '" title="' + EQ[e][0] + ((G.short || {})[e] ? ': tekort, divisies herstellen trager' : '') + '">' + ic(EQ[e][2]) + '<b>' + Math.floor(G.stock[e] || 0) + '</b></span>').join('') + '</div>';
  return h;
}
$('sheet').addEventListener('click', e => {
  const b = e.target.closest('[data-sp]'); if(!b || !G || b.disabled || b.tagName === 'INPUT') return;
  sfx('tap'); const v = b.dataset.sp.split(':'), me = G.player;
  if(v[0] === 'f'){ const L = G.lines[+v[1]], F = stratF(); let used = 0; for(const x of G.lines) used += x.f; const d = +v[2]; if(L && (d < 0 ? L.f > 0 : used < F)){ L.f += d; G.prodAuto = false; } }
  else if(v[0] === 'add'){ G.lines.push({k:v[1], f:0, eff:0.3, p:0}); G.prodAuto = false; }
  else if(v[0] === 'train'){ if(stratTrain(v[1])) toast('Divisie in opleiding: klaar over ' + TRAIN_D + ' dagen', 'good', 'train'); }
  else if(v[0] === 'fab'){ const n = nat(me); n.q.push({k:'fab', p:0}); }
  else if(v[0] === 'imode'){ UI.sheet = null; setMode('inf'); toast('Tik op een eigen provincie om er wegen aan te leggen', '', 'infra'); }
  else if(v[0] === 'res'){ if(resStart(v[1])) G.resAuto = false; }
  else if(v[0] === 'rstop'){ G.res.slots = G.res.slots.filter(x => x.k !== v[1]); G.resAuto = false; }
  sheetSig = ''; renderAll();
});
$('sheet').addEventListener('click', e => {
  const b = e.target.closest('[data-scr]'); if(!b || !G) return;
  sfx('tap'); const v = b.dataset.scr;
  if(v.startsWith('army:')){ UI.army = +v.slice(5); UI.fleet = null; UI.airp = false; UI.sheet = null; }
  else if(v.startsWith('fleet:')){ UI.fleet = +v.slice(6); UI.army = null; UI.airp = false; UI.sheet = null; }
  else if(v.startsWith('am:')){ G.airMode = v.slice(3); ZP = null; }
  AB.sig = ''; AB.psig = ''; sheetSig = ''; overDirty = true; renderAll();
});
$('sheet').addEventListener('change', e => { const i = e.target.closest('[data-sp="auto"]'); if(i && G){ G.prodAuto = i.checked; sheetSig = ''; renderAll(); } const r = e.target.closest('[data-sp="rauto"]'); if(r && G){ G.resAuto = r.checked; sheetSig = ''; renderAll(); } });

/* ---- strategische stand: marine ----
   De zee is verdeeld in zeegebieden (zeeroutes die dicht bij elkaar liggen). Elk land heeft een vloot (torpedobootjagers, kruisers,
   slagschepen, onderzeeboten); jouw schepen zitten in vloten met een admiraal. Wie in een zeegebied sterker is (schepen plus vliegtuigen
   in de buurt), heeft overwicht: landingen en oversteken daar gaan beter (of slechter). Onderzeeboten vallen konvooien aan en kosten
   de vijand productie; torpedobootjagers beschermen ze. Zonder ingrijpen kiest elke admiraal zelf zijn zeegebied en taak. */
const NSHIP = {dd:['Torpedobootjagers', 14, 1, 'Snel en goedkoop; beschermt konvooien tegen onderzeeboten'], cr:['Kruisers', 34, 2.5, 'Middelzwaar; de kern van een vloot'], bb:['Slagschepen', 90, 6, 'Zwaar en duur; beslist zeeslagen'], sub:['Onderzeeboten', 12, 1.5, 'Valt konvooien aan; kost de vijand productie']};
const ADM_TR = {agr:['Agressief', '+15% in zeeslagen', 'zwaard'], kon:['Konvooijager', 'onderzeeboten +40%', 'sub'], esc:['Escorteleider', 'konvooibescherming +60%', 'schild'], vuur:['Vuursteun', 'landingen in zijn zeegebied +8%', 'mar']};
const NMODE = {auto:['Auto', 'De admiraal kiest zelf zeegebied en taak', 'gen'], sup:['Overwicht', 'Vecht om het zeegebied: dekt landingen en oversteken', 'zwaard'], raid:['Konvooien', 'Onderzeeboten vallen vijandelijke konvooien aan', 'sub'], esc:['Escorte', 'Beschermt je eigen konvooien in al je zeegebieden', 'schild']};
const ADM_NM = ['Doorman', 'Van Ghent', 'Tromp', 'Evertsen', 'De Ruyter', 'Kortenaer', 'Helfrich', 'Karel', 'Van Galen', 'Piet Hein', 'Banckert', 'Van Speijk'];
const NAV_MUL = {ru:0.7, tr:0.8, gb:3, gbr:3, usa:2.4, jpn:2.6, fr:1.5, fra:1.5, it:1.4, ita:1.4, de:0.7, deu:0.7, su:0.6, rus:0.6, nl:1.3, nld:1.3, es:0.9, esp:0.9};
let NZ = null, NZ_MAP = null, NZOF = new Map(), NZNEAR = {}, ZP = null;
const shipPow = s => (s.dd || 0) * 1 + (s.cr || 0) * 2.5 + (s.bb || 0) * 6 + (s.sub || 0) * 1.5;
const shipN = s => (s.dd || 0) + (s.cr || 0) + (s.bb || 0) + (s.sub || 0);
function navZones(){
  if(NZ && NZ_MAP === MAPNAME) return NZ;
  NZ_MAP = MAPNAME; NZ = []; NZOF = new Map(); NZNEAR = {}; ZP = null;
  const R = 430 / KM;
  ROUTES.forEach((r, i) => {
    if(!SEA.has(ek(r[0], r[1]))) return;
    const mx = (r[2] + r[4]) / 2, my = (r[3] + r[5]) / 2;
    let z = null, bd = R; for(const q of NZ){ const d = Math.hypot(q.x - mx, q.y - my); if(d < bd){ bd = d; z = q; } }
    if(!z){ z = {id:NZ.length, x:mx, y:my, n:0, r:[], cs:{}, ps:new Set()}; NZ.push(z); }
    z.x = (z.x * z.n + mx) / (z.n + 1); z.y = (z.y * z.n + my) / (z.n + 1); z.n++; z.r.push(i);
    for(const p of [r[0], r[1]]){ z.ps.add(p); z.cs[P[p].c] = (z.cs[P[p].c] || 0) + 1; }
    NZOF.set(ek(r[0], r[1]), z.id);
  });
  for(const z of NZ) z.nm = 'Zee bij ' + Object.entries(z.cs).sort((a, b) => b[1] - a[1]).slice(0, 2).map(e => CN[e[0]] ? cname(e[0]) : e[0]).join(' en ');
  return NZ;
}
// zeegebied het dichtst bij een provincie (voor vliegtuigen), binnen 650 km
function navNear(p){
  if(p in NZNEAR) return NZNEAR[p];
  const a = P[p].a; let best = -1, bd = 650 / KM; for(const z of navZones()){ const d = Math.hypot(z.x - a[0], z.y - a[1]); if(d < bd){ bd = d; best = z.id; } }
  return NZNEAR[p] = best;
}
const navCoast = c => navZones().filter(z => { for(const p of z.ps) if(G.ctrl[p] === c) return true; return false; });
function navAdm(){
  const used = new Set((G.fleets || []).map(f => f.adm.nm)), pool = ADM_NM.filter(n => !used.has(n)), k = (G.fid || 0) * 5 + G.day + G.nid;
  const nm = pool.length ? pool[k % pool.length] : 'Reserve', tk = Object.keys(ADM_TR);
  return {nm, sk:1 + (k % 3), tr:tk[(k * 7 + nm.length) % tk.length], xp:0};
}
function navNewFleet(ships, mode){ G.fid = (G.fid || 0) + 1; return {id:G.fid, nm:G.fid + 'e Vloot', adm:navAdm(), ships:Object.assign({dd:0, cr:0, bb:0, sub:0}, ships), mode:mode || 'auto', zone:null, col:'#8FB0C8'}; }
function navInit(){
  if(G.navy) return;
  navZones(); G.navy = {}; G.raid = {}; G.fleets = [];
  for(const c in G.nations){
    if(!alive(c) || !navCoast(c).length) continue;
    const f = Math.max(1, CN[c].f || 1), m = NAV_MUL[c] || 0.8;
    const s = {dd:Math.round(f * 0.5 * m), cr:Math.round(f * 0.2 * m), bb:Math.round(f * 0.06 * m), sub:Math.round(f * 0.25 * m)};
    if(c === G.player){
      G.fleets.push(navNewFleet({dd:s.dd, cr:s.cr, bb:s.bb}, 'auto'));
      if(s.sub >= 1){ const u = navNewFleet({sub:s.sub}, 'auto'); u.nm = 'Onderzeedienst'; G.fleets.push(u); }
    } else G.navy[c] = s;
  }
}
// kracht per zeegebied per land (schepen + vliegtuigen in de buurt), en de konvooi-cijfers
function navCalc(){
  const Z = navZones(), zp = Z.map(() => ({})), zr = Z.map(() => ({})), zd = Z.map(() => ({}));
  const zw = {}, zc = {};   // zeegebieden van een land, en hoeveel kustprovincies het daaraan heeft
  const cp = new Set(); for(const z of Z) for(const p of z.ps){ const o = G.ctrl[p]; if(o){ ((zw[o] ||= new Set())).add(z.id); if(!cp.has(p)){ cp.add(p); zc[o] = (zc[o] || 0) + 1; } } }
  for(const c in G.navy){
    const s = G.navy[c], zs = zw[c]; if(!zs || !zs.size) continue;
    const ws = [...zs].map(id => { let w = 1; for(const p of Z[id].ps){ const o = G.ctrl[p]; if(o !== c && atWar(c, o)){ w = 4; break; } } return [id, w]; });
    const tot = ws.reduce((t, x) => t + x[1], 0), pw = shipPow(s);
    for(const [id, w] of ws){ const sh = w / tot; zp[id][c] = (zp[id][c] || 0) + pw * sh; zr[id][c] = (zr[id][c] || 0) + (s.sub || 0) * 1.5 * sh; zd[id][c] = (zd[id][c] || 0) + (s.dd || 0) * sh; }
  }
  const me = G.player, mz = zw[me] ? [...zw[me]] : [];
  for(const f of G.fleets || []){
    const pw = shipPow(f.ships) * (1 + 0.04 * f.adm.sk + 0.1 * resLv('nav')) * (f.adm.tr === 'agr' ? 1.15 : 1), z = f.zone;
    if(f.mode === 'esc' || (f.mode === 'auto' && f.task === 'esc')){ for(const id of mz){ zp[id][me] = (zp[id][me] || 0) + pw * 0.3 / mz.length; zd[id][me] = (zd[id][me] || 0) + (f.ships.dd || 0) * 2 * (f.adm.tr === 'esc' ? 1.6 : 1) / mz.length; } continue; }
    if(z == null || !Z[z]) continue;
    const raid = f.mode === 'raid' || (f.mode === 'auto' && f.task === 'raid');
    zp[z][me] = (zp[z][me] || 0) + pw * (raid ? 0.4 : 1);
    if(raid) zr[z][me] = (zr[z][me] || 0) + (f.ships.sub || 0) * 1.5 * (f.adm.tr === 'kon' ? 1.4 : 1);
    zd[z][me] = (zd[z][me] || 0) + (f.ships.dd || 0);
  }
  const am = (G.airMode === 'zee' ? 2.2 : G.airMode === 'leger' ? 0.3 : 1) * (1 + 0.15 * resLv('rad'));   // jouw luchtmacht: taak zee telt dubbel boven zee, taak leger nauwelijks
  for(const w of G.air){ const id = navNear(w.base); if(id < 0) continue; zp[id][w.c] = (zp[id][w.c] || 0) + w.hp / 100 * (w.t === 'fi' ? 0.6 : w.t === 'cas' ? 1 : 1.2) * (w.c === me ? am : 1); }
  return ZP = {zp, zr, zd, zw, zc};
}
// overwicht van de kant van a tegen x in zeegebied z (0..1), of null als er niemand is
function navSup(a, x, z){
  if(!ZP) navCalc(); const zp = ZP.zp[z]; if(!zp) return null;
  let A = 0, X = 0; for(const n in zp){ if(n === a || (atWar(n, x) && !atWar(n, a))) A += zp[n]; else if(n === x || (atWar(n, a) && !atWar(n, x))) X += zp[n]; }
  return A + X < 0.5 ? null : A / (A + X);
}
// landing of oversteek: onder 50% overwicht strandt ze; daarboven tot +15%
function navMul(a, from, t){
  if(!G.navy) return 1;
  const z = NZOF.get(ek(from, t)); if(z == null) return 1;
  const s = navSup(a, G.ctrl[t], z); if(s == null) return 1;
  if(s < 0.5) return 0.12;   // zonder overwicht: de landing strandt
  let m = 0.85 + 0.3 * s;   // met overwicht: gewoon, tot +15% bij volledige beheersing
  if(a === G.player && (G.fleets || []).some(f => f.zone === z && f.adm.tr === 'vuur')) m *= 1.08;
  return m;
}
const navRaid = c => G.raid ? (G.raid[c] || 0) : 0;
function navAddShip(t){
  const me = G.player; G.fleets ||= [];
  let f = t === 'sub' ? G.fleets.find(x => (x.ships.sub || 0) >= shipN(x.ships) * 0.6) : G.fleets.find(x => (x.ships.sub || 0) < shipN(x.ships) * 0.6 || !shipN(x.ships));
  if(!f){ f = navNewFleet({}, 'auto'); if(t === 'sub') f.nm = 'Onderzeedienst'; G.fleets.push(f); toast(f.nm + ' opgericht onder admiraal ' + f.adm.nm, 'good', 'fleet'); }
  f.ships[t] = (f.ships[t] || 0) + 1;
}
// elke twee dagen: admiraals kiezen, zeeslagen, konvooien, scheepsbouw van de computerlanden
function navTick(){
  const Z = navZones(), me = G.player;
  for(const c in G.navy) if(!alive(c)) delete G.navy[c];
  // admiraals (taak Auto): onderzeeboten op konvooien, de rest waar de vijand is of waar een leger overzee moet
  let calc = navCalc();
  const myZ = calc.zw[me] ? [...calc.zw[me]] : [], taken = {};
  const goals = new Set((G.armies || []).map(a => a.ctl === 'zelf' ? a.ord : a.goal).filter(Boolean)), gOwn = new Set([...goals].map(p => G.ctrl[p]).filter(o => o && atWar(me, o)));
  for(const f of G.fleets){
    if(f.mode !== 'auto'){ f.task = f.mode; continue; }
    const subs = (f.ships.sub || 0) >= shipN(f.ships) * 0.6;
    let best = null, bs = 0;
    for(const z of Z){
      let ownC = 0, enC = 0, enP = 0, goal = 0;
      for(const p of z.ps){ const o = G.ctrl[p]; if(o === me) ownC++; else if(atWar(me, o)){ enC++; if(goals.has(p) || gOwn.has(o)) goal = 1; } }
      for(const n in calc.zp[z.id]) if(atWar(me, n)) enP += calc.zp[z.id][n];
      if(!ownC && !(subs && enC)) continue;
      let s = subs ? enC * 2 / (1 + (Object.entries(calc.zd[z.id]).filter(([n]) => atWar(me, n)).reduce((t, x) => t + x[1], 0))) : (enC ? 2 + enC + enP * 0.3 : 0) + goal * 10 + ownC * 0.05;
      s /= 1 + (taken[z.id] || 0);
      if(s > bs){ bs = s; best = z.id; }
    }
    if(best == null && !subs) best = myZ[0] ?? null;
    f.zone = best; f.task = subs ? 'raid' : 'sup'; if(best != null) taken[best] = (taken[best] || 0) + 1;
  }
  calc = navCalc();
  // zeeslagen
  const loss = {}, myLoss = {};
  Z.forEach((z, id) => {
    const zp = calc.zp[id], ns = Object.keys(zp).filter(n => zp[n] > 0.05); if(ns.length < 2) return;
    for(const c of ns){
      let E = 0; for(const x of ns) if(atWar(c, x)) E += zp[x];
      if(!E) continue;
      const fr = 0.03 * E / (E + zp[c]);
      if(c === me){ myLoss[id] = fr; } else if(G.navy[c]){ const tot = shipPow(G.navy[c]) || 1, own = Math.min(1, zp[c] / tot); loss[c] = (loss[c] || 0) + fr * own; }
      if(c === me){ const T = (G.navT ||= {}); if(T[id] == null || G.day - T[id] > 25){ T[id] = G.day; toast('Zeeslag: ' + Z[id].nm, 'war', 'zee' + id); } }
    }
  });
  const K = {dd:1.2, cr:1, bb:0.6, sub:0.8};
  for(const c in loss){ const s = G.navy[c]; for(const t in K) s[t] = Math.max(0, (s[t] || 0) * (1 - Math.min(0.5, loss[c]) * K[t])); }
  for(const f of G.fleets){
    const fr = myLoss[f.zone]; if(!fr || f.mode === 'esc' || f.task === 'esc') continue;
    const hide = f.task === 'raid' ? 0.4 : 1;   // onderzeeboten op konvooijacht ontlopen de grote slag
    for(const t in K) f.ships[t] = Math.max(0, (f.ships[t] || 0) * (1 - fr * hide * K[t]));
    f.adm.xp += 2; if(f.adm.sk < 5 && f.adm.xp >= 40 * f.adm.sk){ f.adm.xp = 0; f.adm.sk++; toast(f.nm + ': admiraal ' + f.adm.nm + ' bevorderd', 'good', 'promo' + f.id); }
  }
  G.fleets = G.fleets.filter(f => { if(shipN(f.ships) >= 0.3) return true; toast(f.nm + ' is vernietigd', 'war', 'sunk' + f.id); if(UI.fleet === f.id) UI.fleet = null; return false; });
  // konvooien: onderzeeboten van de vijand in je zeegebieden tegen je escorte
  for(const c in G.nations){
    if(!alive(c)) continue;
    const zs = calc.zw[c]; if(!zs || !enemiesOf(c).length){ if(G.raid[c]) G.raid[c] *= 0.8; continue; }
    let R = 0, E = 0; for(const id of zs){ for(const n in calc.zr[id]) if(atWar(c, n)) R += calc.zr[id][n]; E += calc.zd[id][c] || 0; }
    const dep = clamp(2 * (calc.zc[c] || 0) / Math.max(1, owned(c).length), 0.15, 1);   // hoe afhankelijk van de zee: eilanden en kustlanden het meest
    const tgt = Math.min(0.3, 0.04 * R / (1 + 0.15 * E)) * dep;
    G.raid[c] = (G.raid[c] || 0) * 0.7 + tgt * 0.3;
    if(R > 0 && E > 0 && G.navy){   // escorte jaagt op onderzeeboten
      const fr = 0.02 * E / (E + R);
      for(const n of enemiesOf(c)){ if(G.navy[n]) G.navy[n].sub = Math.max(0, (G.navy[n].sub || 0) * (1 - fr)); else if(n === me) for(const f of G.fleets) if(f.task === 'raid') f.ships.sub *= 1 - fr; }
    }
  }
  // scheepsbouw van de computerlanden: een klein deel van de productie gaat naar de werven
  for(const c in G.navy){
    const n = nat(c); n.yard = (n.yard || 0) + n.ppd * 2 * (enemiesOf(c).length ? 0.05 : 0.03) * (NAV_MUL[c] || 0.8);
    const s = G.navy[c], pick = s.dd < s.cr * 2.5 ? 'dd' : s.sub < s.dd * 0.5 ? 'sub' : s.bb < s.cr * 0.3 && (CN[c].f || 0) >= 5 ? 'bb' : 'cr';
    if(n.yard >= NSHIP[pick][1]){ n.yard -= NSHIP[pick][1]; s[pick] = (s[pick] || 0) + 1; }
  }
  ZP = null;
  const mm = mapMode(); if(mm === 'zee' || mm === 'air'){ modeFills(); baseDirty = true; MM.full = true; }
}
// kaart: per betwist zeegebied een balk met het overwicht; jouw vloten als anker met het aantal schepen
function drawFleets(ctx, u1){
  if(!G.navy) return;
  if(!ZP) navCalc();
  navGrid(); drawSeaNames(ctx, u1);
  const Z = navZones(), me = G.player, en = enemiesOf(me);
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '600 ' + (10*u1).toFixed(1) + 'px ' + FONT_UI;
  if(en.length) for(const z of Z){
    let A = 0, X = 0; const zp = ZP.zp[z.id];
    for(const n in zp){ if(n === me || (!atWar(n, me) && en.some(e => atWar(n, e)))) A += zp[n]; else if(atWar(n, me)) X += zp[n]; }
    if(!X || A + X < 0.5) continue;
    const s = A / (A + X), [x, y] = toScreen(z.lx ?? z.x, z.ly ?? z.y), w = 46*u1, h = 5*u1;
    ctx.fillStyle = 'rgba(10,10,6,.8)'; ctx.fillRect(x - w/2 - 1, y + 9*u1 - 1, w + 2, h + 2);
    ctx.fillStyle = '#B9472F'; ctx.fillRect(x - w/2, y + 9*u1, w, h); ctx.fillStyle = '#93AC59'; ctx.fillRect(x - w/2, y + 9*u1, w * s, h);
  }
  if(en.length){   // oversteken: groen = je hebt overwicht (landing kan), rood = niet
    ctx.lineWidth = 3.2*u1; ctx.setLineDash([7*u1, 5*u1]);
    for(const z of Z){
      let A = 0, X = 0; const zp = ZP.zp[z.id]; for(const n in zp){ if(n === me || (!atWar(n, me) && en.some(e => atWar(n, e)))) A += zp[n]; else if(atWar(n, me)) X += zp[n]; }
      const enC = [...z.ps].some(p => atWar(me, G.ctrl[p])); if(!enC || A + X < 0.5) continue;
      ctx.strokeStyle = A / (A + X) >= 0.5 ? 'rgba(147,172,89,.85)' : 'rgba(205,70,50,.85)';
      for(const i of z.r){ const r = ROUTES[i]; const a = toScreen(r[2], r[3]), b = toScreen(r[4], r[5]); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
      ctx.setLineDash([7*u1, 5*u1]);
      ctx.lineWidth = 3.2*u1; ctx.setLineDash([7*u1, 5*u1]);
    }
    ctx.setLineDash([]);
  }
  const at = {};
  for(const f of G.fleets){
    if(f.zone == null || !Z[f.zone]) continue;
    const z = Z[f.zone], k = at[z.id] = (at[z.id] || 0) + 1, [x0, y0] = toScreen(z.lx ?? z.x, z.ly ?? z.y), n = Math.round(shipN(f.ships)), sel = UI.fleet === f.id;
    if(o3on()){   // het grootste schip van de vloot, met het aantal schepen eronder
      const sz = o3usz(V.k)*1.15, x = x0 + (k - 1)*sz*0.8, y = y0 + 6*u1, t = ['bb', 'cr', 'dd', 'sub'].find(q => f.ships[q] >= 0.5) || 'dd', col = o3col(me);
      if(sel){ ctx.beginPath(); ctx.ellipse(x, y, sz*0.5, sz*0.26, 0, 0, Math.PI*2); ctx.fillStyle = 'rgba(255,214,102,.25)'; ctx.fill(); ctx.strokeStyle = '#FFD666'; ctx.lineWidth = 2.4; ctx.stroke(); }
      if(f.ships.dd + f.ships.cr > 3 && t !== 'sub') o3draw(ctx, 'dd', col, x - sz*0.3, y - sz*0.16, sz*0.62, Q2);
      if(!o3draw(ctx, t, col, x, y, sz, Q2)) overDirty = true;
      const w = (n > 9 ? 19 : 14)*u1, h = 13*u1, yy = y + sz*0.13; rrect(ctx, x - w/2 - 1.2, yy - 1.2, w + 2.4, h + 2.4, 3.4); ctx.fillStyle = sel ? '#FFD666' : 'rgba(12,12,7,.92)'; ctx.fill(); rrect(ctx, x - w/2, yy, w, h, 2.6); ctx.fillStyle = f.task === 'raid' ? '#5A3A14' : '#1D3A52'; ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '700 ' + (11*u1).toFixed(1) + 'px ' + FONT_UI; ctx.fillText(String(n), x, yy + h/2 + .6);
      HITS.push({kind:'fleet', key:f.id, x0:x - sz*0.45, x1:x + sz*0.45, y0:y - sz*0.4, y1:yy + h + 3});
      continue;
    }
    const x = x0 + (k - 1) * 34*u1, y = y0 - 4*u1, w = 32*u1, h = 15*u1;
    ctx.fillStyle = sel ? '#C9A44A' : '#1E2A36'; ctx.strokeStyle = 'rgba(10,10,6,.9)'; ctx.lineWidth = 1.5;
    ctx.fillRect(x - w/2, y - h/2, w, h); ctx.strokeRect(x - w/2, y - h/2, w, h);
    ctx.fillStyle = sel ? '#1E1806' : '#D8E2EA'; ctx.fillText((f.task === 'raid' ? '▾' : '⚓') + ' ' + n, x, y + 0.5);
  }
  ctx.restore();
}
// luchtmacht: één kaart met de eskaders per soort en een taak voor de generaal
const AMODE = {auto:['Auto', 'De generaal verdeelt de eskaders over front en zee', 'gen'], leger:['Leger', 'Eskaders blijven boven het front bij je legers; boven zee tellen ze nauwelijks mee', 'leger'], zee:['Zee', 'Jagers en bommenwerpers boven zee: telt dubbel voor het overwicht op zee', 'vloot']};
function airPanelH(){
  const me = G.player, by = {fi:[0, 0], cas:[0, 0], bo:[0, 0]};
  for(const w of G.air) if(w.c === me && by[w.t]){ by[w.t][0]++; by[w.t][1] += w.hp; }
  const m = G.airMode || 'auto', nm = {fi:'Jagers', cas:'Grondaanval', bo:'Bommenwerpers'};
  return '<div class="aph"><span class="apic">' + ic('fi') + '</span><div class="apg"><small>Luchtmacht</small><b>' + (ACNT[me] || 0) + ' / ' + airCap(me) + ' eskaders</b></div><button type="button" class="xclose" data-army="close" aria-label="Sluiten">×</button></div>'
    + '<div class="apu">' + Object.keys(by).map(t => '<span title="' + nm[t] + (by[t][0] ? ', sterkte ' + Math.round(by[t][1] / by[t][0]) + '%' : '') + '">' + ic(t) + by[t][0] + '</span>').join('') + '</div>'
    + '<div class="sec">Taak</div><div class="gsegs">' + Object.keys(AMODE).map(k => '<button type="button" class="gseg' + (m === k ? ' on' : '') + '" data-army="am:' + k + '" title="' + AMODE[k][1] + '">' + ic(AMODE[k][2]) + AMODE[k][0] + '</button>').join('') + '</div>'
    + '<p class="mut apw">Nieuwe eskaders komen van de productielijnen Jagers, Grondaanval en Bommenwerpers.</p>';
}
// paneel van één vloot (in plaats van het legerpaneel)
function fleetPanelH(f){
  const me = G.player, a = f.adm, tr = ADM_TR[a.tr], Z = navZones();
  if(!ZP) navCalc();
  const zs = (ZP.zw[me] ? [...ZP.zw[me]] : []).concat(Z.filter(z => [...z.ps].some(p => atWar(me, G.ctrl[p]))).map(z => z.id));
  const uz = [...new Set(zs)].map(id => [id, navSup(me, enemiesOf(me)[0] || me, id)]).sort((x, y) => (y[1] != null) - (x[1] != null)).slice(0, 10);
  const sup = id => { let A = 0, X = 0; const zp = ZP.zp[id]; for(const n in zp){ if(n === me) A += zp[n]; else if(atWar(n, me)) X += zp[n]; } return X ? Math.round(100 * A / (A + X)) + '%' : ''; };
  return '<div class="aph">' + genPort({col:f.col, gen:a, navy:1}, 44) + '<div class="apg"><small>Admiraal' + (a.sk > 1 ? ' · ' + a.sk + '★' : '') + '</small><b>' + esc(a.nm) + '</b><span class="aptr" title="' + esc(tr[1]) + '">' + ic(tr[2]) + tr[0] + '</span><span class="apxp" title="Ervaring tot de volgende bevordering"><i style="width:' + (a.sk >= 5 ? 100 : Math.min(100, Math.round(100 * a.xp / (40 * a.sk)))) + '%"></i></span></div>'
    + '<div class="apn"><b style="color:' + f.col + '">' + esc(f.nm) + '</b><small>' + (f.zone != null && Z[f.zone] ? esc(Z[f.zone].nm) : 'in de haven') + '</small></div><button type="button" class="xclose" data-army="close" aria-label="Sluiten">×</button></div>'
    + '<div class="apu">' + Object.keys(NSHIP).map(t => '<span title="' + NSHIP[t][0] + ': ' + NSHIP[t][3] + '">' + ic(t) + Math.round(f.ships[t] || 0) + '</span>').join('') + '</div>'
    + '<div class="sec">Taak</div><div class="gsegs">' + Object.keys(NMODE).map(m => '<button type="button" class="gseg' + (f.mode === m ? ' on' : '') + '" data-army="fm:' + m + '" title="' + NMODE[m][1] + '">' + ic(NMODE[m][2]) + NMODE[m][0] + '</button>').join('') + '</div>'
    + (f.mode === 'auto' || f.mode === 'esc' ? '' : '<div class="sec">Zeegebied<span class="sr">overwicht</span></div><div class="apfr">' + uz.map(([id]) => '<button type="button" class="gseg' + (f.zone === id ? ' on' : '') + '" data-army="fz:' + id + '">' + ic('vloot') + esc(Z[id].nm.replace('Zee bij ', '')) + (sup(id) ? ' <small>' + sup(id) + '</small>' : '') + '</button>').join('') + '</div>')
    + '<div class="sec">Vloot</div><div class="apdv"><button type="button" class="btn sm" data-army="fsplit"' + (shipN(f.ships) >= 2 ? '' : ' disabled') + ' title="De helft van de schepen vormt een nieuwe vloot">' + ic('vloot') + 'Splitsen</button>'
    + '<button type="button" class="btn sm" data-army="fadm" title="Andere admiraal (5 bevelpunten)"' + (nat(me).cp >= 5 ? '' : ' disabled') + '>' + ic('gen') + 'Wissel admiraal</button>'
    + (G.fleets.length > 1 ? '<button type="button" class="btn sm ghost" data-army="fdel" title="Samenvoegen met de eerste andere vloot">' + ic('wit') + 'Samenvoegen</button>' : '') + '</div>'
    + (navRaid(me) > 0.01 ? '<p class="mut apw">' + ic('sub') + 'Vijandelijke onderzeeboten kosten je ' + Math.round(navRaid(me) * 100) + '% productie. Zet een vloot met torpedobootjagers op Escorte.</p>' : '');
}
function fleetClick(v){
  const f = (G.fleets || []).find(x => x.id === UI.fleet), me = G.player; if(!f) return;
  if(v.startsWith('fm:')){ f.mode = v.slice(3); if(f.mode === 'sup' || f.mode === 'raid'){ if(f.zone == null){ if(!ZP) navCalc(); const z = ZP.zw[me] ? [...ZP.zw[me]][0] : null; f.zone = z ?? null; } } f.task = f.mode === 'auto' ? f.task : f.mode; }
  else if(v.startsWith('fz:')){ f.zone = +v.slice(3); if(f.mode === 'auto') f.mode = 'sup'; }
  else if(v === 'fsplit'){ const h = {}; for(const t in f.ships){ h[t] = Math.floor((f.ships[t] || 0) / 2); f.ships[t] -= h[t]; } const n = navNewFleet(h, f.mode); n.zone = f.zone; G.fleets.push(n); UI.fleet = n.id; toast(n.nm + ' opgericht onder admiraal ' + n.adm.nm, 'good', 'fleet'); }
  else if(v === 'fadm'){ const n = nat(me); if(n.cp >= 5){ n.cp -= 5; f.adm = navAdm(); toast(f.nm + ': admiraal ' + f.adm.nm + ' (' + ADM_TR[f.adm.tr][0] + ')', 'good', 'fleet'); } }
  else if(v === 'fdel' && G.fleets.length > 1){ const o = G.fleets.find(x => x !== f); for(const t in f.ships) o.ships[t] = (o.ships[t] || 0) + (f.ships[t] || 0); G.fleets = G.fleets.filter(x => x !== f); UI.fleet = o.id; }
  ZP = null;
}

/* ---- strategische stand: onderzoek ----
   Klein en overzichtelijk: acht richtingen met elk drie niveaus, twee onderzoeksplaatsen (drie vanaf 20 fabrieken). Onderzoek kost
   tijd, geen productie; de civiele lijn versnelt het een beetje. De generaal kiest zelf het volgende onderwerp, tenzij je dat uitzet. */
const RES = {inf:['Wapens', 'Infanterie en artillerie sterker', 'inf'], arm:['Pantser', 'Pantser en gemotoriseerd sterker', 'tank'], air:['Luchtvaart', 'Vliegtuigen sterker', 'fi'],
  nav:['Scheepsbouw', 'Vloten +10% per niveau', 'vloot'], ind:['Industrie', 'Productielijnen +5% en sneller op gang', 'fab'], log:['Logistiek', 'Divisies herstellen 20% sneller', 'prov'],
  rad:['Radar', 'Vliegtuigen boven zee +15%', 'aa'], doc:['Doctrine', 'Alle legers +3% in gevecht', 'bevel']};
const RES_D = 70, RES_R = ['', 'I', 'II', 'III'];   // dagen voor niveau 1; daarna langer
const resLv = k => !G || !G.res ? 0 : (k === 'inf' || k === 'arm' || k === 'air') ? (nat(G.player).tech[k] || 0) : (G.res.lv[k] || 0);
const resSlots = () => stratF() >= 20 ? 3 : 2;
const resDays = k => Math.round(RES_D * (1 + 0.6 * resLv(k)));
function resInit(){ G.res ||= {lv:{}, slots:[]}; }
function resCan(k){ return resLv(k) < 3 && !G.res.slots.some(x => x.k === k); }
function resStart(k){ if(!resCan(k) || G.res.slots.length >= resSlots()) return false; G.res.slots.push({k, d:resDays(k), t:resDays(k)}); return true; }
function resTick(){
  const me = G.player, civ = (G.lines || []).reduce((t, L) => t + (L.k === 'civ' ? L.f : 0), 0), sp = 1 + Math.min(0.5, civ * 0.04);
  for(const x of G.res.slots) x.d -= sp;
  for(const x of G.res.slots.filter(x => x.d <= 0)){
    if(x.k === 'inf' || x.k === 'arm' || x.k === 'air'){ const n = nat(me); n.tech[x.k] = Math.min(3, (n.tech[x.k] || 0) + 1); TPC[me] = null; }
    else G.res.lv[x.k] = (G.res.lv[x.k] || 0) + 1;
    toast('Onderzoek klaar: ' + RES[x.k][0] + ' ' + RES_R[resLv(x.k)], 'good', 'res' + x.k);
  }
  G.res.slots = G.res.slots.filter(x => x.d > 0);
  if(G.resAuto !== false && G.res.slots.length < resSlots()){   // de generaal kiest: wat nu het meest helpt
    const war = enemiesOf(me).length > 0, sea = G.navy && navCoast(me).length && enemiesOf(me).some(e => navCoast(e).length);
    const pr = ['ind', 'inf', war ? 'doc' : 'arm', 'arm', sea ? 'nav' : 'log', 'air', 'log', sea ? 'rad' : 'doc', 'nav', 'rad', 'doc'];
    for(const k of pr){ if(G.res.slots.length >= resSlots()) break; if(resCan(k) && resLv(k) <= Math.min(...pr.map(resLv)) + 1) resStart(k); }
    for(const k of pr){ if(G.res.slots.length >= resSlots()) break; resStart(k); }
  }
}
function resH(){
  resInit();
  const sl = resSlots(), auto = G.resAuto !== false;
  let h = '<div class="sec">Onderzoek<span class="sr">' + G.res.slots.length + '/' + sl + ' plaatsen</span></div>'
    + '<label class="spa rsa" title="De generaal kiest het volgende onderzoek"><input type="checkbox" data-sp="rauto"' + (auto ? ' checked' : '') + '> Generaal kiest onderzoek</label>';
  h += '<div class="rsl">' + G.res.slots.map(x => '<span class="rss" title="' + esc(RES[x.k][1]) + '">' + ic(RES[x.k][2]) + '<b>' + RES[x.k][0] + ' ' + RES_R[resLv(x.k) + 1] + '</b><i class="speb"><i style="width:' + Math.round(100 * (1 - x.d / x.t)) + '%"></i></i><small>' + Math.ceil(x.d) + ' d</small><button class="btn sm ghost" data-sp="rstop:' + x.k + '" aria-label="Onderzoek stoppen">×</button></span>').join('') + '</div>';
  h += '<div class="rsg">' + Object.keys(RES).map(k => { const lv = resLv(k), busy = G.res.slots.some(x => x.k === k), dis = lv >= 3 || busy || G.res.slots.length >= sl;
    return '<button class="tile rst' + (busy ? ' on' : '') + '" data-sp="res:' + k + '"' + (dis ? ' disabled' : '') + ' title="' + esc(RES[k][0] + ': ' + RES[k][1] + (lv < 3 ? ' · niveau ' + (lv + 1) + ' kost ' + resDays(k) + ' dagen' : ' · voltooid')) + '"><span class="tico">' + ic(RES[k][2]) + '</span><span class="tn">' + RES[k][0] + '</span><span class="rpip">' + [1, 2, 3].map(i => '<i class="' + (i <= lv ? 'on' : '') + '"></i>').join('') + '</span></button>'; }).join('') + '</div>';
  return h;
}
/* ---- strategische stand: infrastructuur ----
   Elke provincie heeft wegen en spoor van niveau 1 tot 5. Hoe hoger, hoe sneller divisies er rijden en hoe meer aanvoer er past.
   Aanleggen kost een deel van de civiele lijn. De generaal legt wegen aan naar het front; jij kunt in de kaartmodus Infrastructuur
   op een eigen provincie tikken om er een project neer te zetten (of het weg te halen). */
const INF_COL = ['#2A2A26', '#5A3426', '#8A5A2E', '#A68E3C', '#7EA04A', '#4FB873'];
const infLv = p => G && G.infra ? (G.infra[p] ?? 2) : 2;
const infCost = p => 30 * (infLv(p) + 1);
const infMove = p => G && G.infra ? 0.8 + 0.08 * infLv(p) : 1;   // niveau 1: −12%, niveau 5: +20%
const infSup = p => G && G.infra ? 0.7 + 0.15 * infLv(p) : 1;    // niveau 2: gewoon, niveau 5: +45%
function infraInit(){
  G.ib ||= [];
  if(G.infra) return;
  G.infra = {};
  for(const p of PIDS){
    let l = 2; if(CAPS.has(p)) l += 2; if((SLOTS[p] || 0) >= 3) l++;
    if(TER[p] === 'm' || TER[p] === 'd' || TER[p] === 'w') l--;
    if(((CN[P[p].c] || {}).f || 0) >= 6) l++;
    G.infra[p] = clamp(l, 1, 5);
  }
}
// vanuit stratEconomy: een deel van de civiele productie gaat naar het eerste project
function infraBuild(civ){
  G.ib = (G.ib || []).filter(b => G.ctrl[b.p] === G.player && infLv(b.p) < 5);
  if(!G.ib.length || civ <= 0) return civ;
  const take = civ * 0.35, b = G.ib[0]; b.pr = (b.pr || 0) + take;
  if(b.pr >= infCost(b.p)){ G.infra[b.p] = infLv(b.p) + 1; G.ib.shift(); logAdd && logAdd('Infrastructuur ' + P[b.p].n + ' naar niveau ' + G.infra[b.p], 'good'); if(mapMode() === 'inf'){ FILL[b.p] = modeFill('inf', b.p, G.ctrl[b.p]); DIRTYP.add(b.p); baseDirty = true; } }
  return civ - take;
}
// de generaal: wegen naar het front (of naar de grens waar een leger zich opstelt), anders naar de industrie
function infraAuto(){
  const me = G.player; G.ib ||= []; if(G.ib.length >= 2) return;
  const fr = new Set((G.armies || []).map(a => a.front).filter(Boolean)), ens = new Set(enemiesOf(me));
  let best = null, bs = -1;
  for(const p of owned(me)){
    const lv = infLv(p); if(lv >= 4 || G.ib.some(b => b.p === p)) continue;
    let s = 0; for(const n of ADJ[p]){ const o = G.ctrl[n]; if(ens.has(o)) s = Math.max(s, 6); else if(fr.has(o)) s = Math.max(s, 4); }
    s += (SLOTS[p] || 0) * 0.3 + (CAPS.has(p) ? 1 : 0); s *= (5 - lv);
    if(s > bs){ bs = s; best = p; }
  }
  if(best && bs > 2) G.ib.push({p:best, pr:0});
}
function infraClick(p){
  G.ib ||= []; const i = G.ib.findIndex(b => b.p === p);
  if(i >= 0){ G.ib.splice(i, 1); toast('Wegenproject ' + P[p].n + ' geschrapt', '', 'infra'); }
  else if(infLv(p) >= 5) toast(P[p].n + ' heeft al de beste wegen', '', 'infra');
  else { G.ib.unshift({p, pr:0}); sfx('order'); toast('Wegen aanleggen in ' + P[p].n + ': niveau ' + (infLv(p) + 1) + ' (gaat voor)', 'good', 'infra'); }
  sheetSig = ''; renderAll();
}
function infraH(){
  const me = G.player;
  let h = '<div class="sec">Infrastructuur<span class="sr">kaartmodus ' + ic('prov') + ' en tik op een provincie</span></div>';
  h += '<div class="spq">' + (G.ib && G.ib.length ? G.ib.slice(0, 6).map(b => '<span title="' + esc(P[b.p].n + ' naar niveau ' + (infLv(b.p) + 1)) + '">' + ic('prov') + esc(P[b.p].n) + ' ' + infLv(b.p) + '→' + (infLv(b.p) + 1) + ' · ' + Math.round(100 * (b.pr || 0) / infCost(b.p)) + '%</span>').join('') : '<span class="mut">geen projecten</span>')
    + '<button class="btn sm" data-sp="imode" title="Kaartmodus Infrastructuur: tik op een eigen provincie">' + ic('prov') + 'Kaart</button></div>';
  return h;
}

/* ---- strategische stand: aparte schermen voor leger, luchtmacht en marine (zoals in Hearts of Iron) ---- */
// fabrieksverdeling: één balk, per lijn een stuk met icoon en aantal
function distH(){
  const F = stratF(); let used = 0; for(const L of G.lines) used += L.f;
  const col = {gun:'#8A8F5A', art:'#9C7A45', mot:'#6F8A7A', tank:'#7C8B4A', aa:'#7A7F92', fi:'#5E86A8', cas:'#4E7396', bo:'#3E5F82', dd:'#5C7F8E', cr:'#4E6E80', bb:'#3F5E72', sub:'#35505F', civ:'#B08A3C'};
  return '<div class="dist" role="img" aria-label="Verdeling van ' + F + ' fabrieken">' + G.lines.filter(L => L.f).map(L => '<span style="flex:' + L.f + ';background:' + (col[L.k] || '#666') + '" title="' + esc(LINE_K[L.k] + ': ' + L.f + ' fabrieken') + '">' + ic(LINE_IC[L.k]) + '<b>' + L.f + '</b></span>').join('')
    + (F - used > 0 ? '<span class="free" style="flex:' + (F - used) + '" title="' + (F - used) + ' fabrieken vrij">' + (F - used) + '</span>' : '') + '</div>';
}
const SCR_TABS = [['prod', 'Productie', 'fab'], ['res', 'Onderzoek', 'tech'], ['build', 'Bouwen', 'prov'], ['army', 'Leger', 'leger'], ['air', 'Lucht', 'fi'], ['navy', 'Marine', 'vloot'], ['spec', 'Acties', 'bevel'], ['dip', 'Diplomatie', 'vrede'], ['info', 'Overzicht', 'vlag']];
function lineCtl(keys){   // de productielijnen voor dit onderdeel, met − en +
  const F = stratF(); let used = 0; for(const L of G.lines) used += L.f;
  return '<div class="spl">' + keys.map(k => { const i = G.lines.findIndex(L => L.k === k), L = G.lines[i];
    if(!L) return '<div class="spr"><span class="spi">' + ic(LINE_IC[k]) + '</span><span class="spn"><b>' + LINE_K[k] + '</b><small>geen lijn</small></span><button class="btn sm" data-sp="add:' + k + '">+ Lijn</button></div>';
    return '<div class="spr"><span class="spi">' + ic(LINE_IC[k]) + '</span><span class="spn"><b>' + LINE_K[k] + '</b><small><i class="speb"><i style="width:' + Math.round(L.eff * 100) + '%"></i></i>' + Math.round(L.eff * 100) + '%</small></span>'
      + '<button class="btn sm" data-sp="f:' + i + ':-1"' + (L.f ? '' : ' disabled') + ' aria-label="Een fabriek minder">−</button><b class="spc">' + L.f + '</b><button class="btn sm" data-sp="f:' + i + ':1"' + (used < F ? '' : ' disabled') + ' aria-label="Een fabriek meer">+</button></div>'; }).join('') + '</div>';
}
function armyScrH(){
  const me = G.player; stratSync();
  let tot = 0, hp = 0; const by = {}; for(const u of UBY[me] || G.units.filter(u => u.c === me)){ tot++; hp += u.hp; by[u.t] = (by[u.t] || 0) + 1; }
  let h = '<div class="scrh"><span>' + ic('leger') + '<b>' + tot + '</b><small>/' + armyCap(me) + ' divisies</small></span><span>' + ic('schild') + '<b>' + (tot ? Math.round(hp / tot) : 0) + '%</b><small>sterkte</small></span><span>' + ic('tijd') + '<b>' + (G.train || []).length + '</b><small>in opleiding</small></span></div>';
  h += '<div class="apu scru">' + UTYPES.filter(t => by[t]).map(t => '<span title="' + esc(BAT[t].name) + '">' + ic(t) + by[t] + '</span>').join('') + '</div>';
  h += '<div class="sec">Legers<span class="sr">tik voor bevelen</span></div><div class="scrl">' + G.armies.map(a => { const atw = a.front && atWar(me, a.front);
    return '<button class="scrr" data-scr="army:' + a.id + '" style="--ac:' + a.col + '">' + genPort(a, 34) + '<span class="scrn"><b>' + esc(a.nm) + '</b><small>' + GEN_RK[a.gen.sk - 1] + ' ' + esc(a.gen.nm) + ' · ' + GEN_TR[a.gen.tr][0] + '</small></span>'
      + '<span class="scrc">' + armyMix(a) + '</span><span class="scrf">' + (a.front ? '<i class="abf" style="background:' + colorOf(a.front) + '"></i>' + esc(cname(a.front)) + (atw ? ic('zwaard') : '') : '<span class="mut">overal</span>') + (a.goal ? '<small>' + ic('doel') + esc(P[a.goal].n) + '</small>' : '') + '</span></button>'; }).join('') + '</div>';
  h += trainH();
  h += '<div class="sec">Uitrusting</div>' + lineCtl(['gun', 'art', 'mot', 'tank', 'aa']);
  return h;
}
function airScrH(){
  const me = G.player, by = {fi:[], cas:[], bo:[]}; for(const w of G.air) if(w.c === me && by[w.t]) by[w.t].push(w);
  let eA = 0; for(const e of enemiesOf(me)) eA += airPowTotal(e);
  const mA = airPowTotal(me), sup = mA + eA > 0 ? Math.round(100 * mA / (mA + eA)) : 0;
  let h = '<div class="scrh"><span>' + ic('fi') + '<b>' + (ACNT[me] || 0) + '</b><small>/' + airCap(me) + ' eskaders</small></span>' + (eA ? '<span>' + ic('zwaard') + '<b>' + sup + '%</b><small>luchtoverwicht</small></span>' : '') + '<span>' + ic('tech') + '<b>' + RES_R[resLv('air')] + '</b><small>luchtvaart</small></span></div>';
  h += '<div class="sec">Taak</div><div class="gsegs">' + Object.keys(AMODE).map(k => '<button type="button" class="gseg' + ((G.airMode || 'auto') === k ? ' on' : '') + '" data-scr="am:' + k + '" title="' + AMODE[k][1] + '">' + ic(AMODE[k][2]) + AMODE[k][0] + '</button>').join('') + '</div>';
  const nm = {fi:'Jagers', cas:'Grondaanval', bo:'Bommenwerpers'};
  h += '<div class="sec">Eskaders</div><div class="scrl">' + Object.keys(by).filter(t => by[t].length).map(t => { const hp = Math.round(by[t].reduce((s, w) => s + w.hp, 0) / by[t].length), bases = [...new Set(by[t].map(w => P[w.base] ? P[w.base].n : '?'))];
    return '<div class="scrr"><span class="apic">' + ic(t) + '</span><span class="scrn"><b>' + nm[t] + ' · ' + by[t].length + '</b><small>' + esc(bases.slice(0, 3).join(', ') + (bases.length > 3 ? ' …' : '')) + '</small></span><span class="abs scrb"><i style="width:' + hp + '%;background:' + hpCol(hp) + '"></i></span><small class="scrp">' + hp + '%</small></div>'; }).join('') + '</div>';
  h += '<div class="sec">Vliegtuigbouw</div>' + lineCtl(['fi', 'cas', 'bo']);
  return h;
}
function navyScrH(){
  const me = G.player, Z = navZones(); if(!ZP) navCalc();
  let n = 0; for(const f of G.fleets) n += shipN(f.ships);
  let h = '<div class="scrh"><span>' + ic('vloot') + '<b>' + Math.round(n) + '</b><small>schepen</small></span><span>' + ic('sub') + '<b class="' + (navRaid(me) > 0.02 ? 'warc' : '') + '">' + Math.round(navRaid(me) * 100) + '%</b><small>konvooiverlies</small></span><span>' + ic('tech') + '<b>' + (RES_R[resLv('nav')] || '–') + '</b><small>scheepsbouw</small></span></div>';
  h += '<div class="sec">Vloten<span class="sr">tik voor bevelen</span></div><div class="scrl">' + G.fleets.map(f => '<button class="scrr" data-scr="fleet:' + f.id + '">' + genPort({col:f.col, gen:f.adm, navy:1}, 34) + '<span class="scrn"><b>' + esc(f.nm) + '</b><small>Admiraal ' + esc(f.adm.nm) + ' · ' + ADM_TR[f.adm.tr][0] + '</small></span>'
    + '<span class="scrc"><span class="abm">' + Object.keys(NSHIP).filter(t => f.ships[t] >= 0.5).map(t => '<span title="' + NSHIP[t][0] + '">' + ic(t) + Math.round(f.ships[t]) + '</span>').join('') + '</span></span><span class="scrf">' + ic(NMODE[f.task || f.mode] ? NMODE[f.task || f.mode][2] : 'vloot') + (f.zone != null && Z[f.zone] ? esc(Z[f.zone].nm.replace('Zee bij ', '')) : '<span class="mut">haven</span>') + '</span></button>').join('') + '</div>';
  // betwiste zeegebieden
  const rows = Z.map(z => { let A = 0, X = 0; const zp = ZP.zp[z.id]; for(const k in zp){ if(k === me) A += zp[k]; else if(atWar(k, me)) X += zp[k]; } return [z, A, X]; }).filter(r => r[1] > 0.3 || r[2] > 0.3).sort((a, b) => (b[2] > 0) - (a[2] > 0) || b[1] - a[1]).slice(0, 8);
  if(rows.length) h += '<div class="sec">Zeegebieden<span class="sr">jij · vijand</span></div><div class="scrl">' + rows.map(([z, A, X]) => '<div class="scrr scrz"><span class="scrn"><b>' + esc(z.nm.replace('Zee bij ', '')) + '</b></span><span class="abs scrb"><i style="width:' + (A + X ? Math.round(100 * A / (A + X)) : 0) + '%;background:var(--ok)"></i></span><small class="scrp">' + Math.round(A) + ' · ' + Math.round(X) + '</small></div>').join('') + '</div>';
  h += '<div class="sec">Scheepsbouw</div>' + lineCtl(['dd', 'cr', 'bb', 'sub']);
  return h;
}

/* ---- strategische stand: zelf besturen, overwicht als voorwaarde, waarschuwingen van de generaal ---- */
// zee: aanvallen over zee (landing) kan alleen met minstens 50% overwicht in dat zeegebied (zoals in Hearts of Iron)
function navBlock(c, from, t){
  if(!G.navy) return '';
  const z = NZOF.get(ek(from, t)); if(z == null) return '';
  const s = navSup(c, G.ctrl[t], z);
  return s != null && s < 0.5 ? 'Landing op ' + P[t].n + ' kan niet: zeeoverwicht ' + Math.round(s * 100) + '% in ' + navZones()[z].nm + ' (nodig 50%). Zet een vloot op Overwicht daar, of bouw schepen.' : '';
}
// lucht: parachutisten springen alleen waar jouw jagers sterker zijn dan die van de vijand
function paraAir(c, p){
  const o = G.ctrl[p], fe = cover(o, p, 'fi'), fo = cover(c, p, 'fi');
  return fo > fe || (fe === 0 && airSupGlobal(c, o) > 0.5);
}
// het hele leger gaat naar provincie p (of valt die aan)
function armyOrder(a, p){
  const us = a.ids.map(unitById).filter(u => u && !u.air);
  if(!us.length){ toast(a.nm + ' heeft geen divisies', '', 'ord'); return; }
  UI.sel = new Set(us.map(u => u.id)); orderMove(p); UI.sel = new Set();
  a.ord = p; AB.psig = ''; overDirty = true; renderAll();
}
function armyOrdH(a){
  const busy = a.ids.map(unitById).filter(u => u && (u.path.length || u.att)).length;
  return '<p class="aphint">' + ic('doel') + '<span><b>Tik op de kaart</b>: het hele leger gaat erheen, of valt aan als het vijandelijk is.</span></p>'
    + '<div class="apgo">' + (a.ord && P[a.ord] ? '<span>' + ic('doel') + esc(P[a.ord].n) + (busy ? ' <small>(' + busy + ' onderweg)</small>' : '') + '</span>' : '<span class="mut">Geen bevel</span>')
    + '<button type="button" class="btn sm" data-army="halt" title="Alle divisies stoppen en houden positie">' + ic('stop') + 'Halt</button></div>';
}
const armyWarnH = a => a.warn ? '<p class="mut apw">' + ic('oorlog') + '<span>' + esc(a.warn) + '</span></p>' : '';
// de generaal kijkt of plannen kunnen; zo niet: waarschuwen (eens per maand) en het in het legerpaneel laten staan
function stratWarn(){
  const me = G.player, T = (G.warnT ||= {});
  const say = (k, msg) => { if((T[k] || -99) + 30 <= G.day){ T[k] = G.day; toast(msg, 'war', k); } };
  for(const a of G.armies || []){
    a.warn = '';
    const tgOwner = a.ctl === 'zelf' ? (a.ord && G.ctrl[a.ord]) : a.goal ? G.ctrl[a.goal] : a.front;
    if(!tgOwner || tgOwner === me || !atWar(me, tgOwner)) continue;
    const land = owned(me).some(p => ADJ[p].some(n => G.ctrl[n] === tgOwner && !SEA.has(ek(p, n))));
    if(land) continue;
    let best = null, why = '';
    for(const p of owned(me)) for(const n of ADJ[p]) if(G.ctrl[n] === tgOwner && SEA.has(ek(p, n))){ const b = navBlock(me, p, n); if(!b){ best = n; break; } why = why || b; }
    if(!best && why){ a.warn = why; say('nw' + a.id, a.nm + ': ' + why); }
  }
  const paras = (UBY[me] || []).filter(u => u.t === 'para');
  if(paras.length && enemiesOf(me).length){
    const fr = frontier(me, 3), any = fr.some(p => atWar(me, G.ctrl[p]) && paraAir(me, p));
    if(!any) say('pa', 'Parachutisten wachten: nergens luchtoverwicht. Bouw jagers of zet de luchtmacht op Leger.');
  }
}

/* ---- strategische stand: zeegebieden als vlakken op het water, kaartmodi Zee en Lucht, kaartje van een zeegebied ----
   Het water wordt in een rooster verdeeld: elk zeevakje hoort bij het dichtstbijzijnde zeegebied (binnen 650 km). Zo krijgt elk
   gebied een eigen vlak met een grens, een naam op het water en een kleur naar wie er het overwicht heeft. */
let NZG = null;
function navGrid(){
  if(NZG && NZG.map === MAPNAME && NZG.d === DATA) return NZG;
  const Z = navZones(), gw = MAPNAME === 'world' ? 1400 : 900, sc = gw / W, gh = Math.ceil(H * sc);
  const c = document.createElement('canvas'); c.width = gw; c.height = gh; const x = c.getContext('2d');
  x.setTransform(sc, 0, 0, sc, 0, 0); x.fillStyle = '#000'; for(const p of PIDS) x.fill(PATH[p], 'evenodd'); if(BACK) x.fill(BACK, 'evenodd');
  const d = x.getImageData(0, 0, gw, gh).data, id = new Int16Array(gw * gh).fill(-1), R = 650 / KM, acc = Z.map(() => [0, 0, 0]);
  const bx = Z.map(z => [z.x - R, z.x + R, z.y - R, z.y + R]);
  for(let j = 0; j < gh; j++){ const my = (j + 0.5) / sc;
    for(let i = 0; i < gw; i++){ const k = j * gw + i; if(d[k * 4 + 3] > 90) continue; const mx = (i + 0.5) / sc; let b = -1, bd = R;
      for(let q = 0; q < Z.length; q++){ const B = bx[q]; if(mx < B[0] || mx > B[1] || my < B[2] || my > B[3]) continue; const dd = Math.hypot(Z[q].x - mx, Z[q].y - my); if(dd < bd){ bd = dd; b = q; } }
      id[k] = b; if(b >= 0){ acc[b][0] += mx; acc[b][1] += my; acc[b][2]++; } } }
  // het punt van elk gebied dat het verst van land en buren ligt (en niet te ver van het midden): daar liggen de vloten en staat de naam
  const dist = new Uint16Array(gw * gh);
  for(let k = 0; k < id.length; k++){ if(id[k] < 0) continue; const i = k % gw, a = i && id[k-1] === id[k] ? dist[k-1] : 0, b = k >= gw && id[k-gw] === id[k] ? dist[k-gw] : 0; dist[k] = Math.min(a, b) + 1; }
  for(let k = id.length - 1; k >= 0; k--){ if(id[k] < 0) continue; const i = k % gw, a = i < gw - 1 && id[k+1] === id[k] ? dist[k+1] : 0, b = k + gw < id.length && id[k+gw] === id[k] ? dist[k+gw] : 0; dist[k] = Math.min(dist[k], a + 1, b + 1); }
  const best = Z.map(() => [-1e9, -1]);
  for(let k = 0; k < id.length; k++){ const v = id[k]; if(v < 0 || dist[k] < 2 && best[v][1] >= 0) continue; const a = acc[v], dx = (k % gw)/sc - a[0]/a[2], dy = Math.floor(k / gw)/sc - a[1]/a[2], q = dist[k] - Math.hypot(dx, dy)*sc*0.3; if(q > best[v][0]) best[v] = [q, k]; }
  for(const z of Z){ const b = best[z.id][1]; z.cells = acc[z.id][2]; z.lx = b < 0 ? z.x : (b % gw + 0.5)/sc; z.ly = b < 0 ? z.y : (Math.floor(b / gw) + 0.5)/sc; }
  NZG = {map:MAPNAME, d:DATA, gw, gh, sc, id, cv:document.createElement('canvas'), sig:'', lijn:navLines(id, gw, gh, sc)}; NZG.cv.width = gw; NZG.cv.height = gh;
  return NZG;
}
// de grenzen tussen zeegebieden als vloeiende lijnen: vakjesranden aan elkaar rijgen en gladstrijken
function navLines(id, gw, gh, sc){
  const at = new Map(), W1 = gw + 1, add = (a, b) => { let q = at.get(a); if(!q) at.set(a, q = []); q.push(b); q = at.get(b); if(!q) at.set(b, q = []); q.push(a); };
  for(let k = 0; k < id.length; k++){ const v = id[k]; if(v < 0) continue; const i = k % gw, j = (k - i)/gw; if(i < gw - 1 && id[k+1] >= 0 && id[k+1] !== v) add(j*W1 + i + 1, (j + 1)*W1 + i + 1); if(j < gh - 1 && id[k+gw] >= 0 && id[k+gw] !== v) add((j + 1)*W1 + i, (j + 1)*W1 + i + 1); }
  const out = new Path2D(), seen = new Set(), ek2 = (a, b) => a < b ? a*4e6 + b : b*4e6 + a;
  const loop = (a, b) => { const L = [a, b]; seen.add(ek2(a, b)); for(;;){ const c = L[L.length-1], n = at.get(c); if(n.length !== 2) break; const d = n[0] === L[L.length-2] ? n[1] : n[0]; if(seen.has(ek2(c, d))) break; seen.add(ek2(c, d)); L.push(d); } return L; };
  const draw = L => { if(L.length < 8) return; const x = L.map(c => c % W1), y = L.map(c => Math.floor(c / W1)), n = L.length, R = 9; for(let i = 0; i < n; i += i + 4 < n ? 4 : Math.max(1, n - 1 - i)){ const r = Math.min(R, i, n - 1 - i); let a = 0, b = 0; for(let q = i - r; q <= i + r; q++){ a += x[q]; b += y[q]; } a /= (2*r + 1)*sc; b /= (2*r + 1)*sc; i ? out.lineTo(a, b) : out.moveTo(a, b); } };
  for(const pass of [0, 1]) for(const [a, n] of at){ if(!pass && n.length === 2) continue; for(const b of n) if(!seen.has(ek2(a, b))) draw(loop(a, b)); }
  return out;
}
const seaAt = (mx, my) => { const g = navGrid(), i = Math.floor(mx * g.sc), j = Math.floor(my * g.sc); return i < 0 || j < 0 || i >= g.gw || j >= g.gh ? -1 : g.id[j * g.gw + i]; };
// zijden in een zeegebied: jij plus wie met jouw vijanden vecht, tegen je vijanden
function seaSides(id){
  if(!ZP) navCalc();
  const me = G.player, en = enemiesOf(me), zp = ZP.zp[id] || {}; let A = 0, X = 0, N = 0;
  for(const n in zp){ if(n === me || (!atWar(n, me) && en.some(e => atWar(n, e)))) A += zp[n]; else if(atWar(n, me)) X += zp[n]; else N += zp[n]; }
  return {A, X, N};
}
function navPaint(){
  const g = navGrid(), Z = navZones(), zm = mapMode() === 'zee';
  const col = Z.map((z, i) => {
    if(!zm) return [0, 0, 0, 0];   // gewone kaart: alleen de grenzen tussen de gebieden
    const {A, X, N} = seaSides(z.id);
    if(A + X < 0.5) return [0, 0, 0, 0];   // geen oorlog op dit water: niet kleuren
    const s = A / (A + X); return s >= 0.5 ? [110, 165, 85, Math.round(55 + 60 * s)] : [190, 70, 55, Math.round(55 + 60 * (1 - s))];
  });
  const sig = (zm ? 'z' : 'p') + col.map(c => c.join(',')).join('|'); if(sig === g.sig) return g.cv; g.sig = sig;
  const x = g.cv.getContext('2d'), im = x.createImageData(g.gw, g.gh), o = im.data, id = g.id;
  for(let k = 0; k < id.length; k++){
    const v = id[k]; if(v < 0) continue;
    const c = col[v]; o[k*4] = c[0]; o[k*4+1] = c[1]; o[k*4+2] = c[2]; o[k*4+3] = c[3];
  }
  x.putImageData(im, 0, 0); return g.cv;
}
// in renderBase, direct na de zee (de kaart staat dan in kaartcoördinaten)
function drawSeaZones(ctx){
  if(!G || !G.navy || SET.easy) return;
  const zm = mapMode() === 'zee', px = Q/ctx.getTransform().a; ctx.save();
  if(zm){ ctx.imageSmoothingEnabled = true; ctx.drawImage(navPaint(), 0, 0, W, H); }
  ctx.strokeStyle = zm ? 'rgba(225,232,220,.5)' : 'rgba(225,232,220,.17)'; ctx.lineWidth = 1.3*px; ctx.setLineDash([7*px, 6*px]); ctx.lineJoin = 'round'; ctx.stroke(navGrid().lijn); ctx.restore();
}
// namen op het water (bovenlaag)
function drawSeaNames(ctx, u1){
  const Z = navZones(), zm = mapMode() === 'zee';
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const g = navGrid(), taken = [];
  for(const z of [...Z].sort((a, b) => (b.cells || 0) - (a.cells || 0))){
    const rad = Math.sqrt((z.cells || 0) / Math.PI) / g.sc / V.k;   // straal van het gebied op het scherm
    if(rad < (zm ? 34 : 60)) continue;
    const [x, y] = toScreen(z.lx, z.ly); if(x < -80 || y < -40 || x > CW + 80 || y > CH + 40) continue;
    const nm = z.nm.replace('Zee bij ', '').toUpperCase();
    ctx.font = 'italic 500 ' + (10.5*u1).toFixed(1) + 'px ' + FONT_UI; const tw = ctx.measureText(nm).width / 2 + 6, r = [x - tw, y - 28*u1, x + tw, y];
    if(taken.some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) continue; taken.push(r);
    ctx.font = 'italic 500 ' + (10.5*u1).toFixed(1) + 'px ' + FONT_UI; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(10,14,14,.7)'; ctx.fillStyle = zm ? '#EDEBDD' : 'rgba(200,215,210,.75)';
    ctx.strokeText(nm, x, y - 20*u1); ctx.fillText(nm, x, y - 20*u1);
    if(zm){ const {A, X} = seaSides(z.id); if(A + X >= 0.5){ const t = Math.round(100 * A / (A + X)) + '%'; ctx.font = '700 ' + (12*u1).toFixed(1) + 'px ' + FONT_UI; ctx.strokeText(t, x, y - 8*u1); ctx.fillStyle = A / (A + X) >= 0.5 ? '#B8D88A' : '#F09A86'; ctx.fillText(t, x, y - 8*u1); } }
  }
  ctx.restore();
}
// kaartje van een zeegebied: wie is er sterk, waar zijn je vloten, en stuur er een vloot heen
function seaCardH(id){
  const me = G.player, z = navZones()[id]; if(!z) return '';
  if(!ZP) navCalc();
  const {A, X} = seaSides(id), s = A + X >= 0.5 ? A / (A + X) : null, zp = ZP.zp[id] || {};
  const pw = Object.entries(zp).filter(e => e[1] >= 0.3).sort((a, b) => b[1] - a[1]).slice(0, 5);
  let chips = '<span class="chip2 ' + (s == null ? '' : s >= 0.5 ? 'good' : 'hot') + '" title="Overwicht: jij en wie met jouw vijanden vecht, tegen je vijanden. Landingen over deze zee kunnen vanaf 50%.">' + ic('vloot') + (s == null ? 'niemand' : Math.round(s * 100) + '% overwicht') + '</span>'
    + pw.map(([n, v]) => '<span class="chip2' + (atWar(me, n) ? ' hot' : '') + '" title="Vloot en vliegtuigen in de buurt"><span class="cdot" style="background:' + colorOf(n) + '"></span>' + esc(n === me ? 'Jij' : cname(n)) + ' ' + Math.round(v) + '</span>').join('');
  let h = '<div class="sel"><span class="sb"><b>' + esc(z.nm) + '</b></span><span class="chips">' + chips + '</span></div><div class="acts">';
  const here = (G.fleets || []).filter(f => f.zone === id && f.mode !== 'esc');
  if(here.length) h += '<span class="chip2 good">' + ic('vloot') + here.map(f => esc(f.nm)).join(', ') + '</span>';
  for(const f of (G.fleets || []).filter(f => !(f.zone === id && f.mode === 'sup'))){
    const subs = (f.ships.sub || 0) >= shipN(f.ships) * 0.6;
    h += '<button class="btn two" data-act="' + (subs ? 'szr:' : 'sz:') + f.id + ':' + id + '" title="' + esc(f.nm + (subs ? ': konvooien aanvallen in dit gebied' : ': overwicht bevechten in dit gebied')) + '">' + ic(subs ? 'sub' : 'vloot') + '<span>' + esc(f.nm) + ' hierheen<small>' + Math.round(shipN(f.ships)) + ' schepen · ' + (subs ? 'konvooien' : 'overwicht') + '</small></span></button>';
  }
  if(!(G.fleets || []).length) h += '<span class="chip2">Geen vloot: bouw schepen in Marine</span>';
  return h + '<button class="btn sm ghost" data-act="clear" aria-label="Sluiten">×</button></div>';
}
// kaartmodus Lucht: groen waar jouw jagers sterker zijn (parachutisten kunnen springen), rood waar die van de vijand dat zijn
function airFill(p, c, j){
  const me = G.player, en = enemiesOf(me);
  if(c !== me && !atWar(me, c)) return shade('#3A3D38', j*0.4);
  let fo = cover(me, p, 'fi'), fe = 0; for(const e of en) fe = Math.max(fe, cover(e, p, 'fi'));
  if(fo + fe < 0.05) return shade(c === me ? '#4A5045' : '#55443E', j*0.4);
  const t = clamp((fo - fe) / Math.max(1, fo + fe), -1, 1);
  return shade(t > 0 ? mixHex('#4E6B3A', '#9BD06A', t) : mixHex('#6B3A33', '#E2735E', -t), j*0.3);
}
function airChipsH(p){
  const me = G.player, c = G.ctrl[p]; if(c !== me && !atWar(me, c)) return '';
  let fo = cover(me, p, 'fi'), fe = 0; for(const e of enemiesOf(me)) fe = Math.max(fe, cover(e, p, 'fi'));
  let h = '<span class="chip2 ' + (fo > fe ? 'good' : fe > fo ? 'hot' : '') + '" title="Jagers boven deze provincie: jij tegen de vijand. Parachutisten springen alleen waar jij sterker bent.">' + ic('fi') + NF.format(Math.round(fo * 10) / 10) + ' · ' + NF.format(Math.round(fe * 10) / 10) + '</span>';
  const fi = G.air.filter(w => w.c === me && w.t === 'fi'), cas = G.air.filter(w => w.c === me && w.t === 'cas');
  if(fi.length) h += '<button class="btn sm" data-act="afi:' + p + '" title="Alle jagers: luchtoverwicht boven ' + esc(P[p].n) + '">' + ic('fi') + 'Jagers hier</button>';
  if(cas.length && c !== me) h += '<button class="btn sm" data-act="acas:' + p + '" title="Grondaanval: steun voor je divisies hier">' + ic('cas') + 'Grondsteun</button>';
  const paras = (UBY[me] || []).filter(u => u.t === 'para' && canDrop(u, p));
  if(c !== me && (UBY[me] || []).some(u => u.t === 'para')) h += paras.length ? '<button class="btn sm pri" data-act="apara:' + p + '">' + ic('para') + 'Parachutisten</button>' : '<span class="chip2" title="Parachutisten: binnen ' + PARA_KM + ' km, klaar, en jouw jagers sterker">' + ic('para') + (fo > fe ? 'te ver / niet klaar' : 'geen luchtoverwicht') + '</span>';
  return h;
}

/* ---- strategische stand: legerbalk onderaan en het paneel van één leger ---- */
const AB = {bar:null, pan:null, sig:'', psig:''};
// portret: een silhouet met pet in de kleur van het leger, met de rangsterren eronder
const genPort = (a, sz) => '<svg class="gport" viewBox="0 0 40 46" width="' + sz + '" height="' + Math.round(sz*1.15) + '" aria-hidden="true"><rect x="0" y="0" width="40" height="46" rx="2" fill="#2A2C22"/><rect x="1.5" y="1.5" width="37" height="43" rx="1" fill="none" stroke="' + a.col + '" stroke-width="1.6"/>'
  + '<path d="M8 44c1-8 5-12 12-12s11 4 12 12z" fill="' + (a.navy ? '#22304A' : '#55583F') + '"/><path d="M15 33l5 5 5-5" fill="none" stroke="#C9A44A" stroke-width="1.4"/><circle cx="20" cy="22" r="7" fill="#C9B79A"/>'
  + '<path d="M10 17c2-6 18-6 20 0l-2 2H12z" fill="' + (a.navy ? '#E8E4D8' : '#4A4D36') + '"/><rect x="11" y="17" width="18" height="2.6" fill="#2A2C22"/><circle cx="20" cy="13.6" r="1.6" fill="#C9A44A"/>'
  + Array.from({length:a.gen.sk}, (_, i) => '<path transform="translate(' + (20 - (a.gen.sk - 1)*3.4 + i*6.8 - 2.6) + ' 39.5) scale(.22)" d="M12 1.8 15 8.6 22.2 9.3 16.7 14.2 18.3 21.4 12 17.6 5.7 21.4 7.3 14.2 1.8 9.3 9 8.6z" fill="#E2C46A"/>').join('') + '</svg>';
// legerkaart: samenstelling per troepsoort, totaal en gemiddelde sterkte
function armyMix(a){
  const by = {}; let hp = 0, n = 0; for(const id of a.ids){ const u = unitById(id); if(!u) continue; by[u.t] = (by[u.t] || 0) + 1; hp += u.hp; n++; }
  const nm = t => (BAT[t] || {}).name || t, st = n ? Math.round(hp / n) : 0;
  return '<span class="abm">' + UTYPES.filter(t => by[t]).map(t => '<span title="' + esc(nm(t)) + '">' + ic(t) + by[t] + '</span>').join('') + '<span class="abn2">' + n + (n === 1 ? ' divisie' : ' divisies') + '</span></span>'
    + '<span class="abs" title="Gemiddelde sterkte ' + st + '%"><i style="width:' + st + '%;background:' + hpCol(st) + '"></i></span>';
}
// compacte legerbalk (veel legers): per leger een blokje met het nummer in de legerkleur (zoals het lipje op de fiches),
// het aantal divisies, het front en de sterkte; daarna vloten, luchtmacht en '+'
function armyBarCmp(){
  const me = G.player;
  const ar = G.armies.map(a => { let hp = 0, n = 0; for(const id of a.ids){ const u = unitById(id); if(u){ hp += u.hp; n++; } } const st = n ? Math.round(hp / n) : 0, atw = a.front && atWar(me, a.front);
    return '<button type="button" class="abc ck' + (UI.army === a.id ? ' on' : '') + (n ? '' : ' empty') + (a.ctl === 'zelf' ? ' self' : '') + '" data-army="' + a.id + '" style="--ac:' + a.col + '" title="' + esc(a.nm + ' · ' + GEN_RK[a.gen.sk - 1] + ' ' + a.gen.nm + ' · ' + n + ' divisies' + (n ? ', sterkte ' + st + '%' : '') + (a.front ? ' · front: ' + cname(a.front) : '') + (a.goal ? ' · doel: ' + P[a.goal].n : '')) + '">'
      + '<i class="abno">' + a.id + '</i><span class="ckb"><b>' + n + '</b>' + (a.front ? '<i class="abf" style="background:' + colorOf(a.front) + '"></i>' : '') + (atw ? ic('zwaard') : '') + (a.goal ? ic('doel') : '') + '</span><span class="abs"><i style="width:' + st + '%;background:' + hpCol(st) + '"></i></span></button>'; }).join('');
  const fl = (G.fleets || []).map(f => '<button type="button" class="abc ck fl' + (UI.fleet === f.id ? ' on' : '') + '" data-army="fl:' + f.id + '" title="' + esc(f.nm + ' · admiraal ' + f.adm.nm + ' · ' + Math.round(shipN(f.ships)) + ' schepen') + '"><i class="abno">' + ic(f.task === 'raid' ? 'sub' : 'vloot') + '</i><span class="ckb"><b>' + Math.round(shipN(f.ships)) + '</b></span></button>').join('');
  const air = '<button type="button" class="abc ck air' + (UI.airp ? ' on' : '') + '" data-army="air" title="Luchtmacht: ' + (ACNT[me] || 0) + ' eskaders · taak ' + AMODE[G.airMode || 'auto'][0] + '"><i class="abno">' + ic('fi') + '</i><span class="ckb"><b>' + (ACNT[me] || 0) + '</b></span></button>';
  return '<span class="ckg" aria-label="Legers">' + ar + '<button type="button" class="abc ck abn" data-army="new" title="Nieuw leger uit je selectie" aria-label="Nieuw leger">+</button></span><span class="ckg" aria-label="Marine en luchtmacht">' + fl + air + '</span>';
}
function renderArmies(){
  const on = stratOn() && !G.over && hudMode() === 'game';
  if(!AB.bar){ AB.bar = document.createElement('nav'); AB.bar.id = 'armybar'; AB.bar.setAttribute('aria-label', 'Legers'); document.body.appendChild(AB.bar); AB.pan = document.createElement('section'); AB.pan.id = 'armypanel'; AB.pan.className = 'glass'; AB.pan.setAttribute('aria-label', 'Leger'); document.body.appendChild(AB.pan);
    AB.bar.addEventListener('click', armyClick); AB.pan.addEventListener('click', armyClick); }
  document.body.classList.toggle('strat', on);
  if(!on){ AB.bar.hidden = AB.pan.hidden = true; return; }
  stratSync();
  const nC = G.armies.length + (G.fleets || []).length + 2, cmp = nC * (innerWidth < 900 ? 125 : 178) > (innerWidth < 900 ? innerWidth - 12 : innerWidth - 300);   // past het niet op één rij: compacte blokjes
  const h = cmp ? armyBarCmp() : G.armies.map(a => { const atw = a.front && atWar(G.player, a.front);
      return '<button type="button" class="abc' + (UI.army === a.id ? ' on' : '') + (a.ctl === 'zelf' ? ' self' : '') + '" data-army="' + a.id + '" style="--ac:' + a.col + '" title="' + esc(a.nm + ' · ' + GEN_RK[a.gen.sk - 1] + ' ' + a.gen.nm + ' · ' + a.ids.length + ' divisies' + (a.front ? ' · front: ' + cname(a.front) : '')) + '">'
        + genPort(a, 30) + '<span class="abt"><span class="abh"><b>' + esc(a.nm) + '</b>' + (a.front ? '<i class="abf" style="background:' + colorOf(a.front) + '" title="Front: ' + esc(cname(a.front)) + '"></i>' + (atw ? ic('zwaard') : '') : '') + (a.goal ? ic('doel') : '') + '<em>' + ic(EZ_HOUD[a.mode][2]) + '</em></span>' + armyMix(a) + '</span></button>'; }).join('')
    + (G.fleets || []).map(f => '<button type="button" class="abc fl' + (UI.fleet === f.id ? ' on' : '') + '" data-army="fl:' + f.id + '" title="' + esc(f.nm + ' · admiraal ' + f.adm.nm + ' · ' + Math.round(shipN(f.ships)) + ' schepen' + (f.zone != null && navZones()[f.zone] ? ' · ' + navZones()[f.zone].nm : '')) + '">' + genPort({col:f.col, gen:f.adm, navy:1}, 30) + '<span class="abt"><span class="abh"><b>' + esc(f.nm) + '</b><em>' + ic(NMODE[f.task || f.mode] ? NMODE[f.task || f.mode][2] : 'vloot') + '</em></span><span class="abm">' + Object.keys(NSHIP).filter(t => f.ships[t] >= 0.5).map(t => '<span title="' + NSHIP[t][0] + '">' + ic(t) + Math.round(f.ships[t]) + '</span>').join('') + '<span class="abn2">' + Math.round(shipN(f.ships)) + ' schepen</span></span></span></button>').join('')
    + (() => { const by = {fi:0, cas:0, bo:0}; for(const w of G.air) if(w.c === G.player && by[w.t] != null) by[w.t]++; return '<button type="button" class="abc air' + (UI.airp ? ' on' : '') + '" data-army="air" title="Luchtmacht: ' + (ACNT[G.player] || 0) + ' eskaders · taak ' + AMODE[G.airMode || 'auto'][0] + '"><span class="apic">' + ic('fi') + '</span><span class="abt"><span class="abh"><b>Luchtmacht</b><em>' + ic(AMODE[G.airMode || 'auto'][2]) + '</em></span><span class="abm">' + Object.keys(by).filter(t => by[t]).map(t => '<span>' + ic(t) + by[t] + '</span>').join('') + '<span class="abn2">' + (ACNT[G.player] || 0) + ' eskaders</span></span></span></button>'; })()
    + '<button type="button" class="abc abn" data-army="new" title="Nieuw leger uit je selectie (of leeg)">' + ic('leger') + '<span class="abt"><b>+ Leger</b></span></button>';
  if(h !== AB.sig){ AB.sig = h; AB.bar.innerHTML = h; AB.bar.classList.toggle('cmp', cmp); }
  AB.bar.hidden = false;
  { const bh = AB.bar.offsetHeight; if(bh !== AB.bh){ AB.bh = bh; document.documentElement.style.setProperty('--abh', bh + 'px'); } }   // het paneel staat net boven de balk, ook als die twee rijen hoog is
  const fl = (G.fleets || []).find(x => x.id === UI.fleet);
  if(UI.airp && !UI.sheet){ const fh = airPanelH(); if(fh !== AB.psig){ AB.psig = fh; AB.pan.innerHTML = fh; } AB.pan.hidden = false; return; }
  if(fl && !UI.sheet){ const fh = fleetPanelH(fl); if(fh !== AB.psig){ AB.psig = fh; AB.pan.innerHTML = fh; } AB.pan.hidden = false; return; }
  const a = G.armies.find(x => x.id === UI.army);
  if(!a || UI.sheet || (UI.armyGoal && innerWidth < 900)){ AB.pan.hidden = true; AB.psig = ''; return; }   // telefoon: tijdens het aanwijzen van een doel de kaart vrijhouden
  const me = G.player, by = {}; for(const id of a.ids){ const u = unitById(id); if(u) by[u.t] = (by[u.t] || 0) + 1; }
  const fronts = [...new Set(enemiesOf(me).concat(neighbors(me)))].filter(c => alive(c) && c !== me && !isAlly(c)).sort((x, y) => atWar(me, y) - atWar(me, x));
  const g = a.gen, tr = GEN_TR[g.tr], sel = [...UI.sel].map(unitById).filter(u => u && u.c === me).length;
  const ph = '<div class="aph">' + genPort(a, 44) + '<div class="apg"><small>' + GEN_RK[g.sk - 1] + '</small><b>' + esc(g.nm) + '</b><span class="aptr" title="' + esc(tr[1]) + '">' + ic(tr[2]) + tr[0] + '</span><span class="apxp" title="Ervaring tot de volgende bevordering"><i style="width:' + (g.sk >= 5 ? 100 : Math.min(100, Math.round(100 * g.xp / (40 * g.sk)))) + '%"></i></span></div>'
    + '<div class="apn"><b style="color:' + a.col + '">' + esc(a.nm) + '</b><small>' + a.ids.length + ' divisies</small></div><button type="button" class="xclose" data-army="close" aria-label="Sluiten">×</button></div>'
    + '<div class="apu">' + Object.entries(by).map(([t, k]) => '<span title="' + esc((BAT[t] || {}).name || t) + '">' + ic(t) + k + '</span>').join('') + '</div>'
    + '<div class="sec">Bevel</div><div class="gsegs apctl"><button type="button" class="gseg' + (a.ctl !== 'zelf' ? ' on' : '') + '" data-army="ctl:gen" title="De generaal voert dit leger: houding, front en slagplan kies jij">' + ic('gen') + 'Generaal</button><button type="button" class="gseg' + (a.ctl === 'zelf' ? ' on' : '') + '" data-army="ctl:zelf" title="Jij geeft de bevelen: tik op de kaart en het hele leger gaat erheen of valt aan">' + ic('doel') + 'Zelf</button></div>'
    + (a.ctl === 'zelf' ? armyOrdH(a) : ''
    + '<div class="sec">Houding</div><div class="gsegs">' + ['att', 'bal', 'def'].map(m => '<button type="button" class="gseg' + (a.mode === m ? ' on' : '') + '" data-army="mode:' + m + '" title="' + EZ_HOUD[m][1] + '">' + ic(EZ_HOUD[m][2]) + EZ_HOUD[m][0] + '</button>').join('') + '</div>'
    + '<div class="sec">Front</div><div class="apfr"><button type="button" class="gseg' + (!a.front ? ' on' : '') + '" data-army="front:" title="Geen vast front: het leger helpt waar het nodig is">Overal</button>'
    + fronts.slice(0, 10).map(c => '<button type="button" class="gseg' + (a.front === c ? ' on' : '') + '" data-army="front:' + c + '" title="' + esc(cname(c)) + (atWar(me, c) ? ' (in oorlog)' : ' (opstellen aan de grens)') + '"><i class="abf" style="background:' + colorOf(c) + '"></i>' + esc(cname(c)) + (atWar(me, c) ? ic('zwaard') : '') + '</button>').join('') + '</div>'
    + '<div class="sec">Slagplan</div><div class="apgo">' + (a.goal ? '<span>' + ic('doel') + esc(P[a.goal].n) + '</span><button type="button" class="btn sm" data-army="goal:">Wis</button>' : '<span class="mut">Geen doel</span>')
    + '<button type="button" class="btn sm' + (UI.armyGoal ? ' pri' : '') + '" data-army="goal">' + ic('doel') + (UI.armyGoal ? 'Tik op de kaart…' : 'Doel aanwijzen') + '</button></div>'
    )
    + armyWarnH(a)
    + '<div class="sec">Divisies</div><div class="apdv"><button type="button" class="btn sm" data-army="add"' + (sel ? '' : ' disabled') + ' title="Zet de geselecteerde divisies in dit leger">' + ic('leger') + 'Selectie erbij' + (sel ? ' (' + sel + ')' : '') + '</button>'
    + '<button type="button" class="btn sm" data-army="pick" title="Selecteer de divisies van dit leger op de kaart">' + ic('prov') + 'Toon</button>'
    + '<button type="button" class="btn sm" data-army="gen" title="Andere generaal (5 bevelpunten)"' + (nat(me).cp >= 5 ? '' : ' disabled') + '>' + ic('gen') + 'Wissel generaal</button>'
    + (G.armies.length > 1 ? '<button type="button" class="btn sm ghost" data-army="del" title="Leger opheffen: de divisies gaan naar het kleinste andere leger">' + ic('wit') + 'Opheffen</button>' : '') + '</div>';
  if(ph !== AB.psig){ AB.psig = ph; AB.pan.innerHTML = ph; }
  AB.pan.hidden = false;
}
function armyClick(e){
  const b = e.target.closest('[data-army]'); if(!b || !G || b.disabled) return;
  sfx('tap');
  const v = b.dataset.army, me = G.player, a = G.armies.find(x => x.id === UI.army);
  if(v === 'new'){ const ids = [...UI.sel].map(unitById).filter(u => u && u.c === me).map(u => u.id); for(const x of G.armies) x.ids = x.ids.filter(id => !ids.includes(id)); const na = stratNewArmy(ids); G.armies.push(na); UI.army = na.id; clearSel(); toast(na.nm + ' opgericht onder ' + GEN_RK[na.gen.sk - 1] + ' ' + na.gen.nm + (ids.length ? ' (' + ids.length + ' divisies)' : '; selecteer divisies en kies Selectie erbij'), 'good', 'army'); }
  else if(v === 'close'){ UI.army = null; UI.fleet = null; UI.airp = false; }
  else if(v === 'air'){ UI.airp = !UI.airp; UI.army = null; UI.fleet = null; }
  else if(v.startsWith('am:')){ G.airMode = v.slice(3); ZP = null; }
  else if(/^\d+$/.test(v)){ UI.army = UI.army === +v ? null : +v; UI.fleet = null; UI.airp = false; }
  else if(v.startsWith('fl:')){ const id = +v.slice(3); UI.fleet = UI.fleet === id ? null : id; UI.army = null; UI.airp = false; }
  else if(/^f(m:|z:|split|adm|del)/.test(v)) fleetClick(v);
  else if(a){
    if(v.startsWith('ctl:')){ a.ctl = v.slice(4); if(a.ctl === 'gen'){ a.ord = null; for(const id of a.ids){ const u = unitById(id); if(u){ u.man = false; u.hold = false; } } } toast(a.nm + (a.ctl === 'zelf' ? ': jij hebt het bevel. Tik op de kaart om het leger te sturen' : ': de generaal neemt het bevel over'), 'good', 'ctl'); }
    else if(v === 'halt'){ for(const id of a.ids){ const u = unitById(id); if(u && !u.air){ u.path = []; u.att = null; u.prog = 0; u.hold = true; u.man = true; } } a.ord = null; }
    else if(v.startsWith('mode:')) a.mode = v.slice(5);
    else if(v.startsWith('front:')){ a.front = v.slice(6) || null; a.goal = null; }
    else if(v === 'goal') UI.armyGoal = !UI.armyGoal;
    else if(v === 'goal:') a.goal = null;
    else if(v === 'add'){ const ids = [...UI.sel].map(unitById).filter(u => u && u.c === me).map(u => u.id); for(const x of G.armies) x.ids = x.ids.filter(id => !ids.includes(id)); a.ids.push(...ids); for(const id of ids){ const u = unitById(id); if(u){ u.man = false; u.hold = false; } } clearSel(); }
    else if(v === 'pick'){ UI.sel = new Set(a.ids); fitSel && fitSel(); }
    else if(v === 'gen'){ const n = nat(me); if(n.cp >= 5){ n.cp -= 5; a.gen = stratGen(); toast(a.nm + ': nieuwe bevelhebber ' + GEN_RK[a.gen.sk - 1] + ' ' + a.gen.nm + ' (' + GEN_TR[a.gen.tr][0] + ')', 'good', 'army'); } }
    else if(v === 'del' && G.armies.length > 1){ G.armies = G.armies.filter(x => x !== a); const m = G.armies.reduce((p, x) => x.ids.length < p.ids.length ? x : p); m.ids.push(...a.ids); UI.army = null; }
  }
  stratSync(); AB.sig = ''; AB.psig = ''; overDirty = true; stripSig = null; renderAll();
}
