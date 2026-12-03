// Humoros bemondásszövegek. {X} = helyszín / vonal.
export const ANOMALY_TEXT: Record<string, string[]> = {
  metro_signal: [
    'Tájékoztatjuk utasainkat, hogy a {X} szakaszon a jelzők meditálnak. Kérjük, tegyenek ugyanígy.',
    'Jelzőhiba miatt a {X} szakaszon a metró csak elméletben közlekedik.',
    'A {X} alagútban egy mókus elvágta a jelzőkábelt. A mókust keressük.',
  ],
  metro_alarm: [
    '{X}: gazdátlan csomagot találtak a peronon. Valószínűleg pogácsa, de biztos, ami biztos.',
    '{X}: biztonsági riasztás miatt a metró nem áll meg. A gyanús bőrönd tulajdonosát keressük.',
  ],
  escalator: [
    '{X}: a mozgólépcső mostantól lépcső. Jó edzést kívánunk!',
    '{X}: mozgólépcső-hiba. A peronon fokozott tömegre kell számítani, és fokozott lihegésre.',
  ],
  tram_car: [
    '{X}: egy autós úgy érezte, ő is villamos. Rendőri intézkedés zajlik.',
    '{X}: a sínen parkoló autó tulajdonosa „csak két percre” ugrott be. Negyven perce.',
  ],
  tram_derail: [
    '{X}: a villamos kisiklott, és most a saját útját járja. Daru érkezik.',
    '{X}: kisiklás. A villamos szerint a sín ment félre.',
  ],
  overhead: [
    '{X}: felsővezeték-szakadás. Az áram most máshol közlekedik.',
    '{X}: egy bátor galamb rövidre zárta a vezetéket. A galamb jól van, a forgalom nem.',
  ],
  trolley_pole: [
    '{X}: a troli leugrott a drótról. A sofőr bot nélkül, puszta akaraterővel próbálja visszatenni.',
    '{X}: áramszedő-leválás a kanyarban. Kérjük, ne segítsenek esernyővel.',
  ],
  breakdown: [
    'A {X} egyik járműve úgy döntött, hogy mára elég volt. Megértjük.',
    'A {X} járművéből füst száll fel. A sofőr szerint „csak egy kis gőz”.',
    'A {X} egyik kocsija lerobbant. A szerelő épp a kézikönyvet keresi.',
  ],
  traffic_jam: [
    '{X}: a buszsávot autók foglalták el. Ők is buszok szeretnének lenni.',
    '{X}: dugó. A busz és a gyalogos fej-fej mellett halad, a gyalogos vezet.',
  ],
  volan_jam: [
    '{X}: torlódás a bevezető úton. Az ingázók már a reggeli kávénál tartanak, a busz még Gyálnál.',
    '{X}: baleset az autópályán. A Volánbusz menetrendje mostantól inkább ajánlás.',
  ],
  terminal_crowd: [
    '{X}: a buszpályaudvar megtelt. Kérjük, a csomagokat ne a szomszéd ölébe tegyék.',
    '{X}: hosszú hétvége előtti roham a buszpályaudvaron. Mindenki egyszerre akar Balatonra menni.',
  ],
  train_delay: [
    '{X}: váltóhiba miatt a vonatok a városhatáron várakoznak. A késés várható mértéke: igen.',
    '{X}: a vonat jelenleg ismeretlen helyen tartózkodik. Ha látják, kérjük, szóljanak.',
  ],
  train_cancel: [
    '{X}: egy vonat kimarad. A mozdonyvezető szerint ma nincs kedve vonatnak lenni.',
    '{X}: járatkimaradás. A következő vonat dupla adag utassal érkezik.',
  ],
  bridge_closure: [
    'A {X} felvonulás miatt lezárva. A tüntetők a pótlóbusz-ellátás javítását követelik.',
    'A {X} filmforgatás miatt lezárva. Állítólag Budapest ismét Moszkvát játssza.',
    'A {X} felújítás miatt lezárva. Befejezés várható időpontja: igen.',
  ],
  crowd_surge: [
    'Meccs ért véget {X} közelében. 20 000 ember egyszerre jött rá, hogy haza kéne menni.',
    'Koncert {X} térségében. A közönség a ráadás után a peronon folytatja.',
    'Fesztivál {X} közelében. Az utasok csillámporosak, de türelmetlenek.',
  ],
  snow: [
    'Megérkezett a tél. Mint minden évben, most is váratlanul.',
    'Havazás miatt minden jármű lassabban közlekedik. A hókotró is.',
  ],
  driver_shortage: [
    'A {X} vonalán sofőrhiány miatt ritkább a járatsűrűség. Jelentkezni a forgalmi irodán lehet.',
    'A {X} több vezetője egyszerre ment el ebédelni. Hosszú ebéd lesz.',
  ],
};

export const TICKER_FILLER = [
  'Kérjük, az ajtók záródásakor ne tartsák fel a járművet, mert az ajtó erősebb.',
  'Felhívjuk figyelmét, hogy a mozgólépcsőn jobbra álljon, balra siessen, középen ne gondolkodjon.',
  'A pótlóbusz nem pótolja az elveszett időt. Csak a metrót.',
  'Utasainkat kérjük, hogy a peronon ne a sínek között keressék a telefonjukat.',
  'Tájékoztatjuk, hogy a járatok menetrend szerint közlekednek. Valahol. Valamikor.',
  'Az ellenőrök ma is lelkesek. Kérjük, legyenek önök is.',
  'A klíma be van kapcsolva. Az érzés a lényeg.',
  'Kérjük, hogy a járművön ne egyenek erős szagú ételt. A lángos kivétel.',
  'Kérjük, adják át helyüket az arra rászorulóknak és a nagyon fáradt diszpécsernek.',
  'A következő megálló: ismeretlen. Kérjük, kapaszkodjanak.',
];

export const ANNOUNCE_TEXT = [
  '{X}: Kedves utasaink, kérjük, válasszanak alternatív útvonalat. Mondjuk sétát.',
  '{X}: Türelmüket köszönjük. Tudjuk, hogy fogytán van.',
  '{X}: A gyaloglás egészséges és környezetbarát. Tessék kipróbálni!',
];

export const UPGRADE_TEXT: Record<string, { title: string; desc: string }> = {
  reserve_metro: { title: 'Tartalék szerelvény', desc: '+1 tartalék metrószerelvény' },
  reserve_tram: { title: 'Villamostartalék', desc: '+2 tartalék villamos' },
  reserve_bus: { title: 'Buszflotta', desc: '+2 pótlóbusz és +1 tartalék busz' },
  faster_units: { title: 'Gyorsabb szerelők', desc: 'Szerelők és rendőrök 30%-kal gyorsabbak' },
  more_mechanics: { title: 'Új szerelőbrigád', desc: '+1 szerelő' },
  more_police: { title: 'Rendőri támogatás', desc: '+1 rendőrjárőr' },
  big_buses: { title: 'Csuklós buszok', desc: 'Busz- és pótlóbusz-kapacitás +40%' },
  pr: { title: 'PR-osztály', desc: 'Utastájékoztatás gyorsabban újratölt és hatásosabb' },
  more_drivers: { title: 'Sofőrtoborzás', desc: '+1 sofőrkeret (túlórához) és gyorsabb utánpótlás' },
  reserve_rail: { title: 'Elővárosi tartalék', desc: '+1 pótvonat és +1 Volán betétjárat' },
};
