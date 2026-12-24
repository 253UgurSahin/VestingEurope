'use strict';
/* ================= druk op de speler =================
   Hoeveel landen tegen jou tegelijk mogen vechten, en rust na een oorlog. Zo is een tegenslag te herstellen.
     G.rust   tot deze dag valt niemand je aan (begint als je laatste oorlog voorbij is, vervalt als je zelf aanvalt)
     G.vecht  was je gisteren in oorlog?
     G.dreigN de dag waarop weer eens een buur een oorlog kan voorbereiden */
const DRUK_MAX = [1, 2, 3, 4], VIJAND_MAX = [2, 3, 4, 6], RUST_D = [150, 75, 45, 25], DREIG_D = [320, 170, 120, 80], DREIG_R = .55;   // per niveau: landen die uit zichzelf aanvallen, vijanden samen (ook helpers van wie jij aanvalt), dagen rust, dagen tussen twee dreigingen, en hoe sterk een dreigend land minstens moet zijn (deel van wat het normaal wil)
const vanZelf = () => { const me = G.player; return enemiesOf(me).filter(e => (G.aggr[wk(me, e)] || {}).a !== me); };   // vijanden die de oorlog zelf begonnen
const rustNog = () => Math.max(0, Math.ceil((G.rust || 0) - G.day));
const ruimte = () => rustNog() ? 0 : Math.max(0, Math.min(DRUK_MAX[G.diff] - vanZelf().length, VIJAND_MAX[G.diff] - enemiesOf(G.player).length));   // hoeveel landen kunnen er nu nog bij?
// mag land a een oorlog tegen jou beginnen of eraan meedoen? Wie iemand helpt die jij zelf aanviel mag vaker, maar ook niet onbeperkt
function magMij(a, voor){ const me = G.player; return voor && voor !== 'coal' && (G.aggr[wk(me, voor)] || {}).a === me ? enemiesOf(me).length < VIJAND_MAX[G.diff] : ruimte() > 0; }
const sterkst = l => l.slice().sort((a, b) => aiKr(b) - aiKr(a));
// elke dag: begint de rust, of zijn het er te veel (een ouder spel)? Dan haakt de zwakste aanvaller af en geeft terug wat hij van jou bezet
function drukDag(){
  const me = G.player, ens = enemiesOf(me); if(!alive(me)) return;
  if(!ens.length && G.vecht){
    G.rust = G.day + RUST_D[G.diff]; for(const x of Object.keys(G.aiJust || {})) aiPlanWeg(x);
    const b = bondTegen(me); if(b){ b.go = null; delete b.boos; b.rust = Math.max(b.rust || 0, G.rust); }
    toast('Peace: ' + RUST_D[G.diff] + ' days nobody attacks you. If you attack, that ends', 'good', 'rust');
  }
  G.vecht = ens.length > 0; dreigDag();
  if(G.day % 5 || ens.length <= VIJAND_MAX[G.diff] && vanZelf().length <= DRUK_MAX[G.diff]) return;
  const x = sterkst(vanZelf().filter(e => !nat(e).sur && !(G.cards || []).some(c => c.e === e))).pop(); if(!x) return;
  settle(x, me, [], occBy(me, x)); buildIdx(); toast(cname(x) + ' withdraws and no longer fights you', 'good', 'weg' + x);
}
// af en toe bereidt één buur een oorlog tegen je voor, ook als jij niemand kwaad doet. Je ziet het een maand van tevoren; word je in die maand sterk genoeg, dan ziet hij ervan af
function dreigDag(){
  const me = G.player, d = G.day, wacht = () => DREIG_D[G.diff] + Math.floor(Math.random()*60); if(G.dreigN == null) G.dreigN = Math.max(d + 40, D().grace) + Math.floor(Math.random()*40);
  if(d < G.dreigN || d % 5) return; const D2 = dreiging(); if(!ruimte() || D2.go != null || D2.los.length){ G.dreigN = d + 20; return; }
  let best = null, bs = 0; for(const x of neighbors(me)){ if(!alive(x) || atWar(x, me) || G.truce && truceLeft(x, me) > 0 || dipNoAttack(x, me) || bondVan(x) || enemiesOf(x).length > 1 || nat(x).sur) continue; const k = aiKans(x, me), s = k.r/k.eis*(aiKar(x) === 'v' ? .8 : 1); if(s > bs){ bs = s; best = x; } }
  if(!best || bs < DREIG_R){ G.dreigN = d + 30; return; }
  G.dreigN = d + wacht(); nat(best).plan = {x:me, go:d + 30, vast:1}; G.aiJust[best] = d + 30; toast(cname(best) + ' is justifying a war against you (30 days)', 'war', 'just' + best);
}
// jij vraagt al je vijanden om vrede zonder winst of verlies. Wie zich sterk voelt weigert
function vraagVrede(){
  const ja = [], nee = []; for(const e of enemiesOf(G.player).slice()){ const T = dealTerms(e, 'white'); if(T && applyTerms(T)) ja.push(e); else nee.push(e); }
  toast(ja.length ? 'Peace with ' + bondNm(ja) + (nee.length ? '. ' + bondNm(nee) + (nee.length > 1 ? ' refuse' : ' refuses') : '') : 'Nobody wants peace now. After ' + WHITE_MIN + ' days of war they will talk, if you are not losing', ja.length ? 'good' : 'war', 'vraag');
  return ja.length > 0;
}
