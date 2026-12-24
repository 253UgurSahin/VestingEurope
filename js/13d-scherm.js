'use strict';
/* ================= Commandant: bediening en schermen ================= */
/* Bediening in één zin: kies een leger (kaart onderin of het figuur op de kaart) en tik op een vijandelijke provincie = aanvallen.
   Alles wat het spel verandert loopt via act(naam, …) met gewone waarden (nummers en tekst), zodat een bevel online naar de gastheer
   gestuurd kan worden. Alles wat alleen dít scherm verandert (kiezen, openen) staat in cmdDo.
   Knoppen dragen data-cmd="naam:waarde:waarde"; één luisteraar handelt ze af. */
const ORD = {vrij:['gen', 'General', 'The general runs this army: it is defended and sent to attack where possible. On Hard and Brutal he is careful'], zelf:['hand', 'Manual', 'You command the divisions. This army stays put until you give an order'], def:['schild', 'Defend', '+25% defence, digs in twice as fast (up to +35%) and retreats in time. Only attacks to retake your own land'], att:['zwaard', 'Attack', 'Choose a target: the army gathers, prepares (up to +40%) and breaks through']};
// waarom een opdracht nu niet kan: icoon, kort in het paneel, uitgelegd
const WHYT = {zee:['vloot', 'zee', 'win the sea first', 'Send a fleet or build ships'], weg:['stop', 'no route', 'no route there', 'Choose another place'], para:['para', 'only paras', 'only paratroopers', 'Add infantry or tanks']};
const whyH = o => { const w = WHYT[o.why]; return w ? '<span class="cpt warc"' + tipA(w[2][0].toUpperCase() + w[2].slice(1) + '\n' + w[3]) + '>' + ic(w[0]) + w[1] + '</span>' : ''; };
const AMODE = {auto:['gen', 'General', 'The general distributes the wings'], leger:['leger', 'Front', 'Wings support your armies'], zee:['vloot', 'Sea', 'Counts double for control of the sea']};
/* ---- bevelen die het spel veranderen ---- */
const actIds = ids => ids.map(unitById).filter(u => u && u.c === G.player && !u.air);
const ACT = {
  plan(id, k, p){
    const a = armyBy(id); if(!a) return false; const o = a.plan;
    if(k === 'att'){
      if(!P[p] || G.ctrl[p] === G.player || friendly(G.player, G.ctrl[p])) return false;
      if(o.k === 'att'){ if(o.goal === p) return true; o.goal = p; o.sk = 0; o.w = 0; }   // bijsturen: voorbereiding en vaart blijven
      else planSet(a, {k:'att', goal:p, st:'prep', pr:(a.mom || 0) > G.day ? 0.5 : 0});   // net gewonnen: half voorbereid verder
      if(a.ids.length){ buildIdx(); attNu(a); }
    } else { planSet(a, k === 'def' ? {k:'def', at:p || null} : {k:k === 'zelf' ? 'zelf' : 'vrij'}); if(k === 'def' && a.ids.length) defGo(a); }
    return true;
  },
  opt(id, k, v){ const a = armyBy(id); if(!a || a.plan.k !== 'att') return false; if(k === 'bz' && a.plan.bz === 2) return false; a.plan[k] = v ? 1 : 0; return true; },
  go(id){ const a = armyBy(id), o = a && a.plan; if(!o || o.k !== 'att' || o.st !== 'prep' || !o.rt || !atWar(G.player, G.ctrl[o.rt[0]])) return false; buildIdx(); opGo(a); return true; },
  halt(id){ const a = armyBy(id); if(!a) return false; for(const u of armyU(a)){ u.att = null; u.air = false; u.path = []; u.prog = 0; } planSet(a, {k:'def', at:null}); return true; },
  neu(ids){ if(G.armies.length >= LEGERS_MAX) return false; ids = actIds(ids || []).map(u => u.id); for(const x of G.armies) x.ids = x.ids.filter(i => !ids.includes(i)); const a = stratNewArmy(ids, true); G.armies.push(a); ACT.vrij(ids); stratSync(); opIndex(); return a.id; },
  naar(id, ids){ const a = armyBy(id); if(!a) return false; ids = actIds(ids).map(u => u.id); const nu = ids.filter(i => !a.ids.includes(i)), som = nu.reduce((s, i) => s + opPr(i), 0); for(const x of G.armies) x.ids = x.ids.filter(i => !ids.includes(i)); a.ids.push(...ids); opMeng(a, nu.length, som); ACT.vrij(ids); stratSync(); opIndex(); return true; },
  split(id){
    const a = armyBy(id); if(!a || G.armies.length >= LEGERS_MAX) return false; const us = armyU(a), q = opAt(us), o = {}; if(us.length < 2) return false; for(const u of us) (o[u.t] ||= []).push(u);   // van elke soort de helft, de oostelijke helft bij elkaar
    let dx = 0, dy = 0; for(const u of us){ dx += Math.abs(P[u.loc].a[0] - q[0]); dy += Math.abs(P[u.loc].a[1] - q[1]); } const ax = dx >= dy ? 0 : 1, h = [];
    let r = 0; for(const t in o){ o[t].sort((x, y) => P[y.loc].a[ax] - P[x.loc].a[ax]); const n = (o[t].length + (r++ % 2)) >> 1; h.push(...o[t].slice(0, n).map(u => u.id)); }
    a.ids = a.ids.filter(i => !h.includes(i)); const b = stratNewArmy(h, true); b.plan = a.plan.k === 'def' ? {k:'def', at:null} : {k:a.plan.k === 'zelf' ? 'zelf' : 'vrij'}; G.armies.push(b); stratSync(); opIndex(); return b.id;
  },
  bij(id){ const a = armyBy(id); if(!a || G.armies.length < 2) return false; const q = opAt(armyU(a)) || [0, 0]; let b = null, bd = Infinity; for(const x of G.armies){ if(x === a) continue; const z = opAt(armyU(x)) || [1e6, 1e6], d = Math.hypot(z[0] - q[0], z[1] - q[1]); if(d < bd){ bd = d; b = x; } } const n = a.ids.length, som = a.ids.reduce((s, i) => s + opPr(i), 0), mom = n > b.ids.length ? a.mom || 0 : b.mom || 0; b.ids.push(...a.ids); opMeng(b, n, som); b.mom = mom; for(const it of G.rq || []) if(it.a === a.id) it.a = b.id; G.armies = G.armies.filter(x => x !== a); stratSync(); opIndex(); return b.id; },
  baas(id){ const a = armyBy(id), n = nat(G.player); if(!a || n.cp < 5) return false; n.cp -= 5; a.gen = stratGen(); return true; },
  vrij(ids){ for(const u of actIds(ids)){ u.man = false; u.hold = false; u.g = null; u.gst = false; } return true; },
  rq(k, id, n){ return rqAdd(k, id, n); }, rqd(i, k, m){ if(k && (!G.rq[i] || G.rq[i].k !== k)) i = G.rq.findIndex(x => x.k === k); if(!G.rq[i]) return false; const s = G.rq[i].k; rqDel(i); for(let j = 1; j < (m || 1); j++){ const l = G.rq.map(x => x.k).lastIndexOf(s); if(l < 0) break; rqDel(l); } return true; },   // k en p: de rij kan online net zijn opgeschoven
  bld(k, p){ return bldAdd(k, p); }, bldd(i, p){ if(p && (!G.bq[i] || G.bq[i].p !== p)) i = G.bq.findIndex(x => x.p === p); if(!G.bq[i]) return false; bldDel(i); return true; },
  eco(k){ if(!ECO[k]) return false; G.eco = k; return true; }, res(k){ return resPick(k); },
  // wat doet de generaal? 'leger' = de legers zonder eigen opdracht, de rest zijn losse schakelaars. gen = alles tegelijk
  auto(k, v){
    v = !!v; if(k === 'prod') G.prodAuto = v; else if(k === 'bld') G.bldAuto = v; else if(k === 'res') G.resAuto = v; else if(k === 'act' || k === 'air') genCfg()[k] = v;
    else if(k === 'leger'){ G.legZelf = !v; for(const a of G.armies) if(a.plan.k === (v ? 'zelf' : 'vrij')) planSet(a, {k:v ? 'vrij' : 'zelf'}); }
    else if(k === 'vloot'){ G.vlootZelf = !v; for(const f of G.fleets || []) if((f.mode === 'auto') !== v) ACT.vloot(f.id, 'm', v ? 'auto' : f.task || 'sup'); }
    return true;
  },
  gen(v){ for(const [k] of GENDEEL) ACT.auto(k, v); if(v) ACT.los(null); return true; },
  los(id){ for(const u of G.units) if(u.c === G.player && (u.man || u.hold) && (id == null || (ARMYOF.get(u.id) || {}).id === id)) ACT.vrij([u.id]); return true; },   // troepen die jij ergens neerzette weer bij hun leger
  red(id){ const o = (G.off || []).find(x => x.id === id); buildIdx(); const a = o && offSend(o); return a ? a.id : false; },
  lucht(k){ if(!AMODE[k]) return false; G.airMode = k; ZP = null; return true; },
  vloot(id, k, v){
    const f = (G.fleets || []).find(x => x.id === id); if(!f) return false; ZP = null;
    if(k === 'm'){ f.mode = v; if((v === 'sup' || v === 'raid') && f.zone == null){ navCalc(); f.zone = ZP.zw[G.player] ? [...ZP.zw[G.player]][0] ?? null : null; } if(v !== 'auto') f.task = v; }
    else if(k === 'z'){ f.zone = v; const sub = (f.ships.sub || 0) >= shipN(f.ships)*0.6; if(f.mode === 'auto' || f.mode === 'esc') f.mode = sub ? 'raid' : 'sup'; f.task = f.mode; }
    else if(k === 's'){ if(G.fleets.length >= LEGERS_MAX) return false; const h = {}; let r = 0, s = 0; for(const t in f.ships){ const v = f.ships[t] || 0; s += h[t] = Math.floor((v + (Math.floor(v) % 2 ? r++ % 2 : 0))/2); } if(!s) return false; for(const t in h) f.ships[t] -= h[t]; const n = navNewFleet(h, f.mode); n.zone = f.zone; G.fleets.push(n); return n.id; }
    else if(k === 'b' && G.fleets.length > 1){ const o = G.fleets.find(x => x !== f); for(const t in f.ships) o.ships[t] = (o.ships[t] || 0) + (f.ships[t] || 0); G.fleets = G.fleets.filter(x => x !== f); return o.id; }
    return true;
  }
};
let ODV = 0, ACTNET = null;   // online: een gast stuurt zijn bevel naar de gastheer (zie 15b)
function act(k, ...v){
  if(!G || G.over) return false; if(ACTNET) return ACTNET(k, v);
  const r = ACT[k](...v); overDirty = true; ODV++; if(NET.rol) netNa(k, v, NET.id); if(r && (k === 'rq' || k === 'plan' || k === 'loop')) (G.fs ||= {})[k === 'rq' ? 'rq' : 'stuur'] = 1;   // voor de eerste stappen
  return r;
}

/* ---- kleine bouwstenen ---- */
const ringH = (p, inner, cls) => '<span class="rg' + (cls ? ' ' + cls : '') + '" style="--p:' + Math.round(100*clamp(p || 0, 0, 1)) + '"><i>' + inner + '</i></span>';
const tipA = t => ' data-tip="' + esc(t) + '" aria-label="' + esc(t.split('\n')[0]) + '"';
const cbtn = (cmd, icon, tip, cls, lbl, dis) => '<button type="button" class="cb' + (cls ? ' ' + cls : '') + '" data-cmd="' + cmd + '"' + tipA(tip) + (dis ? ' disabled' : '') + '>' + (icon ? ic(icon) : '') + (lbl != null && lbl !== '' ? '<b>' + lbl + '</b>' : '') + '</button>';
// knop met een teken én een woord: kn = data-cmd (cmdDo), kna = data-act (de strook)
const kna = (at, v, icon, lbl, tip, cls, dis) => '<button type="button" class="kn' + (cls ? ' ' + cls : '') + '" data-' + at + '="' + v + '"' + (tip ? ' data-tip="' + esc(tip) + '"' : '') + (dis ? ' disabled' : '') + '>' + ic(icon) + '<span>' + lbl + '</span></button>', kn = (...v) => kna('cmd', ...v);
// schakelaar die zegt wie het doet: de generaal of jij
const swH = (k, on, tip) => '<button type="button" class="sw' + (on ? ' on' : '') + '" role="switch" aria-checked="' + !!on + '" data-cmd="auto:' + k + '" data-tip="' + esc(tip) + '" aria-label="' + esc(tip.split('\n')[0]) + '">' + ic(on ? 'gen' : 'hand') + '<b>' + (on ? 'General' : 'Manual') + '</b><i></i></button>';
/* ---- de generaal: wat doet hij voor je, en wat doe je zelf? ---- */
const GENDEEL = [
  ['leger', 'leger', 'Commanding troops', 'Defends your borders and attacks where possible', 'You command your armies. They do nothing without your order'],
  ['prod', 'inf', 'Making troops', 'Orders divisions, aircraft and ships when the queue is empty', 'You choose what is made, under Troops'],
  ['bld', 'fab', 'Building', 'Builds factories and roads when the queue is empty', 'You choose what is built, under Build'],
  ['res', 'tech', 'Research', 'Picks the next research', 'You choose the research, under Build'],
  ['vloot', 'vloot', 'Fleet', 'The admirals choose their own sea and task', 'You choose the sea and task for each fleet'],
  ['air', 'fi', 'Air force', 'Sends your aircraft to the front', 'You send your aircraft'],
  ['act', 'bevel', 'Special actions', 'Uses rockets, sabotage and bunkers when it helps', 'You use the actions, under Actions']
];
// 1 = de generaal, 0 = jij, 0,5 = van allebei wat
function genDoet(k){
  if(k === 'prod') return G.prodAuto !== false ? 1 : 0; if(k === 'bld') return G.bldAuto !== false ? 1 : 0; if(k === 'res') return G.resAuto !== false ? 1 : 0;
  if(k === 'act' || k === 'air') return genCfg()[k] ? 1 : 0;
  if(k === 'vloot'){ const l = G.fleets || [], n = l.filter(f => f.mode === 'auto').length; return !l.length ? G.vlootZelf ? 0 : 1 : n === l.length ? 1 : n ? .5 : 0; }
  const l = G.armies.filter(a => a.ids.length), n = l.filter(a => a.plan.k !== 'zelf').length; return !l.length ? G.legZelf ? 0 : 1 : n === l.length && !G.legZelf ? 1 : n ? .5 : 0;
}
// het woord op de knop Generaal. De speciale acties tellen niet mee: die staan op hogere niveaus met opzet uit
function genStaat(){ const l = GENDEEL.filter(g => g[0] !== 'act').map(g => genDoet(g[0])); return l.every(v => v === 1) ? 'aan' : l.every(v => !v) ? 'uit' : 'deels'; }
const losN = id => { let n = 0; for(const u of UBY[G.player] || []) if((u.man || u.hold) && !u.gst && (id == null || (ARMYOF.get(u.id) || {}).id === id)) n++; return n; };   // hoeveel divisies staan waar jij ze neerzette
function autoH(){
  const st = genStaat(), los = losN(), W = {aan:['The general handles everything', 'You don’t have to command your troops. You can always step in: your orders come first.'], deels:['You do it together', 'The general does whatever is set to General below. The rest is up to you.'], uit:['You handle everything yourself', 'Your armies, factories and research do nothing without your order.']}[st];
  const rij = (k, icon, nm, zin, v, cmd, cls) => '<button type="button" class="grij' + (v ? ' on' : '') + (cls || '') + '" role="switch" aria-checked="' + (v === .5 ? 'mixed' : !!v) + '" data-cmd="' + cmd + '">' + icon + '<span><b>' + nm + '</b><small>' + zin + '</small></span><em>' + (v === .5 ? 'Partly' : v ? 'General' : 'Manual') + '</em><i class="gsw"></i></button>';
  let h = headH('gen', 'General') + '<div class="gtop ' + st + '"><b>' + W[0] + '</b><p>' + W[1] + '</p><div>' + kn('gen:1', 'gen', 'Turn all on', '', st === 'aan' ? 'on' : '') + kn('gen:0', 'hand', 'Do it all myself', '', st === 'uit' ? 'on' : '') + '</div></div>';
  if(los) h += '<div class="glos">' + ic('hand') + '<span><b>' + los + (los === 1 ? ' division stays' : ' divisions stay') + ' put</b><small>You placed them there</small></span>' + kn('los', 'gen', 'Give back') + '</div>';
  h += '<div class="sec">Who does what?</div>' + GENDEEL.filter(g => g[0] !== 'vloot' || (G.fleets || []).length).map(([k, i, nm, ja, nee]) => { const v = genDoet(k); return rij(k, ic(i), nm, v === .5 ? 'Differs per ' + (k === 'vloot' ? 'vloot' : 'leger') : v ? ja : nee, v, 'auto:' + k); }).join('');
  const l = G.armies.filter(a => a.ids.length); if(l.length) h += '<div class="sec">Per army</div>' + l.map(a => { const o = a.plan, z = o.k === 'zelf' || o.k === 'vrij'; return rij('', '<i class="acn" style="--ac:' + a.col + '">' + legNr(a) + '</i>', esc(a.nm), z ? (o.k === 'vrij' ? 'The general runs this army' : 'Waiting for your order') : 'Has your order: ' + (o.k === 'att' ? 'attack ' + esc(plek(o.goal)) : 'defend' + (o.at ? ' near ' + esc(plek(o.at)) : ' the border')), o.k === 'zelf' ? 0 : 1, z ? 'plan:' + a.id + ':' + (o.k === 'vrij' ? 'zelf' : 'vrij') : 'army:' + a.id, z ? '' : ' eigen'); }).join('');
  return h;
}
const oddH = r => r == null ? '' : '<b class="odd ' + oddCls(r) + '">' + oddPct(r) + '%</b>';
// 3D-figuren in de schermen: één keer verkleind als achtergrond in de opmaak gezet (--f-naam), dus de schermen zelf blijven licht
let FIGC = '';
const FIGK = ['inf', 'mot', 'tank', 'art', 'mar', 'para', 'aa', 'fi', 'cas', 'bo', 'dd', 'cr', 'bb', 'sub', 'fabriek', 'bunker2', 'radar', 'vliegveld', 'hoofdstad', 'raket', 'bom', 'dyn', 'weg'], FIGA = {rocket:'raket', nuke:'bom', atom:'bom'};
const FIGI = {raket:'rocket', bom:'nuke', dyn:'sabot', hoofdstad:'stad'}; for(const k in BLD) FIGI[k] = FIGI[BLD[k].o3] = BLD[k].ic;   // icoon als de plaat met figuren niet geladen is
const RQ_NM = {dd:'Destroyer', sub:'Submarine', cr:'Cruiser', bb:'Battleship', bo:'Bomber', fi:'Fighter', cas:'Ground attack', para:'Paras'};   // korte namen voor op de tegels
const unitFig = (t, n) => '<span data-tip="' + esc(rqName(t)) + '">' + figH(t, 'mini') + n + '</span>';
function figInit(){ if(!O3A.ok) return; const col = G ? o3col(G.player) : '#8C9657', id = (G ? '' : 'start') + col + devicePixelRatio; if(FIGC === id) return; FIGC = id; const st = document.documentElement.style; O3A.tijd = -1e9; for(const k of G ? FIGK : ['inf', 'tank']){ const s = o3spr(k, col, 112); if(s) st.setProperty('--f-' + k, 'url(' + s.toDataURL('image/png') + ')'); } }
const figH = (k, cls) => O3A.ok && FIGK.includes(k) ? '<i class="fig' + (cls ? ' ' + cls : '') + '" style="background-image:var(--f-' + k + ')"></i>' : '<i class="fig fi0' + (cls ? ' ' + cls : '') + '">' + ic(FIGI[k] || k) + '</i>';
const genPort = (a, sz) => '<svg class="gport" viewBox="0 0 40 46" width="' + sz + '" height="' + Math.round(sz*1.15) + '" aria-hidden="true"><rect width="40" height="46" rx="2" fill="#2A2C22"/><rect x="1.5" y="1.5" width="37" height="43" rx="1" fill="none" stroke="' + a.col + '" stroke-width="1.6"/>'
  + '<path d="M8 44c1-8 5-12 12-12s11 4 12 12z" fill="' + (a.navy ? '#22304A' : '#55583F') + '"/><path d="M15 33l5 5 5-5" fill="none" stroke="#C9A44A" stroke-width="1.4"/><circle cx="20" cy="22" r="7" fill="#C9B79A"/>'
  + '<path d="M10 17c2-6 18-6 20 0l-2 2H12z" fill="' + (a.navy ? '#E8E4D8' : '#4A4D36') + '"/><rect x="11" y="17" width="18" height="2.6" fill="#2A2C22"/><circle cx="20" cy="13.6" r="1.6" fill="#C9A44A"/>'
  + Array.from({length:a.gen.sk}, (_, i) => '<path transform="translate(' + (20 - (a.gen.sk - 1)*3.4 + i*6.8 - 2.6) + ' 39.5) scale(.22)" d="M12 1.8 15 8.6 22.2 9.3 16.7 14.2 18.3 21.4 12 17.6 5.7 21.4 7.3 14.2 1.8 9.3 9 8.6z" fill="#E2C46A"/>').join('') + '</svg>';
function armyInf(a){ const by = {}; let hp = 0, n = 0, att = 0, mv = 0, ent = 0; for(const id of a.ids){ const u = unitById(id); if(!u) continue; by[u.t] = (by[u.t] || 0) + 1; hp += u.hp; n++; if(u.att) att++; else if(u.path.length) mv++; ent += u.ent || 0; } let dom = 'inf', dn = 0; for(const t in by){ const v = by[t] * (t === 'tank' ? 2.2 : t === 'inf' ? 0.8 : 1.2); if(v > dn){ dn = v; dom = t; } } return {by, n, hp:n ? Math.round(hp/n) : 0, att, mv, dom, ent:n ? Math.round(ent/n) : 0}; }
const holdCls = m => m >= 1.25 ? 'g' : m >= 0.8 ? 'y' : 'r';
// slagingskans van dit leger bij provincie p, met volle voorbereiding (per dag onthouden)
let OCC = {d:-1, m:new Map()};
function planOdds(a, p){
  if(OCC.d !== G.day || OCC.g !== G) OCC = {d:G.day, g:G, m:new Map()}; const id = a.id + '|' + p + '|' + a.ids.length; if(OCC.m.has(id)) return OCC.m.get(id);
  let r = null; const us = opFit(armyU(a)).filter(u => u.hp >= 40); if(us.length){ const R = opRoute(G.player, p, us, null); if(R){ const T = R.path[0], S = opStage(G.player, T, us); const b = battleOdds(us.map(u => ({...u, path:[], loc:S.A.includes(u.loc) ? u.loc : S.A[0] || R.from})), T), x = a.plan.k === 'att' ? 1 + opBonus(a.plan) : 1; r = {T, n:R.path.length, k:opKans(b.r/x, opRond(us, R.path)/x, R.path.length, 1, 0, opZee(S.A, R.path)), sea:SEA.has(ek(R.from, T)), why:SEA.has(ek(R.from, T)) && G.navy && navBlock(G.player, R.from, T) ? 'zee' : ''}; } }
  OCC.m.set(id, r); return r;
}
// goede doelen voor dit leger: steden dichtbij, met de beste kans op het meeste gewin voorop
function goalTips(a){
  const me = G.player, us = armyU(a); if(!us.length) return []; let ens = enemiesOf(me); if(!ens.length){ const x = prepOf(me); ens = x ? [x] : []; }
  const at = opAt(us), L = []; for(const e of ens) for(const p of owned(e)) if(starOf(p) >= 2 || P[p].c === me) L.push([p, Math.hypot(P[p].a[0] - at[0], P[p].a[1] - at[1])*KM/(1 + 0.5*starOf(p))]);
  L.sort((x, y) => x[1] - y[1]); const out = []; for(const [p] of L.slice(0, 24)){ if(out.length >= 8) break; const o = planOdds(a, p); if(o && o.n <= stap(8)) out.push([p, o, -o.k*(1 + 0.25*starOf(p) + (CAPS.has(p) ? 0.3 : 0))]); } return out.sort((x, y) => x[2] - y[2]).slice(0, 4);
}

// de kans in het bevelpaneel rekent met alle divisies: één keer per dag, en opnieuw na een bevel (act)
let ODC = {k:'', v:null};
const odNu = a => { const o = a.plan, k = [G.day, a.id, a.ids.length, o.goal, o.st, o.bz, o.rt && o.rt[0], ODV].join('|'); if(ODC.k !== k || ODC.g !== G) ODC = {k, g:G, v:opOdds(a)}; return ODC.v; };
/* ---- legerkaarten onderin en het bevelpaneel erboven ---- */
const volL = () => G.armies.length >= LEGERS_MAX, VOLT = 'At most ' + LEGERS_MAX + ' armies. Merge two first';
const AB = {bar:null, pan:null, sig:'', psig:''};
function armyCard(a){
  const i = armyInf(a), o = a.plan, prep = o.k === 'att' && o.st === 'prep', go = o.k === 'att' && o.st === 'go', m = o.k === 'def' && a.sec ? secMin(a)[0] : null;
  const why = WHYT[o.why] ? WHYT[o.why][2] : '';
  const st = go ? ringH(o.m, ic('zwaard'), 'war') : prep ? ringH(o.pr, ic('zwaard'), o.pr >= 1 ? 'ok' : '') : ringH(m == null ? 0 : m/2, ic(ORD[o.k][0]), m == null ? 'off' : holdCls(m));
  const tip = a.nm + ' · ' + a.gen.nm + '\n' + i.n + ' divisions, ' + i.hp + '% strength\n' + (go ? 'Attacking: ' + plek(o.goal) : o.k === 'zelf' ? 'Waiting for your order' : prep ? 'Preparing: ' + plek(o.goal) + ' (' + Math.round(100*o.pr) + '%)' : o.k === 'def' ? 'Defending ' + Object.keys(a.sec || {}).length + ' provinces' : 'The general runs this army') + (why ? '\nNote: ' + why : '');
  const wie = olWieLeger(a.id); return '<button type="button" class="ac' + (UI.army === a.id ? ' on' : '') + (i.n ? '' : ' leeg') + (i.att ? ' vecht' : '') + (wie || '" style="') + '--ac:' + a.col + '" data-cmd="army:' + a.id + '"' + tipA(tip) + '><i class="acn">' + legNr(a) + '</i>' + figH(i.dom) + '<b>' + i.n + '</b>' + st + '<i class="acs"><i style="width:' + i.hp + '%;background:' + hpCol(i.hp) + '"></i></i>' + (why ? '<i class="acw">!</i>' : '') + '<small class="acd d-' + (go ? 'go' : o.k) + '">' + (go ? 'Attacking' : prep ? 'Attack ' + Math.round(100*o.pr) + '%' : o.k === 'def' ? 'Defending' : ORD[o.k][1]) + '</small></button>';
}
const fleetFig = f => ['bb', 'cr', 'dd', 'sub'].find(q => (f.ships[q] || 0) >= 0.5) || 'dd';
function fleetCard(f){ const n = Math.round(shipN(f.ships)), Z = navZones(), t = NMODE[f.task || f.mode] || NMODE.auto; return '<button type="button" class="ac nav' + (UI.fleet === f.id ? ' on' : '') + '" data-cmd="fleet:' + f.id + '"' + tipA(f.nm + ' · ' + f.adm.nm + '\n' + n + ' ships' + (f.zone != null && Z[f.zone] ? '\n' + Z[f.zone].nm : '')) + '>' + figH(fleetFig(f)) + '<b>' + n + '</b>' + ringH(0, ic(t[2]), 'off') + '<small class="acd' + (f.mode === 'auto' ? ' d-vrij' : ' d-zelf') + '">' + (f.mode === 'auto' ? 'Admiral' : t[0]) + '</small></button>'; }
function airCard(){ const n = ACNT[G.player] || 0, m = AMODE[G.airMode || 'auto']; return '<button type="button" class="ac nav' + (UI.airp ? ' on' : '') + '" data-cmd="air"' + tipA('Air force\n' + n + ' of ' + airCap(G.player) + ' wings · ' + m[1]) + '>' + figH('fi') + '<b>' + n + '</b>' + ringH(0, ic(m[0]), 'off') + '<small class="acd' + (genCfg().air ? ' d-vrij' : ' d-zelf') + '">' + (genCfg().air ? 'General' : 'Manual') + '</small></button>'; }
const aanUit = el => { for(const b of el.querySelectorAll('.ac[data-cmd],.ord,.x5,.ach[data-cmd^="rqa"],.cb[data-cmd^="opt"]')) b.setAttribute('aria-pressed', b.classList.contains('on')); };   // voor schermlezers: welke knop staat aan
const abMeer = () => AB.bar.classList.toggle('meer', AB.bar.scrollWidth - AB.bar.clientWidth - AB.bar.scrollLeft > 6);   // er staan er rechts nog meer: de rand vervaagt
function renderArmies(){
  const on = stratOn() && !G.over && hudMode() === 'game';
  if(!AB.bar){ const mk = (tag, id, l) => { const e = document.createElement(tag); e.id = id; e.setAttribute('aria-label', l); document.body.appendChild(e); return e; }; AB.bar = mk('nav', 'armybar', 'Armies'); AB.pan = mk('section', 'armypanel', 'Orders'); AB.pan.className = 'glass';
    AB.bar.addEventListener('wheel', e => { if(e.deltaX || AB.bar.scrollWidth <= AB.bar.clientWidth) return; e.preventDefault(); AB.bar.scrollLeft += e.deltaY; }, {passive:false}); AB.bar.addEventListener('scroll', abMeer, {passive:true}); }   // veel legers: het scrollwiel schuift de rij opzij
  document.body.classList.toggle('strat', on);
  if(!on){ AB.bar.hidden = AB.pan.hidden = true; return; }
  figInit(); ecoInit(); fscTick(); if(UI.army && !armyBy(UI.army)) UI.army = null;
  const h = G.armies.map(armyCard).join('') + '<button type="button" class="ac plus" data-cmd="newarmy"' + (volL() ? ' disabled' : '') + tipA(volL() ? VOLT : 'New army') + '>+<small class="acd">Army</small></button><button type="button" class="ac plus kad' + (UI.kader ? ' on' : '') + '" data-cmd="kader"' + tipA('Select several troops at once\nDraw a box around your figures') + '>' + ic('kader') + '<small class="acd">Select</small></button><span class="acsep"></span>' + (G.fleets || []).map(fleetCard).join('') + airCard();
  if(h !== AB.sig && !drukt(AB.bar)){ const sl = AB.bar.scrollLeft; AB.sig = h; vulIn(AB.bar, h); aanUit(AB.bar); AB.bar.scrollLeft = sl; }
  AB.bar.hidden = false; { const b = $('genBtn'), st = genStaat(); if(b && b.dataset.st !== st){ b.dataset.st = st; const w = {aan:'on', deels:'partly', uit:'off'}[st]; b.querySelector('em').textContent = w; b.setAttribute('aria-label', 'General: ' + w); } }
  { const kz = UI.army ? 'a' + UI.army : UI.fleet ? 'v' + UI.fleet : UI.airp ? 'l' : ''; if(kz !== AB.kz){ AB.kz = kz; const c = kz && AB.bar.querySelector('.ac.on'); if(c) AB.bar.scrollLeft = clamp(AB.bar.scrollLeft, c.offsetLeft + c.offsetWidth + 40 - AB.bar.clientWidth, Math.max(0, c.offsetLeft - 40)); } }   // de gekozen kaart in beeld
  // opmeten pas bij het volgende beeld: middenin het bijwerken moet de browser anders de hele pagina twee keer indelen
  // 0 telt niet: op de telefoon is de balk onder een open scherm verborgen. Zou je dat onthouden, dan springt het paneel na het sluiten omhoog, onder je vinger vandaan
  if(!AB.meet){ AB.meet = true; requestAnimationFrame(() => { AB.meet = false; abMeer(); const bh = AB.bar.offsetHeight; if(bh && bh !== AB.bh){ AB.bh = bh; document.documentElement.style.setProperty('--abh', bh + 'px'); } }); }
  { const it = G.rq.find(x => !x.w), v = it ? Math.round(100*it.p/rqCost(it.k)) + '%' : '0%'; if(AB.pg !== v){ AB.pg = v; $('prodPg').style.setProperty('--p', v); } }   // balkje op de knop Troepen
  const fl = (G.fleets || []).find(x => x.id === UI.fleet), a = armyBy(UI.army), smal = innerWidth < 900;
  const ph = UI.sel.size || UI.selAir.size || UI.info || UI.target || UI.seaz != null || UI.off || UI.kader || UI.sheet && smal ? '' : UI.airp ? airPanelH() : fl ? fleetPanelH(fl) : a ? armyPanH(a) : '';
  if(ph !== AB.psig && !drukt(AB.pan)){ AB.psig = ph; vulIn(AB.pan, ph); aanUit(AB.pan); } AB.pan.hidden = !ph; document.body.classList.toggle('has-pan', !!ph);
}
const panX = '<button type="button" class="xclose" data-cmd="close" aria-label="Close">×</button>';
const panK = (a, kop, sub, tip, units) => '<div class="ph" style="--ac:' + a.col + '">' + genPort(a, 40) + '<span class="cpn"><b>' + esc(kop) + '</b><small' + (tip ? tipA(tip) : '') + '>' + esc(sub) + '</small></span><span class="cpu">' + units + '</span>' + panX + '</div>';
const meerK = h => kn('meer', UI.meer ? 'min' : 'meer', UI.meer ? 'Less' : 'More', '', UI.meer ? 'on' : '') + (UI.meer ? h : '');
function legZin(a, i){   // wat doet dit leger nu, in gewone taal
  const o = a.plan, w = WHYT[o.why]; if(!i.n) return 'This army has no divisions yet.';
  if(w && o.k !== 'vrij') return '<span class="warc">' + w[2][0].toUpperCase() + w[2].slice(1) + '. ' + w[3] + '.</span>';
  if(o.k === 'vrij') return 'The general runs this army. You don’t have to do anything.' + (G.diff >= 2 ? ' He is careful.' : '');
  if(o.k === 'zelf') return i.mv + i.att ? (i.mv + i.att) + ' of the ' + i.n + ' divisions are busy. The rest are waiting for you.' : 'This army is waiting for your order.';
  if(o.k === 'def'){ const [m, q] = secMin(a), n = Object.keys(a.sec || {}).length, waar = n + (n === 1 ? ' province' : ' provinces'); return !enemiesOf(G.player).length ? 'Guarding ' + (o.at ? esc(plek(o.at)) + ' and surroundings' : 'your border') + ' (' + waar + ').' : m >= 1.25 ? 'Defending ' + waar + ' and holding.' : (m >= .8 ? 'Defending ' + waar + '. It is tight at ' : 'Defending ' + waar + ', but too weak at ') + esc(plek(q)) + '.'; }
  const g = esc(plek(o.goal)); if(o.st === 'go') return 'Now attacking ' + g + (o.rt ? ': ' + o.rt.length + (o.rt.length === 1 ? ' province to go' : ' provinces to go') : '') + '.';
  return 'Preparing the attack on ' + g + ': ' + (o.pr >= 1 ? 'klaar.' : o.at >= .25 ? '' + opDays(a) + ' days to go.' : 'marching to the border.');
}
function armyPanH(a){
  const me = G.player, i = armyInf(a), o = a.plan, g = a.gen, tr = GEN_TR[g.tr], id = a.id, los = losN(id);
  let h = panK(a, a.nm, 'General ' + g.nm, GEN_RK[g.sk - 1] + ' ' + g.nm + '\n' + tr[0] + ': ' + tr[1], UTYPES.filter(t => i.by[t]).map(t => unitFig(t, i.by[t])).join('') + (i.n ? '<span class="cph" data-tip="Average strength"><i style="width:' + i.hp + '%;background:' + hpCol(i.hp) + '"></i></span>' : ''));
  h += '<p class="pz">' + legZin(a, i) + '</p>';
  if(!i.n) return h + '<div class="pk">' + kn('rqto:' + id, 'leger', 'Make troops', '', 'pri') + (G.armies.length > 1 ? kn('bij:' + id, 'prul', 'Disband army') : '') + '</div>';
  h += '<div class="cpo" role="group" aria-label="What should this army do?">' + ['vrij', 'zelf', 'def', 'att'].map(k => '<button type="button" class="ord o-' + k + (o.k === k ? ' on' : '') + '" data-cmd="' + (k === 'att' ? 'aim:att' : 'plan:' + id + ':' + k) + '"' + tipA(ORD[k][1] + '\n' + ORD[k][2]) + '>' + ic(ORD[k][0]) + '<span>' + (k === 'att' && o.k === 'att' ? 'Other target' : ORD[k][1]) + '</span></button>').join('') + '</div>';
  if(o.k === 'att') h += '<div class="cpp">' + attH(a) + '</div>'; else if(o.k === 'def') h += '<div class="cpp">' + defH(a, i) + '</div>';
  if(!UI.gaf && o.k !== 'att') h += '<p class="pt">' + ic('hand') + 'Tap the map: an enemy to attack, your own land to defend.</p>';
  if(los) h += '<div class="plos"><span>' + los + (los === 1 ? ' division stays where you' : ' divisions stay where you') + ' placed them</span>' + kn('los:' + id, 'leger', 'Back to the army') + '</div>';
  return h + '<div class="pk">' + meerK(kn('rqto:' + id, 'plus', 'Reinforce', 'Make troops for this army') + kn('split:' + id, 'deel', 'Split', volL() ? VOLT : 'Half becomes a new army', '', i.n < 2 || volL()) + (G.armies.length > 1 ? kn('bij:' + id, 'samen', 'Merge', 'With the nearest army') : '') + kn('toon:' + id, 'oog', 'Find on the map') + kn('baas:' + id, 'wissel', 'Another general', 'Costs 5 command points', '', nat(me).cp < 5)) + '</div>';
}
function attH(a){
  const o = a.plan, me = G.player, id = a.id, T = o.rt && o.rt[0], own = G.ctrl[o.goal], war = T ? atWar(me, G.ctrl[T]) : atWar(me, own), od = odNu(a), n = nat(me), pn = paraOk().length;
  const doel = '<button type="button" class="cpgo" data-cmd="toonp:' + o.goal + '"' + tipA('Target: ' + plek(o.goal) + ' (' + cname(own) + ')') + '><i class="cdot" style="background:' + colorOf(own) + '"></i><b>' + esc(plek(o.goal)) + '</b></button>';
  if(o.why === 'weg' || o.why === 'para') return doel;
  const kans = od ? '<span class="cpk"' + tipA('Chance of taking ' + plek(o.goal) + ': now ' + oddPct(od.k) + '%, fully prepared ' + oddPct(od.kv) + '%' + (od.tags.length ? '\n' + plek(od.T) + ': ' + od.tags.join(', ') : '')) + '><small>Odds now</small>' + oddH(od.k) + '</span>' : '';
  if(o.st === 'go') return doel + kans + '<span class="cpk"' + tipA('After that the army has to prepare again.\nBonus now: +' + Math.round(100*opBonus(o)) + '% attack') + '><small>Momentum for</small><b>' + Math.ceil(o.m*opDuur(o)) + ' days</b></span>' + kn('halt:' + id, 'stop', 'Stop the attack', 'The army digs in');
  let h = doel + kans + '<span class="cpk"' + tipA('+' + Math.round(100*OP_B*o.pr) + '% attack. Full preparation gives +' + Math.round(100*OP_B) + '%') + '><small>Preparation</small>' + ringH(o.pr, o.pr >= 1 ? ic('check') : Math.round(100*o.pr), o.pr >= 1 ? 'ok' : '') + '</span>';
  h += war ? kn('go:' + id, 'zwaard', 'Attack now', 'Attack now with +' + Math.round(100*OP_B*o.pr) + '%', 'war', !!o.why || !o.rt) : kn('info:' + o.goal, 'oorlog', 'Declare war', 'Not at war yet with ' + cname(own) + '\nThe army is already preparing', 'war');
  const op = (k, icon, l, tip, dis) => kn('opt:' + id + ':' + k, icon, l, tip, o[k] ? 'on' : '', dis);
  return h + '<span class="cpb">' + op('wait', 'tijd', 'Wait for me', o.wait ? 'The army waits for your signal' : 'Now the attack starts by itself as soon as the army is ready') + op('bz', 'blitz', 'Blitz', '+20% attack and much faster (' + OP_BZCP + ' command points)', !o.bz && n.cp < OP_BZCP)
    + (pn ? op('pa', 'para', 'With paras', pn + ' paratrooper divisions jump along at the start') : '') + (n.ro > 0 ? op('ro', 'rocket', 'Rocket first', 'A rocket on the first target at the start') : '') + '</span>';
}
function defH(a, i){
  const [m, q] = secMin(a), war = enemiesOf(G.player).length > 0;
  return (war ? '<span class="cpk"' + tipA('Defence against an attack at the weakest spot') + '><small>Weakest spot</small>' + ringH(m/2, ic('schild'), holdCls(m)) + '</span>' : '') + '<span class="cpk"' + tipA('The longer they stay put, the better they dig in') + '><small>Dug in</small><b>+' + i.ent + '%</b></span>'
    + (war && q && m < 1.25 ? kn('bun:' + q, 'bunker', 'Bunker near ' + esc(plek(q)), 'Build a bunker at the weakest spot', '', !bldOk('bun', q)) : '');
}
function airPanelH(){
  const me = G.player, by = {fi:0, cas:0, bo:0}; for(const w of G.air) if(w.c === me && w.t in by) by[w.t]++; const m = G.airMode || 'auto', ag = genCfg().air, n = ACNT[me] || 0;
  return '<div class="ph">' + figH('fi', 'big') + '<span class="cpn"><b>Air force</b><small>' + n + ' of ' + airCap(me) + ' places taken</small></span><span class="cpu">' + Object.keys(by).map(t => unitFig(t, by[t])).join('') + '</span>' + panX + '</div><p class="pz">' + (ag ? 'The general sends your aircraft. You choose what comes first:' : 'You send your aircraft: tap an aircraft, then the place.') + '</p>'
    + '<div class="cpo" role="group" aria-label="Task">' + Object.keys(AMODE).map(k => '<button type="button" class="ord' + (m === k ? ' on' : '') + '" data-cmd="am:' + k + '"' + tipA(AMODE[k][1] + '\n' + AMODE[k][2]) + '>' + ic(AMODE[k][0]) + '<span>' + AMODE[k][1] + '</span></button>').join('') + '</div><div class="pk">' + kn('auto:air', ag ? 'hand' : 'gen', ag ? 'Send them myself' : 'Let the general do it') + kn('sheet:prod', 'plus', 'Make aircraft') + kn('mode:air', 'oog', 'Map of the air') + '</div>';
}
function fleetPanelH(f){
  const me = G.player, tr = ADM_TR[f.adm.tr], Z = navZones(), id = f.id; if(!ZP) navCalc(); const s = f.zone != null && Z[f.zone] ? navSup(me, enemiesOf(me)[0] || me, f.zone) : null, waar = f.zone != null && Z[f.zone] ? esc(Z[f.zone].nm.replace('Sea near ', '')) : 'in port';
  return panK({col:f.col, gen:f.adm, navy:1}, f.nm, 'Admiral ' + f.adm.nm, tr[0] + ': ' + tr[1], Object.keys(NSHIP).filter(t => f.ships[t] >= 0.5).map(t => unitFig(t, Math.round(f.ships[t]))).join(''))
    + '<p class="pz">' + (f.mode === 'auto' ? 'The admiral chooses where he sails. ' : NMODE[f.mode][1] + '. ') + 'Now: <b>' + waar + '</b>' + (s != null && enemiesOf(me).length ? ', there we are ' + (s >= .5 ? 'in control' : 'weaker') + ' <b class="odd ' + (s >= .5 ? 'g' : 'r') + '">' + Math.round(100*s) + '%</b>' : '') + '.</p>'
    + '<div class="cpo" role="group" aria-label="Task">' + Object.keys(NMODE).map(m => '<button type="button" class="ord' + (f.mode === m ? ' on' : '') + '" data-cmd="fm:' + id + ':' + m + '"' + tipA(NMODE[m][0] + '\n' + NMODE[m][1]) + '>' + ic(NMODE[m][2]) + '<span>' + (m === 'auto' ? 'Admiral' : NMODE[m][0]) + '</span></button>').join('') + '</div>'
    + (UI.gaf ? '' : '<p class="pt">' + ic('hand') + 'Tap a sea to send this fleet there.</p>')
    + '<div class="pk">' + meerK(kn('sheet:prod', 'plus', 'Make ships') + kn('fs:' + id, 'deel', 'Split', G.fleets.length >= LEGERS_MAX ? 'At most ' + LEGERS_MAX + ' fleets' : 'Half becomes a new fleet', '', shipN(f.ships) < 2 || G.fleets.length >= LEGERS_MAX) + (G.fleets.length > 1 ? kn('fb:' + id, 'samen', 'Merge') : '') + kn('mode:zee', 'oog', 'Map of the sea')) + '</div>';
}

/* ---- de strook boven de legers: provincie, selectie, doel kiezen, offensief ---- */
const armyChips = (k, p, od) => G.armies.filter(a => a.ids.length).map(a => { const o = od ? planOdds(a, p) : null; return '<button type="button" class="ach' + (UI.army === a.id ? ' on' : '') + '" data-cmd="plan:' + a.id + ':' + k + ':' + p + '" style="--ac:' + a.col + '"' + tipA(a.nm + (k === 'att' ? ' attacks ' : ' defends ') + plek(p) + (k === 'att' ? '' : '') + ' (' + a.ids.length + ' divisions)' + (o ? '\nOdds with preparation: ' + oddPct(o.k) + '%' : '')) + '><i>' + legNr(a) + '</i>' + (o ? oddH(o.k) : '<b>' + a.ids.length + '</b>') + '</button>'; }).join('');
const chipT = (icon, v, tip, cls) => '<span class="chip2' + (cls ? ' ' + cls : '') + '" data-tip="' + esc(tip) + '">' + ic(icon) + v + '</span>';
const bldBtns = p => Object.keys(BLD).map(k => { const q = G.bq.some(b => b.p === p && b.k === k); return '<button type="button" class="bbt' + (q ? ' on' : '') + '" data-cmd="bld:' + k + ':' + p + '"' + (bldOk(k, p) ? '' : ' disabled') + tipA(BLD[k].nm + (q ? ' (under construction)' : '') + '\n' + BLD[k].tip + '\n' + NF.format(bldCost(k, p)) + ' production, ' + BLD[k].d + '+ days') + '>' + (BLD[k].o3 ? figH(BLD[k].o3) : '<i class="fig fi0">' + ic(BLD[k].ic) + '</i>') + '<em>' + (k === 'fab' ? Math.round(facN(p)) + '/' + SLOTS[p] : k === 'weg' ? infLv(p) : k === 'bun' ? G.forts[p] || 0 : bldHas(p, k) ? '✓' : '+') + '</em></button>'; }).join('');
function infoH(p){
  const me = G.player, c = G.ctrl[p], core = P[p].c, foe = atWar(me, c), TI = {m:'berg', h:'heuvel', d:'woest', w:'moeras'}; let ch = '';
  if(STAR[p] >= 2) ch += '<span class="chip2 starc" data-tip="Major city: counts towards surrender">' + starsH(STAR[p]) + '</span>';
  if(TER[p]) ch += chipT(TI[TER[p]], '', TER_NM[TER[p]] + ': attacking is harder here'); if(CAPS.has(p)) ch += chipT('stad', '', 'City: attacks −20%');
  if(G.forts[p]) ch += chipT('bunker', G.forts[p], 'Bunker: +' + 20*G.forts[p] + '% defence'); ch += treatyChips(p, c);
  let h = '<div class="ih"><i class="cdot big" style="background:' + colorOf(c) + '"></i><span class="ihn"><b>' + esc(plek(p)) + '</b><small>' + (plek(p).startsWith(P[p].n.slice(0, 5)) ? '' : esc(P[p].n) + ' · ') + esc(cname(c)) + '</small></span><span class="chips">', b = '';
  const L = G.armies.some(a => a.ids.length), gr = (cls, l, x) => '<div class="ig' + (cls ? ' ' + cls : '') + '"><small>' + l + '</small>' + x + '</div>';
  if(c === me){
    const nu = (IDX[p] || []).filter(u => u.c === me).length, sc = Math.floor(supCap(p, me)), ov = G.over2 && G.over2[p]; ch += chipT('leger', nu + ' of ' + sc + ' divisions', 'Divisions here, and how many the supply can handle', ov ? 'hot' : '');
    if(core !== c){ const il = integLeft(p); ch += chipT('vlag', il === 0 ? '✓' : il < 0 ? 'occupied' : il + ' d', il === 0 ? 'Integrated: 75% yield' : 'Occupied: 40% yield. Integrated after that', il ? '' : 'good'); }
    const hier = (IDX[p] || []).filter(u => u.c === me && !u.path.length && !u.att).length;
    b = (hier ? kn('kiesp:' + p, 'hand', hier === 1 ? 'Select the division here' : 'Select the ' + hier + ' divisions here', '', 'pri') : '') + (L ? gr('', 'Have it defended by', armyChips('def', p)) : '') + gr('bb', 'Build here', bldBtns(p));
  } else if(foe){
    const n = defNow(p).length; ch += chipT('leger', n + (n === 1 ? ' division' : ' divisions'), 'Enemy divisions here', 'hot') + chipT('vlag', pct(meterOf(c)) + '% to surrender', 'This is how close ' + cname(c) + ' is to surrender');
    const hasRo = nat(me).ro > 0 && validTarget(me, 'rocket', p), fi = G.air.some(w => w.c === me && w.t === 'fi'), pa = (UBY[me] || []).filter(u => u.t === 'para' && canDrop(u, p)).length;
    b = (L ? gr('war', 'Attack with (odds)', armyChips('att', p, true)) : '') + '<span class="cg">' + (hasRo ? kn('spec:rocket:' + p, 'rocket', 'Rocket', 'Rocket strike (10 command points)', '', !ready(me, 'rocket')) : '') + (fi ? kna('act', 'afi:' + p, 'fi', 'Fighters here', 'All your fighters fly over this place') : '') + (pa ? kna('act', 'apara:' + p, 'para', 'Land paras', pa + ' paratrooper divisions land here') : '') + '</span>';
  } else if(alive(c)){
    const tl = truceLeft(me, c), pw = armyPow(c)/Math.max(1, armyPow(me)), ae = Math.round(G.ae[c] || 0); ch += chipT('leger', NF.format(Math.round(10*pw)/10) + '× your army', 'Army of ' + cname(c) + ' compared with yours', pw > 1 ? 'hot' : 'good'); if(ae) ch += chipT('agr', 'fear ' + ae, 'How afraid ' + cname(c) + ' is of you (coalition at ' + COAL_THR() + ')', ae >= COAL_THR()*0.7 ? 'hot' : '');
    if(!friendly(me, c) && L) b += gr('', 'Prepare an attack with (odds)', armyChips('att', p, true));
    const wb = (a, icon, l, s, tip, cls, dis) => '<button type="button" class="btn sm ' + (cls || '') + '" data-act="' + a + '"' + (dis ? ' disabled' : '') + tipA(tip) + '>' + ic(icon) + l + (s ? '<small>' + s + '</small>' : '') + '</button>'; let w = '';
    if(tl > 0) w = chipT('vrede', tl + ' d', 'Truce: no war until then') + wb('brk:' + c, 'oorlog', UI.confirm === 'brk:' + c ? 'Sure?' : 'Break truce', '−15% support', 'Break the treaty: war at once, a lot of aggression and −15% war support', UI.confirm === 'brk:' + c ? 'war' : '');
    else if(!dipBound(c)){
      if(wgKlaar(c)) w = wb('decl:' + c, 'oorlog', 'Declare war', '', 'Declare war: the war goal is ready', 'war');
      else if(G.just && G.just.c === c) w = chipT('tijd', G.just.until - G.day + ' d', 'The war goal is almost ready');
      else w = wb('just:' + c, 'vrede', 'Prepare for war', '30 days', 'Justify the war: 30 days and 25 command points, then half the aggression and no loss of support', '', G.just || nat(me).cp < 25) + wb('war:' + c, 'oorlog', UI.confirm === 'war:' + c ? 'Sure?' : 'War now', '−10% support', 'Surprise attack: war at once, but a lot of aggression and −10% war support', UI.confirm === 'war:' + c ? 'war' : '');
    }
    b += '<span class="cg">' + w + kn('land:' + c, 'vrede', 'Diplomacy', 'Treaties and more with ' + cname(c)) + '</span>';
  }
  return h + ch + '</span>' + '<button class="xclose" data-cmd="noinfo" aria-label="Close">×</button></div>' + (c !== me ? bandH(c, 4) : '') + (kijkLand() === c ? kijkH(c) : '') + '<div class="ia">' + b + '</div>';
}
const DVS_MAX = 30;   // meer divisies bij elkaar (ver uitgezoomd): dan alleen per soort
function selH(){
  const me = G.player, us = [...UI.sel].map(unitById).filter(u => u && u.c === me); if(!us.length){ UI.sel = new Set(); return ''; }
  const by = {}; let hp = 0, busyN = 0, man = 0; for(const u of us){ by[u.t] = (by[u.t] || 0) + 1; hp += u.hp; if(u.att || u.path.length) busyN++; if(u.man || u.hold) man++; } hp = Math.round(hp/us.length);
  const pr = us.filter(u => u.t === 'para' && !u.att && !u.path.length && (u.dropCd || 0) <= G.day), own = new Set(us.map(u => ARMYOF.get(u.id))), ok = disbOk(us);
  const plek1 = new Set(us.map(u => u.loc)), hier = G.units.filter(u => u.c === me && plek1.has(u.loc)).sort((a, b) => UTYPES.indexOf(a.t) - UTYPES.indexOf(b.t) || a.id - b.id), a1 = own.size === 1 && [...own][0], tn = UTYPES.filter(t => by[t]);
  // één voor één kiezen: elke divisie die hier staat heeft een eigen knop
  const los = hier.length > 1 && hier.length <= DVS_MAX ? '<div class="dvs" role="group" aria-label="Divisions here">' + hier.map(u => { const on = UI.sel.has(u.id), h = Math.round(u.hp); return '<button type="button" class="dv' + (on ? ' on' : '') + '" data-act="een:' + u.id + '" aria-pressed="' + on + '"' + tipA(BAT[u.t].name + ' · strength ' + h + '%' + (plek1.size > 1 ? ' · ' + plek(u.loc) : '')) + '>' + figH(u.t, 'mini') + '<span class="cph"><i style="width:' + h + '%;background:' + hpCol(h) + '"></i></span></button>'; }).join('') + (us.length < hier.length ? '<button type="button" class="btn sm" data-act="alhier">All ' + hier.length + '</button>' : '') + '</div>' : '';
  // onderweg: waarheen, en hoelang nog
  const weg = us.filter(u => u.path.length || u.att), nr = weg.length && weg[0].att || weg.length && weg[0].path[weg[0].path.length - 1], zelf = a1 && a1.plan.k === 'zelf', dg = weg.length && !weg[0].att ? Math.max(...weg.map(u => reisDagen(u, u.path))) : 0;
  const zin = weg.length ? (weg[0].att ? 'Attacking ' + esc(plek(nr)) + '.' : 'On the way to ' + esc(plek(nr)) + ': ' + dg + (dg === 1 ? ' day left.' : ' days left.')) : man && !zelf ? 'Is where you want it and stays there.' : zelf ? 'Waiting for your order.' : a1 && a1.plan.k === 'vrij' ? 'The general commands these troops. If you send them yourself, they stay there.' : 'Belongs to ' + (a1 ? esc(a1.nm) : own.size + ' armies') + '.';
  return '<div class="ih"><span class="ihn"><b>' + us.length + (us.length === 1 ? ' division' : ' divisions') + ' selected</b><small>' + (plek1.size === 1 ? esc(plek(us[0].loc)) : plek1.size + ' places') + '</small></span><span class="chips">' + (tn.length > 1 ? tn.map(t => '<button type="button" class="chip2" data-act="only:' + t + '"' + tipA('Only ' + BAT[t].name.toLowerCase()) + '>' + figH(t, 'mini') + by[t] + '</button>').join('') : '') + '<span class="cph" data-tip="Strength ' + hp + '%"><i style="width:' + hp + '%;background:' + hpCol(hp) + '"></i></span></span><button class="xclose" data-act="clear" aria-label="Close">×</button></div><p class="pz">' + zin + '</p>' + los
    + (UI.gaf ? '' : '<p class="pt">' + ic('hand') + 'Tap the map where they should go.</p>') + '<div class="pk">' + (UI.gaf ? kn('opnieuw', 'pijl', 'Send somewhere else') : '') + (a1 && a1.ids.length > us.length ? kn('army:' + a1.id, 'leger', 'Whole army', 'All ' + a1.ids.length + ' divisions of ' + a1.nm) : '') + (busyN ? kna('act', 'halt', 'stop', 'Stop', 'Stay where you are') : '') + (man && !zelf ? kn('vrijsel', 'gen', a1 && a1.plan.k !== 'vrij' ? 'Back to the army' : 'Give back to the general') : '')
    + (pr.length && enemiesOf(me).length ? kna('act', 'drop', 'para', 'Drop ' + pr.length, 'Air drop: then choose a province') : '')
    + meerK('<span class="ig"><small>Put them in army</small>' + G.armies.map(a => '<button type="button" class="ach' + (own.size === 1 && own.has(a) ? ' on' : '') + '" data-cmd="naar:' + a.id + '" style="--ac:' + a.col + '"' + tipA('Put them in ' + a.nm) + '><i>' + legNr(a) + '</i></button>').join('') + '</span>' + kn('neusel', 'plus', 'New army', volL() ? VOLT : 'A new army from these divisions', '', volL()) + kna('act', 'disband', 'prul', ok ? 'Are you sure?' : 'Disband', 'Gone for good: frees room in the army limit', ok ? 'war' : '')) + '</div>';
}
function offH(o){
  const h = offHold(o), t = o.rt && o.rt[0], us = o.ids.map(unitById).filter(Boolean), n = nat(G.player), go = o.st === 'go', al = offArm(o), vrij = G.armies.some(a => a.ids.length && !al.includes(a) && !(a.plan.k === 'att' && a.plan.st === 'go'));
  return '<div class="ih offc"><i class="cdot big" style="background:' + colorOf(o.c) + '"></i><span class="ihn"><b>' + esc(plek(o.goal)) + '</b><small>offensive by ' + esc(cname(o.c)) + '</small></span><span class="chips">' + chipT(go ? 'zwaard' : 'tijd', go ? 'bezig' : offLeft(o) + ' d', go ? 'The offensive has started' : 'This many days until the attack', 'hot') + chipT('leger', us.length, 'Divisions in this offensive') + (h == null ? '' : '<span class="chip2" data-tip="Your defence at ' + esc(plek(t)) + ' against their attack">' + ic('schild') + '<b class="odd ' + holdCls(h) + '">' + NF.format(Math.round(10*h)/10) + '×</b></span>') + '</span><button class="xclose" data-cmd="nooff" aria-label="Close">×</button></div>'
    + '<div class="ia">' + (al.length ? '<span class="cg">' + ic('schild') + al.map(a => '<button type="button" class="ach on" data-cmd="army:' + a.id + '" style="--ac:' + a.col + '"' + tipA(a.nm + ' defends here (' + a.ids.length + ' divisions)') + '><i>' + legNr(a) + '</i><b>' + a.ids.length + '</b></button>').join('') + '</span>' : '') + '<button type="button" class="btn' + (al.length ? '' : ' pri') + '" data-cmd="red:' + o.id + '"' + (vrij ? '' : ' disabled') + tipA(vrij ? 'The nearest free army defends here' : 'No army free: the others are attacking') + '>' + ic(al.length ? 'plus' : 'schild') + (al.length ? 'One more' : 'Send army') + '</button>' + (t && G.ctrl[t] === G.player ? '<button type="button" class="btn" data-cmd="spec:bunker:' + t + '"' + (ready(G.player, 'bunker') && validTarget(G.player, 'bunker', t) ? '' : ' disabled') + tipA('Bunker, ready at once (20 command points)') + '>' + ic('bunker') + 'Bunker</button>' : '')
    + (n.ro > 0 && o.A && o.A[0] ? '<button type="button" class="btn" data-cmd="spec:rocket:' + o.A[0] + '"' + (ready(G.player, 'rocket') && validTarget(G.player, 'rocket', o.A[0]) ? '' : ' disabled') + tipA('Rocket on their staging area: breaks the preparation') + '>' + ic('rocket') + 'Rocket</button>' : '') + cbtn('toonp:' + (t || o.goal), 'oog', 'Show on the map') + '</div>';
}
function cmdStripH(){   // null = de gewone strook van het spel
  if(G.over || UI.winShown) return null; const a = armyBy(UI.army); if(!a && UI.target && UI.target.startsWith('aim')) UI.target = null;   // geen leger meer (weggeklikt of opgeheven): dan ook geen doel kiezen
  const T = UI.target || '';
  if(UI.kader) return '<div class="ih"><i class="fig fi0">' + ic('kader') + '</i><span class="ihn"><b>Select more troops</b><small>Drag a box around your figures on the map</small></span><button class="xclose" data-cmd="kader" aria-label="Cancel">×</button></div>';
  if(T.startsWith('b:')){ const k = T.slice(2), b = bldBest(k); return '<div class="ih">' + (BLD[k].o3 ? figH(BLD[k].o3) : '<i class="fig fi0">' + ic(BLD[k].ic) + '</i>') + '<span class="ihn"><b>' + BLD[k].nm + '</b><small>Tap a yellow province</small></span><span class="chips">' + chipT('info', '', BLD[k].tip) + '</span><button class="xclose" data-cmd="notarget" aria-label="Done">×</button></div><div class="ia">' + (b ? '<button type="button" class="btn sm" data-cmd="bld:' + k + ':' + b + '"' + tipA('The best place according to your staff') + '>' + ic('gen') + esc(plek(b)) + '</button>' : '<span class="mut">no place free</span>') + '<button type="button" class="btn sm pri" data-cmd="notarget">' + ic('check') + 'Done</button></div>'; }
  if(T === 'aim:att' && a) return '<div class="ih" style="--ac:' + a.col + '"><i class="acn">' + legNr(a) + '</i><span class="ihn"><b>What should they attack?</b><small>Tap the map, or choose one of these targets</small></span><button class="xclose" data-cmd="notarget" aria-label="Cancel">×</button></div><div class="ia"><span class="cg war">' + (goalTips(a).map(([p, o]) => '<button type="button" class="ach gt" data-cmd="plan:' + a.id + ':att:' + p + '"' + tipA(plek(p) + ': ' + o.n + ' provinces away\nOdds with preparation: ' + oddPct(o.k) + '%') + '><i class="cdot" style="background:' + colorOf(G.ctrl[p]) + '"></i>' + esc(plek(p)) + oddH(o.k) + '</button>').join('') || '<span class="mut">Tap a country you want to attack</span>') + '</span></div>';
  if(T.startsWith('wijs:')) return '<div class="ih"><i class="fig fi0">' + ic(NETP[T.slice(5)][0]) + '</i><span class="ihn"><b>' + NETP[T.slice(5)][1] + '</b><small>tap the map</small></span><button class="xclose" data-cmd="notarget" aria-label="Cancel">×</button></div>';
  if(T === 'aim:def' && a) return '<div class="ih" style="--ac:' + a.col + '"><i class="acn">' + legNr(a) + '</i><span class="ihn"><b>Defend where?</b><small>tap your own land</small></span><button class="xclose" data-cmd="notarget" aria-label="Cancel">×</button></div>';
  if(T || UI.selAir.size) return null; if(UI.sel.size) return selH(); if(UI.seaz != null && G.navy) return null;
  if(UI.off){ const o = (G.off || []).find(x => x.id === UI.off); if(o && offSeen(o)) return offH(o); UI.off = null; }
  return UI.info ? infoH(UI.info) : fscH();
}
/* ---- eerste stappen: eerst wie het leger bestuurt, daarna steeds één ding, door het te doen. De plek waar je moet tikken krijgt een lichtring (body.fsc-…) ---- */
const FSC = [
  ['wie', 'inf', 'Who commands your army?', 'You can always change this with the General button.', '', () => !!G.fs.wie],
  ['kies', 'inf', 'Select your soldiers', 'Tap one of your figures on the map.', 'oog', () => !!(G.fs.kies || G.fs.stuur), 'zelf'],
  ['stuur', 'tank', 'Send them somewhere', 'Tap another province of yours. They will stay there.', '', () => !!G.fs.stuur, 'zelf'],
  ['prod', 'art', 'Make new troops', 'Open Troops and tap a figure.', 'leger', () => !!G.fs.rq, 'zelf'],
  ['war', 'hoofdstad', 'Choose an enemy', 'Tap a weak neighbour and then Prepare for war.', 'oog', () => !!G.just || enemiesOf(G.player).length > 0 || Object.keys(G.wg || {}).some(x => G.wg[x] >= G.day)],
  ['tijd', '', 'Start the clock', 'Tap Start at the top, or press the space bar.', 'speel', () => G.day > 0 || G.frac > 0]
];
const fscL = () => FSC.filter(f => !f[6] || f[6] === G.fs.wie);
const fscAt = () => { if(!G || NET.rol === 'gast' || !stratOn() || G.over || G.fsHide || G.fsRew || G.day > 400) return null; G.fs ||= {}; if(!G.fs.wie && (G.day > 0 || G.frac > 0)) G.fs.wie = 'gen'; return fscL().find(f => !f[5]()) || null; };
function fscH(){
  const f = fscAt(); if(!f || UI.army || UI.fleet || UI.airp || cardBlock()) return '';
  if(f[0] === 'wie') return '<div class="wie"><b>' + f[2] + '</b><div>' + [['gen', 'gen', 'The general', 'He defends and attacks. You build, sign treaties and choose your enemies.', 'Recommended'], ['zelf', 'hand', 'I do it myself', 'You send your soldiers. They stay where you put them.', '']].map(([k, i, l, z, a]) => '<button type="button" class="wk" data-cmd="wie:' + k + '">' + ic(i) + '<span><b>' + l + (a ? '<em>' + a + '</em>' : '') + '</b><small>' + z + '</small></span></button>').join('') + '</div><small>' + f[3] + '</small></div>';
  const l = fscL().slice(1);
  return '<div class="ih fsc">' + (f[1] ? figH(f[1]) : '<i class="fig fi0">' + ic(f[4]) + '</i>') + '<span class="ihn"><b>' + f[2] + '</b><small>' + f[3] + '</small></span><span class="dots" aria-label="Step ' + (l.indexOf(f) + 1) + ' of ' + l.length + '">' + l.map(x => '<i class="' + (x === f ? 'on' : x[5]() ? 'ok' : '') + '"></i>').join('') + '</span>' + (f[4] ? '<button type="button" class="btn pri" data-cmd="fsc:' + f[0] + '">' + ic(f[4]) + (f[0] === 'tijd' ? 'Start' : f[0] === 'prod' ? 'Open' : 'Show') + '</button>' : '') + '<button class="xclose" data-cmd="fsc:x" aria-label="Hide">×</button></div>';
}
function fscDo(k){
  if(k === 'x') G.fsHide = 1;
  else if(k === 'tijd') act('pauze', false);
  else if(k === 'prod') UI.sheet = 'prod';
  else if(k === 'war'){ const me = G.player, nb = neighbors(me).filter(x => !atWar(me, x) && !friendly(me, x) && !dipBound(x)).sort((x, y) => armyPow(x) - armyPow(y))[0], p = nb && (owned(nb).find(q => ADJ[q].some(n => G.ctrl[n] === me)) || CN[nb].cap); if(p){ UI.info = p; UI.confirm = null; UI.sheet = null; fitCountry(nb); } }
  else { const a = G.armies.filter(x => x.ids.length).sort((x, y) => y.ids.length - x.ids.length)[0]; if(a) armyShow(a); }
}
function fscTick(){   // lichtring op de juiste plek, en één keer een beloning als alles gelukt is
  const f = fscAt(), b = document.body.classList; for(const x of FSC) b.toggle('fsc-' + x[0], x === f);
  if(G && stratOn() && !G.fsRew && !G.fsHide && G.fs && G.fs.wie && !f && G.day <= 400 && FSC[4][5]()){ G.fsRew = 1; nat(G.player).cp = Math.min(100, nat(G.player).cp + 15); toast('You are on your way: +15 command points', 'good', 'fs'); }
}

/* ---- scherm Troepen ---- */
const headH = (icon, t, x) => '<div class="shk">' + ic(icon) + '<b>' + t + '</b>' + (x || '') + '<button class="xclose" data-tab="" aria-label="Close">×</button></div>';
const barH = (icon, v, mx, tip, cls) => '<span class="mb2' + (cls ? ' ' + cls : '') + '" data-tip="' + esc(tip) + '">' + ic(icon) + '<b>' + v + '</b>' + (mx != null ? '<small>/' + mx + '</small><i><i style="width:' + Math.round(100*clamp(v/Math.max(1, mx), 0, 1)) + '%"></i></i>' : '') + '</span>';
const incT = i => Math.max(0.1, (G.incN || nat(G.player).ppd) * (ECO[G.eco] || ECO.mix)[i]);
// wat er in de maak is: één tegel per soort, op één regel met een vaste hoogte. Zo blijven de knoppen eronder staan waar ze staan, hoeveel je ook bestelt
const X_N = [1, 5, 20], xN = () => X_N.includes(UI.x5) ? UI.x5 : 1;
function rqsH(){
  const S = new Map(); G.rq.forEach((x, i) => { const g = S.get(x.k); if(g) { g.n++; if(!x.w && g.x.w){ g.x = x; g.i = i; } } else S.set(x.k, {x, i, n:1}); });
  return '<div class="rqs vast" aria-label="In production">' + ([...S.values()].map(({x, i, n}) => '<button type="button" class="rqi' + (x.w ? ' wacht' : '') + (x.x ? ' vanz' : '') + '" data-cmd="rqd:' + i + ':' + x.k + '" style="--p:' + Math.round(100*x.p/rqCost(x.k)) + (x.a && armyBy(x.a) ? ';--ac:' + armyBy(x.a).col : '') + '"' + tipA(n + '× ' + rqName(x.k) + (x.w === 'cap' ? ': waiting, army limit reached' : x.w === 'air' ? ': waiting, airfields full' : ': the first in ' + rqDays(x) + ' days') + (x.x ? '\nChosen by the general' : '') + '\nTap: scrap ' + xN()) + '>' + RQFIG(x.k) + (n > 1 ? '<b>' + n + '×</b>' : '') + '<em>' + (x.w ? '!' : rqDays(x)) + '</em></button>').join('') || '<span class="leeg">Nothing in production yet. Tap what you want below.</span>') + '</div>';
}
function troepH(){
  const me = G.player, cap = armyCap(me), ac = airCap(me), A = armyBy(UI.rqA), cnt = {}, ut = UT[me] || {}, at = AT[me] || {}; for(const x of G.rq) cnt[x.k] = (cnt[x.k] || 0) + 1;
  let h = headH('leger', 'Troops', '<button type="button" class="x5' + (xN() > 1 ? ' on' : '') + '" data-cmd="x5"' + tipA('How many at once?\nTap to switch: 1, 5 or 20') + '>×' + xN() + '</button>' + swH('prod', G.prodAuto !== false, 'Who orders the troops?\nTap to switch'));
  h += '<div class="mbs">' + barH('leger', UCNT[me] || 0, cap, 'Divisions and your army limit. More land and manpower = more', (UCNT[me] || 0) >= cap ? 'vol' : '') + barH('fi', ACNT[me] || 0, ac, 'Wings and room on your airfields', (ACNT[me] || 0) >= ac ? 'vol' : '') + barH('fab', NF.format(Math.round(10*incT(0))/10), null, 'Production per day for troops. Shares: see Build') + barH('kist', NF.format(Math.round(G.bank || 0)), null, 'Saved up: goes by itself to what you order') + '</div>';
  h += '<div class="dst lgs"><small>New divisions go to</small>' + '<button type="button" class="ach' + (!A ? ' on' : '') + '" data-cmd="rqa:0"' + tipA('To the smallest army') + '><b>auto</b></button>' + G.armies.map(a => '<button type="button" class="ach' + (A === a ? ' on' : '') + '" data-cmd="rqa:' + a.id + '" style="--ac:' + a.col + '"' + tipA(a.nm + ' (' + a.ids.length + ')') + '><i>' + legNr(a) + '</i><b>' + a.ids.length + '</b></button>').join('') + '</div>';
  h += rqsH();
  const cell = k => { const why = rqWhy(k), have = SHIPC[k] ? Math.round((G.fleets || []).reduce((s, f) => s + (f.ships[k] || 0), 0)) : AIR[k] ? at[k] || 0 : k === 'rocket' ? nat(me).ro : k === 'nuke' ? nat(me).nk || 0 : ut[k] || 0, c = rqCost(k), full = !SHIPC[k] && (AIR[k] ? (ACNT[me] || 0) + rqCnt('air') >= ac : BAT[k] ? (UCNT[me] || 0) + rqCnt('unit') >= cap : false);
    return '<button type="button" class="tt' + (why ? ' uit' : full ? ' vol' : '') + '" data-cmd="rq:' + k + '"' + (why ? ' disabled' : '') + tipA(rqName(k) + (why ? ' (' + why + ')' : '') + '\n' + (BAT[k] ? UDESC[k] : AIR[k] ? AIR[k].desc : SHIPC[k] ? NSHIP[k][3] : SPECIALS[k] ? SPECIALS[k].desc : '') + '\n' + NF.format(c) + ' production, at least ' + RQ_D[k] + ' days' + (full ? '\nThe limit is reached: waiting for room' : '')) + '>' + RQFIG(k) + '<b>' + have + '</b>' + (cnt[k] ? '<em>+' + cnt[k] + '</em>' : '') + '<small>' + (RQ_NM[k] || rqName(k)) + '</small><span>' + ic('tijd') + Math.max(RQ_D[k], Math.ceil(c/incT(0))) + '</span></button>'; };
  for(const [icon, ks] of RQ_G){ const vis = ks.filter(k => !(SHIPC[k] && !navCoast(me).length) && !(k === 'nuke' && rqWhy(k))); if(vis.length) h += '<div class="sec">' + ic(icon) + RQ_KOP[icon] + '</div><div class="ttg">' + vis.map(cell).join('') + '</div>'; }
  return h;
}
const RQFIG = k => figH(FIGA[k] || k);
/* ---- scherm Opbouw: verdeling, bouwen, onderzoek ---- */
function opbouwH(){
  const me = G.player, E = ECO[G.eco] || ECO.mix, sl = resSlots(); let h = headH('fab', 'Build');
  h += '<div class="eco" role="group" aria-label="Shares">' + Object.keys(ECO).map(k => { const e = ECO[k]; return '<button type="button" class="ord' + (G.eco === k ? ' on' : '') + '" data-cmd="eco:' + k + '"' + tipA(e[4] + '\nTroops ' + Math.round(100*e[0]) + '% · building ' + Math.round(100*e[1]) + '% · research ' + Math.round(100*e[2]) + '%') + '>' + ic(e[3]) + '<span>' + e[4] + '</span></button>'; }).join('') + '</div>'
    + '<div class="ecb">' + [['leger', 0, 'Troops'], ['fab', 1, 'Building'], ['tech', 2, 'Research']].map(([i, q, l]) => '<span class="e' + q + '" style="flex:' + E[q] + '" data-tip="' + l + ': ' + NF.format(Math.round(10*incT(q))/10) + ' production per day">' + ic(i) + NF.format(Math.round(10*incT(q))/10) + '</span>').join('') + '</div>';
  h += '<div class="sec">' + ic('fab') + 'Building' + swH('bld', G.bldAuto !== false, 'Who chooses what is built?\nTap to switch') + '</div>';
  h += '<div class="rqs vast" aria-label="Under construction">' + (G.bq.map((b, i) => { const c = bldCost(b.k, b.p); return '<button type="button" class="rqi' + (b.x ? ' vanz' : '') + '" data-cmd="bldd:' + i + ':' + b.p + '" style="--p:' + Math.round(100*(b.pr || 0)/c) + '"' + tipA(BLD[b.k].nm + ' · ' + plek(b.p) + ' ' + Math.round(100*(b.pr || 0)/c) + '%\nTap: scrap') + '>' + (BLD[b.k].o3 ? figH(BLD[b.k].o3) : '<i class="fig fi0">' + ic(BLD[b.k].ic) + '</i>') + '</button>'; }).join('') || '<span class="leeg">Nothing is being built. Tap what you want below.</span>') + '</div>';
  h += '<div class="ttg">' + Object.keys(BLD).map(k => { const p = bldBest(k), n = k === 'fab' ? Math.round(slotTot(me)[0]) : k === 'bun' ? owned(me).reduce((s, q) => s + (G.forts[q] || 0), 0) : k === 'weg' ? '' : Object.keys(G.bld || {}).filter(q => G.bld[q][k] && G.ctrl[q] === me).length;
    return '<button type="button" class="tt' + (p ? '' : ' uit') + '" data-cmd="place:' + k + '"' + (p ? '' : ' disabled') + tipA(BLD[k].nm + '\n' + BLD[k].tip + (p ? '' : '\nNo place free')) + '>' + (BLD[k].o3 ? figH(BLD[k].o3) : '<i class="fig fi0">' + ic(BLD[k].ic) + '</i>') + (n !== '' ? '<b>' + n + '</b>' : '') + '<small>' + BLD[k].nm + '</small>' + (p ? '<span>' + ic('tijd') + Math.max(BLD[k].d, Math.ceil(bldCost(k, p)/incT(1))) + '</span>' : '') + '</button>'; }).join('') + '</div>';
  h += '<div class="sec">' + ic('tech') + 'Research <small>' + G.res.slots.length + '/' + sl + '</small>' + swH('res', G.resAuto !== false, 'Who chooses the research?\nTap to switch') + '</div><div class="ttg">' + Object.keys(RES).map(k => { const lv = resLv(k), x = G.res.slots.find(s => s.k === k);
    return '<button type="button" class="tt rs' + (x ? ' on' : '') + (lv >= 3 ? ' uit' : '') + '" data-cmd="res:' + k + '" style="--p:' + (x ? Math.round(100*(1 - x.d/x.t)) : 0) + '"' + (lv >= 3 || x ? ' disabled' : '') + tipA(RES[k][0] + ' ' + (RES_R[lv + 1] || 'complete') + '\n' + RES[k][1] + (lv < 3 ? '\n' + Math.ceil((x ? x.d : resDays(k))/resSp()) + ' days' : '')) + '>' + figH(RES[k][2]) + '<small>' + RES[k][0] + '</small><span class="pip">' + [1, 2, 3].map(i => '<i class="' + (i <= lv ? 'on' : '') + '"></i>').join('') + '</span>' + (x ? '<span>' + ic('tijd') + Math.ceil(x.d/resSp()) + '</span>' : '') + '</button>'; }).join('') + '</div>';
  const at = nat(me).atom; if(at || atomCan(me)) h += '<div class="sec">' + ic('nuke') + 'Nuclear project</div><button type="button" class="grij' + (at && at.on ? ' on' : '') + '" role="switch" aria-checked="' + !!(at && at.on) + '" data-cmd="atoom">' + ic('nuke') + '<span><b>' + (at && at.done ? 'Ready: make nuclear bombs under Troops' : at ? Math.floor(100*at.p/ATOM.cost) + '% complete' : 'Build a nuclear bomb') + '</b><small>Takes ' + Math.round(100*ATOM.drain) + '% of your production while it runs</small></span><em>' + (at && at.on ? 'Running' : at && at.done ? 'Ready' : 'Stopped') + '</em><i class="gsw"></i></button>';
  return h;
}

/* ---- tikken op de kaart ---- */
function selArmy(id){ UI.army = id; UI.fleet = null; UI.airp = false; UI.info = null; UI.off = null; UI.seaz = null; UI.sel = new Set(); UI.selAir = new Set(); UI.gaf = UI.kader = false; if(id && G.fs) G.fs.kies = 1; if(UI.target && UI.target.startsWith('aim')) UI.target = null; if(innerWidth < 900) UI.sheet = null; }
/* Eén regel: tik je troepen aan, tik waar ze heen moeten. UI.gaf = het bevel is gegeven: de keuze blijft in beeld, maar de volgende tik op de kaart is weer een gewone tik. */
function cmdCounter(g, e){   // eigen figuur: alleen die groep; nog een keer: het hele leger
  if(g.c !== G.player || UI.target || UI.selAir.size || e.shiftKey || !g.army) return false;
  if(UI.sel.size === g.ids.length && g.ids.every(id => UI.sel.has(id)) && !UI.gaf) selArmy(g.army.id); else { selArmy(null); UI.sel = new Set(g.ids); (G.fs ||= {}).kies = 1; }
  sfx('tap'); renderAll(); return true;
}
// hoeveel dagen is deze divisie onderweg?
function reisDagen(u, path){ let d = 0, v = {...u}; for(const [i, nx] of path.entries()){ const st = Math.max(8, SEA.has(ek(v.loc, nx)) ? Math.min(70, dist(v.loc, nx)) : dist(v.loc, nx)); d += (i ? 1 : 1 - (u.prog || 0))*st/Math.max(.01, uSpeed(v, nx)); v.loc = nx; } return Math.max(1, Math.ceil(d)); }
// wat gebeurt er als je hier nu tikt? [tekst, soort] voor de tekst bij de muis
let DOEC = {k:'', v:null};
function doeTip(p){
  const me = G.player, c = G.ctrl[p], a = armyBy(UI.army), n = UI.sel.size; if(UI.gaf || UI.target && UI.target !== 'aim:att' || UI.selAir.size || !n && !a) return null;
  const k = [p, n ? [...UI.sel].join() : 'a' + a.id, G.day, ODV, WARV].join('|'); if(DOEC.k === k && DOEC.g === G) return DOEC.v; let v = null;
  if(c !== me && !friendly(me, c) && !atWar(me, c)) v = [n ? 'Not at war with ' + cname(c) : 'Prepare an attack', n ? 'r' : 'y'];
  else if(n){
    if(atWar(me, c)){ const o = selOdds(p); v = ['Attack: ' + oddsTxt(o), !o.n || o.r >= 1 ? 'g' : 'r']; }
    else { let d = 0, kan = 0; for(const id of [...UI.sel].slice(0, 8)){ const u = unitById(id); if(!u || u.loc === p) continue; const q = findPath(me, u.loc, p, true); if(q && q.length){ kan = 1; d = Math.max(d, reisDagen({...u, prog:0}, q)); } } v = kan ? ['Send here: ' + d + (d === 1 ? ' day' : ' days'), 'g'] : [...UI.sel].every(id => (unitById(id) || {}).loc === p) ? null : ['No route here', 'r']; }
  } else if(a.ids.length){ if(c === me) v = a.plan.k === 'att' ? null : [a.nm + ' defends here', 'g']; else if(atWar(me, c)){ const o = planOdds(a, p); v = [a.nm + ' attacks' + (o ? ': ' + oddPct(o.k) + '% odds' : ''), !o || o.k < .5 ? 'r' : 'g']; } }
  DOEC = {k, g:G, v}; return v;
}
function planSay(a, k, p){   // wat gaat het leger doen, of waarom kan het niet
  if(!a) return; const o = a.plan, w = WHYT[o.why]; sfx('order');
  if(k !== 'att'){ if(w) toast(a.nm + ': ' + w[2], 'war', 'plan' + a.id); else if(p) toast(a.nm + ' defends ' + plek(p), 'good', 'plan' + a.id); return; }
  const od = w ? null : opOdds(a); toast(a.nm + ' → ' + plek(p) + (w ? ': ' + w[2] : !atWar(G.player, G.ctrl[p]) ? ': preparing, no war yet' : od ? ' · odds ' + oddPct(od.kv) + '%' : ''), o.why ? 'war' : 'good', 'plan' + a.id);
}
function cmdProvince(p){
  const me = G.player, o = G.ctrl[p], T = UI.target || '', a = armyBy(UI.army);
  if(T.startsWith('b:')){ const k = T.slice(2); if(act('bld', k, p)){ sfx('order'); tgtCache.key = ''; } else toast(o !== me ? 'Choose one of your own provinces' : BLD[k].nm + ' does not fit here', 'war', 'bad'); stripSig = null; renderAll(); return true; }
  if(T.startsWith('wijs:')){ UI.target = null; netWijsAan(T.slice(5), p); renderAll(); return true; }
  if(T.startsWith('aim:')){
    const k = T.slice(4); if(!a){ UI.target = null; renderAll(); return true; }
    if(k === 'att' ? o === me || friendly(me, o) : o !== me){ toast(k === 'att' ? 'Choose a province of another country' : 'Choose one of your own provinces', 'war', 'bad'); return true; }
    UI.target = null; act('plan', a.id, k, p); planSay(a, k, p); UI.gaf = true; renderAll(); return true;
  }
  if(T || UI.sel.size || UI.selAir.size) return false;
  if(a && !UI.gaf && a.ids.length && (atWar(me, o) || o === me && a.plan.k !== 'att')){ const k = o === me ? 'def' : 'att'; act('plan', a.id, k, p); planSay(a, k, p); UI.gaf = true; UI.info = null; UI.off = null; renderAll(); return true; }
  if(a) selArmy(null);
  if(mapMode() === 'dip'){ UI.dipC = o === me || UI.info === p ? null : o; if(UI.dipC && UI.sheet === 'dip') setTimeout(() => { const x = $('sheet').querySelector('.dprow.on'); if(x) x.scrollIntoView({block:'nearest'}); }, 0); }   // de kaart Verdragen: kleur vanuit dit land
  UI.info = UI.info === p ? null : p; UI.confirm = null; UI.off = null; UI.fleet = null; UI.airp = false; renderAll(); return true;
}
// een leger naar een plek slepen, of rechtsklikken
function cmdDrop(id, p){ const a = armyBy(id), o = G.ctrl[p]; if(!a) return; const k = o === G.player ? 'def' : 'att'; if(k === 'att' && friendly(G.player, o)) return; act('plan', id, k, p); planSay(a, k, p); selArmy(id); UI.gaf = true; renderAll(); }
function cmdHover(p){   // muis boven een provincie met een leger gekozen: wat gebeurt er als je klikt?
  const a = armyBy(UI.army); if(!a || !a.ids.length || G.ctrl[p] === G.player || friendly(G.player, G.ctrl[p])) return ''; const o = planOdds(a, p);
  return !o ? 'no route there' : a.nm + ': ' + o.n + (o.n === 1 ? ' step' : ' steps') + ' · odds ' + oddPct(o.k) + '%' + (o.why === 'zee' ? ' · win the sea first' : '');
}

/* ---- één luisteraar voor alle knoppen ---- */
const opKaart = () => { UI.target = null; if(innerWidth < 900) UI.sheet = null; };   // er komt een kaartje boven de legers: dat moet te zien zijn
function cmdDo(v){
  const s = v.split(':'), k = s[0], n = +s[1], me = G.player;
  if(k === 'door'){ selArmy(n); UI.target = 'aim:att'; const a = armyBy(n); if(a) aimShow(a); }
  else if(k === 'army' || k === 'kies'){ if(k === 'army' && UI.army === n && !UI.info && !UI.sel.size && !UI.off){ selArmy(null); } else { selArmy(n); const a = armyBy(n), us = a && armyU(a); if(us && us.length){ const [x, y] = opAt(us), [sx, sy] = toScreen(x, y); if(sx < 40 || sy < 60 || sx > CW - 40 || sy > CH - 120) armyShow(a); } } }
  else if(k === 'fleet' || k === 'kiesv'){ const was = k === 'fleet' && UI.fleet === n; selArmy(null); UI.fleet = was ? null : n; }
  else if(k === 'air'){ const was = UI.airp; selArmy(null); UI.airp = !was; }
  else if(k === 'close'){ selArmy(null); }
  else if(k === 'newarmy'){ const id = act('neu', []); if(id){ UI.army = id; UI.rqA = id; UI.sheet = 'prod'; UI.info = null; UI.sel = new Set(); } }
  else if(k === 'neusel' || k === 'naar'){ const ids = [...UI.sel], id = k === 'naar' ? n : null; if(id){ act('naar', id, ids); toast(ids.length + ' divisions → ' + armyBy(id).nm, 'good', 'army'); selArmy(id); } else { const x = act('neu', ids); selArmy(x || null); } }
  else if(k === 'meer'){ UI.meer = !UI.meer; } else if(k === 'opnieuw'){ UI.gaf = false; } else if(k === 'kader'){ const aan = !UI.kader; selArmy(null); UI.kader = aan; if(innerWidth < 900) UI.sheet = null; }
  else if(k === 'kiesp'){ const ids = (IDX[s[1]] || []).filter(u => u.c === me && !u.path.length && !u.att).map(u => u.id); selArmy(null); UI.sel = new Set(ids); (G.fs ||= {}).kies = 1; }
  else if(k === 'wie'){ act('auto', 'leger', s[1] === 'gen'); (G.fs ||= {}).wie = s[1]; } else if(k === 'gen'){ act('gen', n === 1); } else if(k === 'los'){ act('los', n || null); }
  else if(k === 'vrijsel'){ act('vrij', [...UI.sel]); UI.sel = new Set(); }
  else if(k === 'plan'){ const a = armyBy(n), p = s[3]; UI.target = null; if(act('plan', n, s[2], p) !== false) planSay(a, s[2], p); if(p){ selArmy(n); UI.gaf = true; } }
  else if(k === 'aim'){ UI.target = UI.target === v ? null : v; UI.info = null; if(innerWidth < 900) UI.sheet = null; const a = UI.target && armyBy(UI.army); if(a && goalTips(a).length) aimShow(a); }
  else if(k === 'notarget') UI.target = null; else if(k === 'noinfo') UI.info = null; else if(k === 'nooff') UI.off = null;
  else if(k === 'opt'){ const a = armyBy(n); act('opt', n, s[2], !a.plan[s[2]]); }
  else if(k === 'go'){ act('go', n); } else if(k === 'halt'){ act('halt', n); }
  else if(k === 'split'){ const id = act('split', n); if(id) selArmy(id); } else if(k === 'bij'){ const id = act('bij', n); if(id) selArmy(id); }
  else if(k === 'baas'){ if(act('baas', n) === true){ const a = armyBy(n); toast(a.nm + ': ' + GEN_RK[a.gen.sk - 1] + ' ' + a.gen.nm + ' (' + GEN_TR[a.gen.tr][0] + ')', 'good', 'army'); } }
  else if(k === 'toon'){ armyShow(armyBy(n)); } else if(k === 'toonp') jumpTo(s[1]);
  else if(k === 'rqto'){ UI.rqA = n; UI.sheet = 'prod'; } else if(k === 'rqa') UI.rqA = n || null; else if(k === 'x5') UI.x5 = X_N[(X_N.indexOf(xN()) + 1) % X_N.length];
  else if(k === 'rq'){ act('rq', s[1], UI.rqA && armyBy(UI.rqA) ? UI.rqA : null, xN()); } else if(k === 'rqd') act('rqd', n, s[2], xN());
  else if(k === 'place'){ UI.target = 'b:' + s[1]; UI.info = null; UI.sel = new Set(); if(innerWidth < 900) UI.sheet = null; tgtCache.key = ''; } else if(k === 'bld'){ if(act('bld', s[1], s[2])) sfx('order'); tgtCache.key = ''; } else if(k === 'bldd') act('bldd', n, s[2]);
  else if(k === 'bun'){ act('bld', 'bun', s[1]); toast('Bunker under construction: ' + plek(s[1]), 'good', 'bun'); }
  else if(k === 'eco') act('eco', s[1]); else if(k === 'atoom') act('atoom'); else if(k === 'vraag') act('vraag'); else if(k === 'ofr') aanbodDo(s[1], s.slice(2).join(':')); else if(k === 'pacts') pactsDo(); else if(k === 'dipal') UI.dipAl = !UI.dipAl; else if(k === 'dipkaart'){ UI.dipM = null; UI.sheet = null; } else if(k === 'res') act('res', s[1]);
  else if(k === 'auto') act('auto', s[1], genDoet(s[1]) !== 1);
  else if(k === 'red'){ const id = act('red', n); if(id === 'net'){} else if(id && armyBy(id)) toast(armyBy(id).nm + ' defends', 'good', 'off' + n); else toast('No army free', 'war', 'off' + n); UI.off = null; if(armyBy(id)) selArmy(id); }
  else if(k === 'spec'){ if(act('spec', s[1], s[2])) sfx('order'); }
  else if(k === 'sp') specTap(s[1]);
  else if(k === 'am') act('lucht', s[1]); else if(k === 'fm') act('vloot', n, 'm', s[2]); else if(k === 'fs'){ const id = act('vloot', n, 's'); if(id) UI.fleet = id; } else if(k === 'fb'){ const id = act('vloot', n, 'b'); if(id) UI.fleet = id; }
  else if(k === 'fz'){ const f = (G.fleets || []).find(x => x.id === n); if(f && act('vloot', n, 'z', +s[2])){ sfx('order'); toast(f.nm + ' → ' + navZones()[+s[2]].nm.replace('Sea near ', ''), 'good', 'fleet'); } } else if(k === 'nosea') UI.seaz = null;
  else if(k === 'mode'){ setMode(mapMode() === s[1] ? 'pol' : s[1]); } else if(k === 'sheet' || k === 'open'){ UI.sheet = k === 'sheet' && UI.sheet === s[1] ? null : s[1]; }
  else if(k === 'info'){ opKaart(); UI.off = null; UI.info = s[1]; jumpTo(s[1]); } else if(k === 'off'){ opKaart(); UI.off = n; UI.info = null; UI.sel = new Set(); const o = (G.off || []).find(x => x.id === n); if(o) jumpTo(o.rt && o.rt[0] || o.goal); }
  else if(k === 'fsc') fscDo(s[1]); else if(k === 'ol') olDo(s[1], s[2]);
  else if(k === 'land'){ UI.sheet = 'dip'; UI.dipC = s[1]; UI.info = null; }
  else return false;
  return true;
}
/* ---- bevelen buiten de legers om: oorlog, verdragen, losse divisies, beslissingen, tijd. Ook deze lopen via act(), zodat ze online werken ---- */
const cardKey = cd => (cd.e || cd.x || '') + ':' + cd.day + ':' + (cd.k === 'conf' ? 'surr' : cd.k);
Object.assign(ACT, {
  spec:(k, p) => p || k === 'blitz' || k === 'mobil' ? doSpecial(G.player, k, p) : false,   // al het andere heeft een plek nodig
  vraag:() => vraagVrede(),
  oorlog(c){ if(!hasK(CN, c) || c === G.player || atWar(G.player, c)) return false; declare(G.player, c); return true; },
  breek(c){ const me = G.player; if(!hasK(CN, c) || atWar(me, c)) return false; if(G.truce) delete G.truce[wk(me, c)]; for(const x of neighbors(c)) addAE(x, 10); nat(me).ws = clamp(nat(me).ws - 5, 0, 100); declare(me, c); return true; },
  doel(c){ const n = nat(G.player); if(!hasK(CN, c) || G.just || n.cp < 25) return false; n.cp -= 25; G.just = {c, until:G.day + 30}; toast('War goal against ' + cname(c) + ': ready in 30 days', 'good'); return true; },
  dip(k, c, arg, ids){   // verdragen en hulp (04); de bevestiging is al gegeven
    const q = UI.confirm, s = UI.sel; UI.confirm = k + ':' + c; if(ids) UI.sel = new Set(ids); try{ dipDo(k, c, arg); }finally{ UI.confirm = q; UI.sel = s; } return true;
  },
  deal(e, kind){ return playerDeal(e, kind); },
  atoom(){ return atomToggle(G.player); },
  halte(ids){ const au = nat(G.player).auto; for(const u of actIds(ids)){ u.path = []; u.att = null; u.prog = 0; u.man = true; u.g = null; if(au) u.hold = true; } return true; },   // met de generaal aan: halt = positie houden (anders zet hij ze na een dag weer in)
  weg(ids){ const d = new Set(actIds(ids).map(u => u.id)); if(!d.size) return 0; G.units = G.units.filter(u => !d.has(u.id)); buildIdx(); if(stratOn()){ stratSync(); opIndex(); } return d.size; },
  spring(ids, p){ let n = 0; for(const u of actIds(ids)) if(u.t === 'para' && canDrop(u, p)){ doDrop(u, p); n++; } return n; },
  vlieg(ids, p){   // eskaders: missiezone binnen bereik, anders een nieuwe basis op eigen gebied
    let ok = 0, reb = 0, far = 0; for(const id of ids){ const w = airById(id); if(!w || w.c !== G.player) continue; if(distKm(w.base, p) <= AIR[w.t].range){ w.zone = p === w.base ? null : p; w.man = !!w.zone; ok++; } else if(G.ctrl[p] === G.player){ w.base = p; w.zone = null; w.man = true; reb++; } else far++; }
    return {ok, reb, far};
  },
  loop(ids, p){   // losse divisies: ga naar of val aan, en blijf daar (hold) tot jij ze teruggeeft
    let ok = 0, fail = 0; const gid = G.nid++, go = [], routes = {}; PATHV++;
    for(const u of actIds(ids)){   // alleen je eigen divisies (een oude selectie of groep kan weggegeven divisies bevatten)
      u.man = true; u.hold = true; u.wt = null; if(u.loc === p){ u.path = []; u.att = null; u.prog = 0; u.g = null; ok++; continue; }
      if(!(u.loc in routes)) routes[u.loc] = findPath(u.c, u.loc, p, true); const path = routes[u.loc] && routes[u.loc].slice(); if(!path){ fail++; continue; }
      if(u.path[0] !== path[0] || u.att) u.prog = 0; u.path = path; u.att = null; u.g = gid; ok++; go.push(u.id); dipOrder(u);
    }
    return {ok, fail, go};
  },
  kaart(key, choice, x){   // beslissing bovenaan; x = de gekozen eisen in een vredesconferentie
    const i = (G.cards || []).findIndex(c => cardKey(c) === key), cd = G.cards && G.cards[i]; if(!cd) return false; if(i) G.cards.unshift(G.cards.splice(i, 1)[0]);   // online kan er bij de ander een andere bovenop liggen
    if(choice === 'conf' && cd.k !== 'surr' || choice === 'back' && cd.k !== 'conf') return true;
    if(choice === 'sign'){ if(cd.k !== 'surr' && cd.k !== 'conf' || !x) return false; const c = confInit(cd.e); c.sel = new Set(x.sel.filter(p => c.occ.includes(p))); c.s = {}; for(const k of x.s) if(hasK(SANC, k) && sancOk(c, k)) c.s[k] = true; if(confUsed(c) > c.pts) return false; cd.k = 'conf'; UI.conf = c; }
    resolveCard(choice); return true;
  },
  pauze(v){ if(!v && cardBlock()) return false; G.paused = !!v; return true; },   // met een open beslissing loopt het spel niet verder (online kan de ander net te laat zijn)
  tempo(v){ G.speed = clamp(Math.round(v), 1, 4); return true; }
});
const cardPick = choice => { const cd = G.cards[0], c = UI.conf; return act('kaart', cardKey(cd), choice, choice === 'sign' && c ? {sel:[...c.sel], s:sancOn(c.s)} : null); };
// het deel van het scherm dat niet onder een balk ligt
function vrijVak(){
  const r = id => { const e = $(id); return e && !e.hidden && e.offsetHeight ? e.getBoundingClientRect() : null; }, hud = r('hud'), nav = cw() >= 900 ? r('bar') : null, T = hud ? hud.bottom : 0;
  return {l:nav ? nav.right : 0, t:T, r:cw(), b:Math.max(T + 120, Math.min(chh(), ...['strip', 'armypanel', 'armybar'].map(r).filter(Boolean).map(q => q.top)))};
}
const inVak = (p, v) => { const [x, y] = toScreen(P[p].a[0], P[p].a[1]); return x > v.l + 24 && x < v.r - 24 && y > v.t + 24 && y < v.b - 24; };
// leger in beeld. Met doelen (ps) erbij: het deel van het leger dat daar het dichtst bij staat, met die doelen. Verre losse divisies tellen niet mee
function armyShow(a, ps){
  const us = a ? armyU(a) : []; if(!us.length) return; ps = ps || []; const [rx, ry] = ps.length ? P[ps[0]].a : opAt(us), far = q => Math.hypot(q[0] - rx, q[1] - ry);
  const L = us.map(u => P[u.loc].a).sort((p, q) => far(p) - far(q)).slice(0, Math.max(1, Math.ceil(us.length*(ps.length ? 0.5 : 0.85)))).concat(ps.map(p => P[p].a)), m = 200/KM;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for(const q of L){ x0 = Math.min(x0, q[0] - m); y0 = Math.min(y0, q[1] - m); x1 = Math.max(x1, q[0] + m); y1 = Math.max(y1, q[1] + m); }
  const v = vrijVak(), w = v.r - v.l, h = v.b - v.t, k = Math.max((x1 - x0)/w, (y1 - y0)/h)*1.1; tweenView((x0 + x1)/2 - (v.l + w/2 - cw()/2)*k, (y0 + y1)/2 - (v.t + h/2 - chh()/2)*k, k);
}
// een doel kiezen: staat geen van de tips in beeld, dan schuift de kaart naar het front
function aimShow(a){ const ps = goalTips(a).map(x => x[0]), v = vrijVak(); if(!ps.length) armyShow(a); else if(!ps.some(p => inVak(p, v))) armyShow(a, ps); }
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-cmd]'); if(!b || !G || b.disabled) return; sfx('tap'); if(cmdDo(b.dataset.cmd)){ stripSig = null; sheetSig = ''; AB.psig = AB.sig = ''; alSig = ''; renderAll(); } });

/* ---- waarschuwingen: ronde knoppen die je met één tik oplost ---- */
function stratAlerts(){
  const me = G.player, out = []; { const L = aanbod(); if(L.length) out.push({ic:'duif', cls:L.some(cd => cd.k === 'dipcall' || cd.k === 'demand') ? 'warn' : 'ok', n:L.length, cmd:'open:dip', t:L.map(cd => aanbodInfo(cd).t).slice(0, 4).join('\n') + '\nOpen Diplomacy to answer'}); }
  for(const o of offAct()){ const h = offHold(o), go = o.st === 'go'; out.push({ic:go ? 'zwaard' : 'alarm', cls:h != null && h >= 1.25 ? 'ok' : 'war', n:go ? '!' : offLeft(o), cmd:'off:' + o.id, t:'Offensive by ' + cname(o.c) + ' on ' + plek(o.goal) + (go ? ' has started' : ' in ' + offLeft(o) + ' days') + (h != null ? '\nYour defence: ' + NF.format(Math.round(10*h)/10) + '×' : '')}); }
  G.weak = (G.weak || []).filter(w => w.t > G.day && atWar(me, w.c)); for(const w of G.weak.slice(0, 2)){ const p = w.ps.find(q => G.ctrl[q] === w.c); if(p) out.push({ic:'zwaard', cls:'ok', n:Math.ceil(w.t - G.day), cmd:'info:' + p, t:'Counter-attack! ' + cname(w.c) + ' is exhausted at ' + plek(p) + ': −25% defence'}); }
  for(const a of G.armies){ const o = a.plan, w = WHYT[o.why]; if(!a.ids.length) continue; if(w) out.push({ic:w[0], cls:'war', cmd:'kies:' + a.id, t:a.nm + ': ' + (o.k === 'att' && o.why === 'weg' ? 'no route to ' + plek(o.goal) : w[2]) + '\n' + w[3]}); else if(o.k === 'att' && o.st === 'prep' && o.pr >= 1 && o.wait) out.push({ic:'speel', cls:'ok', cmd:'kies:' + a.id, t:a.nm + ' is ready and waits for your signal'}); }
  if(enemiesOf(me).length) for(const a of G.armies) if((a.mom || 0) > G.day && a.plan.k === 'def' && a.ids.length) out.push({ic:'zwaard', cls:'ok', n:a.mom - G.day, cmd:'door:' + a.id, t:a.nm + ' can push on: for ' + (a.mom - G.day) + ' more days you start half prepared\nTap and choose the next target'});
  const gp = enemiesOf(me).length ? frontGaps() : []; if(gp.length) out.push({ic:'schild', cls:'warn', n:gp.length, cmd:'info:' + gp[0], t:gp.length + (gp.length === 1 ? ' stretch of front' : ' stretches of front') + ' without troops, such as ' + plek(gp[0])});
  if(!G.rq.length && (UCNT[me] || 0) < armyCap(me)) out.push({ic:'leger', cls:'warn', cmd:'open:prod', t:'Nothing is in production'});
  if(G.res && G.res.slots.length < resSlots() && Object.keys(RES).some(k => resLv(k) < 3)) out.push({ic:'tech', cls:'ok', n:resSlots() - G.res.slots.length, cmd:'open:build', t:'Choose a research'});
  if(navRaid(me) > 0.04) out.push({ic:'sub', cls:'war', cmd:(G.fleets || [])[0] ? 'kiesv:' + G.fleets[0].id : 'open:prod', t:'Submarines cost you ' + Math.round(100*navRaid(me)) + '% production\nSet a fleet to Escort'});
  return out;
}

/* ---- plannen op de kaart ---- */
let BLC = {m:null, l:new Map()};
const edgePath = (a, b) => { if(BLC.m !== MAPNAME) BLC = {m:MAPNAME, l:new Map()}; const id = a + '|' + b; let q = BLC.l.get(id); if(!q) BLC.l.set(id, q = linesPath(borderLines(a, b))); return q; };
const edgeMid = (a, b) => {   // het midden van het langste stuk grens tussen a en b, een eindje naar a toe
  edgePath(a, b); const id = 'm' + a + '|' + b; let m = BLC.l.get(id); if(m !== undefined) return m; let best = null, bl = 0;
  const len = (l, i) => Math.hypot(l[i] - l[i-2], l[i+1] - l[i-1]);   // een lijn is één rij getallen: x, y, x, y, ...
  for(const ln of borderLines(a, b)){ let L = 0; for(let i = 2; i < ln.length; i += 2) L += len(ln, i); if(L > bl){ bl = L; best = ln; } }
  if(!best) m = null; else { let t = bl/2, i = 2; for(; i < best.length - 2; i += 2){ const d = len(best, i); if(d >= t) break; t -= d; } const c = P[a].a, x = best[i], y = best[i+1], D = Math.hypot(c[0] - x, c[1] - y) || 1, s = Math.min(9, D*0.25)/D; m = [x + (c[0] - x)*s, y + (c[1] - y)*s, bl]; }
  BLC.l.set(id, m); return m;
};
function planPts(o, us){ const A = (o.A || []).filter(p => o.rt && ADJ[p].includes(o.rt[0])); let x = 0, y = 0, n = 0; for(const p of A.length ? A : us.map(u => u.loc)){ x += P[p].a[0]; y += P[p].a[1]; n++; } if(!n) return null; const pts = [[x/n, y/n]]; for(const p of o.rt || [o.goal]) pts.push(P[p].a); return pts.map(q => toScreen(q[0], q[1])); }
// een brede pijl langs de route; vol = welk deel al ingekleurd is (de voorbereiding)
function planArrow(ctx, pts, col, vol, al, w){
  const n = pts.length; if(n < 2) return; const E = pts[n-1], D = pts[n-2], L0 = Math.hypot(E[0] - D[0], E[1] - D[1]) || 1, ux = (E[0] - D[0])/L0, uy = (E[1] - D[1])/L0, hl = w*2.4, q = pts.slice(0, -1).concat([[E[0] - ux*hl*0.75, E[1] - uy*hl*0.75]]);
  const line = () => { ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]); for(let i = 1; i < q.length - 1; i++) ctx.quadraticCurveTo(q[i][0], q[i][1], (q[i][0] + q[i+1][0])/2, (q[i][1] + q[i+1][1])/2); ctx.lineTo(q[q.length-1][0], q[q.length-1][1]); };
  let len = 0; for(let i = 1; i < q.length; i++) len += Math.hypot(q[i][0] - q[i-1][0], q[i][1] - q[i-1][1]);
  ctx.save(); ctx.lineCap = 'butt'; ctx.lineJoin = 'round'; ctx.globalAlpha = al;
  ctx.strokeStyle = 'rgba(12,11,6,.75)'; ctx.lineWidth = w + 3; line(); ctx.stroke(); ctx.globalAlpha = al*0.45; ctx.strokeStyle = col; ctx.lineWidth = w; line(); ctx.stroke();
  if(vol > 0.02){ ctx.globalAlpha = al; ctx.setLineDash([len*vol, len*2]); line(); ctx.stroke(); ctx.setLineDash([]); }
  ctx.globalAlpha = al; ctx.beginPath(); ctx.moveTo(E[0], E[1]); ctx.lineTo(E[0] - ux*hl - uy*w*1.25, E[1] - uy*hl + ux*w*1.25); ctx.lineTo(E[0] - ux*hl + uy*w*1.25, E[1] - uy*hl - ux*w*1.25); ctx.closePath();
  ctx.fillStyle = vol >= 0.98 ? col : 'rgba(30,28,18,.92)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = vol >= 0.98 ? 'rgba(12,11,6,.85)' : col; ctx.stroke(); ctx.restore();
}
function drawPlans(ctx, u1){
  const me = G.player, sel = UI.army;
  // stukken grens die een leger houdt: een lijn in de legerkleur (feller voor het gekozen leger)
  ctx.save(); ctx.setTransform(Q2/V.k, 0, 0, Q2/V.k, (CW/2 - V.cx/V.k)*Q2, (CH/2 - V.cy/V.k)*Q2); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for(const a of G.armies){
    const on = a.id === sel, o = a.plan, war = enemiesOf(me).length > 0; let ps = null, to = null;
    if(o.k === 'def' && a.sec){ ps = Object.keys(a.sec); to = n => war ? atWar(me, G.ctrl[n]) : G.ctrl[n] !== me; } else if(o.k === 'att' && o.st === 'prep' && o.rt){ ps = o.A || []; to = n => n === o.rt[0]; }
    if(!ps) continue; const path = new Path2D(); for(const p of ps) if(G.ctrl[p] === me) for(const n of ADJ[p]) if(!SEA.has(ek(p, n)) && to(n)) path.addPath(edgePath(p, n));
    ctx.globalAlpha = on ? 1 : 0.7; ctx.strokeStyle = 'rgba(10,10,6,.7)'; ctx.lineWidth = (on ? 7.5 : 5)*V.k; ctx.stroke(path); ctx.strokeStyle = a.col; ctx.lineWidth = (on ? 4.6 : 2.8)*V.k; ctx.stroke(path);
  }
  ctx.restore();
  // versperringen waar een verdedigend leger zich ingraaft: eerst stalen kruisen, daarna een loopgraaf (alleen dichtbij, en niet bovenop het leger)
  if(o3on() && V.k < 0.38){ const z = o3usz(V.k)*0.64, vrij = 36*REM/16, ing = new Map(); for(const u of G.units) if(u.c === me && !u.att && !u.path.length) ing.set(u.loc, Math.max(ing.get(u.loc) || 0, u.ent || 0));
    for(const a of G.armies) if(a.plan.k === 'def' && a.sec) for(const p in a.sec){ const e = ing.get(p); if(!e || e < 8 || G.ctrl[p] !== me) continue; let best = null; for(const n of ADJ[p]) if(G.ctrl[n] !== me && !friendly(me, G.ctrl[n]) && !SEA.has(ek(p, n))){ const m = edgeMid(p, n); if(m && (!best || m[2] + (atWar(me, G.ctrl[n]) ? 1e4 : 0) > best[3])) best = [m[0], m[1], n, m[2] + (atWar(me, G.ctrl[n]) ? 1e4 : 0)]; }
      if(best){ const [x, y] = toScreen(best[0], best[1]), [ax, ay] = toScreen(...P[p].a); if(x > -40 && y > -40 && x < CW + 40 && y < CH + 40 && Math.hypot(x - ax, y - ay) > vrij) o3draw(ctx, e > 22 ? 'loopgraaf' : 'egels', o3col(me), x, y, z, Q2); } } }
  for(const a of G.armies){
    const o = a.plan; if(o.k !== 'att' || !o.rt || !o.rt.length) continue; const pts = planPts(o, armyU(a)); if(!pts) continue; const on = a.id === sel, w = (on ? 10 : 7)*u1;
    planArrow(ctx, pts, a.col, o.st === 'go' ? 1 : o.pr, on ? 0.95 : o.st === 'go' ? 0.72 : 0.6, w);
  }
  for(const o of offAct()){ if(!o.rt) continue; const pts = planPts(o, o.ids.map(unitById).filter(Boolean)); if(pts) planArrow(ctx, pts, '#E0432F', o.st === 'go' ? 1 : clamp(1 - offLeft(o)/OFF_PREP, 0.1, 0.95), 0.9, 9*u1); }
}
function drawPlanTop(ctx, u1){   // boven de figuren: doelen met legernummer, aftellers, schildjes en zwakke plekken
  const me = G.player, bub = (x, y, col, txt, icon, r) => { r *= u1; ctx.beginPath(); ctx.arc(x, y, r + 1.6, 0, Math.PI*2); ctx.fillStyle = 'rgba(10,10,6,.85)'; ctx.fill(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI*2); ctx.fillStyle = col; ctx.fill(); if(icon) drawSil(ctx, icon, x, y - (txt ? r*0.28 : 0), r*(txt ? 1.05 : 1.45), col, '#15140C'); if(txt){ ctx.fillStyle = '#15140C'; ctx.font = '700 ' + (r*(icon ? 0.86 : 1.2)).toFixed(1) + 'px ' + FONT_UI; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, x, y + (icon ? r*0.52 : 0.5)); } };
  for(const a of G.armies){ const o = a.plan; if(o.k === 'att' && P[o.goal]){ const [x, y] = toScreen(...P[o.goal].a); bub(x, y - 15*u1, a.col, String(legNr(a)), 'doel', a.id === UI.army ? 13 : 10.5); }
    if(o.k === 'def' && a.id === UI.army && enemiesOf(me).length) for(const p in a.sec || {}){ const [x, y] = toScreen(...P[p].a), m = a.sec[p]; bub(x + 13*u1, y - 13*u1, m >= 1.25 ? '#93C25A' : m >= 0.8 ? '#E8B84A' : '#E2604A', '', 'schild', 7.5); } }
  for(const o of offAct()){ const t = o.rt && o.rt[0]; if(!t) continue; const [x, y] = toScreen(...P[t].a); if(o3on()) o3draw(ctx, 'alarm', '#E0432F', x - 16*u1, y - 6*u1, o3usz(V.k)*0.8, Q2); bub(x + 6*u1, y - 24*u1, '#F0523C', o.st === 'go' ? '!' : offLeft(o) + 'd', null, 12); if(t !== o.goal){ const g = toScreen(...P[o.goal].a); bub(g[0], g[1] - 14*u1, '#F0523C', '', 'doel', 9.5); } }   // ligt het doel meteen over de grens, dan is de aftelklok genoeg
  for(const w of G.weak || []) if(w.t > G.day) for(const p of w.ps) if(G.ctrl[p] === w.c){ const [x, y] = toScreen(...P[p].a); bub(x + 13*u1, y - 15*u1, '#9BD05F', '', 'zwaard', 8.5); }
}

/* ---- topbalk, koppen, sneltoetsen en de uitleg in het kort ---- */
function cmdStatusH(cell, o){   // vijf getallen; agressie en overgave alleen als het ertoe doet
  const {n, divs, cap, full, aeM, aeHot, mM, mine} = o, me = G.player, wsh = winShare();
  return cell('info', '', ic('prov'), mine + trendH(4, mine, 0.5), 'land', 'Land: ' + mine + ' provinces\nVictory at ' + Math.ceil(PIDS.length*wsh) + ' (' + Math.round(100*wsh) + '% of the map)')
    + cell('build', '', SI.pp, NF.format(n.ppd) + trendH(1, n.ppd, 0.15), 'production', 'Production per day\nFor more: build factories or conquer land')
    + cell('prod', full ? 'low' : '', SI.dv, divs + '<em>/' + cap + '</em>' + trendH(2, divs, 0.5), 'divisions', 'Divisions and army limit\nThe limit is manpower (' + NF.format(n.man || 0) + ' m) times war support' + (full ? '\nFull: conquer land or use Mobilise' : ''))
    + cell('info', n.ws < 25 ? 'low' : '', SI.ws, Math.round(n.ws) + '%' + trendH(3, n.ws, 1.5), 'support', 'War support: raises your army limit\nDrops with losses and wars of aggression')
    + cell('spec', n.cp >= 95 ? 'full' : '', SI.cp, Math.floor(n.cp), 'command', 'Command points (max 100): for blitz, rockets, bunkers and war goals')
    + (aeM.m >= COAL_THR()*0.6 ? cell('info', aeHot ? 'low' : '', SI.ae, Math.round(aeM.m) + '<em>/' + COAL_THR() + '</em>', 'threat', 'This is how much other countries fear you\nFrom ' + COAL_THR() + ' with 3 countries: coalition against you') : '')
    + (mM >= 0.2 ? cell('info', 'low', ic('vlag'), pct(mM) + '%', 'surrender', 'This is how close you are to surrender') : '');
}
const CMD_HOW = [['hand', '<b>Tap your troops and tap where they should go.</b> Own land = move there, enemy = attack. They stay where you put them.'], ['leger', '<b>One tap</b> on a figure selects that group, <b>another tap</b> the whole army. Pick single divisions in the bar at the bottom. With <b>Select</b> you draw a box around your figures.'],
  ['gen', '<b>General</b>: the button always shows whether he is on. You turn him on or off for everything, or part by part.'], ['zwaard', '<b>Attack</b>: the army gathers and prepares. Full preparation = <b>+40%</b>. With <b>Attack now</b> you don’t wait for it.'],
  ['schild', '<b>Defend</b>: <b>+25%</b> defence and digging in faster.'], ['alarm', '<b>Red arrow</b>: an enemy attack is coming. Send an army, build a bunker or fire a rocket.'],
  ['verbond', '<b>Diplomacy</b>: see who has a treaty with whom. The map gets colours for it.'], ['fab', '<b>Build</b>: choose the shares, build and research.'], ['ster', '<b>Stars</b>: take major cities until the enemy gives up.']];
const cmdRulesH = () => '<div class="rules">' + CMD_HOW.map(([i, t]) => '<p>' + ic(i) + '<span>' + t + '</span></p>').join('') + '</div>';
function cmdKey(e, dg, lk){   // Shift of Alt + cijfer = leger; met een leger gekozen: G generaal, F verdedig, T aanval, Enter start, H stop, C toon
  if(e.ctrlKey || e.metaKey) return false;
  if(dg && (e.shiftKey || e.altKey)){ const a = armyBy(+dg[1]) || G.armies[+dg[1] - 1]; if(!a) return false; e.preventDefault(); cmdDo('army:' + a.id); renderAll(); return true; }
  const a = armyBy(UI.army); if(!a || e.altKey || UI.sel.size) return false;
  const c = lk === 'g' ? 'plan:' + a.id + ':vrij' : lk === 'f' ? 'plan:' + a.id + ':def' : lk === 't' ? 'aim:att' : lk === 'h' ? 'halt:' + a.id : lk === 'c' ? 'toon:' + a.id : lk === 'Enter' && a.plan.k === 'att' && a.plan.st === 'prep' ? 'go:' + a.id : null;
  if(!c) return false; e.preventDefault(); sfx('tap'); cmdDo(c); stripSig = null; AB.psig = ''; renderAll(); return true;
}
