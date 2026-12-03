// A szimulációs motor. Fix lépésköz, DOM nélkül, determinisztikus (seed).
import netJson from '../data/network.json';
import * as C from './config';
import { buildGeom, dist, LineGeom, Mode, MODE_COLOR, MODE_NAME, Net, NetworkDef, pointAt, Vec2 } from './network';
import { RouteLine, Routing } from './routing';
import { ANNOUNCE_TEXT, ANOMALY_TEXT, UPGRADE_TEXT } from './texts';
import { ANOMALY_DEFS, ANOMALY_MODES, AnomalyType, ResponseKind } from './anomalies';
export type { AnomalyType, ResponseKind };

export class Rng {
  constructor(private s: number) {}
  next(): number { // mulberry32
    let t = (this.s = (this.s + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(n: number) { return Math.floor(this.next() * n); }
  pick<T>(a: T[]): T { return a[this.int(a.length)]; }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
}

export interface Line {
  idx: number; id: string; name: string; mode: Mode; color: string; capacity: number; speed: number;
  stops: number[]; n: number; geom: LineGeom; blockCount: number[]; segHeat: Float64Array;
  active: boolean; temp: boolean; headway: number; speedMul: number;
}
export interface Vehicle {
  id: number; line: number; u: number; prevU: number; k: number; dwell: number; atStop: boolean;
  load: Float64Array; total: number; anger: number; broken: boolean; retire: 0 | 1 | 2;
}
export interface Anomaly {
  id: number; type: AnomalyType; title: string; text: string; place: string; x: number; z: number;
  start: number; end: number; active: boolean;
  fix: Partial<Record<'mechanic' | 'police', number>>; // kiküldött egység munkaideje (perc)
  unit: number | null; used: ResponseKind[];
  segs: { line: number; seg: number }[]; bridge?: string; station?: number; surge?: number;
  vehicle?: number; line?: number; retired?: number; capStation?: number;
  speedLine?: number; speedFactor?: number; replLine?: number;
}
export interface Unit {
  id: number; kind: 'mechanic' | 'police'; home: Vec2; x: number; z: number; ang: number;
  state: 'idle' | 'go' | 'work' | 'back'; path: { pts: Vec2[]; cum: number[] } | null; d: number;
  anomaly: number | null; station: number | null; work: number;
}
export interface SimEvent { kind: 'anomaly' | 'resolved' | 'info' | 'gameover' | 'upgrade'; text: string; anomaly?: number }
export type ReserveKey = Exclude<Mode, 'replacement'>;
export interface SimOptions { seed?: number; anomalies?: boolean; gameOver?: boolean }

const reserveKey = (m: Mode): ReserveKey | null => (m === 'replacement' ? null : m);

export class Sim {
  net: Net;
  N: number;
  rng: Rng;
  t = 0;                       // eltelt játékperc
  lines: Line[] = [];
  vehicles: Vehicle[] = [];
  waiting: Float64Array[];     // waiting[s][t]
  waitTotal: Float64Array;
  stationCap: Float64Array;
  stationAnger: Float64Array;
  stationBump: Float64Array;
  surge: Float64Array;
  routing!: Routing;
  dirty = true;
  cityAnger = 0;
  pressure = 0;
  delivered = 0;
  lost = 0;
  lostRate = 0;
  gameOver = false;
  anomalies: Anomaly[] = [];
  units: Unit[] = [];
  reserves: Record<ReserveKey, number> = { metro: 1, tram: 2, trolley: 1, bus: 2, volan: 1, rail: 1 };
  busPool = 6;
  busPoolMax = 6;
  announceReady = 0;
  boostReady = 0;
  announceCooldown = C.ANNOUNCE_COOLDOWN;
  announceStrength = 0.3;
  unitSpeedMul = 1;
  unitWorkMul = 1;
  busCapMul = 1;
  speedMul = { surface: 1, metro: 1 };
  closedBridges = new Set<string>();
  stationCapMul: Float64Array;
  drivers = 2;                 // sofőrkeret túlórához
  driversMax = 3;
  driverRegen = C.DRIVER_REGEN;
  private nextDriver = C.DRIVER_REGEN;
  pendingUpgrade: string[] | null = null;
  upgradesTaken: string[] = [];
  events: SimEvent[] = [];
  private nextAnomaly: number;
  private nextUpgrade = C.UPGRADE_EVERY;
  private ids = { v: 0, a: 0 };
  private W: number;
  private destW: Float64Array;
  private opts: Required<SimOptions>;

  constructor(opts: SimOptions = {}) {
    this.opts = { seed: 1, anomalies: true, gameOver: true, ...opts };
    this.rng = new Rng(this.opts.seed);
    this.net = new Net(netJson as unknown as NetworkDef);
    const N = (this.N = this.net.stations.length);
    this.waiting = Array.from({ length: N }, () => new Float64Array(N));
    this.waitTotal = new Float64Array(N);
    this.stationAnger = new Float64Array(N);
    this.stationBump = new Float64Array(N);
    this.surge = new Float64Array(N);
    this.W = this.net.stations.reduce((a, s) => a + s.w, 0);
    this.destW = new Float64Array(N);
    this.stationCap = new Float64Array(this.net.stations.map((s) => C.STATION_CAP_BASE + C.STATION_CAP_W * s.w));
    this.stationCapMul = new Float64Array(N).fill(1);
    for (const ld of this.net.def.lines) {
      const stops = ld.stops.map((id) => this.net.st(id));
      const segs = stops.slice(0, -1).map((_, i) => ld.segments?.[String(i)] ?? {});
      this.addLine({
        id: ld.id, name: ld.name, mode: ld.mode, color: ld.color, capacity: ld.capacity, speed: ld.speed,
        headway: ld.headway, stops, geom: buildGeom(stops.map((s) => this.stPt(s)), segs, this.net), temp: false,
      });
    }
    for (const l of this.lines) {
      const nv = Math.max(2, Math.round(this.cycle(l) / l.headway));
      for (let j = 0; j < nv; j++) this.spawnVehicle(l.idx, (j * 2 * l.geom.L) / nv);
    }
    let uid = 0;
    for (const d of this.net.def.depots) {
      this.units.push({ id: uid++, kind: d.kind, home: [d.x, d.z], x: d.x, z: d.z, ang: 0, state: 'idle', path: null, d: 0, anomaly: null, station: null, work: 0 });
    }
    this.nextAnomaly = C.ANOMALY_FIRST;
    this.rebuildRouting();
  }

  // ---------- segédek ----------
  stPt(s: number): Vec2 { const st = this.net.stations[s]; return [st.x, st.z]; }
  hourOfDay(): number { return ((C.START_HOUR * 60 + this.t) % C.DAY) / 60; }
  day(): number { return Math.floor((C.START_HOUR * 60 + this.t) / C.DAY) + 1; }
  score(): number { return Math.floor(this.t) + Math.floor(this.delivered / 100); }
  private m(l: Line) { return 2 * l.n - 2; }
  cycU(l: Line, k: number): number { return k < l.n ? l.geom.stopD[k] : 2 * l.geom.L - l.geom.stopD[2 * l.n - 2 - k]; }
  stopOf(l: Line, k: number): number { return k < l.n ? k : 2 * l.n - 2 - k; }
  departDir(l: Line, k: number): number { return k < l.n - 1 ? 1 : -1; }
  private cycIndex(l: Line, i: number, dir: number): number {
    if (i === 0) return 0;
    if (i === l.n - 1) return l.n - 1;
    return dir > 0 ? i : 2 * l.n - 2 - i;
  }
  private lineSpeed(l: Line) { return l.speed * l.speedMul * (l.mode === 'metro' ? this.speedMul.metro : this.speedMul.surface); }
  /** Megálló befogadóképessége (mozgólépcső-hiba csökkenti). */
  capAt(s: number) { return this.stationCap[s] * this.stationCapMul[s]; }
  private cycle(l: Line) { return (2 * l.geom.L) / l.speed + this.m(l) * C.DWELL; }
  segTime(l: Line, seg: number) { return (l.geom.stopD[seg + 1] - l.geom.stopD[seg]) / this.lineSpeed(l); }
  isBlocked(l: Line, seg: number) { return seg < 0 || seg >= l.n - 1 || l.blockCount[seg] > 0; }
  activeVehicles(l: Line) { return this.vehicles.filter((v) => v.line === l.idx && !v.retire && !v.broken).length; }

  /** Jármű pozíciója (render és anomáliahely). */
  vehiclePos(v: Vehicle, u = v.u) {
    const l = this.lines[v.line], L = l.geom.L;
    const fwd = u < L;
    const p = pointAt(l.geom, fwd ? u : 2 * L - u);
    return { x: p.x, z: p.z, ang: fwd ? p.ang : p.ang + Math.PI };
  }

  private addLine(o: Omit<Line, 'idx' | 'n' | 'blockCount' | 'segHeat' | 'active' | 'speedMul'>): Line {
    const n = o.stops.length;
    const l: Line = { ...o, idx: this.lines.length, n, blockCount: new Array(n - 1).fill(0), segHeat: new Float64Array(n - 1), active: true, speedMul: 1 };
    this.lines.push(l);
    return l;
  }

  private spawnVehicle(line: number, u: number) {
    const l = this.lines[line];
    let k = 0;
    for (let i = 0; i < this.m(l); i++) if (this.cycU(l, i) >= u - 1e-9) { k = i; break; }
    const v: Vehicle = { id: this.ids.v++, line, u, prevU: u, k, dwell: C.DWELL, atStop: Math.abs(this.cycU(l, k) - u) < 1e-9, load: new Float64Array(this.N), total: 0, anger: 0, broken: false, retire: 0 };
    this.vehicles.push(v);
    return v;
  }
  capOf(v: Vehicle) {
    const l = this.lines[v.line];
    return l.capacity * (l.mode === 'bus' || l.mode === 'replacement' ? this.busCapMul : 1);
  }

  rebuildRouting() {
    const rl: RouteLine[] = this.lines.map((l) => {
      const nv = this.activeVehicles(l);
      return {
        active: l.active, n: l.n, stops: l.stops,
        segTime: Array.from({ length: l.n - 1 }, (_, s) => this.segTime(l, s)),
        blocked: l.blockCount.map((c) => c > 0),
        wait: nv > 0 ? Math.min(30, this.cycle(l) / nv / 2) : Infinity,
      };
    });
    const old = this.routing;
    this.routing = new Routing(this.N, rl);
    this.dirty = false;
    // kerülő: ha a várakozók útja hosszabb lett, nő az idegesség
    if (old) {
      for (let s = 0; s < this.N; s++) {
        const w = this.waiting[s];
        let acc = 0, tot = 0;
        for (let t = 0; t < this.N; t++) {
          if (w[t] < 0.5) continue;
          const a = old.stationDist(s, t), b = this.routing.stationDist(s, t);
          tot += w[t];
          acc += w[t] * (isFinite(b) ? Math.max(0, b - (isFinite(a) ? a : b)) : 30);
        }
        if (tot > 0) this.stationBump[s] += Math.min(0.35, acc / tot / 40);
      }
    }
  }

  private rideDist(l: Line, i: number, d: number, t: number): number {
    const seg = d > 0 ? i : i - 1;
    if (this.isBlocked(l, seg)) return Infinity;
    return this.segTime(l, seg) + C.DWELL + this.routing.onvDist(l.idx, i + d, d, t);
  }

  // ---------- fő lépés ----------
  step(dt = C.TICK) {
    if (this.gameOver) return;
    if (this.dirty) this.rebuildRouting();
    this.t += dt;
    this.demand(dt);
    for (const v of [...this.vehicles]) this.moveVehicle(v, dt);
    this.updateUnits(dt);
    this.updateAnomalies();
    this.updateAnger(dt);
    if (this.t >= this.nextUpgrade) {
      this.nextUpgrade += C.UPGRADE_EVERY;
      if (!this.pendingUpgrade) {
        const keys = Object.keys(UPGRADE_TEXT);
        const pick: string[] = [];
        while (pick.length < 3) { const k = this.rng.pick(keys); if (!pick.includes(k)) pick.push(k); }
        this.pendingUpgrade = pick;
        this.events.push({ kind: 'upgrade', text: 'Fejlesztés választható!' });
      }
    }
  }

  private demandCurve(h: number) {
    const c = C.DEMAND_CURVE;
    for (let i = 1; i < c.length; i++) if (h <= c[i][0]) {
      const f = (h - c[i - 1][0]) / (c[i][0] - c[i - 1][0]);
      return c[i - 1][1] + f * (c[i][1] - c[i - 1][1]);
    }
    return c[c.length - 1][1];
  }

  /** Napszakos szorzók a városhatáron: reggel befelé, délután kifelé jönnek többen. */
  extFactors(h = this.hourOfDay()) {
    const c = (peak: number) => 1 + C.EXT_SWING * Math.cos(((h - peak) / 24) * Math.PI * 2);
    return { inF: c(7.5), outF: c(17) };
  }

  private demand(dt: number) {
    const h = this.hourOfDay();
    const rate = C.DEMAND_PEAK * this.demandCurve(h);
    const st = this.net.stations, W = this.W, N = this.N;
    const { inF, outF } = this.extFactors(h);
    const dw = this.destW;
    let sumAll = 0, sumInt = 0;
    for (let t = 0; t < N; t++) {
      dw[t] = st[t].external ? st[t].w * outF * C.EXT_ATTR : st[t].w;
      sumAll += dw[t];
      if (!st[t].external) sumInt += dw[t];
    }
    let lostNow = 0;
    for (let s = 0; s < N; s++) {
      const ext = !!st[s].external;
      const gen = (rate * st[s].w / W * (ext ? inF * C.EXT_GEN : 1) + this.surge[s]) * dt;
      const w = this.waiting[s];
      const norm = gen / (ext ? sumInt : sumAll - dw[s]);
      let tot = 0;
      const c = this.waitTotal[s] / this.capAt(s);
      const crowdLeave = c > 1.3 ? 0.03 * (c - 1.3) * dt : 0;
      for (let t = 0; t < N; t++) {
        if (t === s) continue;
        if (!(ext && st[t].external)) w[t] += norm * dw[t];
        let leave = crowdLeave;
        if (!isFinite(this.routing.stationDist(s, t))) leave += C.GIVE_UP * dt;
        if (leave > 0) { const x = w[t] * Math.min(1, leave); w[t] -= x; lostNow += x; }
        tot += w[t];
      }
      this.waitTotal[s] = tot;
    }
    this.lost += lostNow;
    this.lostRate += (lostNow / dt - this.lostRate) * Math.min(1, 0.2 * dt);
  }

  private moveVehicle(v: Vehicle, dt: number) {
    v.prevU = v.u;
    if (v.broken) return;
    const l = this.lines[v.line];
    if (v.atStop) {
      v.dwell -= dt;
      if (v.dwell <= 0) this.depart(v, l);
      return;
    }
    const L2 = 2 * l.geom.L;
    const target = v.k === 0 ? L2 : this.cycU(l, v.k);
    const step = this.lineSpeed(l) * dt;
    if (target - v.u <= step) {
      v.u = target % L2;
      this.arrive(v, l);
    } else v.u += step;
  }

  private depart(v: Vehicle, l: Line) {
    const i = this.stopOf(l, v.k), d = this.departDir(l, v.k);
    const seg = d > 0 ? i : i - 1;
    if (this.isBlocked(l, seg)) {
      const nd = -d, seg2 = nd > 0 ? i : i - 1;
      if (!this.isBlocked(l, seg2)) { // visszafordul (rövidített forduló)
        v.k = this.cycIndex(l, i, nd);
        v.u = this.cycU(l, v.k) % (2 * l.geom.L);
        v.prevU = v.u;
        this.serveStop(v, l);
      }
      v.dwell = C.DWELL;
      return;
    }
    l.segHeat[seg] += (v.total / this.capOf(v) - l.segHeat[seg]) * 0.35;
    v.k = (v.k + 1) % this.m(l);
    v.atStop = false;
  }

  private arrive(v: Vehicle, l: Line) {
    v.atStop = true;
    v.dwell = C.DWELL;
    if (v.retire) {
      const s = l.stops[this.stopOf(l, v.k)];
      for (let t = 0; t < this.N; t++) if (v.load[t] > 0) { this.waiting[s][t] += v.load[t]; v.load[t] = 0; }
      this.vehicles.splice(this.vehicles.indexOf(v), 1);
      if (v.retire === 1) {
        const rk = reserveKey(l.mode);
        if (rk) this.reserves[rk]++; else this.busPool++;
      }
      this.dirty = true;
      return;
    }
    this.serveStop(v, l);
  }

  private serveStop(v: Vehicle, l: Line) {
    const i = this.stopOf(l, v.k), d = this.departDir(l, v.k);
    const s = l.stops[i], R = this.routing, N = this.N;
    const w = this.waiting[s];
    // leszállás / átszállás
    for (let t = 0; t < N; t++) {
      const x = v.load[t];
      if (x <= 0) continue;
      if (t === s) { this.delivered += x; v.load[t] = 0; v.total -= x; continue; }
      const ride = this.rideDist(l, i, d, t);
      if (!(ride < Infinity && ride <= R.stationDist(s, t))) { w[t] += x; v.load[t] = 0; v.total -= x; }
    }
    // felszállás
    const free = this.capOf(v) - v.total;
    if (free <= 0.5) return;
    let elig = 0;
    const ok = new Uint8Array(N);
    for (let t = 0; t < N; t++) {
      if (t === s || w[t] < 0.01) continue;
      const ride = this.rideDist(l, i, d, t);
      if (ride + C.BOARD_PENALTY <= R.stationDist(s, t) + C.BOARD_SLACK) { ok[t] = 1; elig += w[t]; }
    }
    if (elig <= 0) return;
    const f = Math.min(1, free / elig);
    for (let t = 0; t < N; t++) if (ok[t]) {
      const x = w[t] * f;
      w[t] -= x; v.load[t] += x; v.total += x;
    }
    if (v.total < 0) v.total = 0;
  }

  private updateAnger(dt: number) {
    const N = this.N, st = this.net.stations;
    let P = 0;
    for (let s = 0; s < N; s++) {
      const c = this.waitTotal[s] / this.capAt(s);
      const target = Math.min(1, Math.max(0, (c - 0.6) / 0.9) + this.stationBump[s]);
      const a = this.stationAnger[s];
      this.stationAnger[s] = a + (target - a) * Math.min(1, (target > a ? C.ANGER_UP : C.ANGER_DOWN) * dt);
      this.stationBump[s] *= 1 - 0.04 * dt;
      P += st[s].w * this.stationAnger[s];
    }
    P /= this.W;
    let vp = 0, vw = 0;
    for (const v of this.vehicles) {
      const r = v.total / this.capOf(v);
      const target = v.broken ? 1 : Math.min(1, Math.max(0, (r - 0.8) / 0.25));
      v.anger += (target - v.anger) * Math.min(1, (target > v.anger ? C.ANGER_UP : C.ANGER_DOWN) * dt);
      vp += (v.total + 1) * v.anger; vw += v.total + 1;
    }
    P += 0.5 * (vw ? vp / vw : 0) + this.lostRate / C.LOST_NORM;
    this.pressure = P;
    const dp = P - C.CITY_P0;
    this.cityAnger = Math.max(0, this.cityAnger + C.CITY_K * dp * dt * (dp > 0 ? 1 : 0.6));
    if (this.cityAnger >= 100) {
      this.cityAnger = 100;
      if (this.opts.gameOver) {
        this.gameOver = true;
        this.events.push({ kind: 'gameover', text: 'Lemondásra szólítanak fel!' });
      }
    }
  }

  // ---------- anomáliák ----------
  private block(a: Anomaly, line: number, seg: number) {
    this.lines[line].blockCount[seg]++;
    a.segs.push({ line, seg });
    this.dirty = true;
  }

  hours() { return this.t / 60; }

  private updateAnomalies() {
    if (this.opts.anomalies && this.t >= this.nextAnomaly) {
      this.spawnAnomaly();
      const mean = Math.max(C.ANOMALY_MEAN_MIN, C.ANOMALY_MEAN0 - C.ANOMALY_ACCEL * this.hours());
      this.nextAnomaly = this.t + mean * (0.6 + 0.8 * this.rng.next());
    }
    for (const a of this.anomalies) if (a.active && this.t >= a.end) this.resolve(a, false);
    if (this.t >= this.nextDriver) {
      this.nextDriver += this.driverRegen;
      this.drivers = Math.min(this.driversMax, this.drivers + 1);
    }
  }

  nearestStation(x: number, z: number, line?: number) {
    const cand = line !== undefined ? this.lines[line].stops : this.net.stations.map((_, i) => i);
    let best = cand[0], bd = Infinity;
    for (const s of cand) { const d = dist([x, z], this.stPt(s)); if (d < bd) { bd = d; best = s; } }
    return best;
  }

  /** Új esemény. Az idő előrehaladtával gyakoribbak és súlyosabbak (lásd config). */
  spawnAnomaly(type?: AnomalyType): Anomaly | null {
    const r = this.rng, h = this.hours();
    const sev = 1 + h * C.SEVERITY_PER_HOUR;
    if (!type) {
      const cand = (Object.keys(ANOMALY_DEFS) as AnomalyType[]).map((k) => {
        const d = ANOMALY_DEFS[k];
        let w = h < d.minHour ? 0 : d.weight * (d.severe ? Math.min(1.6, 0.4 + h / 4) : 1);
        if (k === 'snow' && this.anomalies.some((a) => a.active && a.type === 'snow')) w = 0;
        return [k, w] as const;
      });
      let x = r.next() * cand.reduce((acc, c) => acc + c[1], 0);
      type = cand.find((c) => (x -= c[1]) < 0)?.[0] ?? 'breakdown';
    }
    const def = ANOMALY_DEFS[type];
    const a: Anomaly = {
      id: this.ids.a++, type, title: def.title, text: '', place: '', x: 0, z: 0, start: this.t, end: this.t + 60,
      active: true, fix: {}, unit: null, used: [], segs: [],
    };
    const stName = (s: number) => this.net.stations[s].name;
    const base = this.lines.filter((l) => !l.temp && l.active);
    const ofMode = (ms: Mode[]) => base.filter((l) => ms.includes(l.mode));
    const segMid = (l: Line, s0: number, s1: number) => {
      const p = pointAt(l.geom, (l.geom.stopD[s0] + l.geom.stopD[s1 + 1]) / 2);
      a.x = p.x; a.z = p.z;
    };
    const segPlace = (l: Line, s0: number, s1: number) => `${modeName(l.mode)} ${l.name}, ${stName(l.stops[s0])} – ${stName(l.stops[s1 + 1])}`;
    const atStation = (s: number) => { a.station = s; [a.x, a.z] = this.stPt(s); a.place = stName(s); };
    const blockRange = (l: Line, len: number) => {
      len = Math.min(len, l.n - 1);
      const s0 = r.int(l.n - len);
      for (let i = s0; i < s0 + len; i++) this.block(a, l.idx, i);
      a.line = l.idx; segMid(l, s0, s0 + len - 1); a.place = segPlace(l, s0, s0 + len - 1);
    };
    const breakVehicle = (ms: Mode[]) => {
      const cand = this.vehicles.filter((v) => !v.broken && !v.retire && ms.includes(this.lines[v.line].mode) && !this.lines[v.line].temp);
      if (!cand.length) return false;
      const v = r.pick(cand), l = this.lines[v.line];
      const i = this.stopOf(l, v.k);
      const seg = Math.max(0, Math.min(l.n - 2, v.atStop ? (this.departDir(l, v.k) > 0 ? i : i - 1) : v.u < l.geom.L ? i - 1 : i));
      v.broken = true; a.vehicle = v.id; a.line = l.idx;
      const s = l.stops[i];
      for (let t = 0; t < this.N; t++) { this.waiting[s][t] += v.load[t]; v.load[t] = 0; }
      v.total = 0;
      this.block(a, l.idx, seg);
      const p = this.vehiclePos(v); a.x = p.x; a.z = p.z;
      a.place = segPlace(l, seg, seg);
      return true;
    };
    const slowLine = (l: Line, f: number) => {
      l.speedMul = f; a.speedLine = l.idx; a.speedFactor = f; a.line = l.idx;
      segMid(l, 0, l.n - 2); a.place = `${modeName(l.mode)} ${l.name}`;
      if (l.mode === 'rail' || l.mode === 'volan') a.station = l.stops[l.n - 1]; // a pályaudvar
      this.dirty = true;
    };
    const free = (ms: Mode[]) => ofMode(ms).filter((l) => l.speedMul >= 1);
    switch (type) {
      case 'metro_signal':
        blockRange(r.pick(ofMode(['metro'])), 1 + r.int(Math.min(3, Math.ceil(sev))));
        a.end = this.t + r.range(35, 60) * sev; a.fix.mechanic = 14;
        break;
      case 'metro_alarm': {
        const s = r.pick([...new Set(ofMode(['metro']).flatMap((l) => l.stops))]);
        atStation(s);
        for (const l of ofMode(['metro'])) {
          const i = l.stops.indexOf(s);
          if (i < 0) continue;
          if (i > 0) this.block(a, l.idx, i - 1);
          if (i < l.n - 1) this.block(a, l.idx, i);
          a.line ??= l.idx;
        }
        a.end = this.t + r.range(25, 40); a.fix.police = 8;
        break;
      }
      case 'escalator': {
        const st = [...new Set(ofMode(['metro']).flatMap((l) => l.stops))].filter((s) => this.net.stations[s].w >= 2 && this.stationCapMul[s] === 1);
        if (!st.length) return null;
        const s = r.pick(st);
        atStation(s); this.stationCapMul[s] = 0.45; a.capStation = s;
        a.end = this.t + r.range(50, 80); a.fix.mechanic = 10;
        break;
      }
      case 'tram_car':
        blockRange(r.pick(ofMode(['tram'])), 1);
        a.end = this.t + 70 * sev; a.fix.police = 8;
        break;
      case 'tram_derail':
        if (!breakVehicle(['tram'])) return null;
        a.end = this.t + 120 * sev; a.fix.mechanic = 22;
        break;
      case 'overhead':
        blockRange(r.pick(ofMode(['tram', 'trolley'])), 1 + r.int(2));
        a.end = this.t + 90 * sev; a.fix.mechanic = 16;
        break;
      case 'trolley_pole':
        if (!breakVehicle(['trolley'])) return null;
        a.end = this.t + 12; a.fix.mechanic = 3;
        break;
      case 'breakdown':
        if (!breakVehicle(ANOMALY_MODES.breakdown!)) return null;
        a.end = this.t + 100 * sev; a.fix.mechanic = 8;
        break;
      case 'traffic_jam': case 'volan_jam': {
        const cand = free(ANOMALY_MODES[type]!);
        if (!cand.length) return null;
        slowLine(r.pick(cand), type === 'traffic_jam' ? 0.4 : 0.3);
        a.end = this.t + (type === 'traffic_jam' ? r.range(40, 70) : r.range(50, 90)); a.fix.police = type === 'traffic_jam' ? 6 : 10;
        break;
      }
      case 'terminal_crowd': {
        const s = r.pick(ofMode(['volan']).map((l) => l.stops[l.n - 1]));
        atStation(s);
        a.surge = 15 + 8 * sev; this.surge[s] += a.surge;
        a.end = this.t + r.range(35, 50); a.fix.police = 8;
        break;
      }
      case 'train_delay': {
        const cand = free(['rail']);
        if (!cand.length) return null;
        slowLine(r.pick(cand), 0);
        a.end = this.t + r.range(20, 40) * Math.sqrt(sev); a.fix.mechanic = 12;
        break;
      }
      case 'train_cancel': {
        const cand = ofMode(['rail']).filter((l) => this.activeVehicles(l) >= 2);
        if (!cand.length) return null;
        const l = r.pick(cand);
        this.vehicles.find((v) => v.line === l.idx && !v.retire && !v.broken)!.retire = 2;
        a.retired = 1; a.line = l.idx; a.station = l.stops[l.n - 1];
        segMid(l, 0, l.n - 2); a.place = l.name;
        a.end = this.t + r.range(60, 100);
        this.dirty = true;
        break;
      }
      case 'bridge_closure': {
        const open = this.net.bridges.filter((b) => !this.closedBridges.has(b.id));
        if (!open.length) return null;
        const b = r.pick(open);
        this.closedBridges.add(b.id); a.bridge = b.id;
        for (const l of this.lines) l.geom.segBridge.forEach((sb, i) => { if (sb === b.id) this.block(a, l.idx, i); });
        a.x = (b.a[0] + b.b[0]) / 2; a.z = (b.a[1] + b.b[1]) / 2; a.place = b.name;
        const variant = r.int(3);
        a.text = fill(ANOMALY_TEXT.bridge_closure[variant], b.name);
        a.end = this.t + r.range(45, 90) * sev; a.fix.police = [12, 20, 30][variant];
        break;
      }
      case 'crowd_surge': {
        atStation(this.net.st(r.pick(['puskas', 'nepliget', 'florian', 'sziget_eszak', 'keleti', 'hosok'])));
        a.surge = 18 + 10 * sev; this.surge[a.station!] += a.surge;
        a.end = this.t + r.range(35, 55); a.fix.police = 8;
        break;
      }
      case 'snow':
        this.speedMul = { surface: 0.6, metro: 0.9 };
        this.dirty = true;
        a.place = 'egész Budapest';
        a.end = this.t + r.range(50, 80) * Math.sqrt(sev); a.fix.mechanic = 15;
        break;
      case 'driver_shortage': {
        const cand = ofMode(ANOMALY_MODES.driver_shortage!).filter((l) => this.activeVehicles(l) >= 3);
        if (!cand.length) return null;
        const l = r.pick(cand);
        const vs = this.vehicles.filter((v) => v.line === l.idx && !v.retire && !v.broken);
        const nOut = Math.max(1, Math.floor(vs.length * Math.min(0.7, 0.35 + 0.05 * sev)));
        for (let j = 0; j < nOut; j++) vs[j * Math.floor(vs.length / nOut)].retire = 2;
        a.retired = nOut; a.line = l.idx;
        for (const s of l.stops) this.stationBump[s] += 0.1;
        segMid(l, 0, l.n - 2); a.place = `${modeName(l.mode)} ${l.name}`;
        a.end = this.t + r.range(80, 130) * sev;
        this.dirty = true;
        break;
      }
    }
    if (!a.text) a.text = fill(r.pick(ANOMALY_TEXT[type]), a.place);
    this.anomalies.push(a);
    this.events.push({ kind: 'anomaly', text: a.text, anomaly: a.id });
    return a;
  }

  resolve(a: Anomaly, fixed: boolean) {
    if (!a.active) return;
    a.active = false;
    for (const { line, seg } of a.segs) this.lines[line].blockCount[seg]--;
    if (a.bridge) this.closedBridges.delete(a.bridge);
    if (a.vehicle !== undefined) { const v = this.vehicles.find((x) => x.id === a.vehicle); if (v) v.broken = false; }
    if (a.station !== undefined && a.surge) this.surge[a.station] = Math.max(0, this.surge[a.station] - a.surge);
    if (a.capStation !== undefined) this.stationCapMul[a.capStation] = 1;
    if (a.speedLine !== undefined) this.lines[a.speedLine].speedMul = 1;
    if (a.type === 'snow') this.speedMul = { surface: 1, metro: 1 };
    if (a.retired && a.line !== undefined) {
      const L2 = 2 * this.lines[a.line].geom.L;
      for (let j = 0; j < a.retired; j++) this.spawnVehicle(a.line, (j * L2) / a.retired);
    }
    if (a.replLine !== undefined) this.disbandReplacement(a.replLine);
    if (a.unit !== null) {
      const u = this.units[a.unit];
      if (u.state !== 'back' && u.state !== 'idle') this.sendHome(u);
    }
    this.dirty = true;
    this.events.push({ kind: 'resolved', text: `${fixed ? 'Elhárítva' : 'Megszűnt'}: ${a.title} – ${a.place}`, anomaly: a.id });
  }

  /** Elérhető-e most egy válasz (UI és bot számára). */
  canRespond(a: Anomaly, kind: ResponseKind): boolean {
    if (!a.active || a.used.includes(kind)) return false;
    switch (kind) {
      case 'mechanic': case 'plow': return a.unit === null && this.units.some((u) => u.kind === 'mechanic' && u.state === 'idle');
      case 'police': return a.unit === null && this.units.some((u) => u.kind === 'police' && u.state === 'idle');
      case 'overtime': return this.drivers > 0;
      case 'replacement': return this.busPool > 0 && a.line !== undefined;
      case 'announce': return this.t >= this.announceReady;
      case 'boost': return Object.values(this.reserves).some((x) => x > 0) && this.t >= this.boostReady;
    }
  }

  /** Válasz egy eseményre. Hibaüzenetet ad vissza, ha nem sikerült. */
  respond(aid: number, kind: ResponseKind): string | null {
    const a = this.anomalies.find((x) => x.id === aid);
    if (!a?.active) return 'Az esemény már megszűnt.';
    if (!ANOMALY_DEFS[a.type].responses.includes(kind)) return 'Erre az eseményre ez nem alkalmazható.';
    if (a.used.includes(kind)) return 'Ezt már megtetted.';
    switch (kind) {
      case 'mechanic': case 'police': case 'plow': {
        if (a.unit !== null) return 'Már úton van valaki.';
        const u = this.sendUnit(kind === 'police' ? 'police' : 'mechanic', [a.x, a.z]);
        if (typeof u === 'string') return u;
        u.anomaly = a.id; a.unit = u.id;
        return null;
      }
      case 'overtime':
        if (this.drivers < 1) return 'Nincs sofőrkeret.';
        this.drivers--;
        this.resolve(a, true);
        return null;
      case 'replacement': {
        if (a.line === undefined) return 'Nincs pótolható szakasz.';
        const l = this.lines[a.line];
        const segs = a.segs.filter((x) => x.line === a.line).map((x) => x.seg);
        const stops = segs.length ? l.stops.slice(Math.min(...segs), Math.max(...segs) + 2) : l.stops;
        const res = this.createReplacement(stops, 3);
        if (typeof res === 'string') return res;
        a.replLine = res;
        break;
      }
      case 'boost': {
        const l = a.line !== undefined ? this.lines[a.line] : null;
        let err: string | null = 'Nincs tartalék.';
        if (l && l.mode !== 'replacement' && l.speedMul > 0) err = this.adjustLine(l.idx, 1);
        if (err) err = this.boostConnections(a.station ?? this.nearestStation(a.x, a.z, a.line));
        if (err) return err;
        break;
      }
      case 'announce': {
        const err = this.announce(a.station ?? this.nearestStation(a.x, a.z, a.line));
        if (err) return err;
        break;
      }
    }
    a.used.push(kind);
    return null;
  }

  // ---------- egységek (szerelő / rendőr) ----------
  /** A legközelebbi szabad egység kiküldése egy helyszínre. */
  private sendUnit(kind: 'mechanic' | 'police', to: Vec2): Unit | string {
    let best: Unit | null = null, bestD = Infinity, bestPath: Vec2[] | null = null;
    for (const u of this.units) {
      if (u.kind !== kind || u.state !== 'idle') continue;
      const p = this.net.roadPath([u.x, u.z], to, this.closedBridges);
      if (!p) continue;
      const len = p.slice(1).reduce((s, q, i) => s + dist(p[i], q), 0);
      if (len < bestD) { bestD = len; best = u; bestPath = p; }
    }
    if (!best || !bestPath) return kind === 'mechanic' ? 'Nincs szabad szerelő.' : 'Nincs szabad rendőr.';
    best.state = 'go'; best.path = mkPath(bestPath); best.d = 0; best.anomaly = null; best.station = null;
    return best;
  }

  /** Rendőri tömegirányítás egy megállóban: a helyszínen töltött idő után a tömeg feloszlik/átterelődik. */
  crowdControl(s: number): string | null {
    if (this.units.some((u) => u.station === s)) return 'Már úton van egy járőr.';
    const u = this.sendUnit('police', this.stPt(s));
    if (typeof u === 'string') return u;
    u.station = s;
    return null;
  }

  /** Csatlakozó járatok sűrítése egy megállóban: a legterheltebb városi vonal kap tartalékot. */
  boostConnections(s: number): string | null {
    if (this.t < this.boostReady) return 'Még töltődik.';
    const cand = this.lines.filter((l) => l.active && !l.temp && l.stops.includes(s) && l.mode !== 'rail' && l.mode !== 'volan' && this.reserves[l.mode as ReserveKey] > 0);
    if (!cand.length) return 'Nincs tartalék a csatlakozó vonalakhoz.';
    const best = cand.reduce((a, b) => (Math.max(...b.segHeat) > Math.max(...a.segHeat) ? b : a));
    return this.adjustLine(best.idx, 1);
  }

  /** Pótlóbusz a vonal mentén: a lezárt szakaszokon, ha vannak, különben a teljes vonalon. */
  lineReplacement(line: number): string | null {
    const l = this.lines[line];
    const blocked = l.blockCount.map((c, i) => (c > 0 ? i : -1)).filter((i) => i >= 0);
    const stops = blocked.length ? l.stops.slice(Math.min(...blocked), Math.max(...blocked) + 2) : l.stops;
    const r = this.createReplacement(stops, Math.min(3, this.busPool));
    return typeof r === 'string' ? r : null;
  }

  private sendHome(u: Unit) {
    const p = this.net.roadPath([u.x, u.z], u.home, this.closedBridges) ?? [[u.x, u.z], u.home] as Vec2[];
    u.state = 'back'; u.path = mkPath(p); u.d = 0; u.anomaly = null; u.station = null;
  }

  private updateUnits(dt: number) {
    for (const u of this.units) {
      if (u.state === 'go' || u.state === 'back') {
        const path = u.path!;
        u.d += C.UNIT_SPEED * this.unitSpeedMul * dt;
        const p = pointAt(path, u.d);
        u.x = p.x; u.z = p.z; u.ang = p.ang;
        if (u.d >= path.cum[path.cum.length - 1]) {
          if (u.state === 'back') { u.state = 'idle'; u.path = null; }
          else {
            const a = this.anomalies.find((x) => x.id === u.anomaly);
            u.state = 'work'; u.work = (u.station !== null ? C.CROWD_WORK : a?.fix[u.kind] ?? 0) * this.unitWorkMul;
          }
        }
      } else if (u.state === 'work') {
        u.work -= dt;
        if (u.work <= 0) {
          const a = this.anomalies.find((x) => x.id === u.anomaly);
          if (a) { a.unit = null; this.resolve(a, true); }
          if (u.station !== null) {
            this.redirect(u.station, 0.4, 0);
            this.events.push({ kind: 'info', text: `${this.net.stations[u.station].name}: a rendőrség rendezte a tömeget.` });
          }
          this.sendHome(u);
        }
      }
    }
  }

  // ---------- játékos eszközei ----------
  /** Pótlóbusz-vonal a megadott megállókon át. */
  createReplacement(stations: number[], buses = 3): string | number {
    const st = stations.filter((s, i) => i === 0 || s !== stations[i - 1]);
    if (st.length < 2) return 'Legalább két megálló kell.';
    const nb = Math.min(buses, this.busPool);
    if (nb < 1) return 'Nincs szabad pótlóbusz.';
    const segs: { bridge?: string; via?: Vec2[] }[] = [];
    for (let i = 0; i < st.length - 1; i++) {
      const p = this.net.roadPath(this.stPt(st[i]), this.stPt(st[i + 1]), this.closedBridges);
      if (!p) return 'Nincs nyitott híd az útvonalhoz.';
      if (p.length === 4) {
        const br = this.net.bridges.find((b) => (b.a === p[1] || b.b === p[1]))!;
        segs.push({ bridge: br.id, via: [p[1], p[2]] });
      } else segs.push({});
    }
    const n = this.lines.filter((l) => l.temp).length + 1;
    const l = this.addLine({
      id: `P${n}`, name: `P${n}`, mode: 'replacement', color: MODE_COLOR.replacement, capacity: 90, speed: 0.33, headway: 6,
      stops: st, geom: buildGeom(st.map((s) => this.stPt(s)), segs, this.net), temp: true,
    });
    this.busPool -= nb;
    for (let j = 0; j < nb; j++) this.spawnVehicle(l.idx, (j * 2 * l.geom.L) / nb);
    this.dirty = true;
    return l.idx;
  }

  disbandReplacement(line: number) {
    const l = this.lines[line];
    if (!l?.temp || !l.active) return;
    l.active = false;
    for (const v of this.vehicles) if (v.line === line) v.retire = 1;
    this.dirty = true;
  }

  /** Járatsűrítés (+1) vagy ritkítás (−1). */
  adjustLine(line: number, delta: 1 | -1): string | null {
    const l = this.lines[line];
    const rk = reserveKey(l.mode);
    if (!rk || l.temp) return 'Pótlóbusz-vonalon nem lehet.';
    if (delta > 0) {
      if (this.t < this.boostReady) return 'Még töltődik.';
      if (this.reserves[rk] < 1) return 'Nincs tartalék.';
      this.reserves[rk]--;
      this.spawnVehicle(line, 0);
      this.boostReady = this.t + C.BOOST_COOLDOWN;
    } else {
      const v = this.vehicles.find((x) => x.line === line && !x.retire && !x.broken);
      if (!v || this.activeVehicles(l) <= 1) return 'Nincs elvehető jármű.';
      v.retire = 1;
    }
    this.dirty = true;
    return null;
  }

  /** Utastájékoztatás egy megállóban. */
  announce(s: number): string | null {
    if (this.t < this.announceReady) return 'A bemondó még rekedt.';
    this.announceReady = this.t + this.announceCooldown;
    this.redirect(s, this.announceStrength, 0.5);
    this.cityAnger = Math.max(0, this.cityAnger - 1);
    this.events.push({ kind: 'info', text: fill(this.rng.pick(ANNOUNCE_TEXT), this.net.stations[s].name) });
    return null;
  }

  /** Utastájékoztatás egy vonal összes megállójában (gyengébb hatással). */
  announceLine(line: number): string | null {
    if (this.t < this.announceReady) return 'A bemondó még rekedt.';
    this.announceReady = this.t + this.announceCooldown;
    const l = this.lines[line];
    for (const s of l.stops) this.redirect(s, this.announceStrength / 2, 0.75);
    this.cityAnger = Math.max(0, this.cityAnger - 1);
    this.events.push({ kind: 'info', text: fill(this.rng.pick(ANNOUNCE_TEXT), `${l.name} vonal`) });
    return null;
  }

  /** A várakozók egy részét közeli, jobb alternatívát kínáló megállóba tereli, és nyugtat. */
  private redirect(s: number, strength: number, calm: number) {
    const R = this.routing, w = this.waiting[s], p = this.stPt(s);
    const near: [number, number][] = [];
    for (let o = 0; o < this.N; o++) {
      if (o === s) continue;
      const d = dist(p, this.stPt(o));
      if (d < 1.3) near.push([o, d / C.WALK_SPEED]);
    }
    for (let t = 0; t < this.N; t++) {
      if (w[t] < 0.5 || t === s) continue;
      const here = R.stationDist(s, t);
      let best = -1, bestC = isFinite(here) ? here * 1.25 + 3 : Infinity;
      for (const [o, walk] of near) {
        const c = walk + (o === t ? 0 : R.stationDist(o, t));
        if (c < bestC) { bestC = c; best = o; }
      }
      if (best < 0) continue;
      const x = w[t] * strength;
      w[t] -= x;
      if (best === t) this.delivered += x; else this.waiting[best][t] += x;
    }
    this.stationAnger[s] *= calm; this.stationBump[s] *= calm;
  }

  chooseUpgrade(key: string) {
    if (!this.pendingUpgrade?.includes(key)) return;
    this.pendingUpgrade = null;
    this.upgradesTaken.push(key);
    switch (key) {
      case 'reserve_metro': this.reserves.metro++; break;
      case 'reserve_tram': this.reserves.tram += 2; break;
      case 'reserve_bus': this.busPool += 2; this.busPoolMax += 2; this.reserves.bus++; break;
      case 'faster_units': this.unitSpeedMul *= 1.3; this.unitWorkMul *= 0.7; break;
      case 'more_mechanics': case 'more_police': {
        const kind = key === 'more_mechanics' ? 'mechanic' : 'police';
        const home = this.units.find((u) => u.kind === kind)!.home;
        this.units.push({ id: this.units.length, kind, home, x: home[0], z: home[1], ang: 0, state: 'idle', path: null, d: 0, anomaly: null, station: null, work: 0 });
        break;
      }
      case 'big_buses': this.busCapMul *= 1.4; break;
      case 'pr': this.announceCooldown *= 0.6; this.announceStrength = Math.min(0.6, this.announceStrength + 0.1); break;
      case 'more_drivers': this.driversMax++; this.drivers++; this.driverRegen *= 0.7; break;
      case 'reserve_rail': this.reserves.rail++; this.reserves.volan++; break;
    }
    this.events.push({ kind: 'info', text: `Fejlesztés: ${UPGRADE_TEXT[key].title}` });
  }
}

function fill(s: string, x: string) { return s.replace('{X}', x); }
function mkPath(p: Vec2[]) {
  const cum = [0];
  for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + dist(p[i - 1], p[i]));
  return { pts: p, cum };
}
export function modeName(m: Mode) { return MODE_NAME[m]; }
