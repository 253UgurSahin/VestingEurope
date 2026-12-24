'use strict';
/* ================= figuren in echt 3D ================= */
/* Tekent legers, schepen, vliegtuigen en alles wat brandt met de grafische kaart (WebGL 2), op een eigen laag boven de kaart. Daardoor draait
   een toren vloeiend naar zijn doel, slaat een loop terug, veert een tank op zijn rupsen en loopt elke soldaat zelf. De modellen staan als
   driehoeken in img/figuren.json (tools/objecten/maak3d.js), de houdingen van de soldaten in 09e-houding.js, en wat er te schieten valt in
   15a-strijd.js. Zelfde licht, verf en kijkhoek als de plaatjes van 09c-beweging.js.
   Kan het apparaat dit niet (geen WebGL 2, alleen software, of te traag), dan tekent het spel vanzelf de plaatjes. SET.gl: 1 = altijd, 0 = nooit.
   Plekken: x en y zijn schermpixels op de grond, h = hoogte in pixels. In de ruimte is dat X = x, Y = h, Z = y/BWSP; de camera kijkt schuin omlaag. */
const FG = {c:$('gl'), top:$('top'), g:null, stand:0, kw:0, q:1, t:0, vuil:false, lijst:[], lucht:[], vloot:[], M:{}, licht:[], actief:false, cam:null, duur:2, t0:0, som:0, tel:0, traag:0};   // stand: 0 = nog niet geprobeerd, 1 = laadt, 2 = klaar, -1 = kan niet. kw = 0 mooi, 1 minder fijn, 2 zuinig
const tctx = FG.top.getContext('2d');
const fgAan = () => FG.stand === 2 && SET.gl !== 0 && SET.o3 !== false;
const FGST = 24, fgLijst = () => ({d:new Float32Array(FGST*256), n:0, k:[]}), FGG = fgLijst(), FGL = fgLijst();   // alles wat plat is: op de grond, en in de lucht

/* ---- shaders ---- */
const FG_KOP = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DShadow;
const float SP = .6131, CP = .79, PI = 3.14159265;
uniform vec4 uS, uZ;   // scherm: breed, hoog, 1/diepte, voorschot · schaduwkaart: breed, hoog, rand, 1/beeldpunten
uniform vec4 uLi[8]; uniform float uLk[8]; uniform int uLn;   // explosies die licht geven
vec4 beeld(vec2 s, float d){ return vec4(2.*s.x/uS.x - 1., 1. - 2.*s.y/uS.y, 1. - 2.*(d + uS.w)*uS.z, 1.); }
vec3 zplek(vec3 w){ return vec3((vec2(w.x + .4839*w.y, (w.z - .371*w.y)*SP) + uZ.z)/uZ.xy, 1. - clamp(w.y + 20., 0., 420.)/420.); }
`;
const FG_FLITS = `vec3 flits(vec3 w, vec3 n, float r){ vec3 s = vec3(0.); for(int i = 0; i < 8; i++){ if(i >= uLn) break; vec3 d = uLi[i].xyz - w; float l = length(d), a = max(0., 1. - l/uLi[i].w); s += a*a*uLk[i]*mix(1., max(0., dot(n, d/max(l, .01))), r); } return s*vec3(1., .6, .27); }
`;
// een model: eerst de losse delen (toren, loop, of de botten van een soldaat), dan de vering, dan de plek op de kaart
const FG_LIJF = `layout(location=0) in vec4 aP; layout(location=1) in vec4 aN; layout(location=2) in float aD;
layout(location=3) in vec4 i0; layout(location=4) in vec4 i1; layout(location=5) in vec4 i2; layout(location=6) in vec4 i3; layout(location=7) in vec4 i4;   // plek en maat · draaiing · landkleur en dekking · toren, terugslag, rupsen · helling, rol, wrak, zaad
uniform float uR, uW; uniform int uK; uniform vec4 uV[5]; uniform highp sampler2D uB;
void draai(inout vec3 p, inout vec3 n, vec3 o, float a){ float c = cos(a), s = sin(a); p -= o; p = vec3(c*p.x + s*p.z, p.y, c*p.z - s*p.x) + o; n = vec3(c*n.x + s*n.z, n.y, c*n.z - s*n.x); }
void kantel(inout vec3 p, inout vec3 n, vec3 o, float a){ float c = cos(a), s = sin(a); p -= o; p = vec3(c*p.x - s*p.y, s*p.x + c*p.y, p.z) + o; n = vec3(c*n.x - s*n.y, s*n.x + c*n.y, n.z); }
void rol(inout vec3 p, inout vec3 n, float a){ float c = cos(a), s = sin(a); p = vec3(p.x, c*p.y - s*p.z, s*p.y + c*p.z); n = vec3(n.x, c*n.y - s*n.z, s*n.y + c*n.z); }
vec3 qrot(vec4 q, vec3 v){ return v + 2.*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
void lijf(out vec3 w, out vec3 n){
  vec3 p = aP.xyz*uR; vec2 e = aN.xy/45. - 1.; n = vec3(e.x, 1. - abs(e.x) - abs(e.y), e.y); if(n.y < 0.) n.xz = (1. - abs(e.yx))*vec2(e.x < 0. ? -1. : 1., e.y < 0. ? -1. : 1.); n = normalize(n);
  int d = int(aD + .5);
  if(uK == 5){ int b = (d - 1)*3, r = int(i3.x + .5); vec4 a = texelFetch(uB, ivec2(b, r), 0), c = texelFetch(uB, ivec2(b + 1, r), 0), f = texelFetch(uB, ivec2(b + 2, r), 0), P = vec4(p, 1.); p = vec3(dot(a, P), dot(c, P), dot(f, P)); n = vec3(dot(a.xyz, n), dot(c.xyz, n), dot(f.xyz, n)); }
  else if(d > 0){
    if(uK == 4){ vec4 v = uV[d - 1]; draai(p, n, v.xyz, clamp(mod(i3.x - v.w + PI, 2.*PI) - PI, -2.3, 2.3)*i3.z); }
    else if(uK == 2) p -= vec3(cos(uV[0].w), sin(uV[0].w), 0.)*i3.y;
    else if(uK == 1){ if(d == 2) p.x -= i3.y; draai(p, n, uV[0].xyz, i3.x); if(i4.z > .5){ kantel(p, n, uV[0].xyz, i3.w); p.y += i3.z; } }   // bij een wrak kan de toren eraf vliegen
    else if(uK == 3){ if(d == 2){ p -= vec3(cos(uV[1].w), sin(uV[1].w), 0.)*i3.y; kantel(p, n, uV[1].xyz, i3.z); } draai(p, n, uV[0].xyz, i3.x); }
  }
  if(uK < 4){ float v = smoothstep(.1, .42, p.y); kantel(p, n, vec3(0.), i4.x*v); rol(p, n, i4.y*v); }   // vering: de bak beweegt, de rupsen en wielen blijven staan
  w = qrot(i1, p)*i0.w + vec3(i0.x, i0.z, i0.y/SP); n = qrot(i1, n);
}
`;
const FG_VS = FG_KOP + FG_FLITS + FG_LIJF + `uniform highp sampler2D uM;
out vec3 vN, vM, vZ, vG; out vec4 vC; flat out vec4 vA, vB, vD, vE; flat out float vW;
void main(){
  vec3 w, n; lijf(w, n); int m = int(aN.w + .5); vA = texelFetch(uM, ivec2(m, 0), 0); vB = texelFetch(uM, ivec2(m, 1), 0); vD = texelFetch(uM, ivec2(m, 2), 0); vE = i2; vW = i4.z;
  vN = n; vM = aP.xyz*uR + (uK == 5 ? aD*1.7 : 0.); float r = aP.w*uW, t = vB.w; vC = vec4(aN.z/90., r, 0., 0.); if(t > 3.5 && t < 4.5) vC.y = r + (aP.z > 0. ? i3.w : i3.z);
  if(t > 4.5 && t < 5.5) vC = vec4(vC.x, i3.w, r > .5 && r < 2.5 ? 1. : -1., r > 1.5 ? 1. : -1.);
  vG = flits(w, n, .8); vZ = zplek(w + n*1.3*uZ.w); vZ.z -= .0016; gl_Position = beeld(vec2(w.x, w.z*SP - w.y*CP), w.y*SP + w.z*CP);
}`;
const FG_ZVS = FG_KOP + FG_LIJF + `void main(){ vec3 w, n; lijf(w, n); vec3 z = zplek(w); gl_Position = i2.w < .5 ? vec4(2., 2., 2., 1.) : vec4(z*2. - 1., 1.); }`;
const FG_ZFS = `#version 300 es
precision mediump float; void main(){}`;
const FG_ZON = `uniform mediump sampler2DShadow uK2; uniform float uZt;
float zon(vec3 z, float r){ vec2 p = vec2(uZ.w)/uZ.xy*r; if(uZt < .5) return texture(uK2, z); float s = 0.; for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++) s += texture(uK2, z + vec3(vec2(i, j)*p, 0.)); return s/9.; }
`;
// verf, vlekken, stof en licht: dezelfde sommen als in tools/objecten/teken.js, met de ruis uit een klein 3D-plaatje
const FG_FS = FG_KOP + FG_ZON + `uniform sampler3D uN; uniform float uT; uniform int uGl, uK;
in vec3 vN, vM, vZ, vG; in vec4 vC; flat in vec4 vA, vB, vD, vE; flat in float vW; out vec4 o;
const vec3 L = vec3(-.41322, .85399, .31680), H = vec3(-.24010, .85247, .64312), STOF = vec3(.26920, .20065, .10685);
float w2(vec3 p){ return texture(uN, p/8.).r; } float w3(vec3 p){ return texture(uN, p/8.).g; }
float zacht(float a, float b, float x){ float t = clamp((x - a)/(b - a), 0., 1.); return t*t*(3. - 2.*t); }
void main(){
  if(vE.a < .995){ vec2 q = floor(gl_FragCoord.xy) + 5.588238*mod(floor(uT*.06), 64.); if(vE.a <= fract(52.9829189*fract(dot(q, vec2(.06711056, .00583715)))) + .01) discard; }   // vervagen: fijne korrel die elk beeld verspringt, dat oogt als echt doorzichtig
  float t = vB.w; if(uGl == 1){   // propeller: een waas met de bladen erin, en stil op het vliegveld gewoon drie bladen
    float r = length(vC.zw), h = atan(vC.w, vC.z), a; if(r > 1.) discard; float bl = pow(abs(cos(1.5*(h - uT*vC.y*.021))), vC.y > .5 ? 5. : 90.); a = vC.y > .5 ? .13 + .3*bl : bl*.9; a *= smoothstep(1., .93, r)*smoothstep(.02, .1, r); o = vec4(vec3(.2, .2, .21)*a, a)*vE.a; return; }
  vec3 N = normalize(vN); float nv = N.y*SP + N.z*CP; if(nv < 0.){ N = -N; nv = -nv; }
  vec3 c = vA.rgb, m = vM; float k = vA.a, f = 1., ao = vC.x;
  if(uK == 5){ if(k > .05){ c = mix(c*1.25, (vE.rgb*.8 + .035)*(k > .15 ? 1. : k > .13 ? .55 : .66), .84); k = 0.; } else c *= 1.35; } else if(uK < 4) k *= 2.4;   // het uniform helemaal in de landskleur, voertuigen een stevige zweem: zo zie je in één keer wie wie is
  if(t < .5){}
  else if(t < 1.5 || t > 6.5){ if(vD.a > 0.) c = mix(c, vD.rgb, zacht(.5, .57, w2(m*1.9 + vec3(11., 0., 4.)))*vD.a); f = .8 + .4*w3(m*9.); if(t < 2.){ float s = zacht(.5, .02, m.y)*(.3 + .7*w2(m*vec3(5., 8., 5.)))*.6; c = mix(c, STOF, s); k *= 1. - s; } }
  else if(t < 2.5){ f = .7 + .6*w2(m*13.); c = mix(c, STOF, .5*zacht(.42, 0., m.y)*w2(m*6. + vec3(3., 0., 0.))); }
  else if(t < 3.5) f = .78 + .44*w3(m*13.);
  else if(t < 4.5){ float s = fract(vC.y*7.32); f = (.5 + .75*smoothstep(.08, .3, s)*smoothstep(1., .72, s))*(.8 + .4*w2(m*13.)); ao *= .6 + .4*smoothstep(.05, .25, s); c = mix(c, STOF, .4*zacht(.42, 0., m.y)); }   // schakels van de rups: ze lopen mee
  if(vW > .5){ float s = w3(m*4.); c = mix(c*.14, vec3(.075, .032, .014), .55*zacht(.5, .7, s)); k *= .12; }   // uitgebrand: roet en roest
  float nl = dot(N, L), z = nl > 0. ? zon(vZ, 1.) : 0., up = N.y*.5 + .5, sky = .66*ao*up, gr = .25*(1. - up)*(.35 + .65*ao), d = 1.36*max(0., nl)*z;
  float rim = pow(1. - nv, 4.)*.05*ao, sp = vB.x*pow(max(0., dot(N, H)), vB.y)*z*1.5*(vW > .5 ? .3 : 1.) + rim*(.3 + vB.x*3.);
  vec3 li = vec3(d*1.06 + sky*.9 + gr*1.06, d + sky*.98 + gr*.96, d*.88 + sky*1.14 + gr*.8) + vB.z; li += vG*2.6;
  vec3 q = (c*li + vE.rgb*k*dot(li, vec3(.3333)))*f + sp; o = vec4(pow(max(q, 0.), vec3(.4545)), 1.);
}`;
// alles wat plat is: beeldjes uit vuur.webp, gloed, lichtsporen, kraters, sporen, schuim en schaduw op de grond
const FG_PVS = FG_KOP + FG_FLITS + `layout(location=0) in vec4 s0; layout(location=1) in vec4 s1; layout(location=2) in vec4 s2; layout(location=3) in vec4 s3; layout(location=4) in vec4 s4; layout(location=5) in vec4 s5;
out vec2 vU, vU2, vQ; out vec3 vZ; flat out vec4 vK, vX; flat out vec2 vF;   // plek, hoogte, draaiing · vak · beeldje · verschuiving naar het volgende beeldje, menging, soort · kleur · optellen, naar voren, zaad, extra
void main(){
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1), b = mix(s1.xy, s1.zw, c); float cs = cos(s0.w), sn = sin(s0.w); b = vec2(cs*b.x - sn*b.y, sn*b.x + cs*b.y);
  vec2 p = vec2(s0.x + b.x, s0.y - s0.z*CP + b.y); float Z = s0.y/SP, d = b.y < 0. ? (s0.z - b.y/CP)*SP + Z*CP : s0.z*SP + (Z + b.y/SP)*CP;
  vU = mix(s2.xy, s2.zw, c); vU2 = vU + s3.xy; vF = s3.zw; vQ = c*2. - 1.; vK = s4; vX = s5; vZ = vec3((p + uZ.z)/uZ.xy, 1. - 20./420. - .0022);
  if(s3.w < .5 && s5.x < .5) vK.rgb *= 1. + 1.5*flits(vec3(s0.x, s0.z - min(s1.y + s1.w, 0.)*.6, Z), vec3(0.), 0.);   // rook licht op naast een explosie
  gl_Position = beeld(p, d + s5.y);
}`;
const FG_PFS = FG_KOP + FG_ZON + `uniform sampler2D uA; uniform sampler3D uN;
in vec2 vU, vU2, vQ; in vec3 vZ; flat in vec4 vK, vX; flat in vec2 vF; out vec4 o;
void main(){
  float s = vF.y, r = length(vQ), a = vK.a; vec4 q;
  if(s < .5){ q = texture(uA, vU); if(vF.x > 0.) q = mix(q, texture(uA, vU2), vF.x); q.rgb *= vK.rgb; q *= a; }
  else if(s < 1.5){ float g = max(0., 1. - r); g *= g; vec3 c = mix(vK.rgb, vec3(1., .97, .88), g*g); q = vec4(c*g*a, g*a); }   // gloed
  else if(s < 2.5){ float b = 1. - smoothstep(.25, 1., abs(vQ.y)), l = vQ.x*.5 + .5; b *= smoothstep(0., .5, l + vX.w)*(1. - smoothstep(.9, 1., l)); q = vec4(vK.rgb, 1.)*a*b; }   // lichtspoor: vooraan het felst
  else if(s < 3.5){ float b = exp(-pow((r - .86)/.075, 2.))*a*(.6 + .8*texture(uN, vec3(vQ*.9 + vX.z, .3)).r); q = vec4(vK.rgb, 1.)*b; }   // schokgolf
  else if(s < 4.5){ float n = texture(uN, vec3(vQ*.33 + vX.z*1.7, vX.z)).g, h = atan(vQ.y, vQ.x), st = texture(uN, vec3(cos(h), sin(h), vX.z*3.)*.42).r, R = r + (n - .5)*.7 + (st - .5)*.75, b = 1. - smoothstep(.25, .82, R), rand = smoothstep(.2, .34, r)*(1. - smoothstep(.36, .56, r + (n - .5)*.3)); vec3 c = mix(vec3(.05, .036, .024), vec3(.33, .26, .17), rand*.55); q = vec4(c, 1.)*b*a; }   // krater: zwart hart, opgeworpen rand, stralen
  else if(s < 5.5){ float b = max(0., 1. - r*r); q = vec4(0., 0., 0., b*b*a); }   // donkere plek onder een voertuig
  else if(s < 6.5){ float b = 1. - smoothstep(.1, 1., r), n = texture(uN, vec3(vU, vX.z)).g; b *= smoothstep(.2, .74, n + b*.3); q = vec4(vK.rgb, 1.)*a*b; }   // schuim
  else if(s < 7.5){ float b = 1. - smoothstep(.55, 1., abs(vQ.y)); q = vec4(vK.rgb, 1.)*a*b*(.72 + .5*texture(uN, vec3(vU*.7, .5)).r); }   // rupsspoor
  else { float z = 1. - zon(vZ, 1.7); q = vec4(0., 0., 0., z*a); if(q.a < .004) discard; }   // de schaduw op de grond
  o = vec4(q.rgb, q.a*(1. - vX.x));
}`;

/* ---- opstarten ---- */
const FGSOORT = {tank:1, kanon:2, aa:3, truck:0, dd:4, cr:4, bb:4, sub:4, man:5}, FGT = {verf:1, rups:2, doek:3, schakel:4, prop:5}, FGHOOG = {tank:.95, kanon:.9, aa:1.6, truck:.9, man:1, boot:.6, kon:.9, dd:.7, cr:.9, bb:1.1, sub:.4, fi:.4, cas:.4, bo:.5, scherm:1.2};
function fgProg(g, vs, fs){
  const p = g.createProgram(), S = [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]].map(([t, s]) => { const h = g.createShader(t); g.shaderSource(h, s); g.compileShader(h); g.attachShader(p, h); return h; }); g.linkProgram(p);
  if(!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error('3D-laag: ' + g.getProgramInfoLog(p) + S.map(h => g.getShaderInfoLog(h)).join(' ')); const u = {}; for(let i = g.getProgramParameter(p, g.ACTIVE_UNIFORMS) - 1; i >= 0; i--){ const a = g.getActiveUniform(p, i).name.replace('[0]', ''); u[a] = g.getUniformLocation(p, a); } return {p, u};
}
const fgKan = () => { try{ return !!window.WebGL2RenderingContext && SET.gl !== 0 && SET.o3 !== false; }catch(e){ return false; } };
function fgLaad(){   // ophalen en klaarzetten; lukt het niet, dan blijven het plaatjes
  if(FG.stand || !fgKan()) return; FG.stand = 1; let g = null; const w = fgWeet(); FG.kw = SET.gl === 1 ? 0 : Math.min(w, 2); if(w > 2 && SET.gl !== 1){ FG.stand = -1; return; }
  try{ g = FG.c.getContext('webgl2', {alpha:true, antialias:true, depth:true, stencil:true, premultipliedAlpha:true, failIfMajorPerformanceCaveat:SET.gl !== 1}); }catch(e){}
  if(g && SET.gl !== 1){ const x = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); if(/swiftshader|llvmpipe|softpipe|software|basic render/i.test(n)){ const w = g.getExtension('WEBGL_lose_context'); if(w) w.loseContext(); g = null; } }   // zonder echte grafische kaart zijn de plaatjes sneller
  if(!g){ FG.stand = -1; return; }
  FG.g = g; 
  // de grafische kaart is vastgelopen: voortaan zuiniger, en gebeurt het vaker, dan blijven het plaatjes
  FG.c.addEventListener('webglcontextlost', e => { e.preventDefault(); FG.stand = -1; FG.g = null; FG.weg = (FG.weg || 0) + 1; if(!document.hidden){ FG.kw = Math.min(2, FG.kw + 1); fgOnthoud(FG.weg > 2 ? 3 : FG.kw); } hstWeg(); fgMaat(); overDirty = true; });
  FG.c.addEventListener('webglcontextrestored', () => { FG.g = FG.c.getContext('webgl2'); FG.bA = null; if(FG.bron && FG.weg < 3) fgBegin(FG.bron); });
  fetch('img/figuren.json').then(r => r.ok ? r.json() : Promise.reject(new Error('img/figuren.json: ' + r.status))).then(j => { FG.bron = j; fgBegin(j); }).catch(e => { FG.stand = -1; console.warn('[Vesting Europa] geen 3D-laag:', e); });
}
// hoe snel is dit apparaat? Haalt het de vloeiende beweging niet, dan wordt er eerst minder fijn getekend, en daarna gaat het terug naar de plaatjes.
// Dat wordt drie dagen onthouden, daarna mag het één stap mooier geprobeerd worden
const fgWeet = () => { try{ const q = JSON.parse(localStorage.getItem('ve_3d') || '{}'); return !q.kw ? 0 : Date.now() - q.t > 2592e5 ? q.kw - 1 : q.kw; }catch(e){ return 0; } }, fgOnthoud = kw => { try{ localStorage.setItem('ve_3d', JSON.stringify({kw, t:Date.now()})); }catch(e){} };
function fgTempo(t){
  const d = t - FG.t0; FG.t0 = t; if(SET.gl === 1) return; if(d > 300 && d < 4000 && FG.actief && !document.hidden){ FG.schok = (FG.schok || 0) + 1; if(FG.schok > 7 && FG.kw < 2){ FG.schok = 0; FG.kw++; fgOnthoud(FG.kw); fgMaat(); } } else if(FG.schok) FG.schok = Math.max(0, FG.schok - .02);   // telkens lang vast: ook dan zuiniger
  if(d > 300 || d <= 0 || !FG.actief || document.hidden){ FG.som = FG.tel = 0; return; }   // net terug, of er beweegt niets: dan zegt het niets
  FG.som += d; if(++FG.tel < 40) return; const g = FG.som/FG.tel; FG.som = FG.tel = 0; FG.traag = g > 28 ? FG.traag + 1 : 0; if(FG.traag < 2) return; FG.traag = 0;   // twee keer achter elkaar minder dan 36 beelden per seconde
  if(FG.kw < 2){ FG.kw++; fgOnthoud(FG.kw); fgMaat(); } else if(g > 60){ fgOnthoud(3); FG.stand = -1; fgMaat(); overDirty = true; }
}
function fgBegin(j){ try{ fgBouw(FG.g, j); FG.stand = 2; }catch(e){ FG.stand = -1; console.warn('[Vesting Europa] geen 3D-laag:', e); } fgMaat(); overDirty = true; }
function fgUitpak(m){   // de letters uit figuren.json weer als getallen (zie maak3d.js)
  const L = (s, i) => { const c = s.charCodeAt(i); return c > 92 ? c - 36 : c - 35; }, W = (s, i) => L(s, i)*91 + L(s, i + 1), n = m.n, b = new ArrayBuffer(n*16), a = new Int16Array(b), u = new Uint8Array(b), o = [0, 0, 0];
  for(let i = 0; i < n; i++) for(let e = 0; e < 3; e++){ const z = W(m.p, i*6 + e*2); o[e] = ((o[e] + (z & 1 ? -(z + 1)/2 : z/2) + 4096) % 8192 + 8192) % 8192 - 4096; a[i*8 + e] = o[e]; }
  for(let i = 0; i < n; i++){ a[i*8 + 3] = m.w ? Math.round(W(m.w, i*2)/8280*4095) : 0; u[i*16 + 8] = L(m.m, i*2); u[i*16 + 9] = L(m.m, i*2 + 1); u[i*16 + 10] = L(m.a, i); }
  for(let r = 0, i = 0; r < m.t.length; r += 3) for(let q = m.t[r + 2]; q > 0; q--, i++){ u[i*16 + 11] = m.t[r]; u[i*16 + 12] = m.t[r + 1]; }
  const ix = []; let hoog = 0; for(let i = 0; i < m.i.length;){ let d = 0, c; while((c = L(m.i, i++)) === 90) d += 90; d += c; ix.push(hoog - d); if(!d) hoog++; } return {b, ix:new Uint16Array(ix)};
}
function fgBouw(g, j){
  FG.P = fgProg(g, FG_VS, FG_FS); FG.PZ = fgProg(g, FG_ZVS, FG_ZFS); FG.PP = fgProg(g, FG_PVS, FG_PFS);
  const tex = (eenheid, soort, f, wrap, min, mag) => { const t = g.createTexture(); g.activeTexture(g.TEXTURE0 + eenheid); g.bindTexture(soort, t); f(); g.texParameteri(soort, g.TEXTURE_WRAP_S, wrap); g.texParameteri(soort, g.TEXTURE_WRAP_T, wrap); if(soort === g.TEXTURE_3D) g.texParameteri(soort, g.TEXTURE_WRAP_R, wrap); g.texParameteri(soort, g.TEXTURE_MIN_FILTER, min); g.texParameteri(soort, g.TEXTURE_MAG_FILTER, mag); return t; };
  // 0 = vuur.webp (komt later), 1 = ruis, 2 = materialen, 3 = botten, 4 = schaduwkaart
  FG.tA = null; FG.tN = tex(1, g.TEXTURE_3D, () => { g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texImage3D(g.TEXTURE_3D, 0, g.RG8, 32, 32, 32, 0, g.RG, g.UNSIGNED_BYTE, fgRuis()); g.generateMipmap(g.TEXTURE_3D); g.pixelStorei(g.UNPACK_ALIGNMENT, 4); }, g.REPEAT, g.LINEAR_MIPMAP_LINEAR, g.LINEAR);
  const nm = j.mat.length, md = new Float32Array(nm*12); j.mat.forEach((m, i) => { md.set([...m.c, m.l], i*4); md.set([m.s, m.g, m.e, m.t === 'verf' && m.z ? 7 : FGT[m.t] || 0], (nm + i)*4); md.set(m.d ? [...m.d, m.v] : [0, 0, 0, 0], (2*nm + i)*4); });
  FG.tM = tex(2, g.TEXTURE_2D, () => g.texImage2D(g.TEXTURE_2D, 0, g.RGBA32F, nm, 3, 0, g.RGBA, g.FLOAT, md), g.CLAMP_TO_EDGE, g.NEAREST, g.NEAREST);
  hdBlok(); FG.bot = new Float32Array(156*FGMAN); FG.tB = tex(3, g.TEXTURE_2D, () => g.texImage2D(g.TEXTURE_2D, 0, g.RGBA32F, 39, FGMAN, 0, g.RGBA, g.FLOAT, null), g.CLAMP_TO_EDGE, g.NEAREST, g.NEAREST); FG.nb = 0;
  FG.tK = null; FG.fK = g.createFramebuffer(); FG.zm = [0, 0];
  FG.M = {}; for(const k in j.mod){
    const m = j.mod[k], {b, ix} = fgUitpak(m), v = g.createVertexArray(), vb = g.createBuffer(), ib = g.createBuffer(), xb = g.createBuffer(); g.bindVertexArray(v);
    g.bindBuffer(g.ARRAY_BUFFER, vb); g.bufferData(g.ARRAY_BUFFER, b, g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 4, g.SHORT, false, 16, 0); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 4, g.UNSIGNED_BYTE, false, 16, 8); g.enableVertexAttribArray(2); g.vertexAttribPointer(2, 1, g.UNSIGNED_BYTE, false, 16, 12);
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib); g.bufferData(g.ELEMENT_ARRAY_BUFFER, ix, g.STATIC_DRAW); g.bindBuffer(g.ARRAY_BUFFER, xb); for(let i = 0; i < 5; i++){ g.enableVertexAttribArray(3 + i); g.vertexAttribPointer(3 + i, 4, g.FLOAT, false, 80, i*16); g.vertexAttribDivisor(3 + i, 1); }
    const piv = new Float32Array(20); m.d.forEach((d, i) => { if(k !== 'man' && i < 5) piv.set([d[2], d[3], d[4], FGSOORT[k] === 4 ? d[5] : d[6]], i*4); });
    FG.M[k] = {k, v, xb, n:0, u:0, d:new Float32Array(20*16), r:m.r, w:m.w ? m.wm : 0, vol:ix.length - m.g, glas:m.g, lod:m.l, soort:FGSOORT[k] ?? 6, piv, hoog:FGHOOG[k] || 1};
  }
  FG.vP = g.createVertexArray(); g.bindVertexArray(FG.vP); FG.bP = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, FG.bP); for(let i = 0; i < 6; i++){ g.enableVertexAttribArray(i); g.vertexAttribPointer(i, 4, g.FLOAT, false, FGST*4, i*16); g.vertexAttribDivisor(i, 1); } g.bindVertexArray(null);
}
const FGMAN = 512;   // hooguit zoveel soldaten tegelijk in beeld
function fgRuis(){   // wolkenruis van 32x32x32 die naadloos rondloopt: r = twee lagen, g = drie lagen over elkaar
  const N = 32, uit = new Uint8Array(N*N*N*2), h = (a, b, c, n) => { a &= n - 1; b &= n - 1; c &= n - 1; let q = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c + n*7, 1274126177) | 0; q = Math.imul(q ^ q >>> 13, 1103515245); return ((q ^ q >>> 16) >>> 0)/4294967296; }, z = t => t*t*(3 - 2*t), m = (a, b, t) => a + (b - a)*t;
  const laag = (x, y, w, n) => { const s = n/N, X = x*s, Y = y*s, W = w*s, a = X | 0, b = Y | 0, c = W | 0, u = z(X - a), v = z(Y - b), t = z(W - c); return m(m(m(h(a, b, c, n), h(a + 1, b, c, n), u), m(h(a, b + 1, c, n), h(a + 1, b + 1, c, n), u), v), m(m(h(a, b, c + 1, n), h(a + 1, b, c + 1, n), u), m(h(a, b + 1, c + 1, n), h(a + 1, b + 1, c + 1, n), u), v), t); };
  for(let c = 0, i = 0; c < N; c++) for(let b = 0; b < N; b++) for(let a = 0; a < N; a++, i += 2){ const p = laag(a, b, c, 8), q = laag(a, b, c, 16), r = h(a, b, c, 32); uit[i] = 255*(p*2 + q)/3; uit[i + 1] = 255*(p*4 + q*2 + r)/7; } return uit;
}
// de maat van de laag: op een gewoon scherm wat fijner dan de pixels (dat is rustiger bij bewegen), en minder fijn op een traag apparaat
function fgMaat(){
  const aan = fgAan(); FG.c.hidden = !aan; const w = aan ? Math.round(CW*Q2) : 1, h = aan ? Math.round(CH*Q2) : 1; if(FG.top.width !== w || FG.top.height !== h){ FG.top.width = w; FG.top.height = h; } if(!aan){ if(FG.c.width > 1 && FG.g){ FG.c.width = FG.c.height = 1; } return; }
  const dpr = Math.min(devicePixelRatio || 1, 3), q = Math.min(Math.max(dpr, 1.5), isTouch ? 2 : 2.5, Math.sqrt((isTouch ? 2.2e6 : 3.2e6)/(CW*CH)))*[1, .8, .62][FG.kw]; FG.q = Math.max(q, .6);
  const a = Math.round(CW*FG.q), b = Math.round(CH*FG.q); if(FG.c.width !== a || FG.c.height !== b){ FG.c.width = a; FG.c.height = b; } FG.vuil = true;
}

/* ---- wat er in dit beeld getekend wordt ---- */
const FGK = new Map(), fgKleur = k => { let c = FGK.get(k); if(!c) FGK.set(k, c = [1, 3, 5].map(i => parseInt(k.slice(i, i + 2), 16)/255)); return c; };   // '#rrggbb' → 0..1
const FGKL = new Map(), fgLin = k => { let c = FGKL.get(k); if(!c) FGKL.set(k, c = fgKleur(k).map(v => Math.pow(v, 2.2))); return c; };
function fgPlat(L, x, y, h, ri, x0, y0, x1, y1, uv, du, dv, mx, soort, kl, a, op, vr, z, ex){   // één plat vlak erbij
  let i = L.n*FGST; if(i + FGST > L.d.length){ const d = new Float32Array(L.d.length*2); d.set(L.d); L.d = d; } const d = L.d; L.k[L.n++] = y/BWSP*BWCP + h*BWSP + vr;
  d[i] = x; d[i+1] = y; d[i+2] = h; d[i+3] = ri; d[i+4] = x0; d[i+5] = y0; d[i+6] = x1; d[i+7] = y1; d[i+8] = uv[0]; d[i+9] = uv[1]; d[i+10] = uv[2]; d[i+11] = uv[3]; d[i+12] = du; d[i+13] = dv; d[i+14] = mx; d[i+15] = soort;
  d[i+16] = kl[0]; d[i+17] = kl[1]; d[i+18] = kl[2]; d[i+19] = a; d[i+20] = op; d[i+21] = vr; d[i+22] = z; d[i+23] = ex;
}
const FGUV = [0, 0, 1, 1], FGWIT = [1, 1, 1], FGDON = {stof:[.76, .67, .52], zwart:[.27, .25, .23], rook:[.66, .635, .6]}, fgYaw = a => Math.atan2(-Math.sin(a)/BWSP, Math.cos(a));   // richting op het scherm → draaiing van het model
const fgQ = (x, y, z, w, a, b, c, d) => [w*a + x*d + y*c - z*b, w*b - x*c + y*d + z*a, w*c + x*b - y*a + z*d, w*d - x*a - y*b - z*c];
function fgDraaiing(yaw, duik, rol){ let q = [0, Math.sin(yaw/2), 0, Math.cos(yaw/2)]; if(duik) q = fgQ(...q, 0, 0, Math.sin(duik/2), Math.cos(duik/2)); if(rol) q = fgQ(...q, Math.sin(rol/2), 0, 0, Math.cos(rol/2)); return q; }
// een model neerzetten; q = draaiing, p = de losse delen (zie i3 en i4 in de shader). schaduw en donkere plek eronder horen erbij
function fgZet(k, x, y, h, u, q, kl, al, p0 = 0, p1 = 0, p2 = 0, p3 = 0, duik = 0, rol = 0, wrak = 0, z = 0){
  const m = FG.M[k]; if(!m || al < .02) return; const R = m.r*u; if(x + R < -60 || x - R > CW + 60 || y + R < -60 || y - R - h > CH + 60) return; let i = m.n++*20; if(i + 20 > m.d.length){ const d = new Float32Array(m.d.length*2); d.set(m.d); m.d = d; } const d = m.d; m.u = Math.max(m.u, u);
  d[i] = x; d[i+1] = y; d[i+2] = h; d[i+3] = u; d[i+4] = q[0]; d[i+5] = q[1]; d[i+6] = q[2]; d[i+7] = q[3]; d[i+8] = kl[0]; d[i+9] = kl[1]; d[i+10] = kl[2]; d[i+11] = al; d[i+12] = p0; d[i+13] = p1; d[i+14] = p2; d[i+15] = p3; d[i+16] = duik; d[i+17] = rol; d[i+18] = wrak; d[i+19] = z;
  const H = h + m.hoog*u, sx = x + .4839*h, sy = y - .2274*h, man = m.soort === 5, w = man ? .5*u : R; FG.zw.push(sx - w, sy - w*BWSP - .2274*(H - h) - 1, sx + w + .4839*(H - h), sy + w*BWSP, al);
}

/* ---- de pen: dezelfde opdrachten als PEN2 in 15a-strijd.js ---- */
const GLP = {gl:true,
  bord(k, f, x, y, h, m, a = 1, kl = '', ri = 0){
    if(a < .015 || !FG.tA) return; const v = VUUR[k], u = bwU()*m/v[7], w = v[0]*u, g = v[1]*u, Y = y - h*BWCP; if(x + w < 0 || x - w > CW || Y + g < 0 || Y - g > CH) return;
    const n = v[2], i = clamp(Math.floor(f), 0, n - 1), lus = k === 'vlam', j = i + 1 < n ? i + 1 : lus ? 0 : i, q = VUA.v[k][i], r = VUA.v[k][j], S = 1/2048, mx = j === i ? 0 : clamp(f - i, 0, 1), voor = k === 'mond' ? .1*bwU() : lus ? .12*bwU() : kl ? .1*g : .16*g;
    fgPlat(FGL, x, y, h, ri, -v[3]*w, -v[4]*g, (1 - v[3])*w, (1 - v[4])*g, [q[0]*S, q[1]*S, (q[0] + v[0])*S, (q[1] + v[1])*S], (r[0] - q[0])*S, (r[1] - q[1])*S, mx, 0, kl ? FGDON[kl] : FGWIT, Math.min(1, a), k === 'mond' ? .75 : 0, voor, 0, 0);
  },
  streep(x0, y0, h0, x1, y1, h1, br, kl, a = 1, op = false){   // van achter (0) naar voren (1)
    const Y0 = y0 - h0*BWCP, Y1 = y1 - h1*BWCP, dx = x1 - x0, dy = Y1 - Y0, l = Math.hypot(dx, dy), b = Math.max(br, 1/FG.q)*.95; if(Math.max(x0, x1) < -20 || Math.min(x0, x1) > CW + 20 || Math.max(Y0, Y1) < -20 || Math.min(Y0, Y1) > CH + 20) return;
    const c = fgKleur(kl); fgPlat(FGL, x0, y0, h0, Math.atan2(dy, dx), -b*.5, -b, l + b*.5, b, FGUV, 0, 0, 0, 2, c, a, op ? .85 : 0, 3, 0, op ? 0 : .5); if(op && br > 1) fgPlat(FGL, x1, y1, h1, 0, -br*4, -br*4, br*4, br*4, FGUV, 0, 0, 0, 1, c, .34*a, 1, 3, 0, 0);
  },
  gloed(x, y, h, r, a){ fgPlat(FGL, x, y, h, 0, -r, -r, r, r, FGUV, 0, 0, 0, 1, [1, .74, .4], Math.min(1, a), .9, .3*r, 0, 0); },
  krater(x, y, r, a, z = 0){ fgPlat(FGG, x, y, 0, 0, -r*1.25, -r*1.25*BWSP, r*1.25, r*1.25*BWSP, FGUV, 0, 0, 0, 4, FGWIT, a, 0, 0, fxjRnd(z, 1)*9, 0); },
  ring(x, y, r, a, nat){ fgPlat(FGG, x, y, 0, 0, -r, -r*BWSP, r, r*BWSP, FGUV, 0, 0, 0, 3, nat ? [.93, .97, 1] : [.93, .86, .72], a*(nat ? .8 : .5), nat ? 0 : .3, 0, fxjRnd(r, 2), 0); },
  licht(x, y, h, r, k){ if(k < .03) return; FG.licht.push([x, h, y/BWSP, r, k]); const R = r*.95; fgPlat(FGG, x, y, 0, 0, -R, -R*BWSP, R, R*BWSP, FGUV, 0, 0, 0, 1, [1, .55, .22], Math.min(.62, k*.34), 1, 0, 0, 0); },   // ook de kaart eronder licht op
  spoor(x0, y0, x1, y1, br, a, v){ const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy); fgPlat(FGG, x0, y0, 0, Math.atan2(dy, dx), 0, -br, l, br, [v, 0, v + l*.09, 1], 0, 0, 0, 7, [.13, .09, .05], a, 0, 0, 0, 0); },
  schuim(x, y, r, a){ const s = 1/(26*bwE()), u = x*s + V.cx*s/V.k, v = (y*s + V.cy*s/V.k)/BWSP, w = r*s; fgPlat(FGG, x, y, 0, 0, -r, -r*BWSP, r, r*BWSP, [u - w, v - w, u + w, v + w], 0, 0, 0, 6, [.86, .94, .98], a, 0, 0, bwKlok/9000 % 1, 0); },   // een vlok schuim, vast aan de zee eronder
  plek(x, y, rx, ry, a){ fgPlat(FGG, x, y, 0, 0, -rx, -ry, rx, ry, FGUV, 0, 0, 0, 5, FGWIT, a, 0, 0, 0, 0); },
  figuur(k, o){
    const yaw = fgYaw(o.a || 0), wrak = o.wrak ? 1 : 0, z = o.z || 0, kl = fgLin(wrak ? '#2C2622' : o.col), al = Math.min(1, o.al ?? 1), h = o.h || 0;
    if(k === 'man' || k === 'scherm'){ if(k === 'scherm'){ const q = fgDraaiing(yaw, o.zw || 0, (o.zw || 0)*.6); fgZet('scherm', o.x, o.y, h, o.u, q, kl, al); fgSoldaat('hang', fxjRnd(z + (o.i || 0), 4) + bwKlok/2600, o.x, o.y, h, o.u, q, kl, al); } else fgSoldaat(o.st || 'val', o.t || 0, o.x, o.y, h, o.u, fgDraaiing(yaw, 0, 0), kl, al); return true; }
    if(!h && !BWSCH[k]) this.plek(o.x, o.y, o.u*1.15, o.u*.62, .42*al);
    if(wrak && k === 'tank'){ const t = (o.t || 0)/1000, los = z > .6, f = Math.min(t, 1.15), up = los ? Math.max(0, 3.4*f - 2.95*f*f) : 0; fgZet(k, o.x, o.y, 0, o.u, fgDraaiing(yaw, 0, (z - .5)*.2), kl, al, z*5 + (los ? f*3 : 0), 0, up + (los && t > 1.15 ? .02 : 0), los ? .3*Math.min(1, t) + (up > .02 ? f*2.4 : 0) : 0, 0, 0, 1, z); return true; }
    fgZet(k, o.x, o.y, h, o.u, fgDraaiing(yaw, o.duik || 0, o.rol || 0), kl, al, o.p0 || 0, o.p1 || 0, o.p2 || 0, o.p3 ?? (h || o.spin ? 1 : 0), 0, 0, wrak, z); return true;
  }
};
/* ---- soldaten ---- */
const fgStand = (uit, o, rij) => { const r = Math.floor(rij), f = rij - r, a = r*156, D = HDT.d; for(let i = 0; i < 156; i++){ const v = D[a + i]; uit[o + i] = v + (D[a + 156 + i] - v)*f; } };
function fgSoldaat(st, t, x, y, h, u, q, kl, al, mens, mix){   // st en t: houding en tijd. mens = de soldaat met geheugen (dan gaan houdingen vloeiend in elkaar over), mix = [houding, t, hoeveel]
  if(FG.nb >= FGMAN || al < .02) return; const o = FG.nb*156, B = FG.bot; fgStand(B, o, hdRij(st, t));
  if(mix && mix[2] > .01){ fgStand(FGTMP, 0, hdRij(mix[0], mix[1])); const f = Math.min(1, mix[2]); for(let i = 0; i < 156; i++) B[o + i] += (FGTMP[i] - B[o + i])*f; }
  if(mens){ const w = mix && mix[2] > .5 ? mix[0] : st; if(mens.st !== w){ if(mens.st){ (mens.oud ||= new Float32Array(156)).set(mens.nu); mens.over = 1; } mens.st = w; } mens.nu ||= new Float32Array(156); if(mens.over > 0){ const f = mens.over*mens.over*(3 - 2*mens.over); for(let i = 0; i < 156; i++) B[o + i] += (mens.oud[i] - B[o + i])*f; mens.over -= bwDt/260; } mens.nu.set(B.subarray(o, o + 156)); }
  if(!h) GLP.plek(x, y, .36*u, .22*u, .4*al); fgZet('man', x, y, h, u, q, kl, al, FG.nb++);
}
const FGTMP = new Float32Array(156);

/* ---- wie staat waar? ---- */
// elk figuur loopt of rijdt zelf naar zijn plek, in e (bwE) ten opzichte van zijn groep. Een soldaat gaat recht op zijn doel af; een voertuig draait eerst
// en rijdt dan vooruit, of een klein stukje achteruit. m = [x, y, snelheid] waarmee de groep zelf over de kaart gaat, dt in seconden
const fgHoek = a => bwMod(a + Math.PI, BW2) - Math.PI;
function fgGa(q, tx, ty, ta, m, dt, auto, draai = 1){
  const dx = tx - q.x, dy = ty - q.y, d = Math.hypot(dx, dy/BWSP); if(q.nieuw || d > 150){ q.x = tx; q.y = ty; q.a = ta; q.v = 0; q.nieuw = false; return; } if(!(dt > 0)) return;
  const top = (auto ? 30 : 23) + m[2]*.75, r = Math.min(top, d*(auto ? 3.4 : 5)); let wx = m[0] + (d > .05 ? dx/d*r : 0), wy = m[1] + (d > .05 ? dy/d*r : 0); const v = Math.hypot(wx, wy/BWSP);
  if(!auto){
    const loopt = v > 2.2 && (d > .8 || m[2] > 2), wil = loopt ? Math.atan2(wy, wx) : ta; q.a += fgHoek(wil - q.a)*(1 - Math.exp(-dt*(loopt ? 11 : 6))); q.x += (wx - m[0])*dt; q.y += (wy - m[1])*dt; q.v += ((loopt ? v : 0) - q.v)*(1 - Math.exp(-dt*14)); q.w = v*dt; return;
  }
  const rijdt = v > 2 && (d > 2.4 || m[2] > 1.5), wil = rijdt ? Math.atan2(wy, wx) : ta; let e = fgHoek(wil - q.a), terug = false; if(rijdt && m[2] < 1.5 && d < 46 && Math.abs(e) > 1.75){ terug = true; e = fgHoek(e + Math.PI); }
  const dr = ((rijdt ? 2.3 : draai) + m[2]*.13)*dt, b = clamp(e*(1 - Math.exp(-dt*9)), -dr, dr); q.a += b; const f = rijdt ? Math.pow(Math.max(0, Math.cos(e)), 3) : 0; wx *= f; wy *= f; if(!rijdt){ const z = 1 - Math.exp(-dt*1.6); wx = m[0] + dx*z/dt; wy = m[1] + dy*z/dt; }
  q.x += (wx - m[0])*dt; q.y += (wy - m[1])*dt; const s = (terug ? -1 : 1)*Math.min(v*f, top + m[2]); q.ac = (s - q.v)/dt; q.v = s; q.l = (q.l || 0) + (s*dt + b*7.5)/17.3; q.r = (q.r || 0) + (s*dt - b*7.5)/17.3; q.w = Math.abs(s)*dt;
}
function fgVeer(q, dt, kick){   // de bak op zijn veren: knikt bij optrekken, remmen, hobbels en het eigen schot
  q.pv = (q.pv || 0) + kick; q.p ||= 0; q.rl ||= 0; q.rv ||= 0; const hob = Math.min(1, Math.abs(q.v)/16), z = (q.l || 0) + q.z*9, dp = clamp((q.ac || 0)*.0011, -.075, .075) + hob*.02*(Math.sin(z*5.3) + .7*Math.sin(z*8.9 + 2)), dq = hob*.018*Math.sin(z*6.7 + 1.3);
  for(let t = Math.min(dt, .12); t > 0; t -= .016){ const s = Math.min(t, .016); q.pv += (-190*(q.p - dp) - 11*q.pv)*s; q.p += q.pv*s; q.rv += (-170*(q.rl - dq) - 10*q.rv)*s; q.rl += q.rv*s; } q.ac = 0;
}
// [figuur, op hun plek [x, y], in de colonne [afstand, opzij, achterstevoren], in de linie [vooruit, opzij, wat hij schiet]]; 0 = dan niet te zien (de soldaten zitten in de wagen)
// een groep laat één of twee vakken zien, met daarin een voertuig en een paar soldaten: weinig figuren, maar groot genoeg om te herkennen
const FGV = {
  tank:[['tank', [0, 0], [0, 0], [3, 0, 'tank']]],
  mot:[['truck', [0, -2], [0, 0], [-24, -3, '']], ['man', [-19, 10], 0, [4, -14, 'man']], ['man', [-8, 12.5], 0, [9, -4, 'man']], ['man', 0, 0, [3, 6, 'man']], ['man', 0, 0, [7, 16, 'man']]],
  art:[['kanon', [3, 0], [29, 0, 1], [-7, 0, 'kanon']], ['truck', 0, [0, 0], 0], ['man', [-19, 9], 0, [-20, 11.5, '']], ['man', [-22, -6], 0, [-27, -10, '']]],
  aa:[['aa', [3, 0], [28, 0, 1], [-5, 0, 'aa']], ['truck', 0, [0, 0], 0], ['man', [-19, 9], 0, [-20, 11.5, '']], ['man', 0, 0, [-25, -9, '']]],
  inf:[['man', [-13.5, 1.5], [0, -5], [4, -20, 'man']], ['man', [-5.5, -5.5], [2, 5], [0, -11, 'man']], ['man', [2, 4.5], [12, -5], [6, -2, 'man']], ['man', [10.5, -3], [13.5, 5], [1.5, 7.5, 'man']]]};
FGV.para = FGV.mar = FGV.inf;
const FGDR = {tank:1.1, kanon:.3, aa:.8, truck:1};   // hoe snel hij op de plaats draait
const FGMOND = {schiet:[.52, .82], kniel:[.49, .63], lig:[.78, .2]}, FGM = 1.41;   // waar de kogel uit het geweer komt, en hoe groot een soldaat is naast een voertuig
function fgGroep(g){
  g.T ||= o3rij(g); const s = g.st, w = s.w, e = bwG(), U = bwU()*FGS, kl = fgLin(o3col(g.c)), dt = bwDt/1000, vis = s.vis, ox = g.sx, oy = g.sy + g.oy, zaad = fxjHash(g.key), klok = bwKlok, [hx, hy] = toScreen(s.x, s.y); let bezig = false;
  // hoe de groep zelf bewoog sinds het vorige beeld, in e: daarin zit ook het opschuiven voor de stad of een ander leger
  const oh = (s.sv + s.oh)/e, ow = s.sh/e, gx = s.gx == null ? 0 : (s.x - s.gx)/V.k/e + ow - s.gw, gy = s.gx == null ? 0 : (s.y - s.gy)/V.k/e + oh - s.go; s.gx = s.x; s.gy = s.y; s.go = oh; s.gw = ow; const sprong = Math.hypot(gx, gy) > 60, m = dt > 0 && !sprong ? [gx/dt, gy/dt, Math.hypot(gx, gy/BWSP)/dt] : [0, 0, 0];
  g.fig = null; const F = g.vecht && w.l + w.b > .5 ? g.fig = [] : null, L = s.fg ||= {}, S = F && SJ.get(g.vecht.t);
  if(w.z + w.b > .02){   // op zee: een vrachtschip, of landingsboten vlak voor de kust
    fgKielzog(s, ox - hx, oy - hy, 5*e, 70*e, Math.min(1, w.z + w.b)); const golf = (z, a) => [Math.sin(klok/640 + z)*a, Math.sin(klok/530 + z*2.1)*a*1.3], yaw = fgYaw(s.a);
    if(w.z > .02){ const [p, r] = golf(zaad*9, .035); fgZet('kon', ox, oy, Math.sin(klok/700 + zaad*5)*.05*U, U*1.12/FGS, fgDraaiing(yaw, p, r), kl, w.z*vis); }
    if(w.b > .02){ const n = V.k < .4 && g.n > 1 ? g.n > 3 ? 3 : 2 : 1, c = Math.cos(yaw), q = -Math.sin(yaw); for(let j = 0; j < n; j++){ const v = (j % 2 ? -9 : 4)*e, z = (j - (n - 1)/2)*32*e, x = ox + c*v - q*z, y = oy + (q*v + c*z)*BWSP, [p, r] = golf(zaad*9 + j*2, .06), zd = zaad + j*3.7; fgZet('boot', x, y, Math.sin(klok/480 + j*2)*.05*U, U, fgDraaiing(yaw, p, r), kl, w.b*vis); if(F){ const M = bwMond(x, y, U, s.a, .6, .6); F.push({x, y, k:'boot', v:'boot', nat:true, z:zd, mx:M[0], my:M[1], mh:M[2], a:s.a}); } } } bezig = true;
  }
  const land = w.r + w.c + w.l; if(land > .02){
    const W = bwVakken(g, g.krap || V.k >= .42 ? 1 : 2), n = W.length, nr = V.k < .17 && g.n > 3 ? 2 : 1, br = W.some(t => t === 'tank' || t === 'mot') ? 48 : 44, sp = Math.cos(s.a) < 0 ? -1 : 1, nu = w.c > .5 ? 'c' : w.l > .5 ? 'l' : 'r', yw = fgYaw(s.a), c = Math.cos(yw), q0 = -Math.sin(yw); let D = 0, i = 0;
    if(w.c > .3 && !(W[0] in BWLAAG)) fgStof(s, ox - hx, oy - hy, e, 10*e, vis, W[0] === 'tank');
    W.forEach((t, j) => {
      const T = FGV[t], z0 = (j - (n - 1)/2)*br + (fxjRnd(zaad, j) - .5)*4, v0 = (fxjRnd(zaad, j + 9) - .5)*8 - Math.abs(j - (n - 1)/2)*3, pl = BWPLEK[Math.min(j, 2)], mee = j < nr, D0 = D; if(mee){ D += t in BWLAAG ? 27 : BWLEN[t]; s.st = bwStaart(D, t); }
      for(const f of T){
        const nrF = j + '.' + i++, man = f[0] === 'man', plek = nu === 'c' ? mee && f[2] : nu === 'l' ? f[3] : mee && f[1], zd = zaad + fxjRnd(i*3 + j*17, 2)*7; let q = L[nrF]; if(!plek && (!q || q.al < .02)){ if(q) delete L[nrF]; continue; }
        if(!q) q = L[nrF] = {x:0, y:0, a:s.a, v:0, al:0, z:zd, nieuw:true}; let tx = q.tx || 0, ty = q.ty || 0, ta = q.ta ?? s.a, vuur = '', turn = 0;
        if(plek){
          if(nu === 'r'){ tx = (pl[0] + plek[0])*sp; ty = pl[1] + plek[1]; ta = s.a + (man ? (fxjRnd(zd, 1) - .5)*2.1 : (fxjRnd(zd, 1) - .5)*.35); }
          else if(nu === 'c'){ const h = bwAchter(s, (D0 + plek[0])*e), A = toScreen(h[0], h[1]), st = man ? .7 : 0; tx = (A[0] - hx)/e - Math.sin(h[2])*plek[1] + st*Math.sin(zd*5 + klok/900); ty = (A[1] - hy)/e + Math.cos(h[2])*plek[1]*.7; ta = h[2] + (plek[2] ? Math.PI : 0); }
          else {   // in de linie: om de paar schoten een andere plek, dan ligt hij niet steeds op hetzelfde punt onder vuur
            vuur = plek[2]; const p = S && vuur ? strijdFase(vuur, zd, S) : klok/4000 + zd; turn = Math.floor(p); const blok = Math.floor((p - .3)/(man ? 3 : 4) + zd % 1), rr = o => fxjRnd(zd + blok*1.37, o) - .5, v = v0 + plek[0] + rr(3)*(man ? 13 : vuur === 'tank' ? 18 : 0), z = z0 + plek[1] + rr(4)*(man ? 6 : 0); tx = c*v - q0*z; ty = (q0*v + c*z)*BWSP;
            const dl = S && vuur && strijdMik(S, zd); ta = dl ? Math.atan2(dl[1] - oy - q.y*e, dl[0] - ox - q.x*e) : s.a; if(!man && vuur !== 'tank') ta = s.a + clamp(fgHoek(ta - s.a), -.3, .3); q.mik = ta; if(vuur === 'tank') ta = s.a + (fxjRnd(zd, 5) - .5)*.6;
          } q.tx = tx; q.ty = ty; q.ta = ta;
        }
        q.al += ((plek ? 1 : 0) - q.al)*(bwStil ? 1 : 1 - Math.exp(-bwDr/170)); if(sprong || bwStil) q.nieuw = true;
        if(q.dood && klok - q.dood > 6500){ q.dood = 0; q.x = tx - c*40; q.y = ty - q0*40*BWSP; q.al = 0; q.st = ''; }   // na een tijdje komt er iemand anders aanrennen
        if(q.dood) q.v = 0; else if(f[2] && f[2][2] && nu === 'c'){ fgGa(q, tx, ty, ta, m, dt, true); q.a = ta; } else fgGa(q, tx, ty, ta, m, dt, !man, FGDR[f[0]]);   // een kanon wordt achterstevoren getrokken
        const x = ox + q.x*e, y = oy + q.y*e, al = q.al*land*vis, t0 = S && vuur ? strijdSinds(vuur, zd, g.vecht.t) : 1e9; if(Math.abs(q.v) > .5 || q.al < .98 && q.al > .02) bezig = true;
        if(man){
          const u = U*FGM; let st = 'sta', t = klok/7000 + zd, mix = null, mond = null; const hs = q.v*e/u;   // hs = lichaamslengten per seconde
          if(q.dood){ fgSoldaat('val', klok - q.dood, x, y, 0, u, fgDraaiing(fgYaw(q.a), 0, 0), kl, al*clamp((6400 - klok + q.dood)/900, 0, 1), q); continue; }
          if(q.v > 1.5){ q.ph = (q.ph || zd) + Math.min(q.w*e/(u*hdMix(.74, 1.36, hdS(.9, 1.7, hs))), bwDt*.0034); st = 'mars'; t = q.ph; mix = ['ren', q.ph + .08, nu === 'l' || g.vecht ? 1 : hdS(1.15, 1.8, hs)]; }
          else if(nu === 'l'){
            const plat = q.plat > klok, r = fxjRnd(zd + Math.floor(turn/3), 6); if(!vuur){ st = r < .5 ? 'kniel' : 'sta'; t = r < .5 ? 700 : klok/7000 + zd; } else { st = plat || r > .74 ? 'lig' : r < .24 ? 'schiet' : 'kniel'; t = t0 < 700 ? fgStoot(zd, t0) : 700; mond = FGMOND[st]; }
          } else { const r = fxjRnd(zd, 8); st = r < .5 ? 'sta' : r < .88 ? 'rust' : 'kijk'; t = klok/HDB[st][2] + zd; }
          fgSoldaat(st, t, x, y, 0, u, fgDraaiing(fgYaw(q.a), 0, 0), kl, al, q, mix);
          if(F){ const M = mond ? bwMond(x, y, u, q.a, mond[0], mond[1]) : [x, y, .5*u]; F.push({x, y, k:'man', v:q.v > 1.5 ? '' : vuur, z:zd, mx:M[0], my:M[1], mh:M[2], a:q.a, m:q}); }
          continue;
        }
        let kick = 0; if(t0 < 400 && q.sch !== turn){ q.sch = turn; kick = f[0] === 'kanon' ? 1.5 : f[0] === 'aa' ? .3 : 1.15; } if(dt > 0) fgVeer(q, dt, kick);
        const k = f[0], yaw = fgYaw(q.a), terug = t0 > 900 ? 0 : k === 'aa' ? .12*Math.abs(Math.sin(t0/95*Math.PI))*(t0 < 480 ? 1 : 0) : (k === 'kanon' ? .34 : .17)*(t0 < 45 ? t0/45 : Math.exp(-(t0 - 45)/(k === 'kanon' ? 260 : 150))); let p0 = 0, p2 = q.l || 0, p3 = q.r || 0, ri = q.a;
        if(k === 'tank' || k === 'aa'){ const wil = nu === 'l' && q.mik != null ? fgHoek(fgYaw(q.mik) - yaw) : 0, v = (k === 'aa' ? 2.6 : 1.25)*dt; q.tr ??= 0; q.tr += clamp(fgHoek(wil - q.tr)*(1 - Math.exp(-dt*6)), -v, v); if(bwStil) q.tr = wil; p0 = q.tr; ri = Math.atan2(-Math.sin(yaw + p0)*BWSP, Math.cos(yaw + p0)); if(k === 'aa'){ const laag = nu === 'l' && !(S && S.b.air) ? -.74 : 0; q.hf = (q.hf || 0) + (laag - (q.hf || 0))*(1 - Math.exp(-dt*3)); p2 = q.hf; } }
        GLP.plek(x, y, U*1.15, U*.66, .42*al); fgZet(k, x, y, 0, U, fgDraaiing(yaw, 0, 0), kl, al, p0, terug, p2, p3, q.p || 0, q.rl || 0, 0, zd);
        if(F){ const B = BWMOND[k], hoog = k === 'aa' ? .62 + 1.04*Math.sin(.86 + (q.hf || 0)) : B && B[1], M = B ? bwMond(x, y, U, ri, k === 'aa' ? 1.04*Math.cos(.86 + (q.hf || 0)) : B[0], hoog) : [x, y, 0]; F.push({x, y, k, v:vuur, z:zd, mx:M[0], my:M[1], mh:M[2], a:ri, m:q}); }
      }
    });
  } else if(s.fg) s.fg = {};
  if(bezig || g.vecht || m[2] > .5) FG.actief = true;
}
const fgStoot = (z, t) => { const n = fxjRnd(z, 11) < .45 ? 6 : 1; return n > 1 && t < 440 ? t % 74 : n > 1 ? t - 440 : t; };   // de mitrailleur schokt bij elke kogel
function fgStof(s, ox, oy, e, D, vis, rups){   // rupssporen en stof uit het spoor zelf (zoals bwStof)
  const n = s.sp.length; if(n < 3) return; let [x, y] = toScreen(s.x, s.y), l = 0; const L = [], M = D + 110*e;
  for(let i = n - 1; i >= 0 && l < M; i--){ const p = toScreen(s.sp[i][0], s.sp[i][1]), dx = x - p[0], dy = y - p[1], d = Math.hypot(dx, dy); if(d < 1.2) continue; l += d; L.push([p[0] + ox, p[1] + oy, -dy/d, dx/d, l, s.sp[i]]); x = p[0]; y = p[1]; }
  for(let i = 1; i < L.length; i++){ const a = L[i], b = L[i - 1], al = (rups ? .4 : .3)*Math.min(1, (1 - a[4]/M)*1.6)*vis, W = rups ? 6.4 : 5; for(const z of [-W, W]) GLP.spoor(a[0] + a[2]*z*e, a[1] + a[3]*z*e*.75, b[0] + b[2]*z*e, b[1] + b[3]*z*e*.75, (rups ? 1.9 : 1.1)*e, al, a[4]*.09); }
  const kr = Math.min(1, s.v/16); if(kr > .06) for(const q of L){ const p = (bwKlok - q[5][2])/2100, z = q[5][0]*7 + q[5][1]*3; if(q[5][3] || p >= 1) continue; for(const k of [-1, 1]) vuPluk(GLP, 'stof', p, q[0] + (q[2]*k*5 + Math.sin(z + k)*2)*e, q[1] + q[3]*k*3.5*e, (2 + 9*p)*e, .32 + .42*p, .62*kr*vis, z + k); }
}
function fgKielzog(s, ox, oy, b, L, a, na = 0, op = 0){   // schuim: een woelige baan achter het schip en twee golven die uit elkaar lopen. na en op: een schip dat achter en naast het voorste vaart
  const n = s.sp.length, e = bwE(); if(n < 2) return; let [x, y] = toScreen(s.x, s.y), l = -na, v = -1e9;
  for(let i = n - 1; i >= 0 && l < L; i--){
    const p = toScreen(s.sp[i][0], s.sp[i][1]), dx = x - p[0], dy = (y - p[1])/BWSP, d = Math.hypot(dx, dy); if(d < 1.2) continue; l += d; x = p[0]; y = p[1]; if(l < 0 || l - v < 2.6*e) continue; v = l;
    const c = dx/d, q = dy/d, f = a*(1 - l/L), X = x + ox + q*op, Y = y + oy - c*op*BWSP; GLP.schuim(X, Y, b*(.8 + .8*l/L), .42*f);
    for(const k of [-1, 1]){ const w = k*(b*.55 + l*.3); GLP.schuim(X - q*w, Y + c*w*BWSP, b*.5 + l*.12, .3*f); }
  }
}
const fgBuig = (f, s) => fgHoek(bwBaan(f, s + 9*f.e*V.k)[2] - bwBaan(f, s - 9*f.e*V.k)[2]);   // hoe scherp is de bocht hier? Daar gaat het vliegtuig in hangen
function fgVliegers(){ for(const v of BWVL) GLP.figuur(v.k, {x:v.x, y:v.y, h:v.h, a:v.a, col:v.col, u:v.u, rol:v.rol || 0, duik:v.duik || 0, spin:1}); if(BWVL.length) FG.actief = true; }
function fgSchip(r){   // een schip uit een vloot: schommelt, trekt een spoor, en richt in een zeeslag zijn torens
  const s = bwVaar(r.id, r.tx, r.ty, r.fase), e = bwE(), [m, br] = BWSCH[r.t], U = bwU()*m, z = r.i*2 + r.fase; let [x, y] = s.z, a = s.a; if(r.na){ const h = bwAchter(s, r.na*e), p = toScreen(h[0], h[1]); a = h[2]; x = p[0]; y = p[1]; }
  const yaw = fgYaw(a), c = Math.cos(yaw), q = -Math.sin(yaw), op = r.op*e, len = FG.M[r.t] ? FG.M[r.t].r*U : 20*e, B = br*e; x += q*op; y -= c*op*BWSP; fgKielzog(s, 0, 0, B*.8, 78*e, 1, r.na*e, op);
  for(let i = 0; i < 4; i++) for(const k of [-1, 1]){ const v = len*(.86 - i*.2), w = k*B*(.12 + i*.27); GLP.schuim(x + c*v - q*w, y + (q*v + c*w)*BWSP, B*(.42 + .1*i), .62 - .11*i); }   // boeggolf
  if(r.mik) s.ma = Math.atan2(r.mik[1] - y, r.mik[0] - x); const mk = s.mk ||= []; mk[r.i] = (mk[r.i] || 0) + ((r.mik ? 1 : 0) - (mk[r.i] || 0))*bwZacht(700, bwDt);
  GLP.figuur(r.t, {x, y, h:0, a, col:r.col, u:U, duik:Math.sin(bwKlok/900 + z)*.03, rol:Math.sin(bwKlok/760 + z*1.7)*.045, p0:s.ma != null ? fgHoek(fgYaw(s.ma) - yaw) : 0, p2:mk[r.i]}); FG.actief = true; return [x, y];
}

/* ---- elk beeld ---- */
const fgTop = () => { tctx.setTransform(1, 0, 0, 1, 0, 0); tctx.clearRect(0, 0, FG.top.width, FG.top.height); tctx.setTransform(Q2, 0, 0, Q2, 0, 0); FG.topvol = true; return tctx; };
function fgBeeld(t, vers){ try{ fgStap(t, vers); }catch(e){ console.error('[Vesting Europa] 3D-laag gestopt:', e); FG.stand = -1; fgMaat(); overDirty = true; } }   // gaat er iets mis, dan speelt het spel verder met plaatjes
function fgStap(t, vers){   // t = tijd van dit beeld, vers = de bovenlaag is net opnieuw getekend (dan staan alle groepen al goed)
  if(!fgAan()){ if(FG.topvol){ FG.topvol = false; tctx.setTransform(1, 0, 0, 1, 0, 0); tctx.clearRect(0, 0, FG.top.width, FG.top.height); fgMaat(); } return; }
  if(!G || !o3on()){ FG.som = FG.tel = 0; if(!FG.leeg){ FG.leeg = true; FG.lijst = []; FG.lucht = []; FG.vloot = []; fgWis(); fgSchoon(); } return; }
  fgTempo(t); const C = FG.cam, beweegt = !C || C.cx !== V.cx || C.cy !== V.cy || C.k !== V.k, ms = FG.vuil ? 0 : beweegt || FG.actief && !G.paused ? clamp(FG.duur*3 - 4, 10, 40) : G.paused ? vers ? 0 : 1e9 : 70;   // op een traag apparaat nooit meer dan een derde van de tijd
  if(t - FG.t < ms){ if(beweegt && C){ camTransform(FG.c, C); FG.scheef = true; } return; } if(FG.scheef){ FG.scheef = false; FG.c.style.transform = ''; }   // tussendoor schuift het vorige beeld gewoon met de kaart mee
  const T0 = performance.now(); FG.t = t; FG.cam = {cx:V.cx, cy:V.cy, k:V.k}; FG.vuil = false; FG.leeg = false; FG.actief = false;
  const now = performance.now(); if(!vers){ const BT = {}; for(const b of G.battles) BT[b.t] = b; bwBegin(now); for(const g of FG.lijst){ if(!g.st) continue; bwStap(g, BT); const p = toScreen(g.px, g.py); g.sx = p[0] + g.dh; g.sy = p[1] + g.dv; g.oy = g.doy; bwSchuif(g); } }
  for(const S of SJ.values()){ S.A = []; S.D = []; } fgWis(); const VL = bwVluchten(); strijdVliegerKwijt(VL); strijdGrond(GLP);
  for(const w of FG.lucht){ const [x, y] = toScreen(w.x, w.y); GLP.figuur(w.k, {x, y, h:0, a:w.a, col:w.col, u:bwU()*.78, spin:0}); }
  for(const r of FG.vloot){ const P2 = r.S.map(q => fgSchip({...q, mik:r.vij ? FG.vp && FG.vp[r.z] : null})); if(r.vij){ const v = fgSchip({...r.vij, mik:P2[0]}); (FG.vp ||= {})[r.z] = v; strijdZee(GLP, r.z, P2, [v], r.r); } }
  for(const g of FG.lijst) if(g.st && g.st.vis > .02 && g.sx > -90 && g.sx < CW + 90 && g.sy > -90 && g.sy < CH + 110){ fgGroep(g); if(g.fig) strijdMeld(g); } else if(g.st) g.st.gx = null;
  strijdTeken(GLP, now, VL); fgVliegers(); if(SJ.size || SJE.length || SJW.length) FG.actief = true; if(bwStil) FG.actief = false; fgSchoon(); FG.duur = FG.duur*.9 + Math.min(40, performance.now() - T0)*.1;
}
function fgWis(){ FGG.n = FGL.n = FG.nb = 0; FGG.k.length = FGL.k.length = 0; FG.licht = []; FG.zw = []; for(const k in FG.M){ FG.M[k].n = 0; FG.M[k].u = 0; } }
const fgSchoon = () => fgTeken(FG.g);
function fgTeken(g){
  if(!g || g.isContextLost()) return; const {P, PZ, PP, M} = FG, W = FG.c.width, H = FG.c.height, ms = Object.values(M).filter(m => m.n), zr = 46, zw = CW + 2*zr, zh = CH + 2*zr, zq = Math.min(FG.q*[1, .8, .7][FG.kw], (isTouch ? 2048 : 3072)/Math.max(zw, zh)), kb = Math.round(zw*zq), kh = Math.round(zh*zq);
  if(VUA.ok && !FG.tA && !FG.bA){ FG.bA = 1; const nee = () => { FG.bA = VUA.img; FG.vuil = true; }; try{ createImageBitmap(VUA.img, {premultiplyAlpha:'premultiply'}).then(b => { FG.bA = b; FG.vuil = true; }, nee); }catch(e){ nee(); } }   // het uitpakken van dit grote plaatje gebeurt naast het spel, dan hapert er niets
  if(FG.bA && FG.bA !== 1 && !FG.tA){ const los = FG.bA === VUA.img; FG.tA = g.createTexture(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, FG.tA); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, los); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, FG.bA); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); if(!los) FG.bA.close(); FG.bA = null; g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); }
  if(FG.zm[0] !== kb || FG.zm[1] !== kh){ if(FG.tK) g.deleteTexture(FG.tK); FG.zm = [kb, kh]; FG.tK = g.createTexture(); g.activeTexture(g.TEXTURE4); g.bindTexture(g.TEXTURE_2D, FG.tK); g.texStorage2D(g.TEXTURE_2D, 1, g.DEPTH_COMPONENT16, kb, kh); for(const [a, b] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE'], ['COMPARE_MODE', 'COMPARE_REF_TO_TEXTURE'], ['COMPARE_FUNC', 'LEQUAL']]) g.texParameteri(g.TEXTURE_2D, g['TEXTURE_' + a], g[b]); g.bindFramebuffer(g.FRAMEBUFFER, FG.fK); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, FG.tK, 0); g.drawBuffers([g.NONE]); g.readBuffer(g.NONE); g.bindFramebuffer(g.FRAMEBUFFER, null); }
  if(FG.nb){ g.activeTexture(g.TEXTURE3); g.bindTexture(g.TEXTURE_2D, FG.tB); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, 39, FG.nb, g.RGBA, g.FLOAT, FG.bot, 0); }
  for(const m of ms){ g.bindBuffer(g.ARRAY_BUFFER, m.xb); g.bufferData(g.ARRAY_BUFFER, m.d.subarray(0, m.n*20), g.DYNAMIC_DRAW); }
  // van ver: alleen de grote delen. En bij veel legers tegelijk nog wat grover: er is een vast maximum aan driehoeken per beeld, anders loopt een kleine grafische kaart vast (dan wordt het hele scherm even zwart)
  const fijn = (m, gm) => { for(const l of m.lod) if(l[0] <= gm) return l[1] || m.vol; return m.vol; }, MAX = [9e5, 5e5, 2.4e5][FG.kw]; let gf = 1, som = 0; for(let i = 0; i < 9; i++, gf *= 1.35){ som = 0; for(const m of ms){ const gm = 1.25*gf/(m.u*FG.q); m.i = fijn(m, gm); m.iz = fijn(m, Math.max(.1, gm*2.5)); som += (m.i + m.iz)*m.n; } if(som <= MAX) break; }
  FG.hoek = som/3;
  const li = FG.licht.sort((a, b) => b[3]*b[4] - a[3]*a[4]).slice(0, 8), lp = new Float32Array(32), lk = new Float32Array(8); li.forEach((l, i) => { lp.set(l.slice(0, 4), i*4); lk[i] = l[4]; });
  const zet = Q => { g.useProgram(Q.p); const u = Q.u; g.uniform4f(u.uS, CW, CH, 1/(CH/BWSP*BWCP + 900), 400); g.uniform4f(u.uZ, zw, zh, zr, 1/zq); if(u.uLi){ g.uniform4fv(u.uLi, lp); g.uniform1fv(u.uLk, lk); g.uniform1i(u.uLn, li.length); } if(u.uA) g.uniform1i(u.uA, 0); if(u.uN) g.uniform1i(u.uN, 1); if(u.uM) g.uniform1i(u.uM, 2); if(u.uB) g.uniform1i(u.uB, 3); if(u.uK2){ g.uniform1i(u.uK2, 4); g.uniform1f(u.uZt, FG.kw > 1 ? 0 : 1); } if(u.uT) g.uniform1f(u.uT, bwKlok % 1e6); }, model = (Q, m) => { const u = Q.u; g.bindVertexArray(m.v); g.uniform1f(u.uR, m.r/4095); g.uniform1f(u.uW, m.w/4095); g.uniform1i(u.uK, m.soort); g.uniform4fv(u.uV, m.piv); };
  g.disable(g.CULL_FACE); g.disable(g.BLEND); g.disable(g.STENCIL_TEST); g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); g.depthMask(true); g.activeTexture(g.TEXTURE4); g.bindTexture(g.TEXTURE_2D, null);
  g.bindFramebuffer(g.FRAMEBUFFER, FG.fK); g.viewport(0, 0, kb, kh); g.clearDepth(1); g.clear(g.DEPTH_BUFFER_BIT); if(ms.length){ zet(PZ); for(const m of ms){ model(PZ, m); g.drawElementsInstanced(g.TRIANGLES, m.iz, g.UNSIGNED_SHORT, 0, m.n); } }
  g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, W, H); g.clearColor(0, 0, 0, 0); g.clearStencil(0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT | g.STENCIL_BUFFER_BIT);
  for(const [i, s, t] of [[0, g.TEXTURE_2D, FG.tA], [1, g.TEXTURE_3D, FG.tN], [2, g.TEXTURE_2D, FG.tM], [3, g.TEXTURE_2D, FG.tB], [4, g.TEXTURE_2D, FG.tK]]){ g.activeTexture(g.TEXTURE0 + i); g.bindTexture(s, t); }
  // op de grond: kraters, sporen, schuim en licht, en dan de schaduw (elk beeldpunt hooguit één keer)
  const plat = (d, n) => { if(!n) return; g.bindVertexArray(FG.vP); g.bindBuffer(g.ARRAY_BUFFER, FG.bP); g.bufferData(g.ARRAY_BUFFER, d.subarray(0, n*FGST), g.DYNAMIC_DRAW); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, n); };
  zet(PP); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.disable(g.DEPTH_TEST); g.depthMask(false); plat(FGG.d, FGG.n);
  const z = FG.zw, nz = z.length/5; if(nz){ const n0 = FGG.n; FGG.n = 0; for(let i = 0; i < nz; i++){ const j = i*5; fgPlat(FGG, z[j], z[j+1], 0, 0, 0, 0, z[j+2] - z[j], z[j+3] - z[j+1], FGUV, 0, 0, 0, 8, FGWIT, .5*z[j+4], 0, 0, 0, 0); } g.enable(g.STENCIL_TEST); g.stencilFunc(g.NOTEQUAL, 1, 255); g.stencilOp(g.KEEP, g.KEEP, g.REPLACE); plat(FGG.d, nz); g.disable(g.STENCIL_TEST); FGG.n = n0; }
  // de figuren zelf
  if(ms.length){ zet(P); g.disable(g.BLEND); g.enable(g.DEPTH_TEST); g.depthMask(true); g.uniform1i(P.u.uGl, 0); for(const m of ms){ model(P, m); g.drawElementsInstanced(g.TRIANGLES, m.i, g.UNSIGNED_SHORT, 0, m.n); }
    g.enable(g.BLEND); g.depthMask(false); g.uniform1i(P.u.uGl, 1); for(const m of ms) if(m.glas){ model(P, m); g.drawElementsInstanced(g.TRIANGLES, m.glas, g.UNSIGNED_SHORT, m.vol*2, m.n); } }
  // en wat er rookt, brandt en vliegt, van achter naar voren
  const n = FGL.n; if(n){ zet(PP); g.enable(g.BLEND); g.enable(g.DEPTH_TEST); g.depthMask(false); const ix = Array.from({length:n}, (_, i) => i).sort((a, b) => FGL.k[a] - FGL.k[b]); if(!FG.sd || FG.sd.length < n*FGST) FG.sd = new Float32Array(FGL.d.length); for(let i = 0; i < n; i++) FG.sd.set(FGL.d.subarray(ix[i]*FGST, (ix[i] + 1)*FGST), i*FGST); plat(FG.sd, n); }
  g.bindVertexArray(null); g.depthMask(true);
}
