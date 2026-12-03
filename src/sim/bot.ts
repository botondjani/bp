// Egyszerű bot-stratégia a sim-tesztekhez: válaszol az eseményekre, bérel, ha hiányzik valami,
// előre bevásárol és fejleszt a pontokból.
import { Sim } from './sim';
import { ANOMALY_DEFS, ResponseKind } from './anomalies';

const PRIORITY: ResponseKind[] = ['mechanic', 'police', 'plow', 'overtime', 'replacement', 'boost', 'announce'];

export class Bot {
  private next = 0;
  constructor(private useEconomy = true) {}

  act(sim: Sim) {
    if (sim.t < this.next) return;
    this.next = sim.t + 1;
    // 1) minden aktív eseményre a lehetséges válaszok, fontossági sorrendben; hiány esetén sürgős bérlés
    for (const a of sim.anomalies) {
      if (!a.active) continue;
      for (const k of PRIORITY) {
        if (!ANOMALY_DEFS[a.type].responses.includes(k)) continue;
        if (sim.canRespond(a, k)) {
          if (k === 'replacement' && sim.busPool < 2) continue;
          sim.respond(a.id, k);
        } else if (this.useEconomy && ['mechanic', 'police', 'plow', 'overtime'].includes(k)) {
          const opt = sim.rentFor(a, k);
          if (opt && sim.points >= opt.price + 30) sim.rentAndRespond(a.id, k);
        }
      }
    }
    // 2) bemondás a legidegesebb megállóban
    let worst = -1, wv = 0.3;
    for (let s = 0; s < sim.N; s++) if (sim.stationAnger[s] > wv) { wv = sim.stationAnger[s]; worst = s; }
    if (worst >= 0) sim.announce(worst);
    // 3) járatsűrítés a legterheltebb vonalon
    let bl = -1, bh = 0.6;
    for (const l of sim.lines) {
      if (l.temp || !l.active || l.mode === 'replacement') continue;
      const h = Math.max(...l.segHeat);
      if (h > bh && sim.reserves[l.mode] > 0) { bh = h; bl = l.idx; }
    }
    if (bl >= 0) sim.adjustLine(bl, 1);
    if (this.useEconomy) this.invest(sim, bl);
  }

  /** Előrelátó beszerzés és fejlesztés, mindig hagyva tartalékot sürgős bérlésre. */
  private invest(sim: Sim, busiest: number) {
    const keep = 60;
    const units = (k: string) => sim.units.filter((u) => u.kind === k && u.state !== 'gone' && u.rentUntil === undefined).length
      + sim.orders.filter((o) => o.label.includes(k === 'mechanic' ? 'szerelő' : 'rendőr')).length;
    const can = (p: number) => sim.points >= p + keep;
    if (units('mechanic') < 4 && can(sim.shopPrice('mechanic'))) sim.buy('mechanic');
    else if (units('police') < 3 && can(sim.shopPrice('police'))) sim.buy('police');
    else if (sim.busPoolMax < 9 && can(sim.shopPrice('bus'))) sim.buy('bus');
    else if (sim.driversMax < 4 && can(sim.shopPrice('driver'))) sim.buy('driver');
    else if (!sim.bought.fast_units && can(sim.shopPrice('fast_units'))) sim.buy('fast_units');
    else {
      // a legzsúfoltabb megálló bővítése vagy a legterheltebb vonal fejlesztése
      let s = 0;
      for (let i = 1; i < sim.N; i++) if (sim.waitTotal[i] / sim.capAt(i) > sim.waitTotal[s] / sim.capAt(s)) s = i;
      if (sim.waitTotal[s] / sim.capAt(s) > 0.8 && sim.stationPlanned[s] < 3) { sim.upgradeStation(s); return; }
      if (busiest >= 0) {
        for (const k of ['capacity', 'vehicle', 'speed'] as const) {
          if (can(sim.lineUpgradePrice(busiest, k)) && !sim.upgradeLine(busiest, k)) return;
        }
      }
    }
  }
}
