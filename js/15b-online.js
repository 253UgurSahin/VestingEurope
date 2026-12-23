'use strict';
/* ================= samen online spelen ================= */
/* Twee tot vier spelers besturen samen één land (speelstijl Commandant).
   - Het spel draait bij de gastheer. Die laat de tijd lopen en voert alle bevelen uit; er is dus maar één waarheid.
   - Een gast stuurt zijn bevelen op (act → ACTNET) en krijgt een paar keer per seconde wat er veranderd is. Zijn eigen bevelen ziet hij
     meteen: die worden bovenop de laatste stand van de gastheer gezet tot die ze heeft uitgevoerd.
   - Ertussen zit een doorgeefluik op dezelfde website: online/relay.php (hosting) of tools/server.js (thuis). Dat kent het spel niet.
   - Maakt een gast een leger of vloot, dan heeft die bij hem een voorlopig nummer (NET_TMP + het nummer van zijn bericht) tot de gastheer
     het echte nummer teruggeeft. Zo komt een vervolgbevel nooit bij een leger terecht dat een ander op hetzelfde moment maakte.
   - Niets van een ander wordt blind vertrouwd: de gastheer controleert elk bevel (NETA), een gast schoont alles op wat binnenkomt (netSchoon). */
const NET_V = 2, NET_URL = 'online/relay.php', NET_WEG = 15, NET_TMP = 1e6, NET_KL = ['#E9C46A', '#5BC0EB', '#F58549', '#9BE564', '#D08CE8'];   // NET_V: ophogen als bevelen of de spelstand veranderen · NET_WEG: zo lang stil = weg
const netEp = () => Math.random().toString(36).slice(2, 10), netCode = c => typeof c === 'string' && /^[A-HJ-NP-Z2-9]{6}$/.test(c);
const netKl = i => NET_KL[(i - 1) % NET_KL.length], netNu = () => performance.now();
const NETP = {att:['zwaard', 'Val hier aan'], def:['schild', 'Verdedig hier'], kijk:['oog', 'Kijk hier'], top:['ster', 'Goed gedaan']};   // aanwijzen op de kaart
const OL = {kan:null, bezig:'', fout:'', code:'', nm:(() => { try{ return localStorage.getItem('ve_naam') || ''; }catch(e){ return ''; } })()};
Object.assign(NET, {pl:[], pings:[], uit:[], ev:[], klr:new Map(), hapert:0});
Object.assign(SIL, {duo:{p:'M8 3.6a3.7 3.7 0 1 1 0 7.4 3.7 3.7 0 0 1 0-7.4zM1.6 20c0-4.4 2.6-7.4 6.4-7.4s6.4 3 6.4 7.4z', e:'M16.6 5.2a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM15.4 13.4c.4-.1.8-.2 1.2-.2 3.2 0 5.6 2.6 5.8 6.8h-6.2c0-2.6-.3-4.8-.8-6.6z'},
  kopie:{p:'M8 2h12v15h-4v5H4V7h4zM10 4v3h6v8h2V4zM6 9v11h8V9z'}});

/* ---- wat is er veranderd? ----
   Een verschil is: niets (gelijk) · [waarde] nieuw · {sleutel:verschil, _w:[weg]} · lijst met id's {_i:{id:verschil}, _x:[weg], _n:[erbij]} of {_i, _o:[volgorde]}
   · gewone lijst {_t:[van voren eraf, zoveel houden, …erbij]} */
const netR = v => Number.isInteger(v) ? v : Number.isFinite(v) ? Math.round(v*1e3)/1e3 : null;
function netCopy(v){
  if(v === null || typeof v !== 'object') return typeof v === 'number' ? netR(v) : v;
  if(Array.isArray(v)) return v.map(x => x === undefined ? null : netCopy(x));
  const o = {}; for(const k in v) if(v[k] !== undefined) o[k] = netCopy(v[k]); return o;
}
const netIds = a => a.length > 0 && a.every(x => x && typeof x === 'object' && typeof x.id === 'number');
function netDiff(a, b){
  if(b === null || typeof b !== 'object'){ if(typeof b === 'number') b = netR(b); return a === b ? undefined : [b === undefined ? null : b]; }
  if(!a || typeof a !== 'object' || Array.isArray(a) !== Array.isArray(b)) return [netCopy(b)];
  if(Array.isArray(b)){
    if(netIds(b) && netIds(a)){
      const m = new Map(), nu = new Set(), p = {}, r = {_i:p}; for(const x of a) m.set(x.id, x); let n = 0;
      for(const x of b){ nu.add(x.id); const d = netDiff(m.get(x.id), x); if(d !== undefined){ p[x.id] = d; n++; } }
      const weg = a.filter(x => !nu.has(x.id)).map(x => x.id), erbij = b.filter(x => !m.has(x.id)).map(x => x.id), rest = a.filter(x => nu.has(x.id));
      if(nu.size === b.length && rest.every((x, i) => b[i].id === x.id)){ if(!n && !weg.length) return undefined; if(weg.length) r._x = weg; if(erbij.length) r._n = erbij; } else r._o = b.map(x => x.id);
      return r;
    }
    const L = a.length, N = b.length, eq = (i, j) => netDiff(a[i], b[j]) === undefined; if(!L && !N) return undefined;
    if(N) for(let s = 0; s < Math.min(L, 24); s++){ if(!eq(s, 0)) continue; let k = 1; while(s + k < L && k < N && eq(s + k, k)) k++; return !s && k === L && k === N ? undefined : {_t:[s, k, ...b.slice(k).map(x => x === undefined ? null : netCopy(x))]}; }
    return [netCopy(b)];
  }
  let p; for(const k in b){ const v = b[k]; if(v === undefined) continue; const d = netDiff(a[k], v); if(d !== undefined) (p ||= {})[k] = d; }
  for(const k in a) if(b[k] === undefined) ((p ||= {})._w ||= []).push(k);
  return p;
}
function netPatch(a, d){   // geeft de nieuwe waarde terug (past a waar mogelijk zelf aan)
  if(Array.isArray(d)) return d[0]; if(!d || typeof d !== 'object') throw new Error('onleesbaar verschil');
  const l = Array.isArray(a) ? a : []; if(d._t) return l.slice(d._t[0], d._t[0] + d._t[1]).concat(d._t.slice(2));
  if(d._i){
    const m = new Map(); for(const x of l) m.set(x.id, x); for(const id in d._i) m.set(+id, netPatch(m.get(+id), d._i[id]));
    const kies = ids => ids.map(id => m.get(id)).filter(Boolean); if(d._o) return kies(d._o);
    const weg = new Set(d._x || []); return l.filter(x => !weg.has(x.id)).map(x => m.get(x.id)).concat(kies(d._n || []));
  }
  const o = a && typeof a === 'object' && !Array.isArray(a) ? a : {}; for(const k in d){ if(k === '_w') for(const w of d._w) delete o[w]; else o[k] = netPatch(hasK(o, k) ? o[k] : undefined, d[k]); }
  return o;
}
// alles wat van een ander komt: geen tekens waar je HTML mee maakt en geen sleutels waarmee je aan ingebouwde dingen kunt komen (een > mag wel: G.kill heeft sleutels als 'de>lu', en zonder < of " doet die niets)
// max: geen getal groter dan dit (echte getallen in de stand blijven onder de honderdduizend; een reusachtig getal kan de pagina laten vastlopen)
function netSchoon(v, n, max){
  if(typeof v === 'string') return /[<"`]/.test(v) ? v.replace(/[<"`]/g, '') : v; if(!v || typeof v !== 'object') return max && typeof v === 'number' ? clamp(v, -max, max) : v; if((n || 0) > 20) throw new Error('te diep');
  if(Array.isArray(v)){ for(let i = 0; i < v.length; i++) v[i] = netSchoon(v[i], (n || 0) + 1, max); return v; }
  for(const k of Object.keys(v)) if(k === '__proto__' || k === 'constructor' || k === 'prototype' || /[<"`]/.test(k)) delete v[k]; else v[k] = netSchoon(v[k], (n || 0) + 1, max);
  return v;
}
/* ---- inpakken: soort (v = hele stand, f = verschil, a = bevel) + z (gecomprimeerd) of j (gewoon) + inhoud ---- */
const netZip = (() => { try{ new CompressionStream('deflate-raw'); new DecompressionStream('deflate-raw'); return true; }catch(e){ return false; } })();
async function netPers(S, u8){
  const s = new S('deflate-raw'), w = s.writable.getWriter(), r = s.readable.getReader(), st = []; w.write(u8).catch(() => {}); w.close().catch(() => {}); let n = 0;
  for(;;){ const {done, value} = await r.read(); if(done) break; st.push(value); if((n += value.length) > 12e6){ r.cancel().catch(() => {}); throw new Error('te groot'); } }
  const uit = new Uint8Array(n); let i = 0; for(const x of st){ uit.set(x, i); i += x.length; } return uit;
}
async function netPak(soort, o, zip){
  const s = JSON.stringify(o); if(!zip || !netZip || s.length < 1500) return soort + 'j' + s;
  const u = await netPers(CompressionStream, new TextEncoder().encode(s)); let b = ''; for(let i = 0; i < u.length; i += 8192) b += String.fromCharCode(...u.subarray(i, i + 8192)); return soort + 'z' + btoa(b);
}
async function netUitpak(s){ let t = s.slice(2); if(s[1] === 'z'){ const b = atob(t), u = new Uint8Array(b.length); for(let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); t = new TextDecoder().decode(await netPers(DecompressionStream, u)); } return netSchoon(JSON.parse(t), 0, 1e6); }

/* ---- verbinding ---- */
async function netPost(o){
  const r = await fetch(NET_URL, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(o), cache:'no-store', credentials:'omit', signal:AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined}), j = await r.json();
  if(!j || typeof j !== 'object' || !('ok' in j)) throw new Error('geen doorgeefluik'); return j;
}
async function netKan(){ if(OL.kan) return true; try{ OL.kan = (await netPost({a:'hoi'})).ok === 1; }catch(e){ OL.kan = false; } menuSig = null; sheetSig = ''; renderAll(); return OL.kan; }
let NETW = null; const netWacht = ms => new Promise(r => { const t = setTimeout(r, ms); NETW = () => { clearTimeout(t); r(); }; });
function netWek(){ NET.haast = true; if(NETW) NETW(); }   // er is iets te melden: niet op de volgende ronde wachten
const netAnder = () => NET.pl.filter(p => p.i !== NET.id && p.w < NET_WEG);
const netTempo = () => { const r = MAPNAME === 'world' ? 700 : 450; return NET.rol === 'gast' ? r : netAnder().length ? r : netNu() - NET.t0 < 6e5 ? 2000 : 5000; };
addEventListener('online', () => { if(NET.rol) netWek(); });
async function netLus(lus){
  while(NET.lus === lus){
    NET.haast = false; NET.tl = netNu();
    try{ await (NET.rol === 'gastheer' ? netGastheer(lus) : netGast(lus)); if(NET.lus !== lus) return; NET.hapert = 0; }
    catch(e){ if(NET.lus !== lus) return; NET.hapert++; if(NET.hapert === 1) console.warn('[Vesting Europa] online:', e); }
    renderOl(); await netWacht(NET.hapert ? Math.min(NET.hapert > 20 ? 8000 : 2500, 400*2**NET.hapert) : NET.haast ? 120 : netTempo());
  }
}
const netIk = () => ({r:NET.r, q:NET.q, z:netZip ? 1 : 0, p:UI.info || (isTouch ? null : HOVER) || null, a:UI.army || 0, ...(NET.rol === 'gastheer' ? {c:NET.code} : {})});   // wat de anderen van mij zien
function netWie(p){   // de spelerslijst bijwerken; meldt wie erbij komt of weg is
  const was = new Set(netAnder().map(x => x.i)), had = NET.pl.length > 0, n = v => Number.isSafeInteger(v) && v >= 0 ? v : 0;
  NET.pl = p.map(([i, nm, w, s]) => { s = s && typeof s === 'object' ? s : {}; return {i:n(i), n:netSchoon(String(nm)).slice(0, 16) || 'Speler', w:n(w), s:{r:n(s.r), q:n(s.q), z:!!s.z, a:n(s.a), p:typeof s.p === 'string' && hasK(P, s.p) ? s.p : null}}; });
  const h = p.find(x => x[0] === 1); if(NET.rol === 'gast' && h && h[3] && netCode(h[3].c) && h[3].c !== NET.code){ NET.code = h[3].c; netBewaar(); sheetSig = ''; }   // de gastheer heeft iemand weggestuurd: nieuwe code
  const nu = netAnder(); if(had || NET.rol === 'gastheer') for(const x of nu) if(!was.has(x.i) && G){ toast(x.n + ' doet mee', 'good', 'ol'); sfx('card'); }
  for(const i of was) if(!nu.some(x => x.i === i) && NET.rol === 'gastheer'){ const x = NET.pl.find(y => y.i === i); toast((x ? x.n : 'Je vriend') + ' is weg', '', 'ol'); }
  overDirty = true;
}
const netNaam = i => { const p = NET.pl.find(x => x.i === i); return p ? p.n : i === 1 ? 'de gastheer' : 'je vriend'; };

/* ---- de gastheer ---- */
// meldingen gaan mee naar de gasten: ['t', tekst, soort, sleutel, niet voor, alleen voor]. Geeft true als de gastheer hem zelf niet hoeft te zien
function netZeg(msg, kind, key){
  const big = BIG.some(b => b[0].test(msg)), zeg = (niet, wel) => { if(NET.ev.length < 12) NET.ev.push(['t', String(msg), kind || '', key || '', niet, wel]); };
  if(NET.door && !big){ if(!NET.voor) zeg(0, NET.door); return true; }   // reactie op een bevel van een gast: alleen voor die gast (en die zag hem al als zijn spel het bevel meteen uitvoerde)
  if(!window.event || big) zeg(NET.voor ? NET.door : 0, 0); return false;   // reactie op een klik van de gastheer: alleen voor hem
}
function netNa(k, v, van){   // na een bevel van wie dan ook: meteen doorgeven, en zeggen wie er pauzeert
  if(k === 'pauze' && NET.rol === 'gastheer' && netAnder().length){ const t = netNaam(van) + (v[0] ? ' pauzeert' : ' speelt verder'); if(NET.ev.length < 12) NET.ev.push(['t', t, '', 'olp', van, 0]); if(van !== NET.id) toast(t, '', 'olp'); }
  netWek();
}
function netOpnieuw(){ NET.uit = []; NET.last = null; NET.qd = {}; NET.ev = []; NET.res = []; NET.ep = netEp(); }   // vanaf hier een nieuwe reeks: iedereen krijgt de hele stand (nieuwe ep: ook wie denkt dat hij niets gemist heeft)
const netMis = why => { if(why === 'weg' || why === 'dicht') return true; throw new Error('doorgeefluik: ' + why); };   // die twee zijn definitief; al het andere (een volle schijf, een foutje) is een hapering en gaat over
async function netGastheer(lus){
  const zien = netAnder(), stuur = async (s, o) => { const b = await netPak(s, o, zien.every(p => p.s.z)); NET.uit.push([++NET.seq, b]); return NET.seq; };
  for(const i in NET.qd) if(!zien.some(p => p.i === +i)) delete NET.qd[i];   // even weg geweest: bij terugkomst de hele stand
  if(NET.klaar && G && zien.length){
    let d; if(NET.last){ d = netDiff(NET.last, G); if(d) NET.last = netCopy(G); if(d || NET.ackV || NET.ev.length){ const f = {d, a:{...NET.van}, r:NET.res, e:NET.ev}; NET.res = []; NET.ev = []; NET.ackV = false; await stuur('f', f); } }
    const vraagt = zien.filter(p => p.s.q && NET.qd[p.i] !== p.s.q), vol = NET.uit.length > 90;   // net binnen of iets gemist, of een lange storing: de hele stand
    if(vraagt.length || vol){ if(vol) NET.uit = []; if(!NET.last) NET.last = netCopy(G); const s = await stuur('v', {v:NET_V, e:NET.ep, m:MAPNAME, G:NET.last, a:{...NET.van}, r:NET.res}); for(const p of vol ? zien : vraagt){ NET.qd[p.i] = p.s.q; NET.vanaf[p.i] = s; } }
  } else if(!zien.length){ NET.ev = []; NET.res = []; if(NET.last || NET.uit.length) netOpnieuw(); }
  if(NET.lus !== lus) return;
  let weg = NET.seq + 1; for(const p of zien) if(NET.vanaf[p.i]) weg = Math.min(weg, Math.max(p.s.r + 1, NET.vanaf[p.i])); else weg = 0;
  const o = []; let n = 0; for(const x of NET.uit) if(x[0] > NET.l && (!n || n + x[1].length < 1.2e6)){ o.push(x); n += x[1].length; }
  const r = await netPost({a:'sync', kamer:NET.kamer, tok:NET.tok, s:netIk(), o, d:weg, n:NET.van}); if(NET.lus !== lus) return;
  if(!r.ok){ if(r.why === 'groot' || r.why === 'bericht') netOpnieuw(); if(netMis(r.why)){ netKlaar(); toast('De kamer is gesloten', '', 'ol'); } return; }
  if(!NET.klaar){ NET.klaar = true; NET.seq = Math.max(NET.seq, r.l); } NET.l = r.l; NET.uit = NET.uit.filter(x => x[0] >= weg || x[0] > r.l); if(NET.uit.some(x => x[0] > NET.l)) NET.haast = true;
  netWie(r.p); netKlok(netAnder().length > 0);
  // bevelen uitvoeren: per gast een handvol per ronde (de rest blijft op het doorgeefluik liggen) en daarna één keer tekenen
  const tel = {}; let deed = false; for(const [van, seq, b] of r.i) if(seq > (NET.van[van] || 0)){ if((tel[van] = (tel[van] || 0) + 1) > 25) continue; NET.van[van] = seq; NET.ackV = true; if(netDoe(van, seq, b)) deed = true; }
  if(r.i.length) netBewaar(); if(deed){ overDirty = true; stripSig = null; cardSig = ''; sheetSig = ''; renderAll(); }
  if(r.i.length || netAnder().some(p => p.s.q && NET.qd[p.i] !== p.s.q)) NET.haast = true;
}
// bevelen die een gast mag geven: [controle per waarde (of van alle waarden samen), 1 = de gast ziet het resultaat meteen]
const nN = v => Number.isSafeInteger(v) && v >= 0, nP = v => typeof v === 'string' && hasK(P, v), nC = v => typeof v === 'string' && hasK(CN, v), nB = v => v === 0 || v === 1 || typeof v === 'boolean', nL = v => Array.isArray(v) && v.length < 5000 && v.every(nN);
const nS = (...l) => v => l.includes(v), nK = o => v => typeof v === 'string' && hasK(o, v), nO = f => v => v == null || f(v);
const NETA = {
  plan:[[nN, nS('att', 'def', 'vrij'), nO(nP)], 1], opt:[[nN, nS('bz', 'pa', 'ro', 'wait'), nB], 1], go:[[nN], 0], halt:[[nN], 1], neu:[[nO(nL)], 1], naar:[[nN, nL], 1], split:[[nN], 1], bij:[[nN], 1], baas:[[nN], 0], vrij:[[nL], 1], red:[[nN], 0],
  rq:[[v => typeof v === 'string' && (hasK(SHIPC, v) || hasK(ITEMS, v)), nO(nN), v => nN(v) && v >= 1 && v <= 5], 1], rqd:[[nN, nO(v => typeof v === 'string')], 1], bld:[[nK(BLD), nP], 1], bldd:[[nN, nO(nP)], 1], eco:[[nK(ECO)], 1], res:[[nK(RES)], 1], auto:[[nS('prod', 'bld', 'res', 'act', 'air'), nB], 1],
  lucht:[[nK(AMODE)], 1], vloot:[v => nN(v[0]) && (v[1] === 'm' ? nK(NMODE)(v[2]) : v[1] === 'z' ? nN(v[2]) && v[2] < navZones().length : v[1] === 's' || v[1] === 'b'), 1],
  spec:[v => nK(SPECIALS)(v[0]) && (v[0] === 'blitz' || v[0] === 'mobil' ? v[1] == null : nP(v[1])), 0], oorlog:[[nC], 0], breek:[[nC], 0], doel:[[nC], 0], deal:[[nC, nS('keep', 'white', 'give')], 0], atoom:[[], 0],
  dip:[v => nS('imp', 'pact', 'pactx', 'access', 'accessx', 'ally', 'allyx', 'call', 'lend', 'ask', 'fab', 'loan', 'give', 'recall', 'dbrk')(v[0]) && nC(v[1]) && v[1] !== G.player && (v[0] === 'call' ? nC(v[2]) : v[0] === 'lend' ? nS('0', '10', '20', '30')(v[2]) : v[2] == null) && nO(nL)(v[3]), 0],
  halte:[[nL], 1], weg:[[nL], 0], spring:[[nL, nP], 0], vlieg:[[nL, nP], 1], loop:[[nL, nP], 1], pauze:[[nB], 1], tempo:[[v => nN(v) && v >= 1 && v <= 4], 1],
  kaart:[[v => typeof v === 'string' && v.length < 60, nS('yes', 'no', 'conf', 'fight', 'back', 'sign', 'ok'), nO(x => typeof x === 'object' && Array.isArray(x.sel) && x.sel.every(nP) && Array.isArray(x.s) && x.s.length < 20)], 0]
};
const netMag = (k, v) => { const c = hasK(NETA, k) ? NETA[k] : null; return !!c && Array.isArray(v) && (typeof c[0] === 'function' ? v.length < 6 && c[0](v) : v.length <= c[0].length && c[0].every((f, i) => f(v[i]))); };
// op welke plek in een bevel een leger- of vlootnummer staat, en welke bevelen er een teruggeven (en voor welke keuze op het scherm)
const NETH = {plan:0, opt:0, go:0, halt:0, naar:0, split:0, bij:0, baas:0, vloot:0, rq:1}, NETI = {neu:['army', 'rqA'], split:['army', 'rqA'], bij:['army', 'rqA'], vloot:['fleet']};
const netHer = (k, v, m) => { const i = hasK(NETH, k) ? NETH[k] : -1; if(i >= 0 && m && hasK(m, v[i])) v[i] = m[v[i]]; };   // voorlopig nummer → echt nummer
function netDoe(van, seq, b){   // een bevel van een gast uitvoeren; geeft terug of er opnieuw getekend moet worden
  let k, v; try{ [k, v] = netSchoon(JSON.parse(b.slice(2))); }catch(e){ return false; }
  if(k === 'wijs'){ if(Array.isArray(v) && nK(NETP)(v[0]) && nP(v[1])) netWijs(van, v[0], v[1]); return false; }
  if(Array.isArray(v)) netHer(k, v, NET.her[van]); if(!G || G.over || !stratOn() || !netMag(k, v)) return false;
  const uc = UI.conf, c0 = G.cards && G.cards[0] ? cardKey(G.cards[0]) : ''; let r = false; stratSync(); opIndex(); NET.door = van; NET.voor = !!NETA[k][1];
  try{ r = ACT[k](...v); }catch(e){ console.warn('[Vesting Europa] bevel van een gast:', k, e); }finally{ NET.door = 0; NET.voor = false; }
  if(uc && !UI.conf && G.cards[0] && G.cards[0].k === 'conf' && cardKey(G.cards[0]) === c0) UI.conf = uc;   // de gastheer was zelf aan het onderhandelen over een andere vrede
  if(r !== false) netNa(k, v, van);
  if(typeof r === 'number' && hasK(NETI, k)){ NET.res.push([van, seq, r]); const m = NET.her[van] ||= {}, h = Object.keys(m); m[NET_TMP + seq] = r; if(h.length > 40) delete m[h[0]]; }
  return true;
}
// tabblad niet in beeld: de browser tekent dan niet, maar zolang er vrienden meespelen loopt het spel door op een eigen klok (js/klok.js)
function netKlok(aan){ if(aan === !!NET.klok) return; if(NET.klok){ NET.klok.terminate(); NET.klok = null; return; } try{ NET.klok = new Worker('js/klok.js'); NET.klok.onmessage = netTik; NET.kt = netNu(); }catch(e){} }
function netTik(){
  const t = netNu(), dt = Math.min(0.6, (t - NET.kt)/1000); NET.kt = t; if(!document.hidden || NET.rol !== 'gastheer') return;
  if(G && !G.paused && !G.over) try{ for(let r = dt; r > 0.001 && !G.paused && !G.over; r -= 0.1) advance(Math.min(r, 0.1) * DPS[G.speed]); }catch(e){ onError(e, 'spellus'); }
  if(t - (NET.kc || 0) > 1000){ NET.kc = t; renderCard(); } if(t - NET.tl > netTempo()) netWek();
}

/* ---- een gast ---- */
async function netGast(lus){
  if(NET.wil && netNu() - NET.qt > 6000){ NET.q++; NET.qt = netNu(); }
  const o = NET.uit.filter(x => x[0] > NET.l).slice(0, 100).map(x => [x[0], x[1]]), r = await netPost({a:'sync', kamer:NET.kamer, tok:NET.tok, s:netIk(), o, d:NET.ack + 1, n:NET.r});   // d: alleen wat de gastheer heeft uitgevoerd mag weg
  if(NET.lus !== lus) return; if(!r.ok){ if(r.why === 'groot' || r.why === 'bericht'){ NET.uit = []; NET.vuil = true; } if(netMis(r.why)) netKlaar(r.why); return; }
  if(!NET.klaar){ NET.klaar = true; for(const x of NET.uit) x[0] += r.l; NET.seq += r.l; } NET.l = Math.max(NET.l, r.l); netWie(r.p); if(NET.uit.some(x => x[0] > NET.l)) NET.haast = true;
  let ks = new Set(), nieuw = false, res = [], ev = []; if(r.m) NET.haast = true;
  for(const [, seq, b] of r.i){
    if(seq <= NET.r) continue; const gat = seq !== NET.r + 1; NET.r = seq;
    if(b[0] === 'v'){ const x = await netUitpak(b); if(NET.lus !== lus) return; if(!NET.wil && !gat && x.e === NET.ep){ netAck(x.a, x.r); continue; } if(!await netStand(x)) return; if(NET.lus !== lus) return; NET.wil = false; ks = null; nieuw = true; netAck(x.a, x.r); }
    else if(NET.wil || gat){ if(!NET.wil){ NET.wil = true; NET.q++; NET.qt = netNu(); NET.haast = true; } }
    else { const f = await netUitpak(b); if(NET.lus !== lus) return; if(f.d){ NET.sh = netPatch(NET.sh, f.d); if(ks) for(const k in f.d) if(k === '_w') for(const w of f.d._w) ks.add(w); else ks.add(k); } nieuw = true; if(Array.isArray(f.r)) res.push(...f.r); if(Array.isArray(f.e)) ev.push(...f.e); netAck(f.a, res); }
  }
  if(!nieuw || !G) return; NET.tf = netNu(); try{ netToon(ks); }catch(e){ NET.wil = true; NET.q++; NET.qt = netNu(); throw e; }   // onbruikbaar: vraag de hele stand
  for(const e of ev) if(Array.isArray(e)){ if(e[0] === 't' && e[4] !== NET.id && (!e[5] || e[5] === NET.id)) toast(String(e[1]), String(e[2]), String(e[3]) || undefined); else if(e[0] === 'p' && e[1] !== NET.id && hasK(NETP, e[2]) && nP(e[3])) netPing(e[1], e[2], e[3]); }
}
// de gastheer heeft mijn bevelen tot en met dit nummer uitgevoerd; een nieuw leger of een nieuwe vloot heeft nu zijn echte nummer
function netAck(a, res){
  const n = a && nN(a[NET.id]) ? a[NET.id] : 0; NET.ack = Math.max(NET.ack, n);
  for(const x of res || []) if(Array.isArray(x) && x[0] === NET.id && nN(x[2])){
    const y = NET.uit.find(z => z[0] === x[1]); if(!y || !hasK(NETI, y[2]) || typeof y[5] !== 'number' || y[5] === x[2]) continue; for(const k of NETI[y[2]]) if(UI[k] === y[5]) UI[k] = x[2];
    if(y[5] > NET_TMP) for(const z of NET.uit) if(z[0] > x[1]) netHer(z[2], z[3], {[y[5]]:x[2]});
  }
  if(NET.uit.some(x => x[0] <= n)){ NET.uit = NET.uit.filter(x => x[0] > n); NET.vuil = true; }
}
async function netStand(x){   // de hele stand: bij binnenkomst, en als er iets gemist is
  if(x.v !== NET_V){ netKlaar('versie'); return false; }
  if(!hasK(MAPS, x.m) || !x.G || typeof x.G !== 'object'){ netKlaar('stand'); return false; }
  const eerst = !NET.sh; if(eerst || MAPNAME !== x.m){ UI.loading = true; renderAll(); try{ await loadMap(x.m); }finally{ UI.loading = false; } if(NET.rol !== 'gast') return false; }
  const g = JSON.parse(JSON.stringify(x.G)); if(!validSave({map:x.m, G:g})){ netKlaar('stand'); return false; }
  NET.sh = x.G; NET.ep = x.e; NET.vuil = true;
  if(eerst){ OL.bezig = ''; NET.set = {easy:SET.easy, strat:SET.strat}; SET.easy = false; SET.strat = true; G = g; NET.won = !!g.won; UI.menuPage = 'main'; veilFlash(cname(G.player), 'Samen met ' + netNaam(1)); onGameLoaded(true); netBewaar(); }
  return true;
}
const NET_DIP = ['ally', 'access', 'pact', 'prot', 'truce'], NET_BASIS = ['infra', 'bld', 'forts'];
function netToon(ks){   // de nieuwe stand laten zien (ks: wat er veranderd is), met mijn eigen onbevestigde bevelen er bovenop
  const S = NET.sh, oc = G.ctrl, ou = new Map(), nk = G.cards ? G.cards.length : 0, open = nk && G.cards[0].open ? cardKey(G.cards[0]) : null; if(NET.vuil) ks = null; NET.vuil = false;
  if(!ks || ks.has('units')) for(const u of G.units) if(u.path.length) ou.set(u.id, u);
  for(const k of Object.keys(G)) if(!hasK(S, k)) delete G[k];
  for(const k of Object.keys(S)) if(!ks || ks.has(k)) G[k] = S[k] && typeof S[k] === 'object' ? JSON.parse(JSON.stringify(S[k])) : S[k];
  if(!hasK(CN, G.player) || !Number.isFinite(G.day) || !G.ctrl || !PIDS.every(p => hasK(CN, G.ctrl[p])) || !G.nations || !CIDS.every(c => G.nations[c] && typeof G.nations[c] === 'object')) throw new Error('onbruikbare stand');
  soortSchoon(G); cmdSane(); G.speed = clamp(Math.round(G.speed) || 1, 1, 4); G.frac = Number.isFinite(G.frac) ? clamp(G.frac, 0, 1) : 0;   // ook een verschil van de gastheer nakijken: de velden waar het spel op rekent kloppen altijd
  if(!ks || ks.has('units')){
    G.units = (G.units || []).filter(u => u && P[u.loc] && CN[u.c] && Array.isArray(u.path) && Number.isFinite(u.hp));
    for(const u of G.units){ const o = ou.get(u.id); if(o && o.loc === u.loc && o.path[0] === u.path[0] && o.prog > u.prog && o.prog - u.prog < 0.35) u.prog = o.prog; }   // net iets vooruitgelopen: niet terugspringen
  }
  if(!ks || ks.has('air')) G.air = (G.air || []).filter(w => w && P[w.base] && CN[w.c] && AIR[w.t]);
  if(!ks || ks.has('cards')){ const nu = netNu(); for(const [k, t] of NET.klr) if(nu - t > 6000 || !(G.cards || []).some(c => cardKey(c) === k)) NET.klr.delete(k); G.cards = (G.cards || []).filter(c => c && c.k !== 'treaty' && !NET.klr.has(cardKey(c))); if(open && G.cards[0] && cardKey(G.cards[0]) === open) G.cards[0].open = true; cardSig = ''; }
  if(!ks || ks.has('ctrl')) for(const p of PIDS){ const a = oc[p], b = G.ctrl[p]; if(a === b) continue; CTRLV++; POLSTALE = true; NBDAY = -1; ownDirty = true; setFill(p); fxjCap(p, b, a); if(b === G.player){ fx(p, 'cap'); sfx('cap'); } else if(a === G.player){ fx(p, 'loss'); sfx('lossmin'); } }
  if(!ks || ks.has('wars')) warsChanged(); if(!ks || NET_DIP.some(k => ks.has(k))) dipChanged(); else { DIPV++; RELC.day = -1; } if(!ks || NET_BASIS.some(k => ks.has(k))) baseDirty = true;
  buildIdx(); stratSync(); opIndex();
  // mijn eigen bevelen die de gastheer nog niet heeft gedaan: nog een keer, zonder geluid of meldingen
  const mijn = NET.uit.filter(x => x[4]); if(mijn.length){ const uc = UI.conf, us = UI.sel; STIL = true; try{ for(const x of mijn){ NET.tmp = NET_TMP + x[0]; try{ ACT[x[2]](...x[3]); }catch(e){} } }finally{ STIL = false; NET.tmp = 0; } if(uc) UI.conf = uc; UI.sel = us; NET.vuil = true; }
  if(G.cards.length > nk && !NET.klr.size) sfx('card'); if(G.won && !NET.won){ NET.won = true; UI.winShown = true; sfx('win'); } if(UI.army && !armyBy(UI.army)) UI.army = null;
  newsSig = null; overDirty = true; sheetSig = ''; stripSig = null; renderAll();
}
function netStuur(k, v){   // ACTNET: een bevel van mij, als gast
  if(!hasK(NETA, k)) return false; v = JSON.parse(JSON.stringify(v)); while(v.length && v[v.length - 1] === null) v.pop();
  if(NET.uit.length >= 60){ toast('Even wachten: ' + netNaam(1) + ' heeft je vorige bevelen nog niet', '', 'ol'); return false; }
  const kies = k === 'kaart' && (v[1] === 'conf' || v[1] === 'back'), voor = kies || NETA[k][1] ? 1 : 0; let r = 'net';
  if(!netMag(k, v)) return false; if(voor){ NET.tmp = NET_TMP + NET.seq + 1; try{ r = ACT[k](...v); }catch(e){ r = false; }finally{ NET.tmp = 0; } NET.vuil = true; overDirty = true; if(r === false || r === 0) return r; }
  else if(k === 'kaart'){ NET.klr.set(v[0], netNu()); G.cards = G.cards.filter(c => cardKey(c) !== v[0]); UI.conf = null; cardSig = ''; NET.vuil = true; }
  NET.uit.push([++NET.seq, 'aj' + JSON.stringify([k, v]), k, v, voor, r]); netWek(); return r;
}
// tussen twee berichten door: divisies lopen in hetzelfde tempo door, maar komen pas aan als de gastheer dat zegt
function netGlij(dt){ if(netNu() - NET.tf > 3000) return; const d = dt * DPS[G.speed]; G.frac = Math.min(0.99, G.frac + d); moveUnits(d, true); }

/* ---- aanwijzen op de kaart ---- */
function netWijs(van, k, p){ NET.ev.push(['p', van, k, p]); if(van !== NET.id) netPing(van, k, p); else netWek(); }   // de gastheer geeft het door aan iedereen
function netPing(i, k, p){ NET.pings = NET.pings.filter(x => netNu() - x.t < 5000 && x.i !== i); NET.pings.push({i, k, p, t:netNu()}); overDirty = true; if(i !== NET.id){ sfx('order'); toast(netNaam(i) + ': ' + NETP[k][1].toLowerCase() + ' · ' + plek(p), 'good', 'ping'); } }
function netWijsAan(k, p){ if(!NET.rol) return; netPing(NET.id, k, p); if(NET.rol === 'gastheer') netWijs(NET.id, k, p); else { NET.uit.push([++NET.seq, 'aj' + JSON.stringify(['wijs', [k, p]]), 'wijs', [k, p], 0, 0]); netWek(); } sfx('order'); }
function netTeken(ctx, u1){
  const t = netNu(), vlag = (p, kl, txt, dx) => { const [x0, y0] = toScreen(...P[p].a), x = x0 + dx*u1, y = y0 - 8*u1; ctx.font = '700 ' + 11*u1 + 'px Inter, sans-serif'; const w = ctx.measureText(txt).width + 10*u1, h = 16*u1; ctx.strokeStyle = 'rgba(12,12,8,.85)'; ctx.lineWidth = 3.4*u1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 26*u1); ctx.stroke(); ctx.strokeStyle = kl; ctx.lineWidth = 1.8*u1; ctx.stroke(); rrect(ctx, x, y - 27*u1, w, h, 3*u1); ctx.fillStyle = kl; ctx.fill(); ctx.strokeStyle = 'rgba(12,12,8,.85)'; ctx.lineWidth = 1*u1; ctx.stroke(); ctx.fillStyle = '#15140C'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(txt, x + 5*u1, y - 18.6*u1); };
  ctx.save(); let n = 0; for(const q of NET.pl) if(q.i !== NET.id && q.w < 6 && q.s.p && P[q.s.p]) vlag(q.s.p, netKl(q.i), q.n, 6*n++);
  for(const g of NET.pings){ const a = (t - g.t)/4500; if(a >= 1 || !P[g.p]) continue; const [x, y] = toScreen(...P[g.p].a), kl = netKl(g.i), f = ((t - g.t)/900) % 1; ctx.globalAlpha = (1 - f)*Math.min(1, 3*(1 - a)); ctx.strokeStyle = kl; ctx.lineWidth = 3*u1; ctx.beginPath(); ctx.arc(x, y, (12 + 34*f)*u1, 0, Math.PI*2); ctx.stroke(); ctx.globalAlpha = Math.min(1, 3*(1 - a)); ctx.beginPath(); ctx.arc(x, y - 4*u1*Math.abs(Math.sin(t/260)), 14*u1, 0, Math.PI*2); ctx.fillStyle = kl; ctx.fill(); ctx.strokeStyle = 'rgba(12,12,8,.85)'; ctx.lineWidth = 1.6*u1; ctx.stroke(); drawSil(ctx, NETP[g.k][0], x, y - 4*u1*Math.abs(Math.sin(t/260)), 17*u1, '#15140C'); }
  ctx.restore(); if(NET.pings.length) NET.pings = NET.pings.filter(x => t - x.t < 4500);
}

/* ---- beginnen, hervatten en stoppen ---- */
function netBegin(rol, d){
  netKlok(false); Object.assign(NET, {rol, code:d.code, kamer:d.kamer, tok:d.tok, id:d.id, lus:{}, klaar:false, t0:netNu(), tl:0, tf:netNu(), hapert:0, haast:false, dicht:null, seq:0, l:0, ack:0, uit:[], pl:[], pings:[], ev:[], res:[], van:d.van || {}, her:{}, qd:{}, vanaf:{}, ackV:false, last:null, ep:netEp(),
    r:0, q:rol === 'gast' ? 1 + Math.floor(Math.random()*1e6) : 0, qt:netNu(), wil:true, sh:null, vuil:false, won:false, klr:new Map()});
  ACTNET = rol === 'gast' ? netStuur : null; netBewaar(); netLus(NET.lus);
}
const netBewaar = () => { try{ sessionStorage.setItem('ve_online', JSON.stringify({rol:NET.rol, code:NET.code, kamer:NET.kamer, tok:NET.tok, id:NET.id, van:NET.van})); }catch(e){} }, netVergeet = () => { try{ sessionStorage.removeItem('ve_online'); }catch(e){} };
const netOud = () => { try{ const s = JSON.parse(sessionStorage.getItem('ve_online') || 'null'); return s && netCode(s.code) && /^k[0-9a-f]{32}$/.test(s.kamer) && typeof s.tok === 'string' && nN(s.id) && s.van && Object.values(s.van).every(nN) ? s : null; }catch(e){ return null; } };   // na herladen van de pagina (van: welke bevelen de gastheer al heeft uitgevoerd)
function netUit(){   // de verbinding is voorbij; het spel in beeld blijft staan
  NET.lus = null; if(NETW) NETW(); netKlok(false); if(NET.set){ Object.assign(SET, NET.set); NET.set = null; } NET.rol = null; NET.pl = []; NET.pings = []; ACTNET = null; netVergeet(); sheetSig = ''; alSig = null; overDirty = true; renderOl();
}
function netStop(){ if(!NET.rol) return; const o = {a:'weg', kamer:NET.kamer, tok:NET.tok}; if(!NET.dicht) fetch(NET_URL, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(o), keepalive:true, credentials:'omit'}).catch(() => {}); netUit(); }
function netKlaar(why){   // de ander is gestopt, of de kamer bestaat niet meer
  if(NET.rol !== 'gast'){ netUit(); return; } netVergeet(); NET.lus = null; if(NETW) NETW(); NET.dicht = why || 'weg';
  if(!G){ const t = why === 'versie' ? 'Jullie hebben niet dezelfde versie van het spel. Ververs allebei de pagina.' : why === 'stand' ? 'Dit spel kon niet worden geladen.' : why === 'dicht' ? 'Je vriend is gestopt.' : 'Deze kamer bestaat niet meer.'; netUit(); OL.bezig = ''; OL.fout = t; UI.menuPage = 'online'; menuSig = null; UI.loading = false; }
  renderAll();
}
function netAlleen(){   // zelf verder met de laatste stand; dit wordt mijn eigen opgeslagen spel
  const heb = readSave(); if(heb && heb.G && UI.confirm !== 'olzelf'){ UI.confirm = 'olzelf'; renderOl(); return; }
  if(!NET.dicht) netStop(); else netUit(); UI.confirm = null; SET.easy = false; SET.strat = true; saveSettings(); G.paused = true; onGameLoaded(false); autosave(true); toast('Je speelt nu zelf verder', 'good', 'ol');
}
const OL_NEE = {weg:'Die kamer bestaat niet. Klopt de code?', vol:'De kamer zit vol: er spelen al vier mensen.', dicht:'Deze kamer is gesloten.', druk:'Er zijn nu te veel kamers open. Probeer het straks nog eens.', schijf:'De website kan niets opslaan. Vraag de beheerder om de map “online” schrijfbaar te maken.'};
const olNaam = () => (OL.nm || '').trim().slice(0, 16) || 'Speler';
async function netOpen(){   // het spel in beeld openzetten voor vrienden
  if(NET.rol || OL.bezig || !G || G.over || !stratOn()) return; OL.bezig = 'open'; OL.fout = ''; sheetSig = ''; renderAll();
  try{ const r = await netPost({a:'maak', nm:olNaam()}); if(!r.ok) OL.fout = OL_NEE[r.why] || 'Dat lukte niet.'; else if(G && !NET.rol){ netBegin('gastheer', r); UI.sheet = 'ol'; } }catch(e){ OL.kan = false; }
  OL.bezig = ''; sheetSig = ''; renderAll();
}
async function netMee(code){
  if(NET.rol || OL.bezig) return; code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if(code.length !== 6){ OL.fout = 'Een code heeft zes tekens.'; menuSig = null; renderAll(); return; }
  OL.bezig = 'mee'; OL.fout = ''; menuSig = null; renderAll();
  try{ const r = await netPost({a:'mee', code, nm:olNaam()}); if(!r.ok) OL.fout = OL_NEE[r.why] || 'Dat lukte niet.'; else { netBegin('gast', {code, kamer:r.kamer, tok:r.tok, id:r.id}); } }catch(e){ OL.fout = 'Geen verbinding. Probeer het nog eens.'; }
  if(!NET.rol) OL.bezig = ''; menuSig = null; renderAll();
}
function netHervat(){ const s = netOud(); if(!s || s.rol !== 'gastheer' || NET.rol || !G) return; if(!stratOn()) ezSetMode(2); netBegin('gastheer', s); }   // de gastheer heeft de pagina herladen en gaat door: dezelfde kamer
// een uitnodiging geplakt in een tabblad waar het spel al open is: de pagina laadt dan niet opnieuw
addEventListener('hashchange', () => { if(!/^#samen=/i.test(location.hash) || !window.__VE || UI.loading) return; if(NET.rol && netAnder().length) return; if(G) toMenu(); else netStop(); netStart(); });
function netStart(){   // bij het openen van de pagina: een uitnodiging in het adres, of verder waar je als gast was
  const m = /^#samen=([a-z0-9]{6})$/i.exec(location.hash), s = netOud(); if(m) history.replaceState(null, '', location.pathname + location.search);
  if(m){ UI.menuPage = 'online'; OL.code = m[1].toUpperCase(); netKan(); } else if(s && s.rol === 'gast'){ UI.menuPage = 'online'; OL.bezig = 'mee'; netBegin('gast', s); } else return;
  menuSig = null; renderAll();
}
const netLink = () => location.href.split('#')[0] + '#samen=' + NET.code;

/* ---- schermen ---- */
const olFig = (p, i) => '<i class="olf" style="--wie:' + netKl(i) + '">' + esc([...p][0] || '?').toUpperCase() + '</i>';
function olMenuH(X, back){   // hoofdmenu → Online
  const sv = saveInfo(), bz = OL.bezig === 'mee'; let h = phead('duo', 'Samen spelen', X); figInit();
  if(OL.kan === false) return h + '<div class="blk empty">' + ic('info') + '<span>Samen spelen kan niet op deze plek: er is geen server die berichten doorgeeft. Zet het spel op een website met PHP, of start het thuis met <b>node tools/server.js</b>.</span></div>' + back;
  h += '<div class="olm"><label class="oli">' + ic('duo') + '<input id="olNm" maxlength="16" autocomplete="nickname" placeholder="Je naam" aria-label="Je naam"></label>'
    + '<div class="olj"><input id="olCd" maxlength="7" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="CODE" aria-label="Code van je vriend"><button type="button" class="btn pri" data-m="olmee"' + (bz ? ' disabled' : '') + '>' + (bz ? '<i class="oldr"></i>' : ic('deur')) + 'Doe mee</button></div>'
    + (OL.fout ? '<p class="olw" role="alert">' + ic('info') + '<span>' + esc(OL.fout) + '</span></p>' : bz ? '<p class="olw ok"><span>' + (NET.rol && NET.pl.some(p => p.i === 1 && p.w >= NET_WEG) ? 'Je vriend is er nu niet. We wachten…' : 'Verbinden…') + '</span></p>' : '') + '</div><div class="olof"><span>of nodig zelf iemand uit</span></div><nav class="mbtns">'
    + (sv ? mbig('olsave', '<span class="hflag big" style="--c:' + (sv.map === MAPNAME && CN[sv.c] ? colorOf(sv.c) : 'var(--accent)') + '"></span>', 'Je eigen spel', esc(sv.name) + ' · ' + fmtDate(sv.day)) : '') + mbig('olnew', figH('tank'), 'Nieuw spel', 'Je krijgt een code zodra het begint') + '</nav>';
  return h + '<div class="olu">' + [['duo', 'Samen één land, tot vier spelers'], ['zwaard', 'Ieder zijn eigen legers'], ['speel', 'Pauze en tempo voor allebei']].map(([i, t]) => '<span>' + ic(i) + t + '</span>').join('') + '</div>' + back;
}
function olVul(el){ const a = el.querySelector('#olNm'), b = el.querySelector('#olCd'); if(a && a.value !== OL.nm) a.value = OL.nm; if(b && b.value !== OL.code) b.value = OL.code; }   // na opnieuw tekenen: wat er al was ingevuld
document.addEventListener('input', e => { if(e.target.id === 'olNm'){ OL.nm = e.target.value; try{ localStorage.setItem('ve_naam', OL.nm.trim()); }catch(x){} } else if(e.target.id === 'olCd') OL.code = e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
document.addEventListener('keydown', e => { if(e.key === 'Enter' && e.target.id === 'olCd'){ e.preventDefault(); netMee(OL.code); } });
async function olMenu(k){   // knoppen op die pagina
  if(k === 'online'){ OL.fout = ''; netKan(); return false; }
  if(k === 'olmee'){ netMee(OL.code); return true; }
  if(k === 'olnew' || k === 'olsave'){ if(!isCmd()) ezSetMode(2); OL.straks = true; if(k === 'olsave'){ menuSave = undefined; await loadSaved(); if(G) netOpenStraks(); } else { UI.menuPage = 'pick'; UI.dailyKey = null; menuSig = null; renderAll(); } return true; }
  return false;
}
function netOpenStraks(){ if(!OL.straks) return; OL.straks = false; netOpen(); }
function olPaneelH(){   // in het spel: het paneel Samen spelen
  let h = headH('duo', 'Samen spelen');
  if(!NET.rol) return h + (OL.kan === false ? '<div class="blk empty">' + ic('info') + '<span>Dat kan hier niet: deze website heeft geen server die berichten doorgeeft. Met PHP op je hosting werkt het vanzelf.</span></div>'
    : '<div class="olo">' + figH('inf') + figH('tank') + '<p>Je vriend bestuurt hetzelfde land mee: ieder zijn eigen legers.</p><button type="button" class="btn pri wide" data-cmd="ol:open"' + (OL.bezig ? ' disabled' : '') + '>' + (OL.bezig ? '<i class="oldr"></i>' : ic('duo')) + 'Nodig een vriend uit</button>' + (OL.fout ? '<p class="olw">' + ic('info') + '<span>' + esc(OL.fout) + '</span></p>' : '') + '</div>');
  h += '<div class="olc"><small>Code</small><b>' + NET.code.slice(0, 3) + ' ' + NET.code.slice(3) + '</b><span>' + cbtn('ol:link', 'kopie', 'Kopieer de uitnodiging', '', 'Link') + (navigator.share ? cbtn('ol:deel', 'steun', 'Stuur de uitnodiging', '', 'Stuur') : '') + '</span></div><div class="olpl">'
    + NET.pl.map(p => '<div class="olp' + (p.i !== NET.id && p.w >= NET_WEG ? ' weg' : '') + '">' + olFig(p.n, p.i) + '<b>' + esc(p.n) + '</b><small>' + (p.i === NET.id ? 'jij' : p.w >= NET_WEG ? 'weg' : p.s.a && armyBy(p.s.a) ? armyBy(p.s.a).nm : 'erbij') + (p.i === 1 ? ' · gastheer' : '') + '</small>' + (NET.rol === 'gastheer' && p.i !== 1 ? cbtn('ol:eruit:' + p.i, 'stop', 'Verwijder ' + p.n, 'war') : '') + '</div>').join('') + (NET.pl.length < 2 ? '<div class="olp leeg">' + '<i class="oldr"></i><small>Wachten tot je vriend de code invult…</small></div>' : '') + '</div>';
  h += '<div class="sec">' + ic('doel') + 'Wijs iets aan</div><div class="olwz">' + Object.entries(NETP).map(([k, [i, t]]) => '<button type="button" class="tt' + (UI.target === 'wijs:' + k ? ' on' : '') + '" data-cmd="ol:wijs:' + k + '"' + tipA(t + '\nTik daarna op de kaart' + (isTouch ? '' : k === 'kijk' ? ' (Alt+klik kan altijd)' : '')) + '><i class="fig fi0">' + ic(i) + '</i><small>' + t.replace(/ hier.*/, '').replace('Val', 'Aanval') + '</small></button>').join('') + '</div>';
  return h + '<div class="foot"><button type="button" class="btn sm' + (UI.confirm === 'olstop' ? ' war' : '') + '" data-cmd="ol:stop">' + ic('deur') + (UI.confirm === 'olstop' ? 'Zeker?' : NET.rol === 'gast' ? 'Verlaat het spel' : 'Sluit de kamer') + '</button></div>';
}
function olDo(k, v){
  if(k === 'open') netOpen(); else if(k === 'zelf') netAlleen(); else if(k === 'menu'){ UI.confirm = null; toMenu(); }
  else if(k === 'link' || k === 'deel'){ const t = 'Speel mee in Vesting Europa. Code: ' + NET.code; if(k === 'deel') navigator.share({title:'Vesting Europa', text:t, url:netLink()}).catch(() => {}); else if(navigator.clipboard) navigator.clipboard.writeText(netLink()).then(() => toast('Link gekopieerd: stuur hem naar je vriend', 'good', 'ol')).catch(() => toast(netLink(), '', 'ol')); else toast(netLink(), '', 'ol'); }
  else if(k === 'wijs'){ UI.target = UI.target === 'wijs:' + v ? null : 'wijs:' + v; UI.info = null; if(innerWidth < 900) UI.sheet = null; }
  else if(k === 'eruit'){   // met een nieuwe code, anders is hij zo weer binnen
    const n = netNaam(+v); NET.pl = NET.pl.filter(p => p.i !== +v);
    netPost({a:'weg', kamer:NET.kamer, tok:NET.tok, i:+v}).then(r => { if(NET.rol !== 'gastheer' || !netCode(r.code)) return; NET.code = r.code; netBewaar(); netWek(); sheetSig = ''; alSig = null; toast(n + ' is verwijderd en er is een nieuwe code', '', 'ol'); renderAll(); }).catch(() => {});
  }
  else if(k === 'stop'){ if(UI.confirm !== 'olstop'){ UI.confirm = 'olstop'; return; } UI.confirm = null; if(NET.rol === 'gast') toMenu(); else { netStop(); toast('De kamer is gesloten: je speelt alleen verder', '', 'ol'); } }
}
function olKnop(){ if(!NET.rol) return []; const n = netAnder().length; return [{ic:'duo', cls:n ? 'ok ol' : 'ol', n:n ? n + 1 : '', cmd:'sheet:ol', t:'Samen spelen' + (n ? ' met ' + netAnder().map(p => p.n).join(', ') : ' · code ' + NET.code + '\nWachten tot je vriend de code invult')}]; }   // ronde knop bij de waarschuwingen
const olWieLeger = id => { const p = NET.rol ? NET.pl.find(q => q.i !== NET.id && q.w < NET_WEG && q.s.a === id) : null; return p ? ' samen" data-wie="' + esc([...p.n][0].toUpperCase()) + '" style="--wie:' + netKl(p.i) + ';' : null; };   // op de legerkaart: hier is je vriend mee bezig
let olSig = '';
function renderOl(){   // balk bovenaan als de verbinding hapert of de ander weg is
  let el = $('olbar'); if(!el){ el = document.createElement('div'); el.id = 'olbar'; el.className = 'glass'; el.setAttribute('role', 'status'); el.hidden = true; document.body.appendChild(el); }
  const h1 = NET.pl.find(p => p.i === 1), gast = NET.rol === 'gast' && G && !UI.loading, nm = esc(netNaam(1)); let t = '', knop = false;
  if(gast && NET.dicht){ t = NET.dicht === 'dicht' ? nm + ' is gestopt' : NET.dicht === 'versie' ? 'Andere versie: ververs allebei de pagina' : 'De verbinding is weg'; knop = true; }
  else if(NET.rol && NET.hapert >= 2){ t = '<i class="oldr"></i>Geen verbinding, we proberen het opnieuw…'; knop = gast; }
  else if(gast && h1 && h1.w >= NET_WEG){ t = '<i class="oldr"></i>Wachten op ' + nm + '…'; knop = true; }
  const sure = UI.confirm === 'olzelf', h = !t ? '' : '<span>' + (sure ? 'Dit vervangt je eigen opgeslagen spel' : t) + '</span>' + (knop ? '<button type="button" class="btn sm' + (sure ? ' war' : ' pri') + '" data-cmd="ol:zelf">' + ic(sure ? 'check' : 'speel') + (sure ? 'Ja, vervang het' : 'Zelf verder') + '</button><button type="button" class="btn sm" data-cmd="ol:menu">' + ic('deur') + 'Hoofdmenu</button>' : '');
  if(h === olSig || drukt(el)) return; olSig = h; el.innerHTML = h; el.hidden = !h;
}
