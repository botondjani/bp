// Ikonikus épületek és hidak low-poly 3D-ben. Egység: 1 = 10 m (függőlegesen enyhén túlzott).
import * as THREE from 'three';
import type { Net, Vec2 } from '../sim/network';
import { Kit, tiles } from './kit';
import { DECK_Y, Terrain, WATER_Y } from './terrain';

const S = 100;
const STONE = 0xefe7d4, PARL_ROOF = 0x9c3f33, COPPER = 0x5f9483, SAND = 0xe2d3ae, GOLD = 0xd4a52c, BRONZE = 0x587a62;
const ZSOLNAY = [0xd9a441, 0x3d7a4f, 0x8b3a2b, 0xe6c36a, 0x2f5d7a];

type LM = { x: number; z: number };

export function buildLandmarks(net: Net, ter: Terrain): { mesh: THREE.Mesh; decks: Map<string, THREE.Mesh[]> } {
  const k = new Kit();
  const lm = (id: string): LM => net.def.landmarks.find((l) => l.id === id)!;
  const at = (p: LM, ry: number, fn: () => void, dy = 0, s = 1) => {
    k.push(p.x * S, ter.h(p.x, p.z) + dy, p.z * S, ry, s); fn(); k.pop();
  };

  at(lm('parlament'), -0.33, () => parliament(k));
  at(lm('bazilika'), 0, () => basilica(k));
  at(lm('var'), -2.655, () => palace(k));
  at(lm('matyas'), -0.15, () => matthias(k));
  fishermansBastion(k, ter);
  gellert(k, ter);
  at(lm('hosok'), 0.75, () => heroesSquare(k));
  at(lm('nyugati_pu'), 0, () => nyugati(k), 0, 1.4);
  at(lm('keleti_pu'), Math.PI / 2, () => keleti(k), 0, 1.4);
  at(lm('vasarcsarnok'), 0, () => marketHall(k), 0, 1.3);
  at(lm('zsinagoga'), 0.4, () => synagogue(k), 0, 1.4);
  at(lm('viztorony'), 0, () => waterTower(k), 0.2);

  const decks = new Map<string, THREE.Mesh[]>();
  for (const b of net.bridges) decks.set(b.id, bridge(k, b.id, b.mid ? [b.a, b.mid, b.b] : [b.a, b.b]));
  return { mesh: k.mesh(), decks };
}

// ---------------------------------------------------------------- Országház
function parliament(k: Kit) {
  const W = STONE, R = PARL_ROOF, D = 0x5a4e42, B = 0xd5ccb6;
  k.box(14, 0.8, 29, 0, 0, 0, B);                                   // lábazat
  k.box(4, 5.5, 27, -4, 0.8, 0, W); k.gable(4.4, 3.2, 27, -4, 6.3, 0, R); // Duna felőli szárny
  k.box(3.5, 5, 24, 4, 0.8, 0, W); k.gable(3.9, 2.6, 24, 4, 5.8, 0, R);   // hátsó szárny
  for (const z of [-11.5, -5.5, 5.5, 11.5]) { k.box(4.6, 5, 2.4, 0, 0.8, z, W); k.gable(2.8, 2, 4.6, 0, 5.8, z, R, Math.PI / 2); }
  // ablaksorok és lizénák a Duna felőli homlokzaton
  for (const y of [2.1, 4.3]) k.box(0.1, 1, 25.5, -6.04, y, 0, D);
  for (let z = -12.6; z <= 12.7; z += 1.4) { k.box(0.3, 5.3, 0.25, -6.1, 0.8, z, W); k.cone(0.16, 1.9, 4, -6.1, 6.3, z, W); }
  // középrizalit
  k.box(1.6, 7.5, 7, -6.6, 0.8, 0, W); k.gable(7.4, 2.4, 1.8, -6.6, 8.3, 0, R, Math.PI / 2);
  for (const z of [-3.2, 3.2]) { k.box(1.2, 10.5, 1.2, -6.8, 0.8, z, W); k.cone(0.9, 4, 8, -6.8, 11.3, z, R); }
  // saroktornyok
  for (const z of [-13.4, 13.4]) for (const x of [-5.6, 5.2]) { k.box(1.8, 8.2, 1.8, x, 0.8, z, W); k.cone(1.4, 3.6, 4, x, 9, z, R); }
  // kupolacsarnok: dob, oszlopos gyűrű, bordás kupola, lanterna, csúcs
  k.box(8, 8, 8, 0, 0.8, 0, W);
  k.cyl(3.3, 3.5, 4.2, 16, 0, 8.8, 0, W);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    k.box(0.35, 4.2, 0.35, Math.cos(a) * 3.55, 8.8, Math.sin(a) * 3.55, B);
    k.cone(0.22, 2.2, 4, Math.cos(a) * 3.7, 13, Math.sin(a) * 3.7, W);
  }
  k.cyl(3.6, 3.6, 0.4, 16, 0, 13, 0, B);
  k.dome(3.5, 16, 0, 13.4, 0, R, 1.75);
  k.cyl(0.7, 0.8, 1.6, 8, 0, 19.3, 0, W);
  k.cone(0.65, 4.2, 8, 0, 20.9, 0, R);
  k.cyl(0.05, 0.05, 0.8, 4, 0, 25.1, 0, GOLD);
}

// ---------------------------------------------------------------- Bazilika
function basilica(k: Kit) {
  const C = 0xe6dbc1, G = 0x4f7468, Rf = 0x8a6d5a, Dk = 0x4a4438;
  k.box(11, 1, 11, 0, 0, 0, 0xd2c7ad);
  k.box(10, 6, 4.6, 0, 1, 0, C); k.box(4.6, 6, 10, 0, 1, 0, C);
  k.gable(4.9, 1.8, 10, 0, 7, 0, Rf); k.gable(4.9, 1.8, 10, 0, 7, 0, Rf, Math.PI / 2);
  k.cyl(2.6, 2.7, 3.2, 16, 0, 7, 0, C);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; k.cyl(0.14, 0.14, 2.8, 5, Math.cos(a) * 2.9, 7.2, Math.sin(a) * 2.9, C); }
  k.cyl(3.0, 3.0, 0.35, 16, 0, 10.1, 0, C);
  k.dome(2.8, 16, 0, 10.45, 0, G, 1.35);
  k.cyl(0.55, 0.6, 1.5, 8, 0, 14.1, 0, C); k.dome(0.6, 8, 0, 15.6, 0, G, 1.3); k.cyl(0.07, 0.07, 1.2, 4, 0, 16.3, 0, GOLD);
  for (const z of [-3.6, 3.6]) {                                  // két harangtorony a homlokzaton
    k.box(2.1, 10, 2.1, -4, 1, z, C);
    k.box(1.7, 2, 1.7, -4, 11, z, C);
    k.box(1.75, 1.1, 0.6, -4, 11.4, z, Dk); k.box(0.6, 1.1, 1.75, -4, 11.4, z, Dk);
    k.dome(0.95, 8, -4, 13, z, G, 1.6); k.cyl(0.06, 0.06, 1, 4, -4, 14.5, z, GOLD);
  }
  for (let z = -2.2; z <= 2.21; z += 0.88) k.cyl(0.24, 0.24, 4.6, 8, -5.7, 1, z, C); // portikusz
  k.box(1.2, 0.6, 5.6, -5.7, 5.6, 0, C); k.gable(5.6, 1.6, 1.2, -5.7, 6.2, 0, C, Math.PI / 2);
}

// ---------------------------------------------------------------- Budavári Palota
function palace(k: Kit) {
  const Y = SAND, Rf = 0x5d7a73, P = 0xf2e6c6;
  k.box(6.5, 6, 7, 0, 0, 0, Y);
  k.cyl(2.2, 2.3, 2.6, 12, 0, 6, 0, Y);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; k.cyl(0.13, 0.13, 2.4, 5, Math.cos(a) * 2.45, 6, Math.sin(a) * 2.45, P); }
  k.dome(2.4, 12, 0, 8.6, 0, COPPER, 1.5);
  k.cyl(0.5, 0.6, 1.2, 8, 0, 12.1, 0, Y); k.cone(0.4, 2, 8, 0, 13.3, 0, COPPER);
  for (const s of [-1, 1]) {
    k.box(5.2, 4.6, 10, 0, 0, s * 8.5, Y);
    k.gable(5.4, 1.8, 10.2, 0, 4.6, s * 8.5, Rf);
    k.box(4, 4.2, 6, 4.8, 0, s * 6, Y); k.gable(4.2, 1.5, 6.2, 4.8, 4.2, s * 6, Rf);
    k.box(2.6, 5.4, 2.6, 0, 0, s * 13.6, Y); k.dome(1.3, 8, 0, 5.4, s * 13.6, COPPER, 1.2);
  }
  for (let z = -12.6; z <= 12.7; z += 1.35) k.box(0.25, 4.2, 0.3, -2.75, 0.2, z, P);   // lizénák
  k.box(1.3, 1.1, 27, -3.9, -0.4, 0, 0xcdbf9c);                                       // terasz
  for (let z = -12.5; z <= 12.6; z += 1.0) k.box(0.15, 0.6, 0.15, -4.4, 0.7, z, P);   // korlát
  // Habsburg-lépcső / támfal a Duna felé
  k.box(2.6, 9, 30, -5.4, -9, 0, 0xc4b28e);
}

// ---------------------------------------------------------------- Mátyás-templom
function matthias(k: Kit) {
  const W = 0xebe3cf, roof = tiles(ZSOLNAY, 3);
  k.box(8, 4.2, 3.4, 0, 0, 0, W); k.gable(3.6, 3.4, 8.2, 0, 4.2, 0, roof, Math.PI / 2);
  k.box(2.8, 4.2, 6, 1.8, 0, 0, W); k.gable(3, 2.8, 6.2, 1.8, 4.2, 0, roof);
  k.cyl(1.5, 1.6, 4, 7, 4.3, 0, 0, W); k.cone(1.7, 2.6, 7, 4.3, 4, 0, roof);           // szentély
  k.box(1.8, 7.6, 1.8, -3.4, 0, -1.9, W);                                                // Mátyás-torony
  k.cyl(0.8, 0.9, 2.6, 8, -3.4, 7.6, -1.9, W);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.78; k.cone(0.18, 1.6, 4, -3.4 + Math.cos(a) * 1.1, 7.6, -1.9 + Math.sin(a) * 1.1, W); }
  k.cone(0.9, 5, 8, -3.4, 10.2, -1.9, 0x8f7c5a);
  k.cyl(0.03, 0.03, 0.7, 3, -3.4, 15.2, -1.9, GOLD);
  k.box(1.1, 4.4, 1.1, -3.6, 0, 1.9, W); k.cone(0.8, 2.4, 8, -3.6, 4.4, 1.9, roof);      // Béla-torony
}

// ---------------------------------------------------------------- Halászbástya (a Vár keleti peremén)
function fishermansBastion(k: Kit, ter: Terrain) {
  const W = 0xf3eee3, Rf = 0xd8cfbd;
  const c: Vec2 = [-1.5, -0.42], u: Vec2 = [-0.467, -0.884], e: Vec2 = [0.884, -0.467];
  const pts: Vec2[] = [];
  for (let i = 0; i < 7; i++) {
    const t = (i - 3) * 0.04;
    pts.push([c[0] + u[0] * t + e[0] * (0.075 + 0.01 * Math.cos(i)), c[1] + u[1] * t + e[1] * (0.075 + 0.01 * Math.cos(i))]);
  }
  const y = ter.h(c[0], c[1]);
  pts.forEach((p, i) => {
    const big = i === 3;
    k.push(p[0] * S, y, p[1] * S);
    k.cyl(big ? 0.9 : 0.6, big ? 1 : 0.65, big ? 4.4 : 3.2, 8, 0, 0, 0, W);
    k.cone(big ? 1.15 : 0.8, big ? 3.2 : 2.3, 8, 0, big ? 4.4 : 3.2, 0, Rf);
    k.pop();
    if (i > 0) {
      const q = pts[i - 1];
      const dx = (p[0] - q[0]) * S, dz = (p[1] - q[1]) * S;
      k.push(((p[0] + q[0]) / 2) * S, y, ((p[1] + q[1]) / 2) * S, -Math.atan2(dz, dx));
      k.box(Math.hypot(dx, dz), 2.2, 0.9, 0, 0, 0, W);
      for (let a = -1.5; a <= 1.5; a += 1) k.box(0.5, 0.9, 0.95, a, 2.2, 0, W);   // pártázat
      k.pop();
    }
  });
}

// ---------------------------------------------------------------- Gellért-hegy: Citadella + Szabadság-szobor
function gellert(k: Kit, ter: Terrain) {
  const g = { x: -0.8, z: 1.22 };
  const y = ter.h(g.x, g.z);
  k.push(g.x * S, y - 0.3, g.z * S, 0.2);
  const Wl = 0x9d927c;
  k.box(9, 2, 0.9, 0, 0, -2.4, Wl); k.box(9, 2, 0.9, 0, 0, 2.4, Wl);
  k.box(0.9, 2, 5.7, -4.5, 0, 0, Wl); k.box(0.9, 2, 5.7, 4.5, 0, 0, Wl);
  for (let x = -4.2; x <= 4.21; x += 1.05) k.box(0.45, 0.5, 0.95, x, 2, 2.4, Wl);
  k.box(3, 1.6, 2, -1.5, 0, 0, 0x8c826c);
  k.pop();
  const s = { x: -0.72, z: 1.25 };
  k.push(s.x * S, ter.h(s.x, s.z) - 0.2, s.z * S, -0.5);
  k.box(2.4, 1, 2.4, 0, 0, 0, 0xd8d2c4);
  k.box(1.1, 6.5, 1.1, 0, 1, 0, 0xe1dccf);                       // talapzat
  k.cyl(0.28, 0.4, 2.6, 7, 0, 7.5, 0, BRONZE);                     // nőalak
  k.dome(0.3, 6, 0, 10.1, 0, BRONZE, 1.2);
  k.add(new THREE.BoxGeometry(0.4, 0.15, 3.2), BRONZE, new THREE.Matrix4().makeRotationX(0.25).setPosition(0, 10.9, 0)); // pálmaág
  for (const z of [-1.3, 1.3]) k.cyl(0.25, 0.32, 1.8, 6, 0.4, 1, z, BRONZE);               // mellékalakok
  k.pop();
}

// ---------------------------------------------------------------- Hősök tere
function heroesSquare(k: Kit) {
  const Wc = 0xe3d9c3, Bz = 0x4f6655;
  k.cyl(11, 11, 0.12, 20, 0, 0, 0, 0xd6cfbf);                     // díszburkolat
  k.cyl(1.9, 2.1, 0.6, 8, 0, 0, 0, 0xcfc6b2);
  k.box(1.4, 2.2, 1.4, 0, 0.6, 0, Wc);
  k.cyl(0.26, 0.32, 11.5, 10, 0, 2.8, 0, Wc);
  k.cone(0.55, 1.5, 6, 0, 14.3, 0, GOLD);                          // Gábriel arkangyal
  for (let i = 0; i < 7; i++) { const a = Math.PI * 0.55 + (i / 6) * Math.PI * 0.9; k.box(1.2, 0.9, 0.45, Math.cos(a) * 1.6, 0.6, Math.sin(a) * 1.6, Bz); }
  for (const sgn of [-1, 1]) {                                     // két negyedkör kolonnád
    for (let d = 25; d <= 78; d += 4.4) {
      const a = (sgn * d * Math.PI) / 180;
      k.cyl(0.17, 0.17, 3.2, 6, Math.cos(a) * 5.2, 0, Math.sin(a) * 5.2, Wc);
      k.box(1.3, 0.5, 0.7, Math.cos(a) * 5.2, 3.2, Math.sin(a) * 5.2, Wc, -a);
      k.cyl(0.12, 0.15, 0.9, 5, Math.cos(a) * 5.2, 3.7, Math.sin(a) * 5.2, Bz);
    }
    const a = (sgn * 82 * Math.PI) / 180;
    k.box(1.2, 4.6, 1.2, Math.cos(a) * 5.2, 0, Math.sin(a) * 5.2, Wc);
    k.box(1.3, 0.9, 0.6, Math.cos(a) * 5.2, 4.6, Math.sin(a) * 5.2, Bz);
  }
  for (const sgn of [-1, 1]) {                                     // Szépművészeti Múzeum / Műcsarnok
    k.box(6, 3.6, 4.5, 1.5, 0, sgn * 9.5, 0xd8cdb3);
    for (let x = -0.7; x <= 3.71; x += 0.88) k.cyl(0.18, 0.18, 3.2, 6, x, 0, sgn * 7.1, 0xeee6d3);
    k.gable(5.4, 1.4, 1.2, 1.5, 3.4, sgn * 7.1, 0xe8dfcc, 0);
  }
}

// ---------------------------------------------------------------- Nyugati pályaudvar (Eiffel-iroda)
function nyugati(k: Kit) {
  const I = 0x4e6a7a, G = 0x9fc2d6, Wc = 0xd9cfbd;
  k.box(11, 3.6, 5.6, 4, 0, 0, Wc);
  k.gable(5.8, 2.6, 11, 4, 3.6, 0, G, Math.PI / 2);
  k.box(0.5, 3.6, 5.8, -1.6, 0, 0, I);
  k.gable(5.8, 2.6, 0.5, -1.6, 3.6, 0, G, Math.PI / 2);
  for (let z = -2.2; z <= 2.21; z += 1.1) k.box(0.55, 5.6, 0.12, -1.6, 0, z, I);       // vasbordázat
  for (const z of [-3.4, 3.4]) { k.box(1.5, 5.4, 1.5, -1.6, 0, z, Wc); k.dome(0.8, 8, -1.6, 5.4, z, I, 1.6); }
  for (const z of [-5.4, 5.4]) k.box(7, 3, 2.4, 3, 0, z, Wc);
}

// ---------------------------------------------------------------- Keleti pályaudvar
function keleti(k: Kit) {
  const Wc = 0xcfc4ae, I = 0x667680, Gl = 0x8fb3c6;
  k.box(14, 0.1, 9, 0, 0, -6, 0xd6cfbf);                            // Baross tér
  k.box(8, 5.2, 1.6, 0, 0, 0, Wc);
  k.add(new THREE.CylinderGeometry(2.4, 2.4, 0.3, 16, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), Gl, new THREE.Matrix4().makeTranslation(0, 2.6, -0.85));
  k.gable(8.2, 1.2, 1.7, 0, 5.2, 0, Wc, 0);
  for (const x of [-4.4, 4.4]) { k.box(1.6, 6.6, 2, x, 0, 0, Wc); k.cyl(0.3, 0.4, 1.3, 6, x, 6.6, 0, 0x6d6152); }
  k.box(6, 3, 12, 0, 0, 7, 0xbdb6a6);
  k.add(new THREE.CylinderGeometry(3, 3, 12, 12, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), I, new THREE.Matrix4().makeTranslation(0, 3, 7));
}

// ---------------------------------------------------------------- Nagy Vásárcsarnok (Zsolnay-tető)
function marketHall(k: Kit) {
  const Br = 0xb86a4b, Wc = 0xe9dcc0, roof = tiles(ZSOLNAY, 7);
  k.box(9, 3.8, 6, 0, 0, 0, Br);
  k.gable(6.3, 3.8, 9.2, 0, 3.8, 0, roof, Math.PI / 2);
  k.box(0.6, 5.5, 4, -4.6, 0, 0, Wc);
  k.gable(4, 2.6, 0.6, -4.6, 5.5, 0, roof, Math.PI / 2);
  for (const z of [-2.5, 2.5]) { k.box(1.1, 6.5, 1.1, -4.6, 0, z, Wc); k.cone(0.8, 3, 4, -4.6, 6.5, z, roof); }
}

// ---------------------------------------------------------------- Dohány utcai zsinagóga
function synagogue(k: Kit) {
  const Br = 0xb5654a, Cr = 0xe8d8b6;
  k.box(6, 4, 3, 0, 0, 0, Br);
  for (const y of [1.3, 2.7]) k.box(6.05, 0.2, 3.05, 0, y, 0, Cr);
  k.gable(3.2, 1.4, 6, 0, 4, 0, 0x6e4a3a, Math.PI / 2);
  for (const z of [-1.2, 1.2]) {
    k.cyl(0.55, 0.6, 5.2, 8, -3.3, 0, z, Br);
    k.box(1.2, 0.2, 1.2, -3.3, 2.6, z, Cr);
    k.add(new THREE.SphereGeometry(0.75, 8, 6), GOLD, new THREE.Matrix4().makeScale(1, 1.3, 1).setPosition(-3.3, 5.9, z));
    k.cone(0.12, 1.1, 5, -3.3, 6.7, z, GOLD);
  }
}

// ---------------------------------------------------------------- Margitszigeti víztorony
function waterTower(k: Kit) {
  k.cyl(0.85, 0.95, 7.5, 8, 0, 0, 0, 0xd8c6a6);
  k.cyl(1.2, 1.0, 1.2, 8, 0, 7.5, 0, 0xc7b391);
  k.cone(1.2, 1.6, 8, 0, 8.7, 0, 0x7a5a44);
}

// ---------------------------------------------------------------- Hidak
const BRIDGE_STYLE: Record<string, { deck: number; kind: 'chain' | 'suspension' | 'truss' | 'arch' | 'girder'; color?: number }> = {
  lanchid: { deck: 0x7d7f80, kind: 'chain' },
  erzsebet: { deck: 0xe9ecec, kind: 'suspension', color: 0xf4f6f6 },
  szabadsag: { deck: 0x3f7d5c, kind: 'truss', color: 0x3f7d5c },
  margit: { deck: 0x8f8d7e, kind: 'arch', color: 0xb9b49a },
  petofi: { deck: 0x6f7478, kind: 'girder' },
  arpad: { deck: 0x7b8086, kind: 'girder' },
  rakoczi: { deck: 0x8a8f96, kind: 'girder' },
};

function bridge(k: Kit, id: string, pts: Vec2[]): THREE.Mesh[] {
  const st = BRIDGE_STYLE[id];
  const decks: THREE.Mesh[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const dx = (b[0] - a[0]) * S, dz = (b[1] - a[1]) * S, L = Math.hypot(dx, dz), ry = -Math.atan2(dz, dx);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(L + 1, 0.7, 3.6), new THREE.MeshLambertMaterial({ color: st.deck, flatShading: true }));
    deck.position.set(((a[0] + b[0]) / 2) * S, DECK_Y - 0.35, ((a[1] + b[1]) / 2) * S);
    deck.rotation.y = ry;
    decks.push(deck);
    k.push(a[0] * S, 0, a[1] * S, ry);
    for (const z of [-1.85, 1.85]) k.box(L, 0.5, 0.15, L / 2, DECK_Y, z, 0x55595d);   // korlát
    if (st.kind === 'chain') chainBridge(k, L);
    else if (st.kind === 'suspension' || st.kind === 'truss') suspension(k, L, st.color!, st.kind === 'truss');
    else if (st.kind === 'arch') arches(k, L, st.color!);
    else girder(k, L);
    k.pop();
  }
  return decks;
}

/** Parabolikus kábel pontjai: két pilon között belógó főnyílás, a végeken lehorgonyozva. */
function cable(L: number, t1: number, t2: number, top: number, low: number, z: number): THREE.Vector3[] {
  const p: THREE.Vector3[] = [];
  const x1 = L * t1, x2 = L * t2;
  for (let i = 0; i <= 6; i++) { const x = (x1 * i) / 6; p.push(new THREE.Vector3(x, DECK_Y + (top - DECK_Y) * Math.pow(x / x1, 1.3), z)); }
  for (let i = 1; i <= 16; i++) { const f = i / 16, x = x1 + (x2 - x1) * f; p.push(new THREE.Vector3(x, low + (top - low) * Math.pow(2 * f - 1, 2), z)); }
  for (let i = 1; i <= 6; i++) { const x = x2 + ((L - x2) * i) / 6; p.push(new THREE.Vector3(x, DECK_Y + (top - DECK_Y) * Math.pow((L - x) / (L - x2), 1.3), z)); }
  return p;
}
function hangers(k: Kit, pts: THREE.Vector3[], color: number) {
  for (let i = 1; i < pts.length - 1; i++) {
    const h = pts[i].y - DECK_Y;
    if (h > 0.4) k.box(0.08, h, 0.08, pts[i].x, DECK_Y, pts[i].z, color);
  }
}

function chainBridge(k: Kit, L: number) {
  const Stn = 0xc8b48c, Ch = 0x2f3438;
  for (const t of [0.25, 0.75]) {
    const x = L * t;
    // kőkapu diadalív-nyílással
    const sh = new THREE.Shape([new THREE.Vector2(-3, 0), new THREE.Vector2(3, 0), new THREE.Vector2(3, 11.5), new THREE.Vector2(-3, 11.5)]);
    const hole = new THREE.Path();
    hole.moveTo(-1.9, DECK_Y - WATER_Y); hole.lineTo(1.9, DECK_Y - WATER_Y); hole.lineTo(1.9, 6.2);
    hole.absarc(0, 6.2, 1.9, 0, Math.PI, false); hole.lineTo(-1.9, DECK_Y - WATER_Y);
    sh.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 2.6, bevelEnabled: false }).translate(0, 0, -1.3).rotateY(Math.PI / 2);
    k.add(g, Stn, new THREE.Matrix4().makeTranslation(x, WATER_Y, 0));
    k.box(3.1, 0.6, 6.6, x, WATER_Y + 11.5, 0, 0xb5a27c);
    k.box(3.4, 1.4, 7, x, WATER_Y - 0.6, 0, 0xa8977a);
  }
  for (const z of [-2.2, 2.2]) for (const dz of [-0.18, 0.18]) {
    const pts = cable(L, 0.25, 0.75, WATER_Y + 10.6, DECK_Y + 0.5, z + dz);
    k.tube(pts, 0.16, Ch, 48);
    if (dz < 0) hangers(k, pts, Ch);
  }
  for (const x of [0.5, L - 0.5]) k.box(2.4, 2, 6, x, DECK_Y - 1.4, 0, 0xb5a27c); // hídfők
}

function suspension(k: Kit, L: number, color: number, truss: boolean) {
  const t1 = truss ? 0.22 : 0.12, t2 = 1 - t1, top = truss ? 8 : 9.5;
  for (const t of [t1, t2]) {
    const x = L * t;
    for (const z of [-1.9, 1.9]) {
      k.box(0.7, top - WATER_Y, 0.7, x, WATER_Y, z, color);
      if (truss) { k.cone(0.45, 0.9, 5, x, top, z, 0x3b3226); k.box(0.9, 0.2, 1.6, x, top + 0.9, z, 0x3b3226); } // turulmadarak
    }
    if (!truss) k.box(0.7, 0.7, 4.5, x, top - 0.7, 0, color);
    else k.box(0.5, 0.5, 4.3, x, top - 2.5, 0, color);
    k.box(2.6, 1.6, 4.8, x, WATER_Y - 0.4, 0, 0xb8b0a0);
  }
  for (const z of [-1.9, 1.9]) {
    const pts = cable(L, t1, t2, top - 0.3, DECK_Y + 0.4, z);
    k.tube(pts, truss ? 0.28 : 0.14, color, 48);
    hangers(k, pts, color);
    if (truss) for (let i = 1; i < pts.length - 1; i += 2) {   // rácsos merevítés
      const p = pts[i], q = pts[i + 1];
      k.tube([new THREE.Vector3(p.x, DECK_Y, z), new THREE.Vector3((p.x + q.x) / 2, (DECK_Y + q.y) / 2, z), new THREE.Vector3(q.x, q.y, z)], 0.07, color, 2);
    }
  }
}

function arches(k: Kit, L: number, color: number) {
  const spans = Math.max(2, Math.round(L / 14));
  const w = L / spans;
  for (let i = 0; i < spans; i++) {
    const cx = (i + 0.5) * w;
    for (const z of [-1.2, 1.2]) {
      const g = new THREE.TorusGeometry(w / 2 - 0.4, 0.35, 5, 14, Math.PI);
      k.add(g, color, new THREE.Matrix4().makeTranslation(cx, WATER_Y + 0.2, z));
    }
    if (i > 0) k.box(1.8, DECK_Y - 0.7 - WATER_Y + 0.5, 4.4, i * w, WATER_Y - 0.5, 0, 0xcfc6ad);
  }
}

function girder(k: Kit, L: number) {
  const spans = Math.max(2, Math.round(L / 12));
  for (let i = 1; i < spans; i++) k.box(1.4, DECK_Y - 0.7 - WATER_Y + 0.5, 3.4, (i * L) / spans, WATER_Y - 0.5, 0, 0xb9b3a6);
  k.box(L, 0.9, 3.2, L / 2, DECK_Y - 1.6, 0, 0x5b6066);
}
