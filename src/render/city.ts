// Statikus low-poly Budapest: domborzat két parttal, Duna rakpartokkal, Margit-sziget, épületek, ikonikus épületek, hidak.
import * as THREE from 'three';
import type { Sim } from '../sim/sim';
import type { Vec2 } from '../sim/network';
import { buildLandmarks } from './landmarks';
import { Kit } from './kit';
import { MODE_COLOR } from '../sim/network';
import { GELLERT, Terrain, WATER_Y } from './terrain';

export const S = 100; // 1 km = 100 egység

const flat = (color: number | string, extra: THREE.MeshLambertMaterialParameters = {}) =>
  new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });

export interface City {
  group: THREE.Group;
  landmarkMat: THREE.MeshLambertMaterial;
  bulbMat: THREE.MeshBasicMaterial;
  glowMat: THREE.MeshBasicMaterial;
  night: { value: number };            // 0 nappal … 1 éjjel (az ablak-shader is ezt olvassa)
  terrain: Terrain;
  bridges: Map<string, THREE.Mesh[]>;
  ground: THREE.Mesh[];
  groundMat: THREE.MeshLambertMaterial;
  buildingMat: THREE.MeshLambertMaterial;
  water: THREE.Mesh;
}

const Z0 = -14, Z1 = 14, DZ = 0.05;

export function buildCity(sim: Sim): City {
  const g = new THREE.Group();
  const net = sim.net;
  const ter = new Terrain(net);
  const bankW = (z: number) => net.riverX(z) - ter.hw(z);
  const bankE = (z: number) => net.riverX(z) + ter.hw(z);

  // ---- domborzat: budai és pesti part külön sávként, a meder üresen marad
  const groundMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const URBAN = new THREE.Color(0xd9d3c3), GREEN = new THREE.Color(0x8fb779), FOREST = new THREE.Color(0x6f9a5e), CASTLE = new THREE.Color(0xd3c7a6);
  const budaD: number[] = [];
  for (let d = 0; d < 3.2; d += 0.04) budaD.push(d);
  budaD.push(3.6, 4.2, 5, 6, 7.5, 9.5, 12, 16);
  const pestD = [0, 0.03, 0.3, 1, 2, 4, 7, 11, 16, 22];
  const strip = (side: -1 | 1, ds: number[]) => {
    const pos: number[] = [], col: number[] = [], idx: number[] = [];
    const rows = Math.round((Z1 - Z0) / DZ) + 1, cols = ds.length;
    const c = new THREE.Color();
    for (let r = 0; r < rows; r++) {
      const z = Z0 + r * DZ;
      const b = side < 0 ? bankW(z) : bankE(z);
      for (const d of ds) {
        const x = b + side * d;
        const h = side < 0 ? ter.h(x, z) : 0;
        pos.push(x * S, h, z * S);
        if (ter.castleF(x, z) > 0.6) c.copy(CASTLE);
        else c.copy(URBAN).lerp(GREEN, Math.min(1, Math.max(0, (h - 2) / 5))).lerp(FOREST, Math.min(1, Math.max(0, (h - 9) / 10)));
        if (d < 0.025) c.setHex(0x8d8a82); // rakparti út
        col.push(c.r, c.g, c.b);
      }
    }
    for (let r = 0; r < rows - 1; r++) for (let j = 0; j < cols - 1; j++) {
      const a = r * cols + j, b = a + 1, c2 = a + cols, d = c2 + 1;
      if (side < 0) idx.push(a, b, c2, b, d, c2); else idx.push(a, c2, b, b, c2, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, groundMat);
    g.add(m);
    return m;
  };
  const ground = [strip(-1, budaD), strip(1, pestD)];
  for (const m of ground) m.receiveShadow = true;

  // ---- Duna: vízfelszín + kőből rakott rakpartfalak mindkét oldalon
  const wpos: number[] = [], widx: number[] = [], qpos: number[] = [], qidx: number[] = [];
  let n = 0;
  for (let z = Z0; z <= Z1 + 1e-9; z += DZ) {
    const w = bankW(z), e = bankE(z);
    wpos.push(w * S, WATER_Y, z * S, e * S, WATER_Y, z * S);
    qpos.push(w * S, 0.02, z * S, w * S, WATER_Y - 0.5, z * S, e * S, 0.02, z * S, e * S, WATER_Y - 0.5, z * S);
    if (n > 0) {
      const a = (n - 1) * 2; widx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      const q = (n - 1) * 4; qidx.push(q, q + 1, q + 4, q + 1, q + 5, q + 4, q + 2, q + 6, q + 3, q + 3, q + 6, q + 7);
    }
    n++;
  }
  const mk = (pos: number[], idx: number[], mat: THREE.Material) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, mat);
  };
  const water = mk(wpos, widx, new THREE.MeshPhongMaterial({ color: 0x3f7fae, shininess: 80, specular: 0x9fc4e0, flatShading: true, side: THREE.DoubleSide }));
  g.add(water);
  g.add(mk(qpos, qidx, flat(0xb7aa8f, { side: THREE.DoubleSide })));
  // hullámfodrok (statikus, halvány csíkok)
  const ripple = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.8, 0.18).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xa9cbe3, transparent: true, opacity: 0.5 }), 500);
  const m4 = new THREE.Matrix4();
  const rnd = mulberry(7);
  for (let i = 0; i < 500; i++) {
    const z = Z0 + 1 + rnd() * (Z1 - Z0 - 2);
    const x = net.riverX(z) + (rnd() * 2 - 1) * ter.hw(z) * 0.85;
    m4.makeTranslation(x * S, WATER_Y + 0.05, z * S);
    ripple.setMatrixAt(i, ter.onIsland(x, z) ? new THREE.Matrix4().makeScale(0, 0, 0) : m4);
  }
  g.add(ripple);

  // ---- Margit-sziget (kiemelkedő, partfallal)
  const shape = new THREE.Shape(net.def.island.map(([x, z]) => new THREE.Vector2(x * S, -z * S)));
  const isl = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.2 - WATER_Y + 0.5, bevelEnabled: false }), flat(0x86bf6f));
  isl.rotation.x = -Math.PI / 2;
  isl.position.y = WATER_Y - 0.5;
  g.add(isl);

  // ---- parkok a pesti oldalon
  const park = (x: number, z: number, w: number, d: number, rot = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w * S, d * S), flat(0x9cc98a));
    m.rotation.set(-Math.PI / 2, 0, rot);
    m.position.set(x * S, 0.06, z * S);
    g.add(m);
  };
  park(2.45, -2.15, 1.0, 0.9, 0.4);  // Városliget
  park(3.75, 2.7, 1.1, 0.8);         // Népliget

  // ---- ikonikus épületek és hidak
  const lm = buildLandmarks(net, ter);
  const landmarkMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const lmMesh = new THREE.Mesh(lm.kit.geometry(), landmarkMat);
  lmMesh.castShadow = lmMesh.receiveShadow = true;
  g.add(lmMesh);
  for (const parts of lm.decks.values()) for (const p of parts) g.add(p);

  // díszkivilágítás: a tájékozódási pontok fényei + rakparti lámpasor mindkét parton
  const lights = [...lm.kit.lights];
  for (let z = -4.6; z <= 4.2; z += 0.11) {
    lights.push(new THREE.Vector3((bankW(z) - 0.012) * S, 1.6, z * S), new THREE.Vector3((bankE(z) + 0.012) * S, 1.6, z * S));
  }
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0x9a8a60 });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 6, 4), bulbMat, lights.length);
  const glows = new THREE.InstancedMesh(new THREE.SphereGeometry(0.65, 8, 6), glowMat, lights.length);
  lights.forEach((p, i) => { const m = new THREE.Matrix4().makeTranslation(p.x, p.y, p.z); bulbs.setMatrixAt(i, m); glows.setMatrixAt(i, m); });
  g.add(bulbs, glows);

  // ---- épületek és fák
  const segs: [Vec2, Vec2][] = [];
  for (const l of sim.lines) for (let i = 1; i < l.geom.pts.length; i++) segs.push([l.geom.pts[i - 1], l.geom.pts[i]]);
  const avoid: [number, number, number][] = [
    ...net.def.landmarks.filter((l) => l.id !== 'gellerthegy').map((l) => [l.x, l.z, l.r] as [number, number, number]),
    [2.45, -2.15, 0.55], [3.75, 2.7, 0.6],
  ];
  const nearLine = (x: number, z: number, r: number) => segs.some(([a, b]) => segDist(x, z, a, b) < r);
  const bRnd = mulberry(42);
  const mats: THREE.Matrix4[] = [];
  const roofMats: THREE.Matrix4[] = [];
  const cols: THREE.Color[] = [];
  const trees: [number, number, number, number][] = [];
  const step = 0.105;
  for (let x = -6; x <= 8.5; x += step) for (let z = -8; z <= 5.5; z += step) {
    const px = x + (bRnd() - 0.5) * 0.03, pz = z + (bRnd() - 0.5) * 0.03;
    if (ter.onIsland(px, pz)) {
      if (bRnd() < 0.8 && !nearLine(px, pz, 0.03)) trees.push([px, pz, 0.2, 1]);
      continue;
    }
    const dw = Math.abs(px - net.riverX(pz)) - ter.hw(pz);
    if (dw < 0.06) continue;
    if (avoid.some(([ax, az, ar]) => Math.hypot(px - ax, pz - az) < ar)) continue;
    const h = ter.h(px, pz);
    const buda = net.side([px, pz]) < 0;
    const castle = ter.castleF(px, pz) > 0.8;
    const slope = Math.abs(ter.h(px + 0.03, pz) - h) + Math.abs(ter.h(px, pz + 0.03) - h);
    const onGellert = Math.hypot(px - GELLERT.x, pz - GELLERT.z) < GELLERT.r;
    if (nearLine(px, pz, 0.07) || sim.net.stations.some((s) => Math.hypot(px - s.x, pz - s.z) < 0.09)) {
      if (dw < 0.12 && !nearLine(px, pz, 0.03)) trees.push([px, pz, h, 0.8]); // fasor a rakparton
      continue;
    }
    if (onGellert || (!castle && (h > 7 || slope > 1.6))) { if (bRnd() < 0.75) trees.push([px, pz, h, 1]); continue; }
    if (dw < 0.12 && bRnd() < 0.6) { trees.push([px, pz, h, 0.8]); continue; }
    const r = Math.hypot(px - 0.3, pz + 0.3);
    const dens = castle ? 0.7 : buda ? (r < 2.5 ? 0.75 : 0.45) : r < 2.4 ? 0.92 : r < 4.2 ? 0.7 : 0.4;
    if (bRnd() > dens) { if (buda && bRnd() < 0.5) trees.push([px, pz, h, 0.9]); continue; }
    const hgt = castle ? 2 + bRnd() * 1.2 : buda ? 1.8 + bRnd() * (r < 2.5 ? 2.2 : 1.4) : (r < 2.5 ? 3.2 : 2.4) + bRnd() * (r < 2.5 ? 2.6 : r < 4.2 ? 2 : 1.4) + (bRnd() < 0.03 ? 4 : 0);
    const w = (0.05 + bRnd() * 0.035) * S, d = (0.05 + bRnd() * 0.035) * S;
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (bRnd() - 0.5) * 0.3);
    mats.push(new THREE.Matrix4().compose(new THREE.Vector3(px * S, h + hgt / 2 - 1, pz * S), q, new THREE.Vector3(w, hgt + 2, d)));
    if (bRnd() < 0.7) roofMats.push(new THREE.Matrix4().compose(new THREE.Vector3(px * S, h + hgt, pz * S), q, new THREE.Vector3(w, 0.8 + bRnd() * 1.4, d)));
    const palette = castle ? [0xf0e3c0, 0xe8cfa0, 0xf3eadb, 0xdcc49a] : buda ? [0xe8d9b8, 0xd8c7a8, 0xefe6d3, 0xc9b79a, 0xe4cfc0] : [0xe6dccb, 0xd5c8b4, 0xc4b8a5, 0xefe2c4, 0xd9cdb8];
    cols.push(new THREE.Color(palette[Math.floor(bRnd() * palette.length)]));
  }
  // külvárosok a városhatárig: ritkább, alacsony beépítés és fák
  const border = net.def.border;
  for (let x = -9.6; x <= 12; x += 0.2) for (let z = -12.2; z <= 10.8; z += 0.2) {
    if (x >= -6 && x <= 8.5 && z >= -8 && z <= 5.5) continue;
    const px = x + (bRnd() - 0.5) * 0.08, pz = z + (bRnd() - 0.5) * 0.08;
    if (!inPoly(px, pz, border) || Math.abs(px - net.riverX(pz)) - ter.hw(pz) < 0.1) continue;
    if (nearLine(px, pz, 0.08) || sim.net.stations.some((st) => Math.hypot(px - st.x, pz - st.z) < 0.12)) continue;
    const h = ter.h(px, pz);
    const rr = bRnd();
    if (h > 6 || rr < 0.3) { trees.push([px, pz, h, 1]); continue; }
    if (rr > 0.62) continue;
    const hgt = 1.4 + bRnd() * 1.2, w = (0.04 + bRnd() * 0.03) * S, d = (0.04 + bRnd() * 0.03) * S;
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), bRnd() * Math.PI);
    mats.push(new THREE.Matrix4().compose(new THREE.Vector3(px * S, h + hgt / 2 - 1, pz * S), q, new THREE.Vector3(w, hgt + 2, d)));
    roofMats.push(new THREE.Matrix4().compose(new THREE.Vector3(px * S, h + hgt, pz * S), q, new THREE.Vector3(w, 1 + bRnd(), d)));
    cols.push(new THREE.Color([0xefe6d3, 0xe4d6bd, 0xf3efe6][Math.floor(bRnd() * 3)]));
  }

  const night = { value: 0 };
  const buildingMat = windowMaterial(night);
  const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), buildingMat, mats.length);
  mats.forEach((m, i) => { bm.setMatrixAt(i, m); bm.setColorAt(i, cols[i]); });
  bm.castShadow = bm.receiveShadow = true;
  g.add(bm);
  // sátortetők az épületek többségén
  const roofGeo = new THREE.ConeGeometry(0.72, 1, 4, 1).rotateY(Math.PI / 4).translate(0, 0.5, 0);
  const roofs = new THREE.InstancedMesh(roofGeo, flat(0xffffff), roofMats.length);
  const roofPal = [0x9b5a46, 0x7d6a5a, 0x8a4c3c, 0x6d7070, 0xa0664a];
  roofMats.forEach((m, i) => { roofs.setMatrixAt(i, m); roofs.setColorAt(i, new THREE.Color(roofPal[i % roofPal.length])); });
  roofs.castShadow = roofs.receiveShadow = true;
  g.add(roofs);

  const treeMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(1.6, 4.5, 5).translate(0, 2.6, 0), flat(0xffffff), trees.length);
  const tc = [new THREE.Color(0x3f7f3a), new THREE.Color(0x4d8c42), new THREE.Color(0x365f2f)];
  trees.forEach(([x, z, y, s], i) => {
    const k = s * (0.8 + bRnd() * 0.6);
    treeMesh.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x * S, y - 0.2, z * S), new THREE.Quaternion(), new THREE.Vector3(k, k, k)));
    treeMesh.setColorAt(i, tc[i % 3]);
  });
  treeMesh.castShadow = true;
  g.add(treeMesh);

  // városhatár: szaggatott sáv + „kapuk” a bevezető vonalakon
  const bk = new Kit();
  for (let i = 0; i < border.length; i++) {
    const a = border[i], b = border[(i + 1) % border.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let t = 0; t < len; t += 0.25) {
      const t2 = Math.min(len, t + 0.15);
      const x1 = a[0] + ((b[0] - a[0]) * t) / len, z1 = a[1] + ((b[1] - a[1]) * t) / len;
      const x2 = a[0] + ((b[0] - a[0]) * t2) / len, z2 = a[1] + ((b[1] - a[1]) * t2) / len;
      const dx = (x2 - x1) * S, dz = (z2 - z1) * S;
      bk.box(Math.hypot(dx, dz), 0.5, 3.2, ((x1 + x2) / 2) * S, ter.groundY((x1 + x2) / 2, (z1 + z2) / 2) + 0.05, ((z1 + z2) / 2) * S, 0xd6336c, -Math.atan2(dz, dx));
    }
  }
  sim.net.stations.forEach((st, i) => {
    if (!st.external) return;
    const l = sim.lines.find((x) => x.stops[0] === i)!;
    const c = new THREE.Color(MODE_COLOR[l.mode]).getHex();
    const [nx, nz] = [l.geom.pts[1][0] - st.x, l.geom.pts[1][1] - st.z];
    bk.push(st.x * S, ter.groundY(st.x, st.z), st.z * S, -Math.atan2(nz, nx));
    for (const zz of [-4, 4]) bk.box(0.8, 7, 0.8, 0, 0, zz, 0x444444);
    bk.box(1, 2, 9, 0, 7, 0, c);
    bk.box(1.05, 0.4, 9.05, 0, 8.2, 0, 0xffffff);
    bk.pop();
  });
  g.add(bk.mesh());

  return { group: g, terrain: ter, bridges: lm.decks, ground, groundMat, buildingMat, water, landmarkMat, bulbMat, glowMat, night };
}

/**
 * Bérház-anyag eljárásos ablakokkal: a függőleges falakon a világkoordinátából számolt ablakrács,
 * éjjel az ablakok egy része (cellánként véletlenszerűen) meleg fénnyel világít.
 */
function windowMaterial(night: { value: number }) {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = night;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWN;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp = vec4(transformed, 1.0);
        vec3 wn = objectNormal;
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
          wn = mat3(instanceMatrix) * wn;
        #endif
        vWPos = (modelMatrix * wp).xyz;
        vWN = normalize(mat3(modelMatrix) * wn);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWPos;
        varying vec3 vWN;
        uniform float uNight;
        float winMask;
        float winLit;
        float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        winMask = 0.0; winLit = 0.0;
        if (abs(vWN.y) < 0.4) {
          vec2 t = normalize(vec2(-vWN.z, vWN.x));
          vec2 cell = vec2(dot(vWPos.xz, t) / 1.15, vWPos.y / 1.05);
          vec2 f = fract(cell);
          winMask = step(0.22, f.x) * step(f.x, 0.78) * step(0.28, f.y) * step(f.y, 0.82);
          winLit = step(0.62, hash21(floor(cell) + floor(vWPos.xz / 9.0)));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.22, 0.25, 0.3), winMask * 0.7);
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0, 0.72, 0.38) * winMask * winLit * uNight * 0.9;`);
  };
  return m;
}

function inPoly(x: number, z: number, p: Vec2[]) {
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    if ((p[i][1] > z) !== (p[j][1] > z) && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) inside = !inside;
  }
  return inside;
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
