// Egyszerű bot-stratégia a sim-tesztekhez: minden eseményre a rendelkezésre álló válaszokat adja.
import { Sim } from './sim';
import { ANOMALY_DEFS, ResponseKind } from './anomalies';

const UPGRADE_PREF = ['more_mechanics', 'faster_units', 'more_police', 'more_drivers', 'reserve_bus', 'reserve_metro', 'reserve_rail', 'reserve_tram', 'big_buses', 'pr'];
const PRIORITY: ResponseKind[] = ['mechanic', 'police', 'plow', 'overtime', 'replacement', 'boost', 'announce'];

export class Bot {
  private next = 0;

  act(sim: Sim) {
    if (sim.t < this.next) return;
    this.next = sim.t + 1;
    if (sim.pendingUpgrade) sim.chooseUpgrade(UPGRADE_PREF.find((k) => sim.pendingUpgrade!.includes(k)) ?? sim.pendingUpgrade[0]);
    // 1) minden aktív eseményre a lehetséges válaszok, fontossági sorrendben
    for (const a of sim.anomalies) {
      if (!a.active) continue;
      for (const k of PRIORITY) {
        if (!ANOMALY_DEFS[a.type].responses.includes(k) || !sim.canRespond(a, k)) continue;
        if (k === 'replacement' && sim.busPool < 2) continue;
        sim.respond(a.id, k);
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
  }
}
