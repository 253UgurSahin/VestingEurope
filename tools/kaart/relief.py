"""Maakt BRON/relief/hoogte.npz: hoogte en ruwheid van het land, voor het terrein (bergen, heuvels) in samenstellen.py. Eén keer draaien.

Nodig in BRON/relief (allebei publiek domein, uit het PyPI-pakket basemap-data): etopo1.jpg (NOAA ETOPO1) en shadedrelief.jpg (Natural Earth)."""
from basis import *
from PIL import Image
from scipy import ndimage
Image.MAX_IMAGE_PIXELS = None
# de kleurschaal van etopo1.jpg: hoogte in meters, rood, groen, blauw
SCHAAL = [(0, 51, 102, 0), (100, 51, 204, 102), (200, 187, 228, 146), (500, 255, 220, 185), (1000, 243, 202, 137), (1500, 230, 184, 88), (2000, 217, 166, 39), (2500, 168, 154, 31), (3000, 164, 144, 25), (3500, 162, 134, 19),
          (4000, 159, 123, 13), (4500, 156, 113, 7), (5000, 153, 102, 0), (5500, 162, 89, 89), (6000, 178, 118, 118), (6500, 183, 147, 147)]
kleur = np.asarray(Image.open(BRON + '/relief/etopo1.jpg').convert('RGB')).astype(np.float32)
schaduw = np.asarray(Image.open(BRON + '/relief/shadedrelief.jpg').convert('L').resize((5400, 2700), Image.LANCZOS)).astype(np.float32)
tussen = [np.linspace(a, b, 12, endpoint=False) for a, b in zip(np.array(SCHAAL, float), np.array(SCHAAL, float)[1:])]
z = np.concatenate(tussen)[:, 0]; C = np.concatenate(tussen)[:, 1:]; C /= np.linalg.norm(C, axis=1)[:, None]
E = np.zeros(kleur.shape[:2], np.float32)     # hoogte: de kleur op de schaal die het meest lijkt (los van de schaduw)
for i in range(0, 2700, 100):
    b = kleur[i:i + 100].reshape(-1, 3); b = b/np.maximum(1, np.linalg.norm(b, axis=1))[:, None]; E[i:i + 100] = z[(b@C.T.astype(np.float32)).argmax(1)].reshape(-1, 5400)
zee = (kleur[..., 2] > kleur[..., 1]) & (kleur[..., 2] > kleur[..., 0]); E[zee] = 0; E = ndimage.median_filter(E, 3); zee = ndimage.binary_dilation(zee, iterations=1)
land = (~zee).astype(np.float32); n = ndimage.uniform_filter(land, 5)     # alleen land telt mee, anders lijkt elke kust bergachtig
g = ndimage.uniform_filter(schaduw*land, 5)/np.maximum(1e-3, n); RS = np.sqrt(np.maximum(0, ndimage.uniform_filter(schaduw*schaduw*land, 5)/np.maximum(1e-3, n) - g*g)); RS[n < .2] = 0
np.savez_compressed(BRON + '/relief/hoogte.npz', E=E.astype(np.int16), RS=RS.astype(np.float16), zee=zee)
