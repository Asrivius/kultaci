import * as THREE from 'three';
import { heightAt } from '../sim/terrain.ts';

// ---------- Parçacıklar ----------

const MAX_PARTICLES = 3600;

export class Particles {
  readonly points: THREE.Points;
  private readonly pos = new Float32Array(MAX_PARTICLES * 3);
  private readonly vel = new Float32Array(MAX_PARTICLES * 3);
  private readonly col = new Float32Array(MAX_PARTICLES * 3);
  /** boyut, kalan ömür oranı */
  private readonly data = new Float32Array(MAX_PARTICLES * 2);
  private readonly life = new Float32Array(MAX_PARTICLES);
  private readonly maxLife = new Float32Array(MAX_PARTICLES);
  private readonly gravity = new Float32Array(MAX_PARTICLES);
  private cursor = 0;
  private readonly tmp = new THREE.Color();

  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('pcolor', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('data', new THREE.BufferAttribute(this.data, 2).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { scale: { value: 600 } },
      vertexShader: `attribute vec3 pcolor; attribute vec2 data; varying vec3 vC; varying float vK; uniform float scale;
        void main(){ vC = pcolor; vK = data.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = data.y <= 0.0 ? 0.0 : data.x * (0.35 + 0.65 * data.y) * scale / max(0.5, -mv.z); }`,
      fragmentShader: 'varying vec3 vC; varying float vK; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.05, d); gl_FragColor = vec4(vC * a * min(1.0, vK * 2.0), a * vK); }',
    }));
    this.points.frustumCulled = false;
  }
  setViewport(height: number, fov: number): void { ((this.points.material as THREE.ShaderMaterial).uniforms['scale']!).value = height / (2 * Math.tan((fov * Math.PI) / 360)); }

  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, color: number, size: number, life: number, gravity = 0): void {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;
    this.pos.set([x, y, z], i * 3);
    this.vel.set([vx, vy, vz], i * 3);
    this.tmp.set(color);
    this.col.set([this.tmp.r, this.tmp.g, this.tmp.b], i * 3);
    this.data[i * 2] = size;
    this.life[i] = this.maxLife[i] = life;
    this.gravity[i] = gravity;
  }
  burst(x: number, y: number, z: number, n: number, speed: number, color: number, size: number, life: number, gravity = 9): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, u = Math.random() * 1.6 - 0.4, s = speed * (0.35 + Math.random() * 0.65), h = Math.sqrt(Math.max(0, 1 - u * u * 0.4));
      this.emit(x, y, z, Math.sin(a) * h * s, u * s, Math.cos(a) * h * s, color, size * (0.6 + Math.random() * 0.8), life * (0.5 + Math.random() * 0.5), gravity);
    }
  }
  update(dt: number): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const left = this.life[i]!;
      if (left <= 0) { this.data[i * 2 + 1] = 0; continue; }
      this.life[i] = left - dt;
      this.data[i * 2 + 1] = Math.max(0, this.life[i]! / this.maxLife[i]!);
      const j = i * 3;
      this.vel[j + 1]! -= this.gravity[i]! * dt;
      this.pos[j]! += this.vel[j]! * dt;
      this.pos[j + 1]! += this.vel[j + 1]! * dt;
      this.pos[j + 2]! += this.vel[j + 2]! * dt;
    }
    const g = this.points.geometry;
    for (const name of ['position', 'pcolor', 'data']) g.getAttribute(name).needsUpdate = true;
  }
  clear(): void { this.life.fill(0); }
}

// ---------- Zemine serilen efektler ----------

export const GROUND = { hazard: 0, nova: 1, poison: 2, vortex: 3, blast: 4, shrine: 5, swing: 6, scorch: 7, aura: 8 } as const;
export type GroundKind = keyof typeof GROUND;

const RINGS = 7, SEGS = 36;

/** Arazinin eğimine uyan disk. Biçimi gölgelendirici çizer. */
export class GroundDisc {
  readonly mesh: THREE.Mesh;
  readonly u: { kind: { value: number }; k: { value: number }; time: { value: number }; color: { value: THREE.Color }; angle: { value: number }; radius: { value: number } };
  busy = false;

  constructor() {
    const g = new THREE.BufferGeometry();
    const n = (RINGS + 1) * (SEGS + 1);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const uv = new Float32Array(n * 2), index: number[] = [];
    for (let r = 0, i = 0; r <= RINGS; r++) {
      for (let s = 0; s <= SEGS; s++, i++) {
        const a = (s / SEGS) * Math.PI * 2;
        uv[i * 2] = Math.sin(a) * (r / RINGS);
        uv[i * 2 + 1] = Math.cos(a) * (r / RINGS);
        if (r < RINGS && s < SEGS) index.push(i, i + SEGS + 1, i + 1, i + 1, i + SEGS + 1, i + SEGS + 2);
      }
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(index);
    this.u = { kind: { value: 0 }, k: { value: 0 }, time: { value: 0 }, color: { value: new THREE.Color() }, angle: { value: 0 }, radius: { value: 1 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: this.u,
      vertexShader: 'varying vec2 vP; void main(){ vP = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        varying vec2 vP; uniform float kind, k, time, angle, radius; uniform vec3 color;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        void main(){
          float r = length(vP), a = atan(vP.x, vP.y); if (r > 1.0) discard;
          float w = 0.09 / max(radius, 1.0); vec3 c = color; float al = 0.0;
          if (kind < 0.5) { al = 0.16 + 0.34 * step(r, k) + smoothstep(1.0 - w * 3.0, 1.0 - w, r) * 0.9; c = mix(color, vec3(1.0, 0.85, 0.6), step(0.93, k) * 0.6); }
          else if (kind < 1.5) { float d = abs(r - k); al = smoothstep(0.13, 0.0, d) * (1.1 - k * 0.6) + smoothstep(0.35, 0.0, k - r) * step(r, k) * 0.28; c = mix(color, vec3(1.0), smoothstep(0.04, 0.0, d) * 0.7); }
          else if (kind < 2.5) { float m = n(vP * radius * 1.3 + vec2(time * 0.5, -time * 0.3)) * 0.6 + n(vP * radius * 3.1 - time * 0.6) * 0.4; al = smoothstep(1.0, 0.72, r) * (0.24 + 0.5 * smoothstep(0.42, 0.75, m)) * k; c = color * (0.65 + m * 0.9); }
          else if (kind < 3.5) { float sp = sin(a * 3.0 + log(r + 0.02) * 7.0 + time * 9.0); al = (smoothstep(1.0, 0.6, r) * (0.3 + 0.5 * smoothstep(0.1, 0.9, sp)) + smoothstep(0.3, 0.05, r)) * k; c = mix(color * (0.6 + 0.8 * smoothstep(0.0, 1.0, sp)), vec3(0.02, 0.0, 0.06), smoothstep(0.3, 0.12, r)); }
          else if (kind < 4.5) { float e = 1.0 - pow(1.0 - k, 3.0); float d = abs(r - e); al = (smoothstep(0.16, 0.0, d) + (1.0 - e) * step(r, e) * 0.75) * (1.0 - k); c = mix(color, vec3(1.0, 0.95, 0.85), (1.0 - k) * 0.5); }
          else if (kind < 5.5) { float rn = smoothstep(w * 2.0, 0.0, abs(r - 0.96)) + smoothstep(w * 1.4, 0.0, abs(r - 0.8)) * step(0.5, fract(a * 3.8197 + time * 0.12)); float fill = step(r, 0.94) * step(fract(a / 6.28318 + 0.5), k) * 0.4; al = rn * 0.85 + fill; }
          else if (kind < 6.5) { float da = atan(sin(a - angle), cos(a - angle)); float sweep = mix(-1.3, 1.3, min(1.0, k * 2.2)); float tr = smoothstep(sweep - 1.7, sweep, da) * step(da, sweep); al = tr * smoothstep(0.35, 0.9, r) * smoothstep(1.0, 0.94, r) * (1.0 - k); c = mix(color, vec3(1.0), smoothstep(0.75, 0.95, r) * 0.6); }
          else if (kind < 7.5) { al = smoothstep(1.0, 0.2, r + n(vP * 5.0) * 0.35) * 0.55 * (1.0 - k); c = vec3(0.02, 0.015, 0.015); }
          else { al = (smoothstep(w * 2.5, 0.0, abs(r - 0.9)) + smoothstep(0.2, 0.9, r) * 0.25) * k; }
          gl_FragColor = vec4(c, clamp(al, 0.0, 1.0));
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }
  place(kind: GroundKind, x: number, z: number, r: number, color: number, lift = 0.07): void {
    const p = this.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const uv = this.mesh.geometry.getAttribute('uv');
    for (let i = 0; i < p.count; i++) {
      const px = x + uv.getX(i) * r, pz = z + uv.getY(i) * r;
      p.setXYZ(i, px, heightAt(px, pz) + lift, pz);
    }
    p.needsUpdate = true;
    this.u.kind.value = GROUND[kind];
    this.u.radius.value = r;
    this.u.color.value.set(color);
    this.u.k.value = 0;
    this.mesh.visible = true;
    this.busy = true;
  }
  release(): void { this.busy = false; this.mesh.visible = false; }
}

/** Diskleri yeniden kullanan havuz. Simülasyon nesnesine bağlı olanlar anahtarla, tek seferlikler süreyle yaşar. */
export class GroundFx {
  readonly group = new THREE.Group();
  private readonly discs: GroundDisc[] = [];
  private readonly bound = new Map<object, { disc: GroundDisc; seen: boolean }>();
  private timed: { disc: GroundDisc; t: number; life: number }[] = [];

  private take(): GroundDisc | null {
    const free = this.discs.find((d) => !d.busy);
    if (free) return free;
    if (this.discs.length >= 90) {
      // Havuz doluysa en eski geçici iz bırakılır: tehlike uyarısı asla çizilmeden kalmasın
      const oldest = this.timed.shift();
      if (!oldest) return null;
      oldest.disc.release();
      return oldest.disc;
    }
    const d = new GroundDisc();
    this.discs.push(d);
    this.group.add(d.mesh);
    return d;
  }
  bind(key: object, kind: GroundKind, x: number, z: number, r: number, color: number, k: number, time: number): void {
    let b = this.bound.get(key);
    if (!b) {
      const disc = this.take();
      if (!disc) return;
      disc.place(kind, x, z, r, color);
      b = { disc, seen: true };
      this.bound.set(key, b);
    }
    b.seen = true;
    b.disc.u.k.value = k;
    b.disc.u.time.value = time;
  }
  spawn(kind: GroundKind, x: number, z: number, r: number, color: number, life: number, angle = 0, lift = 0.07): void {
    const disc = this.take();
    if (!disc) return;
    disc.place(kind, x, z, r, color, lift);
    disc.u.angle.value = angle;
    this.timed.push({ disc, t: 0, life });
  }
  update(dt: number): void {
    for (const [key, b] of this.bound) {
      if (!b.seen) { b.disc.release(); this.bound.delete(key); }
      b.seen = false;
    }
    this.timed = this.timed.filter((t) => {
      t.t += dt;
      t.disc.u.k.value = Math.min(1, t.t / t.life);
      if (t.t < t.life) return true;
      t.disc.release();
      return false;
    });
  }
  clear(): void {
    for (const b of this.bound.values()) b.disc.release();
    this.bound.clear();
    for (const t of this.timed) t.disc.release();
    this.timed = [];
  }
}

// ---------- Şimşek ----------

interface Pt { x: number; y: number; z: number }
const MAX_BOLT_VERTS = 6000;

export class Lightning {
  readonly mesh: THREE.Mesh;
  private bolts: { pts: THREE.Vector3[]; t: number }[] = [];
  private readonly pos = new THREE.BufferAttribute(new Float32Array(MAX_BOLT_VERTS * 3), 3);
  private readonly side = new THREE.Vector3();
  private readonly dir = new THREE.Vector3();
  private readonly look = new THREE.Vector3();

  constructor(color: number) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', this.pos);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.6), side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.mesh.frustumCulled = false;
  }
  strike(points: readonly Pt[]): void {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i + 1 < points.length; i++) {
      const a = points[i]!, b = points[i + 1]!, n = 6;
      for (let k = i === 0 ? 0 : 1; k <= n; k++) {
        const t = k / n, j = k === 0 || k === n ? 0 : 0.45;
        pts.push(new THREE.Vector3(a.x + (b.x - a.x) * t + (Math.random() - 0.5) * j, a.y + (b.y - a.y) * t + (Math.random() - 0.5) * j, a.z + (b.z - a.z) * t + (Math.random() - 0.5) * j));
      }
    }
    this.bolts.push({ pts, t: 0.2 });
  }
  update(dt: number, camera: THREE.Camera): void {
    let v = 0;
    this.bolts = this.bolts.filter((b) => (b.t -= dt) > 0);
    for (const b of this.bolts) {
      const w = 0.09 * (b.t / 0.2) + 0.015;
      for (let i = 0; i + 1 < b.pts.length && v + 6 <= MAX_BOLT_VERTS; i++) {
        const p = b.pts[i]!, q = b.pts[i + 1]!;
        this.dir.subVectors(q, p);
        this.look.subVectors(camera.position, p);
        this.side.crossVectors(this.dir, this.look).normalize().multiplyScalar(w);
        const s = this.side;
        for (const [o, k] of [[p, 1], [p, -1], [q, 1], [q, 1], [p, -1], [q, -1]] as const) this.pos.setXYZ(v++, o.x + s.x * k, o.y + s.y * k, o.z + s.z * k);
      }
    }
    this.mesh.geometry.setDrawRange(0, v);
    this.pos.needsUpdate = true;
  }
  clear(): void { this.bolts = []; }
}

// ---------- Hasar sayıları ve kenar okları ----------

const MAX_NUMBERS = 130;

export class Overlay {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private numbers: { x: number; y: number; z: number; ox: number; text: string; color: string; crit: boolean; t: number }[] = [];
  private readonly v = new THREE.Vector3();
  private ratio = 1;
  private readonly font: string;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.font = getComputedStyle(document.documentElement).getPropertyValue('--font-title') || 'serif';
  }
  resize(w: number, h: number): void {
    this.ratio = Math.min(2, devicePixelRatio);
    this.canvas.width = w * this.ratio;
    this.canvas.height = h * this.ratio;
  }
  add(x: number, y: number, z: number, text: string, color: string, crit: boolean): void {
    if (this.numbers.length >= MAX_NUMBERS) { if (!crit) return; this.numbers.shift(); }
    this.numbers.push({ x, y, z, ox: (Math.random() - 0.5) * 34, text, color, crit, t: 0 });
  }
  begin(): void { this.ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0); this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height); }
  draw(dt: number, camera: THREE.Camera): void {
    const w = this.canvas.width / this.ratio, h = this.canvas.height / this.ratio, c = this.ctx;
    c.textAlign = 'center';
    c.lineJoin = 'round';
    this.numbers = this.numbers.filter((n) => (n.t += dt) < 0.75);
    for (const n of this.numbers) {
      this.v.set(n.x, n.y, n.z).project(camera);
      if (this.v.z > 1) continue;
      const k = n.t / 0.75, pop = n.crit ? 1.35 - Math.min(1, n.t * 7) * 0.35 : 1;
      c.globalAlpha = k > 0.55 ? (1 - k) / 0.45 : 1;
      c.font = `700 ${(n.crit ? 27 : 18) * pop}px ${this.font}`;
      const sx = (this.v.x * 0.5 + 0.5) * w + n.ox, sy = (-this.v.y * 0.5 + 0.5) * h - k * 38;
      c.lineWidth = 4;
      c.strokeStyle = 'rgba(12,8,10,.85)';
      c.strokeText(n.text, sx, sy);
      c.fillStyle = n.color;
      c.fillText(n.text, sx, sy);
    }
    c.globalAlpha = 1;
  }
  /** Ekran dışındaki önemli hedefi kenarda okla gösterir */
  marker(x: number, y: number, z: number, camera: THREE.Camera, color: string, always: boolean): void {
    const w = this.canvas.width / this.ratio, h = this.canvas.height / this.ratio, c = this.ctx;
    this.v.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
    const behind = this.v.z > 0;
    this.v.applyMatrix4(camera.projectionMatrix);
    let nx = this.v.x, ny = this.v.y;
    if (behind) { nx = -nx; ny = -Math.abs(ny) - 0.2; }
    const inside = !behind && Math.abs(nx) < 0.92 && Math.abs(ny) < 0.88;
    if (inside && !always) return;
    let sx: number, sy: number, a: number;
    if (inside) { sx = (nx * 0.5 + 0.5) * w; sy = (-ny * 0.5 + 0.5) * h - 16 + Math.sin(performance.now() / 180) * 4; a = Math.PI / 2; }
    else {
      const m = Math.max(Math.abs(nx) / 0.9, Math.abs(ny) / 0.8);
      sx = ((nx / m) * 0.5 + 0.5) * w; sy = ((-ny / m) * 0.5 + 0.5) * h; a = Math.atan2(-ny * h, nx * w);
    }
    c.save();
    c.translate(sx, sy);
    c.rotate(a);
    c.beginPath();
    c.moveTo(13, 0); c.lineTo(-9, 10); c.lineTo(-4, 0); c.lineTo(-9, -10); c.closePath();
    c.lineWidth = 4; c.strokeStyle = 'rgba(12,8,10,.85)'; c.stroke();
    c.fillStyle = color; c.fill();
    c.restore();
  }
  clear(): void { this.numbers = []; }
}
