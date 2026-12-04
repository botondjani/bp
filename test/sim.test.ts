import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { Bot } from '../src/sim/bot';
import { ANOMALY_DEFS, type AnomalyType } from '../src/sim/anomalies';
import * as E from '../src/sim/economy';
import { DAY } from '../src/sim/config';

const median = (x: number[]) => [...x].sort((a, b) => a - b)[x.length >> 1];
const crowd = (sim: Sim) => {
  let c = 0;
  for (let s = 0; s < sim.N; s++) c += sim.waitTotal[s] / sim.stationCap[s];
  return c / sim.N;
};

describe('hálózat', () => {
  const sim = new Sim();
  it('a vonalak a specifikáció szerinti méretűek', () => {
    const metro = sim.lines.filter((l) => l.mode === 'metro');
    expect(metro.map((l) => l.name)).toEqual(['M1', 'M2', 'M3', 'M4']);
    for (const l of metro) expect(l.n).toBeGreaterThanOrEqual(6), expect(l.n).toBeLessThanOrEqual(10);
    expect(sim.lines.filter((l) => l.mode === 'bus').length).toBeGreaterThanOrEqual(4);
  });
  it('minden hídon jár legalább egy vonal', () => {
    for (const b of sim.net.bridges) expect(sim.lines.some((l) => l.geom.segBridge.includes(b.id)), b.id).toBe(true);
  });
  it('egyetlen megálló sincs a Dunában (a szigetieket kivéve)', () => {
    for (const s of sim.net.stations) {
      if (s.island) continue;
      expect(Math.abs(s.x - sim.net.riverX(s.z)), s.name).toBeGreaterThan(sim.net.riverHalfWidth(s.z));
    }
  });
});

describe('2–3. mérföldkő: járművek és utasok', () => {
  it('egy teljes játéknap hiba nélkül lefut, a járművek mozognak, utasok célba érnek', () => {
    const sim = new Sim({ seed: 7, anomalies: false, gameOver: false });
    let peak = 0, night = 0;
    for (let i = 0; i < DAY * 10; i++) {
      sim.step();
      const h = sim.hourOfDay();
      if (Math.abs(h - 8) < 0.01) peak = crowd(sim);
      if (Math.abs(h - 3) < 0.01) night = crowd(sim);
    }
    for (const v of sim.vehicles) expect(Number.isFinite(v.u) && Number.isFinite(v.total)).toBe(true);
    expect(sim.delivered).toBeGreaterThan(100_000);
    expect(peak).toBeGreaterThan(night * 5); // csúcsban pirosodik, éjjel zöldül
  });
  it('lezárt szakasznál újratervez és a járművek visszafordulnak', () => {
    const sim = new Sim({ seed: 2, anomalies: false });
    const a = sim.spawnAnomaly('metro_signal')!;
    for (let i = 0; i < 200; i++) sim.step();
    const { line, seg } = a.segs[0];
    const l = sim.lines[line];
    expect(l.blockCount[seg]).toBe(1);
    const inside = sim.vehicles.filter((v) => {
      if (v.line !== line) return false;
      const d = v.u < l.geom.L ? v.u : 2 * l.geom.L - v.u;
      return d > l.geom.stopD[seg] + 1e-6 && d < l.geom.stopD[seg + 1] - 1e-6;
    });
    expect(inside.length).toBe(0);
  });
});

describe('események és válaszok', () => {
  const types = Object.keys(ANOMALY_DEFS) as AnomalyType[];
  it('minden eseménytípus előidézhető, mindegyikre van válasz, és a válaszok lefutnak', () => {
    for (const type of types) {
      expect(ANOMALY_DEFS[type].responses.length, type).toBeGreaterThan(0);
      for (const k of ANOMALY_DEFS[type].responses) {
        const sim = new Sim({ seed: 5, anomalies: false });
        for (let i = 0; i < 300; i++) sim.step();
        const a = sim.spawnAnomaly(type);
        expect(a, type).not.toBeNull();
        expect(sim.respond(a!.id, k), `${type}/${k}`).toBeNull();
        for (let i = 0; i < 3000 && a!.active; i++) sim.step();
        expect(a!.active, `${type} megszűnik`).toBe(false);
        // feloldás után minden visszaáll
        expect(sim.lines.every((l) => l.blockCount.every((c) => c === 0)), `${type}/${k} blokkok`).toBe(true);
        expect(sim.lines.every((l) => l.speedMul === 1), `${type}/${k} sebesség`).toBe(true);
        expect(sim.closedBridges.size).toBe(0);
      }
    }
  });
  it('minden járműtípusnak van saját problémája', () => {
    const groups = types.map((t) => ANOMALY_DEFS[t].group).join(' ');
    for (const m of ['metró', 'villamos', 'troli', 'busz', 'Volánbusz', 'vasút']) expect(groups).toContain(m);
  });
});

describe('gazdaság: beszerzés, bérlés, fejlesztés', () => {
  const fresh = (points = 2000) => { const sim = new Sim({ seed: 3, anomalies: false }); sim.points = points; return sim; };
  const run = (sim: Sim, minutes: number) => { const end = sim.t + minutes; while (sim.t < end) sim.step(); };

  it('a pontok az elszállított utasokkal nőnek', () => {
    const sim = new Sim({ seed: 3, anomalies: false });
    run(sim, 120);
    expect(sim.points).toBeGreaterThan(E.START_POINTS + 50);
  });
  it('a vásárolt tétel a szállítási idő után érkezik; pont nélkül nem lehet venni', () => {
    const sim = fresh();
    const pool = sim.busPool, pts = sim.points;
    expect(sim.buy('bus')).toBeNull();
    expect(sim.points).toBe(pts - E.SHOP.bus.price);
    expect(sim.busPool).toBe(pool);
    run(sim, E.SHOP.bus.lead + 1);
    expect(sim.busPool).toBe(pool + 1);
    sim.points = 0;
    expect(sim.buy('mechanic')).toMatch(/Nincs elég pont/);
  });
  it('a bérlés azonnali és lejár', () => {
    const sim = fresh();
    const pool = sim.busPool, mech = sim.units.filter((u) => u.kind === 'mechanic').length;
    expect(sim.rent('bus')).toBeNull();
    expect(sim.rent('mechanic')).toBeNull();
    expect(sim.busPool).toBe(pool + 2);
    expect(sim.units.filter((u) => u.kind === 'mechanic' && u.state === 'idle').length).toBe(mech + 1);
    run(sim, E.RENT_TIME + 1);
    expect(sim.busPool).toBe(pool);
    expect(sim.units.filter((u) => u.kind === 'mechanic' && u.state !== 'gone').length).toBe(mech);
  });
  it('ha nincs szabad szerelő, bérléssel is reagálni lehet', () => {
    const sim = fresh();
    run(sim, 30);
    for (const u of sim.units) if (u.kind === 'mechanic') u.state = 'work';
    const a = sim.spawnAnomaly('breakdown')!;
    expect(sim.canRespond(a, 'mechanic')).toBe(false);
    expect(sim.rentFor(a, 'mechanic')?.rent).toBe('mechanic');
    expect(sim.rentAndRespond(a.id, 'mechanic')).toBeNull();
    expect(a.unit).not.toBeNull();
  });
  it('megállóbővítés és vonalfejlesztés hat', () => {
    const sim = fresh(5000);
    const s = sim.net.st('deak'), cap = sim.capAt(s);
    const l = sim.lines.find((x) => x.id === 'M2')!;
    const nv = sim.activeVehicles(l);
    expect(sim.upgradeStation(s)).toBeNull();
    for (const k of ['vehicle', 'speed', 'capacity'] as const) expect(sim.upgradeLine(l.idx, k)).toBeNull();
    run(sim, 45);
    expect(sim.capAt(s)).toBeCloseTo(cap * 1.5);
    expect(sim.activeVehicles(l)).toBe(nv + 1);
    expect(l.upgSpeed).toBeCloseTo(1.15);
    expect(l.capMul).toBeCloseTo(1.25);
  });
});

describe('balansz: lassú kezdés, egyre nehezebb, eszközökkel tovább bírható', () => {
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
  const run = (seed: number, bot: boolean, economy = true) => {
    const sim = new Sim({ seed });
    const b = new Bot(economy);
    let anger60 = 0;
    while (!sim.gameOver && sim.t < DAY * 2) {
      if (bot) b.act(sim);
      sim.step();
      if (Math.abs(sim.t - 60) < 0.05) anger60 = sim.cityAnger;
    }
    const inHour = (h: number) => sim.anomalies.filter((a) => a.start >= h * 60 && a.start < (h + 1) * 60).length;
    return { t: sim.t, anger60, h0: inHour(0) };
  };
  const none = seeds.map((s) => run(s, false));
  const bot = seeds.map((s) => run(s, true));
  const botNoEco = seeds.map((s) => run(s, true, false));

  it('lassan indul: az első órában kevés esemény és alacsony idegesség', () => {
    expect(median(none.map((r) => r.h0))).toBeLessThanOrEqual(4);
    expect(Math.max(...none.map((r) => r.anger60))).toBeLessThan(10);
  });
  it('egyre nehezebb, de átlátható: idővel több esemény, egyszerre mégis legfeljebb a korlátnyi', () => {
    const counts = seeds.slice(0, 4).map((seed) => {
      const sim = new Sim({ seed, gameOver: false });
      let maxSeen = 0, overCap = false;
      while (sim.t < 8 * 60) {
        sim.step();
        const act = sim.anomalies.filter((a) => a.active).length;
        maxSeen = Math.max(maxSeen, act);
        if (act > sim.maxActive()) overCap = true;
      }
      const inHour = (h: number) => sim.anomalies.filter((a) => a.start >= h * 60 && a.start < (h + 1) * 60).length;
      return { h0: inHour(0), h6: inHour(6), maxSeen, overCap };
    });
    expect(median(counts.map((c) => c.h6))).toBeGreaterThanOrEqual(2 * median(counts.map((c) => c.h0)));
    expect(counts.every((c) => !c.overCap)).toBe(true);
    expect(Math.max(...counts.map((c) => c.maxSeen))).toBeLessThanOrEqual(7);
  });
  it('beavatkozás nélkül kb. 8–16 valós perc (240–480 játékperc, 1×-en fél játékperc/mp) alatt vége', () => {
    expect(median(none.map((r) => r.t))).toBeGreaterThan(240);
    expect(median(none.map((r) => r.t))).toBeLessThan(480);
  });
  it('a bot-stratégia érezhetően tovább húzza', () => {
    // a beavatkozásnak nagy hatása van: legalább kétszer olyan sokáig bírja
    expect(median(botNoEco.map((r) => r.t))).toBeGreaterThan(median(none.map((r) => r.t)) * 2);
  });
  it('a pontok okos elköltése (beszerzés, bérlés, fejlesztés) még tovább húzza', () => {
    expect(median(bot.map((r) => r.t))).toBeGreaterThan(median(botNoEco.map((r) => r.t)) * 1.5);
  });
});
