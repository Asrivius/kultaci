import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { World } from '../sim/world.ts';
import type { Enemy, GameEvent, PickupKind, ShotKind } from '../sim/types.ts';
import { ENEMIES, ELITE, ENEMY_IDS } from '../data/enemies.ts';
import type { EnemyId } from '../data/enemies.ts';
import { WEAPONS } from '../data/weapons.ts';
import type { Element } from '../data/weapons.ts';
import { PLAYER_BASE } from '../data/stats.ts';
import { SHRINE_CHARGE, SHRINE_RADIUS, heightAt } from '../sim/terrain.ts';
import { C } from './palette.ts';
import { Instances, heroInView, sculptMaterial } from './geometry.ts';
import { ENEMY_MODELS, PICKUP_MODELS, SHOT_MODELS, buildHero, orbitSword } from './models.ts';
import { Environment, GLOW_DIR } from './environment.ts';
import { GroundFx, Lightning, Overlay, Particles } from './effects.ts';

export type Quality = 'high' | 'low';

const ELEMENT_COLOR: Record<Element, number> = { physical: C.physical, fire: C.fire, ice: C.ice, lightning: C.lightning, poison: C.poison, shadow: C.shadow };
const NUMBER_COLOR: Record<Element, string> = { physical: '#f2ead8', fire: '#ff9a55', ice: '#a5e2ff', lightning: '#ffe98f', poison: '#b7e86a', shadow: '#c0a0ff' };
const DEATH_TIME = 0.42;
const DEFAULT_PITCH = 0.6;

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(), COL = new THREE.Color();
const place = (x: number, y: number, z: number, rx: number, ry: number, rz: number, s: number, sy = s): THREE.Matrix4 =>
  M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(s, sy, s));

interface Corpse { type: EnemyId; x: number; y: number; z: number; facing: number; scale: number; t: number }

export class View {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera = new THREE.PerspectiveCamera(62, 1, 0.1, 900);
  readonly overlay: Overlay;
  yaw = 0;
  pitch = DEFAULT_PITCH;
  shakeScale = 1;
  showNumbers = true;

  private readonly scene = new THREE.Scene();
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  private quality: Quality = 'high';
  private env: Environment | null = null;
  private readonly moon: THREE.DirectionalLight;
  private readonly flash = new THREE.PointLight(0xffffff, 0, 26, 1.7);
  private readonly heroLight = new THREE.PointLight(C.emberHot, 7, 12, 1.3);
  private readonly hero = buildHero();
  private readonly enemies = new Map<EnemyId, Instances>();
  private readonly shots = new Map<ShotKind, Instances>();
  private readonly pickups = new Map<PickupKind, Instances>();
  private readonly swords: Instances;
  private readonly bulletMesh: Instances;
  private readonly bulletGlow: Instances;
  private readonly particles = new Particles();
  private readonly ground = new GroundFx();
  private readonly lightning = new Lightning(C.lightning);
  private corpses: Corpse[] = [];
  private shake = 0;
  private hurtT = 0;
  private dashKick = 0;
  private time = 0;
  private walk = 0;
  private armKick = 0;
  private camY = 0;
  private emberT = 0;
  private dawn = 0;
  private readonly fogNight = new THREE.Color(C.fog);
  private readonly fogDawn = new THREE.Color(0xc98a5e);
  private readonly heroRing: Instances;

  constructor(canvas: HTMLCanvasElement, overlayCanvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.overlay = new Overlay(overlayCanvas);

    this.scene.fog = new THREE.FogExp2(C.fog, 0.0115);
    this.scene.add(new THREE.HemisphereLight(0x9aa6dc, 0x54443a, 1.8));
    this.moon = new THREE.DirectionalLight(C.moon, 2.4);
    this.moon.castShadow = true;
    this.moon.shadow.mapSize.set(2048, 2048);
    this.moon.shadow.bias = -0.0006;
    this.moon.shadow.normalBias = 0.05;
    const cam = this.moon.shadow.camera;
    cam.left = cam.bottom = -42; cam.right = cam.top = 42; cam.near = 1; cam.far = 160;
    const rim = new THREE.DirectionalLight(C.sun, 2.2);
    rim.position.copy(GLOW_DIR).multiplyScalar(60).setY(26);
    this.scene.add(this.moon, this.moon.target, rim, this.flash, this.heroLight, this.hero.root);

    const animated = sculptMaterial(true), solid = sculptMaterial(false);
    const add = (i: Instances, shadow: boolean): Instances => { i.mesh.castShadow = shadow; this.scene.add(i.mesh); return i; };
    for (const id of ENEMY_IDS) this.enemies.set(id, add(new Instances(ENEMY_MODELS[id](), animated, id === 'boss' ? 3 : 280, true), true));
    for (const kind of Object.keys(SHOT_MODELS) as ShotKind[]) this.shots.set(kind, add(new Instances(SHOT_MODELS[kind](), solid, 260), false));
    for (const kind of Object.keys(PICKUP_MODELS) as PickupKind[]) this.pickups.set(kind, add(new Instances(PICKUP_MODELS[kind](), solid, kind === 'xp' ? 400 : 160), kind === 'chest'));
    this.swords = add(new Instances(orbitSword(), solid, 12), true);

    // Düşman mermisi: beyaz çekirdek, renkli kenar. Sisten ve ışıktan etkilenmez, hep okunur.
    this.bulletMesh = add(new Instances(new THREE.IcosahedronGeometry(1, 2), new THREE.ShaderMaterial({
      uniforms: { core: { value: new THREE.Color(C.bulletCore) } },
      vertexShader: `varying vec3 vN, vV, vC; void main(){ vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(mat3(modelViewMatrix * instanceMatrix) * normal); vV = normalize(-mv.xyz);
        #ifdef USE_INSTANCING_COLOR
        vC = instanceColor;
        #else
        vC = vec3(1.0);
        #endif
        gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'varying vec3 vN, vV, vC; uniform vec3 core; void main(){ float f = max(0.0, dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(mix(vC * 1.25, core, smoothstep(0.8, 0.96, f)), 1.0); }',
    }), 720), false);
    this.bulletGlow = add(new Instances(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.26, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 720), false);
    COL.set(0xffffff);
    this.bulletMesh.mesh.setColorAt(0, COL);
    this.bulletGlow.mesh.setColorAt(0, COL);
    // Kalabalıkta kahraman kaybolmasın: ayağının altında hep görünen ince halka
    this.heroRing = add(new Instances(new THREE.RingGeometry(0.72, 0.84, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0.75, depthTest: false, depthWrite: false, fog: false }), 1), false);
    this.scene.add(this.particles.points, this.ground.group, this.lightning.mesh);

    const target = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(2, 2), 0.42, 0.55, 0.92);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.resize();
  }

  setQuality(q: Quality): void {
    this.quality = q;
    this.bloom.enabled = q === 'high';
    this.moon.castShadow = q === 'high';
    if (this.env) this.env.grass.visible = q === 'high';
    this.resize();
  }

  resize(): void {
    const w = innerWidth, h = innerHeight, ratio = this.quality === 'high' ? Math.min(devicePixelRatio, 1.5) : Math.min(devicePixelRatio, 1) * 0.8;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h);
    this.composer.setPixelRatio(ratio);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.particles.setViewport(h * ratio, this.camera.fov);
    this.overlay.resize(w, h);
  }

  /** Yeni oyun için sahneyi kurar */
  load(world: World): void {
    this.env?.dispose();
    this.env = new Environment(world.obstacles, world.shrines);
    this.env.grass.visible = this.quality === 'high';
    this.scene.add(this.env.group);
    this.corpses = [];
    this.particles.clear();
    this.ground.clear();
    this.lightning.clear();
    this.overlay.clear();
    this.shake = this.hurtT = this.dashKick = 0;
    this.pitch = DEFAULT_PITCH;
    this.yaw = 0;
    this.camY = world.player.y;
  }

  look(dx: number, dy: number): void {
    this.yaw -= dx;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy, 0.12, 1.25);
  }
  /** Kameranın yere izdüşen bakış yönü */
  forward(): { x: number; z: number } { return { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) }; }

  handle(ev: GameEvent, world: World): void {
    const fx = this.particles;
    switch (ev.t) {
      case 'damage':
        if (this.showNumbers) this.overlay.add(ev.x, ev.y, ev.z, String(Math.max(1, Math.round(ev.amount))) + (ev.crit ? '!' : ''), ev.crit ? '#ffcf4a' : NUMBER_COLOR[ev.element], ev.crit);
        if (Math.random() < 0.6) fx.burst(ev.x, ev.y - 0.5, ev.z, ev.crit ? 5 : 2, 4, ELEMENT_COLOR[ev.element], 0.16, 0.3);
        break;
      case 'kill': {
        const def = ENEMIES[ev.type], scale = ev.elite ? ELITE.scale : 1;
        this.corpses.push({ type: ev.type, x: ev.x, y: ev.y, z: ev.z, facing: ev.facing, scale, t: 0 });
        fx.burst(ev.x, ev.y + def.height * 0.5, ev.z, ev.type === 'boss' ? 160 : ev.elite ? 40 : 7, ev.type === 'boss' ? 16 : 5, ev.type === 'wraith' ? 0x7fe8ff : C.ember, 0.24, 0.7, 5);
        if (ev.elite || ev.type === 'boss') { this.shake += ev.elite ? 0.4 : 1.4; this.ground.spawn('blast', ev.x, ev.z, ev.type === 'boss' ? 16 : 6, C.gold, ev.type === 'boss' ? 1.4 : 0.6); }
        break;
      }
      case 'fire': if (WEAPONS[ev.weapon].group !== 'element') this.armKick = 1; break;
      case 'explosion':
        this.ground.spawn('blast', ev.x, ev.z, ev.r * 1.1, ELEMENT_COLOR[ev.element], 0.42);
        this.ground.spawn('scorch', ev.x, ev.z, ev.r * 0.8, 0, 2.2, 0, 0.04);
        fx.burst(ev.x, ev.y + 0.6, ev.z, Math.round(10 + ev.r * 4), 4 + ev.r * 2, ELEMENT_COLOR[ev.element], 0.42, 0.55, 6);
        this.light(ev.x, ev.y + 2, ev.z, ELEMENT_COLOR[ev.element], 40 + ev.r * 14);
        if (ev.r > 4) this.shake += 0.12;
        break;
      case 'lightning': {
        this.lightning.strike(ev.points);
        for (const p of ev.points.slice(1)) fx.burst(p.x, p.y, p.z, 3, 5, C.lightning, 0.16, 0.25);
        const p = ev.points[1];
        if (p) this.light(p.x, p.y + 1, p.z, C.lightning, 60);
        break;
      }
      case 'swing': this.ground.spawn('swing', ev.x, ev.z, ev.r, 0xe8f0ff, 0.34, ev.angle, 0.85); break;
      case 'reaction': {
        const color = ev.kind === 'shatter' ? C.ice : ev.kind === 'toxicBlast' ? C.poison : 0xe8e4e0;
        this.ground.spawn('blast', ev.x, ev.z, ev.r * 1.2, color, 0.5);
        fx.burst(ev.x, ev.y + 1, ev.z, 22, 9, color, 0.34, 0.6, ev.kind === 'steam' ? -3 : 10);
        this.light(ev.x, ev.y + 2, ev.z, color, 70);
        break;
      }
      case 'slam':
        this.ground.spawn('blast', ev.x, ev.z, ev.r * 1.1, C.hazard, 0.4);
        fx.burst(ev.x, ev.y + 0.2, ev.z, 20, 8, 0xb07a55, 0.34, 0.6, 12);
        this.shake += Math.max(0, 0.6 - Math.hypot(ev.x - world.player.x, ev.z - world.player.z) * 0.03);
        break;
      case 'hurt': this.hurtT = PLAYER_BASE.hitInvuln; this.shake += 0.35; break;
      case 'dash': this.dashKick = 1; fx.burst(ev.x, ev.y + 0.4, ev.z, 18, 5, C.emberHot, 0.26, 0.4, 2); break;
      case 'land': fx.burst(world.player.x, world.player.y + 0.1, world.player.z, 6, 3, 0x8a7a68, 0.24, 0.35, 4); break;
      case 'pickup': if (ev.kind !== 'xp') fx.burst(ev.x, ev.y + 1, ev.z, 8, 4, ev.kind === 'heal' ? C.heal : C.gold, 0.2, 0.45, 3); break;
      case 'levelUp':
        this.ground.spawn('blast', world.player.x, world.player.z, 6, C.gold, 0.8);
        fx.burst(world.player.x, world.player.y + 1, world.player.z, 40, 7, C.gold, 0.28, 0.9, -1);
        break;
      case 'blessing': this.ground.spawn('blast', world.player.x, world.player.z, 7, C.gold, 0.9); break;
      case 'boss':
      case 'bossPhase': this.shake += 1; break;
      default: break;
    }
  }

  private light(x: number, y: number, z: number, color: number, power: number): void {
    if (this.flash.intensity > power) return;
    this.flash.position.set(x, y, z);
    this.flash.color.set(color);
    this.flash.intensity = power;
  }

  private drawEnemy(e: Enemy, inst: Instances): void {
    const base = e.type === 'boss' ? 1 : e.elite ? ELITE.scale : 1;
    const speed = Math.hypot(e.vx, e.vz);
    let y = e.y, rx = 0, sy = base;
    if (e.spawnT > 0) y -= e.height * Math.min(1, e.spawnT / (e.type === 'boss' ? 1.6 : 0.6));
    if (e.type === 'wraith') y += 0.35 + Math.sin(e.anim * 0.9) * 0.16;
    else y += Math.abs(Math.sin(e.anim)) * Math.min(0.12, speed * 0.02) * base;
    if (e.type === 'wolf' && e.state === 'windup') { sy = base * 0.78; rx = -0.12; }
    if (e.type === 'wolf' && e.state === 'lunge') { y += 0.45; rx = -0.18; }
    if (e.type === 'troll' && e.state === 'windup') rx = e.stateT > 0.25 ? -0.32 : 0.35;
    if (e.stunT > 0) rx += Math.sin(this.time * 40) * 0.05;
    const i = inst.push(place(e.x, y, e.z, rx, e.facing, 0, base, sy));
    const amp = e.frozenT > 0 ? 0 : Math.min(1, speed / 2.5);
    let color = 0, a = 0;
    if (e.frozenT > 0) { color = C.ice; a = 0.62; }
    else if (e.state === 'windup') { color = C.hazard; a = 0.3 + 0.25 * Math.sin(this.time * 30); }
    else if (e.burnT > 0) { color = C.fire; a = e.type === 'boss' ? 0.06 : 0.24 + 0.1 * Math.sin(this.time * 21 + e.id); }
    else if (e.poisonT > 0) { color = C.poison; a = 0.28; }
    else if (e.chillT > 0) { color = C.ice; a = 0.28; }
    else if (e.elite) { color = C.gold; a = 0.14; }
    COL.set(color);
    // Vurulma parlaması; boss'ta sürekli beyaz kalmasın diye daha zayıf
    const f = e.flash * (e.type === 'boss' ? 0.12 : 0.55);
    inst.setAnim(i, e.anim, amp, COL.r + (1 - COL.r) * f, COL.g + (1 - COL.g) * f, COL.b + (1 - COL.b) * f, Math.max(a, f));
  }

  private animateHero(world: World, dt: number): void {
    const p = world.player, h = this.hero, speed = Math.hypot(p.vx, p.vz);
    this.walk += dt * speed * 1.45;
    this.armKick = Math.max(0, this.armKick - dt * 6);
    this.hurtT = Math.max(0, this.hurtT - dt);
    h.root.position.set(p.x, p.y, p.z);
    const diff = Math.atan2(Math.sin(p.facing - h.root.rotation.y), Math.cos(p.facing - h.root.rotation.y));
    h.root.rotation.y += diff * Math.min(1, dt * 14);
    const run = Math.min(1, speed / 6), swing = Math.sin(this.walk) * 0.85 * run, dash = p.dashT > 0 ? 1 : 0;
    const air = p.grounded ? 0 : 1;
    h.legs[0].rotation.x = air ? -0.7 : swing;
    h.legs[1].rotation.x = air ? 0.45 : -swing;
    h.arms[0].rotation.x = -0.75 - this.armKick * 0.6 - swing * 0.25;
    h.arms[1].rotation.x = swing * 0.9 - air * 0.8;
    h.torso.rotation.x += (run * 0.14 + dash * 0.5 - h.torso.rotation.x) * Math.min(1, dt * 12);
    h.torso.position.y = Math.abs(Math.cos(this.walk)) * 0.06 * run;
    h.cape.rotation.x += (0.12 + run * 0.7 + dash * 0.6 + air * 0.25 + Math.sin(this.time * 7) * 0.05 - h.cape.rotation.x) * Math.min(1, dt * 9);
    h.root.visible = this.hurtT <= 0 || Math.floor(this.time * 22) % 2 === 0;
    if (world.status === 'defeat') { h.root.visible = true; h.root.rotation.x = Math.max(-1.45, h.root.rotation.x - dt * 3.4); } else h.root.rotation.x = 0;
    if (dash) for (let i = 0; i < 3; i++) this.particles.emit(p.x + (Math.random() - 0.5) * 0.5, p.y + 0.3 + Math.random() * 1.4, p.z + (Math.random() - 0.5) * 0.5, 0, 0.6, 0, C.ember, 0.34, 0.35);
    this.heroRing.begin();
    this.heroRing.push(place(p.x, heightAt(p.x, p.z) + 0.08, p.z, 0, 0, 0, 1));
    this.heroRing.end();
    this.heroLight.position.set(p.x, p.y + 4, p.z);
  }

  update(world: World, dt: number): void {
    this.time += dt;
    // Zaferde karanlık dağılır, sis şafak rengine döner
    this.dawn = world.status === 'victory' ? Math.min(1, this.dawn + dt * 0.9) : 0;
    (this.scene.fog as THREE.FogExp2).color.lerpColors(this.fogNight, this.fogDawn, this.dawn);
    this.renderer.toneMappingExposure = 1.25 + this.dawn * 0.75;
    const t = this.time, p = world.player, env = this.env!;
    this.animateHero(world, dt);

    for (const i of this.enemies.values()) i.begin();
    for (const e of world.enemies) {
      if (e.dead) continue;
      this.drawEnemy(e, this.enemies.get(e.type)!);
      if (e.type === 'boss' && Math.random() < dt * 40) this.particles.emit(e.x + (Math.random() - 0.5) * 2.4, e.y + 1 + Math.random() * 4, e.z + (Math.random() - 0.5) * 2.4, 0, 1.6, 0, C.ember, 0.22, 1);
      if (e.elite && Math.random() < dt * 14) this.particles.emit(e.x + (Math.random() - 0.5) * e.radius * 2, e.y + Math.random() * e.height, e.z + (Math.random() - 0.5) * e.radius * 2, 0, 1.2, 0, C.gold, 0.22, 0.8);
    }
    this.corpses = this.corpses.filter((c) => (c.t += dt) < DEATH_TIME * (c.type === 'boss' ? 5 : 1));
    for (const c of this.corpses) {
      const k = c.t / (DEATH_TIME * (c.type === 'boss' ? 5 : 1)), inst = this.enemies.get(c.type)!;
      const i = inst.push(place(c.x, c.y - k * k * ENEMIES[c.type].height * 0.35, c.z, -k * 1.5, c.facing, 0, c.scale * (1 - k * k * 0.75)));
      inst.setAnim(i, 1, 0.6, 1, 0.42, 0.14, 0.35 + k * 0.5);
    }
    for (const i of this.enemies.values()) i.end();

    for (const i of this.shots.values()) i.begin();
    for (const s of world.shots) {
      const inst = this.shots.get(s.kind)!, yaw = Math.atan2(s.vx, s.vz);
      if (s.kind === 'axe') inst.push(place(s.x, s.y, s.z, 0, s.age * 17, 0, 0.75 + s.radius * 0.45));
      else if (s.kind === 'boomerang') inst.push(place(s.x, s.y, s.z, 0, s.age * 24, 0, 0.8 + s.radius * 0.35));
      else if (s.kind === 'flask' || s.kind === 'keg') inst.push(place(s.x, s.y, s.z, s.age * 9, yaw, 0, 1));
      else inst.push(place(s.x, s.y, s.z, 0, yaw, s.kind === 'knife' ? s.age * 14 : 0, 1.15));
      if (s.kind === 'fireball' && Math.random() < dt * 70) this.particles.emit(s.x, s.y, s.z, (Math.random() - 0.5) * 2, 1, (Math.random() - 0.5) * 2, C.ember, 0.42, 0.4);
      if ((s.kind === 'keg' || s.kind === 'vortexOrb') && Math.random() < dt * 40) this.particles.emit(s.x, s.y + 0.5, s.z, 0, 1, 0, s.kind === 'keg' ? C.emberHot : C.shadow, 0.24, 0.4);
      if (s.kind === 'arrow' && Math.random() < dt * 90) this.particles.emit(s.x, s.y, s.z, 0, 0, 0, 0xffe0a0, 0.22, 0.3);
    }
    for (const i of this.shots.values()) i.end();

    this.swords.begin();
    const orbit = world.weapons.find((w) => w.id === 'orbitSwords');
    if (orbit) {
      const lv = WEAPONS.orbitSwords.levels[orbit.level - 1]!, r = lv.area * world.derived.area;
      for (let i = 0; i < lv.count; i++) {
        const a = world.orbitAngle + (i / lv.count) * Math.PI * 2, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
        this.swords.push(place(x, Math.max(p.y, heightAt(x, z)) + 1, z, 0, a + Math.PI / 2, 0, 1.15));
      }
    }
    this.swords.end();

    this.bulletMesh.begin();
    this.bulletGlow.begin();
    for (const b of world.bullets) {
      const s = b.radius * (1.12 + 0.12 * Math.sin(t * 16 + b.x));
      COL.set(b.heavy ? C.bulletHeavy : C.bullet);
      this.bulletMesh.setColor(this.bulletMesh.push(place(b.x, b.y, b.z, 0, 0, 0, s)), COL);
      this.bulletGlow.setColor(this.bulletGlow.push(place(b.x, b.y - 0.84, b.z, 0, 0, 0, b.radius * 1.05)), COL);
    }
    this.bulletMesh.end();
    this.bulletGlow.end();

    for (const i of this.pickups.values()) i.begin();
    for (const k of world.pickups) {
      const inst = this.pickups.get(k.kind)!, bob = k.kind === 'chest' ? 0 : 0.45 + Math.sin(t * 3 + k.x) * 0.1;
      const s = k.kind === 'xp' ? 0.85 + Math.min(1, k.value / 25) : k.kind === 'chest' ? 1.1 : 1.15;
      const i = inst.push(place(k.x, k.y + bob, k.z, 0, k.kind === 'chest' ? t * 0.6 : t * 2 + k.x, 0, s * Math.min(1, k.age * 5)));
      if (k.kind === 'xp') inst.setColor(i, COL.set(k.value <= 2 ? C.xp1 : k.value <= 8 ? C.xp2 : C.xp3));
      if (k.kind === 'chest' && Math.random() < dt * 20) this.particles.emit(k.x + (Math.random() - 0.5), k.y + 0.6, k.z + (Math.random() - 0.5), 0, 2.4, 0, C.gold, 0.22, 1);
    }
    for (const i of this.pickups.values()) i.end();

    for (const h of world.hazards) this.ground.bind(h, 'hazard', h.x, h.z, h.r, C.hazard, h.t / h.delay, t);
    for (const n of world.novas) {
      this.ground.bind(n, 'nova', n.x, n.z, n.maxR, C.ice, n.r / n.maxR, t);
      for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28; this.particles.emit(n.x + Math.sin(a) * n.r, n.y + 0.4, n.z + Math.cos(a) * n.r, Math.sin(a) * 3, 2.5, Math.cos(a) * 3, C.ice, 0.26, 0.45, 5); }
    }
    for (const z of world.zones) {
      const k = Math.min(1, z.t * 5, (z.life - z.t) * 3);
      this.ground.bind(z, z.kind, z.x, z.z, z.r, z.kind === 'poison' ? C.poison : C.shadow, k, t);
      if (Math.random() < dt * 22) {
        const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * z.r;
        if (z.kind === 'poison') this.particles.emit(z.x + Math.sin(a) * d, z.y + 0.2, z.z + Math.cos(a) * d, 0, 1.3, 0, C.poison, 0.5, 0.9, -0.5);
        else this.particles.emit(z.x + Math.sin(a) * z.r, z.y + 0.8, z.z + Math.cos(a) * z.r, -Math.sin(a) * z.r * 1.8, 0.2, -Math.cos(a) * z.r * 1.8, C.shadow, 0.34, 0.55);
      }
    }
    for (const s of world.shrines) if (s.cooldown <= 0) this.ground.bind(s, 'shrine', s.x, s.z, SHRINE_RADIUS, C.gold, s.charge / SHRINE_CHARGE, t);

    // Havada süzülen közler
    this.emberT += dt * 26;
    while (this.emberT > 1) {
      this.emberT--;
      const a = Math.random() * 6.28, d = 4 + Math.random() * 26, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d;
      this.particles.emit(x, heightAt(x, z) + Math.random() * 5, z, 0.8 + Math.random(), 0.4 + Math.random() * 0.8, 0.5, C.ember, 0.09 + Math.random() * 0.07, 3 + Math.random() * 2, -0.05);
    }

    this.ground.update(dt);
    this.particles.update(dt);
    this.flash.intensity = Math.max(0, this.flash.intensity - this.flash.intensity * dt * 9 - dt * 4);
    this.updateCamera(world, dt);
    this.lightning.update(dt, this.camera);
    env.update(t, this.camera, p.x, p.z);
    this.moon.target.position.set(p.x, p.y, p.z);
    this.moon.position.set(p.x - 38, p.y + 52, p.z + 34);

    this.overlay.begin();
    for (const k of world.pickups) if (k.kind === 'chest') this.overlay.marker(k.x, k.y + 2, k.z, this.camera, '#e8b25a', true);
    if (world.boss) this.overlay.marker(world.boss.x, world.boss.y + 3, world.boss.z, this.camera, '#ff4d3a', false);
    this.overlay.draw(dt, this.camera);
  }

  private updateCamera(world: World, dt: number): void {
    const p = world.player, dist = 11.5;
    this.camY += (p.y - this.camY) * Math.min(1, dt * 9);
    this.shake = Math.min(1.4, this.shake) * Math.exp(-6 * dt);
    this.dashKick = Math.max(0, this.dashKick - dt * 3.5);
    const cx = Math.sin(this.yaw) * Math.cos(this.pitch), cz = Math.cos(this.yaw) * Math.cos(this.pitch);
    const x = p.x + cx * dist, z = p.z + cz * dist;
    const y = Math.max(this.camY + 1.7 + Math.sin(this.pitch) * dist, heightAt(x, z) + 1.2);
    const s = this.shake * this.shakeScale * 0.5, j = (): number => (Math.random() - 0.5) * s;
    this.camera.position.set(x + j(), y + j(), z + j());
    this.camera.lookAt(p.x + j(), this.camY + 1.9, p.z + j());
    const fov = 62 + this.dashKick * 7 * this.shakeScale;
    if (Math.abs(fov - this.camera.fov) > 0.01) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
    this.camera.updateMatrixWorld();
    heroInView.value.set(p.x, p.y + 1, p.z).applyMatrix4(this.camera.matrixWorldInverse);
  }

  render(): void { this.composer.render(); }
}
