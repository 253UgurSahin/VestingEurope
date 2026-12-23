'use strict';
/* ================= De paddenstoelwolk van de kernbom ================= */
/* Rekent wolken van bollen met ruis erop uit (een 'raymarcher' in een shader), met hetzelfde licht en dezelfde kijkhoek als de
   3D-figuren. Dit draait niet in het spel maar in maakatoom.js; het spel laadt alleen het resultaat, img/atoom.webp. (De gewone explosies komen uit rookkamer.c.)
   Assen: x naar rechts, y omhoog, z naar de kijker toe; de grond is y = 0. */
const VU_FS = `#version 300 es
precision highp float;
uniform vec2 uCel, uVoet; uniform float uS, uK, uAmp, uFq, uUit, uRand, uGrond, uDik, uKorst, uAmb, uVuur; uniform vec3 uMid, uShift, uLicht, uDonker, uL, uHart; uniform vec2 uKring; uniform int uN; uniform vec4 uP[48], uQ[48];
out vec4 o;
float h31(vec3 p){ p = fract(p*vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y)*p.z); }
float ns(vec3 p){ vec3 i = floor(p), f = p - i; f = f*f*f*(f*(f*6. - 15.) + 10.); return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
// bolle ruis: rondingen naar buiten, scherpe plooien naar binnen (zoals een bloemkool). 0 = top, 1 = plooi
const mat3 DR = mat3(.36, .48, -.8, -.8, .6, 0., .48, .64, .6);   // elke laag ruis gedraaid: dan zie je geen raster
float bol(vec3 p){ float s = 0., a = .56; p = DR*p; for(int i = 0; i < 4; i++){ s += a*(1. - abs(ns(p)*2. - 1.)); p = DR*p*2.07 + vec3(3.1, 7.7, 1.3); a *= .48; } return s; }
// afstand tot de wolk (zonder ruis), en de hitte, het roet en het verval ter plekke
float veld(vec3 p, out vec3 q){ float s = 0.; q = vec3(0.); for(int i = 0; i < uN; i++){ float w = exp(-uK*(length(p - uP[i].xyz) - uP[i].w)); s += w; q += w*uQ[i].xyz; } q /= max(s, 1e-9); return -log(max(s, 1e-9))/uK; }
float veld0(vec3 p){ float s = 0.; for(int i = 0; i < uN; i++) s += exp(-uK*(length(p - uP[i].xyz) - uP[i].w)); return -log(max(s, 1e-9))/uK; }
vec3 gloed(float h){   // van dof rood via oranje en geel naar wit
  vec3 c = mix(vec3(.10, .012, .004), vec3(.62, .07, .012), smoothstep(.05, .28, h)); c = mix(c, vec3(1.25, .30, .03), smoothstep(.24, .48, h)); c = mix(c, vec3(1.75, .78, .13), smoothstep(.44, .7, h)); return mix(c, vec3(2.1, 1.75, .95), smoothstep(.68, 1.05, h)); }
void main(){
  float P = .66, cp = cos(P), sp = sin(P); vec2 f = vec2(gl_FragCoord.x, uCel.y - gl_FragCoord.y);
  vec3 b = vec3((f.x - uVoet.x*uCel.x)/uS, 0., 0.) + (uVoet.y*uCel.y - f.y)/uS*vec3(0., cp, -sp), V = vec3(0., sp, cp), H = normalize(uL + V);
  float d = 2.1, A = 0.; vec3 C = vec3(0.); float jit = h31(vec3(f, 1.))*.5;
  for(int i = 0; i < 90; i++){
    if(d < -2.1 || A > .985) break;
    vec3 p = b + V*d, q; float s = veld(p, q);
    if(s > uAmp*1.05 + .03){ d -= max(.02, (s - uAmp)*.85); continue; }
    float n; if(uKring.y > 0.){ float a = uKring.x; vec3 e = (p - uShift)*uFq/uUit + uMid; n = mix(bol(e - vec3(0., a*uKring.y, 0.)), bol(e - vec3(0., (a - 1.)*uKring.y, 0.)), a); } else n = bol((p - uShift)*uFq/uUit + uMid);
    float s2 = s + uAmp*(n - .42) + q.z*(.25 + n*.9)*.6;   // q.z: verval, de wolk lost van de plooien uit op
    float den = clamp(-s2/uRand, 0., 1.); if(p.y < 0.) den *= max(0., 1. + p.y/.05*uGrond);
    float st = .022 + max(0., s2)*.6;
    if(den > .001){
      float e = clamp(-veld0(p + uL*.16)*4.2, 0., 1.), e2 = clamp(-veld0(p + uL*.42)*2.4, 0., 1.), zon = exp(-1.5*e - 1.5*e2), pl = 1. - smoothstep(.3, .92, n);   // schaduw van de wolk op zichzelf, plooien donker
      float up = .5 + .5*clamp((p.y - .1)*1.4, -1., 1.);
      vec3 rk = mix(uDonker, uLicht, q.y) * (uAmb*(.55 + .45*up)*(.3 + .7*pl) + 1.35*zon*(.2 + .8*pl));
      rk += vec3(1., .27, .045)*uVuur*exp(-3.2*max(0., length(p - uHart) - .12))*(.25 + .75*(1. - pl));   // het vuur verlicht de rook van binnenuit
      float h = q.x*1.3 + clamp(-s*2., 0., .35)*q.x + ((1. - pl) - .62)*uKorst*(1.12 - q.x)*min(1., q.x*3.) - .06;   // de toppen koelen het eerst af, in de plooien gloeit het na
      vec3 c = mix(rk, gloed(h), smoothstep(.03, .3, h)); float a = 1. - exp(-den*uDik*st*(1. + 2.5*max(0., h)));
      C += (1. - A)*a*c; A += (1. - A)*a;
    }
    d -= st*(1. + jit*.2); }
  o = vec4(A > 0. ? pow(clamp(C/A, 0., 1.), vec3(1./2.2)) : vec3(0.), A);
}`;
const vuRnd = s => () => (s = (s*1664525 + 1013904223) >>> 0)/4294967296;
const vuMix = (a, b, t) => a + (b - a)*t, vuS = (a, b, t) => { t = Math.max(0, Math.min(1, (t - a)/(b - a))); return t*t*(3 - 2*t); };
const vuLin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16)/255, 2.2));

// ---- de soorten: cel (beeldpunten), beeldjes, schaal, voet, en per tijdstip de bollen [x, y, z, straal, hitte, licht, verval] ----
const VU_UIT = (t, d) => 1 - Math.exp(-t/d);
// de atoombom: vuurbal, dan een paddenstoel met een rollende hoed, een steel en een stofgolf over de grond (eigen plaatje: img/atoom.webp)
const ATOOM = {
  atoom:{cel:224, n:24, s:74, voet:[.5, .8], duur:3.7, zaad:91, bol(t, R){
    const B = [], h = .2 + 1.72*VU_UIT(Math.max(0, t - .1), 1.0), Rk = .1 + .52*VU_UIT(t, .75) + .05*t, dof = vuS(2.7, 5.2, t);
    for(let i = 0; i < 13; i++){ const a = i*Math.PI*2/13 + R()*.3, q = R(); B.push([Math.cos(a)*Rk*(.9 + .2*q), h - .1 + .14*(q - .5), Math.sin(a)*Rk*(.9 + .2*q), (.225 + .07*R())*(.45 + .55*VU_UIT(t, .4)), Math.exp(-Math.pow(t/(1.3 + .35*q), 1.8))*.94, .14 + .4*vuS(.8, 3, t) + .1*q, dof*(.8 + .3*q)]); }
    for(let i = 0; i < 7; i++){ const a = i*2.399, r = Rk*.62*Math.sqrt((i + .5)/7), q = R(); B.push([Math.cos(a)*r, h + .18 + .1*(1 - r/Rk), Math.sin(a)*r, (.25 + .06*q)*(.4 + .6*VU_UIT(t, .4)), Math.exp(-Math.pow(t/(1.1 + .3*q), 1.8))*.96, .2 + .42*vuS(.8, 3, t), dof*(.8 + .3*q)]); }
    for(let i = 0; i < 8; i++){ const f = (i + .2)/8, q = R(); B.push([(q - .5)*.06, f*h, (R() - .5)*.06, (.175 + .12*Math.pow(Math.abs(f - .45)*2, 2)*.5 + .03*q)*(.5 + .5*VU_UIT(t, .3)), Math.exp(-Math.pow(t/(.95 + .5*f), 1.7))*.9, .2 + .34*vuS(.8, 3, t), vuS(2.6, 5, t)*(.8 + .3*q)]); }
    for(let i = 0; i < 20; i++){ const a = i*Math.PI/10 + R()*.2, D = (.1 + .8*VU_UIT(t, .8))*(.9 + .16*R()); B.push([Math.cos(a)*D, .06 + .04*t, Math.sin(a)*D, (.13 + .05*R())*(.35 + .65*VU_UIT(t, .4)) + .035*t, .7*Math.exp(-t/.16), .7 + .2*R(), vuS(2 + .6*R(), 4.6, t)]); }
    return B; }, o:t => ({K:17, amp:.17, fq:4.2, uit:.7 + .5*VU_UIT(t, .7) + .06*t, rand:.035 + .08*vuS(2.4, 3.7, t), dik:32*(1 - .93*vuS(2.6, 3.75, t)), korst:1.1, amb:.36, vuur:1.7*Math.exp(-Math.pow(t/1.35, 1.6)), hart:[0, .1 + 1.6*VU_UIT(t, 1), 0], licht:'#B3A698', donker:'#231D1B', shift:[0, 1.72*VU_UIT(Math.max(0, t - .1), 1.0), 0]})},
};
