// Események (problémák) és a rájuk adható válaszok definíciói. Minden eseményre van legalább egy válasz.
import type { Mode } from './network';

export type AnomalyType =
  | 'metro_signal' | 'metro_alarm' | 'escalator'
  | 'tram_car' | 'tram_derail' | 'overhead'
  | 'trolley_pole' | 'breakdown' | 'traffic_jam'
  | 'volan_jam' | 'terminal_crowd'
  | 'train_delay' | 'train_cancel'
  | 'bridge_closure' | 'crowd_surge' | 'snow' | 'driver_shortage';

export type ResponseKind = 'mechanic' | 'police' | 'plow' | 'overtime' | 'replacement' | 'boost' | 'announce';

export interface AnomalyDef {
  title: string;
  icon: string;
  group: string;          // kit érint (UI-csoportosítás)
  minHour: number;        // ennyi játékóra után jelenhet meg először (lassú kezdés)
  weight: number;         // relatív gyakoriság
  severe: boolean;        // súlyos események az idő múlásával gyakoribbak
  responses: ResponseKind[];
}

export const ANOMALY_DEFS: Record<AnomalyType, AnomalyDef> = {
  metro_signal: { title: 'Jelzőhiba a metróban', icon: '🚦', group: 'metró', minHour: 1, weight: 2, severe: true, responses: ['mechanic', 'replacement', 'announce'] },
  metro_alarm: { title: 'Gazdátlan csomag', icon: '🎒', group: 'metró', minHour: 1.5, weight: 1.2, severe: true, responses: ['police', 'replacement', 'announce'] },
  escalator: { title: 'Mozgólépcső-hiba', icon: '🛗', group: 'metró', minHour: 0, weight: 1.4, severe: false, responses: ['mechanic', 'announce'] },
  tram_car: { title: 'Autó a villamospályán', icon: '🚗', group: 'villamos', minHour: 0.5, weight: 1.8, severe: false, responses: ['police', 'replacement'] },
  tram_derail: { title: 'Villamos-kisiklás', icon: '🚋', group: 'villamos', minHour: 2, weight: 1, severe: true, responses: ['mechanic', 'replacement', 'announce'] },
  overhead: { title: 'Felsővezeték-szakadás', icon: '⚡', group: 'villamos/troli', minHour: 1.5, weight: 1.3, severe: true, responses: ['mechanic', 'replacement'] },
  trolley_pole: { title: 'Leugrott az áramszedő', icon: '🔌', group: 'troli', minHour: 0, weight: 1.6, severe: false, responses: ['mechanic', 'boost'] },
  breakdown: { title: 'Lerobbant jármű', icon: '🛠️', group: 'busz/villamos/metró', minHour: 0, weight: 2.4, severe: false, responses: ['mechanic', 'replacement', 'boost'] },
  traffic_jam: { title: 'Dugó a buszsávban', icon: '🚙', group: 'busz/troli', minHour: 0, weight: 1.6, severe: false, responses: ['police', 'boost'] },
  volan_jam: { title: 'Torlódás a bevezető úton', icon: '🛣️', group: 'Volánbusz', minHour: 0.5, weight: 1.3, severe: false, responses: ['police', 'boost', 'announce'] },
  terminal_crowd: { title: 'Zsúfolt buszpályaudvar', icon: '🧳', group: 'Volánbusz', minHour: 1, weight: 1, severe: false, responses: ['police', 'boost', 'announce'] },
  train_delay: { title: 'Vonatkésés (váltóhiba)', icon: '⏱️', group: 'vasút', minHour: 1, weight: 1.3, severe: true, responses: ['mechanic', 'boost', 'announce'] },
  train_cancel: { title: 'Vonatkimaradás', icon: '🚫', group: 'vasút', minHour: 2, weight: 1, severe: true, responses: ['overtime', 'boost', 'replacement'] },
  bridge_closure: { title: 'Hídlezárás', icon: '🌉', group: 'híd', minHour: 1, weight: 1.2, severe: true, responses: ['police', 'announce'] },
  crowd_surge: { title: 'Tömegrendezvény', icon: '👥', group: 'megálló', minHour: 1, weight: 1.3, severe: false, responses: ['police', 'boost', 'announce'] },
  snow: { title: 'Havazás', icon: '❄️', group: 'egész város', minHour: 3, weight: 0.5, severe: true, responses: ['plow', 'announce'] },
  driver_shortage: { title: 'Sofőrhiány', icon: '🧑‍✈️', group: 'villamos/busz/troli', minHour: 2, weight: 1.2, severe: true, responses: ['overtime', 'boost'] },
};

export const RESPONSE_LABEL: Record<ResponseKind, string> = {
  mechanic: '🔧 Szerelő kiküldése',
  police: '🚓 Rendőr kiküldése',
  plow: '🚜 Hókotrás (szerelők)',
  overtime: '🧑‍✈️ Túlóra elrendelése',
  replacement: '🚌 Pótlóbusz',
  boost: '➕ Tartalék jármű',
  announce: '📢 Utastájékoztatás',
};

export const RESPONSE_HINT: Record<ResponseKind, string> = {
  mechanic: 'A szerelő odamegy és megjavítja – az esemény megszűnik.',
  police: 'A rendőr odamegy és rendet tesz – az esemény megszűnik.',
  plow: 'Egy szerelőcsapat hókotrást végez – a havazás hatása megszűnik.',
  overtime: 'Egy sofőrkeretet felhasználva azonnal visszaállnak a kiesett járatok.',
  replacement: 'Pótlóbuszok járnak az érintett szakaszon, amíg az esemény tart.',
  boost: 'Egy tartalék jármű beáll az érintett (vagy csatlakozó) vonalra.',
  announce: 'Bemondás a legközelebbi megállóban: terel és nyugtat.',
};

/** Mely járműtípusokat érintheti egy esemény (jármű-/vonalválasztáshoz). */
export const ANOMALY_MODES: Partial<Record<AnomalyType, Mode[]>> = {
  metro_signal: ['metro'], tram_car: ['tram'], tram_derail: ['tram'], overhead: ['tram', 'trolley'],
  trolley_pole: ['trolley'], breakdown: ['bus', 'volan', 'tram', 'metro', 'trolley'], traffic_jam: ['bus', 'trolley'],
  volan_jam: ['volan'], train_delay: ['rail'], train_cancel: ['rail'], driver_shortage: ['tram', 'bus', 'trolley'],
};
