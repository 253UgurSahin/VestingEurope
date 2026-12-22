'use strict';
/* Vesting Europa thuis draaien, met samen spelen erbij:   node tools/server.js [poort]
   Serveert het spel en is tegelijk het doorgeefluik (hetzelfde protocol als online/relay.php, maar in het geheugen).
   Wie op hetzelfde netwerk zit doet mee via het adres dat hieronder in beeld komt. Geen pakketten nodig. */
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), { createHash, randomBytes, randomInt } = require('crypto');
const MAX_KAMERS = 100, MAX_SPELERS = 4, MAX_KEER = 60, MAX_STIL = 3*3600e3, MAX_LEEG = 900e3, MAX_DICHT = 300e3, MAX_BODY = 1.6e6, MAX_LIGT = 4e6, MAX_LIGT_GAST = 262144, MAX_BERICHTEN = 400, MAX_PER_KEER = 200, MAX_NR = 1e9, MAX_LEES = 1.2e6, LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/* ---- het doorgeefluik ---- */
const hash = s => createHash('sha256').update(String(s)).digest('hex'), nr = v => Number.isInteger(v) && v > 0 && v <= MAX_NR ? v : 0;
const naam = s => (typeof s === 'string' ? [...s.replace(/[\x00-\x1F\x7F<>&"'`\\]+/g, '').trim()].slice(0, 16).join('').trim() : '') || 'Speler';
const nee = why => ({ok:0, why});
const speler = nm => { const tok = randomBytes(16).toString('hex'); return {tok, p:{n:naam(nm), k:hash(tok), t:Date.now(), s:{}, m:new Map(), f:1, l:0}}; };
function maakRelay(){   // elke server zijn eigen kamers
  const kamers = new Map(), codes = new Map();   // kamernummer → {n:volgende speler, dicht:sinds, c:code, p:Map(nummer → {n:naam, k:sleutel, t:laatste teken, s:wat anderen zien, m:Map(teller → tekst), f:eerste, l:laatste})} · code → kamernummer
  function nieuweCode(id){ let c; do c = Array.from({length:6}, () => LETTERS[randomInt(LETTERS.length)]).join(''); while(codes.has(c)); codes.set(c, id); return c; }
  function wis(id){ const k = kamers.get(id); if(k){ codes.delete(k.c); kamers.delete(id); } }
  function opruimen(){   // oude kamers wissen; geeft terug hoeveel er open zijn (een gesloten kamer telt niet mee)
    const nu = Date.now(), leeg = [], dicht = []; let open = 0;
    for(const [id, k] of kamers){ const stil = nu - (k.dicht || k.p.get(1).t), gast = k.n > 2; if(stil > (k.dicht ? MAX_DICHT : gast ? MAX_STIL : MAX_LEEG)) wis(id); else if(k.dicht) dicht.push([stil, id]); else { open++; if(!gast && stil > 120e3) leeg.push([stil, id]); } }
    dicht.sort((a, b) => b[0] - a[0]).slice(0, Math.max(0, dicht.length - MAX_KAMERS)).forEach(x => wis(x[1]));
    for(const x of leeg.sort((a, b) => b[0] - a[0])) if(open >= MAX_KAMERS){ wis(x[1]); open--; }   // alles bezet: stille kamers zonder gasten maken plaats
    return open;
  }
  function relay(q){
    if(!q || typeof q !== 'object') return nee('json');
    if(q.a === 'hoi') return {ok:1, v:1};
    if(q.a === 'maak'){
      if(opruimen() >= MAX_KAMERS) return nee('druk');
      const id = 'k' + randomBytes(16).toString('hex'), s = speler(q.nm), k = {n:2, dicht:0, c:nieuweCode(id), p:new Map([[1, s.p]])}; kamers.set(id, k); return {ok:1, code:k.c, kamer:id, tok:s.tok, id:1};
    }
    if(q.a === 'mee'){
      opruimen(); const id = codes.get(String(q.code || '').toUpperCase()), k = kamers.get(id); if(!k) return nee('weg'); if(k.dicht) return nee('dicht');
      if(k.p.size >= MAX_SPELERS) for(const [i, p] of k.p) if(i !== 1 && Date.now() - p.t > 120e3){ k.p.delete(i); break; }   // wie al minuten weg is maakt plaats
      if(k.p.size >= MAX_SPELERS || k.n > MAX_KEER) return nee('vol');
      const s = speler(q.nm), i = k.n++; k.p.set(i, s.p); return {ok:1, kamer:id, tok:s.tok, id:i};
    }
    const k = kamers.get(q.kamer); if(!k) return nee('weg');
    let ik = 0; const h = hash(q.tok); for(const [i, p] of k.p) if(p.k === h) ik = i; if(!ik) return nee('weg');
    if(q.a === 'weg'){
      const wie = ik === 1 && q.i != null ? nr(q.i) : ik; if(!k.p.has(wie)) return {ok:1};
      if(wie === 1){ k.dicht = Date.now(); for(const p of k.p.values()) p.m.clear(); return {ok:1}; }
      k.p.delete(wie); if(ik !== 1) return {ok:1}; codes.delete(k.c); k.c = nieuweCode(q.kamer); return {ok:1, code:k.c};   // weggestuurd: met de oude code komt niemand meer binnen
    }
    if(q.a !== 'sync') return nee('wat'); if(k.dicht) return nee('dicht');
    // eerst alles nakijken en optellen, dan pas iets veranderen
    const me = k.p.get(ik), weg = nr(q.d), nieuw = new Map(); let e = weg > me.f ? Math.min(weg, me.l + 1) : me.f, l = me.l;
    if(Array.isArray(q.o) && q.o.length){
      if(q.o.length > MAX_PER_KEER) return nee('groot');
      for(const b of q.o){
        if(!Array.isArray(b) || !nr(b[0]) || typeof b[1] !== 'string') return nee('bericht'); if(b[0] <= l) continue;
        if(b[0] > l + 1 || l < e){ nieuw.clear(); e = b[0]; } nieuw.set(b[0], b[1]); l = b[0];
      }
      let ligt = 0; for(const [s, b] of me.m) if(s >= e) ligt += Buffer.byteLength(b); for(const b of nieuw.values()) ligt += Buffer.byteLength(b);
      if(l - e + 1 > MAX_BERICHTEN || ligt > (ik === 1 ? MAX_LIGT : MAX_LIGT_GAST)) return nee('groot');
    }
    for(const s of me.m.keys()) if(s < e) me.m.delete(s); for(const [s, b] of nieuw) me.m.set(s, b); me.f = e; me.l = l;
    me.t = Date.now(); me.s = JSON.stringify(q.s || {}).length > 400 ? {} : q.s || {};
    const uit = []; let som = 0, meer = 0;
    lees: for(const j of ik === 1 ? [...k.p.keys()].filter(i => i !== 1) : [1]){
      const p = k.p.get(j), van = nr(ik === 1 ? (q.n || {})[j] : q.n);
      for(let s = Math.max(van + 1, p.f); s <= p.l; s++){ if(som > MAX_LEES){ meer = 1; break lees; } const b = p.m.get(s); if(b == null) continue; som += Buffer.byteLength(b); uit.push([j, s, b]); }
    }
    return {ok:1, i:uit, p:[...k.p].map(([i, p]) => [i, p.n, Math.max(0, Math.floor((Date.now() - p.t)/1000)), i === ik ? null : p.s]), l, ...(meer ? {m:1} : {})};
  }
  return relay;
}

/* ---- de website zelf ---- */
const WORTEL = path.resolve(__dirname, '..'), SOORT = {'.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.json':'application/json; charset=utf-8', '.webmanifest':'application/manifest+json; charset=utf-8', '.webp':'image/webp', '.png':'image/png', '.svg':'image/svg+xml', '.woff2':'font/woff2', '.txt':'text/plain; charset=utf-8'};
const MAG = /^(index\.html|sw\.js|manifest\.webmanifest|robots\.txt|[a-z0-9-]+\.json|(css|js|fonts|icons|img)\/[\w.-]+)$/i, NIET = /^package(-lock)?\.json$/;   // alleen wat bij het spel hoort
function maakServer(){
  const relay = maakRelay();
  return http.createServer((req, res) => {
    const stuur = (code, soort, body) => { res.writeHead(code, {'Content-Type':soort, 'Cache-Control':soort.startsWith('application/json; r') ? 'no-store' : 'no-cache', 'X-Content-Type-Options':'nosniff'}); res.end(body); };
    let p; try{ p = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html'; }catch(e){ return stuur(400, 'text/plain', 'Ongeldig adres'); }
    if(p === 'online/relay.php'){
      const json = (c, o) => stuur(c, 'application/json; relay', JSON.stringify(o));
      if(req.method !== 'POST') return json(405, nee('post')); if(!/^application\/json/i.test(req.headers['content-type'] || '')) return json(415, nee('soort'));
      const st = []; let n = 0; req.on('data', c => { if((n += c.length) <= MAX_BODY) st.push(c); });
      req.on('end', () => { if(n > MAX_BODY) return json(413, nee('groot')); let q; try{ q = JSON.parse(Buffer.concat(st).toString('utf8')); }catch(e){ return json(400, nee('json')); } try{ json(200, relay(q)); }catch(e){ json(500, nee('fout')); } });
      return;
    }
    if(req.method !== 'GET' && req.method !== 'HEAD') return stuur(405, 'text/plain', 'Alleen GET');
    if(!MAG.test(p) || NIET.test(p)) return stuur(404, 'text/plain; charset=utf-8', 'Niet gevonden');
    fs.readFile(path.join(WORTEL, p), (err, buf) => err ? stuur(404, 'text/plain; charset=utf-8', 'Niet gevonden') : stuur(200, SOORT[path.extname(p)] || 'application/octet-stream', buf));
  });
}
module.exports = {maakRelay, maakServer};
if(require.main === module){
  const poort = +process.argv[2] || 8000;
  maakServer().listen(poort, () => {
    console.log('Vesting Europa draait. Stop met Ctrl+C.\n  Op deze computer:  http://localhost:' + poort);
    for(const l of Object.values(os.networkInterfaces())) for(const a of l || []) if(a.family === 'IPv4' && !a.internal) console.log('  Op je netwerk:     http://' + a.address + ':' + poort);
  });
}
