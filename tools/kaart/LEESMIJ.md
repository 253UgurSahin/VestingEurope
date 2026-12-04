# Kaarthulpmiddelen

`uitbreiden.js` voegt aan de Europakaart West-Rusland, Turkije, Cyprus en de Krim (bij Oekraïne) toe. De vormen komen van
de wereldkaart (`world-hd.json`) en worden omgerekend:

- wereldkaart: projectie **Equal Earth**, schaal 475,112, verschuiving [1300, 636,4]
- Europakaart: **Lambert azimutaal vlaktrouw** rond 12° O, 53° N, schaal 1459,34, verschuiving [556,4, 490,2]

Grenzen met bestaande buren worden op hun rand 'gesnapt' en overlap wordt weggeknipt, zodat er geen kieren of overlappingen
ontstaan. Het script berekent ook buren, zeeroutes (Kertsj, Cyprus–Turkije, Egeïsche eilanden), ankerpunten, oppervlakte en
de scherpe versie (`europe-hd.json`).

```bash
cd tools/kaart
npm install d3-geo@3.1.1 polygon-clipping@0.15.7 polylabel@1.1.0
mkdir -p bron && git show c3097f5:europe.json > bron/europe.json && git show c3097f5:europe-hd.json > bron/europe-hd.json
node uitbreiden.js ../../
```

Deze map hoeft niet op de webserver (`.htaccess` weigert hem).
