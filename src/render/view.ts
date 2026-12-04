// Three.js nézet: kamera, vonalak, megállók, járművek, egységek, nappal/éjszaka. Csak olvassa a szimulációt.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Sim, Vehicle } from '../sim/sim';
import { MODE_COLOR, type Mode } from '../sim/network';
import { buildCity, City, S } from './city';
import { Terrain, WATER_Y } from './terrain';
import { buildVehicle } from './vehicles';

const BOATS = 7;
/** Érintőképernyős eszköz (telefon, tablet). */
export const TOUCH = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

export type Pick = { kind: 'station'; idx: number } | { kind: 'vehicle'; id: number } | { kind: 'line'; idx: number } | { kind: 'bridge'; id: string } | null;

const GREEN = new THREE.Color(0x2ecc40), YELLOW = new THREE.Color(0xffdc00), RED = new THREE.Color(0xff3b30);
export function heat(t: number, out = new THREE.Color()) {
  t = Math.max(0, Math.min(1, t));
  return t < 0.5 ? out.copy(GREEN).lerp(YELLOW, t * 2) : out.copy(YELLOW).lerp(RED, (t - 0.5) * 2);
}
export const vehHeat = (r: number) => (r - 0.3) / 0.7;
export const segHeat = (h: number) => (h - 0.15) / 0.8;

const MAXV = 600;
const VEH: Record<Mode, { len: number; w: number; h: number }> = {
  metro: { len: 10, w: 2.6, h: 2.4 },
  tram: { len: 8, w: 2.1, h: 2.1 },
  trolley: { len: 5.5, w: 2, h: 2.1 },
  bus: { len: 5, w: 2, h: 2 },
  volan: { len: 5.8, w: 2.1, h: 2.3 },
  rail: { len: 16, w: 2.7, h: 2.7 },
  replacement: { len: 5, w: 2, h: 2 },
};
const MODES = Object.keys(VEH) as Mode[];
const LINE_W: Record<Mode, number> = { metro: 3.4, tram: 2.5, trolley: 1.9, bus: 1.9, volan: 1.9, rail: 3.2, replacement: 2.2 };

interface LineMesh { mesh: THREE.Mesh; segRanges: [number, number][]; base: THREE.Color; line: number }

export class View {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  city: City;
  heatMode = true;
  highlight = -1; // kiemelt vonal
  private sun = new THREE.DirectionalLight(0xffffff, 1.6);
  private hemi = new THREE.HemisphereLight(0xdfefff, 0x7a6a55, 1.1);
  private lineMeshes: LineMesh[] = [];
  private stations: THREE.InstancedMesh;
  private rings: THREE.InstancedMesh;
  private bodies = new Map<Mode, THREE.InstancedMesh>();
  private glass = new Map<Mode, THREE.InstancedMesh>();
  private darks = new Map<Mode, THREE.InstancedMesh>();
  private roofs = new Map<Mode, THREE.InstancedMesh>();
  private glassMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x000000 });
  private bodyIds = new Map<Mode, number[]>();
  private halos: THREE.InstancedMesh;
  private haloN = 0;
  private units: THREE.InstancedMesh;
  private beacons: THREE.InstancedMesh;
  private markers: THREE.InstancedMesh;
  private draft: THREE.Line;
  private routes: THREE.LineSegments;
  private fly: { from: THREE.Vector3; to: THREE.Vector3; camFrom: THREE.Vector3; t: number } | null = null;
  private tmpM = new THREE.Matrix4();
  private tmpC = new THREE.Color();
  private q = new THREE.Quaternion();
  private up = new THREE.Vector3(0, 1, 0);
  private white = new THREE.Color(1, 1, 1);
  private calm = new THREE.Color(0.62, 0.64, 0.66);
  private sunDir = new THREE.Vector3(-400, 800, 300);
  private lineDim = 1;
  private time = 0;
  private ter!: Terrain;
  private boats!: THREE.InstancedMesh;

  constructor(private canvas: HTMLCanvasElement, private sim: Sim) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    // telefonon kisebb felbontás és árnyék nélkül a folyamatos képfrissítésért
    this.renderer.setPixelRatio(Math.min(TOUCH ? 1.5 : 2, window.devicePixelRatio));
    this.renderer.shadowMap.enabled = !TOUCH;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.camera = new THREE.PerspectiveCamera(45, 1, 5, 8000);
    this.camera.position.set(40, 430, 420);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.set(20, 0, -60);
    this.controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
    this.controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
    this.controls.screenSpacePanning = false;
    this.controls.enableDamping = true;
    this.controls.minDistance = 40;
    this.controls.maxDistance = 2600;
    this.controls.maxPolarAngle = 1.25;
    this.scene.fog = new THREE.Fog(0xbfd7e6, 2000, 5000);
    this.sun.position.set(-400, 800, 300);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = sc.bottom = -320; sc.right = sc.top = 320; sc.near = 50; sc.far = 2500;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.6;
    this.scene.add(this.sun, this.sun.target, this.hemi);

    this.city = buildCity(sim);
    this.ter = this.city.terrain;
    this.scene.add(this.city.group);
    this.boats = new THREE.InstancedMesh(boatGeo(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), BOATS);
    this.scene.add(this.boats);
    sim.lines.forEach((l) => this.addLineMesh(l.idx));

    const N = sim.N;
    this.stations = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 8), new THREE.MeshLambertMaterial(), N);
    this.rings = new THREE.InstancedMesh(new THREE.TorusGeometry(2.6, 0.55, 6, 16).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial(), N);
    this.scene.add(this.stations, this.rings);

    // telítettség szerint pulzáló glória a járművek alatt
    this.halos = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), MAXV * 2);
    this.halos.count = 0;
    this.scene.add(this.halos);
    const darkMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    for (const m of MODES) {
      const vm = buildVehicle(m);
      const body = new THREE.InstancedMesh(vm.body, new THREE.MeshLambertMaterial({ flatShading: true }), MAXV);
      const glass = new THREE.InstancedMesh(vm.glass, this.glassMat, MAXV);
      const dark = new THREE.InstancedMesh(vm.dark, darkMat, MAXV);
      // telítettség-jelző csík a tetőn
      const roof = new THREE.InstancedMesh(new THREE.BoxGeometry(vm.roof.len, 0.14, vm.roof.w * 0.45).translate(0, vm.roof.y + 0.07, 0), new THREE.MeshBasicMaterial(), MAXV);
      body.count = glass.count = dark.count = roof.count = 0;
      body.castShadow = true;
      this.bodies.set(m, body); this.glass.set(m, glass); this.darks.set(m, dark); this.roofs.set(m, roof); this.bodyIds.set(m, []);
      this.scene.add(body, glass, dark, roof);
    }
    this.units = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 1.4, 1.4).translate(0, 1.4, 0), new THREE.MeshLambertMaterial(), 32);
    this.beacons = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 0.5, 0.9).translate(0, 2.4, 0), new THREE.MeshBasicMaterial(), 32);
    this.markers = new THREE.InstancedMesh(new THREE.TorusGeometry(1, 0.08, 6, 32).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.85 }), 64);
    this.units.count = this.beacons.count = this.markers.count = 0;
    this.scene.add(this.units, this.beacons, this.markers);

    this.routes = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ vertexColors: true, fog: false }));
    this.routes.frustumCulled = false;
    this.scene.add(this.routes);
    this.draft = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({ color: 0xff7a00, dashSize: 4, gapSize: 3 }));
    this.scene.add(this.draft);
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private addLineMesh(li: number) {
    const l = this.sim.lines[li];
    const w = LINE_W[l.mode] / 2;
    const off = ((li % 5) - 2) * 1.1;
    const pos: number[] = [], idx: number[] = [];
    const segRanges: [number, number][] = [];
    const { pts, cum, stopD } = l.geom;
    for (let s = 0; s < l.n - 1; s++) {
      const start = pos.length / 3;
      for (let i = 1; i < pts.length; i++) {
        if (cum[i - 1] < stopD[s] - 1e-9 || cum[i] > stopD[s + 1] + 1e-9) continue;
        const a = pts[i - 1], b = pts[i];
        const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1;
        const nx = (-dz / len), nz = dx / len;
        const pieces = Math.max(1, Math.ceil(len / 0.03)); // domborzatkövetés
        for (let q = 0; q < pieces; q++) {
          const v = pos.length / 3;
          for (const [t, sgn] of [[q / pieces, -1], [q / pieces, 1], [(q + 1) / pieces, -1], [(q + 1) / pieces, 1]] as const) {
            const x = a[0] + dx * t, z = a[1] + dz * t;
            pos.push(x * S + nx * (off + sgn * w), this.ter.lineY(l.mode, x, z) + li * 0.01, z * S + nz * (off + sgn * w));
          }
          idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
        }
      }
      segRanges.push([start, pos.length / 3]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    this.scene.add(mesh);
    this.lineMeshes.push({ mesh, segRanges, base: new THREE.Color(l.color), line: li });
  }

  /** Pótlóvonal-előnézet (megállók sorban). */
  setDraft(stations: number[]) {
    const pts = stations.map((s) => { const st = this.sim.net.stations[s]; return new THREE.Vector3(st.x * S, this.ter.groundY(st.x, st.z) + 3, st.z * S); });
    this.draft.geometry.dispose();
    this.draft.geometry = new THREE.BufferGeometry().setFromPoints(pts);
    this.draft.computeLineDistances();
  }

  flyTo(x: number, z: number) {
    const to = new THREE.Vector3(x * S, this.ter.groundY(x, z), z * S);
    this.fly = { from: this.controls.target.clone(), to, camFrom: this.camera.position.clone(), t: 0 };
  }

  /** Képernyőpont → világ (projekcióhoz a HTML-címkékhez). */
  project(x: number, y: number, z: number): { x: number; y: number; visible: boolean } {
    const v = new THREE.Vector3(x * S, y + this.ter.groundY(x, z), z * S).project(this.camera);
    return { x: (v.x + 1) / 2 * this.canvas.clientWidth, y: (1 - v.y) / 2 * this.canvas.clientHeight, visible: v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 };
  }
  camDistance() { return this.camera.position.distanceTo(this.controls.target); }

  pick(clientX: number, clientY: number): Pick {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const targets: THREE.Object3D[] = [this.stations, this.rings, ...this.bodies.values(), ...this.glass.values(), ...this.darks.values(), ...this.roofs.values()];
    const hit = ray.intersectObjects(targets, false)[0];
    if (hit && hit.instanceId !== undefined) {
      if (hit.object === this.stations || hit.object === this.rings) return { kind: 'station', idx: hit.instanceId };
      for (const [m, mesh] of [...this.bodies, ...this.glass, ...this.darks, ...this.roofs]) {
        if (mesh === hit.object) return { kind: 'vehicle', id: this.bodyIds.get(m)![hit.instanceId] };
      }
    }
    // közelítő találat megállóra (kis zoomnál nehéz eltalálni)
    const p = ray.intersectObjects(this.city.ground, false)[0]?.point ?? ray.ray.intersectPlane(new THREE.Plane(this.up, 0), new THREE.Vector3());
    if (p) {
      let best = -1, bd = Math.max(TOUCH ? 7 : 4, this.camDistance() * (TOUCH ? 0.025 : 0.012));
      this.sim.net.stations.forEach((s, i) => { const d = Math.hypot(s.x * S - p.x, s.z * S - p.z); if (d < bd) { bd = d; best = i; } });
      if (best >= 0) return { kind: 'station', idx: best };
    }
    // híd, majd vonal
    const decks = [...this.city.bridges].flatMap(([id, parts]) => parts.map((m) => [id, m] as const));
    const bh = ray.intersectObjects(decks.map(([, m]) => m), false)[0];
    if (bh) return { kind: 'bridge', id: decks.find(([, m]) => m === bh.object)![0] };
    ray.params.Line = { threshold: 1 };
    const lh = ray.intersectObjects(this.lineMeshes.filter((l) => l.mesh.visible).map((l) => l.mesh), false)[0];
    if (lh) return { kind: 'line', idx: this.lineMeshes.find((l) => l.mesh === lh.object)!.line };
    return null;
  }

  update(alpha: number, dtReal: number) {
    const sim = this.sim;
    this.time += dtReal;
    while (this.lineMeshes.length < sim.lines.length) this.addLineMesh(this.lineMeshes.length);

    if (this.fly) {
      this.fly.t = Math.min(1, this.fly.t + dtReal / 0.9);
      const e = 1 - Math.pow(1 - this.fly.t, 3);
      const off = this.fly.camFrom.clone().sub(this.fly.from);
      if (off.length() > 450) off.setLength(450);
      const tgt = this.fly.from.clone().lerp(this.fly.to, e);
      this.controls.target.copy(tgt);
      this.camera.position.copy(this.fly.camFrom.clone().lerp(this.fly.to.clone().add(off), e));
      if (this.fly.t >= 1) this.fly = null;
    }
    this.controls.update();
    // az árnyékkamera a nézett terület fölött jár
    const tg = this.controls.target;
    this.sun.target.position.copy(tg);
    this.sun.position.copy(tg).add(this.sunDir);

    this.dayNight();

    // vonalak
    const blink = 0.5 + 0.5 * Math.sin(this.time * 6);
    for (const lm of this.lineMeshes) {
      const l = sim.lines[lm.line];
      lm.mesh.visible = l.active;
      if (!l.active) continue;
      const col = lm.mesh.geometry.getAttribute('color') as THREE.BufferAttribute;
      lm.segRanges.forEach(([a, b], s) => {
        let c: THREE.Color;
        if (l.blockCount[s] > 0) c = this.tmpC.setRGB(0.15 + 0.6 * blink, 0.05, 0.05);
        else if (this.heatMode) {
          // nyugodt szakasz: halvány vonalszín; csak a terhelt (sárga→piros) szakasz színes
          const hv = l.segHeat[s];
          c = hv > 0.55 ? heat(0.5 + 0.5 * Math.min(1, (hv - 0.55) / 0.4), this.tmpC) : this.tmpC.copy(lm.base).lerp(this.calm, 0.55);
        }
        else c = this.tmpC.copy(lm.base);
        if (lm.line === this.highlight) c.lerp(this.white, 0.25 + 0.35 * blink);
        c.multiplyScalar(this.lineDim);
        for (let i = a; i < b; i++) col.setXYZ(i, c.r, c.g, c.b);
      });
      col.needsUpdate = true;
    }

    // megállók
    sim.net.stations.forEach((s, i) => {
      const c = sim.waitTotal[i] / sim.capAt(i);
      const h = 3 + 7 * Math.min(1.5, Math.max(0, c - 0.3)), gy = this.ter.groundY(s.x, s.z);
      this.tmpM.compose(new THREE.Vector3(s.x * S, gy + h / 2, s.z * S), this.q.identity(), new THREE.Vector3(1.1, h, 1.1));
      this.stations.setMatrixAt(i, this.tmpM);
      if (c < 0.5) this.tmpC.copy(this.calm); else heat(0.5 + 0.5 * Math.min(1, (c - 0.5) / 0.6), this.tmpC);
      this.stations.setColorAt(i, this.tmpC);
      this.tmpM.makeTranslation(s.x * S, gy + 1.6, s.z * S);
      this.rings.setMatrixAt(i, this.tmpM);
      this.rings.setColorAt(i, this.tmpC);
    });
    for (const m of [this.stations, this.rings]) { m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true; }

    // járművek
    const counts = new Map<Mode, number>();
    for (const m of this.bodies.keys()) { counts.set(m, 0); this.bodyIds.get(m)!.length = 0; }
    this.haloN = 0;
    for (const v of sim.vehicles) this.placeVehicle(v, alpha, counts, blink);
    this.halos.count = this.haloN;
    this.halos.instanceMatrix.needsUpdate = true;
    if (this.halos.instanceColor) this.halos.instanceColor.needsUpdate = true;
    for (const [m, n] of counts) {
      for (const x of [this.bodies.get(m)!, this.glass.get(m)!, this.darks.get(m)!, this.roofs.get(m)!]) {
        x.count = n;
        x.instanceMatrix.needsUpdate = true;
        if (x.instanceColor) x.instanceColor.needsUpdate = true;
      }
    }

    // szerelők / rendőrök
    let u = 0;
    for (const un of sim.units) {
      if (un.state === 'idle' || un.state === 'gone') continue;
      this.q.setFromAxisAngle(this.up, -un.ang);
      this.tmpM.compose(new THREE.Vector3(un.x * S, this.ter.lineY('bus', un.x, un.z), un.z * S), this.q, new THREE.Vector3(2.6, 2.6, 2.6));
      this.units.setMatrixAt(u, this.tmpM);
      this.beacons.setMatrixAt(u, this.tmpM);
      this.units.setColorAt(u, this.tmpC.set(un.kind === 'police' ? 0xf4f4f4 : 0xffa000));
      const on = Math.sin(this.time * 14 + u) > 0;
      this.beacons.setColorAt(u, this.tmpC.set(un.kind === 'police' ? (on ? 0x1e6bff : 0xff2020) : (on ? 0xffd000 : 0x664400)));
      u++;
    }
    this.units.count = this.beacons.count = u;
    // a kiküldött egységek hátralévő útvonala szaggatott vonallal
    const rp: number[] = [], rc: number[] = [];
    for (const un of sim.units) {
      if (un.state !== 'go' || !un.path) continue;
      const pts = [[un.x, un.z] as const, ...un.path.pts.filter((_, i) => un.path!.cum[i] > un.d)];
      const col = un.kind === 'police' ? [0.3, 0.55, 1] : [1, 0.62, 0.1];
      for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
        const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 0.04));
        for (let j = 0; j < n; j += 2) {   // szaggatás: minden második darab
          const t0 = j / n, t1 = Math.min(1, (j + 1) / n);
          for (const t of [t0, t1]) {
            const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
            rp.push(x * S, this.ter.groundY(x, z) + 2.5, z * S); rc.push(...col);
          }
        }
      }
    }
    const rg = this.routes.geometry;
    rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
    rg.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3));
    rg.computeBoundingSphere();
    for (const x of [this.units, this.beacons]) { x.instanceMatrix.needsUpdate = true; if (x.instanceColor) x.instanceColor.needsUpdate = true; }

    // anomáliák pulzáló gyűrűi
    let k = 0;
    for (const a of sim.anomalies) {
      if (!a.active || a.type === 'snow') continue;
      const r = 6 + ((this.time * 12 + k * 3) % 14);
      this.tmpM.compose(new THREE.Vector3(a.x * S, this.ter.groundY(a.x, a.z) + 2, a.z * S), this.q.identity(), new THREE.Vector3(r, 1, r));
      this.markers.setMatrixAt(k++, this.tmpM);
    }
    this.markers.count = k;
    this.markers.instanceMatrix.needsUpdate = true;

    // sétahajók a Dunán (csak látvány)
    for (let i = 0; i < BOATS; i++) {
      const dir = i % 2 ? 1 : -1;
      const z = ((((i * 3.1 + dir * this.time * 0.05) % 16) + 16) % 16) - 8;
      const x = sim.net.riverX(z) + dir * 0.06;
      const ang = Math.atan2(0.1 * dir, (sim.net.riverX(z + 0.05) - sim.net.riverX(z - 0.05)) * dir);
      this.q.setFromAxisAngle(this.up, -ang);
      this.tmpM.compose(new THREE.Vector3(x * S, WATER_Y, z * S), this.q, new THREE.Vector3(1, 1, 1));
      this.boats.setMatrixAt(i, this.tmpM);
    }
    this.boats.instanceMatrix.needsUpdate = true;

    // hidak
    for (const [id, parts] of this.city.bridges) {
      const closed = sim.closedBridges.has(id);
      for (const p of parts) (p.material as THREE.MeshLambertMaterial).color.set(closed ? (blink > 0.5 ? 0xd43c2c : 0x8a2a20) : 0x8a8f96);
    }

    this.renderer.render(this.scene, this.camera);
  }

  private placeVehicle(v: Vehicle, alpha: number, counts: Map<Mode, number>, blink: number) {
    const sim = this.sim, l = sim.lines[v.line];
    const m = l.mode;
    const i = counts.get(m)!;
    if (i >= MAXV) return;
    const u = Math.abs(v.u - v.prevU) < 0.5 ? v.prevU + (v.u - v.prevU) * alpha : v.u;
    const p = sim.vehiclePos(v, u);
    const off = 2 + ((v.line % 5) - 2) * 1.1;
    const nx = -Math.sin(p.ang), nz = Math.cos(p.ang);
    const y = this.ter.lineY(m, p.x, p.z);
    this.q.setFromAxisAngle(this.up, -p.ang);
    this.tmpM.compose(new THREE.Vector3(p.x * S + nx * off, y, p.z * S + nz * off), this.q, new THREE.Vector3(1, 1, 1));
    const body = this.bodies.get(m)!, roof = this.roofs.get(m)!;
    body.setMatrixAt(i, this.tmpM);
    roof.setMatrixAt(i, this.tmpM);
    this.glass.get(m)!.setMatrixAt(i, this.tmpM);
    this.darks.get(m)!.setMatrixAt(i, this.tmpM);
    body.setColorAt(i, this.tmpC.set(MODE_COLOR[m]));
    const load = v.total / sim.capOf(v);
    if (v.broken) roof.setColorAt(i, this.tmpC.setRGB(blink, 0, 0));
    else roof.setColorAt(i, heat(vehHeat(load), this.tmpC));
    // glória: a telítettség színével pulzál, telebb járműnél erősebben és gyorsabban
    if (this.haloN < MAXV * 2 && (load > 0.6 || v.broken)) {
      const d = VEH[m], f = Math.max(0, Math.min(1, vehHeat(load)));
      const pulse = 0.5 + 0.5 * Math.sin(this.time * (2 + 5 * f) + v.id * 1.7);
      const s = 1 + 0.25 * pulse * (0.4 + f);
      this.tmpM.compose(new THREE.Vector3(p.x * S + nx * off, y + 0.12, p.z * S + nz * off), this.q, new THREE.Vector3((d.len + 3) * s, 1, (d.w + 3) * s));
      this.halos.setMatrixAt(this.haloN, this.tmpM);
      if (v.broken) this.tmpC.setRGB(blink, 0, 0);
      else heat(vehHeat(load), this.tmpC).multiplyScalar((0.25 + 0.75 * f) * (0.35 + 0.65 * pulse));
      this.halos.setColorAt(this.haloN++, this.tmpC);
    }
    this.bodyIds.get(m)!.push(v.id);
    counts.set(m, i + 1);
  }

  private dayNight() {
    const h = this.sim.hourOfDay();
    // 1 délben, 0 éjjel; lágy átmenet hajnalban/alkonyatkor
    const d = Math.max(0, Math.min(1, Math.cos(((h - 13) / 24) * Math.PI * 2) + 0.75));
    const snow = this.sim.speedMul.surface < 1;
    this.sun.intensity = 0.25 + 1.5 * d;
    this.sun.color.setHSL(0.1, 0.5, 0.55 + 0.4 * d);
    const ang = ((h - 6) / 12) * Math.PI;
    this.sunDir.set(Math.cos(ang) * -700, 250 + Math.max(0, Math.sin(ang)) * 650, 300);
    this.hemi.intensity = 0.35 + 0.85 * d;
    const sky = new THREE.Color().setHSL(0.6, 0.45, 0.12 + 0.68 * d);
    if (snow) sky.lerp(new THREE.Color(0xdfe6ee), 0.5);
    this.renderer.setClearColor(sky);
    (this.scene.fog as THREE.Fog).color.copy(sky);
    this.city.groundMat.emissive.setHex(snow ? 0x8a8f96 : 0x000000);
    // éjszaka: világító ablakok, díszkivilágítás, lámpák, járművek ablakai
    const n = Math.max(0, Math.min(1, (0.75 - d) / 0.55));
    this.city.night.value = n;
    this.city.buildingMat.emissive.setRGB(0.05 * n, 0.04 * n, 0.03 * n);
    this.city.landmarkMat.emissive.setRGB(0.26 * n, 0.2 * n, 0.1 * n);
    this.lineDim = 1 - 0.45 * n;
    this.city.bulbMat.color.setRGB(0.6 + 0.4 * n, 0.55 + 0.4 * n, 0.4 + 0.35 * n);
    this.city.glowMat.color.setRGB(0.32 * n, 0.24 * n, 0.11 * n);
    this.glassMat.emissive.setRGB(0.55 * n, 0.45 * n, 0.25 * n);
  }
}

function boatGeo() {
  const parts: [THREE.BufferGeometry, number][] = [
    [new THREE.BoxGeometry(7, 0.9, 2).translate(0, 0.2, 0), 0xf2f2f2],
    [new THREE.BoxGeometry(7.05, 0.25, 2.05).translate(0, 0.1, 0), 0x2b5d8c],
    [new THREE.BoxGeometry(4.2, 1, 1.6).translate(-0.4, 1.1, 0), 0xdfe8ee],
    [new THREE.BoxGeometry(4.3, 0.12, 1.7).translate(-0.4, 1.66, 0), 0xb33a2e],
  ];
  const out = mergeSimple(parts.map(([g]) => g));
  const col: number[] = [];
  const c = new THREE.Color();
  for (const [g, hex] of parts) { c.setHex(hex); const n = g.toNonIndexed().getAttribute('position').count; for (let i = 0; i < n; i++) col.push(c.r, c.g, c.b); }
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}

/** Minimális geometria-összefűzés (nem-indexelt). */
function mergeSimple(geos: THREE.BufferGeometry[]) {
  const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  const pos: number[] = [], nor: number[] = [];
  for (const g of parts) {
    pos.push(...(g.getAttribute('position').array as Float32Array));
    nor.push(...(g.getAttribute('normal').array as Float32Array));
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return out;
}
