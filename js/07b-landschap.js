'use strict';
/* ================= landschap: akkers, bos, heuvels, bergen, woestijn ================= */
/* Zoom je in, dan maakt de effen kaart plaats voor echt land. Waar bergen, heuvels, moeras en woestijn liggen staat in de kaartbestanden (TER);
   bossen en akkers zijn verzonnen, net als de plek van elke top. Het land wordt één keer getekend, met de grafische kaart (WebGL 2), in vaste tegels
   die bewaard blijven: slepen kost daarna bijna niets. Van wie het land is komt er los overheen: een zweem over het hele land en een brede rand langs
   de grens (rood bij je vijand). Verovert iemand een provincie, dan hoeft het landschap dus niet opnieuw.
   Kan het apparaat dit niet, of is het te traag, dan blijft de effen kaart. SET.land: false = uitgezet door de speler; SET.gl werkt net als bij 09d. */
const LSVOL = .17, LSWEG = .3;   // zoom (kz) waarbij het landschap helemaal te zien is, en waarboven de kaart effen blijft
const LSPX = 512, LSH = 640, LSR = 3.2;   // beeldpunten per tegel · maat van de hoogtekaart · rand eromheen (voor schaduwen van buiten de tegel)
const LS = {stand:0, kw:0, g:null, c:null, T:new Map(), kaart:null, tijd:[], ruimte:900, s:null, sx:null};   // stand: 0 = nog niet geprobeerd, 2 = klaar, -1 = kan niet. kw = 0 scherp, 1 of 2 = grover. ruimte = zoveel ms mag een heel scherm vol land kosten

/* ---- shaders ---- */
// hoogte en bos worden eerst per tegel uitgerekend (LS_HOOG), daarna wordt er met licht en kleur over getekend (LS_KLEUR). n = de plek in vaste maat, op beide kaarten even groot in beeld
const LS_KOP = `#version 300 es
precision highp float; precision highp int;
uniform sampler2D uT, uD; uniform vec4 uV; uniform vec2 uW; uniform float uM; uniform vec3 uG; out vec4 o;   // terrein (berg, heuvel, moeras) en woestijn · linksboven en beeldpunten per eenheid · maat van de kaart · schaal · breedtegraad
float h1(vec2 p){ uvec2 q = uvec2(ivec2(p) + 32768); uint n = q.x*1597334677u ^ q.y*3812015801u; n = (n ^ (n >> 15))*2246822519u; n ^= n >> 13; n *= 3266489917u; return float(n ^ (n >> 16))/4294967295.; }
vec2 h2(vec2 p){ return vec2(h1(p), h1(p + 311.)); }
float no(vec2 p){ vec2 i = floor(p), f = p - i; f = f*f*f*(f*(f*6. - 15.) + 10.); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
const mat2 R = mat2(.8, .6, -.6, .8);
float fb(vec2 p, int n){ float s = 0., a = .5; for(int i = 0; i < n; i++){ s += a*no(p); p = R*p*2.03 + 17.3; a *= .5; } return s; }
float rid(vec2 p, int n){ float s = 0., a = .55, w = 1.; for(int i = 0; i < n; i++){ float v = 1. - abs(2.*no(p) - 1.); v *= v; s += a*v*w; w = clamp(v*1.7, 0., 1.); p = R*p*2.07 + 9.1; a *= .48; } return s; }
// wat voor land is het hier? Een beetje verbogen en uitgesmeerd: de overgang volgt dan niet precies de grens van een provincie
vec4 ter(vec2 n){ vec2 q = n + 2.2*(vec2(fb(n*.3, 2), fb(n*.3 + 50., 2)) - .375); vec4 s = vec4(0.); for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){ vec2 u = (q + vec2(i, j)*1.5)/uM/uW; float w = (i == 0 ? 2. : 1.)*(j == 0 ? 2. : 1.)/16.; s += vec4(texture(uT, u).rgb, texture(uD, u).r)*w; } return s; }
float graad(vec2 n){ float y = n.y/uM; return uG.z < .5 ? uG.x - (y - uG.y)/25.5 : degrees(asin(clamp((uG.y - y)/596., -1., 1.))); }
`;
const LS_HOOG = LS_KOP + `void main(){
  vec2 n = (uV.xy + gl_FragCoord.xy/uV.z)*uM, q = n + 3.4*(vec2(fb(n*.22, 3), fb(n*.22 + 40., 3)) - .45); vec4 t = ter(n); float la = abs(graad(n));
  float h = .1*fb(n*.5, 4);
  if(t.r > .01) h += t.r*(1.25*rid(q*vec2(.21, .33), 7) + 2.3*max(0., fb(q*vec2(.13, .2) + 21., 4) - .22) + .3);
  if(t.g > .01) h += t.g*(.8*rid(q*.26 + 5., 6) + .15);
  if(t.a > .01) h += t.a*(.34*rid(q*vec2(.3, .8) + 31., 4) + .1*fb(q*1.7, 3));
  float f = fb(n*.21 + 3., 4) + .16*(fb(n*1.3, 3) - .4375) + .16*t.g + .1*t.r - .02 - .5*t.a - .06*smoothstep(46., 38., la)*smoothstep(20., 28., la) + .06*smoothstep(20., 8., la) + .05*smoothstep(56., 63., la) - .25*smoothstep(67., 71., la);
  float a = clamp(h/4., 0., 1.)*65535., b = clamp(f, 0., 1.)*65535.; o = vec4(floor(a/256.), mod(floor(a), 256.), floor(b/256.), mod(floor(b), 256.))/255.;
}`;
const LS_KLEUR = LS_KOP + `uniform sampler2D uH; uniform vec3 uO;   // de hoogtekaart, en waar die begint
vec2 hf(vec2 n){ vec2 u = (n/uM - uO.xy)*uO.z - .5, i = floor(u), f = u - i; ivec2 c = ivec2(i); vec4 a = texelFetch(uH, c, 0), b = texelFetch(uH, c + ivec2(1, 0), 0), d = texelFetch(uH, c + ivec2(0, 1), 0), e = texelFetch(uH, c + ivec2(1, 1), 0), m = mix(mix(a, b, f.x), mix(d, e, f.x), f.y)*255.; return vec2((m.x*256. + m.y)*4., m.z*256. + m.w)/65535.; }
vec4 boom(vec2 g){ vec2 c = floor(g); vec4 r = vec4(0., 0., 9., 0.); for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){ vec2 n = c + vec2(i, j), d = g - n - .5 - .72*(h2(n) - .5); float w = .62 + .22*h1(n + 7.), l = length(d)/w; if(l < r.z) r = vec4(d/w, l, h1(n + 91.)); } return r; }   // de kruin die hier bovenop ligt
void main(){
  vec2 n = (uV.xy + vec2(gl_FragCoord.x, float(${LSPX}) - gl_FragCoord.y)/uV.z)*uM; float px = uM/uV.z; vec4 t = ter(n); float la = abs(graad(n));
  float koud = smoothstep(56., 65., la), droog = smoothstep(46., 37., la)*smoothstep(18., 28., la), trop = smoothstep(24., 12., la), e = max(px*1.1, uM/uO.z);
  vec2 a = hf(n), gr = vec2(hf(n + vec2(e, 0.)).x - hf(n - vec2(e, 0.)).x, hf(n + vec2(0., e)).x - hf(n - vec2(0., e)).x)/(2.*e); float h = a.x, st = length(gr);
  vec3 N = normalize(vec3(-gr*1.15, 1.)), L = normalize(vec3(-.55, -.62, .62)); vec2 Lz = normalize(L.xy); float nl = dot(N, L)/.62, sch = 1.;
  if(t.r + t.g + t.a > .03) for(int i = 1; i <= 7; i++){ float d = float(i)*.42; sch = min(sch, 1. - clamp((hf(n + Lz*d).x - h - d*.62)*2.4, 0., 1.)*.55); }   // schaduw van de toppen
  // akkers: percelen in blokken, elk blok met een eigen richting
  vec3 gras = mix(vec3(.30, .37, .17), vec3(.40, .45, .22), fb(n*.6, 3)); gras = mix(gras, vec3(.49, .46, .26), droog*.75); gras = mix(gras, vec3(.37, .39, .27), koud*.7); gras = mix(gras, vec3(.30, .41, .16), trop*.6); vec3 c = gras;
  float boer = smoothstep(.40, .52, fb(n*.15 + 30., 3))*(1. - smoothstep(.15, .6, t.g + t.r*2.))*(1. - t.b)*(1. - smoothstep(.2, .5, t.a))*(1. - .85*koud)*(1. - .6*trop);
  if(boer > .01){
    vec2 b = floor(n*.24 + .9*(vec2(no(n*.17), no(n*.17 + 60.)) - .5)); float an = h1(b + 5.)*3.14, ca = cos(an), sa = sin(an); vec2 v = mat2(ca, sa, -sa, ca)*n + .12*(vec2(no(n*.8), no(n*.8 + 30.)) - .5), d = v*vec2(.40, .78);
    d.x += .5*h1(vec2(floor(d.y), b.x)); vec2 i = floor(d), f = d - i; float k = h1(i + b*13.), k2 = h1(i + b*13. + 77.); vec3 ak = k < .34 ? vec3(.36, .43, .20) : k < .54 ? vec3(.53, .50, .26) : k < .74 ? vec3(.44, .47, .23) : k < .84 ? vec3(.42, .36, .23) : vec3(.31, .40, .19);
    ak = mix(ak, ak*vec3(1.2, 1.08, .95), droog)*(.9 + .2*k2)*(1. - .1*(.5 + .5*sin((k2 < .5 ? v.x : v.y)*46.))*smoothstep(.03, .012, px)); float r = min(min(f.x, 1. - f.x)/.40, min(f.y, 1. - f.y)/.78);
    c = mix(c, mix(vec3(.23, .29, .14), ak, smoothstep(.03, .12 + px*.5, r)), boer*.8);
  }
  if(t.b > .01) c = mix(c, mix(vec3(.31, .35, .20), vec3(.24, .32, .27), smoothstep(.45, .6, fb(n*1.1, 3))), t.b*.8);
  c = mix(c, mix(vec3(.36, .37, .21), vec3(.47, .42, .26), droog), smoothstep(.2, .7, t.g)*.6);
  if(t.a > .01) c = mix(c, mix(vec3(.66, .55, .36), vec3(.75, .65, .45), fb(n*vec2(.7, 1.3), 3)), smoothstep(.12, .6, t.a));
  float mm = smoothstep(.25, .75, t.r); if(mm > .01){ vec3 rots = mix(vec3(.37, .34, .29), vec3(.55, .52, .46), fb(n*vec2(2.2, 3.4), 4)); rots = mix(rots, rots*vec3(1.12, 1., .84), max(droog, t.a)); c = mix(c, mix(vec3(.33, .38, .21), gras, .4), mm*.8); c = mix(c, rots, mm*smoothstep(.95, 1.5, h + st*.3 + .25*(fb(n*1.6, 3) - .4375) + .3*droog)); }
  float sg = 1.72 + .45*droog + .5*trop - .75*koud, sn = mm*smoothstep(sg, sg + .23, h + .5*(fb(n*1.4, 4) - .47))*(1. - .55*smoothstep(1.3, 2.6, st)); sn = max(sn, smoothstep(68., 72., la + 5.*(fb(n*.5, 3) - .44))*.9); c = mix(c, vec3(.93, .95, .98), sn);
  float li = clamp(.34 + .72*nl, .16, 1.55)*sch; vec3 k = c*li;
  // bos: elke boom een bolle kruin; van ver, als een boom kleiner is dan een paar beeldpunten, een effen dak
  float g = .515, dicht = 1. - smoothstep(1.05, 1.4, h + .5*koud)*mm, f = a.y - (1. - dicht)*.4; k *= 1. - .42*smoothstep(g - .01, g + .02, hf(n + Lz*.3).y - (1. - dicht)*.4)*step(f, g);   // de bosrand geeft schaduw
  if(f > g - .06){ float mt = px > .062 ? .5 : .27; vec4 b = boom(n/mt); float fijn = smoothstep(.21, .13, px), in_ = smoothstep(g - .004, g + .004, f + .05*(b.w - .5))*smoothstep(1.02, .9, b.z), nd = max(koud, smoothstep(.3, .75, t.r + t.g*.55 + .25*(fb(n*.3 + 80., 3) - .4375)));
    vec3 bn = normalize(vec3(b.xy, sqrt(max(0., 1. - b.z*b.z)) + .25)); float bl = clamp(dot(bn, L)/.62, 0., 1.6);
    vec3 bk = mix(mix(vec3(.20, .29, .10), vec3(.30, .37, .13), b.w), mix(vec3(.10, .19, .11), vec3(.15, .25, .13), b.w), nd); bk = mix(bk, vec3(.30, .34, .16), droog*.55); bk = mix(bk, vec3(.13, .29, .10), trop*.6);
    float vol = smoothstep(g - .004, g + .01, f), l2 = mix(1., li, .55); vec3 dak = mix(k, bk*.32, vol*.9); dak = mix(dak, bk*(.30 + .95*bl)*l2, in_); k = mix(mix(k, bk*.86*l2*(.85 + .3*no(n*2.)), smoothstep(g - .01, g + .012, f)), dak, fijn); }
  k *= .93 + .14*fb(n*.08 + 11., 3); o = vec4(pow(clamp(k, 0., 1.), vec3(.94)), 1.);
}`;

/* ---- klaarzetten ---- */
const lsKan = () => { try{ return !!window.WebGL2RenderingContext && SET.gl !== 0 && SET.land !== false; }catch(e){ return false; } };
const lsWeet = () => { try{ const q = JSON.parse(localStorage.getItem('ve_land') || '{}'); return !q.kw ? 0 : Date.now() - q.t > 2592e5 ? q.kw - 1 : q.kw; }catch(e){ return 0; } }, lsOnthoud = kw => { try{ localStorage.setItem('ve_land', JSON.stringify({kw, t:Date.now()})); }catch(e){} };   // net als bij 09d: na drie dagen mag het weer een stap mooier
function lsStart(){
  if(LS.stand) return; LS.stand = -1; const w = lsWeet(), moet = SET.gl === 1; LS.kw = moet ? 0 : Math.min(2, w); if(w > 2 && !moet) return;
  try{
    const c = LS.c = document.createElement('canvas'); c.width = c.height = LSPX; const g = c.getContext('webgl2', {alpha:false, antialias:false, depth:false, preserveDrawingBuffer:true, failIfMajorPerformanceCaveat:!moet}); if(!g) return;
    if(!moet){ const x = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); if(/swiftshader|llvmpipe|softpipe|software|basic render/i.test(n)){ const q = g.getExtension('WEBGL_lose_context'); if(q) q.loseContext(); return; } }
    LS.g = g; lsBouw(g); LS.stand = 2;
    c.addEventListener('webglcontextlost', e => { e.preventDefault(); LS.stand = -1; LS.g = null; });   // de tegels die er al zijn blijven staan
    c.addEventListener('webglcontextrestored', () => { LS.weg = (LS.weg || 0) + 1; if(LS.weg > 2) return; try{ LS.g = c.getContext('webgl2'); lsBouw(LS.g); LS.kaart = null; LS.stand = 2; baseDirty = true; }catch(e){ LS.stand = -1; } });
  }catch(e){ LS.stand = -1; console.warn('[Vesting Europa] geen landschap:', e); }
}
function lsBouw(g){
  const vs = `#version 300 es
void main(){ gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`; LS.P = [LS_HOOG, LS_KLEUR].map(f => fgProg(g, vs, f)); LS.va = g.createVertexArray(); g.bindVertexArray(LS.va);
  const tex = (i, f) => { const t = g.createTexture(); g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t); for(const k of ['MIN_FILTER', 'MAG_FILTER']) g.texParameteri(g.TEXTURE_2D, g['TEXTURE_' + k], f); for(const k of ['WRAP_S', 'WRAP_T']) g.texParameteri(g.TEXTURE_2D, g['TEXTURE_' + k], g.CLAMP_TO_EDGE); return t; };
  LS.t = [tex(0, g.LINEAR), tex(1, g.LINEAR), tex(2, g.NEAREST)]; g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, LSH, LSH, 0, g.RGBA, g.UNSIGNED_BYTE, null); LS.f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, LS.f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, LS.t[2], 0);
}
// de terreinsoorten van de hele kaart als twee kleine plaatjes
function lsKaart(){
  const g = LS.g, q = Math.min(2.4, 4000/Math.max(W, H), g.getParameter(g.MAX_TEXTURE_SIZE)/Math.max(W, H)), c = document.createElement('canvas'), x = c.getContext('2d', {alpha:false}); c.width = Math.ceil(W*q); c.height = Math.ceil(H*q); x.lineWidth = 1.4/q; g.pixelStorei(g.UNPACK_ALIGNMENT, 4);
  [{m:'#f00', h:'#0f0', w:'#00f'}, {d:'#f00'}].forEach((K, i) => { x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.setTransform(q, 0, 0, q, 0, 0); for(const p of PIDS){ const k = K[TER[p]]; if(k){ x.fillStyle = x.strokeStyle = k; x.fill(PATH[p], 'evenodd'); x.stroke(PATH[p]); } } g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, LS.t[i]); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, c); });
  LS.kaart = DATA; LS.T.clear();
}
function lsTegel(l, i, j){   // tegel (i, j) van fijnheid l: 2^(l/2) beeldpunten per kaarteenheid
  const g = LS.g, d = Math.pow(2, l/2), m = kz(1), b = LSPX/d, r = LSR/m, hd = Math.min(d, 16*m), n = Math.min(LSH, Math.ceil((b + 2*r)*hd) + 2), eu = MAPNAME !== 'world';
  const teken = (P, x, y, z, w) => { g.useProgram(P.p); const u = P.u, zet = (k, f, ...a) => u[k] && g[f](u[k], ...a); zet('uT', 'uniform1i', 0); zet('uD', 'uniform1i', 1); zet('uH', 'uniform1i', 2); zet('uV', 'uniform4f', x, y, z, 0); zet('uW', 'uniform2f', W, H); zet('uM', 'uniform1f', m); zet('uG', 'uniform3f', 53, eu ? 490 : 636, eu ? 0 : 1); zet('uO', 'uniform3f', i*b - r, j*b - r, hd); g.viewport(0, 0, w, w); g.drawArrays(g.TRIANGLES, 0, 3); };
  g.bindVertexArray(LS.va); g.disable(g.BLEND); g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D, null); g.bindFramebuffer(g.FRAMEBUFFER, LS.f); teken(LS.P[0], i*b - r, j*b - r, hd, n);
  g.bindFramebuffer(g.FRAMEBUFFER, null); g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D, LS.t[2]); teken(LS.P[1], i*b, j*b, d, LSPX);
}

/* ---- tegels ---- */
const lsDeel = k => { if(!lsAan() || mapMode() !== 'pol') return 0; const a = clamp((LSWEG - kz(k))/(LSWEG - LSVOL), 0, 1); return a*a*(3 - 2*a); };   // hoeveel landschap zie je bij zoom k (0..1)?
const lsAan = () => lsKan() && LS.stand >= 0;
const lsSleutel = (l, i, j) => l + '/' + i + '/' + j;
function lsVak(J){ const l = Math.ceil(2*Math.log2(J.s*.9)) - LS.kw - (J.grof || 0), b = LSPX/Math.pow(2, l/2); return {l, b, i0:Math.max(0, Math.floor(J.vx0/b)), i1:Math.min(Math.ceil(W/b) - 1, Math.floor(J.vx1/b)), j0:Math.floor(J.vy0/b), j1:Math.min(Math.ceil(H/b) - 1, Math.floor(J.vy1/b))}; }
// welke tegels ontbreken er nog voor deze tekenklus? Tegels met alleen zee slaan we over
function lsNodig(J){
  if(LS.stand === 0) lsStart(); if(LS.stand !== 2) return null; if(LS.kaart !== DATA) lsKaart();
  const v = J.lv2 = lsVak(J), uit = []; J.tg = []; for(let j = v.j0; j <= v.j1; j++) for(let i = v.i0; i <= v.i1; i++){ const x = i*v.b, y = j*v.b; if(!J.vis.some(p => { const b = BBOX[p]; return b[0] < x + v.b && b[2] > x && b[1] < y + v.b && b[3] > y; })) continue; const s = lsSleutel(v.l, i, j), c = LS.T.get(s); J.tg.push([i, j, s]); if(c){ LS.T.delete(s); LS.T.set(s, c); } else uit.push([v.l, i, j, s]); }
  const n = J.tg.length*(J.grof ? 4 : 1); LS.max = n + Math.max(8, Math.round(n*(isTouch ? .7 : 1.6)));
  // net ingezoomd en nog veel te tekenen? Dan eerst een grove versie, die is er vier keer zo snel, en daarna de scherpe
  if(!J.grof && !J.meteen && uit.length*(LS.tijd.length > 1 ? Math.max(...LS.tijd.slice(1)) : 60) > 220 && !(CV && CV.J && Math.abs(Math.log(CV.k/J.cam.k)) < .3)){ J.grof = 2; J.later = true; return lsNodig(J); } return uit;
}
function lsMaak(J){   // één beurt: een paar tegels. Geeft false als het apparaat het niet aankan
  const n = LS.tijd.length < 4 ? 1 : clamp(Math.floor(14/Math.max(...LS.tijd.slice(1))), 1, FT > 30 ? 2 : 4); for(let q = 0; q < n && J.nog.length; q++){
    const [l, i, j, s] = J.nog.shift(), meet = LS.tijd.length < 4, t0 = performance.now(), g = LS.g; if(!g || g.isContextLost()) return false; lsTegel(l, i, j); if(meet) g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4));
    let c = null; while(LS.T.size >= LS.max){ const k = LS.T.keys().next().value; if(J.tg.some(x => x[2] === k)) break; c = LS.T.get(k); LS.T.delete(k); } if(!c){ c = document.createElement('canvas'); c.width = c.height = LSPX; } c.getContext('2d', {alpha:false}).drawImage(LS.c, 0, 0); LS.T.set(s, c);
    if(meet){ LS.tijd.push(performance.now() - t0); if(LS.tijd.length === 4 && SET.gl !== 1){
      const m = LS.tijd.slice(1).sort((a, b) => a - b)[1], traag = m > 120; if(traag || m*J.tg.length*(J.grof ? 4 : 1) > LS.ruimte){ LS.kw = traag ? 3 : LS.kw + 1; lsOnthoud(LS.kw); if(LS.kw > 2){ LS.stand = -1; LS.T.clear(); return false; } LS.tijd = [0]; J.nog = lsNodig(J); if(!J.nog) return false; }   // grover: de helft van de tegels. Nog te traag: de effen kaart
    } }   // de eerste tegel telt niet mee: dan worden de shaders nog klaargezet
  } return true;
}

/* ---- op de kaart ---- */
// de rand langs de grens van elk land: het land zelf, min een wazige versie van zichzelf. Klein getekend en vergroot, dus zonder dure filters
function lsGloed(J){
  const F = Math.max(2, Math.round(3*Q)), w = Math.ceil(J.cv.width/F), h = Math.ceil(J.cv.height/F), w2 = Math.ceil(w/4), h2 = Math.ceil(h/4), mk = (a, b) => { const c = document.createElement('canvas'); c.width = a; c.height = b; return c; }, m = LS.m1 ||= mk(1, 1), n = LS.m2 ||= mk(1, 1), me = G && G.player; m.width = w; m.height = h; n.width = w2; n.height = h2;
  const a = m.getContext('2d'), b = n.getContext('2d'), LP = lodPaths(lodFor(2*J.cam.k)), van = {}; J.van = van; J.F = F; J.vis.forEach(p => (van[ownerNow(p)] ||= {ps:[]}).ps.push(p));
  for(const c in van){ const o = van[c], foe = me && c !== me && atWar(me, c); o.foe = foe; o.k = foe ? '#D2301C' : colorOf(c);
    a.globalCompositeOperation = 'source-over'; a.setTransform(1, 0, 0, 1, 0, 0); a.clearRect(0, 0, w, h); a.setTransform(J.s/F, 0, 0, J.s/F, J.tx/F, J.ty/F); a.fillStyle = a.strokeStyle = '#000'; a.lineWidth = J.cam.k; for(const p of o.ps){ a.fill(LP[p], 'evenodd'); a.stroke(LP[p]); }
    b.clearRect(0, 0, w2, h2); b.imageSmoothingEnabled = true; b.imageSmoothingQuality = 'high'; b.drawImage(m, 0, 0, w, h, 0, 0, w/4, h/4);
    const x = (o.c = mk(w, h)).getContext('2d'); x.fillStyle = o.k; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'destination-out'; x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(n, 0, 0, w/4, h/4, 0, 0, w, h);
  }
}
// één tegel van de kaartbuffer (t = [x, y, w, h] in beeldpunten): effen kleur, landschap, zweem en randen, en dan in één keer op de kaart
function lsLand(J, ctx, t, vis, vp){
  const f = J.lf, s = J.s, S = LS.s ||= document.createElement('canvas'), x = LS.sx ||= S.getContext('2d'), kaart = () => x.setTransform(s, 0, 0, s, J.tx - t[0], J.ty - t[1]), me = G && G.player; if(S.width < t[2] || S.height < t[3]){ S.width = Math.max(S.width, t[2]); S.height = Math.max(S.height, t[3]); }
  const vul = (alles, a) => { x.globalAlpha = a; for(let i = 0; i < vis.length; i++) if(alles(vis[i])) x.fill(vp[i], 'evenodd'); }, pat = (P, alles, a) => { if(P.setTransform) P.setTransform(new DOMMatrix().scale(Q/s)); x.fillStyle = P; vul(alles, a); };
  x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, S.width, S.height); x.beginPath(); x.rect(0, 0, t[2], t[3]); x.clip(); kaart();
  for(let n = 0; n < 2; n++) for(let i = 0; i < vis.length; i++){ x.fillStyle = FILL[vis[i]]; x.fill(vp[i], 'evenodd'); }   // twee keer: dan blijft er geen dun lijntje open tussen twee provincies
  x.globalCompositeOperation = 'source-atop'; const vij = p => me && G.ctrl[p] !== me && atWar(me, G.ctrl[p]);
  if(f < 1){ if(!(SET.easy && G)){ terrainScale(s); x.globalAlpha = 1 - f; for(let i = 0; i < vis.length; i++) fillTerrain(x, vis[i], vp[i]); } if(me && !SET.cb && enemiesOf(me).length){ if(!HATCH || HATCHCB) HATCH = hatchPattern(); pat(HATCH, vij, 1 - f); } }
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = f; x.imageSmoothingEnabled = true; const v = J.lv2, ax = i => Math.round(J.tx + i*v.b*s) - t[0], ay = j => Math.round(J.ty + j*v.b*s) - t[1];
  for(const [i, j, k] of J.tg){ const c = LS.T.get(k), a = ax(i), b = ay(j), a1 = ax(i + 1), b1 = ay(j + 1); if(c && a < t[2] && b < t[3] && a1 > 0 && b1 > 0) x.drawImage(c, a, b, a1 - a, b1 - b); }
  kaart(); x.globalAlpha = .21*f; for(let i = 0; i < vis.length; i++){ x.fillStyle = FILL[vis[i]]; x.fill(vp[i], 'evenodd'); }
  const van = {}; vis.forEach((p, i) => (van[ownerNow(p)] ||= new Path2D()).addPath(vp[i])); x.imageSmoothingQuality = 'high';
  for(const c in van){ const o = J.van[c]; if(!o) continue; x.save(); x.clip(van[c], 'evenodd'); x.setTransform(1, 0, 0, 1, 0, 0); for(const a of o.foe ? [1, .8] : [1, .55]){ x.globalAlpha = a*f; x.drawImage(o.c, 0, 0, o.c.width, o.c.height, -t[0], -t[1], o.c.width*J.F, o.c.height*J.F); } x.restore(); }
  if(me && SET.cb){ OWNPAT ||= ownPattern(); pat(OWNPAT, p => G.ctrl[p] === me, 1); if(!HATCH || !HATCHCB) HATCH = hatchPattern(); pat(HATCH, vij, .55); }
  x.restore(); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.drawImage(S, 0, 0, t[2], t[3], t[0], t[1], t[2], t[3]); ctx.restore();
}
// een provincie wisselt van eigenaar: alleen dat stuk kaart opnieuw, met de rand van de buren erbij
function lsVerf(J, ps){
  lsGloed(J); const r = 26*Q, cv = J.cv, s = J.s, ctx = J.ctx, k = J.cam.k;
  for(const p of ps){
    const b = BBOX[p], x0 = Math.max(0, Math.floor(b[0]*s + J.tx - r)), y0 = Math.max(0, Math.floor(b[1]*s + J.ty - r)), x1 = Math.min(cv.width, Math.ceil(b[2]*s + J.tx + r)), y1 = Math.min(cv.height, Math.ceil(b[3]*s + J.ty + r)); if(x1 <= x0 || y1 <= y0) continue;
    const t = [x0, y0, x1 - x0, y1 - y0], g = [(x0 - J.tx)/s, (y0 - J.ty)/s, (x1 - J.tx)/s, (y1 - J.ty)/s]; drawLand(J, t, true);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.beginPath(); ctx.rect(...t); ctx.clip(); ctx.setTransform(Q, 0, 0, Q, 0, 0); const taken = drawLabels(ctx, J.cam, J.bw, J.bh, ...g); ctx.setTransform(s, 0, 0, s, J.tx, J.ty); drawRoutes(ctx, ...g, k); ctx.setTransform(Q, 0, 0, Q, 0, 0); drawObjects(ctx, J.cam, J.bw, J.bh, ...g); drawCities(ctx, J.cam, J.bw, J.bh, ...g, taken, true); ctx.restore();
  }
}
