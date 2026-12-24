'use strict';
/* ================= vrede, verdragen en sancties ================= */
/* Elke vrede is één set voorwaarden T = {w, l, keep, hold, s, kind}:
     w / l   winnaar en verliezer (bij wapenstilstand en witte vrede wint niemand; w is dan de speler, even = true)
     keep    provincies uit het gebied van l die w houdt · hold: provincies uit het gebied van w die l houdt
     s       sancties tegen l (zie SANC) · kind: conf, offer, keep, arm, white, demand, give of cap
   termsView(T) rekent uit wat dat betekent (voor de kaart en de twee kolommen), applyTerms(T) voert het uit.
   Lopende verplichtingen staan in G.tr[verliezer] = {by, day, dem, trib, rate, dmz, pact, vas, reg, flow} (einddagen).
   Verliest een land daarna van een ándere winnaar, dan blijft het oudere verdrag doorlopen: het hangt via t.prev aan het nieuwe (zie fxeTrAll). */
const SANC = {
  rep:  {name:'Industrie ontmantelen',    cost:3, ic:'fab',    ae:0},
  trib: {name:'Herstelbetalingen',        cost:3, ic:'tijd',   ae:1, days:1825, rate:0.2},
  dem:  {name:'Ontwapening',              cost:3, ic:'schild', ae:2, days:1095},
  dmz:  {name:'Gedemilitariseerde grens', cost:2, ic:'bunker', ae:1, days:1095},
  pact: {name:'Niet-aanvalsgarantie',     cost:1, ic:'vrede',  ae:0, days:1825},
  reg:  {name:'Bevriend bewind',          cost:2, ic:'steun',  ae:-8},
  vas:  {name:'Vazalstaat',               cost:6, ic:'vlag',   ae:6, days:3650, rate:0.3}
};
const SANC_ORDER = ['rep', 'trib', 'dem', 'dmz', 'pact', 'reg', 'vas'];
const TRT = () => (G.tr ||= {});
const dTxt = d => 'dag ' + Math.floor(d);   // de kalender van het spel telt in dagen
const treatyOf = c => (G.tr && G.tr[c]) || null;
const sancOn = s => s ? SANC_ORDER.filter(k => s[k]) : [];
const sancAE = s => sancOn(s).reduce((t, k) => t + SANC[k].ae, 0);
const termsDays = T => T.s && T.s.vas ? SANC.vas.days : T.s && T.s.pact ? SANC.pact.days : TRUCE;
// wat de AI eist als jij verliest (m = jouw overgavemeter) en wat ze zelf toegeeft als zij verliest
function aiSanc(e, m){ const s = {}; if(m >= 0.5) s.trib = true; if(m >= 0.7) s.dem = true; if(m >= 0.9) s.dmz = true; return s; }
function loseSanc(m){ const s = {}; if(m >= 0.55) s.trib = true; if(m >= 0.75) s.dem = true; return s; }
function confTerms(c){ const me = G.player; return {w:me, l:c.e, keep:[...c.sel].filter(p => G.ctrl[p] === me), hold:[], s:Object.assign({}, c.s), kind:'conf'}; }
function sancOk(c, k){ return k !== 'dmz' || termsView(Object.assign(confTerms(c), {s:{dmz:true}})).dmz.length > 0; }
function cardTerms(cd){
  const me = G.player, e = cd.e;
  if(cd.k === 'conf') return UI.conf ? confTerms(UI.conf) : null;
  if(cd.k === 'offer') return {w:me, l:e, keep:(cd.give || []).filter(p => G.ctrl[p] === me), hold:[], s:cd.s || {}, kind:'offer'};
  if(cd.k === 'demand') return {w:e, l:me, keep:(cd.take || []).filter(p => G.ctrl[p] === e), hold:[], s:cd.s || {}, kind:'demand'};
  if(cd.k === 'arm') return {w:me, l:e, keep:occBy(me, e), hold:occBy(e, me), s:{}, kind:'arm', even:true};
  return null;
}
function dealTerms(e, kind){
  const me = G.player, d = dealInfo(e);
  if(kind === 'keep' && d.keep.length) return {w:me, l:e, keep:d.keep, hold:[], s:d.ks, kind:'keep'};
  if(kind === 'white' && d.white) return {w:me, l:e, keep:[], hold:[], s:{}, kind:'white', even:true};
  if(kind === 'give' && d.give.length) return {w:e, l:me, keep:d.give, hold:[], s:d.gs, kind:'give'};
  return null;
}
// jouw capitulatie: elke vijand houdt wat hij bezet; wie het meest bezet (of anders de sterkste) legt ook de sancties op
function capTerms(){
  const me = G.player, ens = enemiesOf(me).slice();
  if(!ens.length) return [];
  const main = ens.slice().sort((a, b) => starSum(occBy(b, me)) - starSum(occBy(a, me)) || armyPow(b) - armyPow(a))[0];
  // alle vredes worden tegelijk getekend: aft = wat jij overhoudt als ze allemaal gelden (wat je van welke vijand ook bezet, gaat terug)
  const back = new Set(); for(const e of ens) for(const p of occBy(me, e)) back.add(p);
  const aft = owned(me).filter(p => !back.has(p));
  return ens.map(e => ({w:e, l:me, keep:occBy(e, me), hold:[], s: e === main ? {trib:true, dem:true, dmz:true} : {}, kind:'cap', aft}));
}
// de grensstrook zoals die na deze vrede ligt: provincies van de verliezer die over land aan de winnaar grenzen
function dmzAfter(T, keep, hold){
  const w = T.w, l = T.l, kA = new Set(keep), kB = new Set(hold), bw = new Set(baseOf(w)), bl = new Set(baseOf(l));
  const after = p => { const c = G.ctrl[p]; if(c === w && bl.has(p) && !kA.has(p)) return l; if(c === l && bw.has(p) && !kB.has(p)) return w; return c; };
  const out = [], aft = T.aft ? new Set(T.aft) : null;   // capitulatie voor meer vijanden: alleen wat je na álle vredes nog hebt
  for(const p of new Set([...owned(l), ...baseOf(l)])) if(after(p) === l && (!aft || aft.has(p)) && ADJ[p].some(q => !SEA.has(ek(p, q)) && after(q) === w)) out.push(p);
  return out;
}
// legerlimiet van land c als het de provincies ps heeft (schatting voor het overzicht vooraf)
function capEst(c, ps, ws){   // ws: de oorlogssteun waarmee gerekend wordt (na een capitulatie 45%), anders die van nu
  let pe = 0, pp = 0;
  for(const p of ps){ const home = P[p].c === c; pe += PPOP[p] * (home ? 1 : 0.3); pp += G.fac[p] * (home ? 1 : 0.4); }
  return Math.max(1, Math.round((capRaw(pe, pp) * (ws != null ? 0.6 + 0.6 * ws / 100 : wsMul(c)) + (nat(c).capX || 0)) * (c === G.player ? (D().meCap || 1) : (D().aiCap || 1)) + (c === G.player ? D().udCap || 0 : 0)));
}
// ontwapening: leger en luchtmacht gaan direct naar de helft (of naar de nieuwe limiet als die lager is); de limiet blijft drie jaar gehalveerd
function disarmPlan(c, after, ws){
  const n = nat(c);
  let u = 0, a = 0; for(const x of G.units) if(x.c === c && !x.home) u++; for(const x of G.air) if(x.c === c) a++;   // geleende divisies tellen niet mee: die zijn van de bondgenoot
  const full = capEst(c, after, ws), half = Math.max(1, Math.round(full * 0.5));
  return {u, a, du: u - Math.min(half, Math.ceil(u / 2)), da: a - Math.ceil(a / 2), full, half, sur: n.sur && n.surN ? n.surN : null, until: G.day + SANC.dem.days};
}
function disarm(c, until, du, da){
  const n = nat(c);
  n.demil = Math.max(n.demil || 0, until);
  if(du > 0){
    const drop = new Set(G.units.filter(u => u.c === c && !u.home).sort((a, b) => a.hp - b.hp).slice(0, du).map(u => u.id));   // de zwakste divisies eerst
    G.units = G.units.filter(u => !drop.has(u.id)); for(const id of [...UI.sel]) if(drop.has(id)) UI.sel.delete(id);
  }
  if(da > 0){
    const drop = new Set(G.air.filter(w => w.c === c).sort((a, b) => a.hp - b.hp).slice(0, da).map(w => w.id));
    G.air = G.air.filter(w => !drop.has(w.id)); for(const id of [...UI.selAir]) if(drop.has(id)) UI.selAir.delete(id); AIRBY = null;
  }
  n.q = n.q.filter(q => { const k = (ITEMS[q.k] || {}).kind; return k !== 'unit' && k !== 'air'; });   // geen nieuwe troepen in aanbouw
  if(c === G.player && G.rq) G.rq = G.rq.filter(x => !BAT[x.k] && !AIR[x.k]);   // ook niet in de rij van Commandant
  POWC = null;
}
// industrie ontmantelen: hooguit een kwart van wat de verliezer nog heeft; de rest betaalt hij af
function takeIndustry(w, l, keep){
  const fac = repAmount(l), ks = new Set(keep), rem = owned(l).filter(p => !ks.has(p));
  const cut = fxeRepCut(l, keep);
  if(cut > 0) for(const p of rem) G.fac[p] -= G.fac[p] * cut;
  addFac(w, fac);
  return fac;
}
let TVC = new Map(), TVG = null, TVD = -1;
function termsView(T){
  if(TVG !== G || TVD !== G.day || TVC.size > 60){ TVC = new Map(); TVG = G; TVD = G.day; }
  const key = [CTRLV, WARV, T.kind, T.w, T.l, T.keep.join(','), (T.hold || []).join(','), sancOn(T.s).join(',')].join('|');
  let v = TVC.get(key); if(!v){ v = termsView0(T); TVC.set(key, v); }
  return v;
}
function termsView0(T){
  const me = G.player, w = T.w, l = T.l, s = T.s || {}, iWin = w === me, o = iWin ? l : w;
  const keep = T.keep.filter(p => G.ctrl[p] === w), hold = (T.hold || []).filter(p => G.ctrl[p] === l);
  const gain = iWin ? keep : hold, lose = iWin ? hold : keep;        // wat jij krijgt uit hun gebied · wat zij krijgen uit het jouwe
  const gs = new Set(gain), ls = new Set(lose);
  const back = occBy(me, o).filter(p => !gs.has(p)), ret = occBy(o, me).filter(p => !ls.has(p));   // terug naar hen · terug naar jou
  const dmz = s.dmz ? dmzAfter(T, keep, hold) : [];
  const v = {T, o, iWin, even:!!T.even, gain, lose, back, ret, dmz, days:termsDays(T), on:sancOn(s).filter(k => k !== 'dmz' || dmz.length),
    nMe: T.aft ? T.aft.length : owned(me).length - back.length + ret.length, nO: owned(o).length + back.length - ret.length};
  const after = T.aft || (l === me ? owned(me).concat(ret) : owned(o).concat(back));   // wat de verliezer na de vrede heeft (capitulatie: na alle vredes samen)
  if(s.rep) v.fac = repAmount(l);
  if(s.trib || s.vas){
    v.rate = s.vas ? SANC.vas.rate : SANC.trib.rate; v.tribDays = s.vas ? SANC.vas.days : SANC.trib.days;
    const cut = s.rep ? fxeRepCut(l, keep) : 0;   // ontmanteling in dezelfde vrede: het herstel wordt over de kleinere industrie geheven
    let raw = 0; for(const p of after) raw += G.fac[p] * (cut && G.ctrl[p] === l ? 1 - cut : 1) * (P[p].c === l ? 1 : 0.4) * ((G.dmg[p] || 0) > G.day ? 0.5 : 1);   // hun productie zoals die na de vrede is
    v.trib = raw * 0.6 * v.rate * (w === me ? (D().mePp || 1) : D().pp);
  }
  if(s.dem) v.dis = disarmPlan(l, after, T.kind === 'cap' ? 45 : null);   // jouw capitulatie zet je oorlogssteun op 45%: de limiet daarna hoort daarbij
  if(iWin && (gain.length || sancAE(s))) v.ae = aePreview(o, gain, sancAE(s));
  else if(T.kind === 'white') v.aeDown = 6;
  v.ws = T.kind === 'conf' ? 10 : T.kind === 'offer' || T.kind === 'keep' ? 6 : 0;
  v.txt = termsTxt(v);
  return v;
}
// één zin in gewone taal
const andJoin = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' en ' + a[a.length - 1] : a.join('');
function termsTxt(v){
  const T = v.T, on = cname(v.o), s = T.s || {}, pv = n => n + (n === 1 ? ' provincie' : ' provincies'), yrs = d => Math.round(d / 365) + ' jaar';
  let t; const c = [];
  if(T.kind === 'white') t = 'Alles gaat terug naar de grenzen van vóór de oorlog: jij houdt ' + pv(v.nMe) + ', ' + on + ' ' + v.nO + '.';
  else if(v.even) t = 'Iedereen houdt wat hij nu bezet: jij ' + (v.gain.length ? 'wordt ' + pv(v.gain.length) + ' groter' : 'krijgt niets') + (v.lose.length ? ' maar verliest er ' + v.lose.length : '') + '; ' + on + ' houdt ' + pv(v.nO) + ' over.';
  else if(v.iWin){
    t = 'Na deze vrede ben jij ' + (v.gain.length ? pv(v.gain.length) + ' groter' : 'niet groter') + '; ' + on + ' houdt ' + pv(v.nO) + ' over';
    if(s.vas) c.push('wordt jouw vazal');
    if(v.dis) c.push('mag ' + yrs(SANC.dem.days) + ' maar een half leger hebben');
    if(s.trib && !s.vas) c.push('betaalt je ' + yrs(SANC.trib.days) + ' herstel');
    if(v.dmz.length) c.push('moet zijn grens met jou ontruimen');
    if(s.reg) c.push('krijgt een bevriend bewind');
    t += c.length ? ' en ' + andJoin(c) + '.' : '.';
  } else {
    t = 'Na deze vrede ben jij ' + (v.lose.length ? pv(v.lose.length) + ' kleiner' : 'niet kleiner') + ' (je houdt er ' + v.nMe + ' over)' + (v.ret.length ? ' en krijg je ' + pv(v.ret.length) + ' terug' : '');
    if(s.trib) c.push('je betaalt ' + on + ' ' + yrs(SANC.trib.days) + ' herstel');
    if(v.dis) c.push('je leger wordt gehalveerd en blijft ' + yrs(SANC.dem.days) + ' klein');
    if(v.dmz.length) c.push('je grens met ' + on + ' wordt ontruimd');
    t += c.length ? '; ' + andJoin(c) + '.' : '.';
  }
  return esc(t);
}
// de vrede uitvoeren; geeft terug wat er getekend is (voor de samenvatting achteraf)
function applyTerms(T){
  const me = G.player, w = T.w, l = T.l, s = T.s || {};
  if(!atWar(w, l)) return null;
  const v = termsView(T), html = termsH(T), o = v.o, ln = l === me ? 'Jij' : esc(cname(l)), lines = [];
  const keep = T.keep.filter(p => G.ctrl[p] === w), hold = (T.hold || []).filter(p => G.ctrl[p] === l);
  if(w === me && (keep.length || sancAE(s))) annexAE(l, keep, sancAE(s));
  if(T.kind === 'white') for(const x of neighbors(l)) addAE(x, -6);
  if(s.rep){ const f = takeIndustry(w, l, keep); lines.push((w === me ? 'Jij kreeg ' : esc(cname(w)) + ' kreeg ') + NF.format(f) + ' fabrieken uit ' + (l === me ? 'jouw' : 'hun') + ' industrie'); }
  settle(w, l, keep, hold, v.days);
  { const t0 = fxeTrAll(w).find(x => x.by === l); if(t0) endTreaty(w, t0); }   // de rollen zijn omgedraaid: het oude verdrag vervalt
  if(v.on.length){
    const all = fxeTrAll(l), old = all.find(x => x.by === w) || null, t = {by:w, day:G.day};
    fxeTrSet(l, [t].concat(all.filter(x => x !== old)));   // een verdrag met een andere winnaar blijft doorlopen
    if(old && old.dem > G.day) t.dem = old.dem;
    if(v.dis){
      const d = v.dis; disarm(l, d.until, d.du, d.da); t.dem = d.until;
      lines.push(ln + (d.du || d.da ? ' ontbond ' + d.du + ' van ' + d.u + ' divisies en ' + d.da + ' van ' + d.a + ' eskaders' : ' had geen leger meer om te ontbinden') + '; limiet tot ' + dTxt(d.until) + ' ±' + d.half + ' divisies');
    }
    if(s.vas){ t.vas = t.trib = G.day + SANC.vas.days; t.rate = SANC.vas.rate; }
    else if(s.trib){ t.trib = G.day + SANC.trib.days; t.rate = SANC.trib.rate; }
    if(v.dmz.length){ t.dmz = G.day + SANC.dmz.days; const r = dmzTick(l, t); lines.push('Grensstrook ontruimd: ' + r.n + ' provincies, ' + r.moved + ' divisies teruggetrokken' + (r.forts ? ', ' + r.forts + ' bunkerniveaus gesloopt' : '')); }
    if(s.pact || s.vas) t.pact = G.day + v.days;
    if(s.reg){ t.reg = G.day; if(w === me) G.ae[l] = 0; nat(l).ws = Math.max(nat(l).ws, 50); }
  }
  if(l !== me) rumpArmy(l);
  if(T.kind === 'conf'){ G.stats.caps++; nat(me).ws = clamp(nat(me).ws + 10, 0, 100); }
  else if(T.kind === 'offer' || T.kind === 'keep'){ G.stats.wins++; nat(me).ws = clamp(nat(me).ws + 6, 0, 100); }
  POWC = null; stripSig = null; sheetSig = ''; buildIdx();   // tellers (leger/lucht in de topbalk) kloppen meteen na ontwapening en ontruiming
  if(T.kind !== 'cap') toast((T.kind === 'arm' ? 'Wapenstilstand met ' : T.kind === 'white' ? 'Witte vrede met ' : 'Vrede met ') + cname(o) + ': ' + (v.gain.length ? 'jij krijgt ' + plist(v.gain) : v.lose.length ? 'je staat ' + plist(v.lose) + ' af' : 'geen land van eigenaar gewisseld') + (v.on.length ? ' · ' + v.on.map(k => SANC[k].name.toLowerCase()).join(', ') : ''), v.iWin || v.even ? 'good' : 'war');
  return {o, html, lines};
}
// een beslissingskaart toevoegen (vooraan als hij bij de zojuist genomen beslissing hoort)
function pushCard(cd, front){
  G.cards ||= []; cd.day = G.day;
  ntfAdd(cd, front);
  cardSig = '';
}
// na het tekenen: de samenvatting van wat er getekend is en wat er meteen gebeurde
function peaceCard(title, parts){
  if(!parts.length) return;
  if(!SET.treatyCard){ const r = parts.reduce((a, p) => a.concat(p.lines || []), []).filter(Boolean); toast(title + (r.length ? ': ' + String(r[0]).replace(/<[^>]+>/g, '') : ''), 'good', 'treaty'); return; }
  pushCard({k:'treaty', t:title, o:parts[0].o,
    h: parts.map(p => (parts.length > 1 ? '<div class="tvn"><span class="cdot" style="background:' + colorOf(p.o) + '"></span>' + esc(cname(p.o)) + '</div>' : '') + p.html).join(''),
    r: parts.reduce((a, p) => a.concat(p.lines), [])}, true);
}
function endTreaty(c, t0){
  const t = t0 || treatyOf(c); if(!t) return;
  fxeTrDrop(c, t);
}
// herstelbetalingen en vazallen: een deel van de ruwe productie verhuist elke dag naar de winnaar
function tribFlow(pp){
  for(const c in G.tr) for(let t = G.tr[c]; t; t = t.prev){
    if(!(t.trib > G.day) || !G.nations[t.by] || !alive(t.by) || !alive(c)){ t.flow = 0; continue; }
    const amt = pp[c] * (t.rate || 0.2); pp[c] -= amt; pp[t.by] += amt;
    t.flow = amt * 0.6; t.paid = (t.paid || 0) + t.flow;
  }
}
// gedemilitariseerde grens: geen bunkers en geen troepen in provincies die over land aan de winnaar grenzen
function dmzStrip(c, by){ const out = []; for(const p of owned(c)) if(ADJ[p].some(q => G.ctrl[q] === by && !SEA.has(ek(p, q)))) out.push(p); return out; }
function inDmz(p){ for(let t = treatyOf(G.ctrl[p]); t; t = t.prev) if(t.dmz > G.day && ADJ[p].some(q => G.ctrl[q] === t.by && !SEA.has(ek(p, q)))) return true; return false; }
function dmzTick(c, t){
  const strip = dmzStrip(c, t.by), res = {n:strip.length, forts:0, moved:0};
  if(!strip.length) return res;
  const set = new Set(strip), ens = enemiesOf(c), dest = {};
  for(const p of strip) if(G.forts[p]){ res.forts += G.forts[p]; delete G.forts[p]; }
  // per strookprovincie de dichtstbijzijnde eigen provincie erbuiten
  const find = p => { if(p in dest) return dest[p]; const seen = new Set([p]), q = [p]; for(let i = 0; i < q.length && i < 300; i++){ const x = q[i]; if(!set.has(x)) return dest[p] = x; for(const n of ADJ[x]) if(!seen.has(n) && G.ctrl[n] === c){ seen.add(n); q.push(n); } }
    let best = null, bd = 1e9; for(const x of owned(c)) if(!set.has(x)){ const d = distKm(p, x); if(d < bd){ bd = d; best = x; } }   // geen landverbinding met de rest: de dichtstbijzijnde eigen provincie buiten de strook
    return dest[p] = best; };
  for(const u of G.units){
    if(u.c !== c || u.att) continue;
    if(set.has(u.loc)){
      if(ens.length && ADJ[u.loc].some(q => atWar(c, G.ctrl[q]))) continue;   // front tegen een ander land: verdedigen mag
      const d = find(u.loc); if(!d) continue;
      u.loc = d; u.path = []; u.prog = 0; u.g = null; u.ent = 0; u.man = false; res.moved++;
    } else if(u.path.length && !ens.length && set.has(u.path[u.path.length - 1])){ u.path = []; u.prog = 0; u.g = null; }   // op weg naar de strook: omkeren
  }
  return res;
}
// dagelijks: verdragen lopen af of vervallen door een nieuwe oorlog; de grensstrook wordt gehandhaafd
function peaceTick(){
  const me = G.player;
  if(G.tr) for(const c of Object.keys(G.tr)) for(const t of fxeTrAll(c)){
    const inv = c === me || t.by === me, on = cname(c === me ? t.by : c);
    if(!G.nations[c] || !alive(c) || !G.nations[t.by] || !alive(t.by)){ endTreaty(c, t); continue; }
    if(atWar(c, t.by)){ endTreaty(c, t); if(inv) toast('Het verdrag met ' + on + ' is vervallen: jullie zijn weer in oorlog. Ontwapening en betalingen stoppen', 'war', 'trv' + c); continue; }
    for(const k of ['dem', 'trib', 'dmz', 'pact', 'vas']) if(t[k] && t[k] <= G.day){
      delete t[k];
      if(inv && k !== 'pact' && !(k === 'trib' && t.vas)) toast((k === 'dem' ? 'De ontwapening van ' : k === 'trib' ? 'De herstelbetalingen van ' : k === 'dmz' ? 'De gedemilitariseerde grens van ' : 'De vazalstatus van ') + (c === me ? 'jouw land' : on) + ' is afgelopen', c === me ? 'good' : '', 'tre' + c);
      sheetSig = '';
    }
    if(!t.dem && !t.trib && !t.dmz && !t.pact && !t.vas && !(t.reg && G.day - t.reg < 1825)){ fxeTrSet(c, fxeTrAll(c).filter(x => x !== t)); continue; }
    if(t.dmz && G.day % 2 === 0){ const r = dmzTick(c, t); if(c === me && r.moved) toast('Gedemilitariseerde grens: ' + r.moved + (r.moved === 1 ? ' divisie' : ' divisies') + ' teruggetrokken uit de grensstrook met ' + on, 'war', 'dmz'); }
  }
  nukeTick();
  udTick();
  noodTick();
}
/* ================= reparaties: grondgebied, verdragen naast elkaar, herstel na ontmanteling, atoomproject ================= */
// bij het begin van een oorlog: wat de ander op dat moment al heeft, hoort niet (meer) bij jouw grondgebied.
// Anders staat een provincie in het gebied van beide landen en klopt de belofte 'terug uit jouw bezetting' niet.
function fxeBaseSplit(a, b){
  const ha = baseOf(a).filter(p => G.ctrl[p] !== b), hb = baseOf(b).filter(p => G.ctrl[p] !== a);
  nat(a).base = ha; nat(b).base = hb;
}
// alle lopende verdragen van verliezer c: het jongste eerst, oudere (met een andere winnaar) hangen eraan via t.prev
function fxeTrAll(c){ const out = []; for(let t = treatyOf(c); t; t = t.prev) out.push(t); return out; }
function fxeTrSet(c, list){
  list.forEach((t, i) => { if(list[i + 1]) t.prev = list[i + 1]; else delete t.prev; });
  if(list.length) TRT()[c] = list[0]; else if(G.tr) delete G.tr[c];
}
function fxeTrDrop(c, t){
  fxeTrSet(c, fxeTrAll(c).filter(x => x !== t));
  if(t.dem && G.nations[c]){ let d = 0; for(const x of fxeTrAll(c)) if(x.dem > G.day) d = Math.max(d, x.dem); nat(c).demil = d; }   // ontwapening uit een ander verdrag blijft gelden
  sheetSig = ''; stripSig = null;
}
// industrie ontmantelen: welk deel van elke fabriek van de verliezer verdwijnt (hooguit een kwart van wat hij nog heeft)
function fxeRepCut(l, keep){
  const ks = new Set(keep); let tot = 0;
  for(const p of owned(l)) if(!ks.has(p)) tot += G.fac[p];
  return tot > 0 ? Math.min(repAmount(l), tot * 0.25) / tot : 0;
}
// loopt het atoomproject vandaag? Onder de drempel van ATOM.fabs fabrieken ligt het stil: voor jou dezelfde regel als voor de AI
function fxeAtomRun(c, n){
  const ok = atomCan(c), a = n.atom;
  if(c === G.player && !a.done && !ok !== !!a.low){
    a.low = ok ? 0 : 1; sheetSig = '';
    toast(ok ? 'Atoomproject hervat: je hebt weer ' + ATOM.fabs + ' fabrieken' : 'Atoomproject stilgelegd: minder dan ' + ATOM.fabs + ' fabrieken. Het gaat vanzelf verder zodra je er weer genoeg hebt', ok ? 'good' : 'war', 'atom');
  }
  return ok;
}

/* ================= kernwapen: atoomproject, kernbom, kernaanval, afschrikking ================= */
/* Atoomproject: alleen met minstens ATOM.fabs fabrieken; het loopt naast de wachtrij en slokt 35% van de productie op.
   Daarna bouw je kernbommen in de wachtrij. Een kernaanval wordt gevlogen door een bommenwerper: het doel moet binnen
   zijn bereik (1400 km van de basis) liggen, en vijandelijke jagers boven het doel kunnen hem onderscheppen.
   Grootmachten beginnen er laat in het spel ook aan; ze waarschuwen 21 dagen van tevoren en treffen een land dat zelf
   een bom heeft alleen in uiterste nood. */
const ATOM = {cost:2400, drain:0.35, fabs:12, aiDay:600, warn:21, rad:540, dmg:365};
const atomCan = c => facTot(c) >= ATOM.fabs;
function atomToggle(c){
  const n = nat(c);
  if(n.atom){ if(!n.atom.done) n.atom.on = !n.atom.on; return n.atom.on; }
  if(!atomCan(c)) return false;
  n.atom = {p:0, on:true, done:0};
  return true;
}
function atomDrain(c, n){
  const a = n.atom; if(a.done) return 0;
  const d = n.ppd * ATOM.drain, me = G.player; a.p += d;
  if(c !== me && !a.half && a.p >= ATOM.cost / 2){ a.half = 1; toast('Inlichtingen: ' + cname(c) + ' werkt aan een atoomproject en is halverwege', 'war', 'atom' + c); }
  if(a.p >= ATOM.cost){
    a.p = ATOM.cost; a.done = G.day; a.on = false; sheetSig = '';
    if(c === me){ toast('Atoomproject voltooid: je kunt nu kernbommen bouwen (Productie)', 'good', 'atom'); sfx('ach'); }
    else toast('Inlichtingen: ' + cname(c) + ' heeft de atoombom', 'war', 'atom' + c);
  }
  return d;
}
const radLeft = p => G.rad && G.rad[p] > G.day ? G.rad[p] - G.day : 0;
function nukeReach(c, p){ for(const w of (AIRBY && AIRBY[c]) || G.air) if(w.c === c && w.t === 'bo' && w.hp > 20 && distKm(w.base, p) <= AIR.bo.range) return true; return false; }
// kans dat vijandelijke jagers boven het doel de bommenwerper neerhalen (eigen jagers als escorte helpen)
function nukeIcpt(c, p){ const v = G.ctrl[p]; return clamp(0.12 * (cover(v, p, 'fi') - cover(c, p, 'fi')), 0, 0.6); }
function nukePlan(c, p){
  const v = G.ctrl[p], st = starOf(p), me = G.player, thr = COAL_THR();
  const nb = new Set(neighbors(v)); let coal = 0;
  if(c === me) for(const x of CIDS) if(x !== me && x !== v && alive(x) && !atWar(x, me) && (G.ae[x] || 0) < thr && (G.ae[x] || 0) + (nb.has(x) ? 35 : 22) * (D().ae || 1) >= thr) coal++;
  const w = G.aggr[wk(c, v)];
  return {v, divs:defNow(p).length, fac:facN(p), icpt:nukeIcpt(c, p), ws:10 + 7*st, shock:0.12 + 0.04*st, ae:22, aeNb:35, coal, wsMe: w && w.a === c ? 10 : 4};
}
function nukeOrder(c, p){
  if(c === G.player){ if(!(G.cards || []).some(cd => cd.k === 'nuke')) pushCard({k:'nuke', e:G.ctrl[p], p}); return true; }
  return nukeStrike(c, p);
}
function nukeStrike(c, p){
  const n = nat(c), v = G.ctrl[p], me = G.player, s = SPECIALS.nuke;
  if(!(n.nk > 0) || !atWar(c, v) || !nukeReach(c, p)){ if(c === me) toast('De kernaanval gaat niet door: geen bom, geen oorlog of geen bommenwerper binnen bereik', 'war', 'bad'); return false; }
  const loud = c === me || v === me || MAPNAME === 'europe' || MAJORS.has(c) || MAJORS.has(v);
  buildIdx();
  const pl = nukePlan(c, p), vn = nat(v);
  n.nk--; n.cp = Math.max(0, n.cp - s.cp); n.cd.nuke = G.day + s.cd; delete n.nkAim;
  if(Math.random() < pl.icpt){
    // onderschept: de bommenwerper met de bom wordt neergehaald
    const b = G.air.filter(w => w.c === c && w.t === 'bo' && distKm(w.base, p) <= AIR.bo.range).sort((x, y) => y.hp - x.hp)[0];
    if(b){ G.air = G.air.filter(w => w !== b); UI.selAir.delete(b.id); AIRBY = null; }
    if(loud) toast((c === me ? 'Je bommenwerper met de kernbom' : 'De bommenwerper van ' + cname(c) + ' met een kernbom') + ' is onderschept boven ' + plek(p) + ': bom en toestel verloren', c === me ? 'war' : 'good', 'nuke');
    return false;
  }
  // de klap: de meeste divisies en eskaders weg, de rest gebroken; industrie verwoest; de provincie besmet
  const ds = defendersAt(p).slice().sort((x, y) => x.hp - y.hp), hit = ds.length, dead = Math.round(hit * 0.75);   // driekwart van de divisies is weg, de rest is gebroken
  const myN = c === me ? 0 : ds.filter(d => d.c === me).length;   // jouw divisies in het doel (ook te gast bij een bondgenoot)
  ds.forEach((d, i) => { if(i < dead){ d.dead = true; kill(c, d.c); if(d.c === me) G.stats.lost++; } else { d.hp = Math.max(5, d.hp * 0.3); d.ent = 0; d.att = null; d.path = []; } });
  if(dead){ G.units = G.units.filter(u => !u.dead); for(const id of [...UI.sel]) if(!unitById(id)) UI.sel.delete(id); }
  const wings = G.air.filter(w => w.c === v && w.base === p); let wd = 0;
  for(const w of wings) if(Math.random() < 0.7){ w.dead = true; wd++; UI.selAir.delete(w.id); }
  if(wd){ G.air = G.air.filter(w => !w.dead); AIRBY = null; }
  const f0 = facN(p);
  G.fac[p] *= 0.25; G.dmg[p] = Math.max(G.dmg[p] || 0, G.day + ATOM.dmg); (G.rad ||= {})[p] = G.day + ATOM.rad;
  delete G.forts[p];
  vn.ws = clamp(vn.ws - pl.ws, 0, 100); vn.nkS = Math.min(0.5, (vn.nkS || 0) + pl.shock);
  n.ws = clamp(n.ws - pl.wsMe, 0, 100);
  G.stats.nukes = (G.stats.nukes || 0) + 1;
  if(c === me){
    const nb = new Set(neighbors(v));
    for(const x of CIDS) if(x !== me && alive(x) && !atWar(x, me)) addAE(x, nb.has(x) ? pl.aeNb : pl.ae);
    achAward('atom');
  } else if(v === me || myN){ G.paused = true; }
  SUPCC = {day:-1, m:{}}; FTC = {day:-1, m:{}}; POWC = null; METC = {day:-1, m:{}}; overDirty = true; stripSig = null; sheetSig = '';
  MM.msig = '';   // kaartmodus Industrie/Aanvoer: meteen opnieuw kleuren, ook op pauze
  fx(p, 'nuke');
  if(loud || myN){
    nukeFlash(); sfx('nuke');
    const what = (hit ? dead + ' van ' + hit + ' divisies vernietigd' : 'geen troepen geraakt') + (wd ? ', ' + wd + ' eskaders' : '') + ', industrie ' + NF.format(f0) + ' → ' + NF.format(facN(p)) + ' fabrieken, provincie besmet';
    toast(c === me ? 'Kernaanval op ' + plek(p) + ': ' + what + '. De wereld is geschokt' : v === me ? cname(c) + ' werpt een kernbom op ' + plek(p) + ': ' + what : cname(c) + ' werpt een kernbom op ' + plek(p) + ' (' + cname(v) + ')' + (myN ? ': ' + ds.filter(d => d.c === me && d.dead).length + ' van jouw ' + myN + ' divisies daar vernietigd' : ''), c === me ? 'good' : 'war', 'nuke');
  }
  return true;
}
// de AI: voorraad aanleggen, dreigen (met datum) en pas daarna toeslaan
function aiNuke(c, n){
  const ens = enemiesOf(c), me = G.player;
  // voorraad: één bom, een tweede alleen met een grote industrie; midden in een oorlog gaan divisies voor, tenzij de productie het makkelijk kan dragen
  if((n.nk || 0) < (n.ppd >= 20 ? 2 : 1) && n.ppd >= (ens.length ? 15 : 8) && !n.q.some(q => q.k === 'nuke')) n.q.unshift({k:'nuke', p:0});
  if(n.nkAim){
    const a = n.nkAim;
    if(!atWar(c, a.e) || G.ctrl[a.p] !== a.e || !(n.nk > 0)){ delete n.nkAim; sheetSig = ''; if(friendly(me, a.e)) toast(cname(c) + ' ziet af van de kernaanval op ' + plek(a.p), 'good', 'nkw'); return; }
    if(G.day >= a.day){
      delete n.nkAim; sheetSig = '';
      if(nukeReach(c, a.p)) nukeStrike(c, a.p);
      else if(friendly(me, a.e)) toast('De kernaanval van ' + cname(c) + ' gaat niet door: geen bommenwerper meer binnen bereik', 'good', 'nkw');
    }
    return;
  }
  if(!(n.nk > 0) || !ens.length || (n.cd.nuke || 0) > G.day) return;
  const mC = meterOf(c), pc = armyPow(c);
  for(const e of ens){
    if(G.day - (G.wars[wk(c, e)] ?? G.day) < 90 || nat(e).sur) continue;
    const desperate = mC >= 0.5;
    if(!desperate && armyPow(e) < 0.7 * pc) continue;                // een zwakke vijand is geen bom waard
    if(nat(e).nk > 0 && mC < 0.75) continue;                          // afschrikking: wie zelf een bom heeft, wordt alleen in uiterste nood getroffen
    if(Math.random() > (desperate ? 0.3 : 0.12)) continue;
    let best = null, bs = 0;                                          // doel: de grootste troepenmacht of een grote stad binnen bereik
    for(const p of owned(e)){ const ds = (IDX[p] || []).length, sc = ds*2 + starOf(p)*2 + facN(p); if(sc > bs && (ds >= 5 || starOf(p) >= 2) && nukeReach(c, p)){ bs = sc; best = p; } }
    if(!best) continue;
    n.nkAim = {p:best, e, day:G.day + ATOM.warn}; sheetSig = ''; overDirty = true;
    if(e === me){ toast(cname(c) + ' dreigt met een kernaanval op ' + plek(best) + ' over ' + ATOM.warn + ' dagen. Haal je troepen weg, zet jagers boven het doel of sluit vrede', 'war', 'nkw'); G.paused = true; sfx('war'); flash(); }
    else if(friendly(me, e)){   // doel in bevriend land: noem de plaats; staan jouw divisies er, dan is het ook een dreiging tegen jou
      const mine = (IDX[best] || []).some(u => u.c === me);
      toast(cname(c) + ' dreigt met een kernaanval op ' + plek(best) + ' (' + cname(e) + ') over ' + ATOM.warn + ' dagen' + (mine ? '. Jouw divisies staan daar: haal ze weg of zet jagers boven het doel' : ''), mine ? 'war' : '', 'nkw');
      if(mine){ G.paused = true; sfx('war'); flash(); }
    }
    else if(MAPNAME === 'europe' || MAJORS.has(e)) toast(cname(c) + ' dreigt ' + cname(e) + ' met een kernaanval', '', 'nkw' + c);
    return;
  }
}
function nukeTick(){
  const me = G.player;
  if(G.rad) for(const p in G.rad) if(G.rad[p] <= G.day){ delete G.rad[p]; overDirty = true; }
  for(const c of CIDS){ const n = G.nations[c]; if(n.nkS){ n.nkS -= 0.0015; if(n.nkS <= 0) delete n.nkS; } }   // de schok ebt weg
  // lopende dreigingen elke dag afhandelen: de inslag valt op de aangekondigde dag; een dreiging van een land dat niet meer bestaat vervalt
  for(const c of MAJORS){
    const n = G.nations[c]; if(!n.nkAim) continue;
    if(c === me || !n.alive){ delete n.nkAim; overDirty = true; sheetSig = ''; }
    else if(G.day % 5 && n.atom && n.atom.done) aiNuke(c, n);
  }
  if(G.day % 5) return;
  for(const c of MAJORS){
    if(c === me || !alive(c)) continue;
    const n = nat(c);
    if(!n.atom){ if(G.day >= ATOM.aiDay && n.ppd >= 8 && atomCan(c) && Math.random() < 0.08) n.atom = {p:0, on:true, done:0}; continue; }
    if(n.atom.done) aiNuke(c, n);
    else n.atom.on = atomCan(c) && !(enemiesOf(c).length && meterOf(c) >= 0.25);   // een land dat aan het verliezen is of zijn industrie kwijt is, legt het project stil
  }
}

/* ================= kleine landen: bonus voor de underdog en kansinschatting ================= */
/* Alleen voor de speler. Hoe kleiner het gekozen land (fabrieken + bevolking), hoe groter de bonus; hij slinkt met de
   bevolking die je erbij verovert en is weg zodra je er 40 miljoen bij hebt (een land als Polen of Spanje).
   De bonus zit in D(): alle plekken die de moeilijkheid gebruiken (integratie, agressie, hoe snel de AI je aanvalt)
   krijgen hem vanzelf mee; productie en legerlimiet krijgen een vast bedrag erbij (D().udPp, D().udCap). Thuisverdediging en landingen staan in homeDef() en coastDef(). */
const UD = {ref:9, pop:40, pp:2.5, cap:7, res:3, def:0.4, hill:0.3, coast:0.35, integ:0.5, occ:0.2, ae:0.4, grace:2, prey:1, surr:0.15, score:0.5};
const sIdx = c => CN[c].f + popE(c) / 10;                                   // grove maat voor de kracht van een land
const udBase = c => clamp((UD.ref - sIdx(c)) / (UD.ref - 1), 0, 1);        // 1 = dwergstaat, 0 = middelgroot of groter
const udScore = c => 1 + UD.score * udBase(c);
function udNow(){
  const me = G.player, u0 = udBase(me); if(!u0) return 0;
  let pop = 0; for(const p of owned(me)) if(P[p].c !== me) pop += PPOP[p];
  return u0 * clamp(1 - pop / UD.pop, 0, 1);
}
function dCalc(){
  const b = optDiff(DIFF[G.diff]), me = G.player;
  DC = {g:G, day:G.day, d:G.diff, o:b, ud:0};
  if(!me || !G.nations || !G.nations[me]) return b;
  const ud = udNow(); if(ud <= 0) return b;
  const o = Object.assign({}, b);
  // een vast bedrag dat wordt opgeteld (geen factor): herstelbetalingen, tribuut, lend-lease, doelbeloningen en de luchtmacht groeien er niet door mee
  o.udPp = UD.pp * ud * 0.6 * (b.mePp || 1);     // werkplaatsen: extra productie per dag (zie economy)
  o.udCap = DIVF * UD.cap * ud * (b.meCap || 1);        // volksleger: extra divisies op de legerlimiet (zie armyCap)
  o.integ = Math.round((b.integ || INTEG) * (1 - UD.integ * ud));
  o.occ = (b.occ || 0.3) + UD.occ * ud;
  o.ae = (b.ae || 1) * (1 - UD.ae * ud);
  o.grace = Math.round(b.grace * (1 + UD.grace * ud));
  o.prey = b.prey * (1 + UD.prey * ud);
  o.meSurr = (b.meSurr || 0) + UD.surr * ud;
  DC.o = o; DC.ud = ud;
  return o;
}
// verdediging van je eigen kernland (bergen en heuvels extra) en landingen op je eigen kust
function homeDef(p){ D(); const ud = DC.ud; return !ud || P[p].c !== G.player ? 1 : (1 + UD.def * ud) * (TER[p] === 'm' || TER[p] === 'h' ? 1 + UD.hill * ud : 1); }
function coastDef(t){ D(); const ud = DC.ud; return ud && P[t].c === G.player ? 1 - UD.coast * ud : 1; }
// bij de start: het volksleger roept reservisten op
function udTick(){
  if(G.udInit) return;
  G.udInit = 1;
  const me = G.player, k = G.day <= 3 ? Math.round(DIVF * UD.res * udBase(me)) : 0;
  if(!k) return;
  for(let i = 0; i < k; i++){ const loc = spawnLoc(me, 'unit'); if(loc) spawn(me, 'inf', loc); }
  toast('Volksleger: ' + k + (k === 1 ? ' divisie' : ' divisies') + ' extra, omdat je land klein is', 'good', 'ud');
}
// Makkelijk: zijn je vijanden samen sterker dan jij, of raak je eigen land kwijt, dan komen er reservisten bij. Eén verkeerde oorlog kost zo niet meteen het hele spel.
// Een vijand die ook tegen anderen vecht telt maar voor een deel mee. Boven de legerlimiet komt er niemand bij
function noodTick(){
  const om = D().nood, me = G.player; if(!om || G.day < (G.noodD || 0) || !alive(me)) return; const ens = enemiesOf(me); if(!ens.length) return;
  let s = 0; for(const e of ens) s += aiKr(e)/enemiesOf(e).length; const cap = armyCap(me), vrij = cap - (UBY[me] || []).length; if(vrij < 2 || s < aiKr(me) && meterOf(me) < .1) return;
  let k = 0; for(const n = Math.min(vrij, Math.max(4, Math.round(.2*cap))); k < n; k++){ const loc = spawnLoc(me, 'unit'); if(!loc) break; spawn(me, 'inf', loc); } if(!k) return;
  G.noodD = G.day + om; toast('Reservisten: ' + k + (k === 1 ? ' divisie' : ' divisies') + ' extra tegen ' + bondKort(ens), 'good', 'nood');
}
// de bonus in getallen (voor het keuzescherm en het overzicht); ud = de factor van nu, of die bij de start
function udFacts(c, ud, diff){
  const b = DIFF[diff], inD = Math.round((b.integ || INTEG) * (1 - UD.integ * ud));
  const mnt = (CPROV[c] || []).some(p => TER[p] === 'm' || TER[p] === 'h'), isl = !(CPROV[c] || []).some(p => ADJ[p].some(q => P[q].c !== c && !SEA.has(ek(p, q))));
  const coast = (CPROV[c] || []).some(p => ADJ[p].some(q => SEA.has(ek(p, q))));   // zonder kust geen landingen
  return [   // [icoon, voluit, kort]
    ['fab', '+' + NF.format(UD.pp * ud * 0.6 * (b.mePp || 1)) + ' productie per dag', '+' + NF.format(UD.pp * ud * 0.6 * (b.mePp || 1)) + ' productie/dag'],
    ['leger', '+' + Math.round(UD.cap * ud * (b.meCap || 1)) + ' legerlimiet', '+' + Math.round(UD.cap * ud * (b.meCap || 1)) + ' legerlimiet'],
    ['schild', 'eigen land +' + Math.round(100 * UD.def * ud) + '% verdediging' + (mnt ? ', in bergen en heuvels nog eens +' + Math.round(100 * UD.hill * ud) + '%' : ''), 'thuis +' + Math.round(100 * UD.def * ud) + '% verdediging' + (mnt ? ' (bergen +' + Math.round(100 * UD.hill * ud) + '% extra)' : '')],
    coast && ['mar', 'landingen op jouw kust −' + Math.round(100 * UD.coast * ud) + '%' + (isl ? ' (je bent alleen over zee te bereiken)' : ''), 'landingen op jouw kust −' + Math.round(100 * UD.coast * ud) + '%'],
    ['tijd', 'veroverd land na ' + inD + ' dagen geïntegreerd', 'integratie in ' + inD + ' d'],
    ['agr', 'agressie bij de buren −' + Math.round(100 * UD.ae * ud) + '%', 'agressie −' + Math.round(100 * UD.ae * ud) + '%'],
    ['vrede', 'de eerste ' + Math.round(b.grace * (1 + UD.grace * ud)) + ' dagen verklaart geen AI-land je de oorlog', 'eerste ' + Math.round(b.grace * (1 + UD.grace * ud)) + ' d geen oorlogsverklaring van de AI']
  ].filter(Boolean);
}
// kansinschatting vóór de start: jouw kracht (met bonus) tegenover je zwakste en je sterkste buur
function chanceOf(c, diff){
  const b = DIFF[diff], near = new Set(), far = new Set();
  for(const p of CPROV[c]) for(const q of ADJ[p]){ const x = P[q].c; if(x === c) continue; (LONG.has(ek(p, q)) ? far : near).add(x); }
  for(const x of near) far.delete(x);
  const nb = near.size ? [...near] : [...far], sea = !near.size;
  const me = sIdx(c) * (1 + 0.9 * udBase(c)) * (b.mePp || 1) * Math.sqrt(b.meCbt || 1) / b.pp;
  if(!nb.length) return {k:1, lab:'Uitdagend', why:'Geen buren: je moet eerst overzee.'};
  nb.sort((x, y) => sIdx(x) - sIdx(y));
  const weak = nb[0], strong = nb[nb.length - 1];
  // een zwakke buur geeft een eerste prooi (telt tot een bepaalde hoogte), de sterkste buur bepaalt of je het overleeft
  const sc = Math.min(1.5, Math.log2(me / sIdx(weak))) + 0.75 * Math.log2(me / sIdx(strong)) - (sea ? 1 : 0);
  const k = sc >= 1 ? 0 : sc >= -0.5 ? 1 : sc >= -4.2 ? 2 : 3;
  const r = sIdx(strong) / sIdx(c);
  const why = (sea ? 'Alleen over zee te bereiken. ' : '') + (nb.length === 1 ? 'Je enige buur, ' + cname(strong) + ', is ' : 'Sterkste buur ' + cname(strong) + ' is ') + (r >= 1.5 ? NF.format(r) + '× zo sterk als jij' : r >= 0.8 ? 'ongeveer even sterk' : 'zwakker dan jij')
    + (nb.length > 1 ? '; zwakste buur: ' + cname(weak) : '') + '.';
  return {k, lab:['Makkelijk', 'Uitdagend', 'Zwaar', 'Bijna onmogelijk'][k], why, sc};
}

/* ================= speciale acties ================= */
function ready(c, k){ const n = nat(c), s = SPECIALS[k]; return n.cp >= s.cp && (n.cd[k] || 0) <= G.day && (k !== 'rocket' || n.ro > 0) && (k !== 'nuke' || n.nk > 0); }
function specStatus(c, k){
  const n = nat(c), s = SPECIALS[k];
  if((n.cd[k]||0) > G.day) return 'Nog ' + Math.ceil(n.cd[k] - G.day) + ' d';
  if(k === 'rocket' && n.ro < 1) return 'Bouw eerst een raket';
  if(k === 'nuke' && !(n.nk > 0)) return n.atom && n.atom.done ? 'Bouw eerst een kernbom' : 'Eerst het atoomproject';
  if((k === 'rocket' || k === 'sabot' || k === 'nuke') && !enemiesOf(c).length) return 'Niet in oorlog';
  if(k === 'nuke' && !(AT[c] || {}).bo) return 'Geen bommenwerper';
  if(n.cp < s.cp) return 'Te weinig bevelpunten';
  return '';
}
function validTarget(c, k, p){
  if(k === 'drop') return [...UI.sel].some(id => { const u = unitById(id); return u && canDrop(u, p); });
  const s = SPECIALS[k];
  if(k === 'bunker') return G.ctrl[p] === c && (G.forts[p]||0) < 3 && !inDmz(p);
  if(!atWar(c, G.ctrl[p])) return false;
  if(k === 'nuke') return nukeReach(c, p);   // een bommenwerper moet het doel kunnen halen
  return minDistOwned(c, p) <= s.km;
}
function doSpecial(c, k, p){
  const n = nat(c), s = SPECIALS[k];
  if(!ready(c,k)) return false;
  if(p && !validTarget(c, k, p)) return false;
  if(k === 'nuke') return p ? nukeOrder(c, p) : false;   // jij krijgt eerst een beslissingskaart met de gevolgen
  n.cp -= s.cp; n.cd[k] = G.day + s.cd;
  const vic = p ? G.ctrl[p] : null;
  let msg = '';
  if(k === 'rocket'){
    n.ro--; buildIdx();
    const ds = defendersAt(p); let lost = 0;
    for(const d of ds){ const h0 = d.hp; d.hp = Math.max(3, d.hp - 30); lost += h0 - d.hp; d.ent = 0; }
    G.fac[p] = Math.max(0, G.fac[p] - 0.3); G.dmg[p] = G.day + 45;
    fx(p, 'raket');
    msg = ds.length ? ds.length + ' divisie' + (ds.length === 1 ? '' : 's') + ' samen −' + Math.round(lost) + '% sterkte, ingraven weg, industrie 45 dagen half' : 'industrie 45 dagen half stil';
  } else if(k === 'sabot'){
    G.dmg[p] = G.day + 60; G.fac[p] = Math.max(0, G.fac[p] - 0.15); fx(p, 'bomb');
    msg = NF.format(facN(p)) + ' fabrieken 60 dagen half stil';
  } else if(k === 'blitz'){ n.blitz = G.day + 15; msg = 'al je divisies +35% aanval tot ' + fmtDate(G.day + 15); }
  else if(k === 'mobil'){ const a0 = armyCap(c); n.mobil = G.day + 180; msg = 'legerlimiet ' + a0 + ' → ' + armyCap(c) + ' tot ' + fmtDate(G.day + 180); }
  else if(k === 'bunker'){ G.forts[p] = (G.forts[p]||0) + 1; fx(p, 'bunker'); msg = 'niveau ' + G.forts[p] + ': verdediging +' + 20*G.forts[p] + '% (artillerie van de vijand breekt er doorheen)'; }
  if(c === G.player) toast(s.name + (p ? ' · ' + plek(p) : '') + ': ' + msg, 'good');
  else if(vic === G.player) toast(cname(c) + ': ' + s.name.toLowerCase() + ' op ' + plek(p), 'war');
  return true;
}
