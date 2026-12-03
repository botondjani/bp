// Statikus low-poly Budapest: talaj, Duna, Margit-sziget, hidak, épületek, tájékozódási pontok.
import * as THREE from 'three';
import type { Sim } from '../sim/sim';
import type { Vec2 } from '../sim/network';

export const S = 100; // 1 km = 100 egység

const flat = (color: number | string, extra: THREE.MeshLambertMaterialParameters = {}) =>
  new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });

export interface City {
  group: THREE.Group;
  bridges: Map<string, THREE.Mesh[]>;
  ground: THREE.Mesh;
  buildingMat: THREE.MeshLambertMaterial;
}

export function buildCity(sim: Sim): City {
  const g = new THREE.Group();
  const net = sim.net;

  // talaj
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), flat(0xd9d3c3));
  ground.rotation.x = -Math.PI / 2;
  g.add(ground);

  // parkok
  const park = (x: number, z: number, w: number, d: number, rot = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w * S, d * S), flat(0x9cc98a));
    m.rotation.set(-Math.PI / 2, 0, rot);
    m.position.set(x * S, 0.05, z * S);
    g.add(m);
  };
  park(2.35, -2.0, 1.0, 0.9, 0.4);   // Városliget
  park(3.75, 2.7, 1.1, 0.8);         // Népliget
  park(-0.95, 1.35, 0.9, 0.7);       // Gellért-hegy alja

  // Duna szalag
  const pos: number[] = [];
  const idx: number[] = [];
  let n = 0;
  for (let z = -13; z <= 13.001; z += 0.08) {
    const cx = net.riverX(z);
    const hw = smoothHW(sim, z);
    pos.push((cx - hw) * S, 0.1, z * S, (cx + hw) * S, 0.1, z * S);
    if (n > 0) { const a = (n - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    n++;
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  rg.setIndex(idx);
  rg.computeVertexNormals();
  g.add(new THREE.Mesh(rg, flat(0x4f8fc0, { side: THREE.DoubleSide })));

  // Margit-sziget
  const shape = new THREE.Shape(net.def.island.map(([x, z]) => new THREE.Vector2(x * S, -z * S)));
  const isl = new THREE.Mesh(new THREE.ShapeGeometry(shape), flat(0x86bf6f));
  isl.rotation.x = -Math.PI / 2;
  isl.position.y = 0.2;
  g.add(isl);
  // fák a szigeten
  const treeGeo = new THREE.ConeGeometry(2.2, 6, 5);
  const trees = new THREE.InstancedMesh(treeGeo, flat(0x3f7f3a), 60);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 60; i++) {
    const z = -1.95 - (i / 60) * 2.3;
    const cx = net.riverX(z) + 0.1 * Math.sin(i * 2.3);
    m4.makeTranslation((cx + 0.04 * Math.cos(i * 5.1)) * S, 3, z * S);
    trees.setMatrixAt(i, m4);
  }
  g.add(trees);

  // hidak
  const bridges = new Map<string, THREE.Mesh[]>();
  for (const b of net.bridges) {
    const pts: Vec2[] = b.mid ? [b.a, b.mid, b.b] : [b.a, b.b];
    const parts: THREE.Mesh[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const deck = box(pts[i], pts[i + 1], 3.2, 0.8, 1.3, flat(0x8a8f96));
      g.add(deck); parts.push(deck);
    }
    if (b.id === 'lanchid') { // két kőkapu
      for (const t of [0.25, 0.75]) {
        const p = lerp2(b.a, b.b, t);
        const tower = new THREE.Mesh(new THREE.BoxGeometry(2.4, 9, 4.6), flat(0xc9b38a));
        tower.position.set(p[0] * S, 4.5, p[1] * S);
        g.add(tower);
      }
    }
    bridges.set(b.id, parts);
  }

  // dombok
  const hill = (x: number, z: number, r: number, h: number, color = 0x7fae6a) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r * S, h, 9, 2), flat(color));
    m.position.set(x * S, h / 2, z * S);
    g.add(m);
    return m;
  };
  hill(-0.95, 1.3, 0.38, 26);              // Gellért-hegy
  const statue = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1, 6, 6), flat(0xdddddd));
  statue.position.set(-0.95 * S, 29, 1.3 * S);
  g.add(statue);
  const castleHill = new THREE.Mesh(new THREE.BoxGeometry(0.22 * S, 8, 0.75 * S), flat(0x8fb27a));
  castleHill.position.set(-1.25 * S, 4, -0.1 * S);
  castleHill.rotation.y = 0.15;
  g.add(castleHill);
  hill(-3.8, -1.7, 1.1, 22, 0x9dbb84);     // Budai-hegyek
  hill(-4.0, 1.7, 0.9, 18, 0x9dbb84);

  // Budavári Palota
  const palace = new THREE.Group();
  palace.add(mk(new THREE.BoxGeometry(14, 7, 5), 0xd8c9a3, 0, 3.5, 0));
  palace.add(mk(new THREE.CylinderGeometry(2.4, 2.8, 4, 8), 0x6f9a87, 0, 8.5, 0));
  palace.add(mk(new THREE.SphereGeometry(2.4, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), 0x6f9a87, 0, 10.5, 0));
  palace.position.set(-1.2 * S, 8, 0.25 * S);
  palace.rotation.y = 0.2;
  g.add(palace);

  // Parlament
  const parl = new THREE.Group();
  parl.add(mk(new THREE.BoxGeometry(5, 5, 26), 0xeee6d2, 0, 2.5, 0));
  parl.add(mk(new THREE.BoxGeometry(5.5, 2, 26.5), 0xb0463b, 0, 6, 0));
  parl.add(mk(new THREE.CylinderGeometry(3, 3.4, 5, 10), 0xeee6d2, 0, 7.5, 0));
  parl.add(mk(new THREE.ConeGeometry(3.4, 7, 10), 0xb0463b, 0, 13.5, 0));
  for (const dz of [-9, -4, 4, 9]) parl.add(mk(new THREE.ConeGeometry(0.7, 5, 6), 0xeee6d2, 0, 8.5, dz));
  const pl = net.def.landmarks.find((l) => l.id === 'parlament')!;
  parl.position.set(pl.x * S, 0, pl.z * S);
  parl.rotation.y = 0.3;
  g.add(parl);

  // Bazilika
  const baz = new THREE.Group();
  baz.add(mk(new THREE.BoxGeometry(8, 6, 11), 0xe3d7bd, 0, 3, 0));
  baz.add(mk(new THREE.CylinderGeometry(2.6, 2.6, 4, 10), 0xe3d7bd, 0, 8, 0));
  baz.add(mk(new THREE.SphereGeometry(2.8, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0x5e8a74, 0, 10, 0));
  for (const dx of [-3, 3]) {
    baz.add(mk(new THREE.BoxGeometry(2, 10, 2), 0xe3d7bd, dx, 5, 5));
    baz.add(mk(new THREE.ConeGeometry(1.4, 3, 4), 0x5e8a74, dx, 11.5, 5));
  }
  const bl = net.def.landmarks.find((l) => l.id === 'bazilika')!;
  baz.position.set(bl.x * S, 0, bl.z * S);
  g.add(baz);

  // épületek (InstancedMesh)
  const segs: [Vec2, Vec2][] = [];
  for (const l of sim.lines) for (let i = 1; i < l.geom.pts.length; i++) segs.push([l.geom.pts[i - 1], l.geom.pts[i]]);
  const avoid: [number, number, number][] = [
    ...net.def.landmarks.map((l) => [l.x, l.z, 0.22] as [number, number, number]),
    [2.35, -2.0, 0.55], [3.75, 2.7, 0.6], [-3.6, -1.6, 1.25], [-3.9, 1.6, 1.05], [-1.25, -0.1, 0.35],
  ];
  const rnd = mulberry(42);
  const mats: THREE.Matrix4[] = [];
  const cols: THREE.Color[] = [];
  const step = 0.11;
  for (let x = -4.5; x <= 7.8; x += step) for (let z = -7.6; z <= 4.8; z += step) {
    const px = x + (rnd() - 0.5) * 0.03, pz = z + (rnd() - 0.5) * 0.03;
    const r = Math.hypot(px - 0.3, pz + 0.3);
    const dens = r < 2.2 ? 0.9 : r < 4 ? 0.65 : 0.35;
    if (rnd() > dens) continue;
    if (Math.abs(px - net.riverX(pz)) < smoothHW(sim, pz) + 0.07) continue;
    if (avoid.some(([ax, az, ar]) => Math.hypot(px - ax, pz - az) < ar)) continue;
    if (segs.some(([a, b]) => segDist(px, pz, a, b) < 0.075)) continue;
    if (sim.net.stations.some((s) => Math.hypot(px - s.x, pz - s.z) < 0.09)) continue;
    const buda = net.side([px, pz]) < 0;
    const hgt = (buda ? 2.5 : 4) + rnd() * (r < 2.5 ? 7 : 4);
    const w = (0.05 + rnd() * 0.035) * S, d = (0.05 + rnd() * 0.035) * S;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(px * S, hgt / 2, pz * S),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (rnd() - 0.5) * 0.3),
      new THREE.Vector3(w, hgt, d),
    );
    mats.push(m);
    const palette = buda ? [0xe8d9b8, 0xd8c7a8, 0xefe6d3, 0xc9b79a] : [0xe6dccb, 0xd5c8b4, 0xc4b8a5, 0xefe2c4, 0xd9cdb8];
    cols.push(new THREE.Color(palette[Math.floor(rnd() * palette.length)]));
  }
  const buildingMat = flat(0xffffff, { emissive: new THREE.Color(0x000000) });
  const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), buildingMat, mats.length);
  mats.forEach((m, i) => { bm.setMatrixAt(i, m); bm.setColorAt(i, cols[i]); });
  g.add(bm);

  return { group: g, bridges, ground, buildingMat };
}

function smoothHW(sim: Sim, z: number) {
  const r = sim.net.river;
  const [z0, z1] = r.islandZ, k = 0.35;
  const t = Math.min(smooth((z - z0) / k), smooth((z1 - z) / k));
  return r.halfWidth + (r.islandHalfWidth - r.halfWidth) * t;
}
const smooth = (x: number) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };
const lerp2 = (a: Vec2, b: Vec2, t: number): Vec2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

function mk(geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number) {
  const m = new THREE.Mesh(geo, flat(color));
  m.position.set(x, y, z);
  return m;
}

/** Két pont közé feszített doboz (híd, vonalszakasz). */
export function box(a: Vec2, b: Vec2, width: number, height: number, y: number, mat: THREE.Material) {
  const dx = (b[0] - a[0]) * S, dz = (b[1] - a[1]) * S;
  const len = Math.hypot(dx, dz);
  const m = new THREE.Mesh(new THREE.BoxGeometry(len, height, width), mat);
  m.position.set(((a[0] + b[0]) / 2) * S, y, ((a[1] + b[1]) / 2) * S);
  m.rotation.y = -Math.atan2(dz, dx);
  return m;
}

function segDist(px: number, pz: number, a: Vec2, b: Vec2) {
  const vx = b[0] - a[0], vz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((px - a[0]) * vx + (pz - a[1]) * vz) / (vx * vx + vz * vz || 1)));
  return Math.hypot(px - a[0] - t * vx, pz - a[1] - t * vz);
}

function mulberry(seed: number) {
  return () => {
    let t = (seed = (seed + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
