// Gazdaság: fejlesztési pontok, beszerzés (szállítási idővel), sürgős bérlés (azonnal, ideiglenesen),
// megálló- és vonalfejlesztés. Árak fejlesztési pontban (p), idők játékpercben.
import type { Mode } from './network';

export const START_POINTS = 80;
export const POINTS_PER_100_PAX = 0.75;   // 100 elszállított utas ennyi pontot ér (idegesebb városban kevesebb)
export const RENT_TIME = 90;           // bérelt eszköz ennyi percig marad

/** Egy jármű ára típusonként (tartalék, új jármű, bérlés alapja). */
export const VEHICLE_PRICE: Record<Exclude<Mode, 'replacement'>, number> = {
  metro: 150, tram: 80, trolley: 70, bus: 50, volan: 50, rail: 160,
};

export type ShopKind = 'bus' | 'mechanic' | 'police' | 'driver' | 'reserve' | 'fast_units' | 'pr' | 'big_buses';
export interface ShopItem { label: string; desc: string; price: number; lead: number; max?: number }

export const SHOP: Record<ShopKind, ShopItem> = {
  bus: { label: '🚌 Pótlóbusz vásárlása', desc: '+1 pótlóbusz a flottába', price: 40, lead: 20 },
  mechanic: { label: '🔧 Szerelőbrigád felvétele', desc: '+1 szerelő', price: 120, lead: 40 },
  police: { label: '🚓 Rendőrjárőr igénylése', desc: '+1 rendőrjárőr', price: 100, lead: 30 },
  driver: { label: '🧑‍✈️ Sofőrtoborzás', desc: '+1 sofőrkeret (túlórához), +1 maximum', price: 50, lead: 30 },
  reserve: { label: '➕ Tartalék jármű', desc: '+1 tartalék a választott típusból', price: 0, lead: 25 },
  fast_units: { label: '⚡ Gyorsabb kivonulás', desc: 'Szerelők és rendőrök 30%-kal gyorsabbak', price: 150, lead: 0, max: 2 },
  pr: { label: '📣 PR-osztály', desc: 'Utastájékoztatás gyorsabban újratölt és hatásosabb', price: 100, lead: 0, max: 2 },
  big_buses: { label: '🚍 Csuklós pótlóbuszok', desc: 'Pótlóbusz-kapacitás +50%', price: 120, lead: 0, max: 1 },
};

export type RentKind = 'bus' | 'mechanic' | 'police' | 'driver' | 'vehicle' | 'announce';
export const RENT: Record<RentKind, { label: string; desc: string; price: number }> = {
  bus: { label: '🚨 2 bérelt busz', desc: `Magáncégtől, azonnal, ${RENT_TIME} percre`, price: 30 },
  mechanic: { label: '🚨 Bérelt szerelő', desc: `Külsős szerviz, azonnal, ${RENT_TIME} percre`, price: 60 },
  police: { label: '🚨 Polgárőrség', desc: `Azonnal, ${RENT_TIME} percre`, price: 50 },
  driver: { label: '🚨 Kölcsönsofőr', desc: 'Azonnal +1 sofőrkeret', price: 35 },
  vehicle: { label: '🚨 Bérelt jármű', desc: `Azonnal beáll a vonalra, ${RENT_TIME} percre`, price: 0 },
  announce: { label: '🚨 Rendkívüli bemondás', desc: 'Bemondás a várakozási idő kivárása nélkül', price: 20 },
};
export const rentVehiclePrice = (m: Exclude<Mode, 'replacement'>) => Math.round(VEHICLE_PRICE[m] * 0.5);

export type LineUpgrade = 'vehicle' | 'speed' | 'capacity';
export const LINE_UPGRADE: Record<LineUpgrade, { label: string; desc: string; max: number; lead: number }> = {
  vehicle: { label: '🚦 Új jármű a vonalra', desc: 'Végleg +1 jármű: sűrűbb járatok', max: 4, lead: 25 },
  speed: { label: '🛤️ Pályafelújítás', desc: '+15% sebesség: rövidebb menetidő, gyakoribb járatok', max: 2, lead: 40 },
  capacity: { label: '🚃 Nagyobb járművek', desc: '+25% férőhely minden járművön', max: 2, lead: 30 },
};
export function lineUpgradePrice(m: Exclude<Mode, 'replacement'>, kind: LineUpgrade, level: number) {
  const v = VEHICLE_PRICE[m];
  if (kind === 'vehicle') return Math.round(v * 1.2);
  if (kind === 'speed') return Math.round((60 + v * 0.6) * (level + 1));
  return Math.round(v * 1.5 * (level + 1));
}

export const STATION_MAX_LEVEL = 3;
export const STATION_LEAD = 30;
export const stationUpgradePrice = (w: number, level: number) => Math.round((40 + 15 * w) * (level + 1));
