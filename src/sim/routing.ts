// Legrövidebb utak (átszállással) a hálózati gráfon.
// Csúcsok: megállók (0..N-1) + „járművön” csúcsok (vonal, megállóindex, irány).
import { BOARD_PENALTY, DWELL } from './config';

export interface RouteLine {
  active: boolean; n: number; stops: number[]; segTime: number[]; blocked: boolean[]; wait: number;
}

export class Routing {
  nodes: number;
  /** onv[line][i*2 + (dir>0?0:1)] */
  onv: number[][] = [];
  /** dist[t*nodes + v] = idő v-ből t megállóig */
  dist: Float64Array;

  constructor(public N: number, lines: RouteLine[]) {
    let id = N;
    for (const l of lines) {
      const a: number[] = [];
      for (let i = 0; i < l.n * 2; i++) a.push(l.active ? id++ : -1);
      this.onv.push(a);
    }
    this.nodes = id;
    // fordított szomszédsági lista: rev[v] = [u, költség]... (u -> v él)
    const rev: number[][] = Array.from({ length: this.nodes }, () => []);
    const edge = (u: number, v: number, c: number) => { rev[v].push(u, c); };
    lines.forEach((l, li) => {
      if (!l.active) return;
      const o = this.onv[li];
      for (let i = 0; i < l.n; i++) {
        const s = l.stops[i];
        for (const d of [1, -1]) {
          const v = o[i * 2 + (d > 0 ? 0 : 1)];
          edge(v, s, 0); // leszállás
          const seg = d > 0 ? i : i - 1;
          if (seg < 0 || seg >= l.n - 1 || l.blocked[seg]) continue;
          if (isFinite(l.wait)) edge(s, v, BOARD_PENALTY + l.wait); // felszállás
          const j = i + d;
          edge(v, o[j * 2 + (d > 0 ? 0 : 1)], l.segTime[seg] + DWELL);
        }
      }
    });
    this.dist = new Float64Array(N * this.nodes).fill(Infinity);
    const V = this.nodes;
    const done = new Uint8Array(V);
    for (let t = 0; t < N; t++) {
      const D = this.dist.subarray(t * V, (t + 1) * V);
      done.fill(0);
      D[t] = 0;
      const heap: [number, number][] = [[0, t]]; // [kulcs, csúcs], lusta törléssel
      while (heap.length) {
        const v = popMin(heap)[1];
        if (done[v]) continue;
        done[v] = 1;
        const r = rev[v];
        for (let k = 0; k < r.length; k += 2) {
          const u = r[k], nd = D[v] + r[k + 1];
          if (nd < D[u]) { D[u] = nd; pushHeap(heap, [nd, u]); }
        }
      }
    }
  }

  stationDist(s: number, t: number): number { return this.dist[t * this.nodes + s]; }
  onvDist(line: number, i: number, dir: number, t: number): number {
    const v = this.onv[line]?.[i * 2 + (dir > 0 ? 0 : 1)];
    return v === undefined || v < 0 ? Infinity : this.dist[t * this.nodes + v];
  }
}

type HE = [number, number];
function pushHeap(h: HE[], e: HE) {
  h.push(e);
  let i = h.length - 1;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (h[p][0] <= h[i][0]) break;
    [h[p], h[i]] = [h[i], h[p]]; i = p;
  }
}
function popMin(h: HE[]): HE {
  const top = h[0], last = h.pop()!;
  if (h.length) {
    h[0] = last;
    let i = 0;
    for (;;) {
      const l = 2 * i + 1, r = l + 1;
      let m = i;
      if (l < h.length && h[l][0] < h[m][0]) m = l;
      if (r < h.length && h[r][0] < h[m][0]) m = r;
      if (m === i) break;
      [h[m], h[i]] = [h[i], h[m]]; i = m;
    }
  }
  return top;
}
