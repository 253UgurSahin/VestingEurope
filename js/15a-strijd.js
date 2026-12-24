'use strict';
/* ================= gevechten in beeld ================= */
/* Wat je ziet als er gevochten wordt: mondingsvuur, lichtspoor, inslagen, explosies, rook, brand, kraters en wrakken, plus de bommen,
   raketten en parachutes. De explosies zijn vooraf uitgerekend met een stromingssimulatie (tools/objecten/maakvuur.js → img/vuur.webp).
   Elke schutter schiet op de maat van bwKlok: bij pauze staat alles stil en er kan zich nooit iets ophopen. Alles hieronder tekent met een
   'pen': PEN2 zet het op een gewoon canvas, GLP (09d-figuren.js) doet hetzelfde met de grafische kaart. Een plek is altijd (x, y) op de
   grond in schermpixels, met h = hoeveel pixels erboven. Puur beeld: niets hiervan komt in de spelstand en niets beïnvloedt de simulatie. */
const VUUR = {   // [breed, hoog, beeldjes, voet x, voet y, duur in ms, kromme, beeldpunten per modeleenheid]: dit drukt tools/objecten/maakvuur.js af
  knal:[144, 144, 28, .5, .74, 1250, 1.45, 49], knal2:[144, 144, 28, .5, .74, 1250, 1.45, 49], knal3:[144, 144, 28, .5, .74, 1250, 1.45, 49], aarde:[144, 144, 22, .5, .82, 1000, 1.25, 37], aarde2:[144, 144, 22, .5, .82, 1000, 1.25, 37],
  water:[112, 144, 22, .5, .88, 1150, 1.2, 31], lucht:[96, 96, 16, .5, .5, 950, 1.4, 41], lucht2:[96, 96, 16, .5, .5, 950, 1.4, 41], rook:[96, 96, 12, .5, .5, 0, 1.2, 44], rook2:[96, 96, 12, .5, .5, 0, 1.2, 44], rook3:[96, 96, 12, .5, .5, 0, 1.2, 44],
  vlam:[80, 112, 20, .5, .92, 0, 1, 44], mond:[112, 64, 6, .125, .5, 110, 1, 78]};
const VUKEUS = {knal:['knal', 'knal2', 'knal3'], aarde:['aarde', 'aarde2'], lucht:['lucht', 'lucht2'], rook:['rook', 'rook2', 'rook3']}, VUTINT = {stof:'#CDB48C', zwart:'#46403A', rook:'#EDE9E2'};
const ATOOM = {atoom:[224, 224, 24, .5, .8, 3700]};
const vuVel = (T, url, breed) => { const b = {T, url, img:null, ok:false, v:{}}; let x = 0, y = 0, rij = 0; for(const k in T){ const [w, h, n] = T[k], q = b.v[k] = []; if(x && x + w > breed || x && rij && h > rij){ x = 0; y += rij; rij = 0; } for(let i = 0; i < n; i++){ if(x + w > breed){ x = 0; y += rij; rij = 0; } rij = Math.max(rij, h); q.push([x, y]); x += w; } } return b; };
const VUA = vuVel(VUUR, 'img/vuur.webp', 2048), VUT = vuVel(ATOOM, 'img/atoom.webp', 1792), VUR = {};
function strijdLaad(){ if(!VUA.img) bwLaad(VUA); return VUA.ok; }
const strijdKan = () => VUA.ok || (bwN > 40 || SJ.size > 0) && strijdLaad();   // vlak na het begin van een spel nog even wachten met ophalen, tenzij er al gevochten wordt
function vuRookmaken(){   // alleen voor PEN2: dezelfde rook in drie kleuren, de flits en de krater
  const [w, h, n] = VUUR.rook, L = VUKEUS.rook, vel = (b, H, f) => { const c = document.createElement('canvas'); c.width = b; c.height = H; f(c.getContext('2d')); return c; }, bron = vel(w*n, h*L.length, x => L.forEach((k, j) => VUA.v[k].forEach((q, i) => x.drawImage(VUA.img, q[0], q[1], w, h, i*w, j*h, w, h))));
  for(const k in VUTINT) VUR[k] = vel(w*n, h*L.length, x => { x.drawImage(bron, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = VUTINT[k]; x.fillRect(0, 0, w*n, h*L.length); x.globalCompositeOperation = 'destination-in'; x.drawImage(bron, 0, 0); });
  VUR.gloed = vel(64, 64, x => { const r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,250,232,1)'); r.addColorStop(.3, 'rgba(255,226,160,.5)'); r.addColorStop(1, 'rgba(255,180,90,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); });
  VUR.krater = vel(64, 40, y => { y.scale(1, .62); const q = y.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(18,13,8,.9)'); q.addColorStop(.45, 'rgba(26,19,11,.62)'); q.addColorStop(1, 'rgba(34,25,14,0)'); y.fillStyle = q; y.beginPath(); for(let i = 0; i < 18; i++){ const a = i*BW2/18, R = 31*(i % 2 ? .66 + .2*fxjRnd(i, 3) : .9 + .1*fxjRnd(i, 5)); y.lineTo(32 + Math.cos(a)*R, 32 + Math.sin(a)*R); } y.closePath(); y.fill(); });
}
function vuBeeld(ctx, b, k, i, x, y, w){ const v = b.T[k], q = b.v[k][Math.floor(i)], h = w*v[1]/v[0]; ctx.drawImage(b.img, q[0], q[1], v[0], v[1], x - v[3]*w, y - v[4]*h, w, h); }

/* ---- de pen voor een gewoon canvas ---- */
const BWSP = .6131, BWCP = .79;   // de kaart ligt schuin onder de camera: zoveel telt een stap naar voren, en zoveel een stuk omhoog, op het scherm
const PEN2 = {gl:false, ctx:null,
  op(ctx){ this.ctx = ctx; if(VUA.ok && !VUR.stof) vuRookmaken(); return this; },
  // beeldje f van soort k met de voet op (x, y); m = maat (1 = ware grootte naast een tank), a = dekking, kl = kleur van de rook, ri = gedraaid
  bord(k, f, x, y, h, m, a = 1, kl = '', ri = 0){
    const v = VUUR[k], u = bwU()*m/v[7], w = v[0]*u, g = v[1]*u, Y = y - h*BWCP; if(a < .02 || x + w < 0 || x - w > CW || Y + g < 0 || Y - g > CH) return;
    const i = clamp(Math.floor(f), 0, v[2] - 1), q = VUA.v[k][i], c = this.ctx, b = kl ? VUR[kl] : VUA.img, X0 = kl ? i*v[0] : q[0], Y0 = kl ? VUKEUS.rook.indexOf(k)*v[1] : q[1]; c.globalAlpha = Math.min(1, a);
    if(ri){ c.save(); c.translate(x, Y); c.rotate(ri); c.drawImage(b, X0, Y0, v[0], v[1], -v[3]*w, -v[4]*g, w, g); c.restore(); } else c.drawImage(b, X0, Y0, v[0], v[1], x - v[3]*w, Y - v[4]*g, w, g); c.globalAlpha = 1;
  },
  // een lichtspoor, vonk of vallende bom: van het ene punt in de lucht naar het andere
  streep(x0, y0, h0, x1, y1, h1, br, kl, a = 1){ const c = this.ctx; c.globalAlpha = a; c.strokeStyle = kl; c.lineWidth = br; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0 - h0*BWCP); c.lineTo(x1, y1 - h1*BWCP); c.stroke(); c.globalAlpha = 1; },
  gloed(x, y, h, r, a){ const c = this.ctx; c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, a); c.drawImage(VUR.gloed, x - r, y - h*BWCP - r, r*2, r*2); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; },
  krater(x, y, r, a){ const c = this.ctx; c.globalAlpha = a; c.drawImage(VUR.krater, x - r, y - r*.62, r*2, r*1.24); c.globalAlpha = 1; },
  ring(){}, licht(){},
  figuur(k, o){ const c = this.ctx; c.globalAlpha = o.al ?? 1; const ok = bwDraw(c, k, o.i ?? bwRi(o.a, (BEW[k] || VLOOT[k])[4], -1), o.wrak ? 'wrak' : o.col, o.x, o.y - (o.h || 0)*BWCP, o.u); c.globalAlpha = 1; return ok; }
};

/* ---- explosies, vonken en rook ---- */
// een grote klap duurt langer dan een kleine. f = welk beeldje hoort bij t: in het begin gaat het snel, daar staan de meeste. -1 = nog niet begonnen of al voorbij
const VUTEMPO = .86, vuDuur = (k, m) => VUUR[k][5]*VUTEMPO*Math.sqrt(clamp(m, .55, 2.6)), vuNr = (v, t, d = v[5]) => t < 0 || t >= d ? -1 : (v[2] - 1)*Math.pow(t/d, 1/(v[6] || 1.25));
const vuKeus = (k, z) => { const L = VUKEUS[k]; return L ? L[Math.floor(fxjRnd(z, 17)*L.length) % L.length] : k; };
function vuOp(pen, k, t, x, y, m = 1, z = 0, h = 0){   // één hele explosie, t ms na de klap
  const s = vuKeus(k, z), v = VUUR[s], d = vuDuur(s, m), f = vuNr(v, t, d); if(f < 0) return false; const U = bwU()*m;
  if(k === 'knal' || k === 'aarde' || k === 'lucht'){
    const vuur = k === 'knal' ? 1 : k === 'lucht' ? .45 : .3; if(t < 70) pen.gloed(x, y, h + .3*U, (k === 'knal' ? 1.1 : .55)*U, .95*(1 - t/70)); pen.licht(x, y, h + .55*U, 3.6*U, vuur*(1.7*Math.exp(-t/65) + (k === 'knal' ? .75*Math.exp(-t/300) : 0)));
    if(k !== 'lucht'){ if(t < 420) pen.ring(x, y, (.7 + 2.3*Math.sqrt(t/420))*U, .5*(1 - t/420)); vuVonken(pen, t, x, y, m, z, k === 'knal' ? pen.gl ? 16 - FG.kw*4 : 5 : pen.gl ? 9 - FG.kw*3 : 0, k === 'knal'); }
  } else if(k === 'water') pen.ring(x, y, (.35 + 1.5*Math.sqrt(t/d))*U, .8*(1 - t/d), true);
  pen.bord(s, f, x, y, h, m, Math.min(1, (1 - t/d)/.24)); return true;
}
// gloeiende splinters (of kluiten aarde) die wegvliegen, vallen en doven: elke baan volgt uit de tijd, er hoeft niets onthouden te worden
function vuVonken(pen, t, x, y, m, z, n, heet){
  const s = t/1000, U = bwU()*Math.sqrt(m); if(s > 1.3) return;
  for(let i = 0; i < n; i++){
    const r = j => fxjRnd(z*3.1 + i, j + 20), leef = heet ? .28 + .55*r(1) : .5 + .7*r(1); if(s > leef) continue;
    const ri = r(2)*BW2, el = .3 + 1.1*r(3), v = heet ? 4 + 8*r(4) : 3 + 4*r(4), rem = heet ? 3.2 : 1.1, c = Math.cos(ri)*Math.cos(el), q = Math.sin(ri)*Math.cos(el)*BWSP, op = Math.sin(el), pt = w => { const l = (1 - Math.exp(-rem*w))/rem*v; return [x + c*l*U, y + q*l*U, Math.max(0, .15 + op*l - 3.4*w*w)*U]; };
    const a = pt(Math.max(0, s - (heet ? .035 : .018))), b = pt(s), o = s/leef; pen.streep(...a, ...b, (heet ? .055 : .075)*U*(1 - .4*o), !heet ? '#3B2E20' : o < .35 ? '#FFF0C2' : o < .7 ? '#FFB44E' : '#E0602A', heet ? 1 - o*o*.8 : Math.min(1, (1 - o)*4), heet);
  }
}
// één rookwolkje, p = hoe oud (0..1): het bolt op, wordt ijler en lost op
const vuPluk = (pen, kl, p, x, y, h, m, a, z) => { if(p >= 0 && p < 1) pen.bord(vuKeus('rook', z), 11*Math.pow(p, .83), x, y, h, m, a*Math.min(1, p/.06, (1 - p)/.2), kl); };
// rook die opstijgt en met de wind uitwaaiert, de oudste wolkjes achteraan; z = zaad, m = maat, a = dichtheid, vuur = met vlammen aan de voet
function vuZuil(pen, x, y, z, m, a, vuur, h0 = 0){
  if(a <= .02) return; const U = bwU()*m, n = pen.gl ? 12 - FG.kw*3 : fxjLite || isTouch ? 4 : 6, T = 3900, q = (bwKlok/T + z)*n, b = Math.floor(q), r = q - b;
  if(vuur){ const fl = .8 + .2*Math.sin(bwKlok/47 + z*9)*Math.sin(bwKlok/83 + z); pen.licht(x, y, h0 + .5*U, 1.9*U, .5*a*fl); pen.bord('vlam', bwMod(bwKlok/98 + z*20, 20), x, y, h0, m*(.52 + .1*fl)*Math.min(1, a*1.4), Math.min(1, a*1.8)); }
  for(let j = n - 1; j >= 0; j--){ const f = (r + j)/n, i = b - j, w = fxjRnd(z + i*.37, 5) - .5; vuPluk(pen, f > .55 && i % 3 ? 'rook' : 'zwart', f, x + (f*f*1.7 + w*(.2 + .5*f) + .1*Math.sin(f*9 + i))*U, y + w*.1*U, h0 + (.2 + 3.1*(1 - Math.exp(-1.7*f)))*U, m*(.42 + 1.05*f), a*(.95 - .35*f), z + i); }
}

/* ---- de gevechten ---- */
// SJ: per provincie waar gevochten wordt; SJE: explosies, raketten en rook die vanzelf aflopen; SJK: kraters; SJW: wrakken; SJV: wie er vocht in het vorige beeld
let SJ = new Map(), SJE = [], SJK = [], SJW = [], SJV = new Map();
function strijdLeeg(){ SJ = new Map(); SJE = []; SJK = []; SJW = []; SJV = new Map(); }
const SJT = {tank:2300, kanon:3000, aa:1500, man:1500, boot:2300, schip:2700}, SJKT = 26000, SJWT = 20000;   // om de zoveel ms een schot (of een salvo); hoe lang kraters en wrakken blijven
const strijdT = (v, z) => SJT[v]*(.8 + .4*fxjRnd(z, 3));
// hoeveel beurten heeft deze schutter al gehad? De eerste schoten vallen kort na het begin, maar nooit allemaal tegelijk
const strijdFase = (v, z, S) => (bwKlok - S.t0)/strijdT(v, z) - .55*fxjRnd(z, 7);
function strijdSinds(v, z, t){ const S = SJ.get(t); if(!S) return 1e9; const p = strijdFase(v, z, S); return p < 0 ? 1e9 : (p - Math.floor(p))*strijdT(v, z); }   // ms na zijn laatste schot: voor de terugslag
const strijdExtra = e => { if(SJE.length < 60) SJE.push(e); };
const strijdKrater = (x, y, m, na = 0) => { SJK.push({x, y, m, t0:bwKlok + na}); if(SJK.length > 60) SJK.shift(); };
// voor het tekenen: welke gevechten zijn er bij, welke zijn beslist, en wie is er gesneuveld?
function strijdBegin(BT){
  const me = G.player, e = bwE();
  if(SJV.size){ let n = 0; for(const [id, [t, g]] of SJV) if(!unitById(id) && bwDr < 250 && n++ < 6) strijdDood(t, g, id); SJV = new Map(); }
  for(const t in BT){ const b = BT[t]; if(!P[t] || !P[b.from]) continue; let S = SJ.get(t); if(!S){ const a = P[t].a, z = fxjHash(t); SJ.set(t, S = {t, t0:bwKlok + 900*fxjRnd(z, 4), z, q:new Map(), zuil:[], r:.5, x:a[0], y:a[1], a:null, d:null}); } S.b = b; S.mijn = b.att === me || b.def === me; S.A = []; S.D = []; }   // gevechten die op dezelfde dag beginnen lopen niet gelijk
  for(const [t, S] of SJ) if(!BT[t]){ SJ.delete(t); strijdEinde(t, S, e); }
}
function strijdDood(t, g, id){   // een divisie is weg: haar voertuig ontploft en blijft als wrak liggen
  const F = g.fig; if(!F || !F.length) return; const wil = {tank:'tank', mot:'truck', art:'kanon', aa:'aa'}[t], L = F.filter(f => f.k === (g.sea ? 'boot' : wil || 'man')), f = (L.length ? L : F)[id % (L.length || F.length)], [x, y] = bwPlek(f.x, f.y), z = fxjRnd(id, 3), na = 500*fxjRnd(id, 8);
  strijdExtra({k:g.sea ? 'water' : 'knal', x, y, m:g.sea ? 1.2 : wil ? 1.35 : .95, t0:bwKlok + na, z}); if(g.sea) return;
  if(fgAan() && !wil){ for(let i = 0; i < 3; i++){ const q = F[(id + i*2) % F.length], [a, b] = bwPlek(q.x + (fxjRnd(id, i) - .5)*9, q.y + (fxjRnd(id, i + 4) - .5)*6); SJW.push({k:'man', a:q.a + fxjRnd(id, i + 7) - .5, x:a, y:b, z, t0:bwKlok + na + 60*i, h:0, col:o3col(g.c)}); } }
  strijdKrater(x, y, wil ? 1 : .7, na); if(wil && f.k === wil){ SJW.push({k:f.k, a:f.a, x, y, z, t0:bwKlok + na + 90, h:g.oy}); if(SJW.length > 14) SJW.shift(); }
}
function strijdEinde(t, S, e){   // beslist: een zware klap bij wie verliest, en daarna rook
  if(!S.zicht || !strijdLaad() || !fxjOn() || bwStil || bwDr >= 250) return;
  const won = G.ctrl[t] !== S.b.def, q = (won ? S.d : S.a) || [S.x, S.y], k = V.k, n = S.mijn ? 3 : 1, w0 = 700*fxjRnd(S.z, 9);
  for(let i = 0; i < n; i++) strijdExtra({k:'knal', x:q[0] + (i ? (i - 1.5)*38*e*k : 0), y:q[1] + (i ? (fxjRnd(S.z, i) - .6)*16*e*k : 0), m:[1.7, 1.25, 1.05][i], t0:bwKlok + w0 + i*170 + 120*fxjRnd(S.z, i + 4), z:S.z + i*.31});
  strijdKrater(q[0], q[1], 1.35, w0); strijdExtra({k:'zuil', x:q[0], y:q[1], t0:bwKlok + w0 + 260, d:S.mijn ? 7500 : 4000, z:S.z, m:won ? 1 : .75}); if(S.mijn) sfx('dreun');
}
// waar mikken bommenwerpers op? Op de linie van de vijand bij provincie p (of vanuit p), anders niets bijzonders
function strijdDoel(p, c){ for(const S of SJ.values()) if(S.t === p || S.b.from === p){ const q = atWar(c, S.b.att) ? S.a : atWar(c, S.b.def) ? S.d : null; if(q) return q; } return null; }
function strijdMeld(g){   // een groep die vecht meldt haar schutters aan bij het gevecht
  const S = SJ.get(g.vecht.t); if(!S || !g.fig) return; (g.att ? S.A : S.D).push(...g.fig); if(g.sea) S.zee = true; for(const id of g.ids){ const u = unitById(id); if(u) SJV.set(id, [u.t, g]); }
}
const strijdUit = (x, y, r = 60) => x < -r || x > CW + r || y < -r || y > CH + r*1.6;
// kraters en wrakken: onder de figuren
function strijdGrond(pen){
  if(!strijdKan()) return; const U = bwU();
  SJK = SJK.filter(q => bwKlok - q.t0 < SJKT); SJW = SJW.filter(q => bwKlok - q.t0 < SJWT);
  for(const q of SJK){ const t = bwKlok - q.t0, [x, y] = toScreen(q.x, q.y); if(t > 50 && !strijdUit(x, y)) pen.krater(x, y, .95*q.m*U, .7*Math.min(1, (SJKT - t)/9000), q.x + q.y); }
  if(kz(V.k) < BWVER) for(const q of SJW){ const t = bwKlok - q.t0, [x, y] = toScreen(q.x, q.y), man = q.k === 'man'; if(t >= 0 && !strijdUit(x, y) && !(man && !pen.gl)) pen.figuur(q.k, {x, y, a:q.a, u:man ? U*FGM : U, al:Math.min(1, (SJWT*(man ? .5 : 1) - t)/2500), wrak:!man, col:q.col, st:'val', z:q.z, t}); }
}
// waar gaat beurt c van deze schutter heen? Soms raak, vaak ernaast. Het doel staat op de kaart vast
function strijdKies(S, f, E, e, c){
  const klein = f.v === 'man' || f.v === 'aa', r = i => fxjRnd(f.z*1.7 + c, i), g = E.length ? E[Math.floor(r(1)*E.length)] : null, [bx, by] = g ? [g.x, g.y] : toScreen(S.x, S.y), raak = r(5) < .28, wijd = raak ? 5 : klein ? 10 : 20, m = bwPlek(bx + (r(2) - .5)*2*wijd*e, by + (r(3) - .45)*1.3*wijd*e);
  return {c, x:m[0], y:m[1], h:raak ? 0 : r(4), m:.8 + .45*r(6), z:r(8)*7, i:0, n:null, nat:!!g && (g.nat || g.k === 'boot')};
}
const strijdMik = (S, z) => { const q = S.q.get(z), d = q && (q.n || q); return d && d.x != null ? toScreen(d.x, d.y) : null; };   // waar kijkt hij naar?
// een inslag vlakbij: soldaten duiken plat, en een enkeling staat niet meer op
function strijdDekking(S, x, y, r){ for(const f of [...S.A || [], ...S.D || []]) if(f.k === 'man' && f.m && !f.m.dood){ const d = Math.hypot(f.x - x, (f.y - y)/BWSP); if(d < r) f.m.plat = bwKlok + 1300 + 1700*fxjRnd(f.z, 9); if(d < r*.36 && fxjRnd(f.z + bwKlok, 3) < .4) f.m.dood = bwKlok; } }
// één schutter: mondingsvuur, lichtspoor en inslag, afhankelijk van hoe lang geleden hij schoot
function strijdSchot(pen, S, f, E, e){
  const p = strijdFase(f.v, f.z, S), T = strijdT(f.v, f.z), c = Math.floor(p), t = (p - c)*T, U = bwU(), klein = f.v === 'man' || f.v === 'aa'; let q = S.q.get(f.z);
  if(p < 0){ if(!q) S.q.set(f.z, {c:-9, n:strijdKies(S, f, E, e, 0)}); return; }   // nog niet aan de beurt: vast richten
  if(!q || q.c !== c) S.q.set(f.z, q = q && q.n && q.n.c === c ? q.n : strijdKies(S, f, E, e, c)); if(!q.n && t > T*.35) q.n = strijdKies(S, f, E, e, c + 1);   // een tijdje na het schot zoekt hij het volgende doel: dan kan de toren er vast naartoe draaien
  const [X, Y] = toScreen(q.x, q.y), dx = X - f.mx, dy = Y - f.my, d = Math.hypot(dx, dy) || 1, mh = f.mh, doelh = .35*U;
  const spoor = (u, len, br, kl, bh = 0) => { if(u <= 0 || u >= 1) return; const v = Math.max(0, u - len*e/d), H = w => mh + (doelh - mh)*w + bh*4*w*(1 - w); pen.streep(f.mx + dx*v, f.my + dy*v, H(v), f.mx + dx*u, f.my + dy*u, H(u), br*e, kl, 1, true); };
  if(klein){   // geweer: één schot; mitrailleur en luchtdoelgeschut: een stoot, met om de paar kogels een lichtspoor
    const zwaar = f.v === 'aa', n = zwaar ? 5 : fxjRnd(f.z, 11) < .45 ? 6 : 1, stap = zwaar ? 95 : 74, vl = d/(1.9*e + .3), op = zwaar && S.b.air; if(t > n*stap + vl + 620) return;
    for(let i = 0; i < n; i++){
      const u = t - i*stap; if(u < 0) break; if(u < 55){ pen.bord('mond', u/55*4, f.mx, f.my, mh, zwaar ? .5 : .3, 1, '', f.a); if(u < 30) pen.licht(f.mx, f.my, mh, .8*U, .5); }
      if(!op){ if(n === 1 || !(i & 1)) spoor(u/vl, zwaar ? 20 : 15, zwaar ? 1.6 : 1.1, '#FFE3A0'); if(i & 1 || n === 1) vuPluk(pen, 'stof', (u - vl)/480, X + (fxjRnd(q.z, i) - .5)*13*e, Y + (fxjRnd(q.z, i + 9) - .5)*7*e, .12*U, zwaar ? .4 : .27, .85, q.z + i); }
    }
    if(op){ const a = f.a + (fxjRnd(q.z, 1) - .5)*.5, w = (60 + 50*fxjRnd(q.z, 2))*e; for(let i = 0; i < 2; i++) vuOp(pen, 'lucht', t - 240 - i*170, f.mx + Math.cos(a)*w*(.55 + .3*i), f.my + Math.sin(a)*w*.4, .62, q.z + i, (52 + 26*fxjRnd(q.z, 3 + i))*e); }
    return;
  }
  const kanon = f.v === 'kanon' || f.v === 'schip', M = kanon ? 1.05 : .8, vl = kanon ? 520 + d*1.7 : 45 + d/(.95*e + .3), u = t/vl;
  if(t < 100){ pen.bord('mond', t/100*5.9, f.mx, f.my, mh, M, 1, '', f.a); pen.licht(f.mx, f.my, mh, 2.6*U, 1.5*Math.exp(-t/45)); if(t < 45) pen.gloed(f.mx, f.my, mh, .42*U*M, .7*(1 - t/45)); }
  if(t < 1500) for(let i = 0; i < (pen.gl ? 4 : 2); i++){ const w = t/(900 + 190*i), v = (.25 + .5*i)*(1 - Math.exp(-4.5*w))*U*M; vuPluk(pen, 'rook', w, f.mx + Math.cos(f.a)*v, f.my + Math.sin(f.a)*v*BWSP, mh + .35*w*U, M*(.34 + .1*i), .7 - .1*i, q.z + i); }   // kruitdamp
  if(!f.nat && t < 900) for(let i = 0; i < (pen.gl ? 4 : 1); i++){ const a = f.a + (i - 1.5)*.75, w = t/900, v = (.25 + 1.1*(1 - Math.exp(-4*w)))*U*M; vuPluk(pen, 'stof', w, f.mx + Math.cos(a)*v*.8, f.my + Math.sin(a)*v*BWSP, .12*U, M*.42, .6, q.z + i + 4); }   // de luchtdruk jaagt stof op
  spoor(u, kanon ? 9 : 26, kanon ? 1.2 : 1.9, kanon ? '#E8C48A' : '#FFE9B4', kanon ? 16*e + d*.2 : 0);
  const na = t - vl; if(na < 0) return; const raak = q.nat && q.h > .3 ? 'water' : q.h < (kanon ? .4 : .34) ? 'knal' : 'aarde', m = q.m*(kanon ? 1.15 : .9)*(raak === 'aarde' ? .74 : raak === 'water' ? .66 : 1);
  if(!q.i){ q.i = 1; if(na < 300 && pen.gl) strijdDekking(S, X, Y, 19*m*e); if(na < 300 && !q.nat) strijdKrater(q.x, q.y, .75*m); if(na < 300 && S.mijn && kanon) sfx('inslag'); }
  if(q.nat && raak === 'knal'){ if(na < 700) vuVonken(pen, na, X, Y, m, q.z, pen.gl ? 14 : 4, true); if(na < 400) pen.licht(X, Y, 6*e, 3.2*U, 1.4*Math.exp(-na/110)); vuOp(pen, 'lucht', na, X, Y, m*1.5, q.z, 5*e); for(let i = 0; i < 3; i++) vuPluk(pen, 'zwart', (na - 140 - i*120)/1300, X + (i - 1)*4*e + na*.006*e, Y, (8 + na*.012)*e, m*(.5 + na/2600), .8, q.z + i); return; }   // een schip geraakt: vuur en zwarte rook, geen aarde
  vuOp(pen, raak, na, X, Y, m, q.z);
}
const sjMid = (F, o) => { if(!F.length) return null; let x = 0, y = 0; for(const f of F){ x += f.x; y += f.y; } const q = bwPlek(x/F.length, y/F.length); return o ? [o[0] + (q[0] - o[0])*.2, o[1] + (q[1] - o[1])*.2] : q; };
// alles wat boven de figuren hoort: schoten, inslagen, branden, bommen en losse explosies
function strijdTeken(pen, now, VL){
  if(!strijdKan() || !fxjOn()) return; const e = bwE(), k = V.k, max = pen.gl ? [240, 160, 90][FG.kw] : isTouch ? 34 : fxjLite ? 44 : 110; let n = 0;
  for(const S of SJ.values()){
    const [x, y] = toScreen(S.x, S.y); S.zicht = !strijdUit(x, y, 80); if(S.A.length) S.a = sjMid(S.A, S.a); if(S.D.length) S.d = sjMid(S.D, S.d); if(!S.zicht || bwStil || bwKlok < S.t0) continue;
    if(!S.A.length && !S.D.length){ if(S.mijn || fxjMore()) strijdLos(pen, S, x, y, e); continue; }   // geen figuren in beeld (vlakke fiches): alleen inslagen
    // hoe langer het duurt, hoe meer er brandt: achter de verdedigers, achter de aanvallers en als laatste iets kleins ertussen. Zo blijft te zien wie er vecht
    const wil = Math.min(S.zee ? 1 : S.mijn ? 3 : 1, Math.floor((bwKlok - S.t0 + 900)/2300)); while(S.zuil.length < wil && S.d && S.a){ const i = S.zuil.length, m = [-.34, 1.3, .46][i], ri = fxjRnd(S.z, i + 2) - .5, vx = S.a[0] - S.d[0], vy = S.a[1] - S.d[1], L = Math.hypot(vx, vy) || 1; S.zuil.push([S.d[0] + vx*m - vy/L*ri*70*e*k, S.d[1] + vy*m + vx/L*ri*50*e*k, bwKlok]); strijdKrater(S.zuil[i][0], S.zuil[i][1], .9); }
    for(const [F, E] of [[S.A, S.D], [S.D, S.A]]) for(const f of F) if(f.v && n < max){ n++; strijdSchot(pen, S, f, E, e); }
    S.zuil.forEach((q, i) => { const [zx, zy] = toScreen(q[0], q[1]); vuZuil(pen, zx, zy, S.z + i*.37, [.9, .75, .5][i], Math.min(1, (bwKlok - q[2])/900), i < 2); });
  }
  for(const q of SJW){ if(q.k === 'man') continue; const t = bwKlok - q.t0, [x, y] = toScreen(q.x, q.y); if(t > 0 && !strijdUit(x, y, 80)) vuZuil(pen, x, y, q.z, .8, Math.min(1, t/400)*clamp((SJWT*.8 - t)/3000, 0, 1), t < SJWT*.55, .3*bwU()); }
  if(VL) for(const f of VL.values()) strijdBommen(pen, f, e);
  const L = SJE; SJE = []; for(const q of L){ const t = (q.echt ? now : bwKlok) - q.t0; if(q.echt) overDirty = true; if(t < 0 || strijdEvent(pen, q, t, e)) SJE.push(q); }   // een nieuwe lijst, want een effect kan zelf een volgend effect klaarzetten
}
function strijdLos(pen, S, x, y, e){ for(let i = 0; i < (S.mijn ? 3 : 2); i++){ const T = 1500 + 260*i, p = (bwKlok - S.t0)/T + i*.31, c = Math.floor(p), r = j => fxjRnd(S.z + c, i*7 + j); vuOp(pen, r(1) < .45 ? 'knal' : 'aarde', (p - c)*T, x + (r(2) - .5)*62*e, y + (r(3) - .35)*40*e, .7 + .4*r(4), r(5)*9); } }
// bommen vallen als het vliegtuig over het doel komt: uitgerekend uit zijn plek op de baan
function strijdBommen(pen, f, e){
  const k = V.k; if(!f.p.length && f.t === 'fi') return; const vij = atWar(f.c, G.ctrl[f.b]) || !!strijdDoel(f.b, f.c);
  if(f.t !== 'fi' && vij){ const bo = f.t === 'bo', m = bo ? 5 : Math.min(3, 1 + (f.n > 2) + (f.n > 5)); for(let i = 0; i < m; i++){ const s0 = f.D + (bo ? -34 + i*15 : -8 - i*15)*e*k, ms = (f.s - s0)/f.v, val = bo ? 460 : 260; if(ms < 0 || ms > val + 2200) continue; const pl = bwBaan(f, s0), z = fxjRnd(f.z + Math.floor(bwKlok/f.T + f.z), i), [x, y] = toScreen(pl[0], pl[1]), X = x + (bo ? (z - .5)*16 : (i - (m - 1)/2)*17)*e, Y = y + (z - .3)*12*e;
      if(ms < val){ const q = ms/val, h = w => 27*e*(1 - w*w), c = w => -(1 - w)*val*f.v/k*.55; pen.streep(X + Math.cos(pl[2])*c(q), Y + Math.sin(pl[2])*c(q), h(q), X + Math.cos(pl[2])*c(q + .09), Y + Math.sin(pl[2])*c(q + .09), h(Math.min(1, q + .09)), 2*e, '#1B1713'); } else vuOp(pen, z < .6 ? 'knal' : 'aarde', ms - val, X, Y, bo ? 1.25 : 1.1, z*9 + i); } }
  if(!f.eng || !vij && f.t !== 'fi') return;
  const boven = f.p.filter(q => q[3] > f.D*.72 && q[3] < f.L - f.D*.85); if(!boven.length) return;
  for(let i = 0; i < 2; i++){ const T = 1000, p = bwKlok/T + f.z + i*.5, c = Math.floor(p), r = j => fxjRnd(f.z*3 + c, i*5 + j), q = boven[c % boven.length], s = f.s - (p - c)*T*f.v, b = toScreen(...bwBaan(f, s)); if(r(3) < .6) vuOp(pen, 'lucht', (p - c)*T, b[0] + (r(1) - .5)*46*e, b[1] + (r(2) - .5)*26*e, .55, r(4)*9, (q[5] || 24*e)*(.7 + .7*r(2)));   // luchtafweer
    if(f.t === 'fi' && (p - c) < .34){ const a = q[2], u = ((p - c)*9) % 1, h = q[5] || 0; for(const o of [-3, 3]){ const X = q[0] + Math.cos(a)*(12 + 40*u)*e - Math.sin(a)*o*e, Y = q[4] + Math.sin(a)*(12 + 40*u)*e*BWSP + Math.cos(a)*o*e*.8; pen.streep(X, Y, h, X + Math.cos(a)*11*e, Y + Math.sin(a)*11*e*BWSP, h, 1.1*e, '#FFE7A6', 1, true); } } }   // jagers die vuren
}
/* ---- losse gebeurtenissen: explosie, rook, raket, parachutes, stof ---- */
function strijdEvent(pen, q, t, e){   // geeft false als het voorbij is
  const [x, y] = toScreen(q.x, q.y), uit = strijdUit(x, y, 130), U = bwU();
  if(VUUR[q.k]){ if(q.g && !q.i){ q.i = 1; sfx(q.g); } return uit ? t < vuDuur(q.k, q.m) : vuOp(pen, q.k, t, x, y, q.m, q.z); }
  if(q.k === 'zuil'){ if(!uit) vuZuil(pen, x, y, q.z, q.m || 1, Math.min(1, t/500)*clamp((q.d - t)/2400, 0, 1), t < q.d*.7); return t < q.d; }
  if(q.k === 'stof'){ if(!uit) for(let i = 0; i < 8; i++){ const a = i*BW2/8 + q.z, n = t/q.d, w = (.3 + 1.1*fxjOut(n))*U; vuPluk(pen, 'stof', n, x + Math.cos(a)*w, y + Math.sin(a)*w*BWSP, (.12 + .3*n)*U, .55 + .25*fxjRnd(q.z, i), .8, q.z + i); } return t < q.d; }
  if(q.k === 'raket'){   // duikt schuin naar beneden met een rookspoor; de klap zelf staat apart in de rij
    const n = Math.min(1, t/q.d), pt = v => [x + 190*(1 - v)*e, y - 24*(1 - v)*e, 390*(1 - v)*(1 - .12*v)*e], m = pen.gl ? 26 : 14;
    if(t < q.d + 1100) for(let i = 0; i < m; i++){ const v = i/m; if(v > n) break; const b = pt(v); vuPluk(pen, 'rook', (t - v*q.d)/1100, ...b, .5, .85, q.z + i); }
    if(n < 1){ const b = pt(n), s = w => pt(n + w), a = s(-.055), v = s(-.1 - .015*Math.sin(t/17)); pen.streep(...a, ...v, 5.5*e, '#FFB04A', .8, true); pen.streep(...a, ...s(-.08), 3*e, '#FFF3CF', 1, true); pen.streep(...a, ...b, 4.4*e, '#565B4E'); pen.streep(...s(-.05), ...s(-.008), 2*e, '#A9AB98'); pen.licht(...a, 3*U, .8); }
    return t < q.d + 1100;
  }
  if(q.k === 'para'){   // drie transportvliegtuigen met parachutes erachteraan, elk op een eigen moment en plek
    const R = [[0, 0], [-42, -21], [-46, 19]], v = .17; for(const [a, b] of R){ const vx = -210 + t*v + a; if(vx < 420) pen.figuur('bo', {x:x + vx*e, y:y + b*.3*e, h:(118 - b*.8)*e, a:0, col:q.col, u:U*.7}); }
    for(let i = 0; i < 13; i++){ const [a, b] = R[i % 3], r = j => fxjRnd(q.z*9 + i, j), van = -80 + i*12 + (r(1) - .5)*18, s = t - (van + 210 - a)/v, dl = 2300 + 800*r(2), n = s/dl; if(s < 0) continue;
      if(n >= 1){ const w = s - dl; if(pen.gl && w < 1500) pen.figuur('man', {x:x + (van*.7 + 16)*e + Math.min(w, 700)*.012*e, y:y + (b*.6 + (r(3) - .5)*16)*e, a:.1 - .3*r(1), col:q.col, u:U*FGM, st:w < 160 ? 'kniel' : 'ren', t:w < 160 ? 600 : w/520 + r(2), al:Math.min(1, (1500 - w)/350)}); continue; }   // geland: opstaan en rennen
      pen.figuur('scherm', {i:i & 1, x:x + (van*(1 - .3*n) + 16*n + Math.sin(s/360 + i*1.7)*2.2)*e, y:y + (b*.6 + (r(3) - .5)*16)*e, h:(116 - b*.8)*(1 - n)*e, a:0, col:q.col, u:U*.5*Math.min(1, .3 + s/450), al:Math.min(1, (1 - n)/.08), zw:Math.sin(s/360 + i*1.7)*.16}); }
    return t < 6200;
  }
  if(q.k === 'val'){   // neergeschoten vliegtuig: brandend omlaag met een rookspoor, en dan de klap
    const n = Math.min(1, t/1400), w = v => [x + Math.cos(q.a)*52*v*e, y + Math.sin(q.a)*20*v*e, q.h*e*(1 - v*v)], m = pen.gl ? 22 : 9; for(let i = 0; i < m; i++){ const v = i/m; if(v > n) break; vuPluk(pen, 'zwart', (t - v*1400)/1300, ...w(v), .36, .9, q.z + i); }
    if(n < 1){ const b = w(n); pen.figuur(q.t, {x:b[0], y:b[1], h:b[2], a:q.a + n*.8, rol:n*4.2, duik:.2 + n*.7, col:q.col, u:U*.8}); pen.bord('vlam', t/42 % 20, b[0], b[1], b[2], .3, 1); pen.licht(...b, 1.6*U, .5); } else if(!q.i){ q.i = 1; const b = w(1), c = bwPlek(b[0], b[1]); strijdKrater(c[0], c[1], .85); strijdExtra({k:'knal', x:c[0], y:c[1], m:1.15, t0:bwKlok, z:q.z}); }
    return t < 2700;
  }
  return false;
}
// bommen, raketten, luchtlandingen en bunkers uit het spel zelf (fx in 09-tekenen.js). false = hier niet te tonen: dan de gewone ring
function strijdFx(p, kind){
  if(!fxjOn() || !P[p]) return false; if(kind === 'nuke'){ bwLaad(VUT); return false; }
  if(!strijdLaad() || fxjRM.matches) return false;
  const [x, y] = P[p].a, now = performance.now(), k = V.k, e = bwE(), c = G.ctrl[p], z = fxjHash(p), ex = o => strijdExtra({x, y, z, echt:1, t0:now, ...o});
  if(kind === 'raket' || kind === 'bomb'){ const w8 = kind === 'raket' ? 560 : 0; if(w8) ex({k:'raket', d:w8}); ex({k:'knal', m:w8 ? 2.1 : 1.3, t0:now + w8, g:'dreun'}); for(let i = 0; i < 3; i++) ex({k:i & 1 ? 'aarde' : 'knal', m:1 + .2*i, z:z + i + 1, t0:now + w8 + 110 + i*150 + 60*fxjRnd(z, i), x:x + [-26, 24, 4][i]*e*k, y:y + [4, 8, -14][i]*e*k}); strijdExtra({k:'zuil', x, y, z, m:1.15, t0:bwKlok + w8, d:8500}); strijdKrater(x, y, w8 ? 1.7 : 1.2, w8); return true; }
  if(kind === 'bunker'){ ex({k:'stof', d:1100}); return true; }
  if(kind === 'para'){ const u = G.units.find(q => q.t === 'para' && (q.att === p || q.loc === p)); ex({k:'para', col:o3col(u ? u.c : c)}); return true; }
  return false;
}
function strijdVliegerKwijt(VL){   // een eskader dat er het vorige beeld nog was en nu niet meer: neergeschoten
  const nu = new Set(G.air.map(w => w.id)); for(const [id, f] of SJA) if(!nu.has(id) && f.p.length && bwDr < 250){ const q = f.p[0], h = (q[5] || 24*f.e)/f.e, m = bwPlek(q[0], q[4]); strijdExtra({k:'val', x:m[0], y:m[1], h, a:q[2], t:f.t, col:o3col(f.c), t0:bwKlok, z:f.z}); break; }
  SJA = new Map(); if(VL) for(const f of VL.values()) for(const id of f.ids) SJA.set(id, f);
}
let SJA = new Map();
// zeeslag: jouw vloot en die van de vijand onder vuur in zeegebied id. A en D = lijsten van [x, y] in beeld, r = hoe sterk jij daar bent (0..1)
const SJZ = new Map();
function strijdZee(pen, id, A, D, r){
  if(!strijdLaad() || !fxjOn() || bwStil) return; const e = bwE(); let S = SJZ.get(id); if(!S || S.f < bwN - 60 || S.g !== G) SJZ.set(id, S = {g:G, t0:bwKlok, z:fxjRnd(+id, 5), q:new Map(), b:{}, x:0, y:0, mijn:true}); S.f = bwN;
  const maak = (F, E, w) => F.map(([x, y], i) => { const q = E[i % E.length], a = Math.atan2(q[1] - y, q[0] - x); return {x, y, nat:true, k:'schip', v:'schip', z:S.z + w + i*.31, a, mx:x + Math.cos(a)*9*e, my:y + Math.sin(a)*5*e, mh:7*e}; }), a = maak(A, D, 0), d = maak(D, A, .5);
  for(const [F, E] of [[a, d], [d, a]]) for(const f of F) strijdSchot(pen, S, f, E, e);
  const [x, y] = (r < .5 ? A : D)[0]; vuZuil(pen, x, y, S.z, .75, Math.min(1, (bwKlok - S.t0)/5000), true, 6*e);   // wie verliest staat in brand
}
/* ---- de stand van je eigen gevechten: een balkje dat heen en weer schuift, en uitgezoomd een ring (gevechten vlak bij elkaar samen in één) ---- */
function strijdBalken(ctx, u1){
  const me = G.player, e = bwE(), ver = V.k > 1.15, L = [];
  for(const b of G.battles){
    if(b.att !== me && b.def !== me || !P[b.t] || !P[b.from]) continue; const S = SJ.get(b.t); if(!S) continue;
    const A = toScreen(P[b.from].a[0], P[b.from].a[1]), B = toScreen(P[b.t].a[0], P[b.t].a[1]), los = !(S.a && S.d && (S.A.length || S.D.length)), a = los ? A : toScreen(S.a[0], S.a[1]), d = los ? B : toScreen(S.d[0], S.d[1]);
    const x = b.air && los ? B[0] : (a[0] + d[0])/2, y = los ? (b.air ? B[1] + 12*u1 : (a[1] + d[1])/2) : Math.min(a[1], d[1], (a[1] + d[1])/2 - 14*e) - (ver ? 17 : 26)*e; if(x < -30 || x > CW + 30 || y < -30 || y > CH + 30) continue;
    const mijn = clamp(b.att === me ? b.r : 1 - b.r, 0, 1); S.r += (mijn - S.r)*(bwStil ? 1 : bwZacht(350, bwDr));
    const o = ver && L.find(q => Math.hypot(q.x/q.n - x, q.y/q.n - y) < 24*u1); if(o){ o.x += x; o.y += y; o.r += S.r; o.n++; } else L.push({x, y, r:S.r, n:1});
  }
  for(const o of L){
    const r = o.r/o.n, s = u1*(ver ? .95 : 1); ctx.save(); ctx.translate(o.x/o.n, o.y/o.n); ctx.scale(s, s);
    if(ver){ ctx.beginPath(); ctx.arc(0, 0, 9.4, 0, BW2); ctx.fillStyle = 'rgba(12,12,7,.92)'; ctx.fill(); ctx.lineWidth = 2.6; const h = -BW2/4 + BW2*r; ctx.beginPath(); ctx.arc(0, 0, 7.4, h, BW2*3/4); ctx.strokeStyle = '#E2513B'; ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 7.4, -BW2/4, h); ctx.strokeStyle = '#6DDB7B'; ctx.stroke(); drawSil(ctx, 'oorlog', 0, -.2, 9, '#1B1C13'); }
    else { const w = 38, h = 5, q = -w/2 + w*r; rrect(ctx, -w/2 - 2, -h/2 - 2, w + 4, h + 4, 4.5); ctx.fillStyle = 'rgba(12,12,7,.9)'; ctx.fill(); rrect(ctx, -w/2, -h/2, w, h, 2.5); ctx.save(); ctx.clip(); ctx.fillStyle = '#E2513B'; ctx.fillRect(-w/2, -h/2, w, h); ctx.fillStyle = '#6DDB7B'; ctx.fillRect(-w/2, -h/2, w*r, h); ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(-w/2, -h/2, w, 1.5); ctx.restore();
      ctx.beginPath(); ctx.arc(q, 0, 7, 0, BW2); ctx.fillStyle = '#1B1C13'; ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = '#FFC43A'; ctx.stroke(); drawSil(ctx, 'oorlog', q, -.2, 10, '#1B1C13'); }
    ctx.restore();
  }
}
/* ---- kernbom: flits, schokgolf en een echte paddenstoelwolk ---- */
function atoomTeken(ctx, f, now){
  if(!bwLaad(VUT)) return false; const v = ATOOM.atoom, t = now - f.t0, [x, y] = toScreen(P[f.p].a[0], P[f.p].a[1]), W = clamp(620/KM/V.k, REM*15, REM*36), i = Math.max(0, t >= v[5] ? v[2] - 1 : vuNr(v, t));
  for(let j = 0; j < 2; j++){ const b = t/1500 - j*.12; if(b <= 0 || b >= 1) continue; const r = W*(.08 + 1.05*Math.sqrt(b)); ctx.globalAlpha = (1 - b)*.8; ctx.strokeStyle = j ? '#FFD9A0' : '#fff'; ctx.lineWidth = (5 - 3*b)*(j ? .6 : 1); ctx.beginPath(); ctx.ellipse(x, y, r, r*.62, 0, 0, BW2); ctx.stroke(); }
  ctx.globalAlpha = clamp((5200 - t)/1500, 0, 1); vuBeeld(ctx, VUT, 'atoom', i, x, y - Math.max(0, t - v[5])*.004*W/100, W*(1 + Math.max(0, t - v[5])/15000));
  if(t < 420){ const g = ctx.createRadialGradient(x, y - W*.1, 0, x, y - W*.1, W*.9), a = 1 - t/420; g.addColorStop(0, 'rgba(255,255,255,' + a + ')'); g.addColorStop(.4, 'rgba(255,236,180,' + .7*a + ')'); g.addColorStop(1, 'rgba(255,190,90,0)'); ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(x - W, y - W, W*2, W*2); }
  ctx.globalAlpha = 1; return true;
}
