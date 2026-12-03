// Járműmodellek. Minden típus három részből áll:
//  body  – fehér alapú karosszéria, a példányszín (típusszín) festi,
//  glass – ablakok, szélvédő, lámpák (éjjel világítanak),
//  dark  – kerekek, alváz, áramszedő (nem színeződik).
// Helyi koordináták: +x a menetirány, y=0 a pálya síkja.
import * as THREE from 'three';
import type { Mode } from '../sim/network';
import { Kit, mat } from './kit';

export interface VehicleModel { body: THREE.BufferGeometry; glass: THREE.BufferGeometry; dark: THREE.BufferGeometry; roof: { len: number; w: number; y: number } }

const BODY = 0xffffff, ACCENT = 0xc9c9c9, GLASS = 0x26323d, LIGHT = 0xfff1c2, TAIL = 0xb3261e, DARK = 0x1d1f22, GREY = 0x55595f;

function wheel(d: Kit, x: number, z: number, r: number) {
  d.add(new THREE.CylinderGeometry(r, r, 0.28, 10).rotateX(Math.PI / 2), DARK, mat(x, r, z));
  d.add(new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.3, 8).rotateX(Math.PI / 2), GREY, mat(x, r, z));
}

/** Busz-alap (busz, troli, pótlóbusz). */
function busBody(b: Kit, g: Kit, d: Kit, len: number, w: number, h: number) {
  const half = len / 2;
  b.box(len, h - 0.35, w, 0, 0.3, 0, BODY);
  b.box(len - 0.2, 0.15, w - 0.1, 0, h - 0.05, 0, BODY);
  b.box(len, 0.12, w + 0.02, 0, 0.55, 0, ACCENT);                     // díszcsík
  b.box(1.2, 0.25, w * 0.6, -half * 0.35, h + 0.1, 0, ACCENT);        // klíma
  g.box(len - 1.3, 0.62, w + 0.03, -0.25, 1.0, 0, GLASS);              // oldalablakok
  g.box(0.05, 0.95, w - 0.2, half + 0.01, 0.8, 0, GLASS);              // szélvédő
  g.box(0.05, 0.5, w - 0.4, -half - 0.01, 1.1, 0, GLASS);
  for (const x of [half - 0.6, -0.2]) g.box(0.55, 1.15, 0.04, x, 0.4, w / 2 + 0.01, GLASS);   // ajtók
  for (const z of [-w * 0.32, w * 0.32]) { g.box(0.06, 0.16, 0.3, half + 0.02, 0.48, z, LIGHT); g.box(0.06, 0.16, 0.25, -half - 0.02, 0.5, z, TAIL); }
  d.box(0.12, 0.22, w, half, 0.25, 0, DARK);
  d.box(0.12, 0.22, w, -half, 0.25, 0, DARK);
  for (const x of [half - 1.1, -half + 1.2]) for (const z of [-w / 2 + 0.12, w / 2 - 0.12]) wheel(d, x, z, 0.32);
}

export function buildVehicle(m: Mode): VehicleModel {
  const b = new Kit(), g = new Kit(), d = new Kit();
  let roof = { len: 4, w: 1.2, y: 2 };
  switch (m) {
    case 'bus': case 'replacement':
      busBody(b, g, d, 5, 2, 2);
      roof = { len: 2.4, w: 1.2, y: 2.25 };
      break;
    case 'trolley': {
      busBody(b, g, d, 5.5, 2, 2.1);
      d.box(1, 0.2, 1.1, -0.6, 2.15, 0, GREY);                       // áramszedő-talp
      for (const z of [-0.4, 0.4]) d.add(new THREE.BoxGeometry(4.4, 0.09, 0.09).rotateZ(0.28), DARK, mat(-2.2, 2.85, z));
      roof = { len: 2.8, w: 1.2, y: 2.3 };
      break;
    }
    case 'volan': {                                                  // távolsági autóbusz
      const len = 5.8, w = 2.1, h = 2.4, half = len / 2;
      b.box(len, h - 0.4, w, 0, 0.35, 0, BODY);
      b.box(len - 0.4, 0.2, w - 0.15, 0, h - 0.05, 0, BODY);
      b.box(len - 0.8, 0.08, w + 0.02, -0.2, 0.8, 0, ACCENT);
      g.box(len - 1.1, 0.75, w + 0.03, -0.3, 1.3, 0, 0x1b242d);       // sötétített ablaksor
      g.add(new THREE.BoxGeometry(0.05, 1.2, w - 0.15).rotateZ(-0.18), GLASS, mat(half + 0.05, 1.3, 0));
      g.box(0.55, 1.3, 0.04, half - 0.55, 0.4, w / 2 + 0.01, GLASS);
      for (const z of [-0.65, 0.65]) { g.box(0.06, 0.16, 0.3, half + 0.02, 0.6, z, LIGHT); g.box(0.06, 0.2, 0.25, -half - 0.02, 0.6, z, TAIL); }
      d.box(len - 1.6, 0.4, 0.04, -0.3, 0.38, w / 2 + 0.01, GREY);     // csomagtér-ajtók
      for (const x of [half - 1.2, -half + 1.4, -half + 0.6]) for (const z of [-w / 2 + 0.12, w / 2 - 0.12]) wheel(d, x, z, 0.34);
      roof = { len: 3.4, w: 1.2, y: 2.45 };
      break;
    }
    case 'tram': {                                                   // háromtagú, alacsony padlós
      const w = 2.1;
      for (const cx of [-2.65, 0, 2.65]) {
        b.box(2.5, 1.75, w, cx, 0.2, 0, BODY);
        b.box(2.4, 0.12, w - 0.1, cx, 1.95, 0, ACCENT);
        g.box(2.2, 0.85, w + 0.03, cx, 0.95, 0, GLASS);
        g.box(0.5, 1.4, 0.04, cx + 0.6, 0.25, w / 2 + 0.01, GLASS);
      }
      for (const x of [-1.32, 1.32]) d.box(0.18, 1.6, w - 0.2, x, 0.25, 0, DARK);   // harmonika
      for (const s of [-1, 1]) {
        b.add(new THREE.BoxGeometry(0.6, 1.5, w - 0.1).translate(0, 0.75, 0), BODY, mat(s * 4.1, 0.2, 0));
        g.add(new THREE.BoxGeometry(0.05, 0.95, w - 0.3).rotateZ(s * -0.12), GLASS, mat(s * 4.42, 1.1, 0));
        for (const z of [-0.6, 0.6]) g.box(0.06, 0.14, 0.26, s * 4.42, 0.45, z, s > 0 ? LIGHT : TAIL);
      }
      d.box(8.2, 0.22, w - 0.1, 0, 0, 0, DARK);
      d.box(0.8, 0.15, 0.8, 0, 2.02, 0, GREY);                       // áramszedő
      for (const s of [-1, 1]) d.add(new THREE.BoxGeometry(1.1, 0.07, 0.07).rotateZ(s * 0.75), DARK, mat(s * 0.35, 2.45, 0));
      d.box(0.08, 0.07, 1.2, 0, 2.85, 0, DARK);
      roof = { len: 7, w: 1.1, y: 2.12 };
      break;
    }
    case 'metro': {                                                  // kétkocsis szerelvény
      const w = 2.5;
      for (const cx of [-2.55, 2.55]) {
        b.box(4.9, 1.95, w, cx, 0.35, 0, BODY);
        b.box(4.7, 0.15, w - 0.15, cx, 2.3, 0, ACCENT);
        g.box(4.2, 0.7, w + 0.03, cx, 1.2, 0, GLASS);
        for (const dx of [-1.6, 0, 1.6]) g.box(0.55, 1.4, w + 0.04, cx + dx, 0.45, 0, 0x3a4652);   // ajtók
        for (const dx of [-1.6, 1.6]) d.box(1.1, 0.35, w - 0.3, cx + dx, 0, 0, DARK);              // forgóváz
      }
      d.box(0.22, 1.6, w - 0.4, 0, 0.45, 0, DARK);
      for (const s of [-1, 1]) {
        b.add(new THREE.BoxGeometry(0.5, 1.7, w - 0.1).translate(0, 0.85, 0), BODY, mat(s * 5.2, 0.35, 0));
        g.add(new THREE.BoxGeometry(0.05, 0.85, w - 0.5).rotateZ(s * -0.2), GLASS, mat(s * 5.48, 1.45, 0));
        for (const z of [-0.8, 0.8]) g.box(0.06, 0.16, 0.3, s * 5.48, 0.65, z, s > 0 ? LIGHT : TAIL);
      }
      roof = { len: 8.6, w: 1.3, y: 2.4 };
      break;
    }
    case 'rail': {                                                   // mozdony + két kocsi
      const w = 2.6;
      // mozdony
      b.box(4.4, 2.2, w, 5.7, 0.45, 0, BODY);
      b.box(4.2, 0.2, w - 0.3, 5.7, 2.65, 0, ACCENT);
      g.add(new THREE.BoxGeometry(0.05, 0.75, w - 0.4).rotateZ(-0.15), GLASS, mat(7.93, 1.95, 0));
      for (const z of [-0.85, 0.85]) g.box(0.06, 0.18, 0.3, 7.94, 0.9, z, LIGHT);
      g.box(0.6, 0.55, w + 0.03, 7.3, 1.8, 0, GLASS);
      d.box(1.3, 0.2, 1, 5.7, 2.85, 0, GREY);
      for (const s of [-1, 1]) d.add(new THREE.BoxGeometry(1.2, 0.07, 0.07).rotateZ(s * 0.7), DARK, mat(5.7 + s * 0.38, 3.3, 0));
      d.box(0.08, 0.07, 1.3, 5.7, 3.72, 0, DARK);
      // két személykocsi
      for (const cx of [0.55, -4.95]) {
        b.box(5.3, 2.1, w, cx, 0.45, 0, BODY);
        b.box(5.1, 0.22, w - 0.3, cx, 2.55, 0, ACCENT);
        b.box(5.3, 0.15, w + 0.02, cx, 1.0, 0, ACCENT);
        g.box(4.4, 0.6, w + 0.03, cx, 1.55, 0, GLASS);
        for (const dx of [-2.2, 2.2]) g.box(0.5, 1.5, w + 0.04, cx + dx, 0.55, 0, 0x3a4652);
      }
      for (const cx of [5.7, 0.55, -4.95]) for (const dx of [-1.6, 1.6]) d.box(1.2, 0.45, w - 0.4, cx + dx, 0, 0, DARK);
      for (const x of [3.4, -2.3]) d.box(0.3, 1.7, w - 0.6, x, 0.55, 0, DARK);
      g.box(0.06, 0.2, 0.3, -7.62, 0.9, 0.8, TAIL); g.box(0.06, 0.2, 0.3, -7.62, 0.9, -0.8, TAIL);
      roof = { len: 13, w: 1.2, y: 2.75 };
      break;
    }
  }
  return { body: b.geometry(), glass: g.geometry(), dark: d.geometry(), roof };
}
