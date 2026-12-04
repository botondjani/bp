// Hangolási konstansok. Idő: játékperc. Távolság: km.
export const TICK = 0.1;              // 1 tick = 0.1 játékperc; 5 tick/s → 1×-en 1 valós mp = fél játékperc
export const TICKS_PER_SEC = 5;
export const DAY = 1440;
export const START_HOUR = 6;

export const DWELL = 0.35;            // megállási idő
export const BOARD_PENALTY = 2;       // átszállás „költsége” percben
export const BOARD_SLACK = 2;         // ennyivel rosszabb járatra is felszállnak
export const WALK_SPEED = 0.08;       // km/perc

export const DEMAND_PEAK = 700;       // utas/perc az egész városban csúcsban
// napszak-görbe: [óra, szorzó]
export const DEMAND_CURVE: [number, number][] = [
  [0, 0.05], [4, 0.05], [5, 0.25], [6, 0.6], [7, 1], [8.5, 1], [9.5, 0.65], [11, 0.5], [14, 0.5],
  [15, 0.7], [16, 1], [18, 1], [19, 0.6], [20, 0.45], [22, 0.22], [23, 0.1], [24, 0.05],
];

export const STATION_CAP_BASE = 60;
export const STATION_CAP_W = 70;

export const ANGER_UP = 0.12;         // állomás/jármű idegesség közelítési sebessége (1/perc)
export const ANGER_DOWN = 0.05;
export const CITY_K = 1.0;            // városi idegesség meredeksége (%/perc nyomásegységenként)
export const CITY_P0 = 0.05;          // ez alatti nyomásnál csillapodik
export const LOST_NORM = 150;          // ennyi elvesztett utas/perc = 1 nyomásegység

export const UNIT_SPEED = 1.2;        // szerelő/rendőr km/perc (megkülönböztető jelzéssel)
export const ANNOUNCE_COOLDOWN = 10;
export const BOOST_COOLDOWN = 3;

export const ANOMALY_FIRST = 25;      // az első esemény ennyi perc után (nyugodt kezdés)
export const ANOMALY_MEAN0 = 30;      // kezdeti átlagos időköz
export const ANOMALY_MEAN_MIN = 4.5;
export const ANOMALY_ACCEL = 4.4;     // óránként ennyi perccel sűrűsödnek az események
export const GIVE_UP = 0.06;          // elérhetetlen célú várakozók ekkora hányada adja fel percenként

// Elővárosi forgalom (városhatár → pályaudvar): reggel befelé, délután kifelé erősebb
export const EXT_GEN = 1.0;           // városhatári csomópontok utasgenerálási szorzója
export const EXT_ATTR = 1.0;          // a kifelé utazók vonzásának szorzója
export const EXT_SWING = 0.6;         // napszakos kilengés (reggel be, este ki)
export const CROWD_WORK = 8;         // rendőri tömegirányítás ideje (perc)
export const SEVERITY_PER_HOUR = 0.1; // óránként ennyivel nő az események súlyossága/hossza…
export const SEVERITY_MAX = 1.5;      // …legfeljebb ennyiszeresre (a problémák magától is elmúlnak)
export const DRIVER_REGEN = 120;      // percenként +1 sofőrkeret
// Egyszerre aktív események korlátja: az elején kevés, lassan nő (átláthatóság)
export const MAX_ACTIVE_BASE = 2;
export const MAX_ACTIVE_PER_HOUR = 0.6;
export const MAX_ACTIVE_CAP = 7;
export const RESOLVE_BONUS = 3;       // elhárított esemény után ennyi %-kal csökken a városi idegesség
export const FIX_TIME_MUL = 0.7;      // a kiküldött egységek munkaidejének szorzója
export const ANOMALY_PRESSURE = 0.06;  // kezeletlen esemény közvetlen nyomása (az intézett fele ennyi)
export const DEMAND_GROWTH = 0.04;     // óránként ennyivel nő az utasforgalom (a város „egyre nehezebb”)
