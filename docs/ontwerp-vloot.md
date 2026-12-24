# Ontwerp: een vloot

Status: gebouwd, stap 1 en stap 2 (`js/vloot.js`). De regels staan in het README; onderaan staat wat tijdens het bouwen anders werd.

![Schets van de Noordzee met vloten](vloot-schets.png)

## Waarom zeegebieden

Op de Europakaart zijn maar 10 zeeroutes tussen landen. Duitsland, Polen, België en Spanje hebben er geen. Een vloot die langs routes vaart, heeft voor hen geen nut. Daarom wordt de zee verdeeld in gebieden, en grenst een land aan een gebied als het er kust heeft.

Uitgeprobeerd op de echte kaart: 11 gebieden, automatisch berekend in ongeveer 0,15 seconde. 127 van de 285 provincies liggen aan zee en 27 van de 38 landen hebben kust. De andere 11 landen bouwen geen schepen.

Noordzee, Kanaal, Atlantische Oceaan, Noorse Zee, Oostzee, Botnische Golf, westelijke Middellandse Zee, Tyrreense Zee, Adriatische Zee, Egeïsche en Ionische Zee, Zwarte Zee. De Zwarte Zee staat los van de rest. De wereldkaart heeft 38 eigen gebieden, met doorgangen bij Suez en Panama.

## Drie schepen

| Schip | Prijs | Sterk tegen | Zwak tegen | Bijzonder |
|---|---|---|---|---|
| Onderzeeboot | 110 | slagschip | torpedobootjager | blokkeert ook zonder de zee te beheersen, op halve kracht |
| Torpedobootjager | 150 | onderzeeboot | slagschip | snelste schip |
| Slagschip | 340 | torpedobootjager | onderzeeboot | beschiet de kust |

Ter vergelijking: een infanteriedivisie en een eskader jagers kosten allebei 120.

- Limiet: 2 schepen plus 1 per 2 fabrieken, alleen met een eigen kustprovincie.
- Beginvloot: naar industrie en kust, zoals de luchtmacht nu.
- Schepen varen van gebied naar aangrenzend gebied (ongeveer 4 dagen) en herstellen in een gebied met eigen kust.

## Wat je eraan hebt

Een land beheerst een zeegebied als het minstens 60% van de zeemacht heeft van de landen die daar met elkaar in oorlog zijn.

1. **Landen.** Beheers jij de zee, dan daalt de straf voor gewone troepen van −40% naar −20%. Beheerst de vijand de zee, dan komen je troepen er niet over. Betwist of leeg: zoals nu.
2. **Blokkade.** Fabrieken aan een kust die de vijand beheerst, leveren tot 25% minder.
3. **Kustbeschieting.** Slagschepen geven tot +20% in gevechten om een kustprovincie.
4. **Landen op elke kust (stap 2).** Beheers je een zeegebied, dan kun je er op elke vijandelijke kust landen, ook zonder zeeroute. Zo kan Duitsland naar Noorwegen of het VK.

## Aansluiting op eerdere feedback

- **Snel zien wie waar staat.** Het paneel "Als je dit land nu aanvalt" krijgt een regel **Op zee**: wie sterker is en of landen kan. Zeegebieden kleuren groen of rood in oorlog.
- **De generaal vergeet de vloot niet.** Schepen komen in zijn bouwdoel, naast divisies, vliegtuigen en mariniers. Doel: de sterkste vijand of buur op dezelfde zee aankunnen, binnen de limiet. Bij een te dun front gaat het leger voor.
- **Inzoomen.** Van dichtbij zie je de schepen varen en havens aan de kust.

## Bediening

Zoals het leger: tik je vloot, tik een zeegebied. De generaal stuurt de vloot als hij aanstaat; jouw bevelen gaan voor. Dezelfde bediening werkt met vingers en toetsenbord.

## Computerlanden

Zij bouwen en gebruiken ook schepen, anders is de vloot een gratis voordeel voor de speler. Dit verandert de balans op elk niveau, dus dat wordt gemeten met dezelfde proefpotjes als bij de auto-bouw.

## Bewaarde spellen

Oude spellen blijven werken: iedereen begint daar zonder schepen en kan ze bouwen. Zonder schepen op zee gelden de huidige regels.

## Volgorde

1. Zeegebieden, schepen, zeeslagen, blokkade, beschieting, generaal, computerlanden en de weergave.
2. Landen op elke kust. Dit raakt routes, de generaal en de computerlanden, en komt daarom pas als stap 1 goed speelt.

Bewust niet: vliegdekschepen, brandstof, scheepsontwerpen en konvooien.

## Wat tijdens het bouwen anders werd

- De zeegebieden worden niet in het spel berekend maar vooraf, met `tools/zeegebieden.js`. Daardoor zijn er ook vaarroutes en havens.
- Schepen kunnen de haven in: veilig en sneller hersteld, maar zonder zeemacht. Zo houdt de generaal een zwakke vloot achter de hand.
- Een landing krijgt aanvoer over zee zolang je het gebied beheerst. Verlies je de zee, dan is het bruggenhoofd afgesneden.
- Over een zee die je beheerst varen troepen sneller. Anders duurde een landing op een lege kust 40 dagen.
- De generaal landt alleen bij een vijand die hij aankan, en houdt bijna de helft van het leger thuis. Zonder die twee regels verloor Zweden in proefpotjes zijn hele leger in Polen, en het VK het zijne in Duitsland.
