# Vesting Europa

Een grand-strategyspel in de browser over Europa en de wereld in 1936. Kies een land, bouw je industrie, leid je leger (of laat de generaal het doen), sluit bondgenootschappen en herschrijf de geschiedenis.

## Spelen

Geen buildstap en geen server-code: het spel is een statische website. Open het via een webadres (de kaarten worden met
`fetch()` geladen, en een los bestand via `file://` blokkeert de browser):

```bash
python3 -m http.server 8000
```

Open daarna http://localhost:8000.

## Op je eigen hosting zetten (shared hosting)

Upload de inhoud van de repo naar een map op je website (de hoofdmap of een submap, beide werken). Nodig zijn:
`index.html`, `.htaccess`, `manifest.webmanifest`, `sw.js`, `robots.txt`, de vier kaartbestanden (`*.json`) en de mappen
`css/`, `js/`, `fonts/` en `icons/`. Niet nodig: `.git`, `.github`, `tests/`, `tools/`, `README.md`.

- Geen PHP, database of Node nodig; elke host die bestanden serveert werkt.
- `.htaccess` (Apache, de meeste shared hosting) pakt de bestanden in (kaarten 4 tot 5 keer kleiner), regelt de cache en zet
  beveiligingsheaders. Ook zonder `.htaccess` werkt het spel; de beveiligingsregel (CSP) staat ook in `index.html` zelf.
- Alles staat op je eigen server: ook de lettertypes (geen verzoeken naar Google of andere diensten).
- Via https kan het spel geïnstalleerd worden als app en daarna offline gespeeld worden (service worker `sw.js`).
- Opgeslagen spellen staan in de browser van de speler (per website).

## Opbouw van de code

| Map / bestand | Inhoud |
|---|---|
| `index.html` | alleen de pagina: kop, de vaste HTML-elementen, en de stijlen en scripts in volgorde |
| `css/basis.css` · `css/eenvoudig.css` · `css/skin.css` · `css/fonts.css` | basisopmaak · eenvoudige stand · uiterlijk (tokens, militaire stijl, strategische stand) · lettertypes |
| `js/01-kaarten.js` | kaarten laden, landkleuren |
| `js/02-regels.js` | spelregels, spelstand, gevechtswaarden |
| `js/03-tijd.js` | dagelijkse tik, economie, luchtmacht, gevechten, oorlogsverloop |
| `js/04-diplomatie.js` | politiek, diplomatie, onderscheidingen |
| `js/05-ai.js` | de computerlanden en de generaal, routes |
| `js/06-vrede.js` | vrede, verdragen, kernwapen, kleine landen, speciale acties |
| `js/07-kaart.js` · `js/08-invoer.js` · `js/09-tekenen.js` | kaart opbouwen, camera · muis/aanraken/toetsen · bovenlaag tekenen, kaartmodi |
| `js/09b-objecten.js` · `img/objecten.webp` | 3D-figuren op de kaart: troepen, vliegtuigen, schepen, steden, bunkers. De modellen staan in `tools/objecten` (`node tools/objecten/maak.js` maakt het plaatje opnieuw) |
| `js/10-interface.js` · `js/11-spelschil.js` | geluid, meldingen, balk, panelen · topbalk, hoofdmenu, logboek |
| `js/12-eenvoudig.js` | de speelstijl Eenvoudig |
| `js/13-strategisch.js` | Commandant, basis: legers, vloten, vliegvelden en luchtoorlog |
| `js/13b-commandant.js` | Commandant, opdrachten: vrij, verdedigen of aanvallen per leger, voorbereiden en doorstoten, aangekondigde offensieven van de vijand |
| `js/13c-opbouw.js` | Commandant, opbouw: troepen bestellen, bouwen, onderzoek, aanvoer |
| `js/13d-scherm.js` · `js/13e-wereld.js` · `css/commandant.css` | Commandant, schermen: legerkaarten, opdrachtenbalk, Troepen, Opbouw en de kaart · Acties, Wereld en Overzicht |
| `js/14-laden.js` · `js/15-effecten.js` · `js/16-hoofdlus.js` | laden en opslaan · effecten · start en hoofdlus |

De scripts zijn gewone (geen module-)scripts die in deze volgorde laden en elkaars functies en variabelen delen.

## Opties bij een nieuw spel

- **Startjaar** (Europa): 1936, of 1939 na de Anschluss, München en de inname van Albanië (grenzen bij benadering). Een spel vanaf 1939 heeft zijn eigen records.
- **Eigen spel**: bovenop het niveau kies je jouw voordeel (geen, standaard, groot) en de tegenstand (zwakker, standaard, sterker). Met groot voordeel of zwakkere tegenstand telt je score niet voor de records.
- **Opslaan als bestand**: Menu → *Bewaar als bestand*; in het hoofdmenu *Spel laden uit bestand*. Handig voor een ander apparaat of als de browser zijn gegevens wist. Tekst uit een geladen bestand wordt opgeschoond.
- **Toetsenbord op de kaart**: pijltjes kiezen een provincie, Enter selecteert of geeft een bevel, plus en min zoomen.

## Testen

```bash
npm install
npx playwright install chromium
npm test
```

De tests (`tests/`) openen de echte pagina met CSP in Chromium: laden zonder fouten en zonder verzoeken naar andere sites,
200 dagen spelen in alle drie de speelstijlen, start in 1939, eigen spel, opslaan en laden als bestand, opschonen van geladen
tekst, foutmelding bij een ontbrekende kaart, telefoonformaat. Op GitHub draaien ze bij elke push (`.github/workflows/tests.yml`).

## Wat zit erin

- **Drie speelstijlen**: *Eenvoudig* (standaard), *Volledig* en *Strategisch*, te kiezen bij de landkeuze en in Menu → Instellingen. In de eenvoudige stand lopen leger en productie automatisch, zie je alleen de voortgang naar de overwinning, je divisies en je fabrieken, en kies je via Aanvallen, Diplomatie en Productie. Een adviesregel noemt steeds een aanbevolen zet en leidt je door je eerste spel. De volledige stand toont alles hieronder.
- **Strategisch** (zoals Hearts of Iron, maar compact; de generaal regelt alles zelf tenzij je ingrijpt):
  - *Legers met generaals*: rang, eigenschap en ervaring; per leger een houding, een front en een slagplan (pijl naar een doelprovincie).
  - *Productielijnen en uitrusting*: fabrieken op lijnen (wapens, artillerie, vrachtwagens, pantser, luchtafweer, vliegtuigen, schepen, civiel); divisies trainen 20 dagen uit de voorraad; herstel kost uitrusting.
  - *Marine*: zeegebieden, vloten met admiraals (taak Auto, Overwicht, Konvooien of Escorte); overwicht op zee maakt landingen en oversteken sterker of zwakker; onderzeeboten kosten de vijand productie.
  - *Zee en lucht op de kaart*: het water is verdeeld in zeegebieden met grenzen en namen; kaartmodus Zee kleurt ze naar overwicht (landen kan vanaf 50%); tik op zee voor het kaartje van dat gebied en stuur er een vloot heen. Kaartmodus Lucht toont waar jouw jagers sterker zijn (daar kunnen parachutisten springen); vanuit een provincie stuur je jagers, grondsteun of parachutisten.
  - *Luchtmacht*: één kaart met de eskaders en een taak (Auto, Leger of Zee).
  - *Schermen*: aparte schermen Leger, Lucht en Marine (overzicht plus de productielijnen voor dat onderdeel); bovenaan Productie een balk met de verdeling van je fabrieken.
  - *Infrastructuur*: wegen van niveau 1 tot 5 per provincie (sneller rijden, meer aanvoer); kaartmodus Infrastructuur, tik op een eigen provincie om aan te leggen; de generaal legt zelf wegen naar het front.
  - *Onderzoek*: acht richtingen met drie niveaus en twee onderzoeksplaatsen (drie vanaf 20 fabrieken); geen focusboom.
- **Vormgeving**: militair (veldgrijs en messing, stafkaart met raster, NAVO-tekens op de fiches; plaatjes kan ook in de instellingen) en compact, met een schaal die de schermhoogte volgt (telefoon tot 5K2K). Meldingen staan bovenaan, één tegelijk, en alleen wat jou direct raakt; de rest staat in het logboek. Beslissingen verschijnen ook bovenaan: dringende (overgave, eigen capitulatie, kernaanval) open en met pauze, voorstellen als één regel die je openklapt en die na 14 dagen vervalt.
- **Twee kaarten**: Europa (324 provincies, 41 landen, met West-Rusland tot de Wolga, Turkije en Cyprus; de Krim hoort bij Oekraïne) en de wereld (1576 provincies, 175 landen). Elk land heeft een kleur die duidelijk verschilt van zijn buren; rivieren, steden, terrein en **oversteekplaatsen** (zeeroutes met ankers en veertekens) staan op de kaart.
- **Kaartmodi** (toetsen 5–9): politiek, terrein, aanvoer, diplomatie, industrie. Minimap rechtsonder.
- **Leger**: divisies uit bataljons (eigen ontwerpen), frontbreedte, aanvoer, ingraven, bunkers, luchtmacht met missiezones, parachutisten en mariniers.
- **Generaal** (auto-generaal): voert het leger voor je. Hij trekt troepen samen voor een aanval, bewaakt de hoofdstad, breekt uit een omsingeling, belegert vestingen, stuurt niet meer troepen dan de vijand waard is en vecht ook vanuit het land van bondgenoten. Met *Positie* houd je divisies buiten zijn bereik.
- **Diplomatie**: relaties, niet-aanvalsverdrag, doorgangsrecht, bondgenootschap (meevechten, te wapen roepen), lend-lease, fabrieken schenken, divisies uitlenen of schenken.
- **Oorlog en vrede**: oorlogsdoelen, agressie en coalities, oorlogssteun, overgave, vredesconferentie en onderhandelde vrede. Elke vrede toont vooraf wat jij krijgt en wat de ander houdt, ook op de kaart. Sancties: industrie ontmantelen, herstelbetalingen, ontwapening, gedemilitariseerde grens, niet-aanvalsgarantie, bevriend bewind, vazalstaat.
- **Kernwapen**: atoomproject (vanaf 12 fabrieken), kernbom en kernaanval per bommenwerper, met besmetting en een wereldwijde schrikreactie. Grote AI-landen kunnen het laat in het spel ook, met waarschuwing vooraf.
- **Kleine landen**: een bonus die slinkt naarmate je groeit (productie, legerlimiet, reservisten, verdediging op eigen grond, snellere integratie), plus een kansinschatting per land in het keuzescherm.
- **Interface**: topbalk met je grondstoffen en de tijdbediening, panelen voor productie, acties, diplomatie en overzicht, logboek van alle gebeurtenissen, legerpaneel, hoofdmenu met records en de uitdaging van vandaag.

## Sneltoetsen

| Toets | Wat |
|---|---|
| Spatie | Pauze / doorgaan |
| 1–4, + / − | Snelheid |
| P / A / D / O / L | Productie, Acties, Diplomatie, Overzicht, Logboek |
| 5–9 | Kaartmodus |
| Tab | Volgend gevecht of frontstuk |
| Home | Naar je eigen land |
| Shift+1…9 / Alt+1…9 | Legergroep opslaan / selecteren |
| H / F / G | Selectie: halt, naar het front, terug naar de generaal |
| Esc | Annuleren, sluiten, deselecteren |
| ? | Alle sneltoetsen |

## Bestanden

| Bestand | Inhoud |
|---|---|
| `index.html` | Het volledige spel (HTML, CSS en JavaScript) |
| `europe.json` / `europe-hd.json` | Kaartdata Europa (standaard / hoge resolutie) |
| `world.json` / `world-hd.json` | Kaartdata wereld (standaard / hoge resolutie) |

Voortgang en instellingen worden lokaal in de browser opgeslagen (`localStorage`).
