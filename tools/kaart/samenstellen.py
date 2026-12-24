"""Maakt van de verdeelde vormen (verdelen.py) de kaartbestanden van het spel (zie LEESMIJ.md).

  python samenstellen.py europe|world [uitvoermap]

Schrijft <kaart>.json, <kaart>-hd.json en <kaart>-oud.json (tabel van oude naar nieuwe provincies voor oude opgeslagen spellen).
Buren, rivieren, terrein, steden, zeeroutes, ankerpunten en oppervlakte worden uit de nieuwe vormen bepaald."""
import collections, pickle, sys, unicodedata
from basis import *
from shapely.geometry import Point

KAART = sys.argv[1]; UIT = sys.argv[2] if len(sys.argv) > 2 else WORTEL
EU = KAART == 'europe'; ER = 1.0 if EU else 0.45; L, H = laad(KAART); pr, terug = PROJ[KAART], TERUG[KAART]
D = pickle.load(open(f'{BRON}/{KAART}-vormen.pkl', 'rb')); VORM, NIEUW, OP = D['VORM'], D['NIEUW'], D['OP']; OUDP = L['provinces']; LANDEN = L['countries']
VERSIE = 2 if EU else 5     # kaartversie: ophogen als provincies veranderen (oude opgeslagen spellen en online kamers kijken hiernaar)
def zeg(*a): print(*a, flush=True)
def ronde(v, n=1): v = round(float(v), n); return int(v) if v == int(v) else v

# ---- extra regels onderaan de indeling: !sterren, !moeras, !route ----
EXTRA = collections.defaultdict(list)
for r in open(HIER + ('/streken-europa.txt' if EU else '/streken-wereld.txt'), encoding='utf8'):
    if r.startswith('!'): k, v = r[1:].split(':', 1); EXTRA[k.strip()] += [x.strip() for x in v.split('#')[0].split(',') if x.strip()]

# ---- nieuwe namen (id's): zelfde vorm als eerst, per land doorgenummerd ----
volg = [o for o in OUDP]; land = lambda k: OUDP[k[0]]['c']; tel = collections.Counter(); ID = {}; KIND = collections.defaultdict(list)
perland = collections.defaultdict(list)
for o in volg: perland[OUDP[o]['c']].append(o)
sleutels = collections.defaultdict(list)
for k in NIEUW:
    if k in VORM: sleutels[k[0]].append(k)
for c in LANDEN:
    for o in perland[c]:
        for k in sleutels[o]: ID[k] = f'{c}{tel[c]}' if EU else f'{c}_{tel[c]}'; tel[c] += 1; KIND[o].append(k)
for o, doel in OP.items(): KIND[o] = [KIND[doel][0]]
KS = list(ID); IDS = [ID[k] for k in KS]; NAAM = {k: k[1] for k in KS}; bij_naam = {(land(k), k[1]): k for k in KS}
dub = [n for n, t in collections.Counter((land(k), k[1]) for k in KS).items() if t > 1]
if dub: sys.exit(f'dubbele namen: {dub}')
def zoek(s):   # 'de Leipzig' -> sleutel
    c, n = s.split(' ', 1)
    if (c, n) not in bij_naam: sys.exit(f'onbekende provincie: {s}')
    return bij_naam[(c, n)]

# ---- vormen: gewoon en scherp, elke grens in beide provincies punt voor punt gelijk ----
G0 = np.array([VORM[k] for k in KS], dtype=object)
def vormen(tol, stap):
    uit = []
    for p, oud in zip(shapely.coverage_simplify(G0, tol), G0):
        rs = [r for r in geheel(shapely.orient_polygons(p), stap) if abs(sum(a[0]*b[1] - b[0]*a[1] for a, b in zip(r, r[1:] + r[:1])))/2*stap*stap > .03*ER*ER]   # geen spikkels
        uit.append(rs or geheel(shapely.orient_polygons(max(delen(oud), key=lambda q: q.area)), stap))
    return uit
GEWOON = vormen(.30 if EU else .26, .1); SCHERP = vormen(.075 if EU else .055, H['g'])
def kader(rs, stap): a = np.concatenate([np.array(r) for r in rs])*stap; return [ronde(v) for v in (*a.min(0), *a.max(0))]

# ---- buren: gezamenlijke grenslijn uit de scherpe vormen ----
rand = collections.defaultdict(list)
for i, p in enumerate(G0):
    for q in delen(p):
        for r in [q.exterior, *q.interiors]:
            c = np.asarray(r.coords)
            for a, b in zip(map(tuple, c), map(tuple, c[1:])): rand[(a, b) if a < b else (b, a)].append(i)
GRENS = collections.defaultdict(list)
for s, w in rand.items():
    if len(w) == 2 and w[0] != w[1]: GRENS[tuple(sorted(w))].append(s)
lengte = {p: sum(math.dist(a, b) for a, b in ss) for p, ss in GRENS.items()}; MINR = .7*ER
ADJ = collections.defaultdict(set)
for (i, j), l in lengte.items():
    if l >= MINR: ADJ[i].add(j); ADJ[j].add(i)

# ---- zeeroutes: de oude eindpunten bij de dichtstbijzijnde nieuwe provincie, plus eilanden die los kwamen te liggen ----
IX = {k: i for i, k in enumerate(KS)}; ROUTES = {}
def kindbij(o, x, y): return min((IX[k] for k in KIND[o]), key=lambda i: shapely.distance(G0[i], Point(x, y)))
def route(i, j, xy=None):
    if i == j or j in ADJ[i]: return False
    s = tuple(sorted((i, j)))
    if xy is None: c = shapely.get_coordinates(shapely.shortest_line(G0[i], G0[j])); xy = [*c[0], *c[1]]
    if s in ROUTES and math.dist(ROUTES[s][2:4], ROUTES[s][4:6]) <= math.dist(xy[:2], xy[2:]): return False
    ROUTES[s] = [i, j, *xy]; return True
weg = 0
for a, b, x1, y1, x2, y2 in L['routes']:
    if not route(kindbij(a, x1, y1), kindbij(b, x2, y2), [x1, y1, x2, y2]): weg += 1
for s in EXTRA['route']: a, b = (zoek(x.strip()) for x in s.split(' - ')); route(IX[a], IX[b])
def groepen(n, buren):
    g = [-1]*n; t = 0
    for s in range(n):
        if g[s] >= 0: continue
        g[s] = t; st = [s]
        while st:
            x = st.pop()
            for y in buren(x):
                if g[y] < 0: g[y] = t; st.append(y)
        t += 1
    return g
oix = {o: i for i, o in enumerate(volg)}; og = groepen(len(volg), lambda i: [oix[q] for q in L['adj'][volg[i]]]); los = []
while True:
    nb = collections.defaultdict(set)
    for i, j in ROUTES: nb[i].add(j); nb[j].add(i)
    g = groepen(len(KS), lambda i: ADJ[i] | nb[i]); per = collections.defaultdict(lambda: collections.defaultdict(list))
    for i, k in enumerate(KS): per[og[oix[k[0]]]][g[i]].append(i)
    klaar = True
    for o, gs in per.items():
        if len(gs) < 2: continue
        klaar = False; gs = sorted(gs.values(), key=len); k0 = gs[0]; ander = [i for x in gs[1:] for i in x]
        zelfde = [i for i in ander if land(KS[i]) == land(KS[k0[0]])] or ander; t = shapely.STRtree(G0[zelfde]); b = None
        for i in k0:
            j = zelfde[int(t.nearest(G0[i]))]; d = shapely.distance(G0[i], G0[j]); b = min(b or (1e9,), (d, i, j))
        route(b[1], b[2]); los.append((KS[b[1]][1], KS[b[2]][1])); break
    if klaar: break
for i, j in ROUTES: ADJ[i].add(j); ADJ[j].add(i)
zeg(len(KS), 'provincies,', sum(map(len, ADJ.values()))//2, 'buurparen,', len(ROUTES), 'zeeroutes; vervallen (nu over land):', weg, 'nieuw voor eilanden:', los)

# ---- rivieren: grenzen die echt langs een rivier lopen ----
RV = []
for a, s in lees('ne_10m_rivers_lake_centerlines'):
    if not s.points or a['featurecla'] not in ('River', 'Lake Centerline', 'River (Intermittent)'): continue
    for xy in lijnen(s, pr):
        l = shapely.LineString(xy); b = l.bounds
        if np.isfinite(b).all() and b[2] > 0 and b[0] < L['w'] and b[3] > 0 and b[1] < L['h']: RV.append((a['scalerank'], l))
RT = shapely.STRtree([l for _, l in RV]); RIV = []
for (i, j), ss in sorted(GRENS.items()):
    if lengte[(i, j)] < 1.5*ER: continue
    pt = np.concatenate([np.linspace(a, b, max(2, int(math.dist(a, b)/(.4*ER)) + 1)) for a, b in ss]); w, d = RT.query_nearest(shapely.points(pt), max_distance=1.35*ER, return_distance=True, all_matches=False)
    f = len(set(w[0]))/len(pt)
    if f > .42: sr = int(np.median([RV[m][0] for m in w[1]])); RIV.append([i, j, 2 if sr <= 4 else 1])
# een los riviertje van een paar kaartpunten zegt niets (en oogt rommelig): alleen stukken die samen lang genoeg zijn
bij_punt = collections.defaultdict(list)
for n, (i, j, _) in enumerate(RIV):
    for q in {q for s in GRENS[(i, j)] for q in s}: bij_punt[q].append(n)
rb = [set() for _ in RIV]
for v in bij_punt.values():
    for a in v: rb[a].update(v)
rg = groepen(len(RIV), lambda n: rb[n]); rl = collections.Counter()
for n, (i, j, _) in enumerate(RIV): rl[rg[n]] += lengte[(i, j)]
RIV = [r for n, r in enumerate(RIV) if rl[rg[n]] >= 13*ER]

# ---- terrein: uit het reliëf, met een duwtje van het terrein van de oude provincie ----
TER = {}
moeras = {zoek(s) for s in EXTRA['moeras']}
for k in KS:
    e, r, f = relief(VORM[k], terug, 1.0*ER); t = L['ter'].get(k[0], ''); r += {'m': 2.5, 'h': 1}.get(t, 0)
    if k in moeras: TER[k] = 'w'
    elif r >= 24.5 and e >= 380 or r >= 19 and e >= 1500: TER[k] = 'm'
    elif r >= 16.5 and e >= 130: TER[k] = 'h'
    elif t in ('d', 'w'): TER[k] = t

# ---- steden en sterren ----
import geonamescache
vouw = lambda s: ''.join(c for c in unicodedata.normalize('NFKD', s.replace('ß', 'ss').replace('ø', 'o').replace('ł', 'l').replace('Ł', 'L').replace('ı', 'i')) if not unicodedata.combining(c)).lower().replace('’', "'").strip()
GN = collections.defaultdict(list)
for c in geonamescache.GeonamesCache(min_city_population=15000).get_cities().values():
    for n in {vouw(c['name']), *map(vouw, c['alternatenames'])}: GN[n].append(c)
NIEUWE = {'Istanbul': 'Istanboel', 'Incheon': 'Seoul', 'Karaj': 'Teheran'}     # de stad die de ster krijgt heet nu zo
ANDERS = {'Ruhrgebied': 'Essen', 'Arnhem-Nijmegen': 'Arnhem', 'Rostov aan de Don': 'Rostov-na-Donu', 'Cluj-Napoca': 'Cluj-Napoca', 'Gent': 'Gent'}
ST, CITY, zoekgeraakt = {}, {}, []
for o, st in L['st'].items():
    n = L['city'].get(o, ''); ks = KIND[o]; doel = next((k for k in ks if vouw(k[1]) == vouw(NIEUWE.get(n, n))), None)
    if not doel:
        P = shapely.union_all([VORM[k] for k in ks]); kand = []
        for c in GN.get(vouw(ANDERS.get(n, n)), []):
            q = Point(*(float(v) for v in pr(c['longitude'], c['latitude'])))
            if shapely.distance(P, q) < 3*ER: kand.append((c['population'], min(ks, key=lambda k: shapely.distance(VORM[k], q))))
        doel = max(kand)[1] if kand else None
    if not doel: zoekgeraakt.append((o, n)); doel = ks[0]
    if o == LANDEN[OUDP[o]['c']]['cap'] and doel != ks[0]: st = min(st, 2)     # de derde ster hoorde bij de hoofdstad, en die ligt nu apart
    ST[doel] = max(st, ST.get(doel, 0)); CITY[doel] = n if n in ('Ruhrgebied',) else doel[1]
for s in EXTRA['sterren']: k = zoek(s); ST[k] = max(2, ST.get(k, 0)); CITY[k] = k[1]
if zoekgeraakt: zeg('steden niet gevonden (hoofdplaats genomen):', zoekgeraakt)

# ---- landen: hoofdstad en de maat waar de regels op zijn afgestemd ----
HOOFD = {}
for c, v in LANDEN.items():
    o = v['cap']; HOOFD[c] = KIND[o][0]
S0 = {c: sum(3 if o == LANDEN[c]['cap'] else L['st'].get(o, 1) for o in perland[c]) for c in LANDEN}

# ---- wegschrijven ----
def perland_(gs):
    per = collections.defaultdict(list)
    for k, g in zip(KS, gs): per[land(k)] += g
    return {c: omtrek(v) for c, v in per.items()}
def schrijf(naam, o):
    f = f'{UIT}/{naam}'; os.makedirs(UIT, exist_ok=True)
    with open(f, 'w', encoding='utf8') as h: json.dump(o, h, ensure_ascii=False, separators=(',', ':'))
    zeg(naam, os.path.getsize(f)//1000, 'kB')
provs = {}
for k, i, g in zip(KS, IDS, GEWOON):
    groot = max(delen(VORM[k]), key=lambda q: q.area); a = shapely.get_coordinates(shapely.maximum_inscribed_circle(groot, tolerance=.05*ER))[0]; b = kader(g, .1)
    provs[i] = {'n': k[1], 'c': land(k), 'd': pad(g, .1, 1), 'a': [ronde(a[0]), ronde(a[1])], 'ar': ronde(VORM[k].area), 'b': b}
landen = {}
for c, v in LANDEN.items(): landen[c] = {**v, 'cap': ID[HOOFD[c]], 'n0': len(perland[c]), 's0': S0[c]}
omg = perland_(GEWOON); omh = perland_(SCHERP)
uit = {k: v for k, v in L.items()}
uit.update(countries=landen, provinces=provs, adj={IDS[i]: sorted((IDS[j] for j in ADJ[i]), key=IDS.index) for i in range(len(KS))},
           routes=[[IDS[r[0]], IDS[r[1]], *(ronde(v) for v in r[2:])] for r in ROUTES.values()], outline=''.join(pad(omg[c], .1, 1) for c in LANDEN if c in omg),
           ter={ID[k]: t for k, t in TER.items() if t}, riv=[[IDS[i], IDS[j], s] for i, j, s in RIV], st={ID[k]: v for k, v in ST.items()}, city={ID[k]: v for k, v in CITY.items()}, mv=VERSIE)
schrijf(f'{KAART}.json', uit)
schrijf(f'{KAART}-hd.json', {'g': H['g'], 'p': {i: pad(g, H['g'], 0) for i, g in zip(IDS, SCHERP)}, 'o': {c: [pad(g, H['g'], 0), kader(g, H['g'])] for c, g in omh.items()}})
schrijf(f'{KAART}-oud.json', {'van': VERSIE - 1, 'naar': VERSIE, 'p': {o: [ID[k] for k in KIND[o]] for o in volg}})
zeg('terrein', dict(collections.Counter(TER.values())), 'rivieren', len(RIV), 'sterren', dict(collections.Counter(ST.values())), 'punten', sum(len(r) for g in GEWOON for r in g), sum(len(r) for g in SCHERP for r in g))
