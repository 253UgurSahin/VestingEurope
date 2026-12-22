'use strict';
/* ================= houdingen van een soldaat ================= */
/* Een soldaat bestaat uit dertien stijve delen (romp, hoofd, twee keer bovenarm, onderarm, bovenbeen, onderbeen en voet, en het geweer) die op
   de kaart als één lichaam bewegen. Hier staan de bewegingen: marcheren, gebukt rennen, staand, knielend en liggend schieten, een granaat
   gooien, vallen, en op zijn gemak staan. Een beweging is een rijtje standen; per stand staat hier waar de heup, de voeten, de handen en het
   geweer zijn, en de rest (knieën, ellebogen) volgt daaruit. De grafische kaart (09d-figuren.js) loopt vloeiend van stand naar stand.
   Maten: een soldaat is 1 hoog, kijkt naar +x, y is omhoog, z naar de kijker toe. Dezelfde maten als MOD.soldeel in tools/objecten/modellen.js. */
const HDL = {heup:.5, hz:.075, bb:.228, ob:.228, enkel:.045, sch:[0, .305, .125], ba:.152, oa:.162, hoofd:[.012, .395, 0], N:13};   // heuphoogte, halve heupbreedte, bovenbeen, onderbeen, enkel, schouder, bovenarm, onderarm, nek
const hdM = (r, t) => [r[0], r[1], r[2], t[0], r[3], r[4], r[5], t[1], r[6], r[7], r[8], t[2]];   // 3x3 en een plek → 3x4
const hdMul = (a, b) => [0, 1, 2].flatMap(i => [0, 1, 2].map(j => a[i*3]*b[j] + a[i*3+1]*b[3+j] + a[i*3+2]*b[6+j]));
const hdV = (r, v) => [r[0]*v[0] + r[1]*v[1] + r[2]*v[2], r[3]*v[0] + r[4]*v[1] + r[5]*v[2], r[6]*v[0] + r[7]*v[1] + r[8]*v[2]];
const hdX = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; }, hdY = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; }, hdZ = a => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
const hdPl = (a, b, f = 1) => [a[0] + b[0]*f, a[1] + b[1]*f, a[2] + b[2]*f], hdMin = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], hdL = a => Math.hypot(a[0], a[1], a[2]) || 1e-9, hdN = a => { const l = hdL(a); return [a[0]/l, a[1]/l, a[2]/l]; }, hdK = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]], hdI = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
// draaiing die de as -y langs d legt, met de voorkant (+x) zo veel mogelijk naar v
const hdLangs = (d, v) => { const y = hdN([-d[0], -d[1], -d[2]]); let z = hdK(v, y); if(hdL(z) < 1e-4) z = hdK([0, 0, 1], y); z = hdN(z); const x = hdK(y, z); return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]; };
// een arm of been van a naar c met twee botten: waar zit de knie (of elleboog)? p = de kant waar die naartoe wijst
function hdBuig(a, c, l1, l2, p){
  let d = hdMin(c, a), L = hdL(d); const max = (l1 + l2)*.998; if(L > max){ d = hdPl([0, 0, 0], d, max/L); c = hdPl(a, d); L = max; } const u = hdN(d), t = clampHD((l1*l1 - l2*l2 + L*L)/(2*L), -l1, l1), h = Math.sqrt(Math.max(0, l1*l1 - t*t));
  let w = hdPl(p, u, -hdI(p, u)); w = hdN(w); return [hdPl(hdPl(a, u, t), w, h), c];
}
const clampHD = (v, a, b) => Math.min(b, Math.max(a, v));
/* Eén stand → dertien 3x4-matrices. o = {heup:[x, y, z], bekken:[helling, draai, zij], romp:[...] (bovenop het bekken), hoofd:[...],
   voet:[[x, y, z, tenen], rechts en links], geweer:{p:[x, y, z], r:[draai, helling, rol]} (t.o.v. de romp, of los:true = t.o.v. de grond), hand:[plek op het geweer of vrij]} */
function hdStand(o){
  const uit = [], bek = hdMul(hdMul(hdY(o.bekken[1]), hdZ(-o.bekken[0])), hdX(o.bekken[2])), R = hdMul(hdMul(bek, hdY(o.romp[1])), hdMul(hdZ(-o.romp[0]), hdX(o.romp[2]))), H = o.heup, op = (v, r = R) => hdPl(H, hdV(r, v));
  uit[0] = hdM(R, H); const kop = hdMul(R, hdMul(hdY(o.hoofd[1]), hdZ(-o.hoofd[0]))); uit[1] = hdM(kop, op(HDL.hoofd));
  const G = o.geweer, gr = G.los ? hdMul(hdMul(hdY(G.r[0]), hdZ(G.r[1])), hdX(G.r[2] || 0)) : hdMul(R, hdMul(hdMul(hdY(G.r[0]), hdZ(G.r[1])), hdX(G.r[2] || 0))), gp = G.los ? G.p : op(G.p); uit[12] = hdM(gr, gp);
  for(const s of [0, 1]){   // 0 = rechts (z > 0), 1 = links
    const z = s ? -1 : 1, sch = op([HDL.sch[0], HDL.sch[1], HDL.sch[2]*z]), hw = o.hand && o.hand[s], hand = hw ? (hw.vrij ? op(hw.vrij) : hw.los ? hw.los : hdPl(gp, hdV(gr, hw.g))) : hdPl(gp, hdV(gr, s ? [.31, -.012, 0] : [.035, -.03, 0]));
    const el = hdV(R, (o.elleboog && o.elleboog[s]) || [-.35, -.8, .55*z]), [K, h2] = hdBuig(sch, hand, HDL.ba, HDL.oa, el); uit[2 + s] = hdM(hdLangs(hdMin(K, sch), hdV(R, [1, 0, 0])), sch); uit[4 + s] = hdM(hdLangs(hdMin(h2, K), hdV(R, [1, .2, 0])), K);
    const hp = hdPl(H, hdV(bek, [0, 0, HDL.hz*z])), vt = o.voet[s], enk = [vt[0], vt[1], vt[2]], knie = hdV(bek, (o.knie && o.knie[s]) || [1, .1, .12*z]), [Kn, e2] = hdBuig(hp, enk, HDL.bb, HDL.ob, knie), vr = hdV(bek, [1, 0, 0]);
    uit[6 + s] = hdM(hdLangs(hdMin(Kn, hp), vr), hp); uit[8 + s] = hdM(hdLangs(hdMin(e2, Kn), vr), Kn); uit[10 + s] = hdM(hdMul(hdY(o.bekken[1]*.4 + (vt[4] || 0)), hdZ(vt[3] || 0)), e2);
  }
  return uit;
}
/* ---- de bewegingen ---- */
const hdS = (a, b, t) => { t = clampHD((t - a)/(b - a), 0, 1); return t*t*(3 - 2*t); }, hdMix = (a, b, t) => a + (b - a)*t, HD2 = Math.PI*2;
// kromme door punten [[t, waarde], ...] die rondloopt (0..1): zo zijn de voetbanen gemaakt
function hdRond(L, t){
  t -= Math.floor(t); const n = L.length; let i = n - 1; for(let q = 0; q < n; q++) if(L[q][0] <= t) i = q; const P = j => { const k = ((j % n) + n) % n; return [L[k][0] + Math.floor(j/n), L[k][1]]; }, [t1, b] = P(i), [t2, c] = P(i + 1), [t0, a] = P(i - 1), [t3, d] = P(i + 2);
  if(t < t1) t += 1; const h = t2 - t1, u = (t - t1)/h, m1 = (c - a)/(t2 - t0)*h, m2 = (d - b)/(t3 - t1)*h, u2 = u*u, u3 = u2*u; return (2*u3 - 3*u2 + 1)*b + (u3 - 2*u2 + u)*m1 + (3*u2 - 2*u3)*c + (u3 - u2)*m2;
}
/* Lopen: t = 0..1 is één hele cyclus (twee stappen). De voet staat stil op de grond (en schuift dus gelijkmatig naar achter onder het lichaam),
   gaat achter omhoog, zwaait onder de heup door en landt op de hak. pas = lengte van een hele cyclus, vast = deel van de tijd op de grond. */
function hdLoop(t, {pas, vast, til, hiel, buk, heup, dein, wieg, zwaai, knie = 0}){
  const voet = (p, z) => { p -= Math.floor(p); const L = pas*vast/2; if(p < vast){ const f = p/vast; return [L*(1 - 2*f)*.98, HDL.enkel + (f > .72 ? (f - .72)/.28*.055*hiel : 0) + (f < .12 ? (1 - f/.12)*.012 : 0), z, f < .16 ? .32*(1 - f/.16)*hiel : f > .6 ? -.95*hdS(.6, 1, f)*hiel : 0]; }
    const f = (p - vast)/(1 - vast), x = -L*.98 + 2*L*.98*hdS(0, 1, f*.92 + .06*f*f + .02*f); return [x, HDL.enkel + .055*hiel*(1 - hdS(0, .5, f)) + til*Math.pow(Math.sin(Math.PI*Math.pow(f, .82)), 1.15), z, hdMix(-.95*hiel, .34*hiel, hdS(.05, .85, f))]; };
  const s = Math.sin(t*HD2), c2 = Math.cos(t*2*HD2 + .5), h = heup - dein*c2;
  return {h, s, voet:[voet(t, HDL.hz*.85), voet(t + .5, -HDL.hz*.85)], bekken:[buk*.45, -wieg*Math.cos(t*HD2), .035*s], romp:[buk*.55 + .02*c2, wieg*(1 + zwaai)*Math.cos(t*HD2), -.03*s]};
}
const HDB = {   // naam: [aantal standen, loopt rond, duur in ms (0 = volgt de afgelegde weg), stand bij t (0..1)]
  // op mars: rustige pas, geweer over de schouder
  mars:[16, 1, 0, t => { const q = hdLoop(t, {pas:.74, vast:.6, til:.07, hiel:.8, buk:.05, heup:.482, dein:.012, wieg:.1, zwaai:.5}); return {...q, heup:[0, q.h, 0], hoofd:[-.03, .02*q.s, 0], geweer:{p:[-.005, .245, .118], r:[-.12, 1.98 + .02*q.s, 0]}, hand:[{vrij:[.112, .2 + .008*q.s, .105]}, {vrij:[.02 + .13*Math.cos(t*HD2), .035 + .03*Math.abs(Math.cos(t*HD2)), -.165]}], elleboog:[[-.6, -.9, .25], [-1, -.25, -.25]]}; }],
  // gebukt rennen met het geweer voor de borst
  ren:[16, 1, 0, t => { const q = hdLoop(t, {pas:1.36, vast:.36, til:.2, hiel:1, buk:.5, heup:.452, dein:.024, wieg:.22, zwaai:.7}); return {...q, heup:[0, q.h, 0], hoofd:[-.42, -.06*q.s, 0], geweer:{p:[.09 + .02*q.s, .1 + .012*Math.cos(t*2*HD2), .12], r:[.95 + .05*q.s, .5 + .05*q.s, -.3]}}; }],
  // op zijn gemak: gewicht op één been, geweer in de armen, ademt en kijkt rond
  sta:[20, 1, 7000, t => { const a = Math.sin(t*HD2*2), k = hdRond([[0, 0], [.18, .55], [.38, .5], [.55, -.4], [.8, -.5], [.92, 0]], t); return {heup:[-.004, .489 + .002*a, .012], bekken:[0, .06, .03], romp:[.02 - .012*a, .1*k, -.03], hoofd:[.02, k*.8, 0], voet:[[.05, HDL.enkel, .085, 0, .15], [-.045, HDL.enkel, -.085, 0, -.3]], geweer:{p:[.105, .06, .125], r:[1.02, .78, -.2]}}; }],
  // op zijn gemak: geweer bij de voet
  rust:[20, 1, 8200, t => { const a = Math.sin(t*HD2*2), k = hdRond([[0, .3], [.25, .4], [.4, -.45], [.65, -.5], [.8, .1]], t); return {heup:[0, .489 + .002*a, -.012], bekken:[0, -.08, -.03], romp:[.03 - .012*a, .08*k, .03], hoofd:[.03, k, 0], voet:[[-.03, HDL.enkel, .09, 0, .3], [.045, HDL.enkel, -.08, 0, -.12]], geweer:{los:true, p:[.13, .165, .2], r:[0, 1.5, 0]}, hand:[{g:[.27, 0, 0]}, {vrij:[.045, .005 + .003*a, -.15]}], elleboog:[[-.4, -.6, .8], [-1, -.2, -.5]]}; }],
  // met een kijker
  kijk:[16, 1, 6000, t => { const a = Math.sin(t*HD2*2), k = hdRond([[0, -.35], [.4, .4], [.6, .35], [.9, -.35]], t); return {heup:[0, .488, 0], bekken:[0, k*.3, 0], romp:[.03 - .01*a, k*.5, 0], hoofd:[.02, k*.2, 0], voet:[[.04, HDL.enkel, .085, 0, .2], [-.04, HDL.enkel, -.085, 0, -.2]], geweer:{p:[-.12, .28, .06], r:[.1, 1.95, 0]}, hand:[{vrij:[.115, .425, .035]}, {vrij:[.115, .425, -.035]}], elleboog:[[-.1, -.7, .8], [-.1, -.7, -.8]]}; }],
  // staand schieten: de eerste stand is richten, daarna de terugslag. t = tijd sinds het schot
  schiet:[10, 0, 620, t => { const k = Math.exp(-t*7)*(t > 0 ? 1 : 0); return {heup:[-.012 - .012*k, .47, 0], bekken:[.06 - .05*k, -.55, 0], romp:[.08 - .12*k, -.05, 0], hoofd:[.08, .52, 0], voet:[[-.17, HDL.enkel, .1, 0, -.5], [.16, HDL.enkel, -.07, 0, .1]], geweer:{los:true, p:[.075 - .05*k, .812 + .012*k, .03], r:[0, .02 + .1*k, 0]}, elleboog:[[-.3, -.35, 1], [.2, -1, -.35]]}; }],
  // geknield schieten
  kniel:[10, 0, 620, t => { const k = Math.exp(-t*7)*(t > 0 ? 1 : 0); return {heup:[-.05 - .008*k, .292, 0], bekken:[.02 - .03*k, -.5, 0], romp:[.1 - .1*k, -.05, 0], hoofd:[.08, .48, 0], voet:[[-.27, .07, .075, -1.15, -.3], [.15, HDL.enkel, -.085, 0, .1]], knie:[[.6, -1, .1], [1, .5, -.15]], geweer:{los:true, p:[.04 - .045*k, .618 + .01*k, .03], r:[0, .02 + .08*k, 0]}, elleboog:[[-.3, -.4, 1], [.35, -1, -.2]]}; }],
  // liggend schieten
  lig:[10, 0, 620, t => { const k = Math.exp(-t*8)*(t > 0 ? 1 : 0); return {heup:[-.1 - .02*k, .085, 0], bekken:[1.5, 0, 0], romp:[-.24 - .03*k, 0, 0], hoofd:[-1.02, 0, 0], voet:[[-.54, .055, .16, -1.5, .5], [-.53, .055, -.13, -1.5, -.4]], knie:[[0, -1, .5], [0, -1, -.5]], geweer:{los:true, p:[.33 - .04*k, .185, .03], r:[0, .03 + .05*k, 0]}, elleboog:[[-.2, -1, .8], [.1, -1, -.7]]}; }],
  // van staan naar plat op de grond
  duik:[8, 0, 420, t => { const f = hdS(0, 1, t); return {heup:[hdMix(.02, -.1, f), hdMix(.44, .085, f*f*.4 + f*.6), 0], bekken:[hdMix(.35, 1.5, f), 0, 0], romp:[hdMix(.25, -.24, f), 0, 0], hoofd:[hdMix(-.3, -1.02, f), 0, 0], voet:[[hdMix(-.2, -.54, f), hdMix(HDL.enkel, .055, f), hdMix(.08, .16, f), hdMix(-.5, -1.5, f)], [hdMix(.16, -.53, hdS(.1, .8, t)), hdMix(HDL.enkel, .055, f), -.1, hdMix(0, -1.5, f)]], knie:[[1 - f, -1, .3], [1 - f, -1, -.3]], geweer:{los:true, p:[hdMix(.2, .33, f), hdMix(.55, .185, f), .06], r:[.3*(1 - f), hdMix(.35, .03, f), 0]}}; }],
  // een granaat: uithalen, gooien, nabewegen
  gooi:[14, 0, 1250, t => { const u = hdS(.05, .42, t)*(1 - hdS(.46, .62, t)), w = hdS(.46, .62, t), n = hdS(.7, 1, t); return {heup:[hdMix(-.03*u, .07, w)*(1 - n), .465 - .02*w*(1 - n), 0], bekken:[.05 - .12*u + .25*w*(1 - n), -.5 + .55*w - .1*n, 0], romp:[-.16*u + .28*w*(1 - n) + .04, -.5*u + .5*w*(1 - n), 0], hoofd:[.05, .45 - .4*w, 0], voet:[[-.2 + .06*w, HDL.enkel + .02*w, .09, -.6*w*(1 - n), -.4], [.17, HDL.enkel, -.08, 0, 0]], geweer:{p:[.12, .06, -.13], r:[-.35, .5, 0]}, hand:[{vrij:[hdMix(.08, -.17, u) + .24*w*(1 - .6*n), hdMix(.16, .47, u) + .17*w*(1 - n) - .02*n, hdMix(.17, .2, u)*(1 - .3*w)]}, {g:[.2, -.01, 0]}], elleboog:[[-.7, .1 + .5*u, .8], [-.3, -.8, -.5]]}; }],
  // geraakt: valt achterover (of opzij) en blijft liggen
  val:[16, 0, 900, t => { const f = Math.pow(hdS(0, .72, t), 1.6), v = hdS(.62, .8, t)*(1 - hdS(.8, 1, t))*.02; return {heup:[-.24*f, hdMix(.47, .075, f) + v, .03*f], bekken:[hdMix(.1, -1.42, f), .35*f, .1*f], romp:[hdMix(.12, -.1, f) - .3*Math.sin(Math.PI*f)*.5, .2*f, 0], hoofd:[hdMix(-.1, .1, f) + .5*Math.sin(Math.PI*f), .5*f, 0], voet:[[hdMix(-.08, .2, f), hdMix(HDL.enkel, .06, f) + .1*Math.sin(Math.PI*f), hdMix(.08, .17, f), hdMix(0, 1.1, f), .4], [hdMix(.12, .1, f), hdMix(HDL.enkel, .05, f) + .03*Math.sin(Math.PI*f), -.12, hdMix(0, .9, f), -.5]], knie:[[.4 + .4*f, 1, .5], [.6, 1, -.6]], geweer:{los:true, p:[hdMix(.12, .1, f), Math.max(.02, hdMix(.52, .02, f*f)), hdMix(.1, .34, f)], r:[hdMix(.2, 1.3, f), hdMix(.5, .02, f), 0]}, hand:[{los:[hdMix(.17, -.42, f), hdMix(.55, .05, f) + .12*Math.sin(Math.PI*f), hdMix(.1, .36, f)]}, {los:[hdMix(.25, -.5, f), hdMix(.6, .05, f) + .2*Math.sin(Math.PI*f), hdMix(-.05, -.32, f)]}], elleboog:[[-.2, -.5, 1], [-.2, -.5, -1]]}; }],
  // aan een parachute
  hang:[12, 1, 2600, t => { const s = Math.sin(t*HD2), c = Math.cos(t*HD2); return {heup:[0, .5, 0], bekken:[-.08 + .05*s, 0, .03*c], romp:[.05, .03*s, 0], hoofd:[.2, .1*c, 0], voet:[[.06 + .05*s, .07, .08, -.4], [-.03 - .05*s, .06, -.08, -.5]], geweer:{p:[-.1, .24, .1], r:[.1, 1.9, 0]}, hand:[{vrij:[.03, .5, .14]}, {vrij:[.03, .5, -.14]}], elleboog:[[.2, -.2, 1], [.2, -.2, -1]]}; }]
};
// alle standen achter elkaar in één blok: HDRY[naam] = [eerste rij, aantal, loopt rond, duur]. Wat rondloopt krijgt zijn eerste stand nog eens aan het eind: dan kan er altijd gemengd worden met de volgende rij
const HDRY = {}; let HDT = null;
function hdBlok(){
  if(HDT) return HDT; const rij = []; for(const k in HDB){ const [n, rond, ms, f] = HDB[k]; HDRY[k] = [rij.length, n, rond, ms]; for(let i = 0; i < n; i++) rij.push(hdStand(f(i/(rond ? n : n - 1)))); if(rond) rij.push(rij[rij.length - n]); }
  const d = new Float32Array(rij.length*HDL.N*12); rij.forEach((r, y) => r.forEach((m, b) => d.set(m, (y*HDL.N + b)*12))); return HDT = {d, rijen:rij.length};
}
// rij voor beweging k: rondlopend met fase f (1 = een hele cyclus), anders met t ms sinds het begin (blijft staan op de laatste stand)
const hdRij = (k, f) => { const [r, n, rond, ms] = HDRY[k]; return rond ? r + (f - Math.floor(f))*n : r + clampHD(f/ms, 0, 1)*(n - 1.001); };
if(typeof module !== 'undefined') module.exports = {HDL, HDB, HDRY, hdBlok, hdStand, hdRij};
