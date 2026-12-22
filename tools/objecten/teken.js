'use strict';
/* ================= 3D-objecten: de tekenaar ================= */
/* Rekent de 3D-modellen (modellen.js) uit tot plaatjes: dieptebuffer, licht van linksboven (net als het reliëf op de kaart), echte schaduw,
   donkere hoeken en een dunne contour. Dit draait niet in het spel maar in maak.js; het spel laadt alleen het resultaat, img/objecten.webp.
   Assen van een model: x naar rechts, y omhoog, z naar de kijker toe; het staat op de grond op y = 0. */
const O3 = {S:192, SS:4, PITCH:0.66, L:null, lut:null, unlut:null};
{ const l = [-0.6, 1.24, 0.46], n = Math.hypot(...l); O3.L = l.map(v => v/n); }
{ O3.lut = new Uint8ClampedArray(4097); for(let i = 0; i <= 4096; i++) O3.lut[i] = Math.round(255*Math.pow(i/4096, 1/2.2)); }   // lineair licht → schermkleur
const o3lin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16)/255, 2.2));

// materialen: kleur (of c = kleur van het land, met een factor), glans (s, macht g), doorzichtig (a), geeft licht (e)
const O3MAT = {};
const o3mat = (k, col, o) => { O3MAT[k] = Object.assign({k, col:col ? o3lin(col) : [0, 0, 0], c:0, s:0.06, g:14, a:1, e:0}, o); };

class O3Mesh{
  constructor(){ this.p = []; this.n = []; this.m = []; this.M = [1,0,0,0, 0,1,0,0, 0,0,1,0]; this.st = []; }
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
  _pt(v){ const M = this.M; this.p.push(M[0]*v[0] + M[1]*v[1] + M[2]*v[2] + M[3], M[4]*v[0] + M[5]*v[1] + M[6]*v[2] + M[7], M[8]*v[0] + M[9]*v[1] + M[10]*v[2] + M[11]); }
  _nm(v){   // normaal: met de cofactoren, dan klopt hij ook bij ongelijk schalen
    const [a,b,c,,d,e,f,,g,h,i] = this.M;
    let x = (e*i - f*h)*v[0] + (f*g - d*i)*v[1] + (d*h - e*g)*v[2], y = (c*h - b*i)*v[0] + (a*i - c*g)*v[1] + (b*g - a*h)*v[2], z = (b*f - c*e)*v[0] + (c*d - a*f)*v[1] + (a*e - b*d)*v[2];
    const l = Math.hypot(x, y, z) || 1; this.n.push(x/l, y/l, z/l);
  }
  tri(a, b, c, m, na, nb, nc){
    if(!na){ const ux = b[0]-a[0], uy = b[1]-a[1], uz = b[2]-a[2], vx = c[0]-a[0], vy = c[1]-a[1], vz = c[2]-a[2]; na = nb = nc = [uy*vz - uz*vy, uz*vx - ux*vz, ux*vy - uy*vx]; }
    this._pt(a); this._pt(b); this._pt(c); this._nm(na); this._nm(nb); this._nm(nc); this.m.push(m); return this;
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
    const N = pr.length, nr = [];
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

/* ---- van model naar plaatje ----
   Geeft per beeldpunt: kleur zonder landkleur (r, g, b), hoeveel landkleur (t) en de dekking (a), alles in lineair licht. */
function o3render(mesh, o){
  const S = o.size || O3.S, ss = o.ss || O3.SS, N = S*ss, sc = o.scale*ss, cx = N*(o.cx ?? 0.5), cy = N*(o.cy ?? 0.72), P = o.pitch ?? O3.PITCH, cp = Math.cos(P), sp = Math.sin(P), yaw = o.yaw || 0, cw = Math.cos(yaw), sw = Math.sin(yaw), lift = o.lift || 0;
  const nt = mesh.m.length, wp = new Float32Array(nt*9), wn = new Float32Array(nt*9);
  for(let i = 0; i < nt*3; i++){
    const x = mesh.p[i*3], y = mesh.p[i*3+1], z = mesh.p[i*3+2]; wp[i*3] = cw*x + sw*z; wp[i*3+1] = y + lift; wp[i*3+2] = -sw*x + cw*z;
    const a = mesh.n[i*3], b = mesh.n[i*3+1], c = mesh.n[i*3+2]; wn[i*3] = cw*a + sw*c; wn[i*3+1] = b; wn[i*3+2] = -sw*a + cw*c;
  }
  const mats = mesh.m.map(k => O3MAT[k] || O3MAT.staal), L = O3.L;
  // schaduwkaart: diepte gezien vanuit het licht
  const SN = 640; let R = 0.5; for(let i = 0; i < nt*3; i++) R = Math.max(R, Math.hypot(wp[i*3], wp[i*3+1], wp[i*3+2])); R *= 1.04;
  const ul = Math.hypot(L[2], L[0]), U = [L[2]/ul, 0, -L[0]/ul], W = [L[1]*U[2] - L[2]*U[1], L[2]*U[0] - L[0]*U[2], L[0]*U[1] - L[1]*U[0]], sm = new Float32Array(SN*SN).fill(-1e9), ks = SN/(2*R);
  const lp = i => { const x = wp[i*3], y = wp[i*3+1], z = wp[i*3+2]; return [(x*U[0] + z*U[2] + R)*ks, (x*W[0] + y*W[1] + z*W[2] + R)*ks, x*L[0] + y*L[1] + z*L[2]]; };
  for(let t = 0; t < nt; t++) if(mats[t].a === 1) o3tri(lp(t*3), lp(t*3+1), lp(t*3+2), SN, (k, z) => { if(z > sm[k]) sm[k] = z; });
  const lit = (x, y, z, r) => {   // deel van het licht dat hier komt (0..1), met zachte rand
    const u = (x*U[0] + z*U[2] + R)*ks, v = (x*W[0] + y*W[1] + z*W[2] + R)*ks, d = x*L[0] + y*L[1] + z*L[2] + 0.018; let c = 0, n = 0;
    for(let j = -r; j <= r; j++) for(let i = -r; i <= r; i++){ const a = Math.floor(u + i*1.6), b = Math.floor(v + j*1.6); n++; if(a < 0 || b < 0 || a >= SN || b >= SN || sm[b*SN + a] <= d) c++; }
    return c/n;
  };
  // dieptebuffer van het beeld
  const zb = new Float32Array(N*N).fill(-1e9), nb = new Float32Array(N*N*3), mb = new Int16Array(N*N).fill(-1);
  const vp = i => { const x = wp[i*3], y = wp[i*3+1], z = wp[i*3+2]; return [cx + x*sc, cy - (y*cp - z*sp)*sc, y*sp + z*cp]; };
  const nx = i => [wn[i*3], wn[i*3+1], wn[i*3+2]];
  for(let t = 0; t < nt; t++){
    if(mats[t].a < 1) continue; const a = nx(t*3), b = nx(t*3+1), c = nx(t*3+2);
    o3tri(vp(t*3), vp(t*3+1), vp(t*3+2), N, (k, z, w0, w1, w2) => { if(z > zb[k]){ zb[k] = z; mb[k] = t; nb[k*3] = w0*a[0] + w1*b[0] + w2*c[0]; nb[k*3+1] = w0*a[1] + w1*b[1] + w2*c[1]; nb[k*3+2] = w0*a[2] + w1*b[2] + w2*c[2]; } });
  }
  // belichten
  const out = new Float32Array(N*N*5), V = [0, sp, cp], H = [L[0] + V[0], L[1] + V[1], L[2] + V[2]], hl = Math.hypot(...H); for(let i = 0; i < 3; i++) H[i] /= hl;
  const shade = (k, m, x, y, z, n0, n1, n2, ao) => {
    const l = Math.hypot(n0, n1, n2) || 1; n0 /= l; n1 /= l; n2 /= l;
    if(n1*sp + n2*cp < 0){ n0 = -n0; n1 = -n1; n2 = -n2; }
    const nl = n0*L[0] + n1*L[1] + n2*L[2], sh = nl > 0 ? lit(x, y, z, 1) : 0, df = Math.max(0, nl)*sh, up = n1*0.5 + 0.5, rim = Math.pow(1 - Math.max(0, n1*sp + n2*cp), 3)*0.09;
    const am = (0.2 + 0.3*up)*ao, sun = 1.28*df, sp2 = m.s*Math.pow(Math.max(0, n0*H[0] + n1*H[1] + n2*H[2]), m.g)*sh*1.6 + rim*ao*(0.4 + m.s*2);
    const lr = am*0.95 + sun*1.04 + m.e, lg = am*1 + sun + m.e, lb = am*1.12 + sun*0.9 + m.e;
    return m.c ? [sp2, sp2, sp2, m.c*(lr + lg + lb)/3] : [m.col[0]*lr + sp2, m.col[1]*lg + sp2, m.col[2]*lb + sp2, 0];
  };
  const ar = Math.max(2, Math.round(sc*0.075)), AO = [[1,0],[-1,0],[0,1],[0,-1],[.7,.7],[-.7,.7],[.7,-.7],[-.7,-.7],[.45,0],[-.45,0],[0,.45],[0,-.45]].map(([a, b]) => [Math.round(a*ar*2), Math.round(b*ar*2)]);
  for(let j = 0; j < N; j++) for(let i = 0; i < N; i++){
    const k = j*N + i, X = (i + 0.5 - cx)/sc, Yv = (cy - j - 0.5)/sc;
    if(mb[k] < 0) continue;
    const z = zb[k]; let oc = 0;   // hoeken en naden iets donkerder
    for(const [a, b] of AO){ const x = i + a, y = j + b; if(x < 0 || y < 0 || x >= N || y >= N) continue; const q = zb[y*N + x] - z; if(q > 0.02 && q < 0.7) oc += Math.min(1, (0.75 - q)*1.6); }
    const wy = Yv*cp + z*sp, wz = -Yv*sp + z*cp, m = mats[mb[k]];
    let ed = 1;   // knik in de diepte: donker lijntje, zodat onderdelen loskomen van elkaar
    for(const q of [k - 1, k + 1, k - N, k + N]) if(q >= 0 && q < N*N && zb[q] - z > 0.11) ed = 0.62;
    const c = shade(k, m, X, wy, wz, nb[k*3], nb[k*3+1], nb[k*3+2], (1 - 0.6*oc/AO.length)*ed);
    out[k*5] = c[0]*ed; out[k*5+1] = c[1]*ed; out[k*5+2] = c[2]*ed; out[k*5+3] = c[3]*ed; out[k*5+4] = 1;
  }
  // doorzichtige delen (ruiten, propeller, schuim) eroverheen, van achter naar voren
  const tr = []; for(let t = 0; t < nt; t++) if(mats[t].a < 1) tr.push(t);
  tr.sort((a, b) => vp(a*3)[2] - vp(b*3)[2]);
  for(const t of tr){ const m = mats[t], a = nx(t*3), b = nx(t*3+1), c = nx(t*3+2);
    o3tri(vp(t*3), vp(t*3+1), vp(t*3+2), N, (k, z, w0, w1, w2) => {
      if(z <= zb[k] - 0.002) return;
      const i = k % N, j = (k - i)/N, X = (i + 0.5 - cx)/sc, Yv = (cy - j - 0.5)/sc, q = shade(k, m, X, Yv*cp + z*sp, -Yv*sp + z*cp, w0*a[0] + w1*b[0] + w2*c[0], w0*a[1] + w1*b[1] + w2*c[1], w0*a[2] + w1*b[2] + w2*c[2], 1), A = m.a, o5 = k*5, a0 = out[o5+4], aN = A + a0*(1 - A), f = a0*(1 - A)/aN, g = A/aN;
      for(let e = 0; e < 4; e++) out[o5+e] = out[o5+e]*f + q[e]*g; out[o5+4] = aN;
    }); }
  // verkleinen: r = kleur maal dekking; sol = hoeveel van het beeldpunt echt model is
  const r = new Float32Array(S*S*5), sol = new Float32Array(S*S), q2 = ss*ss;
  for(let j = 0; j < S; j++) for(let i = 0; i < S; i++){
    const k = (j*S + i)*5; let A = 0, sa = 0;
    for(let y = 0; y < ss; y++) for(let x = 0; x < ss; x++){ const h = (j*ss + y)*N + i*ss + x, a = out[h*5+4]; if(!a) continue; A += a; for(let e = 0; e < 4; e++) r[k+e] += out[h*5+e]*a; if(mb[h] >= 0) sa++; }
    for(let e = 0; e < 4; e++) r[k+e] /= q2; r[k+4] = A/q2; sol[j*S + i] = sa/q2;
  }
  // eronder: een donkere contour (het model blijft op elke kleur kaart leesbaar) en de schaduw op de grond
  const lw = o.line ?? 1.5, LW = Math.ceil(lw), s1 = sc/ss, X0 = cx/ss, Y0 = cy/ss;
  for(let j = 0; j < S; j++) for(let i = 0; i < S; i++){
    const h = j*S + i, k = h*5, a0 = r[k+4]; let e = 0, sh = 0;
    if(a0 < 0.999){
      if(lw > 0){ for(let y = -LW; y <= LW; y++) for(let x = -LW; x <= LW; x++){ const a = i + x, b = j + y; if(a < 0 || b < 0 || a >= S || b >= S) continue; const d = Math.hypot(x, y); if(d < lw + 0.5) e = Math.max(e, sol[b*S + a]*Math.min(1, lw + 0.5 - d)); } e *= 0.78; }
      if(!o.noshadow){ const X = (i + 0.5 - X0)/s1, z = -(Y0 - j - 0.5)/s1/sp; if(Math.hypot(X, z) < R*2.4) sh = (1 - lit(X, 0, z, 3))*(o.sh ?? 0.46); }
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
