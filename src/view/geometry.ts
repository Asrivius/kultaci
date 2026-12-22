import * as THREE from 'three';

export interface PartOptions {
  pos?: [number, number, number];
  rot?: [number, number, number];
  scale?: [number, number, number] | number;
  /** Sallanan uzuv: dönme noktasının yüksekliği, genlik, faz */
  limb?: [pivotY: number, amp: number, phase: number];
  /** Kendi ışığı (0 = yok) */
  glow?: number;
}

/** Basit şekilleri tek geometride birleştirir: her düşman türü tek çizim çağrısıyla çizilir. */
export class Sculpt {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private limb: number[] = [];
  private glow: number[] = [];

  add(source: THREE.BufferGeometry, color: number, o: PartOptions = {}): this {
    const g = source.index ? source.toNonIndexed() : source.clone();
    const s = o.scale ?? 1;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...(o.pos ?? [0, 0, 0])),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.rot ?? [0, 0, 0]))),
      typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s),
    );
    g.applyMatrix4(m);
    g.computeVertexNormals();
    const p = g.getAttribute('position'), n = g.getAttribute('normal');
    const c = new THREE.Color(color), l = o.limb ?? [0, 0, 0];
    for (let i = 0; i < p.count; i++) {
      // Yüzey başına hafif ton farkı: düz renkler plastik görünmesin
      const shade = 0.9 + 0.2 * (Math.abs(Math.sin(Math.floor(i / 3) * 12.9898 + color)) % 1);
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nor.push(n.getX(i), n.getY(i), n.getZ(i));
      this.col.push(c.r * shade, c.g * shade, c.b * shade);
      this.limb.push(...l);
      this.glow.push(o.glow ?? 0);
    }
    return this;
  }
  box(w: number, h: number, d: number, color: number, o?: PartOptions): this { return this.add(new THREE.BoxGeometry(w, h, d), color, o); }
  cone(r: number, h: number, seg: number, color: number, o?: PartOptions): this { return this.add(new THREE.ConeGeometry(r, h, seg), color, o); }
  cyl(top: number, bottom: number, h: number, seg: number, color: number, o?: PartOptions): this { return this.add(new THREE.CylinderGeometry(top, bottom, h, seg), color, o); }
  ball(r: number, detail: number, color: number, o?: PartOptions): this { return this.add(new THREE.IcosahedronGeometry(r, detail), color, o); }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('limb', new THREE.Float32BufferAttribute(this.limb, 3));
    g.setAttribute('glow', new THREE.Float32BufferAttribute(this.glow, 1));
    return g;
  }
}

/** Kahramanın kamera uzayındaki yeri: önünü kapatan engeller buna göre delikli çizilir */
export const heroInView = { value: new THREE.Vector3(0, 0, -10) };

/** Köşe renkli, uzuvları gölgelendiricide sallanan malzeme. `animated` ise örnek başına iAnim/iTint ister. */
export function sculptMaterial(animated: boolean, seeThrough = false): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.05 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms['heroPos'] = heroInView;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 limb; attribute float glow; varying float vGlow; varying vec4 vTint;
        ${animated ? 'attribute vec2 iAnim; attribute vec4 iTint;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vGlow = glow; vTint = ${animated ? 'iTint' : 'vec4(0.0)'};
        ${animated ? `
        float sw = sin(iAnim.x + limb.z) * limb.y * iAnim.y;
        float cs = cos(sw), sn = sin(sw);
        vec3 q = transformed - vec3(0.0, limb.x, 0.0);
        transformed = vec3(q.x, q.y * cs - q.z * sn + limb.x, q.y * sn + q.z * cs);` : ''}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow; varying vec4 vTint; uniform vec3 heroPos;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vTint.rgb, vTint.a);
        ${seeThrough ? `
        vec3 vp = -vViewPosition;
        float along = dot(vp, heroPos) / dot(heroPos, heroPos);
        float gap = length(vp - heroPos * along);
        float hide = smoothstep(2.3, 1.3, gap) * step(along, 0.93);
        if (hide * 0.86 > fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))))) discard;` : ''}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vGlow + vTint.rgb * vTint.a * 0.55;');
  };
  mat.customProgramCacheKey = () => `sculpt-${animated}-${seeThrough}`;
  return mat;
}

/** Sayısı her karede değişen örneklenmiş çizim */
export class Instances {
  readonly mesh: THREE.InstancedMesh;
  readonly max: number;
  count = 0;
  private readonly anim: THREE.InstancedBufferAttribute | null = null;
  private readonly tint: THREE.InstancedBufferAttribute | null = null;

  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, max: number, animated = false) {
    this.max = max;
    this.mesh = new THREE.InstancedMesh(geometry, material, max);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    if (animated) {
      this.anim = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2);
      this.tint = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
      this.anim.setUsage(THREE.DynamicDrawUsage);
      this.tint.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute('iAnim', this.anim);
      geometry.setAttribute('iTint', this.tint);
    }
  }
  begin(): void { this.count = 0; }
  push(matrix: THREE.Matrix4): number {
    if (this.count >= this.max) return -1;
    this.mesh.setMatrixAt(this.count, matrix);
    return this.count++;
  }
  setAnim(i: number, phase: number, amp: number, r: number, g: number, b: number, a: number): void {
    if (i < 0) return;
    this.anim!.setXY(i, phase, amp);
    this.tint!.setXYZW(i, r, g, b, a);
  }
  setColor(i: number, color: THREE.Color): void { if (i >= 0) this.mesh.setColorAt(i, color); }
  end(): void {
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    if (this.anim) this.anim.needsUpdate = true;
    if (this.tint) this.tint.needsUpdate = true;
  }
}
