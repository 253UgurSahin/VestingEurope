'use strict';
/* ================= 3D-objecten: de modellen ================= */
/* Alles is opgebouwd uit blokken, cilinders en doorsneden (zie O3Mesh in teken.js). Voorkant = naar rechts (+x). Een voertuig is
   ongeveer 2 breed. 'lak' en 'stof' krijgen in het spel de kleur van het land; de rest heeft een vaste kleur.
   Iets veranderd? Draai daarna: node tools/objecten/maak.js */
o3mat('lak', null, {c:1, s:.2, g:20}); o3mat('lakd', null, {c:.5, s:.12, g:14}); o3mat('lakl', null, {c:1.5, s:.2, g:20}); o3mat('stof', null, {c:.86, s:.02}); o3mat('stofd', null, {c:.5, s:.02}); o3mat('vlag', null, {c:1.12, s:.05, g:8, e:.06});
o3mat('voet', '#3B3C2F', {s:.05}); o3mat('gras', '#93A04E', {s:.01}); o3mat('zand', '#C6AE75', {s:.01});
o3mat('rups', '#33312C', {s:.12, g:10}); o3mat('wiel', '#6A675C', {s:.2, g:16}); o3mat('band', '#262523', {s:.08}); o3mat('staal', '#7C8288', {s:.5, g:26}); o3mat('loop', '#565B60', {s:.55, g:30}); o3mat('zwart', '#26272A', {s:.15});
o3mat('hout', '#8A5F38', {s:.05}); o3mat('leer', '#4A3322', {s:.1}); o3mat('zeil', '#9C916A', {s:.02}); o3mat('zeild', '#776E4E', {s:.02}); o3mat('huid', '#E0AE85', {s:.08}); o3mat('touw', '#CFC39B', {s:.02});
o3mat('glas', '#7FB4D0', {s:1.1, g:40}); o3mat('prop', '#D8DCDC', {a:.2, s:.3, g:6}); o3mat('schuim', '#F2F8FA', {a:.55, s:0}); o3mat('geel', '#E2B23A', {s:.2}); o3mat('wit', '#EDE9DC', {s:.1}); o3mat('rood', '#B8402F', {s:.12}); o3mat('licht', '#FFE9A8', {s:.2, e:.55});
o3mat('beton', '#A9A698', {s:.04}); o3mat('betond', '#7C796D', {s:.03}); o3mat('steen', '#A35B43', {s:.04}); o3mat('steend', '#7E4434', {s:.03}); o3mat('muur', '#E9DFC6', {s:.05}); o3mat('muurd', '#CDBF9F', {s:.04}); o3mat('pan', '#BC5B3C', {s:.07}); o3mat('pand', '#8F4530', {s:.05}); o3mat('leisteen', '#5E6A74', {s:.14}); o3mat('koper', '#69A08A', {s:.3, g:18}); o3mat('raam', '#33465A', {s:.7, g:30}); o3mat('goud', '#E3B345', {s:.8, g:24}); o3mat('boom', '#4F6B37', {s:.02}); o3mat('water', '#3E6A7C', {s:.5, g:20}); o3mat('dek', '#A08558', {s:.05}); o3mat('scheeps', '#8B959C', {s:.22, g:18}); o3mat('scheepsd', '#59636B', {s:.2, g:16}); o3mat('onder', '#7A3027', {s:.1}); o3mat('asfalt', '#5B5C58', {s:.04}); o3mat('rook', '#C9C6BD', {a:.42, s:0});

const O3PI = Math.PI;
// ring van punten voor een romp: superellips, half hoog b, half breed c, op plaats x
const o3ring = (x, y, b, c, n = 12, e = 1) => Array.from({length:n}, (_, i) => { const t = 2*O3PI*i/n, q = Math.cos(t), s = Math.sin(t), f = v => Math.sign(v)*Math.pow(Math.abs(v), e); return [x, y + b*f(s), c*f(q)]; });
// wiel met velg, aan de kant s (+1 voor, -1 achter)
const o3wiel = (m, x, y, z, r, w, s) => m.grp(x, y, z, m => { m.lathe([[0, 0], [r, 0], [r, w*.75], [r*.86, w], [r*.6, w]], 16, 'band'); m.lathe([[r*.62, w*.96], [r*.5, w*.8], [r*.2, w*.86], [r*.18, w*1.06], [0, w*1.08]], 12, 'wiel'); }, 0, 0, s*O3PI/2);
// voetje onder een miniatuur: rand in de landkleur, bovenop aarde en gras
const o3voet = (m, r = 1.06, top = 'gras', sz = 1) => { m.push().sc(1, 1, sz); m.lathe([[0, 0], [r, 0], [r + .02, .03], [r, .1], [r - .05, .13], [r - .1, .13]], 36, 'lak'); m.lathe([[r - .1, .125], [r - .14, .1], [0, .1]], 36, top); m.pop(); };

const MOD = {
  // soldaat: o.k = houding (geweer schuin, vlag, parachutist), kijkt naar +x
  soldaat(m, o = {}){
    const cl = o.stof || 'stof', dk = 'stofd';
    for(const s of [-1, 1]){ const f = o.loop ? s*.13 : 0; m.rod([f, .1, s*.095], [0, .46, s*.085], .078, dk, 8, .09); m.box(f - .08, f + .14, 0, .12, s*.095 - .07, s*.095 + .07, 'leer', .03); }
    m.grp(0, .4, 0, m => { m.sc(.82, 1, 1.05); m.lathe([[.17, -.03], [.215, .02], [.19, .14], [.18, .2], [.215, .36], [.19, .46], [.09, .53], [0, .54]], 14, cl, true); m.lathe([[.195, .12], [.21, .13], [.21, .18], [.195, .19]], 14, 'leer'); });
    m.box(-.34, -.15, .52, .86, -.15, .15, 'zeil', .04); m.rod([-.24, .89, -.17], [-.24, .89, .17], .055, 'zeild', 8);
    m.grp(.03, 1.02, 0, m => m.sph(.125, 'huid', 12)); m.rod([.13, 1.0, 0], [.17, .985, 0], .028, 'huid', 6);
    m.grp(.015, 1.05, 0, m => { if(o.baret){ m.sc(1.05, .7, 1); m.lathe([[.14, 0], [.17, .04], [.16, .1], [.08, .14], [0, .145]], 14, o.baret, true); } else m.lathe([[.2, -.045], [.19, -.02], [.155, .02], [.145, .09], [.09, .16], [0, .185]], 16, 'lakd', true); });
    if(o.k === 'vlag'){
      m.rod([0, .84, .17], [.2, .7, .16], .06, cl, 8, .05); m.rod([0, .84, -.17], [.2, .62, -.08], .06, cl, 8, .05); m.grp(.22, .69, .12, m => m.sph(.055, 'huid', 8));
      m.rod([.22, .1, .1], [.22, 2.02, .1], .026, 'hout', 7); m.grp(.22, 2.05, .1, m => m.sph(.05, 'goud', 8));
      const w = [0, .16, .34, .52, .7], zf = [0, .06, .02, -.06, -.02], y = [0, .02, .05, .03, .06];
      for(let i = 0; i < 4; i++) for(const [a, b, c] of [[1.96, 1.48, 'vlag']]) m.quad([.22 - w[i], b - y[i], .1 + zf[i]], [.22 - w[i+1], b - y[i+1], .1 + zf[i+1]], [.22 - w[i+1], a - y[i+1], .1 + zf[i+1]], [.22 - w[i], a - y[i], .1 + zf[i]], c, [zf[i] - (zf[i-1] ?? 0), 0, .3], [zf[i+1] - zf[i], 0, .3], [zf[i+1] - zf[i], 0, .3], [zf[i] - (zf[i-1] ?? 0), 0, .3]);
    } else {
      m.rod([0, .84, .18], [.13, .64, .21], .06, cl, 8, .052); m.rod([.13, .64, .21], [.27, .7, .08], .05, cl, 8, .045); m.rod([0, .84, -.18], [.18, .72, -.16], .06, cl, 8, .05); m.rod([.18, .72, -.16], [.3, .82, -.02], .05, cl, 8, .045);
      m.grp(.28, .7, .07, m => m.sph(.05, 'huid', 8)); m.grp(.31, .83, -.03, m => m.sph(.05, 'huid', 8));
      m.rod([.19, .5, .2], [.3, .8, .0], .034, 'hout', 7, .026); m.rod([.3, .8, .0], [.42, 1.12, -.2], .017, 'loop', 6);
    }
  },
  inf(m){   // twee grote soldaten, de achterste draagt het vaandel: op ware grootte (40 beeldpunten) nog goed te zien
    o3voet(m, .98); m.grp(.3, .1, .2, m => { m.push().sc(1.52); MOD.soldaat(m, {loop:1}); m.pop(); }, -.5); m.grp(-.4, .1, -.12, m => { m.push().sc(1.42); MOD.soldaat(m, {k:'vlag'}); m.pop(); }, -.45);
  },
  tank(m){
    o3voet(m, 1.16, 'gras', .86); m.push().at(-.06, .1, 0);
    for(const s of [-1, 1]) m.grp(0, 0, s*.45, m => {
      m.ext([[-.92, .06], [.72, .06], [1.0, .24], [1.02, .4], [.86, .52], [-.86, .52], [-1.04, .4], [-1.04, .2]], -.15, .15, 'rups', .03);
      for(let i = 0; i < 5; i++) o3wiel(m, -.7 + i*.34, .2, s*.1, .155, .09, s);
      for(let i = 0; i < 15; i++) m.box(-.88 + i*.125, -.82 + i*.125, .5, .55, -.15, .15, 'rups', .01);
    });
    m.ext([[-.96, .24], [-1.0, .56], [.72, .56], [1.0, .42], [.9, .2]], -.31, .31, 'lakd', .03);
    m.ext([[-1.02, .54], [-.98, .74], [.46, .76], [.98, .5], [.94, .46]], -.6, .6, 'lak', .035);
    m.box(-.95, -.62, .72, .8, -.42, .42, 'lakd', .02); for(let i = 0; i < 4; i++) m.box(-.92 + i*.08, -.88 + i*.08, .79, .82, -.36, .36, 'zwart', .005);
    m.grp(-.06, .74, 0, m => {
      m.push().sc(1.08, 1, .92); m.lathe([[.4, 0], [.46, .03], [.485, .12], [.43, .31], [.36, .37], [0, .39]], 22, 'lak'); m.pop();
      m.box(-.62, -.4, .08, .3, -.26, .26, 'lakd', .04);
      m.grp(.44, .19, 0, m => m.cyl(.15, .34, 'lakd', 14), 0, 0, O3PI/2); m.push().at(0, 0, -.17); m.pop();
      m.box(.36, .56, .08, .3, -.17, .17, 'lakd', .05);
      m.rod([.5, .2, 0], [1.24, .26, 0], .052, 'lak', 12, .045); m.rod([1.18, .255, 0], [1.4, .273, 0], .078, 'loop', 12, .07);
      m.grp(-.12, .37, .15, m => { m.cyl(.145, .07, 'lakd', 14); m.grp(0, .07, 0, m => m.cyl(.1, .025, 'lak', 12)); }); m.grp(-.05, .38, -.17, m => m.cyl(.1, .04, 'lakd', 12));
      m.rod([-.1, .5, .15], [.24, .53, .2], .022, 'loop', 6); m.box(-.16, -.04, .46, .54, .11, .19, 'loop', .01);
      m.rod([-.36, .32, -.28], [-.42, .86, -.32], .012, 'zwart', 5, .006);
    });
    m.rod([-.98, .66, -.45], [-.98, .66, .45], .09, 'zeil', 10); m.box(-.3, .02, .75, .84, .42, .56, 'hout', .015); m.box(.7, .8, .6, .7, .4, .5, 'geel', .03); m.box(.7, .8, .6, .7, -.5, -.4, 'geel', .03);
    m.pop();
  },
  mot(m){
    o3voet(m, 1.16, 'zand', .82); m.push().at(-.04, .1, 0);
    m.box(-1.0, .95, .27, .36, -.3, .3, 'lakd', .02);
    for(const s of [-1, 1]) for(const x of [-.72, -.36, .66]) o3wiel(m, x, .2, s*.3, .2, .14, s);
    m.box(-1.02, .1, .4, .66, -.45, .45, 'lak', .03);   // laadbak
    const b = 9, rg = x => Array.from({length:b}, (_, i) => { const t = O3PI*i/(b - 1); return [x, .64 + .5*Math.pow(Math.sin(t), .7), .44*Math.sign(Math.cos(t))*Math.pow(Math.abs(Math.cos(t)), .55)]; });
    m.loft([-1.0, -.74, -.72, -.46, -.44, -.18, -.16, .08].map(rg), i => i % 2 ? 'zeild' : 'zeil', {open:1, cap:'zeild'});
    m.box(.12, .52, .38, .98, -.4, .4, 'lak', .06); m.box(.16, .5, .96, 1.06, -.38, .38, 'lakd', .04);   // cabine
    m.quad([.535, .66, .34], [.535, .66, -.34], [.51, .92, -.31], [.51, .92, .31], 'glas'); m.quad([.2, .66, .415], [.46, .66, .415], [.46, .9, .405], [.2, .9, .405], 'glas');
    m.box(.5, .96, .36, .66, -.29, .29, 'lak', .07); for(let i = 0; i < 5; i++) m.box(.95, .975, .42, .6, -.2 + i*.09, -.16 + i*.09, 'zwart', .004);
    for(const s of [-1, 1]){ m.ext([[.4, .36], [.46, .46], [.62, .5], [.8, .46], [.9, .34], [.8, .34], [.66, .42], [.52, .36]], s > 0 ? .3 : -.46, s > 0 ? .46 : -.3, 'lakd', .015); m.grp(.95, .56, s*.34, m => m.sph(.06, 'licht', 10)); }
    m.box(.93, 1.02, .27, .35, -.42, .42, 'staal', .02); m.pop();
  },
  art(m){
    o3voet(m, 1.12, 'zand', .9); m.push().at(-.12, .1, 0);
    for(const s of [-1, 1]){ o3wiel(m, .08, .3, s*.36, .3, .13, s); m.rod([.05, .32, s*.14], [-1.02, .06, s*.42], .055, 'lakd', 8, .045); m.box(-1.1, -.96, 0, .16, s*.42 - .07, s*.42 + .07, 'staal', .02); }
    m.rod([.08, .3, -.38], [.08, .3, .38], .06, 'staal', 10); m.box(-.14, .24, .3, .5, -.16, .16, 'lakd', .03);
    m.quad([.3, .24, .46], [.3, .24, -.46], [.18, .82, -.42], [.18, .82, .42], 'lak'); m.ext([[-.46, 0], [.46, 0], [.42, .56], [.2, .62], [-.2, .62], [-.42, .56]].map(p => [p[0], p[1]]), -.02, .02, 'lak', .01);
    m.grp(.24, .24, 0, m => m.ext([[-.46, 0], [.46, 0], [.43, .5], [.24, .62], [-.24, .62], [-.43, .5]], -.025, .025, 'lak', .012), O3PI/2, 0, -.18);
    m.rod([-.36, .42, 0], [1.42, .98, 0], .068, 'loop', 14, .05); m.rod([1.32, .95, 0], [1.5, 1.005, 0], .078, 'loop', 12); m.rod([-.2, .56, 0], [.78, .87, 0], .05, 'lakd', 10); m.rod([-.44, .39, 0], [-.24, .455, 0], .11, 'staal', 12);
    m.pop();
    m.grp(-.66, .1, .5, m => { m.push().sc(.72); MOD.soldaat(m, {loop:1}); m.pop(); }, -.3); m.grp(-.42, .1, -.62, m => { m.box(-.18, .18, 0, .2, -.12, .12, 'hout', .02); m.box(-.14, .16, .2, .36, -.1, .12, 'hout', .02); }, .3);
  },
  aa(m){
    o3voet(m, 1.1, 'zand', .92); m.push().at(-.05, .1, 0);
    m.box(-.8, .8, .04, .14, -.09, .09, 'lakd', .02); m.box(-.09, .09, .04, .14, -.72, .72, 'lakd', .02); for(const [x, z] of [[.8, 0], [-.8, 0], [0, .7], [0, -.7]]) m.grp(x, 0, z, m => m.cyl(.12, .06, 'staal', 10));
    m.cyl(.24, .34, 'lak', 16, .16); m.grp(0, .34, 0, m => m.cyl(.2, .1, 'lakd', 16));
    m.grp(0, .5, 0, m => { m.box(-.2, .14, -.08, .26, -.24, -.14, 'lak', .03); m.box(-.2, .14, -.08, .26, .14, .24, 'lak', .03);
      for(const s of [-1, 1]) m.grp(0, .12, s*.075, m => { m.rod([-.34, 0, 0], [.34, 0, 0], .07, 'staal', 10); m.rod([.3, 0, 0], [1.24, 0, 0], .042, 'loop', 10, .034); m.lathe && m.rod([1.18, 0, 0], [1.36, 0, 0], .06, 'loop', 10, .075); m.box(-.16, .06, .06, .22, -.045, .045, 'zwart', .02); }, 0, .95);
      m.grp(.26, .02, 0, m => m.ext([[-.44, -.16], [.44, -.16], [.44, .24], [.3, .4], [.16, .4], [.12, .16], [-.12, .16], [-.16, .4], [-.3, .4], [-.44, .24]], -.02, .02, 'lak', .012), O3PI/2, 0, -.25);
      m.box(-.5, -.36, -.12, -.06, .1, .28, 'leer', .02); m.rod([-.4, -.1, .19], [-.2, -.05, .19], .025, 'staal', 6); });
    m.pop(); m.grp(-.62, .1, .5, m => { m.push().sc(.68); MOD.soldaat(m, {}); m.pop(); }, .1); m.grp(.62, .1, -.5, m => m.box(-.16, .16, 0, .18, -.1, .1, 'hout', .02), .5);
  },
  mar(m){   // landingsboot met open klep, soldaten aan boord
    m.push().at(0, .02, 0);
    const pl = [[-1.05, .42], [.55, .46], [1.0, .4], [1.0, -.4], [.55, -.46], [-1.05, -.42]];
    m.push().at(0, .02, 0).rx(-O3PI/2); m.ext(pl, 0, .16, 'dek', .01, 'lakd'); m.pop();
    for(const s of [-1, 1]) m.loft([[[-1.08, .04, s*.38], [-1.08, .62, s*.47], [-1.08, .62, s*.4], [-1.0, .1, s*.34]], [[0, .03, s*.4], [0, .58, s*.5], [0, .58, s*.43], [0, .1, s*.37]], [[.7, .06, s*.4], [.7, .64, s*.48], [.7, .64, s*.41], [.7, .1, s*.36]], [[1.0, .1, s*.36], [1.0, .7, s*.42], [1.0, .7, s*.36], [1.0, .14, s*.33]]], 'lak', {flat:1});
    m.box(-1.1, -1.0, .04, .66, -.46, .46, 'lak', .03); m.box(-1.0, -.62, .1, .5, -.36, .36, 'lakd', .03); m.box(-.95, -.68, .5, .86, .06, .34, 'lakd', .03); m.quad([-.67, .62, .32], [-.67, .62, .08], [-.68, .8, .08], [-.68, .8, .32], 'glas');
    m.grp(1.02, .1, 0, m => { m.box(0, .05, 0, .72, -.4, .4, 'lakl', .02); for(let i = 0; i < 4; i++) m.box(-.03, .0, .1 + i*.16, .15 + i*.16, -.34, .34, 'lakd', .008); }, 0, -.92);   // klep half open
    for(const [x, z] of [[.55, .18], [.55, -.18], [.18, .18], [.18, -.18], [-.18, .18], [-.18, -.18]]) m.grp(x, .1, z, m => { m.push().sc(.62); MOD.soldaat(m, {}); m.pop(); });
    m.rod([-1.05, .6, -.42], [-1.05, 1.5, -.42], .02, 'staal', 6); m.quad([-1.05, 1.16, -.42], [-1.45, 1.13, -.38], [-1.45, 1.43, -.38], [-1.05, 1.47, -.42], 'vlag');
    m.pop(); o3schuim(m, 1.25, .62);
  },
  para(m){   // parachutist onder zijn scherm
    o3voet(m, .92); m.grp(.02, .16, 0, m => { MOD.soldaat(m, {}); }, -.15);
    m.grp(0, 1.86, 0, m => { const G = 16; m.push().sc(1.12, .82, 1.12);
      for(let g = 0; g < G; g++){ const t0 = 2*O3PI*g/G, t1 = 2*O3PI*(g+1)/G, mt = g % 2 ? 'wit' : 'vlag', K = 6; for(let i = 0; i < K; i++){ const a0 = -.12 + (O3PI/2 + .12)*i/K, a1 = -.12 + (O3PI/2 + .12)*(i+1)/K, P = (a, t) => [Math.cos(a)*Math.cos(t)*.86, Math.sin(a)*.86, Math.cos(a)*Math.sin(t)*.86], NN = (a, t) => { const p = P(a, t), w = Math.cos((t - t0)/(t1 - t0)*O3PI)*.35*Math.cos(a); return [p[0] + Math.sin(t)*w, p[1], p[2] - Math.cos(t)*w]; };
        m.quad(P(a0, t0), P(a0, t1), P(a1, t1), P(a1, t0), mt, NN(a0, t0), NN(a0, t1), NN(a1, t1), NN(a1, t0)); } }
      m.pop(); });
    for(let g = 0; g < 8; g++){ const t = 2*O3PI*(g + .5)/8; m.rod([0, 1.06, (g % 2 ? .1 : -.1)], [Math.cos(t)*.93, 1.8, Math.sin(t)*.93], .009, 'touw', 4); }
  },
  /* ---- vliegtuigen: rond het nulpunt, de tekenaar tilt ze op (lift) ---- */
  vlucht(m, o){
    m.loft(o.romp.map(r => o3ring(r[0], r[1], r[2], r[3], 14)), i => i < (o.neus || 0) ? 'lakd' : 'lak');
    const wing = (pts, th, mt = 'lak') => { const f = (x0, x1, z, y, t) => { const c = x1 - x0; return [[x1, y, z], [x1 - c*.12, y + t*.8, z], [x1 - c*.35, y + t, z], [x0 + c*.3, y + t*.5, z], [x0, y, z], [x0 + c*.3, y - t*.25, z], [x1 - c*.35, y - t*.4, z], [x1 - c*.12, y - t*.4, z]]; };
      for(const s of [-1, 1]) m.loft(pts.map(p => f(p[0], p[1], s*p[2], p[3], th*(p[4] || 1))), mt); };
    wing(o.vleugel, o.dik || .07); wing(o.staart, .035); 
    for(const v of o.vin) m.ext(v.p, v.z - .022, v.z + .022, 'lak', .012);
    // rondel in wit en landkleur op de vleugels
    for(const s of [-1, 1]){ const r = o.rond, y = r[3]; m.grp(r[0], y, s*r[1], m => { m.lathe([[r[2], 0], [r[2], .012], [0, .012]], 18, 'wit'); m.lathe([[r[2]*.58, .012], [r[2]*.58, .02], [0, .02]], 16, 'vlag'); }, 0, 0, s*(o.dih || 0)); }
    for(const e of o.motor){ m.grp(e[0], e[1], e[2], m => { m.lathe([[0, 0], [e[3]*1.0, 0], [e[3], e[4]*.8], [e[3]*.86, e[4]], [0, e[4]]], 14, e[5] || 'lakd', false); }, 0, -O3PI/2); 
      m.grp(e[0] + e[4] + .05, e[1], e[2], m => { m.lathe([[0, 0], [e[6], 0], [e[6], .008], [0, .008]], 22, 'prop'); m.lathe([[e[3]*.42, -.05], [e[3]*.36, .06], [0, .15]], 10, o.spin || 'geel', true); m.box(-e[6]*.96, e[6]*.96, 0, .02, -.03, .03, 'zwart', .004); }, 0, -O3PI/2, .5); }
  },
  fi(m){
    MOD.vlucht(m, {romp:[[-1.12, .1, .03, .03], [-.9, .09, .09, .07], [-.45, .06, .17, .13], [0, .04, .23, .17], [.4, .02, .22, .18], [.72, 0, .19, .17], [.9, 0, .16, .15]], vleugel:[[-.2, .5, 0, -.08], [-.16, .48, .5, -.05], [-.08, .4, .95, .0], [.06, .28, 1.24, .04, .5]], staart:[[-1.12, -.78, 0, .1], [-1.08, -.84, .42, .11, .6]], vin:[{z:0, p:[[-1.18, .1], [-.74, .14], [-.94, .48], [-1.14, .5]]}], rond:[.14, .82, .15, .06], dih:-.08, motor:[[.88, 0, 0, .15, .06, 'lakd', .44]]});
    m.grp(-.02, .2, 0, m => { m.push().sc(1.9, 1, .9); m.sph(.15, 'glas', 14); m.pop(); m.box(-.02, .0, .02, .155, -.13, .13, 'lak', .005); }); for(const s of [-1, 1]) m.rod([.4, -.02, s*.42], [.62, -.02, s*.42], .02, 'loop', 6);
  },
  cas(m){   // duikbommenwerper: geknikte vleugel, vast landingsgestel, bom eronder
    MOD.vlucht(m, {romp:[[-1.16, .1, .03, .03], [-.9, .1, .1, .08], [-.4, .08, .2, .15], [.05, .06, .25, .18], [.5, .02, .23, .18], [.86, 0, .19, .17]], neus:0, vleugel:[[-.22, .5, 0, -.08], [-.2, .48, .4, -.2], [-.12, .44, .8, -.08], [-.04, .36, 1.3, .1, .6]], dik:.08, staart:[[-1.16, -.82, 0, .14], [-1.14, -.86, .5, .14, .6]], vin:[{z:0, p:[[-1.2, .1], [-.8, .16], [-.92, .5], [-1.2, .52]]}], rond:[.16, .98, .14, .07], dih:-.32, motor:[[.84, 0, 0, .16, .07, 'geel', .46]], spin:'rood'});
    m.grp(-.12, .22, 0, m => { m.push().sc(2.6, 1, .9); m.sph(.15, 'glas', 14); m.pop(); for(const x of [-.2, 0, .18]) m.box(x - .012, x + .012, .0, .15, -.135, .135, 'lakd', .004); });
    for(const s of [-1, 1]){ m.rod([.28, -.2, s*.42], [.32, -.46, s*.42], .06, 'lakd', 8, .075); m.grp(.32, -.52, s*.42 - .04, m => m.cyl(.1, .08, 'band', 12), 0, 0, O3PI/2); }
    m.loft([[-.2, .02], [-.08, .07], [.12, .09], [.26, .07], [.36, .01]].map(([x, r]) => o3ring(x, -.32, r, r, 8)), 'zwart');
  },
  bo(m){   // zware bommenwerper met vier motoren
    MOD.vlucht(m, {romp:[[-1.42, .14, .04, .04], [-1.1, .12, .11, .1], [-.6, .07, .17, .15], [0, .04, .2, .17], [.6, .02, .2, .17], [.95, 0, .17, .15], [1.12, -.02, .09, .08]], vleugel:[[-.22, .5, 0, .0], [-.2, .46, .5, .03], [-.12, .36, 1.05, .07], [.0, .22, 1.62, .12, .5]], dik:.09, staart:[[-1.44, -1.06, 0, .16], [-1.42, -1.12, .56, .17, .6]], vin:[{z:.56, p:[[-1.5, .02], [-1.1, .04], [-1.16, .42], [-1.46, .42]]}, {z:-.56, p:[[-1.5, .02], [-1.1, .04], [-1.16, .42], [-1.46, .42]]}], rond:[.08, 1.26, .14, .14], dih:-.07, motor:[[.36, .03, .46, .1, .28, 'lakd', .3], [.36, .03, -.46, .1, .28, 'lakd', .3], [.28, .07, .92, .1, .26, 'lakd', .3], [.28, .07, -.92, .1, .26, 'lakd', .3]]});
    m.grp(.72, .17, 0, m => { m.push().sc(1.8, .8, .9); m.sph(.12, 'glas', 12); m.pop(); }); m.grp(1.05, -.02, 0, m => m.sph(.105, 'glas', 12)); m.grp(-.1, .22, 0, m => { m.sph(.11, 'glas', 12); m.rod([0, .04, .03], [-.24, .1, .03], .016, 'loop', 5); m.rod([0, .04, -.03], [-.24, .1, -.03], .016, 'loop', 5); }); m.grp(-1.42, .15, 0, m => m.sph(.08, 'glas', 10));
  },
  /* ---- schepen ---- */
  romp(m, L, B, H, o = {}){   // romp met spitse boeg; L halve lengte, B halve breedte, H hoogte van het dek
    const xs = [-1, -.94, -.7, -.3, .2, .6, .84, .96, 1], w = [.62, .8, .96, 1, 1, .8, .48, .2, .02], up = [.04, .02, 0, 0, 0, .04, .1, .16, .2];
    const ring = (i, y, f) => [xs[i]*L*(y > 0 ? 1 : .97), y > 0 ? H + up[i]*H*1.6 : y, w[i]*B*f];
    const R = xs.map((_, i) => { const t = ring(i, 1, 1), k = ring(i, -.02, .8); return [[t[0], t[1], t[2]], [t[0], t[1], -t[2]], [k[0], k[1], -k[2]], [k[0], k[1], k[2]]]; });
    m.loft(R, (i, j) => j === 0 ? 'dek' : (o.m || 'scheeps'), {flat:1});
    for(const s of [-1, 1]) for(let i = 0; i < xs.length - 1; i++){ const a = ring(i, 1, 1), b = ring(i+1, 1, 1); m.quad([a[0], a[1]*.62, s*a[2]*.93], [b[0], b[1]*.62, s*b[2]*.93], [b[0], b[1]*.8, s*b[2]*.975], [a[0], a[1]*.8, s*a[2]*.975], 'lak'); }   // band in de landkleur
    o3schuim(m, L*1.06, B*1.4);
  },
  toren3(m, x, y, s, n, r){ m.grp(x, y, 0, m => { m.push().sc(s); m.cyl(.17, .05, 'scheepsd', 14); m.ext([[-.17, .05], [.1, .05], [.19, .1], [.12, .21], [-.17, .21]], -.15, .15, 'scheeps', .025); for(let i = 0; i < n; i++){ const z = (i - (n - 1)/2)*.1; m.rod([.1, .14, z], [.56, .19, z], .024, 'loop', 7, .019); } m.pop(); }, r); },
  schoor(m, x, y, h, r){ m.grp(x, y, 0, m => { m.push().sc(1.25, 1, .85); m.cyl(r, h, 'scheeps', 14, r*.92); m.grp(0, h*.82, 0, m => m.cyl(r*1.02, h*.19, 'zwart', 14, r*.98)); m.pop(); }, 0, .1); },
  mast(m, x, y, h){ m.rod([x, y, 0], [x, y + h, 0], .02, 'scheepsd', 6, .012); m.rod([x, y + h*.7, -.16], [x, y + h*.7, .16], .012, 'scheepsd', 5); },
  dd(m){ MOD.romp(m, 1.28, .22, .2); MOD.toren3(m, .78, .25, .72, 1, 0); MOD.toren3(m, -.98, .21, .72, 1, O3PI); m.box(.3, .62, .2, .36, -.15, .15, 'scheeps', .025); m.box(.36, .56, .36, .5, -.12, .12, 'scheeps', .025); m.quad([.565, .4, .1], [.565, .4, -.1], [.565, .47, -.1], [.565, .47, .1], 'raam'); m.box(-.5, .26, .2, .27, -.13, .13, 'scheepsd', .02); MOD.schoor(m, .1, .26, .3, .09); MOD.schoor(m, -.3, .26, .28, .09); MOD.mast(m, .32, .36, .62); m.box(-.78, -.56, .2, .3, -.09, .09, 'scheepsd', .02); m.rod([-1.22, .22, 0], [-1.22, .56, 0], .012, 'staal', 5); m.quad([-1.22, .38, 0], [-1.46, .37, .03], [-1.46, .54, .03], [-1.22, .55, 0], 'vlag'); },
  cr(m){ MOD.romp(m, 1.42, .28, .24); MOD.toren3(m, 1.0, .31, .8, 2, 0); MOD.toren3(m, .7, .36, .8, 2, 0); m.box(.58, .82, .24, .36, -.14, .14, 'scheepsd', .02); MOD.toren3(m, -1.02, .25, .8, 2, O3PI); m.box(-.62, .5, .24, .36, -.2, .2, 'scheeps', .03); m.box(.16, .5, .36, .56, -.16, .16, 'scheeps', .03); m.box(.22, .44, .56, .7, -.12, .12, 'scheeps', .025); m.quad([.445, .6, .1], [.445, .6, -.1], [.445, .67, -.1], [.445, .67, .1], 'raam'); MOD.schoor(m, .0, .36, .36, .11); MOD.schoor(m, -.4, .36, .34, .11); MOD.mast(m, .18, .56, .66); MOD.mast(m, -.62, .36, .56); for(const s of [-1, 1]) m.box(-.3, -.06, .36, .44, s*.17 - .05, s*.17 + .05, 'wit', .02); m.rod([-1.36, .26, 0], [-1.36, .62, 0], .012, 'staal', 5); m.quad([-1.36, .42, 0], [-1.62, .41, .03], [-1.62, .6, .03], [-1.36, .61, 0], 'vlag'); },
  bb(m){ MOD.romp(m, 1.56, .4, .27); MOD.toren3(m, 1.0, .34, 1.12, 3, 0); m.box(.46, .82, .27, .42, -.18, .18, 'scheepsd', .02); MOD.toren3(m, .62, .42, 1.12, 3, 0); MOD.toren3(m, -1.02, .28, 1.12, 3, O3PI); m.box(-.62, .4, .27, .42, -.3, .3, 'scheeps', .03); m.box(.04, .4, .42, .68, -.2, .2, 'scheeps', .035); m.box(.1, .36, .68, .92, -.15, .15, 'scheeps', .03); m.box(.14, .32, .92, 1.06, -.11, .11, 'scheeps', .025); m.box(.1, .36, 1.06, 1.1, -.19, .19, 'scheepsd', .015); m.quad([.365, .74, .12], [.365, .74, -.12], [.365, .83, -.12], [.365, .83, .12], 'raam'); MOD.schoor(m, -.22, .42, .46, .15); MOD.mast(m, .2, 1.08, .5); MOD.mast(m, -.52, .42, .76); for(const s of [-1, 1]) for(const x of [-.46, -.2, .06]) m.grp(x, .42, s*.24, m => { m.box(-.07, .07, 0, .1, -.05, .05, 'scheepsd', .015); m.rod([.04, .06, 0], [.2, .1, s*.06], .012, 'loop', 5); }, -s*.6); m.rod([-1.5, .3, 0], [-1.5, .72, 0], .014, 'staal', 5); m.quad([-1.5, .5, 0], [-1.8, .49, .03], [-1.8, .71, .03], [-1.5, .72, 0], 'vlag'); },
  sub(m){ m.loft([[-1.4, .02], [-1.1, .09], [-.5, .15], [.3, .16], [.95, .12], [1.36, .03]].map(([x, r]) => o3ring(x, .03, r*.9, r*1.25, 12)), 'scheepsd'); m.box(-1.0, 1.05, .14, .19, -.09, .09, 'dek', .02); m.push().at(-.02, .17, 0).sc(1.7, 1, .8); m.cyl(.16, .3, 'scheeps', 16, .14); m.pop(); m.push().at(-.02, .38, 0).sc(1.72, 1, .82); m.cyl(.155, .05, 'lak', 16, .15); m.pop(); m.rod([-.06, .44, 0], [-.06, .86, 0], .016, 'staal', 6); m.rod([.06, .44, 0], [.06, .72, 0], .012, 'staal', 6); m.box(.4, .54, .18, .26, -.06, .06, 'scheeps', .015); m.rod([.5, .25, 0], [.82, .3, 0], .02, 'loop', 6); m.quad([-.26, .5, 0], [-.52, .49, .03], [-.52, .66, .03], [-.26, .67, 0], 'vlag'); m.rod([-.26, .42, 0], [-.26, .7, 0], .01, 'staal', 5); o3schuim(m, 1.5, .34); },
  kon(m){   // transportschip: zo varen divisies over zee
    MOD.romp(m, 1.34, .34, .3); for(const x of [-.98, .52, .86]) m.box(x - .13, x + .13, .3, .36, -.2, .2, 'hout', .012); m.box(-.42, .06, .3, .52, -.26, .26, 'wit', .025); m.box(-.36, 0, .52, .7, -.22, .22, 'wit', .025); m.box(-.32, -.04, .7, .73, -.25, .25, 'scheepsd', .01);
    for(const y of [.36, .56]) for(let i = 0; i < 4; i++) m.box(-.36 + i*.1, -.31 + i*.1, y, y + .07, y > .5 ? .216 : .256, y > .5 ? .224 : .264, 'raam', .001);
    m.grp(-.2, .72, 0, m => { m.push().sc(1.2, 1, .9); m.cyl(.1, .34, 'lak', 14, .092); m.grp(0, .26, 0, m => m.cyl(.103, .09, 'zwart', 14, .098)); m.pop(); }, 0, .08);
    for(const [x, d] of [[.69, 1], [-.72, -1]]){ m.rod([x, .3, 0], [x, 1.12, 0], .024, 'geel', 7, .014); m.rod([x, .5, 0], [x + d*.3, .92, .08], .014, 'geel', 5); m.rod([x, .5, 0], [x - d*.3, .92, -.08], .014, 'geel', 5); }
    for(const x of [.3, .4]) m.box(x - .035, x + .035, .3, .4, -.24, -.12, 'zeil', .01); m.rod([-1.28, .32, 0], [-1.28, .7, 0], .014, 'staal', 5); m.quad([-1.28, .48, 0], [-1.56, .47, .03], [-1.56, .69, .03], [-1.28, .7, 0], 'vlag');
  },
  /* ---- gebouwen ---- */
  huis(m, x, z, w, d, h, r = 0, dak = 'pan', muur = 'muur'){ m.grp(x, 0, z, m => { m.box(-w, w, 0, h, -d, d, muur, .012); const o = .03, t = h + d*.95; m.ext([[-d - o, h - .01], [d + o, h - .01], [0, t]].map(p => [p[0], p[1]]), -w - o, w + o, dak, .012, dak); }, r + O3PI/2 - O3PI/2); 
    m.grp(x, 0, z, m => { for(let i = 0; i < Math.max(1, Math.round(w/.09)); i++){ const q = -w + (i + .5)*2*w/Math.max(1, Math.round(w/.09)); m.box(q - .028, q + .028, h*.42, h*.78, d, d + .008, 'raam', .002); } }, r); },
  dakhuis(m, x, z, w, d, h, r, dak = 'pan', muur = 'muur'){ m.grp(x, 0, z, m => { m.box(-w, w, 0, h, -d, d, muur, .01); const t = h + d*.9, o = .035;
      m.quad([-w - o, h - .02, d + o], [w + o, h - .02, d + o], [w + o, t, 0], [-w - o, t, 0], dak); m.quad([w + o, h - .02, -d - o], [-w - o, h - .02, -d - o], [-w - o, t, 0], [w + o, t, 0], dak); for(const s of [-1, 1]) m.tri([s*w, h, d], [s*w, h, -d], [s*w, t - .03, 0], muur);
      m.quad([-w - o, h - .045, d + o], [w + o, h - .045, d + o], [w + o, h - .02, d + o], [-w - o, h - .02, d + o], 'pand');
      const n = Math.max(1, Math.round(w/.085)); for(let i = 0; i < n; i++){ const q = -w + (i + .5)*2*w/n; m.box(q - .026, q + .026, h*.4, h*.76, d, d + .008, 'raam', .002); } m.box(w*.4, w*.4 + .05, t - .1, t + .06, -.05, 0, 'steend', .008); }, r); },
  boom(m, x, z, s = 1){ m.grp(x, 0, z, m => { m.push().sc(s); m.rod([0, 0, 0], [0, .16, 0], .025, 'hout', 5); m.grp(0, .24, 0, m => m.sph(.12, 'boom', 9)); m.grp(.05, .33, .02, m => m.sph(.08, 'boom', 8)); m.pop(); }); },
  stad(m){   // stadje: kerk en huizen
    m.grp(-.06, 0, -.22, m => { m.box(-.11, .11, 0, .72, -.11, .11, 'muurd', .015); m.lathe([[.17, .7], [.05, .98], [0, 1.24]], 4, 'leisteen'); m.rod([0, 1.2, 0], [0, 1.36, 0], .012, 'goud', 5); m.box(-.035, .035, .44, .58, .11, .12, 'raam', .003); });
    MOD.dakhuis(m, .24, -.2, .26, .13, .3, 0, 'leisteen', 'muurd');
    MOD.dakhuis(m, -.56, -.06, .17, .12, .2, .35); MOD.dakhuis(m, -.36, .34, .18, .12, .2, -.1, 'pan', 'muur'); MOD.dakhuis(m, .1, .3, .15, .11, .22, .15, 'pand', 'muur'); MOD.dakhuis(m, .5, .2, .17, .12, .2, -.35); MOD.dakhuis(m, .66, -.18, .13, .11, .18, .5, 'pand'); MOD.dakhuis(m, -.36, -.42, .15, .1, .19, 0, 'pand');
    MOD.boom(m, -.72, .3, .9); MOD.boom(m, .3, .56, .8); MOD.boom(m, .82, .12, .8); MOD.boom(m, .46, -.5, .9);
  },
  blok(m, x, z, w, d, h, mt = 'muur', n = 4){ m.grp(x, 0, z, m => { m.box(-w, w, 0, h, -d, d, mt, .012); m.box(-w - .015, w + .015, h - .02, h + .03, -d - .015, d + .015, 'muurd', .008); const c = Math.max(2, Math.round(w/.055)), e = Math.max(2, Math.round(d/.055)); for(let j = 0; j < n; j++){ const y = h*(j + .3)/n; for(let i = 0; i < c; i++){ const q = -w + (i + .5)*2*w/c; m.quad([q - .022, y, d + .003], [q + .022, y, d + .003], [q + .022, y + h*.42/n, d + .003], [q - .022, y + h*.42/n, d + .003], (i*7 + j*3) % 9 === 0 ? 'licht' : 'raam'); } for(let i = 0; i < e; i++){ const q = -d + (i + .5)*2*d/e; m.quad([w + .003, y, q + .022], [w + .003, y, q - .022], [w + .003, y + h*.42/n, q - .022], [w + .003, y + h*.42/n, q + .022], 'raam'); m.quad([-w - .003, y, q - .022], [-w - .003, y, q + .022], [-w - .003, y + h*.42/n, q + .022], [-w - .003, y + h*.42/n, q - .022], 'raam'); } } }); },
  grootstad(m){   // grote stad: woonblokken en een hoge toren
    MOD.blok(m, -.12, -.3, .17, .16, .92, 'muurd', 7); m.grp(-.12, .92, -.3, m => { m.box(-.1, .1, 0, .26, -.1, .1, 'muurd', .015); m.lathe([[.1, .26], [.05, .4], [.012, .44], [.008, .78], [0, .79]], 4, 'koper'); });
    MOD.blok(m, .34, -.26, .17, .14, .54, 'steen', 4); MOD.blok(m, -.56, -.16, .16, .15, .46, 'muur', 3); MOD.blok(m, .08, .16, .2, .13, .36, 'steen', 3); MOD.blok(m, .52, .16, .15, .13, .4, 'muurd', 3); MOD.dakhuis(m, -.34, .3, .19, .12, .24, .1); MOD.dakhuis(m, .28, .5, .16, .1, .2, -.1, 'pand'); MOD.dakhuis(m, -.7, .2, .12, .1, .2, .4, 'pand'); MOD.dakhuis(m, -.04, .54, .13, .1, .18, .1);
    MOD.boom(m, .7, .42, .9); MOD.boom(m, -.56, .5, .9); MOD.boom(m, .78, -.12, .9);
  },
  hoofdstad(m){   // regeringsgebouw met koepel en vlag, huizen eromheen
    m.box(-.5, .5, 0, .06, -.32, .34, 'betond', .015); m.box(-.44, .44, .06, .38, -.24, .2, 'muur', .015); m.box(-.47, .47, .37, .42, -.27, .23, 'muurd', .012);
    for(let i = 0; i < 8; i++) m.grp(-.2 + i*.4/7, .06, .28, m => m.cyl(.018, .3, 'wit', 8)); m.box(-.24, .24, .36, .41, .18, .32, 'wit', .01); m.ext([[-.25, .41], [.25, .41], [0, .53]], .2, .32, 'muurd', .01);
    for(let i = 0; i < 4; i++) for(const s of [-1, 1]) m.box(s*(.29 + i*.04) - .012, s*(.29 + i*.04) + .012, .14, .3, .2, .206, 'raam', .001);
    m.grp(0, .42, -.03, m => { m.cyl(.2, .14, 'muur', 20); for(let i = 0; i < 12; i++){ const t = 2*O3PI*i/12; m.grp(Math.cos(t)*.205, .01, Math.sin(t)*.205, m => m.cyl(.014, .12, 'wit', 5)); } m.grp(0, .14, 0, m => { m.cyl(.225, .025, 'muurd', 20); m.lathe([[.2, .02], [.195, .1], [.16, .2], [.09, .27], [.03, .295], [.03, .37], [0, .38]], 22, 'koper', true); m.rod([0, .36, 0], [0, .8, 0], .012, 'staal', 5); m.quad([0, .56, 0], [.28, .55, .03], [.28, .74, .03], [0, .77, 0], 'vlag'); }); });
    MOD.dakhuis(m, -.72, .12, .14, .11, .22, .4); MOD.dakhuis(m, .74, .06, .14, .11, .22, -.5, 'pand'); MOD.dakhuis(m, -.6, .5, .15, .1, .2, .1, 'pand'); MOD.dakhuis(m, .58, .5, .15, .1, .2, -.1); MOD.blok(m, -.66, -.36, .13, .12, .4, 'steen', 3); MOD.blok(m, .66, -.36, .13, .12, .46, 'muurd', 4); MOD.boom(m, -.26, .52, .8); MOD.boom(m, .26, .52, .8); MOD.boom(m, 0, .62, .7);
  },
  fabriek(m){
    m.box(-.62, .34, 0, .34, -.3, .3, 'steen', .015); for(let i = 0; i < 4; i++) m.grp(-.62 + i*.24, .33, 0, m => { m.ext([[0, 0], [.24, 0], [.24, .02], [.02, .2], [0, .2]], -.31, .31, 'leisteen', .008); m.quad([-.002, .03, .28], [-.002, .03, -.28], [-.002, .17, -.28], [-.002, .17, .28], 'glas'); });
    for(let i = 0; i < 5; i++) m.box(-.56 + i*.18, -.44 + i*.18, .1, .24, .3, .306, 'raam', .002); m.box(.16, .3, 0, .22, .3, .31, 'hout', .004);
    m.box(.36, .7, 0, .5, -.26, .1, 'steend', .015); for(let i = 0; i < 3; i++) for(let j = 0; j < 2; j++) m.box(.41 + i*.1, .47 + i*.1, .12 + j*.2, .24 + j*.2, .1, .106, 'raam', .002);
    for(const [x, z, h] of [[.46, -.4, 1.18], [.7, -.38, 1.0]]) m.grp(x, 0, z, m => { m.cyl(.085, h, 'steen', 14, .058); m.grp(0, h*.84, 0, m => m.cyl(.066, .06, 'wit', 14, .064)); m.grp(0, h - .04, 0, m => m.cyl(.075, .05, 'steend', 14)); });
    for(const [x, y, z, r] of [[.42, 1.28, -.42, .09], [.33, 1.4, -.43, .13], [.2, 1.55, -.45, .17], [.66, 1.09, -.4, .08], [.57, 1.2, -.42, .11]]) m.grp(x, y, z, m => m.sph(r, 'rook', 12));
    m.grp(-.4, 0, .46, m => { m.cyl(.11, .22, 'staal', 14); m.grp(.26, 0, 0, m => m.cyl(.11, .22, 'staal', 14)); }); m.box(.36, .62, 0, .1, .26, .44, 'hout', .01); m.box(.42, .56, .1, .2, .28, .42, 'hout', .01);
  },
  bunker(m, lv = 1){   // betonnen kazemat; met hogere niveaus groter, met zandzakken en een tweede post
    const post = (m, s) => { m.push().sc(s); const n = 8, f = (r, y) => Array.from({length:n}, (_, i) => { const t = 2*O3PI*(i + .5)/n; return [r*Math.cos(t), y, r*Math.sin(t)]; });
      m.loft([f(.62, 0), f(.5, .34)], 'beton', {flat:1}); m.loft([f(.58, .34), f(.56, .46), f(.44, .54)], 'betond', {flat:1, cap:'beton'}); m.box(.2, .56, .18, .28, -.18, .18, 'zwart', .01); m.rod([.46, .23, 0], [.92, .25, 0], .04, 'loop', 8);
      m.box(-.14, .14, .18, .27, .3, .52, 'zwart', .01); m.rod([0, .22, .46], [.02, .22, .72], .025, 'loop', 6); m.grp(-.1, .52, -.08, m => m.cyl(.13, .09, 'staal', 12)); m.pop(); };
    m.lathe([[.0, .0], [.98, 0], [.86, .07], [.6, .1], [0, .1]], 22, 'gras'); m.grp(0, .05, 0, m => post(m, lv > 1 ? 1.08 : .96));
    if(lv > 1) m.grp(-.62, .04, .34, m => post(m, .56), -.3);
    const N = lv > 2 ? 15 : 9, r0 = .9; for(let i = 0; i < N; i++){ const t = -.5 + i*(lv > 2 ? .19 : .21); m.grp(Math.cos(t)*r0, .06, Math.sin(t)*r0, m => { m.push().sc(1, .7, 1.5); m.sph(.09, 'zeil', 8); m.pop(); }, -t); if(i % 2 && lv > 1) m.grp(Math.cos(t)*r0, .16, Math.sin(t)*r0, m => { m.push().sc(1, .7, 1.5); m.sph(.08, 'zeil', 8); m.pop(); }, -t); }
    m.rod([-.18, .5, -.1], [-.18, 1.12, -.1], .016, 'staal', 5); m.quad([-.18, .84, -.1], [-.5, .83, -.07], [-.5, 1.07, -.07], [-.18, 1.1, -.1], 'vlag');
  },
  haven(m){   // kade met kraan en loods
    m.box(-.8, .6, 0, .12, -.3, .22, 'beton', .02); m.box(.0, .16, 0, .1, .2, .74, 'dek', .01); for(const z of [.36, .54, .7]) m.rod([.02, 0, z], [.02, .16, z], .025, 'hout', 6);
    m.grp(-.42, .12, -.08, m => { m.box(-.3, .3, 0, .24, -.16, .16, 'steen', .012); m.quad([-.33, .23, .19], [.33, .23, .19], [.33, .38, 0], [-.33, .38, 0], 'leisteen'); m.quad([.33, .23, -.19], [-.33, .23, -.19], [-.33, .38, 0], [.33, .38, 0], 'leisteen'); for(const s of [-1, 1]) m.tri([s*.3, .23, .16], [s*.3, .23, -.16], [s*.3, .37, 0], 'steen'); m.box(-.1, .1, 0, .18, .16, .17, 'hout', .004); });
    m.grp(.3, .12, .02, m => { for(const [x, z] of [[-.1, -.1], [.1, -.1], [-.1, .1], [.1, .1]]) m.rod([x, 0, z], [x*.7, .42, z*.7], .018, 'staal', 5); m.box(-.12, .12, .42, .56, -.1, .1, 'geel', .02); m.rod([.04, .56, 0], [.56, 1.16, .16], .022, 'geel', 6); m.rod([-.08, .56, 0], [.1, .9, 0], .014, 'staal', 5); m.rod([.1, .9, 0], [.56, 1.16, .16], .008, 'staal', 4); m.rod([.56, 1.16, .16], [.56, .62, .16], .008, 'zwart', 4); m.box(.48, .64, .48, .62, .08, .24, 'hout', .01); });
    m.box(-.08, .06, .12, .22, -.24, -.1, 'hout', .01); m.box(-.7, -.58, .12, .2, .06, .18, 'hout', .01);
    m.push().at(.62, .02, .52); m.push().sc(.42); MOD.romp(m, .9, .3, .26); m.box(-.5, -.1, .26, .56, -.18, .18, 'wit', .02); m.grp(-.3, .56, 0, m => m.cyl(.09, .26, 'rood', 10)); m.pop(); m.pop();
  },
  vliegveld(m){
    m.push().rx(-O3PI/2); m.ext([[-1.0, -.62], [1.0, -.62], [1.0, .5], [-1.0, .5]], 0, .03, 'gras', .01); m.pop(); m.box(-.95, .95, .03, .05, .12, .44, 'asfalt', .006); for(let i = 0; i < 7; i++) m.box(-.82 + i*.27, -.68 + i*.27, .05, .055, .265, .295, 'wit', .001);
    for(const x of [-.5, .1]) m.grp(x, .03, -.3, m => { const n = 9, f = z => Array.from({length:n}, (_, i) => { const t = O3PI*i/(n - 1); return [.24*Math.cos(t), .27*Math.sin(t), z]; }); m.loft([f(-.2), f(.2)], 'zeil', {open:1, cap:'muurd'}); m.box(-.15, .15, 0, .17, .2, .21, 'zwart', .003); });
    m.grp(.62, .03, -.28, m => { m.box(-.09, .09, 0, .42, -.09, .09, 'muur', .012); m.box(-.14, .14, .42, .56, -.14, .14, 'glas', .015); m.box(-.15, .15, .56, .6, -.15, .15, 'steend', .01); m.rod([0, .6, 0], [0, .86, 0], .01, 'staal', 5); m.quad([0, .72, 0], [-.2, .71, .02], [-.2, .84, .02], [0, .85, 0], 'vlag'); });
    m.grp(-.2, .16, .28, m => { m.push().sc(.24); MOD.fi(m); m.pop(); }, .1);
  },
  doel(m){   // vlag op een doelwit: hier gaat de aanval naartoe
    m.lathe([[0, 0], [.98, 0], [.98, .05], [.74, .05]], 36, 'wit'); m.lathe([[.76, .05], [.74, .07], [.5, .07]], 36, 'vlag'); m.lathe([[.52, .07], [.5, .09], [.26, .09]], 36, 'wit'); m.lathe([[.28, .09], [.26, .11], [0, .11]], 30, 'vlag');
    m.rod([0, .1, 0], [0, 2.0, 0], .045, 'hout', 10); m.grp(0, 2.04, 0, m => m.sph(.085, 'goud', 12));
    const w = [0, .24, .5, .78, 1.06], z = [0, .1, .04, -.1, -.03], y = [0, .03, .08, .05, .1], N = i => [(z[Math.min(4, i+1)] - z[Math.max(0, i-1)]), 0, .5];
    for(let i = 0; i < 4; i++) m.quad([w[i], 1.2 - y[i], z[i]], [w[i+1], 1.2 - y[i+1], z[i+1]], [w[i+1], 1.92 - y[i+1], z[i+1]], [w[i], 1.92 - y[i], z[i]], 'vlag', ...[i, i+1, i+1, i].map(q => [-N(q)[0], 0, N(q)[2]]));
  },
  alarm(m){   // uitroepteken: hier komt een aanval
    m.lathe([[0, 0], [.7, 0], [.72, .05], [.66, .14], [.5, .16], [0, .16]], 30, 'zwart'); m.lathe([[.5, .16], [.48, .2], [0, .2]], 30, 'rood');
    m.grp(0, .46, 0, m => m.sph(.24, 'rood', 18)); m.grp(0, .82, 0, m => m.lathe([[0, 0], [.13, .0], [.17, .05], [.29, .92], [.27, 1.02], [.16, 1.09], [0, 1.11]], 20, 'rood', true));
  },
  egels(m){   // versperring: stalen kruisen met prikkeldraad
    for(const [x, z, s, r] of [[-.62, .1, .5, .2], [.02, -.08, .56, .7], [.66, .12, .5, 1.2]]) m.grp(x, s*.56, z, m => { for(const [a, b, c] of [[1, 1, .2], [-1, 1, .35], [.15, 1, -1]]){ const l = Math.hypot(a, b, c), q = v => v/l*s; m.rod([-q(a), -q(b), -q(c)], [q(a), q(b), q(c)], .065, 'loop', 4); } }, r);
    for(let i = 0; i < 40; i++){ const t = i/40, u = (i + 1)/40, f = t => [-1.05 + 2.1*t, .2 + .16*Math.sin(t*O3PI*16), .46 + .16*Math.cos(t*O3PI*16)]; m.rod(f(t), f(u), .016, 'staal', 4); }
    for(const x of [-1.0, 0, 1.0]) m.rod([x, 0, .46], [x, .46, .46], .03, 'hout', 5);
  },
  loopgraaf(m){   // ingegraven: zandzakken met een mitrailleur
    m.lathe([[0, 0], [1.02, 0], [.94, .05], [0, .05]], 26, 'zand');
    const zak = (r, y, a, k = 'zeil') => m.grp(Math.cos(a)*r, y, Math.sin(a)*r, m => { m.push().sc(1, .62, 1.7); m.sph(.13, k, 9); m.pop(); }, -a);
    for(let i = 0; i < 11; i++) zak(.8, .1, -.85 + i*.31, i % 3 ? 'zeil' : 'zeild'); for(let i = 0; i < 10; i++) zak(.79, .25, -.7 + i*.31, i % 2 ? 'zeil' : 'zeild'); for(let i = 0; i < 4; i++) zak(.78, .39, -.55 + i*.31);
    m.rod([.36, .3, .0], [1.08, .44, .0], .045, 'loop', 9); m.box(.2, .5, .24, .4, -.07, .07, 'zwart', .02); m.rod([.5, .3, 0], [.62, .06, .16], .02, 'staal', 5); m.rod([.5, .3, 0], [.62, .06, -.16], .02, 'staal', 5);
    for(const [x, z] of [[.02, .06], [-.28, .42]]) m.grp(x, -.26, z, m => { m.push().sc(.9); MOD.soldaat(m, {}); m.pop(); }, -.2);
  },
  raket(m){   // raket op zijn lanceertafel
    m.lathe([[0, 0], [.74, 0], [.74, .05], [.66, .08], [0, .08]], 26, 'beton'); for(let i = 0; i < 4; i++){ const t = i*O3PI/2 + .4, c = Math.cos(t), s = Math.sin(t); m.rod([c*.3, .08, s*.3], [c*.15, .3, s*.15], .03, 'staal', 6); } m.grp(0, .27, 0, m => m.cyl(.2, .05, 'staal', 16));
    m.grp(0, .32, 0, m => { m.lathe([[0, 0], [.13, 0], [.16, .08], [.235, .5], [.25, .85], [.225, 1.2], [.15, 1.56], [.05, 1.83], [0, 1.9]], 22, 'wit', true); m.lathe([[.243, .56], [.256, .66], [.256, .84], [.25, .92]], 22, 'lak'); m.lathe([[.196, 1.36], [.206, 1.32], [.186, 1.44]], 22, 'zwart');
      for(let i = 0; i < 4; i++) m.push().ry(i*O3PI/2 + .4), m.ext([[.12, .02], [.42, -.06], [.42, .24], [.21, .56]], -.018, .018, 'lak', .008), m.pop(); });
    m.grp(-.52, .08, -.18, m => { for(const [x, z] of [[-.07, -.07], [.07, -.07], [-.07, .07], [.07, .07]]) m.rod([x, 0, z], [x, 1.5, z], .014, 'geel', 5); for(let y = .2; y < 1.5; y += .25) m.box(-.08, .08, y, y + .025, -.08, .08, 'geel', .002); m.box(.06, .34, 1.1, 1.13, -.03, .03, 'geel', .002); });
  },
  bom(m){   // zware bom op zijn wagentje
    m.box(-.62, .62, .1, .17, -.3, .3, 'staal', .02); for(const s of [-1, 1]) for(const x of [-.42, .42]) o3wiel(m, x, .1, s*.3, .1, .08, s); for(const x of [-.3, .34]) m.box(x - .05, x + .05, .17, .34, -.24, .24, 'hout', .02);
    m.grp(-.02, .62, 0, m => { m.push().rz(-O3PI/2); m.lathe([[0, -.78], [.2, -.74], [.24, -.5], [.4, -.18], [.43, .12], [.36, .42], [.2, .64], [0, .72]], 24, 'zwart', true); m.lathe([[.435, .02], [.442, .06], [.436, .16]], 24, 'geel'); m.lathe([[.27, .555], [.285, .53], [.24, .6]], 24, 'rood'); m.pop();
      for(let i = 0; i < 4; i++) m.push().rx(i*O3PI/2 + O3PI/4), m.ext([[-.52, .2], [-.92, .16], [-.92, .44], [-.7, .44]], -.014, .014, 'staal', .006), m.pop(); m.box(-.94, -.72, -.31, -.29, -.31, .31, 'staal', .004); m.box(-.94, -.72, .29, .31, -.31, .31, 'staal', .004); m.box(-.94, -.72, -.31, .31, -.31, -.29, 'staal', .004); m.box(-.94, -.72, -.31, .31, .29, .31, 'staal', .004); });
  },
  dyn(m){   // staven dynamiet met een klok: sabotage
    m.push().at(0, .02, 0).ry(.25); for(const [y, z] of [[.16, -.34], [.16, 0], [.16, .34], [.45, -.17], [.45, .17]]) m.grp(-.62, y, z, m => { m.push().rz(-O3PI/2); m.cyl(.165, 1.2, 'rood', 16); m.grp(0, 1.2, 0, m => m.cyl(.03, .05, 'zwart', 8)); m.pop(); });
    for(const x of [-.36, .3]) m.box(x - .05, x + .05, .0, .02, -.5, .5, 'zwart', .004); for(const x of [-.36, .3]){ m.quad([x - .05, .3, .5], [x + .05, .3, .5], [x + .05, .62, .22], [x - .05, .62, .22], 'zwart'); m.quad([x - .05, .625, .22], [x + .05, .625, .22], [x + .05, .625, -.22], [x - .05, .625, -.22], 'zwart'); }
    m.grp(-.03, .62, .06, m => { m.box(-.26, .26, 0, .1, -.22, .22, 'staal', .02); m.push().at(0, .02, .1).rx(-.62); m.grp(0, .26, -.06, m => { m.push().rx(O3PI/2); m.cyl(.23, .1, 'wit', 24); m.lathe([[.23, 0], [.26, 0], [.26, .12], [.23, .12]], 24, 'zwart'); m.pop(); m.box(-.012, .012, 0, .17, .1, .115, 'zwart', .002); m.push().rz(-1.1); m.box(-.012, .012, 0, .12, .1, .115, 'rood', .002); m.pop(); }); m.pop(); }); for(const s of [-1, 1]) m.rod([s*.18, .72, .0], [.58, .47, s*.17], .014, s > 0 ? 'rood' : 'zwart', 5); m.pop();
  },
  weg(m){   // weg met een vrachtwagen, en spoor ernaast
    m.push().rx(-O3PI/2); m.ext([[-1.0, -.62], [1.0, -.62], [1.0, .56], [-1.0, .56]], 0, .03, 'gras', .01); m.pop(); m.box(-1.0, 1.0, .03, .05, .1, .5, 'asfalt', .004); for(let i = 0; i < 6; i++) m.box(-.9 + i*.33, -.74 + i*.33, .05, .056, .285, .315, 'wit', .001);
    for(let i = 0; i < 13; i++) m.box(-.97 + i*.158, -.91 + i*.158, .03, .06, -.46, -.1, 'hout', .004); for(const z of [-.38, -.18]) m.box(-1.0, 1.0, .06, .095, z - .014, z + .014, 'staal', .003);
    m.grp(.2, .05, .29, m => { for(const s of [-1, 1]) for(const x of [-.26, .24]) o3wiel(m, x, .075, s*.11, .075, .05, s); m.box(-.38, .1, .1, .36, -.14, .14, 'zeil', .03); m.box(.12, .36, .09, .32, -.13, .13, 'lak', .035); m.box(.355, .365, .19, .28, -.1, .1, 'glas', .002); });
    m.grp(-.44, .09, -.28, m => { for(const s of [-1, 1]) for(const x of [-.3, -.1, .12, .3]) o3wiel(m, x, .06, s*.1, .06, .04, s); m.box(-.42, .42, .08, .14, -.13, .13, 'zwart', .01); m.push().at(-.1, .25, 0).rz(-O3PI/2); m.cyl(.115, .5, 'lakd', 16); m.pop(); m.box(-.4, -.1, .14, .42, -.14, .14, 'lak', .02); m.box(-.42, -.08, .42, .45, -.16, .16, 'zwart', .01); m.grp(.28, .34, 0, m => m.cyl(.04, .14, 'zwart', 10, .055)); m.grp(.1, .34, 0, m => m.sph(.05, 'goud', 10)); });
    MOD.boom(m, .8, -.02, .8); MOD.boom(m, -.86, .0, .9); m.rod([.9, .03, .54], [.9, .4, .54], .016, 'hout', 5); m.box(.74, 1.0, .3, .4, .535, .56, 'wit', .008);
  },
  radar(m){ m.cyl(.3, .1, 'beton', 10); for(const [x, z] of [[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]]) m.rod([x, .08, z], [x*.3, 1.05, z*.3], .02, 'staal', 5); for(const y of [.35, .65]) m.box(-.18 + y*.09, .18 - y*.09, y, y + .02, -.18 + y*.09, .18 - y*.09, 'staal', .004); m.grp(0, 1.1, 0, m => { m.push().sc(1, 1, .5); m.lathe([[0, 0], [.16, .03], [.3, .11], [.34, .16]], 16, 'wit', true); m.pop(); m.rod([0, 0, 0], [0, .24, 0], .012, 'staal', 4); }, .5, 0, 1.0); },
};
// schuim rond een schip
function o3schuim(m, L, B){ m.push().at(.02, .012, 0).sc(L, 1, B); m.lathe([[.78, 0], [1, .0], [1.0, .002], [.78, .002]], 30, 'schuim'); m.pop(); m.push().at(.0, .008, 0).sc(L*1.12, 1, B*1.3); m.lathe([[.9, 0], [1, .0], [1, .001], [.9, .001]], 30, 'schuim'); m.pop(); }

// hoe elk model in beeld komt: schaal (beeldpunten per eenheid bij S = 192), stand, plaats van de voet en hoogte boven de grond
const MODV = {
  inf:{scale:56, cy:.8, cx:.5}, tank:{scale:68, cy:.66, cx:.48}, mot:{scale:67, cy:.67, cx:.48}, art:{scale:63, cy:.68, cx:.46}, aa:{scale:65, cy:.72, cx:.47}, mar:{scale:62, cy:.68, cx:.46}, para:{scale:55, cy:.81, cx:.47},
  fi:{scale:62, cy:.8, lift:.85, yaw:-.62, sh:.3}, cas:{scale:60, cy:.8, lift:.95, yaw:-.62, sh:.3}, bo:{scale:47, cy:.8, lift:1.1, yaw:-.62, sh:.3},
  dd:{scale:64, cy:.6, yaw:-.58}, cr:{scale:58, cy:.63, yaw:-.58}, bb:{scale:54, cy:.67, yaw:-.58}, sub:{scale:58, cy:.58, yaw:-.58}, kon:{scale:62, cy:.62, yaw:-.58},
  stad:{scale:92, cy:.72, yaw:-.35}, grootstad:{scale:88, cy:.76, yaw:-.35}, hoofdstad:{scale:88, cy:.76, yaw:-.3}, fabriek:{scale:86, cy:.78, yaw:-.4}, bunker:{scale:82, cy:.7, yaw:-.45, arg:1}, bunker2:{m:'bunker', scale:82, cy:.7, yaw:-.45, arg:2}, bunker3:{m:'bunker', scale:82, cy:.7, yaw:-.45, arg:3}, haven:{scale:90, cy:.7, yaw:-.35}, vliegveld:{scale:78, cy:.62, yaw:-.35}, radar:{scale:86, cy:.82, yaw:-.4},
  doel:{scale:70, cy:.84, cx:.42, yaw:-.3}, alarm:{scale:78, cy:.86}, egels:{scale:72, cy:.66, yaw:-.3}, loopgraaf:{scale:74, cy:.66, yaw:-.55},
  raket:{scale:64, cy:.84, cx:.48}, bom:{scale:84, cy:.74, yaw:-.55}, dyn:{scale:100, cy:.7, yaw:-.5}, weg:{scale:80, cy:.6, yaw:-.35},
};
// de volgorde in het plaatje: eerst alles wat rijdt, vaart en vliegt (twee kanten op), dan wat stilstaat. Zelfde lijst in js/09b-objecten.js.
const O3K2 = ['inf', 'mot', 'tank', 'art', 'mar', 'para', 'aa', 'fi', 'cas', 'bo', 'dd', 'cr', 'bb', 'sub', 'kon'], O3K1 = ['stad', 'grootstad', 'hoofdstad', 'fabriek', 'bunker', 'bunker2', 'bunker3', 'haven', 'vliegveld', 'radar', 'doel', 'alarm', 'egels', 'loopgraaf', 'raket', 'bom', 'dyn', 'weg'];
const O3ORD = [...O3K2.flatMap(k => [k, k + '<']), ...O3K1];
// het gerenderde model (zonder landkleur); links = naar links kijkend
const O3IM = {};
function o3model(k, links, S){
  const id = k + (links ? '<' : ''); if(O3IM[id]) return O3IM[id];
  const v = MODV[k], m = new O3Mesh(); MOD[v.m || k](m, v.arg);
  const y = v.yaw ?? -.5; return O3IM[id] = o3render(m, Object.assign({}, v, {yaw:links ? O3PI - y : y, cx:links ? 1 - (v.cx ?? .5) : v.cx}, S ? {size:S, scale:v.scale*S/192, line:3.1*S/192} : {}));
}
