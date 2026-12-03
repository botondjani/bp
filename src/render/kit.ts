// Geometria-gyűjtő: sok kis alakzatot egyetlen, csúcsszínezett mesh-be fűz (kevés draw call).
import * as THREE from 'three';

export type ColorSpec = number | ((tri: number) => number);

export class Kit {
  private pos: number[] = [];
  private col: number[] = [];
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()];
  /** Díszkivilágítás pontjai (világkoordinátában), éjjel világítanak. */
  lights: THREE.Vector3[] = [];
  private c = new THREE.Color();

  /** Lokális koordináta-rendszer: eltolás + forgatás (Y körül) + skála. */
  push(x: number, y: number, z: number, ry = 0, s = 1) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, s, s));
    this.stack.push(this.top().clone().multiply(m));
    return this;
  }
  pop() { this.stack.pop(); return this; }
  private top() { return this.stack[this.stack.length - 1]; }

  add(geo: THREE.BufferGeometry, color: ColorSpec, local?: THREE.Matrix4) {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone());
    const m = this.top().clone();
    if (local) m.multiply(local);
    g.applyMatrix4(m);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.c.set(typeof color === 'number' ? color : color(Math.floor(i / 3)));
      this.col.push(this.c.r, this.c.g, this.c.b);
    }
    return this;
  }

  box(w: number, h: number, d: number, x: number, y: number, z: number, color: ColorSpec, ry = 0) {
    return this.add(new THREE.BoxGeometry(w, h, d), color, mat(x, y + h / 2, z, ry));
  }
  cyl(rt: number, rb: number, h: number, seg: number, x: number, y: number, z: number, color: ColorSpec) {
    return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, mat(x, y + h / 2, z));
  }
  cone(r: number, h: number, seg: number, x: number, y: number, z: number, color: ColorSpec) {
    return this.add(new THREE.ConeGeometry(r, h, seg), color, mat(x, y + h / 2, z));
  }
  /** Félgömb kupola, sy függőleges nyújtással. */
  dome(r: number, seg: number, x: number, y: number, z: number, color: ColorSpec, sy = 1) {
    const g = new THREE.SphereGeometry(r, seg, Math.max(3, seg >> 2), 0, Math.PI * 2, 0, Math.PI / 2);
    return this.add(g, color, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(1, sy, 1)));
  }
  /** Nyeregtető: szélesség (x), magasság, hossz (z). */
  gable(w: number, h: number, len: number, x: number, y: number, z: number, color: ColorSpec, ry = 0) {
    const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
    const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }).translate(0, 0, -len / 2);
    return this.add(g, color, mat(x, y, z, ry));
  }
  /** Csőszerű íves elem (lánc, kábel, tartó) pontsorozaton át. */
  tube(pts: THREE.Vector3[], r: number, color: ColorSpec, seg = 24) {
    return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, 5, false), color);
  }

  /** Fénypont a lokális koordináta-rendszerben. */
  light(x: number, y: number, z: number) {
    this.lights.push(new THREE.Vector3(x, y, z).applyMatrix4(this.top()));
    return this;
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    return g;
  }

  mesh(): THREE.Mesh {
    return new THREE.Mesh(this.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  }
}

export function mat(x: number, y: number, z: number, ry = 0) {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(1, 1, 1));
}

/** Zsolnay-mintás tetőcserép: háromszögenként váltakozó színek. */
export function tiles(palette: number[], seed = 1): (tri: number) => number {
  return (t) => palette[Math.abs(Math.floor(Math.sin((t >> 1) * 12.9898 + seed) * 43758.5453)) % palette.length];
}
