'use strict';
/* Tekent één beeldje van een soort uit vuur.js (WebGL2, in de browser van maakvuur.js). */
const VU_SS = 2;   // twee keer zo groot rekenen en dan verkleinen
let VUG = null;
function vuGl(){
  if(VUG) return VUG;
  const c = document.createElement('canvas'), g = c.getContext('webgl2', {preserveDrawingBuffer:true, premultipliedAlpha:false, alpha:true}), mk = (t, s) => { const q = g.createShader(t); g.shaderSource(q, s); g.compileShader(q); if(!g.getShaderParameter(q, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(q)); return q; };
  const pr = g.createProgram(); g.attachShader(pr, mk(g.VERTEX_SHADER, '#version 300 es\nlayout(location=0) in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }')); g.attachShader(pr, mk(g.FRAGMENT_SHADER, VU_FS)); g.linkProgram(pr); if(!g.getProgramParameter(pr, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(pr)); g.useProgram(pr);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
  const u = new Proxy({}, {get:(o, k) => o[k] ??= g.getUniformLocation(pr, k)}); return VUG = {c, g, u};
}
const vuTijd = (v, i) => v.duur*Math.pow((i + .45)/v.n, 1.25);   // in het begin gaat het snel: daar de meeste beeldjes
function vuurBeeld(k, i){
  const v = VUUR[k] || ATOOM[k], W = v.cel, H = v.hoog || v.cel, {c, g, u} = vuGl(), ss = VU_SS, t = v.lus ? i/v.n : vuTijd(v, i), R = vuRnd((v.zaad || 11)*7919 + 5), B = v.bol(t, R, i), o = v.o(t, i);
  c.width = W*ss; c.height = H*ss; g.viewport(0, 0, W*ss, H*ss); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
  const n = Math.min(48, B.length), p4 = new Float32Array(192), q4 = new Float32Array(192); for(let j = 0; j < n; j++){ p4.set(B[j].slice(0, 4), j*4); q4.set([B[j][4], B[j][5], B[j][6], 0], j*4); }
  g.uniform2f(u.uCel, W*ss, H*ss); g.uniform2f(u.uVoet, ...v.voet); g.uniform1f(u.uS, v.s*ss); g.uniform1i(u.uN, n); g.uniform4fv(u['uP[0]'], p4); g.uniform4fv(u['uQ[0]'], q4);
  g.uniform1f(u.uK, o.K); g.uniform1f(u.uAmp, o.amp); g.uniform1f(u.uFq, o.fq); g.uniform1f(u.uUit, o.uit); g.uniform1f(u.uRand, o.rand); g.uniform1f(u.uGrond, o.lucht ? 0 : 1); g.uniform1f(u.uDik, o.dik); g.uniform1f(u.uKorst, o.korst ?? 1); g.uniform1f(u.uAmb, o.amb ?? .4); g.uniform1f(u.uVuur, o.vuur || 0); g.uniform3f(u.uHart, ...(o.hart || [0, .2, 0]));
  g.uniform3f(u.uMid, (v.zaad || 11)*.37, 5.2 + (o.dr || 0), 2.9); g.uniform3f(u.uShift, ...(o.shift || [0, 0, 0])); g.uniform3f(u.uLicht, ...vuLin(o.licht)); g.uniform3f(u.uDonker, ...vuLin(o.donker)); const l = [-0.6, 1.24, 0.46], m = Math.hypot(...l); g.uniform3f(u.uL, ...l.map(q => q/m));
  g.uniform2f(u.uKring, o.kring || 0, o.stijg || 0); g.drawArrays(g.TRIANGLES, 0, 3);
  const f = document.createElement('canvas'); f.width = W; f.height = H; const x = f.getContext('2d'); x.imageSmoothingQuality = 'high';
  if(v.puin) vuPuin(x, v, t, W, H, 0); x.drawImage(c, 0, 0, W, H); if(v.puin) vuPuin(x, v, t, W, H, 1);
  if(v.na) v.na(x, t, i, W, H); vuRand(x, W, H, H*Math.min(.13, (1 - v.voet[1])*.8)); return f;
}
// naar de randen van het beeldje uitdoven (onderaan over een strook van r punten): anders eindigt een stofwolk op de grond in een rechte snede
function vuRand(x, W, H, r){
  x.globalCompositeOperation = 'destination-in';
  for(const [n, a, b, g] of [[H, 3, r, x.createLinearGradient(0, 0, 0, H)], [W, 3, 3, x.createLinearGradient(0, 0, W, 0)]]){ g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1/n, 'rgba(0,0,0,0)'); g.addColorStop((1 + a)/n, '#000'); for(let i = 0; i <= 8; i++){ const q = i/8; g.addColorStop(1 - (1 + b*(1 - q))/n, `rgba(0,0,0,${1 - q*q*(3 - 2*q)})`); } g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
  x.globalCompositeOperation = 'source-over';
}
// rondvliegende kluiten met een spoortje, in een boog
function vuPuin(x, v, t, W, H, voor){
  const R = vuRnd((v.zaad || 11)*331 + 7), sp = Math.sin(.66), cp = Math.cos(.66), S = v.s, at = (d, q) => { const y = Math.max(0, d.vy*q - 3.1*q*q); return [v.voet[0]*W + d.vx*q*S, v.voet[1]*H - (y*cp - d.vz*q*sp)*S, y]; };
  for(let i = 0; i < v.puin; i++){ const a = i*2.399 + R(), h = .7 + 1.0*R(), d = {vx:Math.cos(a)*(.75 + .7*R()), vz:Math.sin(a)*(.6 + .6*R()), vy:h*1.5}, r = (.6 + 1.0*R())*W/128, einde = d.vy/3.1; if((d.vz > 0 ? 1 : 0) !== voor || t < .02) continue;
    const q = Math.min(t, einde), al = t > einde ? Math.max(0, 1 - (t - einde)/.12) : 1; if(al <= 0) continue; const e = at(d, q), b = at(d, Math.max(0, q - .07));
    x.globalAlpha = al*.5; x.strokeStyle = t < .22 ? '#FFB347' : v.kluit || '#4A4038'; x.lineWidth = r*1.1; x.lineCap = 'round'; x.beginPath(); x.moveTo(b[0], b[1]); x.lineTo(e[0], e[1]); x.stroke(); x.globalAlpha = al; x.fillStyle = t < .1 ? '#FFE2A0' : v.kluitd || '#2B2521'; x.beginPath(); x.arc(e[0], e[1], r, 0, 7); x.fill(); }
  x.globalAlpha = 1;
}
