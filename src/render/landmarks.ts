// Ikonikus épületek és hidak low-poly 3D-ben. Egység: 1 = 10 m (függőlegesen enyhén túlzott).
// A k.light(...) pontok éjjel díszkivilágításként világítanak.
import * as THREE from 'three';
import type { Net, Vec2 } from '../sim/network';
import { Kit, mat, tiles } from './kit';
import { DECK_Y, Terrain, WATER_Y } from './terrain';

const S = 100;
const STONE = 0xefe7d4, PARL_ROOF = 0x9c3f33, COPPER = 0x5f9483, SAND = 0xe2d3ae, GOLD = 0xd4a52c, BRONZE = 0x587a62;
const WIN = 0x34383f, LAMP = 0x2d2f33;
const ZSOLNAY = [0xd9a441, 0x3d7a4f, 0x8b3a2b, 0xe6c36a, 0x2f5d7a];

type LM = { x: number; z: number };

export function buildLandmarks(net: Net, ter: Terrain): { kit: Kit; decks: Map<string, THREE.Mesh[]> } {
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
  return { kit: k, decks };
}

// ---------------------------------------------------------------- segédek
/** Csúcsíves (gótikus) ablak egy X-normálisú homlokzaton. */
function gothicWin(k: Kit, x: number, y: number, z: number, h: number, w: number, color = WIN) {
  k.box(0.12, h, w, x, y, z, color);
  k.cone(w / 2, h * 0.35, 4, x, y + h, z, color);
}
/** Ablaksor egy X-normálisú homlokzaton (z0..z1 között). */
function winRowZ(k: Kit, x: number, y: number, z0: number, z1: number, step: number, h: number, w: number, skip = 0) {
  for (let z = z0; z <= z1 + 1e-6; z += step) if (Math.abs(z) >= skip) k.box(0.12, h, w, x, y, z, WIN);
}
/** Ablaksor egy Z-normálisú homlokzaton. */
function winRowX(k: Kit, z: number, y: number, x0: number, x1: number, step: number, h: number, w: number) {
  for (let x = x0; x <= x1 + 1e-6; x += step) k.box(w, h, 0.12, x, y, z, WIN);
}
/** Kupolaborda: ellipszis-meridián cső a kupola felszínén. */
function domeRibs(k: Kit, n: number, r: number, y0: number, sy: number, color: number, tube = 0.08) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const pts = [];
    for (let j = 0; j <= 6; j++) {
      const f = (j / 6) * (Math.PI / 2) * 0.97;
      pts.push(new THREE.Vector3(Math.cos(a) * (r + 0.04) * Math.cos(f), y0 + r * sy * Math.sin(f), Math.sin(a) * (r + 0.04) * Math.cos(f)));
    }
    k.tube(pts, tube, color, 8);
  }
}
/** Kandeláber: oszlop + lámpa (fénypont). */
function lamp(k: Kit, x: number, y: number, z: number, h = 1.8) {
  k.cyl(0.06, 0.08, h, 4, x, y, z, LAMP);
  k.box(0.25, 0.2, 0.25, x, y + h, z, 0xf3e6b5);
  k.light(x, y + h + 0.1, z);
}

// ---------------------------------------------------------------- Országház
function parliament(k: Kit) {
  const W = STONE, R = PARL_ROOF, B = 0xd5ccb6;
  // rakparti terasz és lépcső
  k.box(15, 0.7, 30, 0.5, 0, 0, B);
  for (let i = 0; i < 4; i++) k.box(0.6, 0.18 * (i + 1), 9, -9.5 + i * 0.6, 0, 0, B);
  // Duna felőli főszárny
  k.box(4, 5.6, 27, -4, 0.7, 0, W);
  k.gable(4.4, 3.2, 27, -4, 6.3, 0, R);
  for (let z = -12.6; z <= 12.7; z += 1.44) {
    k.box(0.32, 5.4, 0.26, -6.1, 0.7, z, W);                       // lizéna
    k.cone(0.16, 1.9, 4, -6.1, 6.1, z, W);                          // fiatorony
    k.cone(0.1, 1.3, 4, -4, 9.5, z, W);                             // gerincdísz
  }
  for (let z = -12.9; z <= 12.95; z += 0.72) {
    if (Math.abs(z) < 3.9) continue;
    gothicWin(k, -6.06, 1.5, z, 1.3, 0.38);
    gothicWin(k, -6.06, 3.9, z, 1.0, 0.34);
  }
  for (let z = -10.8; z <= 10.9; z += 3.6) {                        // tetőablakok
    k.box(0.8, 0.8, 0.8, -5.1, 6.2, z, W);
    k.gable(0.9, 0.6, 0.9, -5.1, 7, z, R, Math.PI / 2);
  }
  // hátsó szárny és udvari szárnyak
  k.box(3.5, 5, 24, 4, 0.7, 0, W); k.gable(3.9, 2.6, 24, 4, 5.7, 0, R);
  winRowZ(k, 5.81, 1.6, -11, 11, 0.9, 1.1, 0.35);
  winRowZ(k, 5.81, 3.7, -11, 11, 0.9, 0.9, 0.35);
  for (const z of [-11.5, -5.5, 5.5, 11.5]) {
    k.box(4.6, 5, 2.4, 0, 0.7, z, W); k.gable(2.8, 2, 4.6, 0, 5.7, z, R, Math.PI / 2);
    for (const x of [-2.1, 2.1]) k.cone(0.15, 1.5, 4, x, 5.7, z, W);
  }
  // végfalak ablakai
  for (const z of [-13.56, 13.56]) { winRowX(k, z, 1.6, -5.4, -2.6, 0.7, 1.1, 0.35); winRowX(k, z, 3.8, -5.4, -2.6, 0.7, 0.9, 0.35); }
  // középrizalit: kapuzat, rózsaablak, két torony
  k.box(1.6, 7.6, 7.4, -6.6, 0.7, 0, W);
  k.gable(7.6, 2.6, 1.8, -6.6, 8.3, 0, R, Math.PI / 2);
  k.box(0.12, 3, 2.2, -7.42, 0.7, 0, WIN);
  k.cone(1.1, 1, 4, -7.42, 3.7, 0, WIN);
  k.add(new THREE.CylinderGeometry(1, 1, 0.12, 12).rotateZ(Math.PI / 2), 0x6b3b33, mat(-7.44, 6.3, 0));
  for (const z of [-2.6, 2.6]) gothicWin(k, -7.42, 4.4, z, 1.6, 0.5);
  for (const z of [-3.4, 3.4]) {
    k.box(1.3, 11, 1.3, -6.8, 0.7, z, W);
    gothicWin(k, -7.46, 7, z, 1.6, 0.45);
    k.cone(0.95, 4.4, 8, -6.8, 11.7, z, R);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.78; k.cone(0.14, 1.3, 4, -6.8 + Math.cos(a) * 0.75, 11.7, z + Math.sin(a) * 0.75, W); }
    k.cyl(0.04, 0.04, 0.8, 4, -6.8, 16.1, z, GOLD);
  }
  // saroktornyok
  for (const z of [-13.4, 13.4]) for (const x of [-5.6, 5.2]) {
    k.box(1.8, 8.4, 1.8, x, 0.7, z, W);
    gothicWin(k, x - 0.92, 5.5, z, 1.4, 0.45);
    k.cone(1.4, 3.8, 4, x, 9.1, z, R);
    k.cyl(0.03, 0.03, 0.6, 4, x, 12.9, z, GOLD);
  }
  // kupolacsarnok: dob ablakokkal, bordás kupola, lanterna
  k.box(8, 8, 8, 0, 0.7, 0, W);
  for (const s of [-1, 1]) winRowX(k, s * 4.06, 5.5, -3.2, 3.2, 0.8, 1.4, 0.35);
  k.cyl(3.3, 3.5, 4.3, 16, 0, 8.7, 0, W);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, a2 = a + Math.PI / 16;
    k.box(0.35, 4.3, 0.35, Math.cos(a) * 3.55, 8.7, Math.sin(a) * 3.55, B);
    k.box(0.12, 2.6, 0.7, Math.cos(a2) * 3.42, 9.4, Math.sin(a2) * 3.42, WIN, -a2);
    k.cone(0.22, 2.3, 4, Math.cos(a) * 3.7, 13, Math.sin(a) * 3.7, W);
    if (i % 2 === 0) k.light(Math.cos(a) * 3.9, 13.2, Math.sin(a) * 3.9);
  }
  k.cyl(3.6, 3.6, 0.4, 16, 0, 13, 0, B);
  k.dome(3.5, 16, 0, 13.4, 0, R, 1.75);
  domeRibs(k, 16, 3.5, 13.4, 1.75, 0xe9dcc4);
  k.cyl(0.7, 0.8, 1.6, 8, 0, 19.3, 0, W);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.box(0.1, 1, 0.3, Math.cos(a) * 0.78, 19.5, Math.sin(a) * 0.78, WIN, -a); }
  k.cone(0.65, 4.2, 8, 0, 20.9, 0, R);
  k.cyl(0.05, 0.05, 0.8, 4, 0, 25.1, 0, GOLD);
  k.light(0, 20.2, 0);
  // díszkivilágítás a rakpart felől
  for (let z = -13; z <= 13.1; z += 2.6) k.light(-7.2, 1.1, z);
  for (let z = -12; z <= 12.1; z += 4) lamp(k, -10.4, 0, z, 1.6);
}

// ---------------------------------------------------------------- Bazilika
function basilica(k: Kit) {
  const C = 0xe6dbc1, G = 0x4f7468, Rf = 0x8a6d5a;
  k.box(12, 1, 12, 0, 0, 0, 0xd2c7ad);
  k.box(10, 6, 4.6, 0, 1, 0, C); k.box(4.6, 6, 10, 0, 1, 0, C);
  k.box(10.2, 0.4, 4.8, 0, 6.6, 0, 0xd8ccb0); k.box(4.8, 0.4, 10.2, 0, 6.6, 0, 0xd8ccb0); // párkány
  k.gable(4.9, 1.8, 10, 0, 7, 0, Rf); k.gable(4.9, 1.8, 10, 0, 7, 0, Rf, Math.PI / 2);
  // íves ablakok a karokon
  for (const s of [-1, 1]) {
    for (const z of [-1.2, 1.2]) { k.box(0.12, 2, 0.7, s * 5.06, 2.6, z, WIN); k.cyl(0.35, 0.35, 0.12, 8, s * 5.06, 4.6, z, WIN); }
    for (const x of [-1.2, 1.2]) { k.box(0.7, 2, 0.12, x, 2.6, s * 5.06, WIN); k.cyl(0.35, 0.35, 0.12, 8, x, 4.6, s * 5.06, WIN); }
  }
  // dob oszlopgyűrűvel, bordás kupola, lanterna
  k.cyl(2.6, 2.7, 3.2, 16, 0, 7, 0, C);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, a2 = a + Math.PI / 16;
    k.cyl(0.14, 0.14, 2.8, 5, Math.cos(a) * 2.9, 7.2, Math.sin(a) * 2.9, C);
    k.box(0.12, 1.6, 0.5, Math.cos(a2) * 2.62, 7.8, Math.sin(a2) * 2.62, WIN, -a2);
  }
  k.cyl(3.0, 3.0, 0.35, 16, 0, 10.1, 0, C);
  k.dome(2.8, 16, 0, 10.45, 0, G, 1.35);
  domeRibs(k, 12, 2.8, 10.45, 1.35, 0x8fb0a3, 0.07);
  k.cyl(0.55, 0.6, 1.5, 8, 0, 14.1, 0, C); k.dome(0.6, 8, 0, 15.6, 0, G, 1.3);
  k.cyl(0.07, 0.07, 1.2, 4, 0, 16.3, 0, GOLD); k.box(0.5, 0.08, 0.08, 0, 17.1, 0, GOLD);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.light(Math.cos(a) * 3.1, 10.6, Math.sin(a) * 3.1); }
  // két harangtorony órával
  for (const z of [-3.6, 3.6]) {
    k.box(2.1, 10, 2.1, -4, 1, z, C);
    for (const y of [3, 6]) k.box(0.12, 1.4, 0.6, -5.06, y, z, WIN);
    k.add(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 14).rotateZ(Math.PI / 2), 0xf6f2e4, mat(-5.1, 9.4, z));
    k.box(0.05, 0.35, 0.06, -5.17, 9.4, z, 0x222222);
    k.box(1.7, 2, 1.7, -4, 11, z, C);
    k.box(1.75, 1.1, 0.6, -4, 11.4, z, WIN); k.box(0.6, 1.1, 1.75, -4, 11.4, z, WIN);
    k.dome(0.95, 8, -4, 13, z, G, 1.6); k.cyl(0.06, 0.06, 1, 4, -4, 14.5, z, GOLD);
    k.light(-5.3, 11.6, z);
  }
  // portikusz oszlopokkal, timpanon, szobrok
  for (let z = -2.2; z <= 2.21; z += 0.88) k.cyl(0.24, 0.24, 4.6, 8, -5.7, 1, z, C);
  k.box(1.2, 0.6, 5.6, -5.7, 5.6, 0, C); k.gable(5.6, 1.6, 1.2, -5.7, 6.2, 0, C, Math.PI / 2);
  for (const z of [-2.6, 0, 2.6]) k.cyl(0.12, 0.18, 0.9, 5, -5.7, 6.2 + (z === 0 ? 1.6 : 0), z, 0xcfc4ab);
  k.box(0.12, 2.6, 1.4, -5.06, 1, 0, WIN);
  for (const z of [-2.4, 2.4]) k.light(-7, 0.8, z);
}

// ---------------------------------------------------------------- Budavári Palota
function palace(k: Kit) {
  const Y = SAND, Rf = 0x5d7a73, P = 0xf2e6c6;
  // középső tömb kupolával
  k.box(6.5, 6, 7, 0, 0, 0, Y);
  for (let z = -2.7; z <= 2.71; z += 1.08) k.cyl(0.2, 0.22, 4.6, 8, -3.6, 0.6, z, P);   // portikusz
  k.box(1.2, 0.5, 6.4, -3.6, 5.2, 0, P); k.gable(6.4, 1.3, 1.2, -3.6, 5.7, 0, P, Math.PI / 2);
  k.cyl(2.2, 2.3, 2.6, 12, 0, 6, 0, Y);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, a2 = a + Math.PI / 12;
    k.cyl(0.13, 0.13, 2.4, 5, Math.cos(a) * 2.45, 6, Math.sin(a) * 2.45, P);
    k.box(0.12, 1.4, 0.45, Math.cos(a2) * 2.22, 6.5, Math.sin(a2) * 2.22, WIN, -a2);
  }
  k.dome(2.4, 12, 0, 8.6, 0, COPPER, 1.5);
  domeRibs(k, 12, 2.4, 8.6, 1.5, 0x9cc2b4, 0.07);
  k.cyl(0.5, 0.6, 1.2, 8, 0, 12.1, 0, Y); k.cone(0.4, 2, 8, 0, 13.3, 0, COPPER);
  k.cyl(0.04, 0.04, 0.6, 4, 0, 15.3, 0, GOLD);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; k.light(Math.cos(a) * 2.7, 8.8, Math.sin(a) * 2.7); }
  // szárnyak ablaksorokkal
  for (const s of [-1, 1]) {
    k.box(5.2, 4.6, 10, 0, 0, s * 8.5, Y);
    k.gable(5.4, 1.8, 10.2, 0, 4.6, s * 8.5, Rf);
    for (let z = 4; z <= 13.1; z += 0.9) { k.box(0.12, 1.1, 0.4, -2.62, 1.2, s * z, WIN); k.box(0.12, 1, 0.4, -2.62, 3, s * z, WIN); }
    for (let z = 4.5; z <= 12.6; z += 2.7) { k.box(0.8, 0.7, 0.8, -1.8, 4.8, s * z, Y); k.gable(0.9, 0.5, 0.9, -1.8, 5.5, s * z, Rf, Math.PI / 2); }
    k.box(4, 4.2, 6, 4.8, 0, s * 6, Y); k.gable(4.2, 1.5, 6.2, 4.8, 4.2, s * 6, Rf);
    k.box(2.6, 5.4, 2.6, 0, 0, s * 13.6, Y); k.dome(1.3, 8, 0, 5.4, s * 13.6, COPPER, 1.2);
  }
  for (const z of [-2.6, -1.3, 1.3, 2.6]) k.box(0.12, 1.4, 0.45, -3.27, 1.4, z, WIN);
  for (let z = -12.6; z <= 12.7; z += 1.35) k.box(0.25, 4.2, 0.3, -2.75, 0.2, z, P);   // lizénák
  // terasz korláttal, lámpák, Turul-szobor
  k.box(1.3, 1.1, 27, -3.9, -0.4, 0, 0xcdbf9c);
  for (let z = -12.5; z <= 12.6; z += 1.0) k.box(0.15, 0.6, 0.15, -4.4, 0.7, z, P);
  for (let z = -12; z <= 12.1; z += 3) lamp(k, -4.4, 0.7, z, 1.3);
  k.box(0.8, 1.2, 0.8, -4, 0.7, -13.2, 0xcfc4ab);
  k.cone(0.25, 0.9, 5, -4, 1.9, -13.2, BRONZE);
  k.add(new THREE.BoxGeometry(0.2, 0.08, 1.8).rotateX(0.15), BRONZE, mat(-4, 2.5, -13.2));
  // támfal a Duna felé
  k.box(2.6, 9, 30, -5.4, -9, 0, 0xc4b28e);
  for (let z = -13; z <= 13.1; z += 2.6) k.light(-6.9, -3, z);
}

// ---------------------------------------------------------------- Mátyás-templom
function matthias(k: Kit) {
  const W = 0xebe3cf, roof = tiles(ZSOLNAY, 3);
  k.box(8, 4.2, 3.4, 0, 0, 0, W); k.gable(3.6, 3.4, 8.2, 0, 4.2, 0, roof, Math.PI / 2);
  for (let x = -3.2; x <= 3.21; x += 1.6) for (const s of [-1, 1]) {
    k.box(0.5, 3.6, 0.4, x, 0, s * 1.85, W);                        // támpillér
    k.cone(0.15, 1.2, 4, x, 3.6, s * 1.85, W);
    if (x < 3) gothicWin(k, x + 0.8, 1.2, s * 1.72, 1.8, 0.4);
  }
  for (let x = -3.6; x <= 3.61; x += 0.9) k.cone(0.08, 0.7, 4, x, 7.6, 0, 0xd9a441);   // gerincdíszek
  k.box(2.8, 4.2, 6, 1.8, 0, 0, W); k.gable(3, 2.8, 6.2, 1.8, 4.2, 0, roof);
  k.cyl(1.5, 1.6, 4, 7, 4.3, 0, 0, W); k.cone(1.7, 2.6, 7, 4.3, 4, 0, roof);           // szentély
  k.add(new THREE.CylinderGeometry(0.8, 0.8, 0.1, 12).rotateZ(Math.PI / 2), 0x6a4a6a, mat(-4.06, 3.2, 0)); // rózsaablak
  k.box(0.12, 2, 0.9, -4.06, 0, 0, WIN);
  // Mátyás-torony
  k.box(1.8, 7.6, 1.8, -3.4, 0, -1.9, W);
  for (const y of [2, 4.6]) gothicWin(k, -4.32, y, -1.9, 1.3, 0.4);
  k.box(2.1, 0.3, 2.1, -3.4, 7.6, -1.9, W);
  k.cyl(0.8, 0.9, 2.6, 8, -3.4, 7.9, -1.9, W);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.box(0.1, 1.2, 0.3, -3.4 + Math.cos(a) * 0.86, 8.5, -1.9 + Math.sin(a) * 0.86, WIN, -a); }
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.78; k.cone(0.18, 1.6, 4, -3.4 + Math.cos(a) * 1.1, 7.9, -1.9 + Math.sin(a) * 1.1, W); }
  k.cone(0.9, 5, 8, -3.4, 10.5, -1.9, 0x8f7c5a);
  for (let j = 1; j <= 3; j++) for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2, r = 0.9 * (1 - j / 4.2);
    k.cone(0.07, 0.4, 4, -3.4 + Math.cos(a) * r, 10.5 + j * 1.2, -1.9 + Math.sin(a) * r, 0xa89470);
  }
  k.cyl(0.03, 0.03, 0.7, 3, -3.4, 15.5, -1.9, GOLD);
  k.light(-3.4, 9, -2.9); k.light(-4.6, 0.5, 0);
  k.box(1.1, 4.4, 1.1, -3.6, 0, 1.9, W); k.cone(0.8, 2.4, 8, -3.6, 4.4, 1.9, roof);    // Béla-torony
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
    const r = big ? 0.9 : 0.6, h = big ? 4.4 : 3.2;
    k.cyl(r, r * 1.08, h, 8, 0, 0, 0, W);
    for (let j = 0; j < 8; j++) { const a = (j / 8) * Math.PI * 2; k.box(0.08, 0.7, r * 0.45, Math.cos(a) * r, h - 1.1, Math.sin(a) * r, WIN, -a); }
    k.cyl(r * 1.15, r * 1.15, 0.2, 8, 0, h, 0, W);
    k.cone(r * 1.25, big ? 3.4 : 2.4, 8, 0, h + 0.2, 0, Rf);
    k.cyl(0.03, 0.03, 0.5, 3, 0, h + (big ? 3.6 : 2.6), 0, 0x7a6a50);
    k.light(0, h * 0.5, 0);
    k.pop();
    if (i > 0) {
      const q = pts[i - 1];
      const dx = (p[0] - q[0]) * S, dz = (p[1] - q[1]) * S, L = Math.hypot(dx, dz);
      k.push(((p[0] + q[0]) / 2) * S, y, ((p[1] + q[1]) / 2) * S, -Math.atan2(dz, dx));
      k.box(L, 2.2, 0.9, 0, 0, 0, W);
      for (let a = -L / 2 + 0.7; a <= L / 2 - 0.6; a += 0.9) {      // árkádok
        for (const zz of [-0.47, 0.47]) { k.box(0.45, 1.1, 0.06, a, 0.4, zz, WIN); k.cyl(0.22, 0.22, 0.06, 6, a, 1.5, zz, WIN); }
        k.box(0.45, 0.6, 0.95, a, 2.2, 0, W);                         // pártázat
      }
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
  k.box(9, 2.2, 0.9, 0, 0, -2.4, Wl); k.box(9, 2.2, 0.9, 0, 0, 2.4, Wl);
  k.box(0.9, 2.2, 5.7, -4.5, 0, 0, Wl); k.box(0.9, 2.2, 5.7, 4.5, 0, 0, Wl);
  for (let x = -4.2; x <= 4.21; x += 1.05) for (const z of [-2.4, 2.4]) k.box(0.45, 0.5, 0.95, x, 2.2, z, Wl);
  for (const x of [-4.5, 4.5]) for (const z of [-2.4, 2.4]) k.box(1.4, 2.8, 1.4, x, 0, z, 0x8c826c);
  k.box(3, 1.6, 2, -1.5, 0, 0, 0x8c826c);
  // zászló
  k.cyl(0.05, 0.05, 4, 4, 2, 0, 0, LAMP);
  k.box(1.4, 0.25, 0.04, 2.75, 3.45, 0, 0xc8102e); k.box(1.4, 0.25, 0.04, 2.75, 3.2, 0, 0xffffff); k.box(1.4, 0.25, 0.04, 2.75, 2.95, 0, 0x2e7d32);
  for (let x = -4; x <= 4.1; x += 2) k.light(x, 2.6, 2.9);
  k.pop();
  // Szabadság-szobor: talapzat, pálmaágat tartó nőalak, mellékalakok
  const s = { x: -0.72, z: 1.25 };
  k.push(s.x * S, ter.h(s.x, s.z) - 0.2, s.z * S, -0.5);
  k.box(2.6, 1, 2.6, 0, 0, 0, 0xd8d2c4);
  k.box(1.2, 0.5, 1.2, 0, 1, 0, 0xe1dccf);
  k.box(0.95, 6.2, 0.95, 0, 1.5, 0, 0xe8e3d6);
  k.box(1.15, 0.3, 1.15, 0, 7.7, 0, 0xd8d2c4);
  const SB = 0x6f9c80;                                            // patinás bronz
  k.cyl(0.3, 0.75, 3.4, 8, 0, 8, 0, SB);                          // lobogó ruha
  k.cyl(0.32, 0.3, 1.1, 8, 0, 11.4, 0, SB);                       // törzs
  k.add(new THREE.SphereGeometry(0.32, 8, 6), SB, mat(0, 12.85, 0));
  for (const zz of [-0.3, 0.3]) k.add(new THREE.BoxGeometry(0.16, 1.5, 0.16).rotateX(zz > 0 ? -0.25 : 0.25), SB, mat(0, 13.2, zz)); // magasba tartott karok
  const palm = [new THREE.Vector3(0, 13.7, -2.6), new THREE.Vector3(0, 14.3, -1), new THREE.Vector3(0, 14.35, 0.6), new THREE.Vector3(0, 13.9, 2.4)];
  k.tube(palm, 0.17, SB, 12);                                      // pálmaág
  for (let i = 0; i < 9; i++) k.add(new THREE.BoxGeometry(0.06, 0.08, 0.8).rotateX(0.7), SB, mat(0.05, 14.1 - Math.abs(i - 4) * 0.1, -2 + i * 0.5));
  for (const z of [-1.5, 1.5]) { k.cyl(0.25, 0.35, 1.9, 6, 0.5, 1, z, BRONZE); k.add(new THREE.SphereGeometry(0.17, 6, 5), BRONZE, mat(0.5, 3.05, z)); }
  k.light(-1.5, 0.5, 0); k.light(1.5, 0.5, 0);
  k.pop();
}

// ---------------------------------------------------------------- Hősök tere
function heroesSquare(k: Kit) {
  const Wc = 0xe3d9c3, Bz = 0x4f6655;
  k.cyl(11, 11, 0.12, 20, 0, 0, 0, 0xd6cfbf);
  for (let r = 3; r <= 10; r += 2.3) k.add(new THREE.TorusGeometry(r, 0.06, 3, 40).rotateX(Math.PI / 2), 0xbdb4a2, mat(0, 0.13, 0));
  k.cyl(1.9, 2.1, 0.6, 8, 0, 0, 0, 0xcfc6b2);
  k.box(1.4, 2.2, 1.4, 0, 0.6, 0, Wc);
  k.cyl(0.26, 0.32, 11.5, 10, 0, 2.8, 0, Wc);
  k.cyl(0.42, 0.3, 0.4, 10, 0, 14.3, 0, Wc);
  k.cone(0.4, 1.3, 6, 0, 14.7, 0, GOLD);                           // Gábriel arkangyal
  k.add(new THREE.SphereGeometry(0.16, 6, 5), GOLD, mat(0, 16.1, 0));
  for (const z of [-0.45, 0.45]) k.add(new THREE.BoxGeometry(0.08, 1.1, 0.5).rotateX(z > 0 ? -0.5 : 0.5), GOLD, mat(0.1, 15.5, z));
  k.light(0.8, 14.8, 0); k.light(-0.8, 3, 0);
  // hét vezér lovas szobra
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * 0.55 + (i / 6) * Math.PI * 0.9;
    k.push(Math.cos(a) * 1.75, 0.6, Math.sin(a) * 1.75, -a);
    k.box(1.1, 0.5, 0.35, 0, 0.45, 0, Bz);
    k.box(0.35, 0.45, 0.25, 0.55, 0.85, 0, Bz);
    for (const x of [-0.4, 0.4]) for (const z of [-0.12, 0.12]) k.box(0.1, 0.45, 0.1, x, 0, z, Bz);
    k.cone(0.18, 0.7, 5, -0.05, 0.95, 0, Bz);
    k.pop();
  }
  // két negyedkör kolonnád szobrokkal, a végeken kocsihajtókkal
  for (const sgn of [-1, 1]) {
    for (let d = 25; d <= 78; d += 4.4) {
      const a = (sgn * d * Math.PI) / 180;
      k.cyl(0.17, 0.17, 3.2, 6, Math.cos(a) * 5.2, 0, Math.sin(a) * 5.2, Wc);
      k.box(1.3, 0.5, 0.7, Math.cos(a) * 5.2, 3.2, Math.sin(a) * 5.2, Wc, -a);
      k.cyl(0.12, 0.15, 0.9, 5, Math.cos(a) * 5.4, 3.7, Math.sin(a) * 5.4, Bz);
    }
    const a = (sgn * 82 * Math.PI) / 180;
    k.box(1.2, 4.6, 1.2, Math.cos(a) * 5.2, 0, Math.sin(a) * 5.2, Wc);
    k.box(1.3, 0.6, 0.6, Math.cos(a) * 5.2, 4.6, Math.sin(a) * 5.2, Bz);
    k.cone(0.25, 1.1, 5, Math.cos(a) * 5.2, 5.2, Math.sin(a) * 5.2, Bz);
    k.light(Math.cos(a) * 4, 0.6, Math.sin(a) * 4);
  }
  // Szépművészeti Múzeum és Műcsarnok
  for (const sgn of [-1, 1]) {
    k.box(6, 3.6, 4.5, 1.5, 0, sgn * 13.5, 0xd8cdb3);
    for (let x = -0.7; x <= 3.71; x += 0.88) k.cyl(0.18, 0.18, 3.2, 6, x, 0, sgn * 11.1, 0xeee6d3);
    k.box(5.4, 0.4, 1.2, 1.5, 3.2, sgn * 11.1, 0xeee6d3);
    k.gable(5.4, 1.4, 1.2, 1.5, 3.6, sgn * 11.1, 0xe8dfcc, 0);
    k.box(6.1, 0.3, 4.6, 1.5, 3.6, sgn * 13.5, 0xcfc4a8);
    k.light(1.5, 0.5, sgn * 10.2);
  }
}

// ---------------------------------------------------------------- Nyugati pályaudvar (Eiffel-iroda)
function nyugati(k: Kit) {
  const I = 0x4e6a7a, G = 0x9fc2d6, Wc = 0xd9cfbd;
  k.box(11, 3.6, 5.6, 4, 0, 0, Wc);
  k.gable(5.8, 2.6, 11, 4, 3.6, 0, G, Math.PI / 2);
  for (let x = -1; x <= 9.1; x += 1.2) k.add(new THREE.BoxGeometry(0.12, 0.12, 4.2).rotateX(0), I, mat(x, 3.62 + 1.3, 0));
  k.box(0.5, 3.6, 5.8, -1.6, 0, 0, I);
  k.gable(5.8, 2.6, 0.5, -1.6, 3.6, 0, G, Math.PI / 2);
  for (let z = -2.2; z <= 2.21; z += 1.1) k.box(0.55, 5.6, 0.12, -1.6, 0, z, I);
  k.box(0.55, 0.12, 5.6, -1.6, 2.2, 0, I);
  for (const z of [-3.4, 3.4]) {
    k.box(1.5, 5.4, 1.5, -1.6, 0, z, Wc);
    for (const y of [1, 3]) k.box(0.12, 1, 0.5, -2.36, y, z, WIN);
    k.dome(0.8, 8, -1.6, 5.4, z, I, 1.6);
    k.light(-2.6, 4, z);
  }
  for (const z of [-5.4, 5.4]) { k.box(7, 3, 2.4, 3, 0, z, Wc); winRowX(k, z + Math.sign(z) * 1.21, 1, 0, 6, 0.8, 1, 0.35); }
  k.light(-2.4, 2.5, 0);
}

// ---------------------------------------------------------------- Keleti pályaudvar
function keleti(k: Kit) {
  const Wc = 0xcfc4ae, I = 0x667680, Gl = 0x8fb3c6;
  k.box(14, 0.1, 9, 0, 0, -6, 0xd6cfbf);                            // Baross tér
  k.box(8, 5.2, 1.6, 0, 0, 0, Wc);
  k.add(new THREE.CylinderGeometry(2.4, 2.4, 0.3, 16, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), Gl, new THREE.Matrix4().makeTranslation(0, 2.6, -0.85));
  for (let i = -2; i <= 2; i++) k.box(0.08, 2.4 * Math.cos((i / 5) * Math.PI) + 0.1, 0.1, i * 0.95, 2.6, -1.02, I);
  k.box(4.8, 2.6, 0.3, 0, 0, -0.85, Gl);
  k.gable(8.2, 1.2, 1.7, 0, 5.2, 0, Wc, 0);
  for (const x of [-4.4, 4.4]) {
    k.box(1.6, 6.6, 2, x, 0, 0, Wc);
    for (const y of [1.2, 3.4]) k.box(0.5, 1.1, 0.12, x, y, -1.02, WIN);
    k.cyl(0.3, 0.4, 1.3, 6, x, 6.6, 0, 0x6d6152);
    k.light(x, 4, -1.6);
  }
  k.box(6, 3, 12, 0, 0, 7, 0xbdb6a6);
  k.add(new THREE.CylinderGeometry(3, 3, 12, 12, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), I, new THREE.Matrix4().makeTranslation(0, 3, 7));
  for (let z = 1.5; z <= 12.6; z += 1.5) k.add(new THREE.TorusGeometry(3.05, 0.07, 3, 12, Math.PI), 0x4b5860, mat(0, 3, z));
}

// ---------------------------------------------------------------- Nagy Vásárcsarnok (Zsolnay-tető)
function marketHall(k: Kit) {
  const Br = 0xb86a4b, Wc = 0xe9dcc0, roof = tiles(ZSOLNAY, 7);
  k.box(9, 3.8, 6, 0, 0, 0, Br);
  for (const y of [1.2, 2.6]) k.box(9.05, 0.15, 6.05, 0, y, 0, Wc);
  for (const s of [-1, 1]) for (let x = -3.6; x <= 3.61; x += 1.2) { k.box(0.5, 1, 0.12, x, 1.5, s * 3.04, WIN); k.cyl(0.25, 0.25, 0.12, 6, x, 2.5, s * 3.04, WIN); }
  k.gable(6.3, 3.8, 9.2, 0, 3.8, 0, roof, Math.PI / 2);
  k.box(0.6, 5.5, 4, -4.6, 0, 0, Wc);
  k.box(0.12, 2.6, 1.6, -4.92, 0, 0, WIN); k.cyl(0.8, 0.8, 0.12, 10, -4.92, 2.6, 0, WIN);
  k.gable(4, 2.6, 0.6, -4.6, 5.5, 0, roof, Math.PI / 2);
  for (const z of [-2.5, 2.5]) { k.box(1.1, 6.5, 1.1, -4.6, 0, z, Wc); k.cone(0.8, 3, 4, -4.6, 6.5, z, roof); k.light(-5.4, 3, z); }
}

// ---------------------------------------------------------------- Dohány utcai zsinagóga
function synagogue(k: Kit) {
  const Br = 0xb5654a, Cr = 0xe8d8b6;
  k.box(6, 4, 3, 0, 0, 0, Br);
  for (const y of [1.3, 2.7]) k.box(6.05, 0.2, 3.05, 0, y, 0, Cr);
  for (const s of [-1, 1]) for (let x = -2.2; x <= 2.21; x += 1.1) { k.box(0.4, 0.9, 0.12, x, 1.6, s * 1.52, WIN); k.cyl(0.2, 0.2, 0.12, 6, x, 2.5, s * 1.52, WIN); }
  k.gable(3.2, 1.4, 6, 0, 4, 0, 0x6e4a3a, Math.PI / 2);
  k.add(new THREE.CylinderGeometry(0.6, 0.6, 0.1, 12).rotateZ(Math.PI / 2), 0x3b5f8a, mat(-3.06, 2.8, 0));
  for (const z of [-1.2, 1.2]) {
    k.cyl(0.55, 0.6, 5.2, 8, -3.3, 0, z, Br);
    for (const y of [1.6, 3.4]) k.box(0.2, 0.6, 0.3, -3.9, y, z, WIN);
    k.box(1.2, 0.2, 1.2, -3.3, 2.6, z, Cr);
    k.add(new THREE.SphereGeometry(0.75, 8, 6), (t) => (t % 4 < 2 ? GOLD : 0x2f5d4a), new THREE.Matrix4().makeScale(1, 1.3, 1).setPosition(-3.3, 5.9, z));
    k.cone(0.12, 1.1, 5, -3.3, 6.7, z, GOLD);
    k.light(-4.2, 2, z);
  }
}

// ---------------------------------------------------------------- Margitszigeti víztorony
function waterTower(k: Kit) {
  k.cyl(0.85, 0.95, 7.5, 8, 0, 0, 0, 0xd8c6a6);
  for (let y = 1.5; y < 7; y += 1.7) for (let i = 0; i < 8; i += 2) { const a = (i / 8) * Math.PI * 2; k.box(0.1, 0.8, 0.3, Math.cos(a) * 0.9, y, Math.sin(a) * 0.9, WIN, -a); }
  k.cyl(1.2, 1.0, 1.2, 8, 0, 7.5, 0, 0xc7b391);
  k.cone(1.2, 1.6, 8, 0, 8.7, 0, 0x7a5a44);
  k.light(0, 8, 1.3);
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
    deck.castShadow = deck.receiveShadow = true;
    decks.push(deck);
    k.push(a[0] * S, 0, a[1] * S, ry);
    for (const z of [-1.85, 1.85]) k.box(L, 0.5, 0.15, L / 2, DECK_Y, z, 0x55595d);   // korlát
    for (let x = 2; x < L - 1; x += 4) for (const z of [-1.9, 1.9]) lamp(k, x, DECK_Y, z, 1.4);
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
/** Fényfüzér a kábel mentén (a Lánchíd és az Erzsébet híd jellegzetes éjszakai képe). */
function cableLights(k: Kit, pts: THREE.Vector3[]) { pts.forEach((p, i) => { if (i % 2 === 0) k.light(p.x, p.y + 0.2, p.z); }); }

/** Kőoroszlán a hídfőn. */
function lion(k: Kit, x: number, z: number, dir: number) {
  const L = 0xcdbb94;
  k.box(2.4, 0.9, 1.2, x, DECK_Y - 0.5, z, 0xbfae8a);
  k.box(1.6, 0.6, 0.6, x, DECK_Y + 0.4, z, L);
  k.add(new THREE.SphereGeometry(0.42, 7, 5), L, mat(x + dir * 0.8, DECK_Y + 1.15, z));
  k.box(0.5, 0.7, 0.55, x + dir * 0.6, DECK_Y + 0.4, z, L);
}

function chainBridge(k: Kit, L: number) {
  const Stn = 0xc8b48c, Ch = 0x2f3438;
  for (const t of [0.25, 0.75]) {
    const x = L * t;
    // kőkapu diadalív-nyílással, párkányokkal
    const sh = new THREE.Shape([new THREE.Vector2(-3, 0), new THREE.Vector2(3, 0), new THREE.Vector2(3, 11.5), new THREE.Vector2(-3, 11.5)]);
    const hole = new THREE.Path();
    hole.moveTo(-1.9, DECK_Y - WATER_Y); hole.lineTo(1.9, DECK_Y - WATER_Y); hole.lineTo(1.9, 6.2);
    hole.absarc(0, 6.2, 1.9, 0, Math.PI, false); hole.lineTo(-1.9, DECK_Y - WATER_Y);
    sh.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 2.6, bevelEnabled: false }).translate(0, 0, -1.3).rotateY(Math.PI / 2);
    k.add(g, Stn, new THREE.Matrix4().makeTranslation(x, WATER_Y, 0));
    k.box(3.1, 0.6, 6.6, x, WATER_Y + 11.5, 0, 0xb5a27c);
    k.box(2.9, 0.3, 6.4, x, WATER_Y + 9.2, 0, 0xb5a27c);
    for (const z of [-2.4, 2.4]) k.box(2.7, 0.6, 1.1, x, WATER_Y + 12.1, z, 0xb5a27c);
    k.add(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 10).rotateZ(Math.PI / 2), 0x8a7a5a, mat(x - 1.36, WATER_Y + 10.4, 0)); // címer
    k.add(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 10).rotateZ(Math.PI / 2), 0x8a7a5a, mat(x + 1.36, WATER_Y + 10.4, 0));
    k.box(3.4, 1.4, 7, x, WATER_Y - 0.6, 0, 0xa8977a);
    for (const z of [-3.2, 3.2]) k.light(x, WATER_Y + 6, z);
  }
  for (const z of [-2.2, 2.2]) for (const dz of [-0.18, 0.18]) {
    const pts = cable(L, 0.25, 0.75, WATER_Y + 10.6, DECK_Y + 0.5, z + dz);
    k.tube(pts, 0.16, Ch, 48);
    if (dz < 0) { hangers(k, pts, Ch); cableLights(k, pts); }
  }
  for (const x of [0.5, L - 0.5]) k.box(2.4, 2, 6, x, DECK_Y - 1.4, 0, 0xb5a27c);
  for (const z of [-2.6, 2.6]) { lion(k, 1.2, z, -1); lion(k, L - 1.2, z, 1); }
}

function suspension(k: Kit, L: number, color: number, truss: boolean) {
  const t1 = truss ? 0.22 : 0.12, t2 = 1 - t1, top = truss ? 8 : 9.5;
  for (const t of [t1, t2]) {
    const x = L * t;
    for (const z of [-1.9, 1.9]) {
      k.box(0.7, top - WATER_Y, 0.7, x, WATER_Y, z, color);
      if (truss) {                                                   // turulmadár kiterjesztett szárnnyal
        k.box(0.9, 0.3, 0.9, x, top, z, 0x2f5d4a);
        k.add(new THREE.ConeGeometry(0.22, 0.9, 5).rotateZ(Math.PI / 2), GOLD, mat(x, top + 0.75, z));
        k.add(new THREE.BoxGeometry(0.4, 0.06, 1.8).rotateX(0.25), GOLD, mat(x, top + 0.95, z));
        k.add(new THREE.SphereGeometry(0.1, 5, 4), 0xffd54a, mat(x, top + 1.9, z));
      } else k.light(x, top + 0.3, z);
    }
    if (!truss) { k.box(0.7, 0.7, 4.5, x, top - 0.7, 0, color); k.box(0.5, 0.5, 4.3, x, top - 3.5, 0, color); }
    else { k.box(0.5, 0.5, 4.3, x, top - 2.5, 0, color); k.box(0.5, 0.5, 4.3, x, top - 5, 0, color); }
    k.box(2.6, 1.6, 4.8, x, WATER_Y - 0.4, 0, 0xb8b0a0);
  }
  for (const z of [-1.9, 1.9]) {
    const pts = cable(L, t1, t2, top - 0.3, DECK_Y + 0.4, z);
    k.tube(pts, truss ? 0.28 : 0.14, color, 48);
    hangers(k, pts, color);
    cableLights(k, pts);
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
      k.add(new THREE.TorusGeometry(w / 2 - 0.4, 0.35, 5, 14, Math.PI), color, new THREE.Matrix4().makeTranslation(cx, WATER_Y + 0.2, z));
      for (let j = 1; j < 6; j++) {                                  // ív és pálya közti oszlopok
        const f = j / 6, ax = cx + (f - 0.5) * (w - 0.8), ay = WATER_Y + 0.2 + Math.sqrt(Math.max(0, (w / 2 - 0.4) ** 2 - ((f - 0.5) * (w - 0.8)) ** 2));
        if (DECK_Y - 0.7 - ay > 0.2) k.box(0.15, DECK_Y - 0.7 - ay, 0.15, ax, ay, z, color);
      }
    }
    if (i > 0) {
      k.box(1.8, DECK_Y - 0.7 - WATER_Y + 0.5, 4.4, i * w, WATER_Y - 0.5, 0, 0xcfc6ad);
      k.cone(0.9, 1.2, 4, i * w - 1.2, WATER_Y - 0.5, 0, 0xcfc6ad);
      k.light(i * w, DECK_Y + 2.2, 0);
    }
  }
}

function girder(k: Kit, L: number) {
  const spans = Math.max(2, Math.round(L / 12));
  for (let i = 1; i < spans; i++) k.box(1.4, DECK_Y - 0.7 - WATER_Y + 0.5, 3.4, (i * L) / spans, WATER_Y - 0.5, 0, 0xb9b3a6);
  k.box(L, 0.9, 3.2, L / 2, DECK_Y - 1.6, 0, 0x5b6066);
  for (const z of [-1.7, 1.7]) k.box(L, 1, 0.15, L / 2, DECK_Y - 1.6, z, 0x4b5056);
}
