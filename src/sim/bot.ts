// Egyszerű bot-stratégia a sim-tesztekhez (5. mérföldkő): a játékos eszközeit használja.
import { Sim } from './sim';

const UPGRADE_PREF = ['more_mechanics', 'faster_units', 'more_police', 'reserve_metro', 'reserve_bus', 'reserve_tram', 'big_buses', 'pr'];

export class Bot {
  private repl = new Map<number, number>(); // anomália -> pótlóvonal
  private next = 0;

  act(sim: Sim) {
    if (sim.t < this.next) return;
    this.next = sim.t + 1;
    if (sim.pendingUpgrade) sim.chooseUpgrade(UPGRADE_PREF.find((k) => sim.pendingUpgrade!.includes(k)) ?? sim.pendingUpgrade[0]);
    // 1) egység kiküldése, legsúlyosabb előre
    const order = ['metro_outage', 'bridge_closure', 'breakdown', 'tram_accident'];
    const fixable = sim.anomalies.filter((a) => a.active && a.fixKind && a.unit === null)
      .sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));
    for (const a of fixable) sim.dispatch(a.id);
    // 2) pótlóbusz metróleálláskor
    for (const a of sim.anomalies) {
      if (a.active && a.type === 'metro_outage' && !this.repl.has(a.id) && a.line !== undefined) {
        const l = sim.lines[a.line];
        const segs = a.segs.map((s) => s.seg);
        const stops = l.stops.slice(Math.min(...segs), Math.max(...segs) + 2);
        const r = sim.createReplacement(stops, 3);
        if (typeof r === 'number') this.repl.set(a.id, r);
      }
      if (!a.active && this.repl.has(a.id)) { sim.disbandReplacement(this.repl.get(a.id)!); this.repl.delete(a.id); }
    }
    // 3) bemondás a legidegesebb megállóban
    let worst = -1, wv = 0.3;
    for (let s = 0; s < sim.N; s++) if (sim.stationAnger[s] > wv) { wv = sim.stationAnger[s]; worst = s; }
    if (worst >= 0) sim.announce(worst);
    // 4) járatsűrítés a legterheltebb vonalon
    let bl = -1, bh = 0.6;
    for (const l of sim.lines) {
      if (l.temp || !l.active) continue;
      const h = Math.max(...l.segHeat);
      if (h > bh && sim.reserves[l.mode as 'metro' | 'tram' | 'bus'] > 0) { bh = h; bl = l.idx; }
    }
    if (bl >= 0) sim.adjustLine(bl, 1);
  }
}
