import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { Bot } from '../src/sim/bot';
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
    const a = sim.spawnAnomaly('metro_outage')!;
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

describe('4–5. mérföldkő: idegesség, game over, eszközök', () => {
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
  const run = (seed: number, bot: boolean) => {
    const sim = new Sim({ seed });
    const b = new Bot();
    while (!sim.gameOver && sim.t < DAY * 2) { if (bot) b.act(sim); sim.step(); }
    return sim.t;
  };
  const none = seeds.map((s) => run(s, false));
  const bot = seeds.map((s) => run(s, true));

  it('beavatkozás nélkül kb. 3–5 perc (180–300 játékperc 1×-en) alatt vége', () => {
    expect(median(none)).toBeGreaterThan(150);
    expect(median(none)).toBeLessThan(300);
  });
  it('a bot-stratégia érezhetően tovább húzza', () => {
    expect(median(bot)).toBeGreaterThan(median(none) * 1.5);
  });
});
