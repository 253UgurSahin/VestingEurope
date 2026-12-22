'use strict';
/* ================= Vuur en rook: explosies, inslagen, rookwolken, vlammen ================= */
/* Rekent wolken van bollen met ruis erop uit (een 'raymarcher' in een shader), met hetzelfde licht en dezelfde kijkhoek als de
   3D-figuren. Dit draait niet in het spel maar in maakvuur.js; het spel laadt alleen het resultaat, img/vuur.webp.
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
function vuKnal(o){   // een knal op de grond: flits, vuurbal, dan rook die opstijgt en oplost
  return {cel:128, n:22, s:58, voet:[.5, .82], duur:1.24, puin:12, ...o, bol(t, R){
    const B = [], N = 25, br = o.breed || 1, hg = o.hoogte || 1;
    for(let i = 0; i < N; i++){ const a = i*2.399 + R()*.8, e = .1 + 1.32*Math.pow((i + .5)/N, .75) + R()*.14, far = (.4 + .3*R())*(1 - .28*e/1.4), r1 = .125 + .12*R(), k = VU_UIT(t, .085), op = .56*hg*Math.pow(t, 1.1)*(.35 + e*.65), hot = Math.exp(-Math.pow(t/(.21 + .2*R()), 1.3)), w = R()*6.3;
      B.push([Math.cos(a)*Math.cos(e)*far*k*1.18*br + Math.sin(t*3 + w)*.05*t, .1 + Math.sin(e)*far*k*1.05*hg + op, Math.sin(a)*Math.cos(e)*far*k*br, r1*(.42 + .58*VU_UIT(t, .1)) + .12*t, hot, .06 + .34*vuS(.3, 1.2, t) + .14*R(), vuS(.7 + .3*R(), 1.55, t)*.92]); }
    B.push([0, .16 + .3*t, 0, .24*VU_UIT(t, .05)*(1 - .5*vuS(.3, .9, t)), Math.exp(-Math.pow(t/.4, 1.5))*1.05, .1, vuS(.7, 1.3, t)]);
    for(let i = 0; i < 12; i++){ const a = i*Math.PI/6 + R()*.4, k = VU_UIT(t, .17), D = (.42 + .3*R())*k*br; B.push([Math.cos(a)*D, .05 + .06*t, Math.sin(a)*D, (.085 + .06*R())*(.4 + .6*k) + .06*t, .6*Math.exp(-t/.06), .62 + .25*R(), vuS(.32 + .3*R(), 1.1, t)]); }   // stofkraag over de grond
    return B; }, o:t => ({K:21, amp:.17, fq:4.4, uit:.62 + .7*VU_UIT(t, .16) + .3*t, rand:.035 + .05*vuS(.6, 1.35, t), dik:34*(1 - .72*vuS(.75, 1.35, t)), korst:1.3, amb:.33, vuur:1.5*Math.exp(-Math.pow(t/.36, 1.4)), hart:[0, .2 + .3*t, 0], licht:'#9A9085', donker:'#191616', shift:[0, .56*Math.pow(t, 1.1), 0]})};
}
function vuSpuit(o){   // een granaat in de aarde of in het water: een kraag van stralen die omhoog schiet en weer terugvalt
  return {cel:96, n:14, s:50, voet:[.5, .86], duur:.92, ...o, bol(t, R){
    const B = [], J = o.stralen || 7, kr = o.kracht || 1, f0 = VU_UIT(t, .13);
    for(let j = 0; j < J; j++){ const a = j*2.399 + R()*.5, sch = j ? .2 + .3*R() : .03, v = kr*(j ? .62 + .5*R() : 1.15), dik = (o.dik || .1)*(.85 + .4*R());
      for(let q = 0; q < 5; q++){ const f = (q + .6)/5, h = v*f*f0*1.18 - 1.02*(o.val || 1)*t*t*(.35 + f); B.push([Math.cos(a)*sch*(.25 + f*f*1.25)*f0*1.25, Math.max(-.2, .02 + h), Math.sin(a)*sch*(.25 + f*f*1.25)*f0*1.25, dik*(1.32 - .62*f)*(.5 + .5*f0) + .07*t, (o.heet ?? 1)*Math.exp(-t/.055)*(1.15 - .7*f), (o.toon ?? .25) + .3*R() + .15*f, vuS(.42 + .22*R() + .1*f, 1.3, t)]); } }
    for(let i = 0; i < 10; i++){ const a = i*Math.PI/5 + R()*.3, D = (.16 + .34*VU_UIT(t, .2))*(.85 + .3*R()); B.push([Math.cos(a)*D, .03 + .04*t, Math.sin(a)*D, (.085 + .045*R())*(.45 + .55*f0) + .06*t, 0, .5 + .35*R(), vuS(.46 + .25*R(), 1.3, t)]); }
    return B; }, o:t => ({K:19, amp:.12, fq:6, uit:.8 + .4*t, rand:.035 + .05*vuS(.4, 1, t), dik:30*(1 - .7*vuS(.5, 1, t)), korst:.6, amb:o.amb || .36, vuur:(o.heet ?? 1)*Math.exp(-t/.09), hart:[0, .1, 0], licht:o.licht || '#B08E63', donker:o.donker || '#33261A', shift:[0, .35*t, 0]})};
}
const VUUR = {
  knal: vuKnal({zaad:11}), knal2: vuKnal({zaad:46, breed:.82, hoogte:1.2}),
  aarde: vuSpuit({zaad:21, puin:10, kluit:'#4B3A28', kluitd:'#2C2118'}), water: vuSpuit({zaad:33, heet:0, stralen:7, kracht:1.3, dik:.095, toon:.45, licht:'#F4FAFC', donker:'#7FA6B8', amb:.62}),
  // granaat in de lucht (afweer, neergehaald vliegtuig): klein rond wolkje
  lucht:{cel:64, n:10, s:36, voet:[.5, .56], duur:.76, zaad:52, bol(t, R){ const B = []; for(let i = 0; i < 16; i++){ const a = i*2.399, e = Math.asin(1 - 2*(i + .5)/16), f = (.2 + .16*R())*VU_UIT(t, .06)*1.3; B.push([Math.cos(a)*Math.cos(e)*f, Math.sin(e)*f, Math.sin(a)*Math.cos(e)*f, (.12 + .1*R())*(.4 + .6*VU_UIT(t, .07)) + .08*t, Math.exp(-Math.pow(t/.12, 1.3))*1.1, .1 + .3*t + .1*R(), vuS(.3 + .25*R(), .95, t)]); } return B; }, o:t => ({K:20, amp:.15, fq:4.6, uit:.7 + .5*t, rand:.05, dik:30*(1 - .7*vuS(.4, .9, t)), korst:1.1, amb:.34, vuur:Math.exp(-t/.12), hart:[0, 0, 0], lucht:1, licht:'#8E877E', donker:'#1B1918'})},
  // losse rookwolkjes: het spel laat ze groeien, waaien en vervagen (en kleurt ze als stof)
  rook:{cel:72, n:8, s:44, voet:[.5, .55], duur:1, lus:1, bol(t, R, i){ const B = []; R = vuRnd(900 + i*37); for(let j = 0; j < 12; j++){ const a = j*2.399 + R(), e = Math.asin(1 - 2*(j + .5)/12), f = .24 + .18*R(); B.push([Math.cos(a)*Math.cos(e)*f*1.08, Math.sin(e)*f*.8, Math.sin(a)*Math.cos(e)*f, .2 + .13*R(), 0, .6 + .4*R(), 0]); } return B; }, o:(t, i) => ({K:15, amp:.15, fq:3.1, uit:.8, rand:.2, dik:11, amb:.58, lucht:1, dr:i*2.7, licht:'#F4F1EC', donker:'#A09B95'})},
  // vlam: loopt rond (de ruis schuift omhoog en gaat aan het eind over in het begin)
  vlam:{cel:56, hoog:72, n:12, s:42, voet:[.5, .9], duur:1, lus:1, zaad:61, bol(t, R){ const B = [], T = t*6.2832, tong = (x, z, h, r, p, n) => { for(let j = 0; j < n; j++){ const f = j/(n - 1), l = 1 + .13*Math.sin(T + p) + .06*Math.sin(2*T + p*2); B.push([x*(1 - .3*f) + (Math.sin(T + p - f*3)*.09 + Math.sin(2*T + p - f*4)*.04)*f, .05 + f*h*l, z, r*(.72 + .5*f)*(1 - Math.pow(f, 1.3)*.95), .5 - .25*f, .1, 0]); } };
    tong(0, 0, 1.16, .2, 0, 9); tong(-.19, .04, .66, .13, 2.2, 6); tong(.2, .05, .8, .13, 4.1, 6); tong(.05, .12, .46, .13, 1.2, 5); return B; }, o:t => ({K:26, amp:.1, fq:4.6, uit:1, rand:.06, dik:22, korst:.45, amb:.3, vuur:0, licht:'#5A3A28', donker:'#2A1408', kring:t, stijg:2.2})},
  // mondingsvuur: wijst naar rechts, het spel draait het in de goede richting
  mond:{cel:64, hoog:40, n:4, s:44, voet:[.12, .5], duur:.16, lus:1, zaad:71, bol(t, R, i){ const B = [], L = [.62, 1, .8, .5][i], h = [1.15, 1, .72, .5][i]; for(let j = 0; j < 9; j++){ const f = j/8; B.push([f*L*.95 + .04, (R() - .5)*.1*f, (R() - .5)*.12*f, (.1 + .1*Math.sin(Math.min(1, f*1.7)*Math.PI*.8))*(1 - f*.75)*(i > 2 ? .75 : 1), h*(1 - .5*f), .3, i > 1 ? .3*i*f : 0]); } for(const q of [-1, 1]) for(let j = 0; j < 3; j++) B.push([.1 + j*.07*L, q*(.07 + j*.075)*L, 0, .075 - j*.02, h*(.9 - .2*j), .3, 0]); return B; }, o:(t, i) => ({K:24, amp:.09, fq:6, uit:1, rand:.05, dik:26, korst:.3, amb:.3, lucht:1, dr:i*1.7, licht:'#8A7C70', donker:'#3A322C'})},
};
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
