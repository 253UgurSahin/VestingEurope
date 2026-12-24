# Kaarthulpmiddelen

Hiermee zijn `europe.json`, `world.json` en hun scherpe versies (`-hd`) gemaakt. Deze map hoeft niet op de webserver (`.htaccess` weigert hem).

## De indeling in provincies

De kaarten hadden eerst 324 (Europa) en 1576 (wereld) grote provincies. Die zijn opgeknipt in kleinere: de buitengrenzen, kusten en landen bleven precies gelijk.

| Bestand | Wat het doet |
|---|---|
| `streken-europa.txt`, `streken-wereld.txt` | **de indeling**: per oude provincie de namen van de nieuwe. Hier pas je iets aan; de uitleg staat bovenaan in het bestand |
| `verdelen.py` | knipt de oude provincies op langs echte streekgrenzen; een streek met meer steden wordt verdeeld met grenzen die rivieren volgen |
| `samenstellen.py` | maakt de kaartbestanden: buren, zeeroutes, rivieren, terrein, sterren, naamplekken, en `<kaart>-oud.json` (tabel oud → nieuw voor oude opgeslagen spellen) |
| `relief.py` | maakt één keer de hoogtegegevens voor het terrein (bergen en heuvels) |
| `basis.py` | gedeelde hulp: projecties, kaartpaden, bronbestanden lezen |
| `controle.js` | controleert het resultaat: geen kieren of splinters, kloppende buren, namen, hoofdsteden, rivieren en tabel |

```bash
python3 -m venv venv && venv/bin/pip install shapely numpy scipy pillow pyshp geonamescache
mkdir -p tools/kaart/bron/ne tools/kaart/bron/relief
for f in europe europe-hd world world-hd; do git show 26da209:$f.json > tools/kaart/bron/$f.json; done   # de oude kaart is het uitgangspunt
# bronnen in bron/ne en bron/relief zetten, zie hieronder
cd tools/kaart && ../../venv/bin/python relief.py
for k in europe world; do ../../venv/bin/python verdelen.py $k && ../../venv/bin/python samenstellen.py $k; done
node controle.js
```

Verandert er iets aan de provincies? Hoog dan `VERSIE` in `samenstellen.py` op: oude opgeslagen spellen en online kamers kijken daarnaar.

## Bronnen en licenties

| Wat | Bron | Licentie |
|---|---|---|
| streekgrenzen, rivieren, meren | [Natural Earth](https://www.naturalearthdata.com) 1:10m (`ne_10m_admin_1_states_provinces_lakes`, `ne_10m_rivers_lake_centerlines`, `ne_10m_lakes`, `ne_10m_geography_regions_polys`), uit het conda-forge-pakket `cartopy_offlinedata` | publiek domein |
| plaats van steden | [GeoNames](https://www.geonames.org), via het PyPI-pakket `geonamescache` | CC BY 4.0 (naam noemen) |
| hoogte en reliëf | NOAA ETOPO1 (`etopo1.jpg`) en Natural Earth (`shadedrelief.jpg`), uit het PyPI-pakket `basemap-data` | publiek domein |

## Projecties

- wereldkaart: **Equal Earth**, schaal 475,112, verschuiving [1300, 636,4]
- Europakaart: **Lambert azimutaal vlaktrouw** rond 12° O, 53° N, schaal 1459,34, verschuiving [556,4, 490,2]

## Eerder: Rusland, Turkije en Cyprus toevoegen

`uitbreiden.js` heeft aan de oude Europakaart West-Rusland, Turkije, Cyprus en de Krim (bij Oekraïne) toegevoegd. De vormen kwamen van de wereldkaart
(`world-hd.json`) en zijn omgerekend. Grenzen met bestaande buren zijn op hun rand 'gesnapt' en overlap is weggeknipt. Alleen nog nodig om dat na te doen:

```bash
cd tools/kaart
npm install d3-geo@3.1.1 polygon-clipping@0.15.7 polylabel@1.1.0
mkdir -p bron && git show c3097f5:europe.json > bron/europe.json && git show c3097f5:europe-hd.json > bron/europe-hd.json
node uitbreiden.js ../../
```

## Engelse namen

De streektabellen en de programma's hierboven gebruiken Nederlandse namen. Draai na het maken van een kaart altijd `node tools/kaart/engels.js`:
dat zet de namen in `europe.json` en `world.json` om naar het Engels (nog een keer draaien kan geen kwaad).
