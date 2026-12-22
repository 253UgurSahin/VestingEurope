/* ================= Rookkamer: vuur, rook, stof en water natuurkundig nagebootst ================= */
/* Een vloeistofsimulatie (Navier-Stokes op een rooster): brandstof verbrandt, heet gas zet uit, koelt af, wordt roet, stijgt op en sleurt
   stof van de grond mee. Aarde en water zijn tienduizenden korrels die omhoog spuiten en weer vallen. Daarna tekent beeld() de wolk zoals
   je hem op de kaart ziet: zelfde kijkhoek en zelfde zon als de 3D-figuren, met schaduw van de wolk op zichzelf, en vuur dat de rook van
   binnen verlicht. Dit draait niet in het spel: maakvuur.js vertaalt het met gcc, laat het rekenen en maakt er img/vuur.webp van.
   Gebruik: rookkamer <soort> <uit.raw> [naam=waarde ...]. Assen: x naar rechts, y omhoog, z naar de kijker; de grond is y = 0; een tank is 2 lang. */
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define PI 3.14159265f
#define FOR3(a, b) _Pragma("omp parallel for schedule(static)") for(int k = a[2]; k <= b[2]; k++) for(int j = a[1]; j <= b[1]; j++) for(int i = a[0]; i <= b[0]; i++)
#define IX(i, j, k) ((i) + sy*(j) + sz*(k))
typedef float F;
static int nx, ny, nz, N; static long sy, sz; static F h, ybas; static int grond = 1, A0[3], B0[3];
static F *u, *v, *w, *T, *S, *D, *V /* brandstof */, *L /* hoe snel een plekje uitdooft */, *E, *p, *dv, *t1, *t2, *U1, *U2, *U3, *qx, *qy, *qz /* waar dit gas vandaan komt: daaraan zit de fijne tekening vast */, *G, *den, *Zo, *AO, *Li, *m1;
static F *veld(void){ return (F*)calloc(N, sizeof(F)); }
static F mix(F a, F b, F t){ return a + (b - a)*t; } static F klem(F x, F a, F b){ return x < a ? a : x > b ? b : x; } static F zacht(F a, F b, F x){ F t = klem((x - a)/(b - a), 0, 1); return t*t*(3 - 2*t); }
static uint32_t zd = 1; static F R(void){ zd += 0x6D2B79F5u; uint32_t t = (zd ^ zd >> 15)*(1 | zd); t = (t + (t ^ t >> 7)*(61 | t)) ^ t; return (t ^ t >> 14)/4294967296.f; }
static F H3(int a, int b, int c){ uint32_t n = (uint32_t)a*374761393u + (uint32_t)b*668265263u + (uint32_t)c*1274126177u; n = (n ^ n >> 13)*1103515245u; return (n ^ n >> 16)/4294967296.f; }
static F ruis(F x, F y, F z){ int X = floorf(x), Y = floorf(y), Z = floorf(z); F a = x - X, b = y - Y, c = z - Z; a = a*a*(3 - 2*a); b = b*b*(3 - 2*b); c = c*c*(3 - 2*c);
  return mix(mix(mix(H3(X,Y,Z), H3(X+1,Y,Z), a), mix(H3(X,Y+1,Z), H3(X+1,Y+1,Z), a), b), mix(mix(H3(X,Y,Z+1), H3(X+1,Y,Z+1), a), mix(H3(X,Y+1,Z+1), H3(X+1,Y+1,Z+1), a), b), c); }
static F wolk(F x, F y, F z, int n){ F s = 0, a = .5f, t = 0; for(int i = 0; i < n; i++){ s += a*ruis(x, y, z); t += a; a *= .5f; F q = x*1.62f - y*1.2f + 7.1f; y = y*1.62f + x*1.2f + 3.3f; x = q; z = z*2.03f + 5.7f; } return s/t; }

/* ruis met scherpe pieken: gemiddeld 1 */
static F fijnR(F x, F y, F z){ F n = wolk(x, y, z, 3); n = klem((n - .3f)*2.5f, 0, 1); return n*n*n*3.4f; }
/* ---- instellingen: elke soort heeft de zijne (zie main), en op de opdrachtregel is alles te overschrijven ---- */
typedef struct { const char *n; F v; } Par; static Par P[128]; static int nP = 0;
static F par(const char *n){ for(int i = 0; i < nP; i++) if(!strcmp(P[i].n, n)) return P[i].v; fprintf(stderr, "onbekend: %s\n", n); exit(1); }
static void zet(const char *n, F x){ for(int i = 0; i < nP; i++) if(!strcmp(P[i].n, n)){ P[i].v = x; return; } P[nP].n = strdup(n); P[nP++].v = x; }

static F px(int i){ return (i + .5f - nx/2.f)*h; } static F py(int j){ return (j + .5f)*h + ybas; } static F pz(int k){ return (k + .5f - nz/2.f)*h; }
static inline F pak(const F *A, F x, F y, F z){ int i = x, j = y, k = z; F f = x - i, g = y - j, e = z - k; const F *q = A + IX(i, j, k), *r = q + sz;
  return ((q[0]*(1-f) + q[1]*f)*(1-g) + (q[sy]*(1-f) + q[sy+1]*f)*g)*(1-e) + ((r[0]*(1-f) + r[1]*f)*(1-g) + (r[sy]*(1-f) + r[sy+1]*f)*g)*e; }
static void meet(int rand){   /* alleen rekenen waar iets gebeurt */
  int a0 = nx, a1 = ny, a2 = nz, b0 = -1, b1 = -1, b2 = -1;
  #pragma omp parallel for reduction(min:a0,a1,a2) reduction(max:b0,b1,b2)
  for(int k = 0; k < nz; k++) for(int j = 0; j < ny; j++) for(int i = 0; i < nx; i++){ long q = IX(i, j, k); if(T[q] > .01f || S[q] > .004f || D[q] > .004f || V[q] > .01f){ if(i < a0) a0 = i; if(i > b0) b0 = i; if(j < a1) a1 = j; if(j > b1) b1 = j; if(k < a2) a2 = k; if(k > b2) b2 = k; } }
  if(b0 < 0){ a0 = nx/2 - 4; b0 = nx/2 + 4; a1 = 1; b1 = 8; a2 = nz/2 - 4; b2 = nz/2 + 4; }
  A0[0] = fmaxf(1, a0 - rand); A0[1] = fmaxf(1, a1 - rand); A0[2] = fmaxf(1, a2 - rand); B0[0] = fminf(nx - 2, b0 + rand); B0[1] = fminf(ny - 2, b1 + rand); B0[2] = fminf(nz - 2, b2 + rand);
}
/* stroomopwaarts terugzoeken waar het gas vandaan kwam, met correctie (MacCormack): dan blijven de krullen scherp */
static void mee(const F *A, F *uit, F dt, int scherp){
  const F s = dt/h, mx = nx - 1.01f, my = ny - 1.01f, mz = nz - 1.01f;
  #define TERUG(i, j, k, q, t) F x = klem(i - (t)*U1[q], 0, mx), y = klem(j - (t)*U2[q], 0, my), z = klem(k - (t)*U3[q], 0, mz)
  FOR3(A0, B0){ long q = IX(i, j, k); TERUG(i, j, k, q, s); t1[q] = pak(A, x, y, z); }
  if(!scherp){ FOR3(A0, B0){ long q = IX(i, j, k); uit[q] = t1[q]; } return; }
  FOR3(A0, B0){ long q = IX(i, j, k); TERUG(i, j, k, q, -s); t2[q] = pak(t1, x, y, z); }
  FOR3(A0, B0){ long q = IX(i, j, k); TERUG(i, j, k, q, s); const F *o = A + IX((int)x, (int)y, (int)z), *r = o + sz; F lo = fminf(fminf(fminf(o[0], o[1]), fminf(o[sy], o[sy+1])), fminf(fminf(r[0], r[1]), fminf(r[sy], r[sy+1]))), hi = fmaxf(fmaxf(fmaxf(o[0], o[1]), fmaxf(o[sy], o[sy+1])), fmaxf(fmaxf(r[0], r[1]), fmaxf(r[sy], r[sy+1]))); uit[q] = klem(t1[q] + .5f*(A[q] - t2[q]), lo, hi); }
}
static void druk(int rondes){   /* wat erin gaat komt er ook uit, behalve waar het gas uitzet */
  const F i2 = .5f/h, om = 1.86f;
  FOR3(A0, B0){ long q = IX(i, j, k); F vo = j == 1 && grond ? -v[q] : v[q-sy]; dv[q] = ((u[q+1] - u[q-1] + v[q+sy] - vo + w[q+sz] - w[q-sz])*i2 - E[q])*h*h; }
  for(int r = 0; r < rondes*2; r++){
    #pragma omp parallel for schedule(static)
    for(int k = A0[2]; k <= B0[2]; k++) for(int j = A0[1]; j <= B0[1]; j++) for(int i = A0[0] + ((A0[0] + j + k + r) & 1); i <= B0[0]; i += 2){ long q = IX(i, j, k); F o = j == 1 && grond ? p[q] : p[q-sy]; p[q] += om*((p[q-1] + p[q+1] + o + p[q+sy] + p[q-sz] + p[q+sz] - dv[q])/6 - p[q]); }
  }
  FOR3(A0, B0){ long q = IX(i, j, k); F o = j == 1 && grond ? p[q] : p[q-sy]; u[q] -= (p[q+1] - p[q-1])*i2; v[q] -= (p[q+sy] - o)*i2; w[q] -= (p[q+sz] - p[q-sz])*i2; }
}
static void krul(F dt, F kr){   /* kleine wervels die het rooster uitsmeert weer aanwakkeren */
  const F i2 = .5f/h; F *X = U1, *Y = U2, *Z = U3, *M = t1; int a[3], b[3]; for(int e = 0; e < 3; e++){ a[e] = A0[e] + 1; b[e] = B0[e] - 1; }
  FOR3(A0, B0){ long q = IX(i, j, k); X[q] = (w[q+sy] - w[q-sy] - v[q+sz] + v[q-sz])*i2; Y[q] = (u[q+sz] - u[q-sz] - w[q+1] + w[q-1])*i2; Z[q] = (v[q+1] - v[q-1] - u[q+sy] + u[q-sy])*i2; M[q] = sqrtf(X[q]*X[q] + Y[q]*Y[q] + Z[q]*Z[q]); }
  FOR3(a, b){ long q = IX(i, j, k); F x = M[q+1] - M[q-1], y = M[q+sy] - M[q-sy], z = M[q+sz] - M[q-sz], f = kr*h*dt/(sqrtf(x*x + y*y + z*z) + 1e-5f); u[q] += f*(y*Z[q] - z*Y[q]); v[q] += f*(z*X[q] - x*Z[q]); w[q] += f*(x*Y[q] - y*X[q]); }
}
/* korrels aarde of water: vliegen met luchtweerstand en vallen terug */
typedef struct { F x, y, z, u, v, w, m, r; } Kor; static Kor *kor = 0; static int nK = 0;
static void korrels(F dt, F g){
  #pragma omp parallel for
  for(int n = 0; n < nK; n++){ Kor *q = kor + n; if(q->m <= 0) continue; int i = lrintf(q->x/h + nx/2.f - .5f), j = lrintf((q->y - ybas)/h - .5f), k = lrintf(q->z/h + nz/2.f - .5f), in = i > 0 && j > 0 && k > 0 && i < nx && j < ny && k < nz; long c = in ? IX(i, j, k) : 0; F f = 1 - expf(-dt*q->r);
    q->u += ((in ? u[c] : 0) - q->u)*f; q->v += ((in ? v[c] : 0) - q->v)*f - dt*g; q->w += ((in ? w[c] : 0) - q->w)*f; q->x += q->u*dt; q->y += q->v*dt; q->z += q->w*dt; if(q->y < 0 && q->v < 0) q->m = 0; } }
static void veeg(F dt){ memset(G, 0, N*sizeof(F)); for(int n = 0; n < nK; n++){ Kor *q = kor + n; if(q->m <= 0) continue; int m = klem(ceilf(sqrtf(q->u*q->u + q->v*q->v + q->w*q->w)*dt/h*.8f), 1, 10); F g = q->m/m; for(int s = 0; s < m; s++){ F e = (F)s/m*dt, x = (q->x - q->u*e)/h + nx/2.f - .5f, y = (q->y - q->v*e - ybas)/h - .5f, z = (q->z - q->w*e)/h + nz/2.f - .5f; int i = floorf(x), j = floorf(y), k = floorf(z); if(i < 0 || j < 0 || k < 0 || i > nx - 2 || j > ny - 2 || k > nz - 2) continue; F a = x - i, b = y - j, c = z - k; F *o = G + IX(i, j, k), *r = o + sz;
    o[0] += g*(1-a)*(1-b)*(1-c); o[1] += g*a*(1-b)*(1-c); o[sy] += g*(1-a)*b*(1-c); o[sy+1] += g*a*b*(1-c); r[0] += g*(1-a)*(1-b)*c; r[1] += g*a*(1-b)*c; r[sy] += g*(1-a)*b*c; r[sy+1] += g*a*b*c; } } }

static F tijd = 0;
static void stap(F dt){
  const F op = par("op"), zwaar = par("zwaar"), koel = par("koel"), roet = par("roet"), weg = tijd > par("wegna") ? par("weg")*(1 + par("weg2")*(tijd - par("wegna"))) : 0, wegd = par("wegd"), rem = par("rem"), stof = par("stof"), stofR = par("stofr"), brand = par("brand"), uitz = par("uitz"), wind = par("wind"); const int fijn = par("fijn") > 0;
  meet(par("rand")); if(par("krul") > 0 && tijd > .03f) krul(dt, par("krul"));
  FOR3(A0, B0){ long q = IX(i, j, k); F r = expf(-rem*dt), b = 0; u[q] = wind + (u[q] - wind)*r; w[q] *= r; v[q] = v[q]*r + dt*(op*T[q] - zwaar*(S[q]*.4f + D[q]));
    if(V[q] > 0 && T[q] > .2f){ b = fminf(V[q], dt*brand*(.35f + L[q])); V[q] -= b; T[q] = fminf(1.15f, T[q] + b*par("heet")); S[q] = fminf(par("maxs"), S[q] + b*roet); } E[q] += b/dt*uitz; }
  { const F ad = par("adiabaat"), vd = par("verdun"); FOR3(A0, B0){ long q = IX(i, j, k); if(E[q] > 0){ T[q] *= expf(-E[q]*dt*ad); F f = expf(-E[q]*dt*vd); V[q] *= f; S[q] *= f; } } }   /* wie uitzet koelt af en verdunt */
  druk(par("rondes")); memset(E, 0, N*sizeof(F));
  memcpy(U1, u, N*sizeof(F)); memcpy(U2, v, N*sizeof(F)); memcpy(U3, w, N*sizeof(F));
  F *C = Li; memcpy(C, u, N*sizeof(F)); mee(C, u, dt, 1); memcpy(C, v, N*sizeof(F)); mee(C, v, dt, 1); memcpy(C, w, N*sizeof(F)); mee(C, w, dt, 1);
  F *Q[] = {T, S, D, V, L, qx, qy, qz}; for(int e = 0; e < (fijn ? 8 : 5); e++){ memcpy(C, Q[e], N*sizeof(F)); mee(C, Q[e], dt, e < 4); }
  const F kS = expf(-weg*dt), kD = expf(-(tijd > par("wegna")*.5f ? wegd : 0)*dt);
  FOR3(A0, B0){ long q = IX(i, j, k); F t = T[q]; if(t > 0){ F n = fmaxf(0, t - dt*koel*L[q]*(.16f + 1.5f*t*t)); T[q] = n; S[q] = fminf(par("maxs"), S[q] + (t - n)*par("roetk")); } S[q] *= kS; D[q] *= kD; if(S[q] < 1e-4f) S[q] = 0; if(D[q] < 1e-4f) D[q] = 0; }
  const F tu = par("turb")*(1 - zacht(par("turbt")*.4f, par("turbt"), tijd)), tf = par("turbf"); if(tu > 0){ const F z = par("zaad")*9.1f, e = tijd*3;   /* woeling: grillige duwtjes op heet gas, waardoor de vuurbal openscheurt */
    FOR3(A0, B0){ long q = IX(i, j, k); F g = zacht(.1f, .5f, T[q] + S[q]*.5f); if(g <= 0) continue; F x = px(i)*tf + z, y = py(j)*tf - e, o = pz(k)*tf, f = dt*tu*g; u[q] += f*(wolk(x, y, o, 3) - .5f); v[q] += f*(wolk(x + 31.7f, y + 5.1f, o + 11.3f, 3) - .5f); w[q] += f*(wolk(x + 71.1f, y + 43.7f, o + 3.9f, 3) - .5f); } }
  if(grond && stof > 0) for(int k = A0[2]; k <= B0[2]; k++) for(int i = A0[0]; i <= B0[0]; i++) for(int j = 1; j < 3; j++){ long q = IX(i, j, k); F s = hypotf(u[q], w[q]), r = hypotf(px(i), pz(k)); if(s > .6f && r < stofR) D[q] = fminf(1.1f, D[q] + dt*stof*(s - .6f)*fmaxf(0, 2.6f*wolk(px(i)*6 + 3, 1.5f, pz(k)*6, 3) - .7f)); }
  if(nK) korrels(dt, par("zwaartekracht")); tijd += dt;
}

/* ---- de wolk zoals je hem ziet ---- */
static const F PITCH = .66f; static F Zx, Zy, Zz;
static void lin(uint32_t c, F *o){ for(int i = 0; i < 3; i++) o[i] = powf(((c >> (16 - 8*i)) & 255)/255.f, 2.2f); }
static void gloed(F t, F *o){   /* van dof rood via oranje naar geelwit, zoals een echte vlam op film */
  F a = zacht(.08f, .3f, t), b = zacht(.24f, .52f, t), c = zacht(.46f, .82f, t), d = zacht(.8f, 1.1f, t); o[0] = .2f*a + 1.15f*b + 1.5f*c + 2.4f*d; o[1] = .012f*a + .2f*b + .95f*c + 2.4f*d; o[2] = .002f*a + .012f*b + .13f*c + 1.8f*d; }
static void beeld(int CB, int CH, uint8_t *im){
  const int ss = par("ss"), n0 = nx > nz ? nx : nz; const F dik = par("dik"), cp = cosf(PITCH), sp = sinf(PITCH), dS = par("ds"), dD = par("dd"), dG = par("dg"), dT = par("dt"), sch = par("schaal"), vx = par("voetx"), vy = par("voety"), fel = par("fel"), gl = par("gloei"), fijn = par("fijn"), ff = par("fijnf"), fT = par("fijnt"), ex = par("licht"); F ro[3], st[3], ko[3]; lin((uint32_t)par("kroet"), ro); lin((uint32_t)par("kstof"), st); lin((uint32_t)par("kkorrel"), ko);
  const int al[3] = {0, 0, 0}, be[3] = {nx - 1, ny - 1, nz - 1}; F *Tt = t1; memcpy(Tt, T, N*sizeof(F));
  /* fijne tekening: ruis die met het gas is meegereisd, dus uitgerekt en gekruld zoals de stroming zelf */
  FOR3(al, be){ long q = IX(i, j, k); F s = S[q]*dS, d = D[q]*dD, t = T[q]; if(fijn > 0 && s + d + t > .004f){ F n = wolk(qx[q]*ff, qy[q]*ff, qz[q]*ff, 4), m = klem(1 + fijn*(n - .5f)*2, 0, 2.6f); s *= m; d *= m; Tt[q] = t = fmaxf(0, t + (n - .5f)*fT*zacht(0, .35f, t)); } den[q] = s + d + (nK ? G[q]*dG : 0) + zacht(.1f, .4f, t)*dT; }
  /* zon: van boven naar beneden doorgerekend */
  const F sx = Zx/Zy, szz = Zz/Zy, l = h*sqrtf(1 + sx*sx + szz*szz); for(long q = 0; q < N; q++) Zo[q] = 1; for(int j = ny - 2; j >= 0; j--){
    #pragma omp parallel for
    for(int k = 0; k < nz; k++) for(int i = 0; i < nx; i++){ F x = i + sx, z = k + szz, s = 0, W = 0; int a = floorf(x), c = floorf(z); F f = x - a, g = z - c; for(int e = 0; e < 2; e++) for(int r = 0; r < 2; r++){ int I = a + r, K = c + e; F q = (r ? f : 1 - f)*(e ? g : 1 - g); W += q; if(I < 0 || K < 0 || I >= nx || K >= nz){ s += q; continue; } long m = IX(I, j + 1, K); s += q*Zo[m]*expf(-den[m]*dik*l*.6f); } Zo[IX(i, j, k)] = s/W; } }
  /* open hemel: plooien worden donker */
  const F K6[6][4] = {{0, 1, 0, .34}, {.78, .62, 0, .15}, {-.78, .62, 0, .15}, {0, .62, .78, .2}, {0, .62, -.78, .1}, {0, .1, 1, .06}};
  FOR3(al, be){ long q = IX(i, j, k); AO[q] = 0; if(den[q] < 1e-3f) continue; for(int d = 0; d < 6; d++){ F s = 0; for(int e = 1; e < 8; e++){ F r = e*1.9f; int a = i + lrintf(K6[d][0]*r), b = j + lrintf(K6[d][1]*r), c = k + lrintf(K6[d][2]*r); if(a < 0 || b < 0 || c < 0 || a >= nx || b >= ny || c >= nz) break; s += den[IX(a, b, c)]*1.9f; } AO[q] += K6[d][3]*expf(-s*dik*h*.34f); } }
  /* licht van het vuur, door de rook verspreid */
  for(long q = 0; q < N; q++) Li[q] = powf(Tt[q], 2.4f); { const int a[3] = {1, 1, 1}, b[3] = {nx - 2, ny - 2, nz - 2}; int nr = par("straal")*n0/96; F kk = powf(.7f, 1.f/fmaxf(1, nr)); for(int r = 0; r < nr; r++){ memcpy(m1, Li, N*sizeof(F)); FOR3(a, b){ long q = IX(i, j, k); Li[q] = fmaxf(m1[q]*(1 - .03f*96/n0), (m1[q-1] + m1[q+1] + m1[q-sy] + m1[q+sy] + m1[q-sz] + m1[q+sz])/6*kk); } } }
  const F stp = .7f, dl = stp*h*dik; const int rm = sqrtf((F)nx*nx + ny*ny + nz*nz)*.5f/stp;
  #pragma omp parallel for schedule(dynamic, 4)
  for(int Y = 0; Y < CH; Y++) for(int X = 0; X < CB; X++){ F sA = 0, sr = 0, sg = 0, sb = 0;
    for(int e2 = 0; e2 < ss*ss; e2++){ const F fx = X + (e2 % ss + .5f)/ss, fy = Y + (e2/ss + .5f)/ss, bx = (fx - vx*CB)/sch, e = (vy*CH - fy)/sch, bj = H3(X*ss + e2 % ss, Y*ss + e2/ss, 7); F A = 0, r = 0, g = 0, b = 0;
      for(int m = rm; m > -rm; m--){ const F d = (m + bj)*stp*h, x = bx/h + nx/2.f - .5f, y = (e*cp + d*sp - ybas)/h - .5f, z = (-e*sp + d*cp)/h + nz/2.f - .5f; if(x < 0 || y < 0 || z < 0 || x >= nx - 1 || y >= ny - 1 || z >= nz - 1) continue;
        const F n = pak(den, x, y, z); if(n < .004f) continue; const F t = pak(Tt, x, y, z), s = pak(S, x, y, z)*dS, q = pak(D, x, y, z)*dD, kk = nK ? pak(G, x, y, z)*dG : 0, zo = pak(Zo, x, y, z), ao = pak(AO, x, y, z), vu = pak(Li, x, y, z)*gl, so = s + q + kk + 1e-6f, hh = zacht(.1f, .4f, t), op = 1 - expf(-n*dl), W = op*(1 - A); F E3[3]; gloed(t, E3);
        const F lr = 1.5f*zo + .62f*ao + .09f, lg = 1.4f*zo + .67f*ao + .088f, lb = 1.24f*zo + .78f*ao + .085f, k1 = 1 - .85f*hh;
        r += W*((ro[0]*s + st[0]*q + ko[0]*kk)/so*(lr*ex + vu*1.7f)*k1 + E3[0]*fel); g += W*((ro[1]*s + st[1]*q + ko[1]*kk)/so*(lg*ex + vu*.6f)*k1 + E3[1]*fel); b += W*((ro[2]*s + st[2]*q + ko[2]*kk)/so*(lb*ex + vu*.14f)*k1 + E3[2]*fel); A += W; if(A > .992f) break; }
      sA += A; sr += r; sg += g; sb += b; }
    uint8_t *o = im + (Y*CB + X)*4; if(sA < 1e-4f){ memset(o, 0, 4); continue; } const F c[3] = {sr/sA, sg/sA, sb/sA}; for(int q = 0; q < 3; q++){ F a = c[q]; a = a*(1 + a*.1f)/(1 + a*.36f)*1.16f; o[q] = 255*powf(klem(a, 0, 1), 1/2.2f) + .5f; }   /* fel licht loopt zacht vol */
    const F rd = fminf(fminf(X, Y), fminf(CB - 1 - X, CH - 1 - Y))/(CB*.05f); o[3] = 255*klem(sA/(ss*ss)*1.01f, 0, 1)*(rd < 1 ? zacht(0, 1, rd) : 1) + .5f; }
}

/* ---- het begin van elke soort ---- */
static F st_[40][4]; static int nst = 0;
static void stralen(int n){ nst = n; for(int e = 0; e < n; e++){ F a = e*2.39996f + R()*.7f, y = grond ? (e + .5f)/n*.97f + .02f : 1 - 2*(e + .5f)/n, r = sqrtf(1 - y*y); st_[e][0] = cosf(a)*r; st_[e][1] = y; st_[e][2] = sinf(a)*r; st_[e][3] = powf(R(), 1.5f)*1.6f + .1f; } }
static void kern(F x, F y, F z, F r, F V0, F rook){   /* een bol brandstof die uit elkaar spat, met uitschieters */
  for(int k = 1; k < nz - 1; k++) for(int j = 1; j < ny - 1; j++) for(int i = 1; i < nx - 1; i++){ F X = px(i), Y = py(j), Z = pz(k), d = sqrtf((X-x)*(X-x) + (Y-y)*(Y-y) + (Z-z)*(Z-z))/r; if(d > 1.7f) continue; F g = 1 - zacht(.72f, 1.02f, d + 1.1f*(wolk(X*7/r*.12f + 5 + zd % 97, Y*7/r*.12f, Z*7/r*.12f, 4) - .5f)); if(g <= 0) continue; long q = IX(i, j, k);
    V[q] = fmaxf(V[q], g); T[q] = fmaxf(T[q], g*(1 - par("vlek")*(1 - fijnR(X*26 + zd % 53, Y*26, Z*26)/2))); S[q] = fmaxf(S[q], rook*g); F l = sqrtf(X*X + (Y - y*.3f)*(Y - y*.3f) + Z*Z) + 1e-3f, a = 0; for(int e = 0; e < nst; e++){ F c = (X*st_[e][0] + (Y - y*.3f)*st_[e][1] + Z*st_[e][2])/l; a += st_[e][3]*powf(klem(c, 0, 1), 34); } F s = V0*g*(.3f + 2.4f*a); u[q] = X/l*s; v[q] = (Y - y*.3f)/l*s*1.1f; w[q] = Z/l*s; } }
static void kraan(int n, F v0, F v1, F e0, F e1, F mm, F r0, F stralen, F bundel, F los){   /* korrels die in stralen omhoog spuiten; elke straal bestaat uit kluiten die samen reizen */
  int m = nK; nK += n; kor = realloc(kor, nK*sizeof(Kor)); int ns = klem(stralen, 1, 64); F sa[64], se[64], sv[64], sb[64]; for(int i = 0; i < ns; i++){ sa[i] = i*2.39996f + R()*.8f; se[i] = mix(e0, e1, powf((i + .5f)/ns, .7f)); sv[i] = mix(.5f, 1, R()); sb[i] = bundel*(.4f + 1.3f*R()); }
  F ka = 0, ke = 0, ks = 1, kr = 1, kx = 0, kz = 0; int i = 0, over = 0;
  for(; m < nK; m++){ if(over-- <= 0){ over = 6 + 60*R()*R(); i = R()*ns; F b = sb[i]; ka = sa[i] + (R() + R() - 1)*b*2; ke = se[i] + (R() + R() - 1)*b; ks = sv[i]*powf(R(), .55f); kr = mix(.35f, 2.6f, R()*R()); if(R() < los){ ka = R()*2*PI; ke = mix(e0*.6f, e1, R()); ks *= .75f; } F r = r0*sqrtf(R()), t = R()*2*PI; kx = cosf(t)*r; kz = sinf(t)*r; }
    F a = ka + (R() + R() - 1)*.05f, e = klem(ke + (R() + R() - 1)*.05f, .08f, 1.56f), s = mix(v0, v1, ks)*(1 + .1f*(R() + R() - 1)); kor[m] = (Kor){kx, .02f + .04f*R(), kz, cosf(a)*cosf(e)*s, sinf(e)*s, sinf(a)*cosf(e)*s, mm*(.4f + 1.2f*R()), kr}; } }

int main(int c, char **a){
  if(c < 3) return 1; const char *soort = a[1]; const struct { const char *n; F v; } std[] = {   /* gewone waarden */
    {"n", 72}, {"breed", 2.6}, {"hoog", 2.6}, {"zaad", 3}, {"celb", 160}, {"celh", 160}, {"beelden", 32}, {"duur", 1.2}, {"kromme", 1.5}, {"schaal", 64}, {"voetx", .5}, {"voety", .8}, {"ss", 2}, {"rondes", 34}, {"rand", 14}, {"lucht", 0},
    {"op", 7}, {"zwaar", .4}, {"koel", 2.6}, {"roet", .5}, {"roetk", .8}, {"maxs", 1.5}, {"weg", 1.2}, {"weg2", 3}, {"wegna", .5}, {"wegd", 1.4}, {"rem", 1.5}, {"krul", 6}, {"stof", 7}, {"stofr", .9}, {"brand", 6}, {"heet", 1.2}, {"uitz", .6}, {"wind", .12}, {"zwaartekracht", 6}, {"knal", 85}, {"knalt", .07}, {"v0", 7}, {"r0", .13}, {"kernen", 6}, {"straaltjes", 15}, {"adiabaat", 0}, {"verdun", 0}, {"vlek", 0}, {"vanaf", 0}, {"turb", 260}, {"turbt", .4}, {"turbf", 7}, {"knalf", 17}, {"knalr", .8},
    {"dik", 24}, {"ds", 1}, {"dd", .8}, {"dg", 1}, {"dt", .6}, {"fel", 1}, {"gloei", 2.4}, {"straal", 14}, {"fijn", .7}, {"fijnf", 16}, {"fijnt", .35}, {"licht", 1}, {"kroet", 0x3A3531}, {"kstof", 0x8E7A5B}, {"kkorrel", 0x5A4733}, {"korrels", 0}, {"vmin", .6}, {"v1", 6}, {"hoek0", .7}, {"hoek1", 1.52}, {"mm", .5}, {"kr0", .08}, {"stralen", 24}, {"bundel", .1}, {"los", .12}, {"veeg", .012}, {"lus", 0}, {"lust", .8}, {"lusv", .5}, {"lusop", 10}, {"lusin", 60}};
  for(unsigned i = 0; i < sizeof std/sizeof *std; i++) zet(std[i].n, std[i].v);
  for(int i = 3; i < c; i++){ char *q = strchr(a[i], '='); if(!q) continue; *q = 0; zet(a[i], q[1] == '#' ? strtol(q + 2, 0, 16) : atof(q + 1)); }
  nx = nz = par("n"); h = par("breed")/nx; ny = par("hoog")/h; N = nx*ny*nz; sy = nx; sz = (long)nx*ny; zd = par("zaad")*7919 + 13; { F l = sqrtf(.36f + 1.24f*1.24f + .46f*.46f); Zx = -.6f/l; Zy = 1.24f/l; Zz = .46f/l; }
  F **al[] = {&u, &v, &w, &T, &S, &D, &V, &L, &E, &p, &dv, &t1, &t2, &U1, &U2, &U3, &qx, &qy, &qz, &G, &den, &Zo, &AO, &Li, &m1}; for(unsigned i = 0; i < sizeof al/sizeof *al; i++) *al[i] = veld();
  if(par("lucht") > 0){ grond = 0; ybas = -par("hoog")/2; }
  { const F s = par("zaad")*3.7f; for(int k = 0; k < nz; k++) for(int j = 0; j < ny; j++) for(int i = 0; i < nx; i++){ long q = IX(i, j, k); qx[q] = px(i) + 31 + s; qy[q] = py(j) + 17; qz[q] = pz(k) + 53; L[q] = .3f + 1.5f*wolk(px(i)*9 + 1 + s, py(j)*9 + 4, pz(k)*9, 3); } }
  const F yk = grond ? .09f : 0; const int nk = par("kernen"); stralen(par("straaltjes")); if(nk > 0){ kern(0, yk, 0, par("r0"), par("v0"), .2f); for(int i = 1; i < nk; i++){ F t = i*2.4f + R()*.9f, r = par("r0")*(.55f + .6f*R()); zd += 101; kern(cosf(t)*r, yk + (grond ? R()*.09f : (R() - .5f)*.16f), sinf(t)*r, par("r0")*(.45f + .4f*R()), par("v0"), .2f); } }
  if(!strcmp(soort, "mond")){ const F x0 = -par("breed")*.3f; const F r[3][5] = {{1, 0, 0, 1, 1}, {.25f, 0, .97f, .55f, .8f}, {.25f, 0, -.97f, .55f, .8f}}; for(int e = 0; e < 3; e++) for(int k = 1; k < nz - 1; k++) for(int j = 1; j < ny - 1; j++) for(int i = 1; i < nx - 1; i++){ F X = px(i) - x0, Y = py(j), Z = pz(k), a = X*r[e][0] + Y*r[e][1] + Z*r[e][2], L0 = par("r0")*(e ? 1.6f : 3), d = sqrtf(fmaxf(0, X*X + Y*Y + Z*Z - a*a))/(par("r0")*r[e][4]*(.5f + .7f*klem(a/L0, 0, 1))); if(a < -.01f || a > L0) continue; F g = 1 - zacht(.6f, 1.05f, d + .8f*(wolk(X*18 + zd % 77, Y*18, Z*18, 3) - .5f)); if(g <= 0) continue; long q = IX(i, j, k);
      V[q] = fmaxf(V[q], g); T[q] = fmaxf(T[q], g); S[q] = fmaxf(S[q], .3f*g); F s = par("v0")*g*r[e][3]*(.35f + 1.1f*a/L0); u[q] = r[e][0]*s; v[q] = r[e][1]*s; w[q] = r[e][2]*s; } }
  if(!strcmp(soort, "aarde")) kraan(par("korrels"), par("vmin"), par("v1"), par("hoek0"), par("hoek1"), par("mm"), par("kr0"), par("stralen"), par("bundel"), par("los"));
  if(!strcmp(soort, "water")) kraan(par("korrels"), par("vmin"), par("v1"), par("hoek0"), par("hoek1"), par("mm"), par("kr0"), par("stralen"), par("bundel"), par("los"));
  const int CB = par("celb"), CH = par("celh"), B = par("beelden"); const F duur = par("duur"), kt = par("knalt"); uint8_t *im = malloc(CB*CH*4); FILE *f = fopen(a[2], "wb"); int st = 0;
  for(int b = 0; b < B; ){ const F doel = par("vanaf") + (duur - par("vanaf"))*powf((F)b/(B - 1), par("kromme"));
    if(tijd >= doel - 1e-6f){ if(nK) veeg(par("veeg")); beeld(CB, CH, im); fwrite(im, 1, CB*CH*4, f); b++; continue; }
    F dt = tijd < .1f ? 1/200.f : tijd < .3f ? 1/120.f : 1/70.f; if(dt > doel - tijd) dt = doel - tijd + 1e-6f;
    if(tijd < kt){ const F s = par("knal")*(1 - tijd/kt); const F kf = par("knalf"), kr = par("knalr");
      #pragma omp parallel for
      for(long q = 0; q < N; q++) if(V[q] > .05f){ F n = fijnR(qx[q]*kf, qy[q]*kf, qz[q]*kf); E[q] += s*V[q]*mix(1, n, kr); } }
    if(par("lus") > 0){ /* een vuur dat blijft branden: steeds nieuwe brandstof aan de voet */ const F r = par("r0"); for(int k = 1; k < nz - 1; k++) for(int j = 1; j < 5; j++) for(int i = 1; i < nx - 1; i++){ F X = px(i), Z = pz(k), d = hypotf(X, Z)/r; if(d > 1.3f) continue; F g = 1 - zacht(.5f, 1.05f, d + .7f*(wolk(X*9 + 4, tijd*5, Z*9, 3) - .5f)); long q = IX(i, j, k); if(g > 0){ T[q] = fmaxf(T[q], g*par("lust")); V[q] = fmaxf(V[q], par("lusv")*g); v[q] += dt*g*par("lusop"); u[q] -= dt*X*par("lusin"); w[q] -= dt*Z*par("lusin"); } } }
    stap(dt); st++; }
  fclose(f); fprintf(stderr, "%s: %d hokjes, %d stappen, %d beelden %dx%d\n", soort, N, st, B, CB, CH); return 0;
}
