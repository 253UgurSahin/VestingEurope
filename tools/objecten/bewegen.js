'use strict';
/* ================= Figuren in beweging ================= */
/* Dezelfde modellen als modellen.js, maar in alle richtingen: zo rijden, marcheren, varen, vliegen en vechten ze op de
   kaart. Richting 0 = naar rechts op het scherm, dan met de klok mee. Het resultaat is img/beweging.webp (en img/vloot.webp voor de
   oorlogsschepen van de stand Commandant), met dezelfde twee helften als img/objecten.webp: boven de vaste kleuren, onder de landkleur. */
const kaal = k => m => { O3KAAL = true; MOD[k](m, {}); O3KAAL = false; };
// [cel, beeldpunten per eenheid, voet x, voet y, aantal richtingen, model per houding, opties]. Zelfde maten in js/09c-beweging.js.
// Houdingen van een soldaat: 0-3 looppas, 4 staand en 5 knielend schieten, 6-8 op zijn gemak (geweer over de schouder, in de armen, met kijker)
const BEW = {
  tank:[112, 42, .5, .6, 16, [kaal('tank')]], kanon:[104, 42, .5, .6, 16, [kaal('art')]], aa:[104, 42, .5, .76, 16, [kaal('aa')]], truck:[96, 42, .5, .6, 16, [kaal('mot')]],
  boot:[96, 38, .5, .6, 16, [m => MOD.mar(m)]], kon:[112, 35, .5, .6, 16, [m => MOD.kon(m)]],
  fi:[96, 38, .5, .5, 16, [m => MOD.fi(m)], {noshadow:1, lift:0}], cas:[96, 36, .5, .5, 16, [m => MOD.cas(m)], {noshadow:1, lift:0}], bo:[104, 29, .5, .5, 16, [m => MOD.bo(m)], {noshadow:1, lift:0}],
  man:[64, 48, .5, .78, 8, [0, 1, 2, 3, 'st', 'kn', 'r1', 'r2', 'r3'].map(h => m => { m.push().at(h === 'st' || h === 'kn' ? -.12 : 0, 0, 0); MOD.mens(m, h); m.pop(); }), {ss:5}],
  scherm:[96, 36, .5, .5, 2, [m => MOD.para(m, {klein:.8})], {noshadow:1, lift:-1.2, yaw:[-.35, Math.PI + .35]}],
};
const VLOOT = { dd:[104, 35, .5, .58, 16, [m => MOD.dd(m)]], cr:[112, 33, .5, .6, 16, [m => MOD.cr(m)]], bb:[112, 30, .5, .63, 16, [m => MOD.bb(m)]], sub:[104, 34, .5, .56, 16, [m => MOD.sub(m)]] };
const bewYaw = (d, n) => { const t = d*2*Math.PI/n; return Math.atan2(-Math.sin(t)/Math.sin(O3.PITCH), Math.cos(t)); };
const BEWM = {};   // elk model één keer opbouwen: de hemelkoepel (o3koepel) geldt dan voor alle richtingen
function bewBeeld(T, k, d, f){
  const [S, sc, cx, cy, n, F, o = {}] = T[k]; let m = BEWM[k + f]; if(!m){ m = BEWM[k + f] = new O3Mesh(); F[f](m); }
  return o3render(m, {size:S, ss:o.ss || 4, scale:sc, cx, cy, yaw:o.yaw ? o.yaw[d] : bewYaw(d, n), line:.8, sh:.42, noshadow:o.noshadow, lift:o.lift || 0});
}
