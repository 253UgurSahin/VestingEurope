# Vesting Europa

Een grand-strategyspel in de browser over Europa en de wereld in 1936. Kies een land, bouw je industrie, leid je leger (of laat de generaal het doen), sluit bondgenootschappen en herschrijf de geschiedenis.

## Spelen

Het spel is een statische website zonder buildstap. Open het via een webadres (de kaarten worden met `fetch()` geladen, en
een los bestand via `file://` blokkeert de browser):

```bash
npm start
```

Open daarna http://localhost:8000. Er hoeft niets geïnstalleerd te worden, alleen Node is nodig. Dit servertje doet ook
**samen spelen** op je eigen netwerk: het toont het adres dat de anderen openen. Alleen spelen kan met elke andere
webserver, bijvoorbeeld `python3 -m http.server 8000`.

## Op je eigen hosting zetten (shared hosting)

Upload de inhoud van de repo naar een map op je website (de hoofdmap of een submap, beide werken). Nodig zijn:
`index.html`, `.htaccess`, `manifest.webmanifest`, `sw.js`, `robots.txt`, de kaartbestanden (`*.json`) en de mappen
`css/`, `js/`, `fonts/`, `icons/`, `img/` en `online/`. Niet nodig: `.git`, `.github`, `tests/`, `tools/`, `README.md`, `package.json`.

- Alleen spelen werkt op elke host die bestanden serveert. **Samen spelen** vraagt PHP 7.4 of nieuwer (dat heeft bijna elke
  shared hosting) en verder niets: geen database, geen instellingen. Zonder PHP zegt het spel dat online hier niet kan.
- `.htaccess` (Apache, de meeste shared hosting) pakt de bestanden in (kaarten 4 tot 5 keer kleiner), regelt de cache en zet
  beveiligingsheaders. Ook zonder `.htaccess` werkt het spel; de beveiligingsregel (CSP) staat ook in `index.html` zelf.
- Alles staat op je eigen server: ook de lettertypes (geen verzoeken naar Google of andere diensten).
- Via https kan het spel geïnstalleerd worden als app en daarna offline gespeeld worden (service worker `sw.js`).
- Opgeslagen spellen staan in de browser van de speler (per website).
- Nieuwe versie uploaden: gewoon de bestanden overschrijven, spelers krijgen ze bij het volgende bezoek. Komen er bestanden bij, zet ze dan in de lijst in `sw.js` en verhoog daar `VERSIE`.

### Hoe samen spelen werkt

Het spel draait bij wie de kamer opent (de gastheer). De anderen, tot drie, doen mee met een code van zes tekens of een link,
sturen bevelen en krijgen steeds alleen door wat er veranderd is. `online/relay.php` geeft alleen berichten door: het bewaart ze
in de tijdelijke map van de server en ruimt een kamer op na drie uur stilte (een kwartier als er nooit iemand bij kwam). Er zijn
geen accounts en er wordt niets van spelers bewaard, behalve de naam die ze zelf invullen. De gastheer controleert elk bevel van
een gast en kan iemand wegsturen; de kamer krijgt dan een nieuwe code. De grenzen (100 kamers tegelijk, vier spelers per kamer,
hoeveel er mag blijven liggen) staan bovenin `online/relay.php`.

## Opbouw van de code

| Map / bestand | Inhoud |
|---|---|
| `index.html` | alleen de pagina: kop, de vaste HTML-elementen, en de stijlen en scripts in volgorde |
| `css/basis.css` · `css/skin.css` · `css/commandant.css` · `css/online.css` · `css/fonts.css` · `css/stijl.css` | basisopmaak · onderdelen · schermen en legerkaarten · samen spelen · lettertypes · de look die bij de kaart hoort (komt als laatste: kleuren en maten pas je hier aan) |
| `js/01-kaarten.js` | kaarten laden, landkleuren |
| `js/02-regels.js` | spelregels, spelstand, gevechtswaarden |
| `js/03-tijd.js` | dagelijkse tik, economie, luchtmacht, gevechten, oorlogsverloop |
| `js/04-diplomatie.js` | politiek, diplomatie, onderscheidingen |
| `js/05-ai.js` | de computerlanden en de generaal: legers sturen, produceren, routes |
| `js/05b-strategie.js` | waarvoor de computerlanden vechten: hun karakter, oorlogsplannen met een maand aanloop, coalities tegen wie te groot wordt, wanneer fabrieken en wanneer soldaten. Ook: wie er meedoet als jij een land aanvalt |
| `js/05c-gebeurtenis.js` | hoeveel landen jou tegelijk mogen aanvallen, hersteltijd na een oorlog, en gebeurtenissen met een keuze |
| `js/06-vrede.js` | vrede, verdragen, kernwapen, kleine landen, speciale acties |
| `js/07-kaart.js` · `js/08-invoer.js` · `js/09-tekenen.js` | kaart opbouwen, camera · muis/aanraken/toetsen · bovenlaag tekenen, kaartmodi |
| `js/07b-landschap.js` | het landschap als je inzoomt: akkers, bos, heuvels, bergen, woestijn en sneeuw, getekend met de grafische kaart (WebGL 2) in tegels die bewaard blijven, met daaroverheen de landskleuren. Kan of haalt een apparaat dit niet, dan blijft de effen kaart |
| `js/09b-objecten.js` · `img/objecten.webp` | 3D-figuren: steden, bunkers en havens op de kaart, troepen op de knoppen, en de plaatjes met aantallen. De modellen staan in `tools/objecten` (`node tools/objecten/maak.js` maakt het plaatje opnieuw) |
| `js/09c-beweging.js` · `img/beweging.webp` · `img/vloot.webp` | figuren in beweging: waar elk leger, schip en vliegtuig is en welke kant het op gaat. Met plaatjes voor apparaten zonder 3D-laag (`node tools/objecten/maakbeweging.js` maakt ze opnieuw) |
| `js/09d-figuren.js` · `js/09e-houding.js` · `img/figuren.json` | dezelfde figuren in echt 3D met de grafische kaart (WebGL 2): torens die richten, terugslag, vering, schaduw en licht van explosies · de houdingen van de soldaten: lopen, rennen, knielen, liggen, vallen. `node tools/objecten/maak3d.js` maakt de modellen opnieuw. Kan of haalt een apparaat dit niet, dan komen vanzelf de plaatjes |
| `js/15a-strijd.js` · `img/vuur.webp` · `img/atoom.webp` | gevechten in beeld: schoten, inslagen, explosies, rook en brand. De explosies komen uit een echte stromingssimulatie (`tools/objecten/rookkamer.c`, een C-compiler nodig): `node tools/objecten/maakvuur.js` maakt ze opnieuw, `maakatoom.js` de paddenstoelwolk |
| `js/10-interface.js` · `js/11-spelschil.js` | geluid, meldingen, balk, panelen · topbalk, hoofdmenu, logboek |
| `js/13-strategisch.js` | de marine · legers, vliegvelden en luchtoorlog |
| `js/13b-commandant.js` | opdrachten per leger: generaal, zelf, verdedigen of aanvallen, voorbereiden en doorstoten, aangekondigde offensieven van de vijand |
| `js/13c-opbouw.js` | opbouw: troepen bestellen, bouwen, onderzoek, aanvoer |
| `js/13d-scherm.js` · `js/13e-wereld.js` | schermen: legerkaarten, bevelen, Generaal, Troepen, Opbouw en de kaart · Acties, Diplomatie en Overzicht |
| `js/14-laden.js` · `js/15-effecten.js` · `js/16-hoofdlus.js` | laden en opslaan · effecten · start en hoofdlus |
| `js/15b-online.js` · `js/klok.js` | samen spelen: kamer, verschillen sturen, bevelen van gasten controleren · klok die doorloopt als het tabblad van de gastheer op de achtergrond staat |
| `online/relay.php` · `tools/server.js` | doorgeefluik voor samen spelen: op je hosting (PHP) · thuis en in de tests (Node, serveert ook het spel) |

De scripts zijn gewone (geen module-)scripts die in deze volgorde laden en elkaars functies en variabelen delen.

## Opties bij een nieuw spel

- **Startjaar** (Europa): 1936, of 1939 na de Anschluss, München en de inname van Albanië (grenzen bij benadering). Een spel vanaf 1939 heeft zijn eigen records.
- **Makkelijk is echt makkelijk**: de computerlanden zijn zwakker, vormen zelden een coalitie en vallen je minder snel aan. Zijn je vijanden samen toch sterker dan jij, of raak je eigen land kwijt, dan krijg je hooguit eens in de 45 dagen gratis reservisten. Je wint met 30% van Europa. De andere niveaus hebben dit vangnet niet.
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
200 dagen spelen, de vloot, start in 1939, eigen spel, opslaan en laden als bestand, opschonen van geladen tekst en
beschadigde spellen, foutmelding bij een ontbrekende kaart, telefoonformaat, de besturing, de opdrachten en de aanvalskans,
legers die op de kaart rijden en vechten (en rustig blijven als dat hoort), de kaartbestanden zelf (sluit alles aan, klopt elke
naam en buur), oude spellen die naar de fijnere kaart verhuizen, de coalities en oorlogsplannen van de computerlanden, en
samen spelen met meerdere browsers via beide
doorgeefluiken, ook als de verbinding wegvalt (het PHP-deel wordt overgeslagen als PHP ontbreekt). Op GitHub draaien ze bij
elke push (`.github/workflows/tests.yml`).

## Wat zit erin

- **Besturing met één regel**: tik je troepen aan en tik waar ze heen moeten. Eigen land = erheen, vijand = aanvallen. Wie jij stuurt blijft daar staan. Eén tik kiest een groep, nog een tik het hele leger; losse divisies kies je in de balk onderin, en met *Kies* trek je een rechthoek om je figuren. Met de muis kun je een figuur ook oppakken en op zijn doel loslaten; de tekst bij de muis zegt vooraf wat een klik doet.
- **De knop Generaal** zegt altijd *aan*, *deels* of *uit*. Je kiest zelf wat hij doet: troepen besturen, troepen maken, bouwen, onderzoek, vloot, luchtmacht en speciale acties, en dat ook per leger. Een nieuw spel begint met de vraag wie je leger bestuurt.
- **Legers en plannen**:
  - *Eén opdracht per leger*: **Generaal** (hij beslist), **Zelf** (het leger wacht op jouw bevel), **Verdedig** (+25% verdediging en sneller ingraven) of **Aanval** (kies een doel op de kaart: het leger verzamelt, bereidt zich voor en stoot door, tot +40%). De kans die erbij staat is gemeten en klopt. *Blitz* kost 25 bevelpunten en maakt een aanval sneller, sterker en langer.
  - *Hoe hoger het niveau, hoe meer jouw plannen tellen*: op Makkelijk en Normaal doet de generaal bijna alles, op Moeilijk pakt hij alleen nog makkelijke prooien en op Zwaar houdt hij alleen stand.
  - *Vijandelijke offensieven* worden aangekondigd met een pijl op de kaart en een aftelling. Stuur een leger, bouw een bunker of schiet een raket; loopt het offensief vast, dan is de vijand twee weken kwetsbaar voor een tegenaanval.
  - *Troepen*: tik op een figuur en die komt in de rij, voor het leger dat je kiest; per 1, 5 of 20. Dezelfde bestellingen staan samen op één tegel, en de knoppen verspringen niet. *Opbouw*: verdeel je productie over troepen, bouwen en onderzoek. De generaal vult lege rijen aan; dat kun je per onderdeel uitzetten.
  - *Vloot en luchtmacht*: elk een kaart met een taak in gewone woorden. Landen over zee kan vanaf 50% overwicht.
  - *Eerste stappen*: een nieuw spel staat op pauze en leert je de besturing door het te doen.
- **Samen spelen**: met maximaal vier spelers hetzelfde land leiden. Verdeel de legers, stuur korte seinen, en ga verder waar je was als de verbinding wegvalt.
- **Vormgeving**: panelen in de kleur van de zee met de zwarte kustlijn van de kaart, goud voor kiezen, groen voor de generaal en rood voor oorlog; elke knop heeft een woord. Compact, met een schaal die de schermhoogte volgt (telefoon tot 5K2K). Meldingen staan bovenaan, één tegelijk, en alleen wat jou direct raakt; de rest staat in het logboek. Beslissingen verschijnen ook bovenaan: dringende (overgave, eigen capitulatie, kernaanval) open en met pauze, voorstellen als één regel die je openklapt en die na 14 dagen vervalt.
- **Echt landschap**: zoom je in, dan verandert de effen kaart in land met akkers, bossen, heuvels, besneeuwde bergen en woestijn. Van wie het is zie je aan een lichte zweem en een gekleurde rand langs de grens; de vijand heeft een rode rand. Bergen, heuvels, moeras en woestijn liggen waar het spel er ook mee rekent, bossen en akkers zijn verzonnen. Uit te zetten met *Landschap*.
- **Kaart die leeft**: elk leger is een groepje figuren met een uniform in de kleur van zijn land. Ze gaan naast een stad staan en niet ervoor, en niet in elkaar. Erbij staat een plaatje dat zegt hoeveel divisies erin zitten. Legers rijden, varen en vliegen echt, en wie vecht staat in linie te schieten: met inslagen, explosies, rook en wrakken. Dorpen, vrachtwagens en soldaten zie je pas als je echt inzoomt; daarboven blijft de kaart rustig, met alleen plaatjes. Hoe verder uitgezoomd, hoe meer legers samen één plaatje worden. Uit te zetten met *Effecten* (de figuren staan dan stil) of *3D-figuren* (gewone fiches).
- **Twee kaarten**: Europa (1010 provincies, 41 landen, met West-Rusland tot de Wolga, Turkije en Cyprus; de Krim hoort bij Oekraïne) en de wereld (2436 provincies, 175 landen). Een stad telt drie keer zo zwaar als platteland en een hoofdstad vijf keer: voor de overgave van een land, de bevolking, de fabrieken en de vredesconferentie. Elk land heeft een kleur die duidelijk verschilt van zijn buren; rivieren, steden, terrein en **oversteekplaatsen** (een stippellijn over zee, een streepje bij een smalle zeestraat) staan op de kaart.
- **Kaartmodi** (toetsen 5–9): gewoon, terrein, aanvoer, verdragen, industrie; daarnaast zee, lucht en infrastructuur. Eén knop *Kaart* met een lijst, zoomknoppen en een minimap rechtsonder.
- **Leger**: divisies uit bataljons, frontbreedte, aanvoer, ingraven, bunkers, luchtmacht met missiezones, parachutisten en mariniers.
- **Vloot**: je schepen varen zichtbaar op zee en vechten om de zeeën (Noordzee, Het Kanaal, Oostzee…). Landen over zee kan alleen waar jouw kant minstens de helft van de zee beheerst, en dat geldt ook voor de vijand. Onderzeeboten vallen de handel aan, torpedobootjagers beschermen die. De admiraal kiest zelf waar hij vaart. Je kunt een vloot ook zelf sturen: tik hem aan en tik op een zee.
- **Generaal** (auto-generaal): voert het leger voor je. Hij trekt troepen samen voor een aanval, bewaakt de hoofdstad, breekt uit een omsingeling, belegert vestingen, stuurt niet meer troepen dan de vijand waard is en vecht ook vanuit het land van bondgenoten. Divisies die jij ergens neerzet laat hij staan, tot je ze teruggeeft. Zijn productie verdeelt hij over het leger, de luchtmacht en de vloot: ook in vrede en voordat het leger vol is, met extra aandacht voor schepen zodra je een vijand of doelwit met een vloot hebt.
- **Tegenstanders met een plan**: elk land heeft per spel een karakter (aanvaller, verdediger of sluw). Het kiest een buur, trekt een maand lang zijn leger samen en valt aan als de kansen dan goed zijn. Wie te hard groeit, jij of een ander, krijgt een **coalitie** tegen zich: val je één lid aan, dan helpen de anderen, en worden ze sterk genoeg, dan slaan ze op dezelfde dag toe. Dat staat dertig dagen van tevoren in beeld. Een verdrag met een lid haalt het eruit.
- **Gebeurtenissen**: elke paar weken een beslissing met twee of drie keuzes: schoten aan de grens, vluchtelingen, een staking, grensland te koop, een oorlog tussen twee andere landen. Op elke knop staat wat hij doet. Antwoord je niet, dan geldt na 14 dagen de laatste keuze.
- **Te herstellen tegenslag**: hoeveel landen jou tegelijk aanvallen heeft een grens (op Normaal twee, op Zwaar vier), en na een oorlog is er rust (Normaal 75 dagen) tot je zelf weer aanvalt. Af en toe bereidt een buur een oorlog voor: je ziet het een maand van tevoren en kunt praten, je grens versterken of sterk genoeg worden. Met *Vraag vrede* in Diplomatie vraag je al je vijanden tegelijk om te stoppen.
- **Vóór een aanval zie je wie er meedoet**: tik op een land en je ziet wie het helpt, welke buren boos worden, wie er al tegen vecht, wie jouw bondgenoten zijn en hoe sterk zij samen zijn te land, in de lucht en op zee. Op de kaart zijn helpers rood, boze buren oranje en jouw kant groen; de rest wordt donker.
- **Diplomatie**: bij elk land staat in gewone woorden met wie het een verdrag heeft, en de kaart kleurt mee met het land dat je kiest. Relaties, niet-aanvalsverdrag, doorgangsrecht, bondgenootschap (meevechten, te wapen roepen), lend-lease, fabrieken schenken, divisies uitlenen of schenken.
- **Oorlog en vrede**: oorlogsdoelen, agressie en coalities, oorlogssteun, overgave, vredesconferentie en onderhandelde vrede. Elke vrede toont vooraf wat jij krijgt en wat de ander houdt, ook op de kaart. Sancties: industrie ontmantelen, herstelbetalingen, ontwapening, gedemilitariseerde grens, niet-aanvalsgarantie, bevriend bewind, vazalstaat.
- **Kernwapen**: atoomproject (vanaf 12 fabrieken), kernbom en kernaanval per bommenwerper, met besmetting en een wereldwijde schrikreactie. Grote AI-landen kunnen het laat in het spel ook, met waarschuwing vooraf.
- **Kleine landen**: een bonus die slinkt naarmate je groeit (productie, legerlimiet, reservisten, verdediging op eigen grond, snellere integratie), plus een kansinschatting per land in het keuzescherm.
- **Interface**: topbalk met je grondstoffen en de tijdbediening, panelen voor productie, acties, diplomatie en overzicht, logboek van alle gebeurtenissen, legerpaneel, hoofdmenu met records en de uitdaging van vandaag.

## Sneltoetsen

| Toets | Wat |
|---|---|
| Spatie | Pauze / doorgaan |
| 1–4, + / − | Snelheid |
| G / P / B / A / D / O / L | Generaal, Troepen, Opbouw, Acties, Diplomatie, Overzicht, Logboek |
| 5–9 | Kaartmodus |
| N | Volgend gevecht of frontstuk (Tab loopt langs de knoppen) |
| Home | Naar je eigen land |
| Esc | Annuleren, sluiten, deselecteren |
| ? | Alle sneltoetsen |

Klik op troepen: die groep; nog een keer: het hele leger. Shift+klik voegt een groep toe, Shift+slepen trekt een rechthoek.

Shift+1…9 kiest een leger (het cijfer op de legerkaart); daarna T (aanval, kies het doel), Enter (nu beginnen), F (verdedigen), G (generaal),
H (stop) en C (toon op de kaart).

## Kaartbestanden

| Bestand | Inhoud |
|---|---|
| `europe.json` / `europe-hd.json` | Kaartdata Europa (standaard / hoge resolutie) |
| `world.json` / `world-hd.json` | Kaartdata wereld (standaard / hoge resolutie) |
| `europe-oud.json` / `world-oud.json` | Tabel van de oude provincies (324 en 1576) naar de nieuwe: daarmee verhuist een oud opgeslagen spel vanzelf mee |

De indeling in provincies staat als leesbare tabel in `tools/kaart/streken-europa.txt` en `streken-wereld.txt`; de programma's daar maken er de kaart van (zie `tools/kaart/LEESMIJ.md`).
Streekgrenzen, rivieren en reliëf: [Natural Earth](https://www.naturalearthdata.com) en NOAA ETOPO1 (publiek domein). Plaats van steden: [GeoNames](https://www.geonames.org) (CC BY 4.0).

Voortgang en instellingen worden lokaal in de browser opgeslagen (`localStorage`).
