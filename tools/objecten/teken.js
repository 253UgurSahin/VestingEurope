'use strict';
/* ================= 3D-objecten: de tekenaar ================= */
/* Rekent de 3D-modellen (modellen.js) uit tot plaatjes: dieptebuffer, zon van linksboven (net als het reliëf op de kaart), hemellicht,
   echte schaduw, en verf met vlekken, stof en sleet. Dit draait niet in het spel maar in maak.js; het spel laadt alleen het resultaat, img/objecten.webp.
   Assen van een model: x naar rechts, y omhoog, z naar de kijker toe; het staat op de grond op y = 0. */
const O3 = {S:192, SS:4, PITCH:0.66, L:null, lut:null, unlut:null, spel:false};   // spel: true = het model wordt gemaakt om live te tekenen (maak3d.js): minder hoeken aan ronde vormen
{ const l = [-0.6, 1.24, 0.46], n = Math.hypot(...l); O3.L = l.map(v => v/n); }
{ O3.lut = new Uint8ClampedArray(4097); for(let i = 0; i <= 4096; i++) O3.lut[i] = Math.round(255*Math.pow(i/4096, 1/2.2)); }   // lineair licht → schermkleur
const o3lin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16)/255, 2.2));

// materialen: vaste kleur, c = hoeveel van de landkleur daar nog bij komt, glans (s, macht g), doorzichtig (a), geeft licht (e), t = soort oppervlak (o3vel)
const O3MAT = {};
const o3mat = (k, col, o) => { O3MAT[k] = Object.assign({k, col:col ? o3lin(col) : [0, 0, 0], c:0, s:0.06, g:14, a:1, e:0}, o, o && o.col2 ? {col2:o3lin(o.col2)} : {}); };

class O3Mesh{
  constructor(){ this.p = []; this.n = []; this.m = []; this.q = []; this.e = []; this.d = ''; this.delen = {}; this.M = [1,0,0,0, 0,1,0,0, 0,0,1,0]; this.st = []; }
  push(){ this.st.push(this.M); return this; }
  pop(){ this.M = this.st.pop(); return this; }
  mul(a){ const b = this.M, r = new Array(12); for(let i = 0; i < 3; i++) for(let j = 0; j < 4; j++) r[i*4+j] = b[i*4]*a[j] + b[i*4+1]*a[4+j] + b[i*4+2]*a[8+j] + (j === 3 ? b[i*4+3] : 0); this.M = r; return this; }
  at(x, y, z){ return this.mul([1,0,0,x, 0,1,0,y, 0,0,1,z]); }
  rx(a){ const c = Math.cos(a), s = Math.sin(a); return this.mul([1,0,0,0, 0,c,-s,0, 0,s,c,0]); }
  ry(a){ const c = Math.cos(a), s = Math.sin(a); return this.mul([c,0,s,0, 0,1,0,0, -s,0,c,0]); }
  rz(a){ const c = Math.cos(a), s = Math.sin(a); return this.mul([c,-s,0,0, s,c,0,0, 0,0,1,0]); }
  sc(x, y, z){ return this.mul([x,0,0,0, 0,y ?? x,0,0, 0,0,z ?? x,0]); }
  // een groep met een eigen plaats en stand
  grp(x, y, z, f, ry, rz, rx){ this.push().at(x, y, z); if(ry) this.ry(ry); if(rz) this.rz(rz); if(rx) this.rx(rx); f(this); return this.pop(); }
  // een deel dat in het spel los beweegt (toren, loop): p = draaipunt, ry en rz = hoe het in rust staat. Voor een plaatje maakt het niets uit
  deel(naam, p, f, ry = 0, rz = 0){ const o = this.d; this.push().at(...p).ry(ry).rz(rz); this.delen[naam] = {M:this.M, in:o}; this.pop(); this.d = naam; f(this); this.d = o; return this; }
  _pt(v){ const M = this.M; this.p.push(M[0]*v[0] + M[1]*v[1] + M[2]*v[2] + M[3], M[4]*v[0] + M[5]*v[1] + M[6]*v[2] + M[7], M[8]*v[0] + M[9]*v[1] + M[10]*v[2] + M[11]); }
  _nm(v){   // normaal: met de cofactoren, dan klopt hij ook bij ongelijk schalen
    const [a,b,c,,d,e,f,,g,h,i] = this.M;
    let x = (e*i - f*h)*v[0] + (f*g - d*i)*v[1] + (d*h - e*g)*v[2], y = (c*h - b*i)*v[0] + (a*i - c*g)*v[1] + (b*g - a*h)*v[2], z = (b*f - c*e)*v[0] + (c*d - a*f)*v[1] + (a*e - b*d)*v[2];
    const l = Math.hypot(x, y, z) || 1; this.n.push(x/l, y/l, z/l);
  }
  tri(a, b, c, m, na, nb, nc){
    if(!na){ const ux = b[0]-a[0], uy = b[1]-a[1], uz = b[2]-a[2], vx = c[0]-a[0], vy = c[1]-a[1], vz = c[2]-a[2]; na = nb = nc = [uy*vz - uz*vy, uz*vx - ux*vz, ux*vy - uy*vx]; }
    this._pt(a); this._pt(b); this._pt(c); this._nm(na); this._nm(nb); this._nm(nc); this.m.push(m); this.q.push(this.d); this.e.push(a[3] || 0, b[3] || 0, c[3] || 0); return this;
  }
  quad(a, b, c, d, m, na, nb, nc, nd){ this.tri(a, b, c, m, na, nb, nc); return this.tri(a, c, d, m, na, nc, nd); }
  // blok met schuine randjes (b): die vangen het licht, zodat het niet op een doos lijkt
  box(x0, x1, y0, y1, z0, z1, m, b = 0.03){
    b = Math.min(b, (x1-x0)*0.45, (y1-y0)*0.45, (z1-z0)*0.45);
    const X = [x0, x0+b, x1-b, x1], Y = [y0, y0+b, y1-b, y1], Z = [z0, z0+b, z1-b, z1], q = (a, c, d, e) => this.quad(a, c, d, e, m);
    q([X[1],Y[1],z1],[X[2],Y[1],z1],[X[2],Y[2],z1],[X[1],Y[2],z1]); q([X[2],Y[1],z0],[X[1],Y[1],z0],[X[1],Y[2],z0],[X[2],Y[2],z0]);
    q([x1,Y[1],Z[2]],[x1,Y[1],Z[1]],[x1,Y[2],Z[1]],[x1,Y[2],Z[2]]); q([x0,Y[1],Z[1]],[x0,Y[1],Z[2]],[x0,Y[2],Z[2]],[x0,Y[2],Z[1]]);
    q([X[1],y1,Z[2]],[X[2],y1,Z[2]],[X[2],y1,Z[1]],[X[1],y1,Z[1]]); q([X[1],y0,Z[1]],[X[2],y0,Z[1]],[X[2],y0,Z[2]],[X[1],y0,Z[2]]);
    if(b < 1e-4) return this;
    // randen langs x, y en z
    q([X[1],Y[2],z1],[X[2],Y[2],z1],[X[2],y1,Z[2]],[X[1],y1,Z[2]]); q([X[2],Y[2],z0],[X[1],Y[2],z0],[X[1],y1,Z[1]],[X[2],y1,Z[1]]);
    q([X[2],Y[1],z1],[X[1],Y[1],z1],[X[1],y0,Z[2]],[X[2],y0,Z[2]]);
    q([X[2],Y[1],z1],[x1,Y[1],Z[2]],[x1,Y[2],Z[2]],[X[2],Y[2],z1]); q([x0,Y[1],Z[2]],[X[1],Y[1],z1],[X[1],Y[2],z1],[x0,Y[2],Z[2]]);
    q([x1,Y[1],Z[1]],[X[2],Y[1],z0],[X[2],Y[2],z0],[x1,Y[2],Z[1]]); q([X[1],Y[1],z0],[x0,Y[1],Z[1]],[x0,Y[2],Z[1]],[X[1],Y[2],z0]);
    q([x1,Y[2],Z[2]],[x1,Y[2],Z[1]],[X[2],y1,Z[1]],[X[2],y1,Z[2]]); q([x0,Y[2],Z[1]],[x0,Y[2],Z[2]],[X[1],y1,Z[2]],[X[1],y1,Z[1]]);
    this.tri([X[2],Y[2],z1],[x1,Y[2],Z[2]],[X[2],y1,Z[2]], m); this.tri([x0,Y[2],Z[2]],[X[1],Y[2],z1],[X[1],y1,Z[2]], m);
    this.tri([x1,Y[2],Z[1]],[X[2],Y[2],z0],[X[2],y1,Z[1]], m); this.tri([X[1],Y[2],z0],[x0,Y[2],Z[1]],[X[1],y1,Z[1]], m);
    return this;
  }
  // draailichaam om de y-as: profiel [[straal, hoogte], ...]; sm = vloeiend (bol, koepel), anders met knikken
  lathe(pr, n, m, sm){
    if(O3.spel) n = Math.max(5, Math.round(n*.58)); const N = pr.length, nr = [];
    for(let i = 0; i < N - 1; i++){ const dr = pr[i+1][0] - pr[i][0], dy = pr[i+1][1] - pr[i][1], l = Math.hypot(dr, dy) || 1; nr.push([dy/l, -dr/l]); }
    const at = (i, e) => { if(!sm) return nr[e]; const a = nr[Math.max(0, i - 1)], b = nr[Math.min(N - 2, i)], l = Math.hypot(a[0]+b[0], a[1]+b[1]) || 1; return [(a[0]+b[0])/l, (a[1]+b[1])/l]; };
    for(let j = 0; j < n; j++){
      const t0 = 2*Math.PI*j/n, t1 = 2*Math.PI*(j+1)/n, c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
      for(let i = 0; i < N - 1; i++){
        const [r0, y0] = pr[i], [r1, y1] = pr[i+1], a = at(i, i), b = at(i + 1, i);
        const A = [r0*c0, y0, r0*s0], B = [r0*c1, y0, r0*s1], C = [r1*c1, y1, r1*s1], D = [r1*c0, y1, r1*s0];
        const nA = [a[0]*c0, a[1], a[0]*s0], nB = [a[0]*c1, a[1], a[0]*s1], nC = [b[0]*c1, b[1], b[0]*s1], nD = [b[0]*c0, b[1], b[0]*s0];
        if(r0 > 1e-6) this.tri(A, C, B, m, nA, nC, nB); if(r1 > 1e-6) this.tri(A, D, C, m, nA, nD, nC);
      }
    }
    return this;
  }
  // cilinder of kegel vanaf (0,0,0) omhoog, met afgeschuinde rand
  cyl(r, h, m, n = 14, r2 = r, b = Math.min(0.02, r*0.2)){ return this.lathe([[0, 0], [r, 0], [r2 + (r - r2)*b/h, h - b], [Math.max(0, r2 - b), h], [0, h]], n, m); }
  sph(r, m, n = 14, f = 0){ const pr = [], k = Math.max(4, Math.round(n*0.55)); for(let i = 0; i <= k; i++){ const a = -Math.PI/2 + f*Math.PI + (Math.PI - f*Math.PI)*i/k; pr.push([Math.max(0, r*Math.cos(a)), r*Math.sin(a)]); } if(f) pr.unshift([0, pr[0][1]]); return this.lathe(pr, n, m, true); }
  // staaf van punt a naar punt b (loop, mast, kabel)
  rod(a, b, r, m, n = 8, r2 = r){
    const d = [b[0]-a[0], b[1]-a[1], b[2]-a[2]], l = Math.hypot(...d), y = d.map(v => v/l), h = Math.abs(y[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let x = [h[1]*y[2] - h[2]*y[1], h[2]*y[0] - h[0]*y[2], h[0]*y[1] - h[1]*y[0]]; const xl = Math.hypot(...x); x = x.map(v => v/xl);
    const z = [x[1]*y[2] - x[2]*y[1], x[2]*y[0] - x[0]*y[2], x[0]*y[1] - x[1]*y[0]];
    this.push().mul([x[0],y[0],z[0],a[0], x[1],y[1],z[1],a[1], x[2],y[2],z[2],a[2]]); this.cyl(r, l, m, n, r2, Math.min(0.012, l*0.2)); return this.pop();
  }
  // vlakke vorm in het xy-vlak (tegen de klok in), uitgerekt van z0 naar z1, met schuine rand
  ext(pt, z0, z1, m, b = 0.02, side){
    const n = pt.length, ar = pt.reduce((s, p, i) => { const q = pt[(i+1)%n]; return s + p[0]*q[1] - q[0]*p[1]; }, 0); if(ar < 0) pt = pt.slice().reverse();
    const inn = b > 0 ? pt.map((p, i) => { const a = pt[(i+n-1)%n], c = pt[(i+1)%n]; let ax = p[0]-a[0], ay = p[1]-a[1], bx = c[0]-p[0], by = c[1]-p[1]; const la = Math.hypot(ax, ay) || 1, lb = Math.hypot(bx, by) || 1; ax /= la; ay /= la; bx /= lb; by /= lb; const k = Math.max(0.35, 1 + ax*bx + ay*by); return [p[0] - (ay + by)/k*b, p[1] + (ax + bx)/k*b]; }) : pt;
    const ms = side || m;
    for(let i = 0; i < n; i++){ const p = pt[i], q = pt[(i+1)%n], u = inn[i], v = inn[(i+1)%n];
      this.quad([p[0],p[1],z1-b],[p[0],p[1],z0+b],[q[0],q[1],z0+b],[q[0],q[1],z1-b], ms);
      if(b > 0){ this.quad([p[0],p[1],z1-b],[q[0],q[1],z1-b],[v[0],v[1],z1],[u[0],u[1],z1], m); this.quad([q[0],q[1],z0+b],[p[0],p[1],z0+b],[u[0],u[1],z0],[v[0],v[1],z0], m); } }
    for(const [a, c, d] of o3ears(inn)){ this.tri([...inn[a], z1], [...inn[c], z1], [...inn[d], z1], m); this.tri([...inn[a], z0], [...inn[d], z0], [...inn[c], z0], m); }
    return this;
  }
  // romp uit doorsneden: elke ring evenveel punten (tegen de klok in, gezien vanaf het begin); vloeiende normalen
  loft(rs, m, o = {}){
    const R = rs.length, N = rs[0].length, cl = o.open ? 0 : 1, nm = [];
    for(let i = 0; i < R; i++) for(let j = 0; j < N; j++){
      const a = rs[Math.max(0, i-1)][j], b = rs[Math.min(R-1, i+1)][j], c = rs[i][cl ? (j+N-1)%N : Math.max(0, j-1)], d = rs[i][cl ? (j+1)%N : Math.min(N-1, j+1)];
      const ux = b[0]-a[0], uy = b[1]-a[1], uz = b[2]-a[2], vx = d[0]-c[0], vy = d[1]-c[1], vz = d[2]-c[2]; nm.push([vy*uz - vz*uy, vz*ux - vx*uz, vx*uy - vy*ux]);
    }
    const fl = o.flip ? -1 : 1, nn = nm.map(v => { const l = Math.hypot(...v) || 1; return v.map(x => fl*x/l); });
    for(let i = 0; i < R - 1; i++) for(let j = 0; j < N - 1 + cl; j++){ const k = (j+1)%N, mm = typeof m === 'function' ? m(i, j) : m; const f = o.flat;
      this.quad(rs[i][j], rs[i][k], rs[i+1][k], rs[i+1][j], mm, ...(f ? [] : [nn[i*N+j], nn[i*N+k], nn[(i+1)*N+k], nn[(i+1)*N+j]])); }
    const cap = (r, s) => { const c = [0, 1, 2].map(q => r.reduce((t, p) => t + p[q], 0)/N); for(let j = 0; j < N; j++){ const a = r[j], b = r[(j+1)%N]; s ? this.tri(c, a, b, o.cap || (typeof m === 'function' ? m(0, 0) : m)) : this.tri(c, b, a, o.cap || (typeof m === 'function' ? m(0, 0) : m)); } };
    if(o.capA !== false) cap(rs[0], !o.flip === false); if(o.capB !== false) cap(rs[R-1], !o.flip);
    return this;
  }
}
// veelhoek in driehoeken knippen
function o3ears(pt){
  const id = pt.map((_, i) => i), out = [], X = (a, b, c) => (pt[b][0]-pt[a][0])*(pt[c][1]-pt[a][1]) - (pt[b][1]-pt[a][1])*(pt[c][0]-pt[a][0]);
  let g = 0;
  while(id.length > 3 && g++ < 400){
    let ok = false;
    for(let i = 0; i < id.length; i++){ const a = id[(i+id.length-1)%id.length], b = id[i], c = id[(i+1)%id.length]; if(X(a, b, c) <= 1e-12) continue;
      if(id.some(q => q !== a && q !== b && q !== c && X(a, b, q) >= 0 && X(b, c, q) >= 0 && X(c, a, q) >= 0)) continue;
      out.push([a, b, c]); id.splice(i, 1); ok = true; break; }
    if(!ok) break;
  }
  if(id.length === 3) out.push(id); return out;
}

/* ---- het oppervlak: ruis die aan het model vastzit, dus in alle richtingen dezelfde vlekken ---- */
const o3zacht = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a)/(b - a))); return t*t*(3 - 2*t); };
function o3ruis(x, y, z){
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = t => t*t*(3 - 2*t), u = f(x - X), v = f(y - Y), w = f(z - Z);
  const h = (a, b, c) => { let n = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1274126177) | 0; n = Math.imul(n ^ n >>> 13, 1103515245); return ((n ^ n >>> 16) >>> 0)/4294967296; }, m = (a, b, t) => a + (b - a)*t;
  return m(m(m(h(X, Y, Z), h(X+1, Y, Z), u), m(h(X, Y+1, Z), h(X+1, Y+1, Z), u), v), m(m(h(X, Y, Z+1), h(X+1, Y, Z+1), u), m(h(X, Y+1, Z+1), h(X+1, Y+1, Z+1), u), v), w);
}
const o3wolk = (x, y, z, n) => { let s = 0, a = .5, t = 0; for(let i = 0; i < n; i++){ s += a*o3ruis(x, y, z); t += a; a *= .5; x = x*2.03 + 7.1; y = y*2.03 + 3.3; z = z*2.03 + 5.7; } return s/t; };
const O3STOF = o3lin('#8D7B5C');
// kleur van materiaal m op plek (x, y, z) van het model: [r, g, b, deel landkleur]
function o3vel(m, x, y, z){
  let [r, g, b] = m.col, c = m.c, f = 1; const mix = (q, t) => { r += (q[0] - r)*t; g += (q[1] - g)*t; b += (q[2] - b)*t; };
  if(m.t === 'verf'){   // geschilderd staal: camouflagevlekken, sleet, en opgespat stof onderaan
    if(m.col2) mix(m.col2, o3zacht(.5, .57, o3wolk(x*1.9 + 11, y*1.9, z*1.9 + 4, 2))*(m.vlek ?? .8)); f = .8 + .4*o3wolk(x*9, y*9, z*9, 3);
    const st = m.stof === 0 ? 0 : o3zacht(.5, .02, y)*(.3 + .7*o3wolk(x*5, y*8, z*5, 2))*.6; mix(O3STOF, st); c *= 1 - st;
  } else if(m.t === 'rups'){ f = .7 + .6*o3wolk(x*13, y*13, z*13, 2); mix(O3STOF, .5*o3zacht(.42, 0, y)*o3wolk(x*6 + 3, y*6, z*6, 2)); }
  else if(m.t === 'doek') f = .78 + .44*o3wolk(x*13, y*13, z*13, 3);
  else if(m.t === 'dak') f = (.68 + .64*o3wolk(x*5.5 + 3, y*5.5, z*5.5, 3))*(.95 + .08*Math.sin(y*170));
  else if(m.t === 'muur') f = (.8 + .4*o3wolk(x*7, y*4, z*7, 3))*(.82 + .18*o3zacht(0, .12, y));
  else if(m.t === 'beton') f = .72 + .56*o3wolk(x*6, y*3.4, z*6, 4);
  else if(m.t === 'blad') f = .55 + .9*o3wolk(x*16, y*16, z*16, 2);
  else if(m.t === 'aarde') f = .62 + .76*o3wolk(x*8, y*8, z*8, 4);
  return [r*f, g*f, b*f, c*f];
}
// hemelkoepel: vanaf een heleboel kanten van de hemel, welk punt van het model ligt vooraan? Daaruit volgt hoe open elk plekje ligt:
// naden, wielkasten en de grond onder een tank worden vanzelf donker. Eén keer per model, in de stand van het model zelf.
function o3koepel(mesh, K = 52, SN = 210){
  if(mesh.hemel) return mesh.hemel; const nt = mesh.m.length, P = mesh.p, dicht = mesh.m.map(k => (O3MAT[k] || O3MAT.staal).a === 1); let R = .5; for(let i = 0; i < nt*3; i++) R = Math.max(R, Math.hypot(P[i*3], P[i*3+1], P[i*3+2])); R *= 1.03;
  const ks = SN/(2*R), D = [];
  for(let i = 0; i < K; i++){
    const y = (i + .5)/K, r = Math.sqrt(1 - y*y), t = i*2.39996323, L = [r*Math.cos(t), y, r*Math.sin(t)], l = Math.hypot(L[2], L[0]) || 1, U = [L[2]/l, 0, -L[0]/l], W = [L[1]*U[2], L[2]*U[0] - L[0]*U[2], -L[1]*U[0]], d = new Float32Array(SN*SN).fill(-1e9);
    const q = i => { const x = P[i*3], y = P[i*3+1], z = P[i*3+2]; return [(x*U[0] + z*U[2] + R)*ks, (x*W[0] + y*W[1] + z*W[2] + R)*ks, x*L[0] + y*L[1] + z*L[2]]; };
    for(let t = 0; t < nt; t++) if(dicht[t]) o3tri(q(t*3), q(t*3+1), q(t*3+2), SN, (k, z) => { if(z > d[k]) d[k] = z; });
    D.push([L, U, W, d, .45 + .55*y]);
  }
  return mesh.hemel = (x, y, z, n0, n1, n2) => { let s = 0, t = 0; for(const [L, U, W, d, h] of D){ const w = (n0*L[0] + n1*L[1] + n2*L[2])*h; if(w <= 0) continue; t += w; const a = (x*U[0] + z*U[2] + R)*ks | 0, b = (x*W[0] + y*W[1] + z*W[2] + R)*ks | 0; if(a < 0 || b < 0 || a >= SN || b >= SN || d[b*SN + a] <= x*L[0] + y*L[1] + z*L[2] + .03) s += w; } return t ? s/t : 1; };
}

/* ---- van model naar plaatje ----
   Geeft per beeldpunt: kleur zonder landkleur (r, g, b), hoeveel landkleur (t) en de dekking (a), alles in lineair licht. */
function o3render(mesh, o){
  const S = o.size || O3.S, ss = o.ss || O3.SS, N = S*ss, sc = o.scale*ss, cx = N*(o.cx ?? 0.5), cy = N*(o.cy ?? 0.72), P = o.pitch ?? O3.PITCH, cp = Math.cos(P), sp = Math.sin(P), yaw = o.yaw || 0, cw = Math.cos(yaw), sw = Math.sin(yaw), lift = o.lift || 0;
  const nt = mesh.m.length, wp = new Float32Array(nt*9), wn = new Float32Array(nt*9);
  for(let i = 0; i < nt*3; i++){
    const x = mesh.p[i*3], y = mesh.p[i*3+1], z = mesh.p[i*3+2]; wp[i*3] = cw*x + sw*z; wp[i*3+1] = y + lift; wp[i*3+2] = -sw*x + cw*z;
    const a = mesh.n[i*3], b = mesh.n[i*3+1], c = mesh.n[i*3+2]; wn[i*3] = cw*a + sw*c; wn[i*3+1] = b; wn[i*3+2] = -sw*a + cw*c;
  }
  const mats = mesh.m.map(k => O3MAT[k] || O3MAT.staal), L = O3.L, hemel = o3koepel(mesh);
  // schaduwkaart: diepte gezien vanuit het licht
  const SN = 1000; let R = 0.5; for(let i = 0; i < nt*3; i++) R = Math.max(R, Math.hypot(wp[i*3], wp[i*3+1], wp[i*3+2])); R *= 1.04;
  const ul = Math.hypot(L[2], L[0]), U = [L[2]/ul, 0, -L[0]/ul], W = [L[1]*U[2] - L[2]*U[1], L[2]*U[0] - L[0]*U[2], L[0]*U[1] - L[1]*U[0]], sm = new Float32Array(SN*SN).fill(-1e9), ks = SN/(2*R);
  const lp = i => { const x = wp[i*3], y = wp[i*3+1], z = wp[i*3+2]; return [(x*U[0] + z*U[2] + R)*ks, (x*W[0] + y*W[1] + z*W[2] + R)*ks, x*L[0] + y*L[1] + z*L[2]]; };
  for(let t = 0; t < nt; t++) if(mats[t].a === 1) o3tri(lp(t*3), lp(t*3+1), lp(t*3+2), SN, (k, z) => { if(z > sm[k]) sm[k] = z; });
  const lit = (x, y, z, r, st) => {   // deel van het zonlicht dat hier komt (0..1), met zachte rand
    const u = (x*U[0] + z*U[2] + R)*ks, v = (x*W[0] + y*W[1] + z*W[2] + R)*ks, d = x*L[0] + y*L[1] + z*L[2] + 0.018; let c = 0, n = 0;
    for(let j = -r; j <= r; j++) for(let i = -r; i <= r; i++){ const a = Math.floor(u + i*st), b = Math.floor(v + j*st); n++; if(a < 0 || b < 0 || a >= SN || b >= SN || sm[b*SN + a] <= d) c++; }
    return c/n;
  };
  // dieptebuffer van het beeld
  const zb = new Float32Array(N*N).fill(-1e9), nb = new Float32Array(N*N*3), mb = new Int32Array(N*N).fill(-1);
  const vp = i => { const x = wp[i*3], y = wp[i*3+1], z = wp[i*3+2]; return [cx + x*sc, cy - (y*cp - z*sp)*sc, y*sp + z*cp]; };
  const nx = i => [wn[i*3], wn[i*3+1], wn[i*3+2]];
  for(let t = 0; t < nt; t++){
    if(mats[t].a < 1) continue; const a = nx(t*3), b = nx(t*3+1), c = nx(t*3+2);
    o3tri(vp(t*3), vp(t*3+1), vp(t*3+2), N, (k, z, w0, w1, w2) => { if(z > zb[k]){ zb[k] = z; mb[k] = t; let q0 = w0*a[0] + w1*b[0] + w2*c[0], q1 = w0*a[1] + w1*b[1] + w2*c[1], q2 = w0*a[2] + w1*b[2] + w2*c[2]; const l = (Math.hypot(q0, q1, q2) || 1)*(q1*sp + q2*cp < 0 ? -1 : 1); nb[k*3] = q0/l; nb[k*3+1] = q1/l; nb[k*3+2] = q2/l; } });
  }
  // belichten: zon van linksboven, blauwig hemellicht op alles wat open ligt, en wat warm licht dat van de grond terugkaatst
  const out = new Float32Array(N*N*5), H = [L[0], L[1] + sp, L[2] + cp], hl = Math.hypot(...H); for(let i = 0; i < 3; i++) H[i] /= hl;
  const shade = (m, x, y, z, n0, n1, n2, rand) => {
    if(n1*sp + n2*cp < 0){ n0 = -n0; n1 = -n1; n2 = -n2; }
    const X = cw*x - sw*z, Z = sw*x + cw*z, Y = y - lift, ao = hemel(X, Y, Z, cw*n0 - sw*n2, n1, sw*n0 + cw*n2), nl = n0*L[0] + n1*L[1] + n2*L[2], sh = nl > 0 ? lit(x, y, z, 2, 1.3) : 0, df = Math.max(0, nl)*sh, up = n1*0.5 + 0.5;
    const sky = .66*ao*up, gr = .25*(1 - up)*(.35 + .65*ao), k = 1.36*df, rim = Math.pow(1 - Math.max(0, n1*sp + n2*cp), 4)*.05*ao, sp2 = m.s*Math.pow(Math.max(0, n0*H[0] + n1*H[1] + n2*H[2]), m.g)*sh*1.5 + rim*(.3 + m.s*3);
    const lr = k*1.06 + sky*.9 + gr*1.06 + m.e, lg = k + sky*.98 + gr*.96 + m.e, lb = k*.88 + sky*1.14 + gr*.8 + m.e, c = o3vel(m, X, Y, Z), f = 1 + rand;
    return [c[0]*lr*f + sp2, c[1]*lg*f + sp2, c[2]*lb*f + sp2, c[3]*(lr + lg + lb)/3*f];
  };
  for(let j = 0; j < N; j++) for(let i = 0; i < N; i++){
    const k = j*N + i, X = (i + 0.5 - cx)/sc, Yv = (cy - j - 0.5)/sc; if(mb[k] < 0) continue;
    const z = zb[k], wy = Yv*cp + z*sp, wz = -Yv*sp + z*cp, m = mats[mb[k]]; let rand = 0;   // bolle randen vangen net wat meer licht, holle wat minder
    if(i > 1 && j > 1 && i < N - 2 && j < N - 2){ const q = (a, b, e) => Math.abs(zb[a] - z) < .06 && Math.abs(zb[b] - z) < .06 ? e : 0, v = h => nb[h*3+1]*cp - nb[h*3+2]*sp; rand = Math.max(-.22, Math.min(.3, .16*(q(k + 2, k - 2, nb[(k + 2)*3] - nb[(k - 2)*3]) + q(k - 2*N, k + 2*N, v(k - 2*N) - v(k + 2*N))))); }
    const c = shade(m, X, wy, wz, nb[k*3], nb[k*3+1], nb[k*3+2], rand);
    out[k*5] = c[0]; out[k*5+1] = c[1]; out[k*5+2] = c[2]; out[k*5+3] = c[3]; out[k*5+4] = 1;
  }
  // doorzichtige delen (propeller, schuim, rook) eroverheen, van achter naar voren
  const tr = []; for(let t = 0; t < nt; t++) if(mats[t].a < 1) tr.push(t);
  tr.sort((a, b) => vp(a*3)[2] - vp(b*3)[2]);
  for(const t of tr){ const m = mats[t], a = nx(t*3), b = nx(t*3+1), c = nx(t*3+2);
    o3tri(vp(t*3), vp(t*3+1), vp(t*3+2), N, (k, z, w0, w1, w2) => {
      if(z <= zb[k] - 0.002) return;
      const i = k % N, j = (k - i)/N, X = (i + 0.5 - cx)/sc, Yv = (cy - j - 0.5)/sc, n = [0, 1, 2].map(e => w0*a[e] + w1*b[e] + w2*c[e]), l = Math.hypot(...n) || 1, q = shade(m, X, Yv*cp + z*sp, -Yv*sp + z*cp, n[0]/l, n[1]/l, n[2]/l, 0), A = m.a, o5 = k*5, a0 = out[o5+4], aN = A + a0*(1 - A), f = a0*(1 - A)/aN, g = A/aN;
      for(let e = 0; e < 4; e++) out[o5+e] = out[o5+e]*f + q[e]*g; out[o5+4] = aN;
    }); }
  // verkleinen: r = kleur maal dekking; sol = hoeveel van het beeldpunt echt model is
  const r = new Float32Array(S*S*5), sol = new Float32Array(S*S), q2 = ss*ss;
  for(let j = 0; j < S; j++) for(let i = 0; i < S; i++){
    const k = (j*S + i)*5; let A = 0, sa = 0;
    for(let y = 0; y < ss; y++) for(let x = 0; x < ss; x++){ const h = (j*ss + y)*N + i*ss + x, a = out[h*5+4]; if(!a) continue; A += a; for(let e = 0; e < 4; e++) r[k+e] += out[h*5+e]*a; if(mb[h] >= 0) sa++; }
    for(let e = 0; e < 4; e++) r[k+e] /= q2; r[k+4] = A/q2; sol[j*S + i] = sa/q2;
  }
  // iets verscherpen: op de kaart staan ze klein, dan blijven de details leesbaar
  { const v = r.slice(), sch = o.scherp ?? .45; for(let j = 1; j < S - 1; j++) for(let i = 1; i < S - 1; i++){ const k = (j*S + i)*5, a = v[k+4]; if(a < .6) continue; for(let e = 0; e < 4; e++){ let g = 0, w = 0; for(const d of [-5, 5, -S*5, S*5]) if(v[k+d+4] > .6){ g += v[k+d+e]/v[k+d+4]; w++; } if(w > 2) r[k+e] = Math.max(0, v[k+e]*(1 + sch) - g/w*a*sch); } } }
  // eronder: een dun donker randje (zo komt het model los van elke kleur kaart) en de schaduw op de grond
  const lw = o.line ?? .8, LW = Math.ceil(lw), s1 = sc/ss, X0 = cx/ss, Y0 = cy/ss;
  for(let j = 0; j < S; j++) for(let i = 0; i < S; i++){
    const h = j*S + i, k = h*5, a0 = r[k+4]; let e = 0, sh = 0;
    if(a0 < 0.999){
      if(lw > 0){ for(let y = -LW; y <= LW; y++) for(let x = -LW; x <= LW; x++){ const a = i + x, b = j + y; if(a < 0 || b < 0 || a >= S || b >= S) continue; const d = Math.hypot(x, y); if(d < lw + 0.5) e = Math.max(e, sol[b*S + a]*Math.min(1, lw + 0.5 - d)); } e *= o.randje ?? .5; }
      if(!o.noshadow){ const X = (i + 0.5 - X0)/s1, z = -(Y0 - j - 0.5)/s1/sp; if(Math.hypot(X, z) < R*2.4){ const zon = 1 - lit(X, 0, z, 4, 3), op = lift ? 0 : 1 - hemel(cw*X - sw*z, 0, sw*X + cw*z, 0, 1, 0); sh = 1 - (1 - zon*(o.sh ?? 0.46))*(1 - .62*Math.pow(op, 1.25)); }
        const rd = Math.min(i, j, S - 1 - i, S - 1 - j)/(S*0.13); if(rd < 1) sh *= rd*rd*(3 - 2*rd); }   // de schaduw dooft uit voor de rand van het plaatje: anders zie je op een egale kaart een vaag vierkant
    }
    const a = 1 - (1 - a0)*(1 - e)*(1 - sh); r[k+4] = a; if(a > 0) for(let q = 0; q < 4; q++) r[k+q] /= a;
  }
  return {S, d:r};
}
// driehoek invullen: f(index, diepte, gewicht a, b, c) voor elk punt binnen de driehoek
function o3tri(a, b, c, N, f){
  const ar = (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]); if(Math.abs(ar) < 1e-9) return;
  const x0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]) - 0.5)), x1 = Math.min(N - 1, Math.floor(Math.max(a[0], b[0], c[0]) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]) - 0.5)), y1 = Math.min(N - 1, Math.floor(Math.max(a[1], b[1], c[1]) - 0.5));
  const iv = 1/ar, A0 = (b[1] - c[1])*iv, B0 = (c[0] - b[0])*iv, A1 = (c[1] - a[1])*iv, B1 = (a[0] - c[0])*iv;
  for(let y = y0; y <= y1; y++) for(let x = x0; x <= x1; x++){
    const px = x + 0.5, py = y + 0.5, w0 = A0*(px - c[0]) + B0*(py - c[1]), w1 = A1*(px - c[0]) + B1*(py - c[1]), w2 = 1 - w0 - w1;
    if(w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue;
    f(y*N + x, w0*a[2] + w1*b[2] + w2*c[2], w0, w1, w2);
  }
}
// het plaatje in de kleur van een land zetten (col: '#rrggbb' of null voor modellen zonder landkleur)
function o3paint(im, col){
  const S = im.S, d = im.d, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), id = x.createImageData(S, S), o = id.data, lut = O3.lut, C = col ? o3lin(col) : [0, 0, 0];
  for(let i = 0; i < S*S; i++){ const k = i*5, a = d[k+4]; if(a <= 0) continue; const t = d[k+3];
    for(let e = 0; e < 3; e++) o[i*4+e] = lut[Math.min(4096, Math.max(0, (d[k+e] + t*C[e])*4096 | 0))]; o[i*4+3] = Math.min(255, a*255 + 0.5 | 0); }
  x.putImageData(id, 0, 0); return c;
}
