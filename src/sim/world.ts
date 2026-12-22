import { Rng } from '../core/rng.ts';
import { PLAYER_BASE, STATS, META, MAX_WEAPON_SLOTS, emptyMeta } from '../data/stats.ts';
import type { MetaLevels, StatId } from '../data/stats.ts';
import { MAX_WEAPON_LEVEL } from '../data/weapons.ts';
import type { Element, WeaponId } from '../data/weapons.ts';
import { ELITE, ENEMIES, damageScale, hpScale, xpForLevel } from '../data/enemies.ts';
import type { EnemyId } from '../data/enemies.ts';
import { ARENA_RADIUS, SHRINE_CHARGE, SHRINE_COOLDOWN, SHRINE_RADIUS, buildMap, heightAt } from './terrain.ts';
import type { Obstacle, Shrine } from './terrain.ts';
import { Grid } from './grid.ts';
import { availableChoices, rollChoices } from './choices.ts';
import { updateWeapons } from './weapons.ts';
import { updateEnemies } from './enemies.ts';
import { updateDirector } from './director.ts';
import type {
  BlessingId, Choice, Derived, Enemy, EnemyBullet, GameEvent, Hazard, Nova, Pickup, PickupKind,
  Player, PlayerInput, Reaction, Shot, WeaponSlot, Zone,
} from './types.ts';

const MAX_XP_PICKUPS = 260;
const FREEZE_STACKS = 3;
const BLESSING_TIME = 25;

export interface WorldOptions { seed: number; starter: WeaponId; meta?: MetaLevels }

/** Oyunun bütün kuralları burada yürür. Çizim ve ses bilmez; olanları `events` ile bildirir. */
export class World {
  readonly rng: Rng;
  readonly meta: MetaLevels;
  readonly obstacles: Obstacle[];
  readonly shrines: Shrine[];
  readonly enemyGrid = new Grid<Enemy>(4, 100);
  readonly obstacleGrid = new Grid<Obstacle>(6, 100);

  time = 0;
  status: 'playing' | 'victory' | 'defeat' = 'playing';
  player: Player;
  derived: Derived;
  weapons: WeaponSlot[] = [];
  stats: Record<StatId, number> = { maxHp: 0, armor: 0, power: 0, speed: 0, dash: 0, haste: 0, magnet: 0, crit: 0, regen: 0, area: 0 };
  blessings: Record<BlessingId, number> = { fury: 0, swiftness: 0, ward: 0 };

  enemies: Enemy[] = [];
  shots: Shot[] = [];
  bullets: EnemyBullet[] = [];
  zones: Zone[] = [];
  novas: Nova[] = [];
  hazards: Hazard[] = [];
  pickups: Pickup[] = [];
  events: GameEvent[] = [];

  level = 1;
  xp = 0;
  xpNeed = xpForLevel(1);
  pendingLevels = 0;
  pendingChests = 0;
  rerolls: number;
  gold = 0;
  kills = 0;
  damageTaken = 0;
  orbitAngle = 0;

  boss: Enemy | null = null;
  bossPhase = 0;
  bossMove = { name: 'idle' as string, t: 0, tick: 0, angle: 0, n: 0 };
  spawnBudget = 0;
  nextElite = 0;
  bossSpawned = false;
  private nextId = 1;
  private goldPart = 0;

  constructor(options: WorldOptions) {
    this.rng = new Rng(options.seed);
    this.meta = options.meta ?? emptyMeta();
    const map = buildMap(this.rng);
    this.obstacles = map.obstacles;
    this.shrines = map.shrines;
    this.obstacleGrid.rebuild(this.obstacles);
    this.derived = this.computeDerived();
    this.player = {
      x: 0, y: heightAt(0, 0), z: 0, vx: 0, vy: 0, vz: 0, grounded: true, facing: 0,
      hp: this.derived.maxHp, dashCharges: this.derived.dashMax, dashRechargeT: 0, dashT: 0, dashX: 0, dashZ: 0, invulnT: 0, moving: false,
    };
    this.rerolls = 1 + this.meta.reroll * META.reroll.perLevel;
    this.addWeapon(options.starter);
  }

  // ---------- Karakter gelişimi ----------

  private computeDerived(): Derived {
    const s = (id: StatId): number => this.stats[id] * STATS[id].perLevel;
    const m = this.meta;
    return {
      maxHp: PLAYER_BASE.maxHp + s('maxHp') + m.maxHp * META.maxHp.perLevel,
      armor: PLAYER_BASE.armor + s('armor') + m.armor * META.armor.perLevel + (this.blessings.ward > 0 ? 8 : 0),
      power: (1 + s('power') + m.power * META.power.perLevel) * (this.blessings.fury > 0 ? 1.5 : 1),
      speed: PLAYER_BASE.speed * (1 + s('speed') + m.speed * META.speed.perLevel) * (this.blessings.swiftness > 0 ? 1.3 : 1),
      dashMax: PLAYER_BASE.dashCharges + s('dash'),
      haste: s('haste'),
      magnet: PLAYER_BASE.magnet * (1 + s('magnet') + m.magnet * META.magnet.perLevel),
      crit: PLAYER_BASE.crit + s('crit'),
      regen: PLAYER_BASE.regen + s('regen'),
      area: 1 + s('area'),
      xpGain: 1 + m.xp * META.xp.perLevel,
      goldGain: 1 + m.gold * META.gold.perLevel,
    };
  }

  recompute(): void {
    const before = this.derived;
    this.derived = this.computeDerived();
    // Artan can ve dash hakkı hemen kullanılabilir gelsin
    this.player.hp = Math.min(this.derived.maxHp, this.player.hp + Math.max(0, this.derived.maxHp - before.maxHp));
    this.player.dashCharges += Math.max(0, this.derived.dashMax - before.dashMax);
  }

  addWeapon(id: WeaponId): boolean {
    const slot = this.weapons.find((w) => w.id === id);
    if (slot) {
      if (slot.level >= MAX_WEAPON_LEVEL) return false;
      slot.level++;
      return true;
    }
    if (this.weapons.length >= MAX_WEAPON_SLOTS) return false;
    this.weapons.push({ id, level: 1, timer: 0.4, total: 0 });
    return true;
  }

  rollCards(): Choice[] { return rollChoices(this.rng, this.weapons, this.stats); }

  applyChoice(choice: Choice): void {
    switch (choice.kind) {
      case 'weapon': this.addWeapon(choice.id); break;
      case 'stat':
        if (this.stats[choice.id] < STATS[choice.id].maxLevel) this.stats[choice.id]++;
        this.recompute();
        break;
      case 'heal': this.heal(this.derived.maxHp * 0.4); break;
      case 'gold': this.gold += choice.amount; break;
    }
  }

  /** Sandık: yeni silah vermez, eldekileri ve özellikleri bedava geliştirir. */
  openChest(): Choice[] {
    this.pendingChests = Math.max(0, this.pendingChests - 1);
    const roll = this.rng.next();
    const count = roll < 0.12 ? 3 : roll < 0.4 ? 2 : 1;
    const result: Choice[] = [];
    for (let i = 0; i < count; i++) {
      const pool = availableChoices(this.weapons, this.stats, false);
      const choice: Choice = pool.length > 0 ? this.rng.weighted(pool) : { kind: 'gold', amount: 60 };
      this.applyChoice(choice);
      result.push(choice);
    }
    const before = this.gold;
    this.gainGold(25);
    const bonus = this.gold - before;
    result.push({ kind: 'gold', amount: bonus });
    return result;
  }

  gainXp(amount: number): void {
    this.xp += amount * this.derived.xpGain;
    while (this.xp >= this.xpNeed) {
      this.xp -= this.xpNeed;
      this.level++;
      this.xpNeed = xpForLevel(this.level);
      this.pendingLevels++;
      this.events.push({ t: 'levelUp' });
    }
  }

  /** Kesirli kazanç birikir; küçük keselerde de altın artışı kaybolmaz */
  gainGold(amount: number): void {
    this.goldPart += amount * this.derived.goldGain + 1e-9;
    const whole = Math.floor(this.goldPart);
    this.goldPart -= whole;
    this.gold += whole;
  }

  heal(amount: number): void { this.player.hp = Math.min(this.derived.maxHp, this.player.hp + amount); }

  // ---------- Adım ----------

  step(dt: number, input: PlayerInput): void {
    if (this.status !== 'playing') return;
    this.time += dt;
    this.updatePlayer(dt, input);
    this.enemyGrid.rebuild(this.enemies);
    updateDirector(this, dt);
    updateEnemies(this, dt);
    updateWeapons(this, dt);
    this.updateStatuses(dt);
    this.updateBullets(dt);
    this.updateHazards(dt);
    this.updatePickups(dt);
    this.updateShrines(dt);
    this.sweep();
  }

  private sweep(): void {
    const compact = <T extends { dead: boolean }>(list: T[]): void => {
      let w = 0;
      for (const it of list) if (!it.dead) list[w++] = it;
      list.length = w;
    };
    compact(this.enemies);
    compact(this.shots);
    compact(this.bullets);
    compact(this.pickups);
  }

  private updatePlayer(dt: number, input: PlayerInput): void {
    const p = this.player, d = this.derived;
    const len = Math.hypot(input.moveX, input.moveZ);
    const mx = len > 1 ? input.moveX / len : input.moveX;
    const mz = len > 1 ? input.moveZ / len : input.moveZ;
    p.moving = len > 0.05;
    p.invulnT = Math.max(0, p.invulnT - dt);

    if (p.dashCharges < d.dashMax) {
      p.dashRechargeT += dt;
      if (p.dashRechargeT >= PLAYER_BASE.dashRecharge) { p.dashRechargeT = 0; p.dashCharges++; }
    } else p.dashRechargeT = 0;

    if (input.dash && p.dashT <= 0 && p.dashCharges >= 1) {
      p.dashCharges--;
      p.dashT = PLAYER_BASE.dashTime;
      p.invulnT = Math.max(p.invulnT, PLAYER_BASE.dashInvuln);
      const dx = p.moving ? mx : input.aimX, dz = p.moving ? mz : input.aimZ;
      const dl = Math.hypot(dx, dz) || 1;
      p.dashX = dx / dl;
      p.dashZ = dz / dl;
      this.events.push({ t: 'dash', x: p.x, y: p.y, z: p.z });
    }

    if (p.dashT > 0) {
      p.dashT -= dt;
      p.vx = p.dashX * PLAYER_BASE.dashSpeed;
      p.vz = p.dashZ * PLAYER_BASE.dashSpeed;
      p.vy = Math.max(p.vy, 0);
      if (p.dashT <= 0) { p.vx = p.dashX * d.speed; p.vz = p.dashZ * d.speed; }
    } else {
      const k = 1 - Math.exp(-(p.grounded ? 16 : 9) * dt);
      p.vx += (mx * d.speed - p.vx) * k;
      p.vz += (mz * d.speed - p.vz) * k;
    }
    if (p.moving || p.dashT > 0) p.facing = Math.atan2(p.vx, p.vz);

    if (input.jump && p.grounded) { p.vy = PLAYER_BASE.jump; p.grounded = false; this.events.push({ t: 'jump' }); }
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    this.collideStatic(p, PLAYER_BASE.radius);
    const ground = heightAt(p.x, p.z);
    if (p.grounded) p.y = ground;
    else {
      p.vy -= PLAYER_BASE.gravity * dt;
      p.y += p.vy * dt;
      if (p.y <= ground) { p.y = ground; p.vy = 0; p.grounded = true; this.events.push({ t: 'land' }); }
    }
    if (d.regen > 0) this.heal(d.regen * dt);

    let expired = false;
    for (const id of ['fury', 'swiftness', 'ward'] as const) {
      if (this.blessings[id] > 0) { this.blessings[id] -= dt; if (this.blessings[id] <= 0) { this.blessings[id] = 0; expired = true; } }
    }
    if (expired) this.recompute();
  }

  /** Engellerin ve alan sınırının dışında tutar */
  collideStatic(o: { x: number; z: number }, radius: number): void {
    this.obstacleGrid.query(o.x, o.z, radius + 2, (b) => {
      const dx = o.x - b.x, dz = o.z - b.z, min = b.r + radius;
      const d2 = dx * dx + dz * dz;
      if (d2 >= min * min) return;
      const d = Math.sqrt(d2) || 0.001;
      o.x = b.x + (dx / d) * min;
      o.z = b.z + (dz / d) * min;
    });
    const r = Math.hypot(o.x, o.z), max = ARENA_RADIUS - radius;
    if (r > max) { o.x *= max / r; o.z *= max / r; }
  }

  // ---------- Hasar ----------

  hurtPlayer(raw: number): boolean {
    const p = this.player;
    if (p.invulnT > 0 || this.status !== 'playing') return false;
    const amount = Math.max(1, raw * (20 / (20 + this.derived.armor)));
    p.hp -= amount;
    p.invulnT = PLAYER_BASE.hitInvuln;
    this.damageTaken += amount;
    this.events.push({ t: 'hurt', amount });
    if (p.hp <= 0) { p.hp = 0; this.status = 'defeat'; this.events.push({ t: 'defeat' }); }
    return true;
  }

  /** Oyuncunun ayağı yerden yeterince yüksekteyse yer saldırıları ıskalar */
  playerAirborne(clearance: number): boolean { return this.player.y - heightAt(this.player.x, this.player.z) > clearance; }

  damageEnemy(e: Enemy, base: number, element: Element, weapon: WeaponId | null, pushX = 0, pushZ = 0, raw = false): void {
    if (e.dead) return;
    const crit = !raw && this.rng.chance(this.derived.crit);
    let amount = base * (raw ? 1 : this.derived.power) * (crit ? PLAYER_BASE.critDamage : 1);
    // Donmuş düşman kırılgandır
    if (e.frozenT > 0 && element === 'physical') amount *= 1.35;
    const dealt = Math.min(e.hp, amount);
    e.hp -= amount;
    e.flash = 1;
    if (weapon) { const slot = this.weapons.find((w) => w.id === weapon); if (slot) slot.total += dealt; }
    const push = 1 - e.weight;
    e.kx += pushX * push;
    e.kz += pushZ * push;
    this.events.push({ t: 'damage', x: e.x, y: e.y + e.height, z: e.z, amount, crit, element });
    if (e.hp <= 0) { this.killEnemy(e); return; }
    if (!raw) this.react(e, amount, element, weapon);
  }

  private react(e: Enemy, amount: number, element: Element, weapon: WeaponId | null): void {
    if (e.reactT > 0) return;
    let kind: Reaction | null = null;
    let damage = 0, r = 0;
    if (element === 'lightning' && e.chillT > 0) { kind = 'shatter'; damage = amount * 0.9; r = 3.6; e.chillT = 0; e.chillStacks = 0; e.frozenT = 0; }
    else if (element === 'fire' && e.poisonT > 0) { kind = 'toxicBlast'; damage = amount * 0.6 + e.poisonDps * e.poisonT; r = 4; e.poisonT = 0; }
    else if ((element === 'ice' && e.burnT > 0) || (element === 'fire' && e.chillT > 0)) { kind = 'steam'; damage = amount * 0.4; r = 3.4; e.burnT = 0; e.chillT = 0; e.frozenT = 0; }
    if (!kind) return;
    e.reactT = 0.8;
    const { x, y, z } = e;
    this.events.push({ t: 'reaction', kind, x, y, z, r });
    const resultElement: Element = kind === 'shatter' ? 'ice' : kind === 'toxicBlast' ? 'poison' : 'fire';
    this.enemyGrid.query(x, z, r + 2, (o) => {
      if (o.dead || Math.hypot(o.x - x, o.z - z) > r + o.radius) return;
      if (kind === 'steam') o.stunT = Math.max(o.stunT, o.type === 'boss' ? 0 : 1.1);
      // raw: tepki hasarı yeni tepki doğurmaz, zincir sonsuza gitmez
      this.damageEnemy(o, damage, resultElement, weapon, 0, 0, true);
    });
  }

  /** Alan hasarı: patlamalar */
  explode(x: number, z: number, r: number, damage: number, element: Element, weapon: WeaponId, push: number, onHit?: (e: Enemy) => void): void {
    this.events.push({ t: 'explosion', x, y: heightAt(x, z), z, r, element });
    this.enemyGrid.query(x, z, r + 2, (e) => {
      if (e.dead) return;
      const dx = e.x - x, dz = e.z - z, d = Math.hypot(dx, dz);
      if (d > r + e.radius) return;
      this.damageEnemy(e, damage, element, weapon, (dx / (d || 1)) * push, (dz / (d || 1)) * push);
      if (!e.dead) onHit?.(e);
    });
  }

  applyBurn(e: Enemy, dps: number, duration: number, weapon: WeaponId | null = null): void { e.burnWeapon = weapon; e.burnDps = e.burnT > 0 ? Math.max(e.burnDps, dps) : dps; e.burnT = Math.max(e.burnT, duration); }
  applyPoison(e: Enemy, dps: number, duration: number, weapon: WeaponId | null = null): void { e.poisonWeapon = weapon; e.poisonDps = e.poisonT > 0 ? Math.max(e.poisonDps, dps) : dps; e.poisonT = Math.max(e.poisonT, duration); }
  applyChill(e: Enemy, duration: number): void {
    e.chillT = Math.max(e.chillT, duration);
    if (e.type === 'boss' || e.frozenT > 0) return;
    if (++e.chillStacks >= FREEZE_STACKS) { e.chillStacks = 0; e.frozenT = e.elite ? 0.7 : 1.6; }
  }

  private updateStatuses(dt: number): void {
    for (const e of this.enemies) {
      e.flash = Math.max(0, e.flash - dt * 7);
      e.reactT = Math.max(0, e.reactT - dt);
      e.orbitT = Math.max(0, e.orbitT - dt);
      e.stunT = Math.max(0, e.stunT - dt);
      e.frozenT = Math.max(0, e.frozenT - dt);
      if (e.chillT > 0) { e.chillT -= dt; if (e.chillT <= 0) e.chillStacks = 0; }
      if (e.burnT <= 0 && e.poisonT <= 0) continue;
      e.burnT -= dt;
      e.poisonT -= dt;
      e.dotT += dt;
      if (e.dotT < 0.5) continue;
      e.dotT -= 0.5;
      const power = this.derived.power;
      if (e.burnT > 0) this.damageEnemy(e, e.burnDps * 0.5 * power, 'fire', e.burnWeapon, 0, 0, true);
      if (!e.dead && e.poisonT > 0) this.damageEnemy(e, e.poisonDps * 0.5 * power, 'poison', e.poisonWeapon, 0, 0, true);
      if (e.poisonT <= 0) e.poisonDps = 0;
      if (e.burnT <= 0) e.burnDps = 0;
    }
  }

  private killEnemy(e: Enemy): void {
    e.dead = true;
    this.kills++;
    this.events.push({ t: 'kill', x: e.x, y: e.y, z: e.z, facing: e.facing, type: e.type, elite: e.elite });
    if (e.type === 'boss') {
      this.boss = null;
      if (this.status !== 'playing') return;
      this.gainGold(250);
      this.status = 'victory';
      // Kral düşünce ordusu ve mermileri de dağılır
      for (const o of this.enemies) if (!o.dead) { o.dead = true; this.events.push({ t: 'kill', x: o.x, y: o.y, z: o.z, facing: o.facing, type: o.type, elite: false }); }
      this.bullets.length = 0;
      this.hazards.length = 0;
      this.events.push({ t: 'victory' });
      return;
    }
    // Her düşman XP bırakır
    this.drop('xp', e.x, e.z, e.xp);
    if (e.elite) { this.drop('chest', e.x, e.z, 1); return; }
    const roll = this.rng.next();
    if (roll < 0.07) this.drop('gold', e.x, e.z, 1 + this.rng.int(3) + Math.floor(this.time / 150));
    else if (roll < 0.083) this.drop('heal', e.x, e.z, 22);
    else if (roll < 0.0855) this.drop('magnet', e.x, e.z, 1);
  }

  drop(kind: PickupKind, x: number, z: number, value: number): void {
    if (kind === 'xp') {
      let count = 0;
      let far: Pickup | null = null, farD = 0;
      for (const p of this.pickups) {
        if (p.kind !== 'xp' || p.dead || p.pulled) continue;
        count++;
        const d = (p.x - this.player.x) ** 2 + (p.z - this.player.z) ** 2;
        if (d > farD) { farD = d; far = p; }
      }
      // Yerde çok kristal birikince en uzaktaki yok olmaz, değeri yenisine eklenir
      if (count >= MAX_XP_PICKUPS && far) { value += far.value; far.dead = true; }
    }
    const spread = kind === 'chest' ? 0 : 0.7;
    const px = x + this.rng.range(-spread, spread), pz = z + this.rng.range(-spread, spread);
    this.pickups.push({ kind, x: px, y: heightAt(px, pz), z: pz, value, pulled: false, speed: 0, age: 0, dead: false });
  }

  // ---------- Dünya nesneleri ----------

  spawnEnemy(type: EnemyId, x: number, z: number, elite = false): Enemy {
    const def = ENEMIES[type];
    const boss = type === 'boss';
    const hp = def.hp * (boss ? 1 : hpScale(this.time)) * (elite ? ELITE.hp : 1);
    const scale = elite ? ELITE.scale : 1;
    const e: Enemy = {
      id: this.nextId++, type, elite, x, y: heightAt(x, z), z, vx: 0, vz: 0, kx: 0, kz: 0, hp, maxHp: hp,
      damage: def.damage * (boss ? 1 : damageScale(this.time)) * (elite ? ELITE.damage : 1),
      speed: def.speed * (elite ? ELITE.speed : boss ? 1 : this.rng.range(0.9, 1.1)),
      radius: def.radius * scale, height: def.height * scale, xp: def.xp * (elite ? ELITE.xp : 1),
      weight: elite ? Math.max(def.weight, 0.8) : def.weight,
      facing: 0, anim: this.rng.next() * 6, flash: 0, spawnT: boss ? 1.6 : 0.6, state: 'walk', stateT: 0, dirX: 0, dirZ: 0,
      attackT: this.rng.range(0.8, 2.4),
      burnT: 0, burnDps: 0, burnWeapon: null, poisonT: 0, poisonDps: 0, poisonWeapon: null, chillT: 0, chillStacks: 0, frozenT: 0, stunT: 0, reactT: 0, orbitT: 0, dotT: 0, dead: false,
    };
    this.enemies.push(e);
    return e;
  }

  fireBullet(x: number, z: number, angle: number, speed: number, damage: number, heavy = false, curve = 0): void {
    if (this.bullets.length >= 700) return;
    this.bullets.push({
      x, y: heightAt(x, z) + 0.9, z, vx: Math.sin(angle) * speed, vz: Math.cos(angle) * speed,
      radius: heavy ? 0.42 : 0.28, damage, life: 6.5, curve, heavy, dead: false,
    });
  }

  addHazard(x: number, z: number, r: number, delay: number, damage: number, owner: Enemy | null = null): void {
    this.hazards.push({ owner, x, y: heightAt(x, z), z, r, t: 0, delay, damage });
  }

  private updateBullets(dt: number): void {
    const p = this.player;
    for (const b of this.bullets) {
      if (b.curve !== 0) {
        const c = Math.cos(b.curve * dt), s = Math.sin(b.curve * dt);
        [b.vx, b.vz] = [b.vx * c + b.vz * s, b.vz * c - b.vx * s];
      }
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.y = heightAt(b.x, b.z) + 0.9;
      b.life -= dt;
      if (b.life <= 0 || Math.hypot(b.x, b.z) > ARENA_RADIUS + 2) { b.dead = true; continue; }
      this.obstacleGrid.query(b.x, b.z, 2, (o) => {
        if ((o.x - b.x) ** 2 + (o.z - b.z) ** 2 < o.r * o.r) { b.dead = true; return true; }
        return false;
      });
      if (b.dead) continue;
      const hit = b.radius + PLAYER_BASE.radius * 0.75;
      if ((b.x - p.x) ** 2 + (b.z - p.z) ** 2 < hit * hit && p.y < b.y + b.radius && p.y + PLAYER_BASE.height > b.y - b.radius) {
        // Dash sırasında mermi içinden geçilir, mermi yok olmaz
        if (this.hurtPlayer(b.damage)) b.dead = true;
      }
    }
  }

  private updateHazards(dt: number): void {
    const p = this.player;
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i]!;
      h.t += dt;
      // Darbeyi hazırlayan ölür ya da donarsa saldırı iptal
      if (h.owner && (h.owner.dead || h.owner.frozenT > 0)) { this.hazards.splice(i, 1); continue; }
      if (h.t < h.delay) continue;
      this.hazards.splice(i, 1);
      this.events.push({ t: 'slam', x: h.x, y: h.y, z: h.z, r: h.r });
      if (Math.hypot(p.x - h.x, p.z - h.z) < h.r + 0.2 && !this.playerAirborne(1.2)) this.hurtPlayer(h.damage);
    }
  }

  private updatePickups(dt: number): void {
    const p = this.player, reach = this.derived.magnet;
    for (const k of this.pickups) {
      k.age += dt;
      const dx = p.x - k.x, dz = p.z - k.z, d = Math.hypot(dx, dz);
      if (!k.pulled && k.age > 0.25 && d < (k.kind === 'chest' ? 1.8 : reach)) k.pulled = true;
      if (!k.pulled) continue;
      k.speed = Math.min(46, k.speed + 60 * dt);
      const move = k.speed * dt;
      if (d > move + 0.6) {
        k.x += (dx / d) * move;
        k.z += (dz / d) * move;
        k.y += (p.y + 0.8 - k.y) * Math.min(1, dt * 8);
        continue;
      }
      k.dead = true;
      this.events.push({ t: 'pickup', kind: k.kind, x: p.x, y: p.y, z: p.z });
      if (k.kind === 'xp') this.gainXp(k.value);
      else if (k.kind === 'gold') this.gainGold(k.value);
      else if (k.kind === 'heal') this.heal(k.value);
      else if (k.kind === 'chest') this.pendingChests++;
      else for (const o of this.pickups) if (o.kind !== 'chest') o.pulled = true;
    }
  }

  private updateShrines(dt: number): void {
    const p = this.player;
    for (const s of this.shrines) {
      if (s.cooldown > 0) { s.cooldown = Math.max(0, s.cooldown - dt); continue; }
      const inside = Math.hypot(p.x - s.x, p.z - s.z) < SHRINE_RADIUS;
      s.charge = inside ? s.charge + dt : Math.max(0, s.charge - dt * 0.7);
      if (s.charge < SHRINE_CHARGE) continue;
      s.charge = 0;
      s.cooldown = SHRINE_COOLDOWN;
      const id = this.rng.pick<BlessingId>(['fury', 'swiftness', 'ward']);
      this.blessings[id] = BLESSING_TIME;
      this.recompute();
      this.events.push({ t: 'blessing', id });
    }
  }
}
