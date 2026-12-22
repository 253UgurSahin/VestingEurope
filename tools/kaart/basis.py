"""Gedeelde hulp voor de kaartprogramma's: projecties, kaartpaden lezen en schrijven, Natural Earth lezen."""
import json, math, os, re, warnings
import numpy as np, shapely, shapefile
from shapely.geometry import Polygon
from shapely.ops import unary_union
warnings.filterwarnings('ignore')
HIER = os.path.dirname(os.path.abspath(__file__)); WORTEL = os.path.normpath(HIER + '/../..')
BRON = os.environ.get('KAARTBRON', HIER + '/bron')

# ---- projecties (dezelfde als de kaartbestanden, zie LEESMIJ.md) ----
def laea(lon, lat, s=1459.34, tx=556.4, ty=490.2, l0=12, p0=53):
    lon = np.radians(np.asarray(lon, float) - l0); lat = np.radians(np.asarray(lat, float)); p = math.radians(p0)
    c = np.sin(p)*np.sin(lat) + np.cos(p)*np.cos(lat)*np.cos(lon); k = np.sqrt(2/np.maximum(1e-9, 1 + c))
    return tx + s*k*np.cos(lat)*np.sin(lon), ty - s*k*(np.cos(p)*np.sin(lat) - np.sin(p)*np.cos(lat)*np.cos(lon))
A1, A2, A3, A4, M = 1.340264, -0.081106, 0.000893, 0.003796, math.sqrt(3)/2
def equalearth(lon, lat, s=475.112, tx=1300, ty=636.4):
    lon = np.radians(np.asarray(lon, float)); l = np.arcsin(M*np.sin(np.radians(np.asarray(lat, float)))); l2 = l*l; l6 = l2**3
    return tx + s*lon*np.cos(l)/(M*(A1 + 3*A2*l2 + l6*(7*A3 + 9*A4*l2))), ty - s*l*(A1 + A2*l2 + l6*(A3 + A4*l2))
PROJ = {'europe': laea, 'world': equalearth}

# ---- kaartpaden: 'M x y l dx dy ... z' ----
TOK = re.compile(r'[Mlz]|-?\d*\.?\d+')
def ringen(d, g=1.0):
    out = []; cur = None; x = y = 0.0; mode = ''; buf = []
    for t in TOK.findall(d):
        if t == 'M': mode = 'M'; buf = []
        elif t == 'l': mode = 'l'
        elif t == 'z':
            if cur is not None and len(cur) >= 3: out.append(np.array(cur)*g)
            cur = None
        else:
            buf.append(float(t))
            if len(buf) == 2:
                if mode == 'M': x, y = buf; cur = [(x, y)]
                else: x += buf[0]; y += buf[1]; cur.append((x, y))
                buf = []
    return out
def vlak(g):
    if g.is_empty: return Polygon()
    if g.geom_type in ('Polygon', 'MultiPolygon'): return g
    ps = [x for x in getattr(g, 'geoms', []) if x.geom_type in ('Polygon', 'MultiPolygon')]
    return unary_union(ps) if ps else Polygon()
def veelvlak(rs):   # even-oneven, zoals het spel tekent
    P = None
    for r in rs:
        q = vlak(shapely.make_valid(Polygon(r))); P = q if P is None else vlak(P.symmetric_difference(q))
    return P if P is not None else Polygon()
def delen(g): return [] if g.is_empty else [g] if g.geom_type == 'Polygon' else [x for x in g.geoms if x.geom_type == 'Polygon']
def getal(v, dec):
    if dec == 0: return str(int(v))
    s = f'{v:.{dec}f}'.rstrip('0').rstrip('.'); return '0' if s in ('-0', '') else s
def geheel(geom, stap):
    """de ringen van een veelhoek in hele rasterstappen, zonder dubbele punten en heen-en-weertjes"""
    uit = []
    for p in delen(geom):
        for r in [p.exterior, *p.interiors]:
            q = [tuple(v) for v in np.round(np.asarray(r.coords)[:-1]/stap).astype(np.int64).tolist()]; w = []
            for v in q:
                if w and w[-1] == v: continue
                if len(w) > 1 and w[-2] == v: w.pop(); continue
                w.append(v)
            while len(w) > 1 and w[0] == w[-1]: w.pop()
            while len(w) > 3 and w[1] == w[-1]: w = w[1:-1]
            if len(w) > 2 and abs(sum(a[0]*b[1] - b[0]*a[1] for a, b in zip(w, w[1:] + w[:1]))) > 1: uit.append(w)
    return uit
def pad(rs, stap, dec):
    """ringen in rasterstappen naar een compact pad: M x y l dx dy ... z"""
    uit = []; m = 10**dec; f = stap*m if dec else 1   # hele eenheden van de laatste decimaal
    for r in rs:
        w = [(round(x*f), round(y*f)) for x, y in r]; g = (lambda v: getal(v/m, dec)) if dec else str
        s = 'M' + g(w[0][0]) + ' ' + g(w[0][1]) + 'l'; eerst = True
        for (ax, ay), (bx, by) in zip(w, w[1:]):
            for v in (bx - ax, by - ay): t = g(v); s += t if eerst or t[0] == '-' else ' ' + t; eerst = False
        uit.append(s + 'z')
    return ''.join(uit)
def omtrek(rs):
    """de buitenrand van een groep provincies (ringen in rasterstappen): gezamenlijke zijden vallen tegen elkaar weg"""
    uit_ = {}; n = {}
    for r in rs:
        for a, b in zip(r, r[1:] + r[:1]):
            if n.get((b, a), 0): n[(b, a)] -= 1
            else: n[(a, b)] = n.get((a, b), 0) + 1
    for (a, b), k in n.items():
        for _ in range(k): uit_.setdefault(a, []).append(b)
    res = []
    while uit_:
        s = next(iter(uit_)); r = [s]; p = s
        while True:
            q = uit_[p].pop()
            if not uit_[p]: del uit_[p]
            if q == s or q not in uit_: break
            r.append(q); p = q
        if len(r) > 2: res.append(r)
    return res

# ---- Natural Earth ----
def lees(naam):
    r = shapefile.Reader(BRON + '/ne/' + naam, encoding='utf8'); v = [f[0] for f in r.fields[1:]]
    for sr in r.iterShapeRecords(): yield dict(zip(v, sr.record)), sr.shape
def projecteer(shp, pr):
    pts = np.array(shp.points); parts = list(shp.parts) + [len(pts)]
    if not len(pts): return Polygon()
    x, y = pr(pts[:, 0], pts[:, 1]); xy = np.column_stack([x, y])
    return veelvlak([xy[a:b] for a, b in zip(parts, parts[1:]) if b - a >= 4])
def lijnen(shp, pr):
    pts = np.array(shp.points); parts = list(shp.parts) + [len(pts)]; x, y = pr(pts[:, 0], pts[:, 1]); xy = np.column_stack([x, y])
    return [xy[a:b] for a, b in zip(parts, parts[1:]) if b - a >= 2]
def laad(naam):
    with open(f'{BRON}/{naam}.json') as f: L = json.load(f)
    with open(f'{BRON}/{naam}-hd.json') as f: H = json.load(f)
    return L, H

# ---- terug van kaart naar graden, en het reliëf (NOAA ETOPO1 en Natural Earth, publiek domein; zie LEESMIJ.md) ----
def laea_terug(x, y, s=1459.34, tx=556.4, ty=490.2, l0=12, p0=53):
    x = (np.asarray(x, float) - tx)/s; y = (ty - np.asarray(y, float))/s; p = math.radians(p0); r = np.maximum(1e-12, np.hypot(x, y)); c = 2*np.arcsin(np.minimum(1, r/2))
    return l0 + np.degrees(np.arctan2(x*np.sin(c), r*math.cos(p)*np.cos(c) - y*math.sin(p)*np.sin(c))), np.degrees(np.arcsin(np.clip(np.cos(c)*math.sin(p) + y*np.sin(c)*math.cos(p)/r, -1, 1)))
def equalearth_terug(x, y, s=475.112, tx=1300, ty=636.4):
    x = (np.asarray(x, float) - tx)/s; y = (ty - np.asarray(y, float))/s; l = y.copy()
    for _ in range(12):
        l2 = l*l; l6 = l2**3; l = l - (l*(A1 + A2*l2 + l6*(A3 + A4*l2)) - y)/(A1 + 3*A2*l2 + l6*(7*A3 + 9*A4*l2))
    l2 = l*l; l6 = l2**3
    return np.degrees(M*x*(A1 + 3*A2*l2 + l6*(7*A3 + 9*A4*l2))/np.cos(l)), np.degrees(np.arcsin(np.clip(np.sin(l)/M, -1, 1)))
TERUG = {'europe': laea_terug, 'world': equalearth_terug}
RELIEF = None
def relief(P, terug, stap):
    """gemiddelde hoogte (m), ruwheid en aandeel ruw land van een veelhoek"""
    global RELIEF
    if RELIEF is None: z = np.load(BRON + '/relief/hoogte.npz'); RELIEF = (z['E'].astype(np.float32), z['RS'].astype(np.float32), z['zee'])
    E, RS, zee = RELIEF; x0, y0, x1, y1 = P.bounds; s = min(stap, math.sqrt(P.area)/7)
    X, Y = np.meshgrid(np.arange(x0 + s/2, x1, s), np.arange(y0 + s/2, y1, s)); q = shapely.contains_xy(P, X, Y); lon, lat = terug(X[q], Y[q])
    if not len(lon): lon, lat = terug(*np.array(P.representative_point().coords).T)
    i = ((90 - lat)*15).astype(int).clip(0, 2699); j = ((lon + 180)*15).astype(int) % 5400; ok = ~zee[i, j]
    if ok.sum() < 3: ok[:] = True
    e, r = E[i, j][ok], RS[i, j][ok]; return float(e.mean()), float(r.mean()), float((r > 17).mean())
