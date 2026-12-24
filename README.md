# Iron Meridian

A grand strategy game in the browser, set in Europe and the world of 1936. Pick a country, build your industry, lead your army (or let the general do it), sign alliances and rewrite history.

## Playing

The game is a static website without a build step. Open it through a web address (the maps are loaded with `fetch()`, which
browsers block for a file opened with `file://`):

```bash
npm start
```

Then open http://localhost:8000. Nothing to install, only Node is needed. This small server also handles **playing together**
on your own network: it prints the address the others open. Playing alone works with any other web server, for example
`python3 -m http.server 8000`.

## Putting it on your own hosting (shared hosting)

Upload the contents of the repository to a folder of your website (the root or a subfolder, both work). Needed:
`index.html`, `.htaccess`, `manifest.webmanifest`, `sw.js`, `robots.txt`, the map files (`*.json`) and the folders
`css/`, `js/`, `fonts/`, `icons/`, `img/` and `online/`. Not needed: `.git`, `.github`, `tests/`, `tools/`, `README.md`, `package.json`.

- Playing alone works on any host that serves files. **Playing together** needs PHP 7.4 or newer (nearly every shared host has
  it) and nothing else: no database, no settings. Without PHP the game says that online play is not possible here.
- `.htaccess` (Apache, most shared hosts) compresses the files (maps become 4 to 5 times smaller), controls caching and sets
  security headers. The game also works without `.htaccess`; the content security policy is in `index.html` as well.
- Everything is on your own server, fonts included (no requests to Google or other services).
- Over https the game can be installed as an app and then played offline (service worker `sw.js`).
- Saved games are kept in the player's browser (per website).
- Uploading a new version: overwrite the files, players get them on their next visit. If files are added, put them in the list in `sw.js` and raise `VERSIE` there.

### How playing together works

The game runs at whoever opens the room (the host). The others, up to three, join with a six-character code or a link, send
orders and only receive what changed. `online/relay.php` just passes messages on: it keeps them in the server's temporary folder
and clears a room after three hours of silence (a quarter of an hour if nobody ever joined). There are no accounts and nothing
about players is kept, except the name they enter themselves. The host checks every order from a guest and can remove someone; the
room then gets a new code. The limits (100 rooms at a time, four players per room, how much may be queued) are at the top of
`online/relay.php`.

## How the code is organised

Comments and internal names in the code are Dutch; everything a player sees is English.

| Folder / file | Contents |
|---|---|
| `index.html` | only the page: head, the fixed HTML elements, and the styles and scripts in order |
| `css/basis.css` · `css/skin.css` · `css/commandant.css` · `css/online.css` · `css/fonts.css` · `css/stijl.css` | base layout · components · screens and army cards · playing together · fonts · the look that matches the map (loaded last: change colours and sizes here) |
| `js/01-kaarten.js` | loading maps, country colours |
| `js/02-regels.js` | rules, game state, combat values |
| `js/03-tijd.js` | daily tick, economy, air force, combat, course of a war |
| `js/04-diplomatie.js` | politics, diplomacy, medals |
| `js/05-ai.js` | the computer countries and the general: moving armies, production, routes |
| `js/05b-strategie.js` | what the computer countries fight for: their character, war plans with a month of preparation, coalitions against whoever grows too large, when to build factories and when soldiers. Also: who joins in if you attack a country |
| `js/05c-druk.js` | how many countries may attack you at once, and the time to recover after a war |
| `js/05d-overzee.js` | war overseas: extra sea routes to islands that no ordinary crossing reaches, and the general's landings there |
| `js/06-vrede.js` | peace, treaties, nuclear weapons, small countries, special actions |
| `js/07-kaart.js` · `js/08-invoer.js` · `js/09-tekenen.js` | building the map, camera · mouse/touch/keys · drawing the overlay, map modes |
| `js/07b-landschap.js` | the landscape when you zoom in: fields, woods, hills, mountains, desert and snow, drawn with the graphics card (WebGL 2) in cached tiles, with the country colours on top. If a device can't do this or is too slow, the flat map stays |
| `js/09b-objecten.js` · `img/objecten.webp` | 3D figures: cities, bunkers and ports on the map, troops on the buttons, and the counters. The models are in `tools/objecten` (`node tools/objecten/maak.js` makes the image again) |
| `js/09c-beweging.js` · `img/beweging.webp` · `img/vloot.webp` | figures in motion: where every army, ship and aircraft is and which way it is going. With images for devices without the 3D layer (`node tools/objecten/maakbeweging.js` makes them again) |
| `js/09d-figuren.js` · `js/09e-houding.js` · `img/figuren.json` | the same figures in real 3D (WebGL 2): turrets that aim, recoil, suspension, shadows and light from explosions · the soldiers' poses. `node tools/objecten/maak3d.js` makes the models again. If a device can't do this or is too slow, the images take over |
| `js/15a-strijd.js` · `img/vuur.webp` · `img/atoom.webp` | battles on screen: shots, impacts, explosions, smoke and fire. The explosions come from a real fluid simulation (`tools/objecten/rookkamer.c`, needs a C compiler): `node tools/objecten/maakvuur.js` makes them again, `maakatoom.js` the mushroom cloud |
| `js/10-interface.js` · `js/11-spelschil.js` | sound, messages, bar, panels · top bar, main menu, log |
| `js/13-strategisch.js` | the navy · armies, airfields and air war |
| `js/13b-commandant.js` | orders per army: general, manual, defend or attack, preparing and breaking through, dividing divisions over armies, announced enemy offensives |
| `js/13c-opbouw.js` | build-up: ordering troops, what the general makes and builds, research, supply |
| `js/13d-scherm.js` · `js/13e-wereld.js` · `js/13f-diplomatie.js` | screens: army cards, orders, General, Troops, Build and the map · Actions and Overview · Diplomacy |
| `js/14-laden.js` · `js/15-effecten.js` · `js/16-hoofdlus.js` | loading and saving · effects · start and main loop |
| `js/15b-online.js` · `js/klok.js` | playing together: room, sending changes, checking guests' orders · clock that keeps running when the host's tab is in the background |
| `online/relay.php` · `tools/server.js` | relay for playing together: on your hosting (PHP) · at home and in the tests (Node, serves the game too) |

The scripts are ordinary (non-module) scripts that load in this order and share each other's functions and variables.

## Options for a new game

- **Start year** (Europe): 1936, or 1939 after the Anschluss, Munich and the occupation of Albania (borders are approximate). A game from 1939 has its own records.
- **Easy really is easy**: the computer countries are weaker, rarely form a coalition and attack you less quickly. If your enemies together are still stronger than you, or you lose part of your own country, you get free reservists at most once every 45 days. You win with 30% of Europe. The other levels don't have this safety net.
- **Custom game**: on top of the level you choose your advantage (none, standard, large) and the opposition (weaker, standard, stronger). With a large advantage or weaker opposition your score doesn't count for the records.
- **Save as a file**: from the menu you can save a game as a file, and load it again from the main menu. Handy for another device or if the browser clears its data. Text from a loaded file is sanitised.
- **Old saves**: games from the time when this was called Vesting Europa still load. Names are translated and the old Dutch log is cleared.
- **Keyboard on the map**: arrow keys choose a province, Enter selects or gives an order, plus and minus zoom.

## Testing

```bash
npm install
npx playwright install chromium
npm test
```

The tests (`tests/`) open the real page with its CSP in Chromium: loading without errors and without requests to other sites,
playing 200 days, the fleet, landings on islands, what the general makes, diplomacy, the 1939 start, custom games, saving and
loading as a file, sanitising loaded text and damaged games, the message for a missing map, phone size, the controls, the orders
and the attack odds, armies that move and fight on the map (and stay calm when they should), the map files themselves (does
everything connect, is every name and neighbour right), old games moving to the finer map, the coalitions and war plans of the
computer countries, and playing together with several browsers through both relays, also when the connection drops (the PHP part
is skipped if PHP is missing). On GitHub they run on every push (`.github/workflows/tests.yml`).

## What's in it

- **Controls with one rule**: tap your troops and tap where they should go. Own land = go there, enemy = attack. Troops you send stay there. One tap picks a group, another tap the whole army; pick single divisions in the bar at the bottom, or draw a box around your figures. With the mouse you can also pick up a figure and drop it on its target; the text at the cursor says beforehand what a click does.
- **The General button** always says *on*, *partly* or *off*. You choose what the general does: command troops, make troops, build, research, fleet, air force and special actions, and also per army. A new game starts by asking who commands your army.
- **The general**: masses troops for an attack, guards the capital, breaks out of an encirclement, besieges fortresses, sends no more troops than the enemy is worth and also fights from allied territory.
  - *Armies*: divisions are divided over armies of about 26, each with a good mix; small remnants are merged. Armies you made or gave an order are left alone.
  - *Overseas*: against a weaker country across the sea the general puts together a landing force, also on the other side of the world. If many divisions stand idle behind a front, a second front is opened on a weakly guarded coast.
  - *Production*: infantry, artillery, tanks, motorised divisions, anti-aircraft, marines, paratroopers, fighters, close support, bombers, every kind of ship including battleships, and rockets, in a mix that fits your industry and your enemies. Once the army is full, ordinary infantry is replaced by better divisions.
  - *Buildings*: factories and roads, bunkers and radar where there is danger, and an airfield once the air force is full.
- **Armies and plans**:
  - *One order per army*: the general decides, the army waits for you, **Defend** (+25% defence and faster digging in) or **Attack** (choose a target on the map: the army gathers, prepares and breaks through, up to +40%). The odds shown are measured and correct. *Blitz* costs 25 command points and makes an attack faster, stronger and longer.
  - *The higher the level, the more your own plans matter*: on Easy and Normal the general does nearly everything, on Hard only easy prey is taken and on Brutal the general only holds the line.
  - *Enemy offensives* are announced with an arrow on the map and a countdown. Send an army, build a bunker or fire a rocket; if the offensive gets stuck, the enemy is vulnerable to a counter-attack for two weeks.
  - *Troops*: tap a figure and it joins the queue, for the army you choose; by 1, 5 or 20. Identical orders share one tile, and the buttons don't jump.
  - *First steps*: a new game starts paused and teaches you the controls by doing.
- **Diplomacy**: one screen, from top to bottom: offers for you, your wars, what countries say yes to right now, your treaties, and all countries with a search box. Set a goal for a country (pact, military access or alliance) and your envoys work on it until it signs. Offers never pop up: they wait here for thirty days, with a number on the button.
- **No interruptions**: messages are at the top, one at a time, and only what directly affects you; the rest is in the log. Only something that can't wait (a surrender, your own capitulation, a nuclear strike) opens and pauses the game. There are no random event cards.
- **Before an attack you see who joins in**: tap a country and you see who helps it, which neighbours get angry, who is already fighting it, who your allies are and how strong they are together on land, in the air and at sea.
- **Opponents with a plan**: every country has a character per game (attacker, defender or cunning). It picks a neighbour, gathers its army for a month and attacks if the odds are good by then. Whoever grows too fast, you or another, gets a **coalition** against them, announced thirty days ahead. A treaty with a member takes it out.
- **Setbacks you can recover from**: there is a limit to how many countries attack you at once (two on Normal, four on Brutal), and after a war there is calm (75 days on Normal) until you attack again.
- **Fleet**: your ships visibly sail the seas and fight for them. Landing is only possible where your side controls at least half of the sea, and that applies to the enemy too; against a much weaker country your superiority at sea and in the air helps. Submarines attack trade, destroyers protect it. The admiral chooses where to sail, or you send a fleet yourself.
- **War and peace**: war goals, aggression, war support, surrender, peace conference and negotiated peace. Every peace shows beforehand what you get and what the other keeps, also on the map. Sanctions: dismantling industry, reparations, disarmament, demilitarised border, non-aggression guarantee, friendly government, vassal state.
- **Nuclear weapons**: nuclear project (from 12 factories), bomb and strike by bomber, with contamination and a worldwide shock. Large computer countries can do it late in the game too, with a warning beforehand.
- **Small countries**: a bonus that shrinks as you grow, plus an estimate of your chances per country on the selection screen.
- **Real landscape**: zoom in and the flat map turns into land with fields, woods, hills, snowy mountains and desert. Mountains, hills, marsh and desert are where the game counts with them; woods and fields are made up.
- **A living map**: every army is a small group of figures in a uniform of its country's colour. Armies really drive, sail and fly, and whoever fights stands in line firing. Villages, trucks and soldiers only appear when you really zoom in; above that the map stays calm, with counters only.
- **Two maps**: Europe (1010 provinces, 41 countries, with western Russia up to the Volga, Turkey and Cyprus) and the world (2436 provinces, 175 countries). A city counts three times as much as countryside and a capital five times.
- **Playing together**: lead the same country with up to four players. Divide the armies, send short signals, and carry on where you were if the connection drops.

## Shortcuts

| Key | What |
|---|---|
| Space | Pause / resume |
| 1–4, + / − | Speed |
| G / P / B / A / D / O / L | General, Troops, Build, Actions, Diplomacy, Overview, Log |
| 5–9 | Map mode |
| N | Next battle or stretch of front (Tab walks through the buttons) |
| Home | To your own country |
| Esc | Cancel, close, deselect |
| ? | All shortcuts |

Click on troops: that group; once more: the whole army. Shift+click adds a group, Shift+drag draws a box.

Shift+1…9 chooses an army (the number on the army card); then T (attack, choose the target), Enter (start now), F (defend), G (general),
H (stop) and C (show on the map).

## Map files

| File | Contents |
|---|---|
| `europe.json` / `europe-hd.json` | Map data for Europe (standard / high resolution) |
| `world.json` / `world-hd.json` | Map data for the world (standard / high resolution) |
| `europe-oud.json` / `world-oud.json` | Table from the old provinces (324 and 1576) to the new ones: with it an old saved game moves along by itself |

The division into provinces is a readable table in `tools/kaart/streken-europa.txt` and `streken-wereld.txt`; the programs there turn it into the map (see `tools/kaart/LEESMIJ.md`), and `tools/kaart/engels.js` gives the places their English names.
Region borders, rivers and relief: [Natural Earth](https://www.naturalearthdata.com) and NOAA ETOPO1 (public domain). Locations of cities: [GeoNames](https://www.geonames.org) (CC BY 4.0).

Progress and settings are stored locally in the browser (`localStorage`).
