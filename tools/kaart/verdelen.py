"""Verdeelt de provincies van een kaart in kleinere, echte streken (zie LEESMIJ.md).

  python verdelen.py europe|world [uitvoermap]

Leest de oude kaart uit bron/ (europe.json, europe-hd.json, ...), de echte streken en rivieren uit bron/ne/ (Natural Earth,
publiek domein) en de indeling uit streken-europa.txt of streken-wereld.txt. Schrijft de nieuwe kaart, de scherpe kaart en
<kaart>-oud.json: de tabel van oude naar nieuwe provincies, waarmee oude opgeslagen spellen worden omgezet.

Hoe het werkt:
 1. Elke oude provincie wordt geknipt langs de echte streken die erin liggen. Een streek met één stad uit de indeling blijft
    heel; een streek zonder stad gaat naar de dichtstbijzijnde; een streek met meer steden wordt rond die steden verdeeld,
    met grillige grenzen die graag een rivier volgen.
 2. Alle grenzen samen worden één sluitend net (elke grens bestaat maar één keer): dus geen kieren of overlap, en de kust en
    de landsgrenzen blijven die van de oude kaart. Splinters gaan naar de buur met de langste gezamenlijke grens.
 3. Buren, rivieren, terrein, steden, zeeroutes, ankerpunten en oppervlakte worden uit dat net opnieuw bepaald."""
import collections, sys, unicodedata, heapq
from basis import *
from scipy import ndimage, sparse
from scipy.sparse import csgraph
from shapely.geometry import LineString, MultiLineString, MultiPoint, Point, MultiPolygon

KAART = sys.argv[1]; UIT = sys.argv[2] if len(sys.argv) > 2 else WORTEL
EU = KAART == 'europe'; pr = PROJ[KAART]; L, H = laad(KAART); g = H['g']
OUDP = L['provinces']; LANDEN = L['countries']; ER = 1.0 if EU else 0.45     # ER: hoe groot dingen op deze kaart zijn ten opzichte van Europa
KLEIN = 26 if EU else 5.5    # kleinste provincie (kaartpunten²) die nog goed aan te tikken is
def zeg(*a): print(*a, flush=True)

# ---- steden (GeoNames, CC BY 4.0) ----
import geonamescache
STEDEN = list(geonamescache.GeonamesCache(min_city_population=1000).get_cities().values())
def vouw(s): return ''.join(c for c in unicodedata.normalize('NFKD', s.replace('ß', 'ss').replace('ø', 'o').replace('Ø', 'O').replace('ł', 'l').replace('Ł', 'L').replace('đ', 'd').replace('ı', 'i').replace('æ', 'ae')) if not unicodedata.combining(c)).lower().replace('’', "'").strip()
SX, SY = pr([c['longitude'] for c in STEDEN], [c['latitude'] for c in STEDEN]); SPOP = np.array([c['population'] for c in STEDEN], float)
NAAM = collections.defaultdict(list)
for i, c in enumerate(STEDEN):
    for n in {vouw(c['name']), *(vouw(a) for a in c['alternatenames'])}: NAAM[n].append(i)
def zoekstad(naam, P):
    """de grootste stad met deze naam in (of vlak naast) veelhoek P"""
    best = None
    for i in NAAM.get(vouw(naam), []):
        d = shapely.distance(P, Point(SX[i], SY[i]))
        if d > 7*ER: continue
        k = (d > .3*ER, vouw(STEDEN[i]['name']) != vouw(naam), -SPOP[i])
        if best is None or k < best[0]: best = (k, i)
    return None if best is None else (SX[best[1]], SY[best[1]])

# ---- de indeling lezen ----
def indeling(pad_):
    T = {}
    for r in open(pad_, encoding='utf8'):
        r = r.split('#')[0].strip()
        if not r or r[0] == '!': continue
        oud, rest = r.split(':', 1); T[oud.strip()] = [x.strip() for x in re.split(r',(?![^{(]*[})])(?!-?\d)', rest) if x.strip()]
    return T
TAB = indeling(HIER + ('/streken-europa.txt' if EU else '/streken-wereld.txt'))
onbekend = [k for k in TAB if k not in OUDP]
if onbekend: sys.exit('onbekende oude provincies in de indeling: ' + ', '.join(onbekend))

# ---- oude provincies en echte streken ----
OUD = {k: veelvlak(ringen(H['p'][k], g)) for k in OUDP}
W0, H0 = L['w'], L['h']
import pickle
def streken():
    f = f'{BRON}/{KAART}-streken.pkl'   # bewaard: het omrekenen duurt een halve minuut
    if os.path.exists(f): return pickle.load(open(f, 'rb'))
    uit = []
    for a, s in lees('ne_10m_admin_1_states_provinces_lakes'):
        if not s.points: continue
        p = projecteer(s, pr)
        if p.is_empty or p.bounds[2] < 0 or p.bounds[0] > W0 or p.bounds[3] < 0 or p.bounds[1] > H0: continue
        uit.append(({k: a.get(k) for k in ('name', 'name_nl', 'adm0_a3', 'iso_a2')}, p))
    pickle.dump(uit, open(f, 'wb')); return uit
STREEK = streken()
SB = shapely.STRtree([p for _, p in STREEK])
RIV = []
for a, s in lees('ne_10m_rivers_lake_centerlines'):
    if not s.points or a['featurecla'] not in ('River', 'Lake Centerline', 'River (Intermittent)'): continue
    for xy in lijnen(s, pr):
        l = LineString(xy); b = l.bounds
        if b[2] > 0 and b[0] < W0 and b[3] > 0 and b[1] < H0 and np.isfinite(b).all(): RIV.append((a['scalerank'], l))
RB = shapely.STRtree([l for _, l in RIV])
zeg(KAART, len(OUD), 'oude provincies,', len(STREEK), 'echte streken,', len(RIV), 'rivieren')

# ---- een gebied verdelen rond steden: kortste weg over een ruw oppervlak, rivieren kosten extra ----
def ruis(shape, h, zaad, golven):
    """zachte ruis tussen -1 en 1; golven: [(knoopafstand, sterkte)]"""
    r = np.random.default_rng(zaad); uit = np.zeros(shape); tot = 0
    for golf, amp in golven:
        n = [max(2, int(s*h/golf) + 3) for s in shape]
        z = ndimage.zoom(r.random(n)*2 - 1, [s/(m - 2) for s, m in zip(shape, n)], order=3)[:shape[0], :shape[1]]
        uit += amp*np.pad(z, [(0, shape[0] - z.shape[0]), (0, shape[1] - z.shape[1])], mode='edge'); tot += amp
    return uit
BUURT = [(0, 1), (1, 0), (1, 1), (1, -1), (1, 2), (2, 1), (1, -2), (2, -1)]
def zaadgetal(s): return sum(ord(c)*(i*131 + 7) for i, c in enumerate(s))
class Rooster:
    """een fijn raster over veelhoek A met de kosten om erdoorheen te groeien"""
    def __init__(z, A, sleutel):
        z.A = A; x0, y0, x1, y1 = A.bounds; m = 2.5*ER; z.h = h = max(.16*ER, (max(x1 - x0, y1 - y0) + 2*m)/300); z.x0 = x0 = x0 - m; z.y0 = y0 = y0 - m
        z.nx, z.ny = nx, ny = int((x1 + m - x0)/h) + 1, int((y1 + m - y0)/h) + 1; z.zaad = zaadgetal(sleutel)
        z.X, z.Y = np.meshgrid(x0 + (np.arange(nx) + .5)*h, y0 + (np.arange(ny) + .5)*h); z.binnen = binnen = shapely.contains_xy(A, z.X, z.Y)
        kost = 1.9 + ruis((ny, nx), h, z.zaad, [(9*ER, .5), (4.5*ER, .4), (2.2*ER, .25)]).clip(-1, 1); rk = np.zeros((ny, nx))
        for i in RB.query(A):
            sr, l = RIV[i]; c = shapely.segmentize(shapely.intersection(l, A), h*.5)
            if c.is_empty: continue
            xy = shapely.get_coordinates(c); j = ((xy[:, 1] - y0)/h).astype(int).clip(0, ny - 1); k = ((xy[:, 0] - x0)/h).astype(int).clip(0, nx - 1)
            rk[j, k] = np.maximum(rk[j, k], (7 if sr <= 4 else 5 if sr <= 6 else 3.2)*ER/h)
        z.rivier = rk > 0; kost = kost + ndimage.maximum_filter(rk, footprint=[[0, 1, 0], [1, 1, 1], [0, 1, 0]])*.5
        idx = -np.ones((ny, nx), int); idx[binnen] = np.arange(binnen.sum()); z.N = int(binnen.sum()); z.jj, z.kk = np.nonzero(binnen); z.rand = ([], [], [])
        for dy, dx in BUURT:
            a, ka = (q[max(0, -dy):ny - max(0, dy), max(0, -dx):nx - max(0, dx)] for q in (idx, kost)); b, kb = (q[max(0, dy):ny + min(0, dy) or None, max(0, dx):nx + min(0, dx) or None] for q in (idx, kost))
            q = (a >= 0) & (b >= 0)
            for v, w in zip(z.rand, (a[q], b[q], (ka[q] + kb[q])/2*math.hypot(dy, dx)*h)): v.append(w)
    def afstand(z, bronnen):
        """bronnen: [(rastercellen, voorsprong)] -> (nummer van de bron, afstand) per cel van A"""
        R, C, D = (list(v) for v in z.rand); mv = max(b[1] for b in bronnen)
        for s, (cel, v) in enumerate(bronnen): R.append(np.full(len(cel), z.N + s)); C.append(np.asarray(cel)); D.append(np.full(len(cel), (mv - v)*2 + 1e-3))
        G = sparse.coo_matrix((np.concatenate(D), (np.concatenate(R), np.concatenate(C))), shape=(z.N + len(bronnen),)*2).tocsr()
        d, _, bron = csgraph.dijkstra(G, directed=False, indices=[z.N + s for s in range(len(bronnen))], min_only=True, return_predecessors=True)
        return np.where(bron[:z.N] >= z.N, bron[:z.N] - z.N, -1), d[:z.N]
    def cel(z, x, y): return int(np.argmin((z.X[z.jj, z.kk] - x)**2 + (z.Y[z.jj, z.kk] - y)**2))
    def vlakken(z, waarde, n):
        """waarde per cel (0..n-1) -> {waarde: veelhoek}: buiten A aangevuld, grillig gemaakt en gladgetrokken met vaste knooppunten"""
        lab = -np.ones((z.ny, z.nx), int); lab[z.jj, z.kk] = waarde; h = z.h; ny, nx = z.ny, z.nx
        lab = lab[tuple(ndimage.distance_transform_edt(lab < 0, return_distances=False, return_indices=True))]
        # grillige grenzen, zoals echte grenzen: het raster iets verschuiven met ruis (niet waar een rivier de grens al vormt)
        g = 1 - np.exp(-(ndimage.distance_transform_edt(~z.rivier)*h/(1.6*ER))**2) if z.rivier.any() else 1.0
        golven = [(6.5*ER, 1.5*ER), (3.2*ER, .9*ER), (1.6*ER, .5*ER), (.8*ER, .24*ER)]
        jj, kk = np.mgrid[0:ny, 0:nx]; dy, dx = (g*ruis((ny, nx), h, z.zaad + q, golven)/h for q in (1, 2))
        lab = lab[(jj + dy).round().astype(int).clip(0, ny - 1), (kk + dx).round().astype(int).clip(0, nx - 1)]
        lab = np.stack([ndimage.uniform_filter((lab == s).astype(float), 5) for s in range(n)]).argmax(0); lijn = []
        v = lab[:, 1:] != lab[:, :-1]; r, c = np.nonzero(v); lijn += [((k + 1, j), (k + 1, j + 1)) for j, k in zip(r, c)]
        v = lab[1:, :] != lab[:-1, :]; r, c = np.nonzero(v); lijn += [((k, j + 1), (k + 1, j + 1)) for j, k in zip(r, c)]
        if not lijn: return {int(lab[0, 0]): z.A}
        bogen = shapely.line_merge(MultiLineString(lijn)); bogen = [bogen] if bogen.geom_type == 'LineString' else list(bogen.geoms); uit = []
        for bo in bogen:
            p = np.asarray(bo.coords, float); dicht = np.allclose(p[0], p[-1])
            if dicht and len(p) < 24: continue   # spikkel
            for _ in range(4):
                q = p.copy(); q[1:-1] = (p[:-2] + 2*p[1:-1] + p[2:])/4
                if dicht: q[0] = q[-1] = (p[-2] + 2*p[0] + p[1])/4
                p = q
            uit.append(LineString(p*h + [z.x0, z.y0]).simplify(.04*ER))
        vl = shapely.polygonize([shapely.unary_union([z.A.boundary, *uit])]); res = collections.defaultdict(list)
        for f in vl.geoms:
            q = f.representative_point()
            if z.A.covers(q): res[int(lab[min(ny - 1, max(0, int((q.y - z.y0)/h))), min(nx - 1, max(0, int((q.x - z.x0)/h)))])].append(f)
        return {k: unary_union(v) for k, v in res.items()}
def verdeel(A, zaden, sleutel):
    """A: veelhoek; zaden: [(sleutel, x, y, voorsprong)] -> {sleutel: veelhoek}"""
    z = Rooster(A, sleutel); w, _ = z.afstand([([z.cel(q[1], q[2])], q[3]) for q in zaden]); w = w.copy()
    if (w < 0).any():   # eilandjes: de stad die hemelsbreed het dichtstbij ligt
        i = np.nonzero(w < 0)[0]; w[i] = np.argmin([(z.X[z.jj[i], z.kk[i]] - q[1])**2 + (z.Y[z.jj[i], z.kk[i]] - q[2])**2 for q in zaden], axis=0)
    return {zaden[k][0]: v for k, v in z.vlakken(w, len(zaden)).items()}
def krans(kern, r, A, sleutel):
    """het stuk van A dat binnen reisafstand r van kern ligt (kern: een stadstaat die aan A grenst)"""
    A = vlak(A.intersection(kern.buffer(3*r))); z = Rooster(A, sleutel); d = shapely.distance(kern, shapely.points(z.X[z.jj, z.kk], z.Y[z.jj, z.kk]))
    _, d = z.afstand([(np.nonzero(d < 1.5*z.h)[0], 0)]); return z.vlakken((d > 1.9*r).astype(int), 2).get(0, Polygon())

def verdeelrest(rest, R):
    """het deel van een provincie buiten de echte streken (meren, haarfijne strookjes) naar het dichtstbijzijnde gebied"""
    uit = collections.defaultdict(list); ks = list(R)
    for K in delen(rest):
        if K.area < 1e-4: continue
        d = [(shapely.distance(R[k], K), k) for k in ks]; dm = min(d)[0]; dichtbij = [k for x, k in d if x <= dm + .3*ER]
        if len(dichtbij) == 1: uit[dichtbij[0]].append(K); continue
        pt, lb = [], []; bf = K.buffer(max(.4*ER, dm + .2*ER))
        for k in dichtbij:
            c = shapely.get_coordinates(shapely.segmentize(shapely.intersection(R[k].boundary, bf), .25*ER)); pt.append(c); lb += [k]*len(c)
        pt = np.concatenate(pt); boom = shapely.STRtree(shapely.points(pt)); vor = shapely.voronoi_polygons(MultiPoint(pt), extend_to=K); per = collections.defaultdict(list)
        for cel in vor.geoms:
            i = boom.nearest(cel.representative_point()); q = boom.query(cel); q = q[shapely.contains(cel, shapely.points(pt[q]))] if len(q) else q
            per[lb[int(q[0]) if len(q) else int(i)]].append(cel)
        for k, cs in per.items():
            s = vlak(shapely.intersection(shapely.union_all(cs), K))
            if not s.is_empty: uit[k].append(s)
    return uit

# ---- alles verdelen ----
STUK = []; NIEUW = {}; fout = []; OP = {}     # STUK: (nieuwe sleutel, veelhoek); NIEUW[sleutel] = [oude provincie, naam, zaadpunt]; OP[oud] = opgegaan in
RAND = []
for oud, P in OUD.items():
    c = OUDP[oud]['c']; rij = TAB.get(oud)
    if not rij: k = (oud, OUDP[oud]['n']); NIEUW[k] = [oud, OUDP[oud]['n'], None]; STUK.append((k, P)); continue
    if rij[0].startswith('='): OP[oud] = rij[0][1:].strip(); continue
    # de streken die in deze provincie liggen
    atomen = []
    for i in SB.query(P):
        x = vlak(shapely.intersection(P, STREEK[i][1]))
        if x.area > .5*ER*ER and (x.area > .5*STREEK[i][1].area or (x.area > 25*ER*ER and x.buffer(-.5*ER).area > .5*x.area)): atomen.append([STREEK[i][0], x])   # geen dun strookje van de streek ernaast
    zaden = []; vast = {}
    for r in [r for r in rij if r.startswith('samen=')]:   # streken die eerst één geheel worden (enclaves)
        n = {vouw(x) for x in r[7:-1].split('+')}; sm = [a for a in atomen if {vouw(a[0]['name'] or ''), vouw(a[0].get('name_nl') or '')} & n]
        if len(sm) < 2: fout.append(f'{oud}: {r}: gevonden {[a[0]["name"] for a in sm]} van {[a[0]["name"] for a in atomen]}'); continue
        atomen = [a for a in atomen if a not in sm] + [[sm[0][0], unary_union([a[1] for a in sm]).buffer(.05*ER).buffer(-.05*ER)]]
    for r in rij:
        if r.startswith('samen='): continue
        if r[0] == '>':
            m = re.match(r'>(\S+?)=(.+?)\(([\d.]+)\)$', r); RAND.append((m[1], oud, float(m[3]))); continue
        m = re.match(r'(.+?)=\{(.+)\}$', r)
        if m: vast[(oud, m[1])] = [vouw(x) for x in m[2].split('+')]; NIEUW[(oud, m[1])] = [oud, m[1], None]; continue
        m = re.match(r'(.*?)(?:=(.*?))?(?:@(-?[\d.]+),\s*(-?[\d.]+))?([+-][\d.]+)?$', r); naam, stad = m[1].strip(), (m[2] or m[1]).strip()
        pt = tuple(float(v) for v in pr(float(m[4]), float(m[3]))) if m[3] else zoekstad(stad, P)
        if pt is None: fout.append(f'{oud} {OUDP[oud]["n"]}: stad niet gevonden: {stad}'); continue
        if not shapely.distance(P, Point(pt)) < 12*ER: fout.append(f'{oud}: {naam} ligt niet in {OUDP[oud]["n"]} (afstand {shapely.distance(P, Point(pt)):.0f})'); continue
        if shapely.distance(P, Point(pt)) > 1*ER: zeg(f'let op: {naam} ligt {shapely.distance(P, Point(pt)):.1f} buiten {oud} {OUDP[oud]["n"]}')
        k = (oud, naam); NIEUW[k] = [oud, naam, pt]; zaden.append((k, *pt, float(m[5] or 0)*ER))
    if not zaden and not vast: k = (oud, OUDP[oud]['n']); NIEUW[k] = [oud, OUDP[oud]['n'], None]; STUK.append((k, P)); continue
    R = collections.defaultdict(list); vrij = []
    for a, x in atomen:
        n = {vouw(a['name'] or ''), vouw(a.get('name_nl') or '')}; h = next((k for k, v in vast.items() if n & set(v)), None)
        if h: R[h].append(x)
        else: vrij.append(x)
    if not vrij and zaden: vrij = [P if not vast else vlak(P.difference(unary_union([x for v in R.values() for x in v])))]
    # een stad die in het echt een eigen piepklein streekje heeft (Berlijn, Wenen, Buenos Aires): eerst samen met de streek eromheen
    for z in zaden:
        i = min(range(len(vrij)), key=lambda i: shapely.distance(vrij[i], Point(z[1], z[2])))
        if vrij[i].area > (45 if EU else 22) or len(vrij) < 2: continue
        rk = [0 if j == i else shapely.intersection(vrij[i].boundary, x.buffer(.1*ER)).length for j, x in enumerate(vrij)]; j = int(np.argmax(rk))
        if rk[j] > .45*vrij[i].length: x = vrij[i]; vrij[j] = unary_union([vrij[j], x, shapely.intersection(P, x.buffer(.12*ER))]); vrij.pop(i)
    bij = collections.defaultdict(list)
    for z in zaden: bij[min(range(len(vrij)), key=lambda i: shapely.distance(vrij[i], Point(z[1], z[2])))].append(z)
    leeg = []
    for i, x in enumerate(vrij):
        if len(bij[i]) == 1: R[bij[i][0][0]].append(x)
        elif bij[i]:
            for k, v in verdeel(x, bij[i], oud + str(i)).items(): R[k].append(v)
        else: leeg.append(x)
    R = {k: unary_union(v) for k, v in R.items()}
    # streken zonder stad: steeds de streek die het dichtst bij een aangrenzende stad ligt eerst
    pt = {z[0]: Point(z[1], z[2]) for z in zaden}
    while leeg:
        b = None
        for i, x in enumerate(leeg):
            for k, v in R.items():
                raakt = shapely.distance(x, v) < .12*ER; q = pt.get(k) or v.representative_point(); d = x.centroid.distance(q) + (0 if raakt else 1e4)
                if b is None or d < b[0]: b = (d, i, k)
        R[b[2]] = unary_union([R[b[2]], leeg.pop(b[1])])
    rest = vlak(P.difference(unary_union(list(R.values()))))
    for k, v in verdeelrest(rest, R).items(): R[k] = unary_union([R[k], *v])
    for k, v in R.items(): STUK.append((k, v))
if fout: sys.exit('\n'.join(fout))
def eerste(oud):   # de provincie waar een oude provincie of rand naartoe gaat: die met de hoofdstad, anders de eerste
    ks = [k for k in NIEUW if k[0] == oud]; return ks[0]
for oud, doel in OP.items(): STUK.append((eerste(doel), OUD[oud]))
for doel, oud, r in RAND:   # rand rond een stadstaat
    k = eerste(doel); ring = krans(OUD[doel], r, OUD[oud], doel + oud); nieuw = []
    for i, (q, v) in enumerate(STUK):
        if q[0] != oud: continue
        x = vlak(shapely.intersection(v, ring)); p = NIEUW[q][2]
        if p and x.covers(Point(p)): zeg(f'let op: {q[1]} ligt in de rand van {k[1]}')
        if not x.is_empty: STUK[i] = (q, vlak(v.difference(x))); nieuw.append(x)
    STUK.append((k, unary_union(nieuw)))
zeg(len(NIEUW), 'nieuwe provincies in', len(STUK), 'stukken')

# ---- één sluitend net ----
RS = 1/256 if EU else 1/512
net = shapely.union_all([shapely.boundary(v) for _, v in STUK], grid_size=RS); vl = list(shapely.polygonize([net]).geoms)
B = shapely.STRtree([v for _, v in STUK]); lab = []
for f in vl:
    q = f.representative_point(); k = None
    for i in B.query(q):
        if STUK[i][1].covers(q): k = STUK[i][0]; break
    lab.append(k)
# gaten tussen provincies die geen zee zijn (haarfijne kieren van de oude kaart) dichten we; echte meren en zee blijven open
opp = np.array([f.area for f in vl]); omt = np.array([f.length for f in vl])
def buren_van(vl):
    t = shapely.STRtree(vl); nb = collections.defaultdict(dict)
    a, b = t.query(vl, predicate='touches')
    for i, j in zip(a, b):
        if i >= j: continue
        l = shapely.intersection(vl[i].boundary, vl[j].boundary).length
        if l > 1e-6: nb[i][j] = nb[j][i] = l
    return nb
NB = buren_van(vl); land = lambda k: OUDP[k[0]]['c'] if k else None
open_ = [i for i, k in enumerate(lab) if k is None and (opp[i] < .6*ER*ER or 4*math.pi*opp[i]/omt[i]**2 < .02)]
rij = [(-max(NB[i].values(), default=0), i) for i in open_]; heapq.heapify(rij)
for _ in range(3):
    for i in open_:
        if lab[i] is None:
            kand = collections.defaultdict(float)
            for j, l in NB[i].items():
                if lab[j]: kand[lab[j]] += l
            if kand: lab[i] = max(kand, key=kand.get)
# losse stukken die aan land vastzitten maar niet bij hun provincie: naar de buur (zelfde land) met de langste gezamenlijke grens
def componenten():
    zien = {}; uit = collections.defaultdict(list)
    for i, k in enumerate(lab):
        if k is None or i in zien: continue
        st, co = [i], []; zien[i] = 1
        while st:
            x = st.pop(); co.append(x)
            for j in NB[x]:
                if lab[j] == k and j not in zien: zien[j] = 1; st.append(j)
        uit[k].append((sum(opp[x] for x in co), co))
    return uit
for ronde in range(6):
    n = 0
    for k, cs in componenten().items():
        cs.sort(key=lambda x: -x[0]); hoofd = cs[0][0]
        for ar, co in cs[1:]:
            kand = collections.defaultdict(float)
            for x in co:
                for j, l in NB[x].items():
                    if lab[j] and lab[j] != k and (land(lab[j]) == land(k) or ar < 1.2*ER*ER): kand[lab[j]] += l   # piepkleine enclaves mogen ook naar een ander land
            if kand and ar < .6*hoofd:
                d = max(kand, key=kand.get); n += 1
                for x in co: lab[x] = d
    zeg('losse stukken verplaatst:', n)
    if not n: break
per = collections.defaultdict(list)
for i, k in enumerate(lab):
    if k: per[k].append(vl[i])
VORM = {k: unary_union(v) for k, v in per.items()}
kwijt = [k for k in NIEUW if k not in VORM]
if kwijt: zeg('LET OP: verdwenen', kwijt)
klein = sorted((v.area, k) for k, v in VORM.items() if v.area < KLEIN)
zeg('kleiner dan', KLEIN, ':', [(k[0], k[1], round(a)) for a, k in klein])
pickle.dump({'VORM': VORM, 'NIEUW': NIEUW, 'OP': OP, 'kaart': KAART}, open(BRON + f'/{KAART}-vormen.pkl', 'wb'))
zeg('klaar:', len(VORM), 'provincies, sluitend:', shapely.coverage_is_valid(list(VORM.values())))
