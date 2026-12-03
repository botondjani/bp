// Hálózat betöltése és geometria (tiszta logika, DOM nélkül).
export type Vec2 = [number, number];
export type Mode = 'metro' | 'tram' | 'trolley' | 'bus' | 'volan' | 'rail' | 'replacement';

/** Járművek alapszíne típusonként. */
export const MODE_COLOR: Record<Mode, string> = {
  metro: '#8e44ad', tram: '#ffd200', trolley: '#e2231a', bus: '#1e6fd9', volan: '#ff8c1a', rail: '#7d8b99', replacement: '#00b3b3',
};
export const MODE_NAME: Record<Mode, string> = {
  metro: 'metró', tram: 'villamos', trolley: 'troli', bus: 'busz', volan: 'Volánbusz', rail: 'vonat', replacement: 'pótlóbusz',
};

export interface StationDef { id: string; name: string; x: number; z: number; w: number; island?: boolean; external?: boolean }
export interface BridgeDef { id: string; name: string; a: Vec2; b: Vec2; mid?: Vec2 }
export interface LineDef {
  id: string; name: string; mode: Mode; color: string; capacity: number; speed: number; headway: number;
  stops: string[]; segments?: Record<string, { bridge?: string; via?: Vec2[] }>;
}
export interface DepotDef { id: string; kind: 'mechanic' | 'police'; name: string; x: number; z: number }
export interface NetworkDef {
  stations: StationDef[]; bridges: BridgeDef[]; lines: LineDef[]; depots: DepotDef[];
  river: { points: Vec2[]; halfWidth: number; islandHalfWidth: number; islandZ: Vec2 };
  border: Vec2[];
  island: Vec2[]; landmarks: { id: string; name: string; x: number; z: number; r: number }[];
}

export class Net {
  stations: StationDef[];
  index = new Map<string, number>();
  bridges: BridgeDef[];
  river: NetworkDef['river'];
  private riverPts: Vec2[];

  constructor(public def: NetworkDef) {
    this.stations = def.stations;
    def.stations.forEach((s, i) => this.index.set(s.id, i));
    this.bridges = def.bridges;
    this.river = def.river;
    this.riverPts = [...def.river.points].sort((a, b) => a[1] - b[1]);
  }

  st(id: string): number {
    const i = this.index.get(id);
    if (i === undefined) throw new Error(`Ismeretlen megálló: ${id}`);
    return i;
  }

  /** A Duna középvonalának x koordinátája adott z-nél. */
  riverX(z: number): number {
    const p = this.riverPts;
    if (z <= p[0][1]) return p[0][0];
    for (let i = 1; i < p.length; i++) {
      if (z <= p[i][1]) {
        const t = (z - p[i - 1][1]) / (p[i][1] - p[i - 1][1]);
        return p[i - 1][0] + t * (p[i][0] - p[i - 1][0]);
      }
    }
    return p[p.length - 1][0];
  }

  riverHalfWidth(z: number): number {
    const [z0, z1] = this.river.islandZ;
    return z > z0 && z < z1 ? this.river.islandHalfWidth : this.river.halfWidth;
  }

  /** -1 = Buda, +1 = Pest */
  side(p: Vec2): number { return p[0] < this.riverX(p[1]) ? -1 : 1; }

  /** Közúti útvonal két pont között: ha átkel a Dunán, a legközelebbi nyitott hídon. */
  roadPath(a: Vec2, b: Vec2, closed: Set<string>): Vec2[] | null {
    if (this.side(a) === this.side(b)) return [a, b];
    let best: Vec2[] | null = null, bestLen = Infinity;
    for (const br of this.bridges) {
      if (closed.has(br.id)) continue;
      const [e1, e2] = this.side(br.a) === this.side(a) ? [br.a, br.b] : [br.b, br.a];
      const len = dist(a, e1) + dist(e1, e2) + dist(e2, b);
      if (len < bestLen) { bestLen = len; best = [a, e1, e2, b]; }
    }
    return best;
  }
}

export function dist(a: Vec2, b: Vec2): number { return Math.hypot(a[0] - b[0], a[1] - b[1]); }

/** Vonalgeometria: polyline + megállók távolsága a polyline mentén. */
export interface LineGeom { pts: Vec2[]; cum: number[]; stopD: number[]; segBridge: (string | null)[]; L: number }

export function buildGeom(stopPts: Vec2[], segs: { bridge?: string | null; via?: Vec2[] }[], net: Net): LineGeom {
  const pts: Vec2[] = [stopPts[0]];
  const stopIdx = [0];
  const segBridge: (string | null)[] = [];
  for (let i = 0; i < stopPts.length - 1; i++) {
    const a = stopPts[i], b = stopPts[i + 1];
    const sd = segs[i] ?? {};
    let mid: Vec2[] = [];
    if (sd.via) mid = sd.via;
    else if (sd.bridge) {
      const br = net.bridges.find((x) => x.id === sd.bridge)!;
      mid = dist(a, br.a) < dist(a, br.b) ? [br.a, br.b] : [br.b, br.a];
      if (br.mid) mid.splice(1, 0, br.mid);
    }
    pts.push(...mid, b);
    stopIdx.push(pts.length - 1);
    segBridge.push(sd.bridge ?? null);
  }
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
  return { pts, cum, stopD: stopIdx.map((i) => cum[i]), segBridge, L: cum[cum.length - 1] };
}

/** Pont és irányszög a polyline mentén d távolságnál. */
export function pointAt(g: { pts: Vec2[]; cum: number[] }, d: number): { x: number; z: number; ang: number } {
  const { pts, cum } = g;
  d = Math.max(0, Math.min(cum[cum.length - 1], d));
  let lo = 0, hi = cum.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= d) lo = m; else hi = m; }
  const seg = cum[hi] - cum[lo] || 1;
  const t = (d - cum[lo]) / seg;
  const a = pts[lo], b = pts[hi];
  return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
}
