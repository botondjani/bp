// Domborzat: a pesti oldal sík, a budai oldal dombos (Vár, Gellért-hegy, Rózsadomb, Budai-hegyek).
// Bemenet km-ben, kimenet világegységben (magasság).
import type { Net } from '../sim/network';
import type { Mode } from '../sim/network';

export const WATER_Y = -1.4;
export const DECK_Y = 1.9;          // hídpálya teteje
const ss = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Vár-hegy: elnyújtott fennsík
const CASTLE = { cx: -1.365, cz: -0.175, ux: -0.467, uz: -0.884, half: 0.5, w: 0.12, h: 9 };
export const GELLERT = { x: -0.8, z: 1.22, r: 0.42, h: 23 };

export class Terrain {
  constructor(private net: Net) {}

  /** A Duna fél-szélessége, sima átmenettel a Margit-sziget körül. */
  hw(z: number) {
    const r = this.net.river;
    const [z0, z1] = r.islandZ, k = 0.35;
    const t = Math.min(ss(0, 1, (z - z0) / k), ss(0, 1, (z1 - z) / k));
    return r.halfWidth + (r.islandHalfWidth - r.halfWidth) * t;
  }

  inWater(x: number, z: number) {
    if (this.onIsland(x, z)) return false;
    return Math.abs(x - this.net.riverX(z)) < this.hw(z);
  }

  onIsland(x: number, z: number) {
    const p = this.net.def.island;
    let inside = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      if ((p[i][1] > z) !== (p[j][1] > z) && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) inside = !inside;
    }
    return inside;
  }

  castleF(x: number, z: number) {
    const dx = x - CASTLE.cx, dz = z - CASTLE.cz;
    const along = dx * CASTLE.ux + dz * CASTLE.uz;
    const perp = Math.abs(dx * -CASTLE.uz + dz * CASTLE.ux);
    return ss(CASTLE.w + 0.13, CASTLE.w, perp) * ss(CASTLE.half + 0.14, CASTLE.half, Math.abs(along));
  }

  /** Talajmagasság a szárazföldön. */
  h(x: number, z: number): number {
    const bank = this.net.riverX(z) - this.hw(z);
    if (x > bank) return 0; // Pest és a meder
    const d = bank - x;
    const near = ss(0.12, 0.45, d);
    // a Budai-hegyek északon és nyugaton; Dél-Buda (Kelenföld, Újbuda) sík
    let h = near * ss(0.6, 3.5, d) * ss(3.2, 1.2, z + 0.25 * Math.max(0, -x - 5)) * (16 + 6 * Math.sin(z * 1.7 + 0.8) + 4 * Math.sin(x * 2.3 + z * 0.9));
    h = Math.max(h, CASTLE.h * this.castleF(x, z));
    const g = Math.hypot(x - GELLERT.x, z - GELLERT.z) / GELLERT.r;
    if (g < 1) h = Math.max(h, GELLERT.h * (Math.cos(g * Math.PI) + 1) / 2); // harang alakú, a rakpart mellett
    const rz = Math.hypot(x + 1.75, z + 2.35) / 0.65;
    if (rz < 1) h = Math.max(h, 11 * (1 - rz * rz) * near);
    return h;
  }

  /** Vonalak, járművek magassága: hídon a pálya, metró a folyó alatt (alagút). */
  lineY(mode: Mode, x: number, z: number): number {
    const lift = mode === 'metro' ? 0.25 : mode === 'rail' ? 0.3 : mode === 'tram' ? 0.4 : 0.55;
    if (this.inWater(x, z)) return mode === 'metro' ? WATER_Y - 1.5 : DECK_Y + lift - 0.2;
    return (this.onIsland(x, z) ? 0.2 : this.h(x, z)) + lift;
  }

  /** Talaj (sziget és meder figyelembevételével). */
  groundY(x: number, z: number) {
    if (this.onIsland(x, z)) return 0.2;
    if (this.inWater(x, z)) return DECK_Y;
    return this.h(x, z);
  }
}
