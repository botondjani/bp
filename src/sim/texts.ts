// Humoros bemondásszövegek. {X} = helyszín / vonal.
export const ANOMALY_TEXT: Record<string, { title: string; texts: string[] }> = {
  metro_outage: {
    title: 'Metróleállás',
    texts: [
      'Tájékoztatjuk utasainkat, hogy a {X} szakaszon a szerelvények meditálnak. Kérjük, tegyenek ugyanígy.',
      'Műszaki hiba miatt a {X} szakaszon a metró csak elméletben közlekedik.',
      'A {X} alagútban egy mókus elvágta a kábelt. A mókust keressük.',
    ],
  },
  breakdown: {
    title: 'Jármű lerobbant',
    texts: [
      'A {X} egyik járműve úgy döntött, hogy mára elég volt. Megértjük.',
      'A {X} járművéből füst száll fel. A sofőr szerint „csak egy kis gőz”.',
      'A {X} egyik kocsija lerobbant. A kalauz épp a kézikönyvet keresi.',
    ],
  },
  bridge_closure: {
    title: 'Hídlezárás',
    texts: [
      'A {X} felvonulás miatt lezárva. A tüntetők a pótlóbusz-ellátás javítását követelik.',
      'A {X} filmforgatás miatt lezárva. Állítólag Budapest ismét Moszkvát játssza.',
      'A {X} felújítás miatt lezárva. Befejezés várható időpontja: igen.',
    ],
  },
  tram_accident: {
    title: 'Baleset a villamospályán',
    texts: [
      'A {X} vonalán egy autós úgy érezte, ő is villamos. Rendőri intézkedés zajlik.',
      'A {X} pályáján egy kanapé fekszik. A rendőrség tanúkat keres, a kanapé hallgat.',
      'Ütközés a {X} vonalán. A villamos nyert, de a forgalom vesztett.',
    ],
  },
  crowd_surge: {
    title: 'Tömegroham',
    texts: [
      'Meccs ért véget {X} közelében. 20 000 ember egyszerre jött rá, hogy haza kéne menni.',
      'Koncert {X} térségében. A közönség a ráadás után a peronon folytatja.',
      'Fesztivál {X} közelében. Az utasok csillámporosak, de türelmetlenek.',
    ],
  },
  snow: {
    title: 'Havazás',
    texts: [
      'Megérkezett a tél. Mint minden évben, most is váratlanul.',
      'Havazás miatt minden jármű lassabban közlekedik. A hókotró is.',
    ],
  },
  driver_shortage: {
    title: 'Sofőrhiány',
    texts: [
      'A {X} vonalán sofőrhiány miatt ritkább a járatsűrűség. Jelentkezni a forgalmi irodán lehet.',
      'A {X} több vezetője egyszerre ment el ebédelni. Hosszú ebéd lesz.',
    ],
  },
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
};
