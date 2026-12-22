import * as THREE from 'three';
import { ARENA_RADIUS, heightAt } from '../sim/terrain.ts';
import type { Obstacle, ObstacleKind, Shrine } from '../sim/terrain.ts';
import { C } from './palette.ts';
import { Instances, Sculpt, sculptMaterial } from './geometry.ts';
import { OBSTACLE_MODELS, flameModel, shrineModel } from './models.ts';

const noise = (x: number, z: number): number => {
  const h = (a: number, b: number): number => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return (h(xi, zi) * (1 - u) + h(xi + 1, zi) * u) * (1 - v) + (h(xi, zi + 1) * (1 - u) + h(xi + 1, zi + 1) * u) * v;
};

/** Yanardağın ve batan güneşin olduğu yön */
export const GLOW_DIR = new THREE.Vector3(0.35, 0.1, -1).normalize();

function buildSky(): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(C.skyTop) }, mid: { value: new THREE.Color(C.skyMid) }, low: { value: new THREE.Color(C.skyLow) },
      fogC: { value: new THREE.Color(C.fog) }, glowDir: { value: GLOW_DIR }, moonDir: { value: new THREE.Vector3(-0.55, 0.5, 0.6).normalize() }, time: { value: 0 },
    },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }',
    fragmentShader: `
      varying vec3 vDir; uniform vec3 top, mid, low, fogC, glowDir, moonDir; uniform float time;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * n(p); p = p * 2.1 + 7.3; a *= 0.5; } return s; }
      void main(){
        vec3 d = normalize(vDir); float y = max(d.y, 0.0);
        float side = max(0.0, dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(glowDir.x, 0.0, glowDir.z))));
        vec3 col = mix(mid, top, smoothstep(0.05, 0.55, y));
        col = mix(col, low, pow(side, 3.0) * smoothstep(0.42, 0.0, y) * 0.9);
        col = mix(fogC, col, smoothstep(0.0, 0.13, y));
        vec2 cp = d.xz / (d.y + 0.18) * 1.6 + time * 0.006;
        float cl = smoothstep(0.42, 0.85, fbm(cp)) * smoothstep(0.02, 0.22, d.y);
        vec3 lit = mix(vec3(0.09, 0.08, 0.13), low * 0.75, pow(side, 2.0) * (1.0 - y));
        col = mix(col, lit, cl * 0.8);
        vec2 sp = d.xz / (abs(d.y) + 0.3) * 90.0; float st = h(floor(sp));
        col += step(0.9965, st) * (1.0 - cl) * smoothstep(0.15, 0.5, d.y) * smoothstep(0.5, 0.1, length(fract(sp) - 0.5)) * 0.9;
        float md = dot(d, moonDir);
        col += vec3(0.75, 0.82, 1.0) * (smoothstep(0.9985, 0.9989, md) * (0.75 + 0.25 * n(d.xy * 60.0)) + pow(max(md, 0.0), 180.0) * 0.35) * (1.0 - cl * 0.7);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), mat);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  return sky;
}

function buildTerrain(): THREE.Mesh {
  const size = 280, seg = 190;
  const g = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i)));
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  const fp = flat.getAttribute('position'), fn = flat.getAttribute('normal');
  const colors = new Float32Array(fp.count * 3);
  const ash = new THREE.Color(C.ash), dark = new THREE.Color(C.ashDark), moss = new THREE.Color(C.moss), dry = new THREE.Color(C.dryGrass), path = new THREE.Color(C.path), stone = new THREE.Color(C.stoneDark);
  const c = new THREE.Color();
  for (let i = 0; i < fp.count; i += 3) {
    const x = (fp.getX(i) + fp.getX(i + 1) + fp.getX(i + 2)) / 3, z = (fp.getZ(i) + fp.getZ(i + 1) + fp.getZ(i + 2)) / 3;
    const a = noise(x * 0.07 + 5, z * 0.07), b = noise(x * 0.16 - 9, z * 0.16 + 3), r = Math.hypot(x, z);
    c.copy(ash).lerp(moss, THREE.MathUtils.smoothstep(a, 0.4, 0.75)).lerp(dry, THREE.MathUtils.smoothstep(b, 0.6, 0.9) * 0.7).lerp(dark, THREE.MathUtils.smoothstep(1 - a, 0.6, 0.9) * 0.8);
    // Meydandan dışarı giden eski yollar
    const road = Math.abs(Math.sin(Math.atan2(z, x) * 1.5 + noise(r * 0.05, 1) * 1.4)) * r;
    c.lerp(path, (1 - THREE.MathUtils.smoothstep(Math.min(road, r - 4), 2.5, 6)) * 0.75);
    c.lerp(stone, THREE.MathUtils.smoothstep(1 - fn.getY(i), 0.08, 0.35));
    c.multiplyScalar(0.92 + 0.16 * noise(x * 3.1, z * 3.1));
    for (let k = 0; k < 3; k++) { colors[(i + k) * 3] = c.r; colors[(i + k) * 3 + 1] = c.g; colors[(i + k) * 3 + 2] = c.b; }
  }
  flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(flat, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 }));
  mesh.receiveShadow = true;
  return mesh;
}

/** Ufuk: sıradağlar, tüten yanardağ ve ışıkları yanan karanlık bir kale */
function buildHorizon(): THREE.Group {
  const group = new THREE.Group();
  const range = new Sculpt();
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2, d = 190 + 40 * noise(i * 1.7, 2);
    const facing = Math.cos(a - Math.atan2(GLOW_DIR.x, GLOW_DIR.z));
    const h = (34 + 52 * noise(i * 2.3, 9)) * (facing > 0.9 ? 0.55 : 1);
    range.cone(26 + 20 * noise(i, 5), h, 5, i % 2 ? 0x231f2b : 0x1c1a25, { pos: [Math.sin(a) * d, h / 2 - 6, Math.cos(a) * d], rot: [0, i * 1.3, 0] });
  }
  const at = (dir: number, dist: number): [number, number] => { const a = Math.atan2(GLOW_DIR.x, GLOW_DIR.z) + dir; return [Math.sin(a) * dist, Math.cos(a) * dist]; };
  const [vx, vz] = at(0, 230);
  range.cyl(13, 78, 92, 9, 0x1a151c, { pos: [vx, 40, vz] });
  range.cyl(11, 11, 3, 9, C.ember, { pos: [vx, 86, vz], glow: 3 });
  // Lav dereleri: koninin yüzeyinde kıvrılarak inen kısa parçalar
  const slope = (y: number): number => 13 + ((86 - y) / 92) * 65;
  for (const [turn, from, to] of [[-0.5, 86, 44], [0.12, 86, 30], [0.62, 86, 56]] as const) {
    let a = Math.atan2(-vx, -vz) + turn, y: number = from;
    for (let i = 0; y > to; i++) {
      const na = a + (noise(i * 1.9, turn * 9) - 0.5) * 0.3, ny = y - 5;
      const p = new THREE.Vector3(vx + Math.sin(a) * slope(y), y, vz + Math.cos(a) * slope(y)), q = new THREE.Vector3(vx + Math.sin(na) * slope(ny), ny, vz + Math.cos(na) * slope(ny));
      const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().sub(q).normalize()));
      range.box(1.9 - i * 0.12, p.distanceTo(q) * 1.08, 1.9 - i * 0.12, C.ember, { pos: [(p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2], rot: [e.x, e.y, e.z], glow: 2.2 - i * 0.13 });
      a = na; y = ny;
    }
  }
  const [kx, kz] = at(0.62, 165);
  const wall = 0x15131b;
  range.cone(34, 34, 6, 0x1c1922, { pos: [kx, 4, kz] });
  const towers: [number, number, number, number][] = [[0, 0, 40, 5], [-10, 3, 26, 3.6], [10, 4, 29, 3.4], [-4, 9, 20, 2.8], [6, -8, 34, 3]];
  for (const [tx, tz, h, r] of towers) {
    range.cyl(r * 0.8, r, h, 7, wall, { pos: [kx + tx, 14 + h / 2, kz + tz] });
    range.cyl(r * 1.15, r * 0.9, 2.4, 7, wall, { pos: [kx + tx, 14 + h, kz + tz] });
    range.cone(r * 0.9, r * 2.4, 7, wall, { pos: [kx + tx, 15 + h + r * 1.2, kz + tz] });
    for (let i = 0; i < 4; i++) {
      const a = Math.atan2(-kx, -kz) + (i % 2 ? 0.4 : -0.3);
      range.box(0.7, 1.6, 0.4, C.emberHot, { pos: [kx + tx + Math.sin(a) * r * 0.95, 18 + (i / 4) * h, kz + tz + Math.cos(a) * r * 0.95], rot: [0, a, 0], glow: 2.6 });
    }
  }
  const mat = sculptMaterial(false);
  mat.fog = false;
  group.add(new THREE.Mesh(range.build(), mat));
  return group;
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

function scatterGrass(rand: () => number): THREE.InstancedMesh {
  const blade = new Sculpt();
  for (let i = 0; i < 5; i++) blade.cone(0.05, 0.55 + (i % 3) * 0.16, 3, i % 2 ? C.dryGrass : 0x4f5a38, { pos: [Math.sin(i * 1.26) * 0.14, 0.24, Math.cos(i * 1.26) * 0.14], rot: [Math.cos(i * 1.26) * 0.35, 0, -Math.sin(i * 1.26) * 0.35] });
  const count = 5200, mesh = new THREE.InstancedMesh(blade.build(), sculptMaterial(false), count);
  let i = 0;
  for (let tries = 0; i < count && tries < count * 6; tries++) {
    const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * (ARENA_RADIUS + 8), x = Math.sin(a) * d, z = Math.cos(a) * d;
    if (noise(x * 0.07 + 5, z * 0.07) < 0.45) continue;
    const s = 0.4 + rand() * 0.5;
    mesh.setMatrixAt(i++, M.compose(P.set(x, heightAt(x, z), z), Q.setFromAxisAngle(UP, rand() * 6), S.set(s, s, s)));
  }
  mesh.count = i;
  mesh.receiveShadow = true;
  return mesh;
}

/** Bir oyuna ait sahne: harita her oyunda yeniden kurulur. */
export class Environment {
  readonly group = new THREE.Group();
  private readonly flames: Instances;
  private readonly fires: Obstacle[];
  private readonly lights: THREE.PointLight[] = [];
  private readonly shrines: readonly Shrine[];
  private readonly beams: THREE.Mesh[] = [];
  private readonly sky: THREE.Mesh;
  readonly grass: THREE.InstancedMesh;

  constructor(obstacles: readonly Obstacle[], shrines: readonly Shrine[]) {
    this.sky = buildSky();
    this.group.add(this.sky, buildTerrain(), buildHorizon());
    let seed = 9;
    const rand = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    this.grass = scatterGrass(rand);
    this.group.add(this.grass);

    const mat = sculptMaterial(false), solid = sculptMaterial(false, true);
    for (const kind of Object.keys(OBSTACLE_MODELS) as ObstacleKind[]) {
      const list = obstacles.filter((o) => o.kind === kind);
      if (list.length === 0) continue;
      const mesh = new THREE.InstancedMesh(OBSTACLE_MODELS[kind](), solid, list.length);
      list.forEach((o, i) => mesh.setMatrixAt(i, M.compose(P.set(o.x, heightAt(o.x, o.z) - 0.1, o.z), Q.setFromAxisAngle(UP, o.rot), S.set(o.scale, o.scale, o.scale))));
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    this.fires = obstacles.filter((o) => o.kind === 'brazier');
    this.flames = new Instances(flameModel(), mat, Math.max(1, this.fires.length));
    this.group.add(this.flames.mesh);
    for (let i = 0; i < 3; i++) {
      const l = new THREE.PointLight(C.ember, 0, 17, 1.6);
      this.lights.push(l);
      this.group.add(l);
    }

    this.shrines = shrines;
    const shrineGeo = shrineModel();
    for (const s of shrines) {
      const mesh = new THREE.Mesh(shrineGeo, mat);
      mesh.position.set(s.x, heightAt(s.x, s.z), s.z);
      mesh.castShadow = mesh.receiveShadow = true;
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.9, 26, 10, 1, true), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { k: { value: 1 }, color: { value: new THREE.Color(C.gold) } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec2 vUv; uniform float k; uniform vec3 color; void main(){ gl_FragColor = vec4(color, pow(1.0 - vUv.y, 2.0) * 0.4 * k); }',
      }));
      beam.position.set(s.x, heightAt(s.x, s.z) + 14, s.z);
      this.beams.push(beam);
      this.group.add(mesh, beam);
    }
  }

  update(time: number, camera: THREE.Camera, px: number, pz: number): void {
    this.sky.position.copy(camera.position);
    ((this.sky.material as THREE.ShaderMaterial).uniforms['time']!).value = time;
    this.flames.begin();
    this.fires.forEach((f, i) => {
      const s = f.scale * (0.9 + 0.12 * Math.sin(time * 11 + i * 2) + 0.08 * Math.sin(time * 23 + i));
      this.flames.push(M.compose(P.set(f.x, heightAt(f.x, f.z) + 1.7 * f.scale, f.z), Q.setFromAxisAngle(UP, time * 1.5 + i), S.set(f.scale, s, f.scale)));
    });
    this.flames.end();
    // Az sayıda gerçek ışık, en yakın ateşliklere taşınır
    const near = [...this.fires].sort((a, b) => (a.x - px) ** 2 + (a.z - pz) ** 2 - (b.x - px) ** 2 - (b.z - pz) ** 2);
    this.lights.forEach((l, i) => {
      const f = near[i];
      if (!f) { l.intensity = 0; return; }
      l.position.set(f.x, heightAt(f.x, f.z) + 2.8, f.z);
      const d = Math.hypot(f.x - px, f.z - pz);
      l.intensity = 36 * (0.9 + 0.1 * Math.sin(time * 13 + i * 3)) * THREE.MathUtils.clamp((46 - d) / 14, 0, 1);
    });
    this.shrines.forEach((s, i) => { ((this.beams[i]!.material as THREE.ShaderMaterial).uniforms['k']!).value = s.cooldown > 0 ? 0 : 0.8 + 0.2 * Math.sin(time * 2 + i) + s.charge * 0.5; });
  }

  dispose(): void {
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh) { o.geometry.dispose(); for (const m of Array.isArray(o.material) ? o.material : [o.material]) (m as THREE.Material).dispose(); }
      if (o instanceof THREE.InstancedMesh) o.dispose();
    });
    this.group.removeFromParent();
  }
}
