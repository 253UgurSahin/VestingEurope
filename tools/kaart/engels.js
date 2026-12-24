// Zet de Nederlandse namen in europe.json en world.json om naar Engelse. Draai dit na het bouwen van de kaart: node tools/kaart/engels.js
// Nog eens draaien kan geen kwaad: wat al Engels is, staat niet in de lijst.
'use strict';
const fs = require('fs'), path = require('path'), W = path.join(__dirname, '..', '..');
const L = s => Object.fromEntries(s.trim().split(/[|\n]+/).filter(Boolean).map(x => { const i = x.indexOf('='); return [x.slice(0, i).trim(), x.slice(i + 1).trim()]; }));

const LAND = L(`
IJsland=Iceland|Noorwegen=Norway|Zweden=Sweden|Denemarken=Denmark|Ierland=Ireland|Ver. Koninkrijk=United Kingdom|Nederland=Netherlands|België=Belgium|Luxemburg=Luxembourg|Frankrijk=France|Spanje=Spain
Duitsland=Germany|Polen=Poland|Tsjechië=Czechia|Slowakije=Slovakia|Oostenrijk=Austria|Zwitserland=Switzerland|Hongarije=Hungary|Italië=Italy|Slovenië=Slovenia|Kroatië=Croatia|Bosnië & Herz.=Bosnia & Herz.
Servië=Serbia|N.-Macedonië=N. Macedonia|Noord-Macedonië=N. Macedonia|Albanië=Albania|Griekenland=Greece|Estland=Estonia|Letland=Latvia|Litouwen=Lithuania|Wit-Rusland=Belarus|Oekraïne=Ukraine|Moldavië=Moldova
Roemenië=Romania|Bulgarije=Bulgaria|Rusland=Russia|Turkije=Turkey|Kameroen=Cameroon|Filipijnen=Philippines|Noord-Korea=North Korea|Zuid-Korea=South Korea|Azerbeidzjan=Azerbaijan|Tadzjikistan=Tajikistan
Kenia=Kenya|Jordanië=Jordan|Brazilië=Brazil|Armenië=Armenia|Guinee=Guinea|Papoea-Nieuw-Guinea=Papua New Guinea|Kirgizië=Kyrgyzstan|Israël=Israel|Saoedi-Arabië=Saudi Arabia|Westelijke Sahara=Western Sahara
Emiraten=UAE|Zuid-Afrika=South Africa|Australië=Australia|Ivoorkust=Ivory Coast|Koeweit=Kuwait|Kaapverdië=Cape Verde|Noord-Cyprus=Northern Cyprus|Irak=Iraq|Cambodja=Cambodia|Nieuw-Zeeland=New Zealand|Libië=Libya
Libanon=Lebanon|Soedan=Sudan|Zuid-Soedan=South Sudan|Salomonseilanden=Solomon Islands|Algerije=Algeria|Siachengletsjer=Siachen Glacier|Tunesië=Tunisia|Oost-Timor=East Timor|Bahama's=Bahamas|Mauritanië=Mauritania
Oezbekistan=Uzbekistan|Ethiopië=Ethiopia|Kazachstan=Kazakhstan|Verenigde Staten=United States|Egypte=Egypt|Syrië=Syria|Madagaskar=Madagascar|Chili=Chile|Mongolië=Mongolia|Tsjaad=Chad|Marokko=Morocco
Trinidad en Tobago=Trinidad & Tobago|Somalië=Somalia|Oeganda=Uganda|Jemen=Yemen|Argentinië=Argentina|Namibië=Namibia|Equatoriaal-Guinea=Equatorial Guinea|Comoren=Comoros|Dominicaanse Rep.=Dominican Rep.
Guinee-Bissau=Guinea-Bissau|Haïti=Haiti|Centraal-Afrika=Central Africa|Georgië=Georgia|Maleisië=Malaysia|Indonesië=Indonesia`);

const PLAATS = L(`
Kopenhagen=Copenhagen|Göteborg=Gothenburg|Hebriden=Hebrides|Londen=London|Den Haag=The Hague|Brugge=Bruges|Ieper=Ypres|Namen=Namur|Bastenaken=Bastogne|Luik=Liège|Gent=Ghent|Antwerpen=Antwerp|Brussel=Brussels
Luxemburg=Luxembourg|Rijsel=Lille|Straatsburg=Strasbourg|Parijs=Paris|Sevilla=Seville|Mallorca=Majorca|Lissabon=Lisbon|München=Munich|Neurenberg=Nuremberg|Hannover=Hanover|Keulen=Cologne|Aken=Aachen
Frankfurt a/d Oder=Frankfurt (Oder)|Maagdenburg=Magdeburg|Berlijn=Berlin|Krakau=Krakow|Warschau=Warsaw|Praag=Prague|Sankt Pölten=St. Pölten|Wenen=Vienna|Sankt Moritz=St. Moritz|Zürich=Zurich|Luzern=Lucerne
Sankt Gallen=St. Gallen|Genève=Geneva|Boedapest=Budapest|Turijn=Turin|Milaan=Milan|Bozen=Bolzano|Genua=Genoa|Venetië=Venice|Tarente=Taranto|Napels=Naples|Belgrado=Belgrade|Athene=Athens|Thebe=Thebes
Korinthe=Corinth|Iraklion=Heraklion|Rhodos=Rhodes|Cycladen=Cyclades|Ionische Eilanden=Ionian Islands|Ionische eilanden=Ionian Islands|Ruhrgebied=Ruhr
Zjlobin=Zhlobin|Baranavitsji=Baranavichy|Orsja=Orsha|Glubokoje=Glubokoye|Bobroejsk=Babruysk|Kritsjev=Krichev|Sloetsk=Slutsk|Molodetsjno=Molodechno
Tsjernihiv=Chernihiv|Nizjyn=Nizhyn|Loetsk=Lutsk|Zjytomyr=Zhytomyr|Vinnytsja=Vinnytsia|Chmelnytsky=Khmelnytskyi|Kamjanets-Podilsky=Kamianets-Podilskyi|Tsjernivtsi=Chernivtsi|Izmaïl=Izmail|Drohobytsj=Drohobych
Oezjhorod=Uzhhorod|Charkov=Kharkov|Izjoem=Izium|Marioepol=Mariupol|Loehansk=Luhansk|Cherson=Kherson|Henitsjesk=Henichesk|Mykolajiv=Mykolaiv|Zaporizja=Zaporizhzhia|Berdjansk=Berdyansk|Loebny=Lubny|Soemy=Sumy
Kryvy Rih=Kryvyi Rih|Oeman=Uman|Tsjerkasy=Cherkasy|Sebastopol=Sevastopol|Dzjankoj=Dzhankoi|Kertsj=Kerch|Boekarest=Bucharest
Boergas=Burgas|Sjoemen=Shumen|Jambol=Yambol|Chaskovo=Haskovo|Kardzjali=Kardzhali|Smoljan=Smolyan|Kjoestendil=Kyustendil|Blagoëvgrad=Blagoevgrad|Lovetsj=Lovech|Dobritsj=Dobrich|Roese=Ruse|Pazardzjik=Pazardzhik
Moskou=Moscow|Jaroslavl=Yaroslavl|Kaloega=Kaluga|Toela=Tula|Sint-Petersburg=St. Petersburg|Loega=Luga|Tichvin=Tikhvin|Borovitsji=Borovichi|Rzjev=Rzhev|Bezjetsk=Bezhetsk|Segezja=Segezha|Moermansk=Murmansk
Kandalaksja=Kandalaksha|Vjazma=Vyazma|Velikije Loeki=Velikiye Luki|Brjansk=Bryansk|Orjol=Oryol|Rostov a/d Don=Rostov-on-Don|Voronezj=Voronezh|Rossosj=Rossosh|Koersk=Kursk|Tsjerepovets=Cherepovets
Veliki Oestjoeg=Veliky Ustyug|Novorossiejsk=Novorossiysk|Tichoretsk=Tikhoretsk|Sotsji=Sochi|Pjatigorsk=Pyatigorsk|Rjazan=Ryazan|Wolgograd=Volgograd|Oerjoepinsk=Uryupinsk|Kamysjin=Kamyshin|Machatsjkala=Makhachkala
Naltsjik=Nalchik|Astrachan=Astrakhan|Nizjni Novgorod=Nizhny Novgorod|Tsjeboksary=Cheboksary|Josjkar-Ola=Yoshkar-Ola|Oeljanovsk=Ulyanovsk|Balasjov=Balashov|Jersjov=Yershov|Kotelnitsj=Kotelnich|Archangelsk=Arkhangelsk
Almetjevsk=Almetyevsk|Izjevsk=Izhevsk|Oechta=Ukhta|Petsjora=Pechora|Nenetsië=Nenetsia|Istanboel=Istanbul|Tsjerkessk=Cherkessk|Oelan-Oede=Ulan-Ude|Tsjita=Chita|Blagovesjtsjensk=Blagoveshchensk
Birobidzjan=Birobidzhan|Chabarovsk=Khabarovsk|Nikolajevsk=Nikolayevsk|Ajan=Ayan|Tjoemen=Tyumen|Isjim=Ishim|Tsjeljabinsk=Chelyabinsk|Koergan=Kurgan|Barnaoel=Barnaul|Roebtsovsk=Rubtsovsk|Krim=Crimea
Sachalin=Sakhalin|Tsjoekotka=Chukotka|Salechard=Salekhard|Nojabrsk=Noyabrsk|Jakoetsk=Yakutsk|Viljoejsk=Vilyuysk|Verchojansk=Verkhoyansk|Ojmjakon=Oymyakon|Krasnojarsk=Krasnoyarsk|Jenisejsk=Yeniseysk|Toera=Tura
Chatanga=Khatanga|Kamtsjatka=Kamchatka|Oefa=Ufa|Sibaj=Sibay|Jekaterinenburg=Yekaterinburg|Soergoet=Surgut|Chanty-Mansiejsk=Khanty-Mansiysk|Strezjevoj=Strezhevoy|Irkoetsk=Irkutsk|Bodajbo=Bodaybo|Vorkoeta=Vorkuta
Severobajkalsk=Severobaykalsk|Gorno-Altajsk=Gorno-Altaysk
Gol=Hallingdal|Spitsbergen=Svalbard|Corantijn=Corentyne|Frans-Guyana=French Guiana|Nieuw-Caledonië=New Caledonia|Loyaliteitseilanden=Loyalty Islands|Prins Edwardeiland=Prince Edward Island|Timboektoe=Timbuktu
Manilla=Manila|Nachitsjevan=Nakhchivan|Karabach=Karabakh|Choedzjand=Khujand|Doesjanbe=Dushanbe|Gorno-Badachsjan=Gorno-Badakhshan|Akaba=Aqaba|Balka=Balqa|Stamgebieden=Tribal Areas|Azad Kasjmir=Azad Kashmir
Provincie Vientiane=Vientiane Province|Centraal Hoogland=Central Highlands|Elisabethstad=Elisabethville|Masqat=Muscat|Ad Dachiliyah=Ad Dakhiliyah|Tavoesj=Tavush|Sjirak=Shirak|Badachsjan=Badakhshan|Kreta=Crete
Zuid-Egeïsche Eilanden=South Aegean Islands|Noord-Egeïsche Eilanden=North Aegean Islands|Nieuw-Brittannië=New Britain|Nieuw-Ierland=New Ireland|Hooglanden=Highlands|Osj=Osh|Tsjoej=Chuy|Dzjalal-Abad=Jalal-Abad
Ysykköl=Issyk-Kul|Noord=Northern Israel|Westoever=West Bank|Djedda=Jeddah|Riyad=Riyadh|Baskenland=Basque Country|Asturië=Asturias|Balearen=Balearic Islands|Westelijke Sahara=Western Sahara|Oost-Londen=East London
Kaapstad=Cape Town|Tasmanië=Tasmania|Opper-Oostenrijk=Upper Austria|Midden-Jutland=Central Jutland|Noord-Jutland=North Jutland|Noordoost-Groenland=Northeast Greenland|Seeland=Zealand|Beka=Beqaa|Libanongebergte=Mount Lebanon
Darfoer=Darfur|Oost Darfoer=East Darfur|Khartoem=Khartoum|Westfjorden=Westfjords|Siachengletsjer=Siachen Glacier|West-Transdanubië=Western Transdanubia|Tasjkent=Tashkent|Karakalpakië=Karakalpakstan|Addis Abeba=Addis Ababa
Oest-Kamenogorsk=Ust-Kamenogorsk|Semej=Semey|Ajagoz=Ayagoz|Sjoe=Shu|Sjymkent=Shymkent|Toerkestan=Turkestan|Aktaoe=Aktau|Bejneoe=Beyneu|Aktjoebinsk=Aktobe|Sjalkar=Shalkar|Koestanaj=Kostanay|Ekibastoez=Ekibastuz|Oeralsk=Uralsk
Zjanibek=Zhanibek|Atyraoe=Atyrau|Koksjetaoe=Kokshetau|Balchasj=Balkhash|Zjezkazgan=Zhezkazgan|Hawaï=Hawaii|Ismaïlia=Ismailia|Gizeh=Giza|Fajoem=Faiyum|Noord-Sinaï=North Sinai|Zuid-Sinaï=South Sinai
Bajan-Ölgi=Bayan-Ölgii|Govĭ-Altaj=Govi-Altai|Bajanhongor=Bayankhongor|Arhangaj=Arkhangai|Övörhangaj=Övörkhangai|Dornogovĭ=Dornogovi|Ömnögovĭ=Ömnögovi|Dundgovĭ=Dundgovi|Tanger=Tangier|Boven-Nijl=Upper Nile|Meren=Lakes
Trinidad en Tobago=Trinidad & Tobago|Vuurland=Tierra del Fuego|Kanton=Canton|Tokio=Tokyo|Pelagonië=Pelagonia|Comoren=Comoros|Noord-Haïti=Northern Haiti|Zuid-Haïti=Southern Haiti|Lijfland=Livonia|Letgallen=Latgale
Semgallen=Semigallia|Koerland=Courland|Abchazië=Abkhazia|Sjida Kartli=Shida Kartli|Kacheti=Kakheti|Malakka=Malacca|Jammu en Kasjmir=Jammu & Kashmir|Oost-Nusa Tenggara=East Nusa Tenggara|Noord-Molukken=North Moluccas
Zuidoost-Celebes=Southeast Celebes|West-Papoea=West Papua|Riau-archipel=Riau Islands|Atjeh=Aceh|West-Bosnië=Western Bosnia|Noord-Brabant=North Brabant|Zuidoost-Slovenië=Southeast Slovenia|Noordwest-Tonkin=Northwest Tonkin
Noord-Trøndelag=Nord-Trøndelag|Noord-Karelië=North Karelia|Noord-Savo=North Savo|Zuid-Savo=South Savo|Midden-Finland=Central Finland|Zuidwest-Finland=Southwest Finland|Zuid-Ostrobothnië=South Ostrobothnia
Zuid-Denemarken=Southern Denmark|West-Bahr el Ghazal=Western Bahr el Ghazal|Noord-Bahr el Ghazal=Northern Bahr el Ghazal|Noord-Cyprus=Northern Cyprus|Marowijne=Marowijne|Mexico=Mexico City|Teheran=Tehran`);

// plaatsen die alleen in één land iets anders heten
const EIGEN = {be:{Bergen:'Mons'}};
// windstreken: 'Noordwest-Ghana' → 'Northwest Ghana'
const STREEK = {Noordwest:'Northwest', Noordoost:'Northeast', Zuidwest:'Southwest', Zuidoost:'Southeast', Noord:'North', Zuid:'South', Oost:'East', West:'West', Midden:'Central'};
const naam = (n, c) => {
  if(EIGEN[c] && EIGEN[c][n]) return EIGEN[c][n];
  if(PLAATS[n]) return PLAATS[n];
  const m = /^(Noordwest|Noordoost|Zuidwest|Zuidoost|Noord|Zuid|Oost|West|Midden)-(.+)$/.exec(n);
  if(m) return STREEK[m[1]] + ' ' + (LAND[m[2]] || PLAATS[m[2]] || m[2].replace('Azerbeidzjan', 'Azerbaijan'));
  return n;
};
if(require.main === module) for(const f of ['europe', 'world']){
  const p = path.join(W, f + '.json'), d = JSON.parse(fs.readFileSync(p, 'utf8')); let k = 0;
  for(const c in d.countries){ const n = LAND[d.countries[c].name]; if(n){ d.countries[c].name = n; k++; } }
  for(const q in d.provinces){ const x = d.provinces[q], n = naam(x.n, x.c); if(n !== x.n){ x.n = n; k++; } }
  for(const q in d.city){ const n = naam(d.city[q], d.provinces[q].c); if(n !== d.city[q]){ d.city[q] = n; k++; } }
  fs.writeFileSync(p, JSON.stringify(d)); console.log(f + ': ' + k + ' namen');
}
module.exports = {LAND, PLAATS, naam};
