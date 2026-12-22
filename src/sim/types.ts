import type { Element, WeaponId } from '../data/weapons.ts';
import type { StatId } from '../data/stats.ts';
import type { EnemyId } from '../data/enemies.ts';

export interface PlayerInput {
  /** Dünya eksenlerinde hareket yönü (uzunluk en fazla 1) */
  moveX: number;
  moveZ: number;
  /** Kameranın baktığı yön; durağan dash bunu kullanır */
  aimX: number;
  aimZ: number;
  jump: boolean;
  dash: boolean;
}

export interface Player {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  grounded: boolean;
  facing: number;
  hp: number;
  dashCharges: number;
  dashRechargeT: number;
  dashT: number;
  dashX: number;
  dashZ: number;
  invulnT: number;
  moving: boolean;
}

export interface Derived {
  maxHp: number; armor: number; power: number; speed: number; dashMax: number;
  haste: number; magnet: number; crit: number; regen: number; area: number;
  xpGain: number; goldGain: number;
}

export type EnemyState = 'walk' | 'windup' | 'lunge' | 'rest';

export interface Enemy {
  id: number;
  type: EnemyId;
  elite: boolean;
  x: number; y: number; z: number;
  vx: number; vz: number;
  /** Geri itilme hızı */
  kx: number; kz: number;
  hp: number; maxHp: number;
  damage: number; speed: number; radius: number; height: number; xp: number; weight: number;
  facing: number;
  anim: number;
  flash: number;
  spawnT: number;
  state: EnemyState;
  stateT: number;
  dirX: number; dirZ: number;
  attackT: number;
  burnT: number; burnDps: number; burnWeapon: WeaponId | null;
  poisonT: number; poisonDps: number; poisonWeapon: WeaponId | null;
  chillT: number; chillStacks: number;
  frozenT: number;
  stunT: number;
  reactT: number;
  orbitT: number;
  dotT: number;
  dead: boolean;
}

export type ShotKind = 'bolt' | 'dart' | 'arrow' | 'fireball' | 'knife' | 'axe' | 'boomerang' | 'flask' | 'keg' | 'vortexOrb';

export interface Shot {
  kind: ShotKind;
  weapon: WeaponId;
  level: number;
  x: number; y: number; z: number;
  vx: number; vz: number;
  life: number; age: number;
  damage: number;
  radius: number;
  pierce: number;
  area: number;
  duration: number;
  /** Atılan (kavisli) mermilerde başlangıç ve hedef */
  sx: number; sy: number; sz: number;
  tx: number; tz: number;
  angle: number;
  dist: number;
  returning: boolean;
  hits: Map<number, number>;
  dead: boolean;
}

export interface EnemyBullet {
  x: number; y: number; z: number;
  vx: number; vz: number;
  radius: number;
  damage: number;
  life: number;
  /** Saniyede dönüş açısı: kavisli mermi desenleri için */
  curve: number;
  heavy: boolean;
  dead: boolean;
}

export interface Zone {
  kind: 'poison' | 'vortex';
  x: number; y: number; z: number;
  r: number;
  t: number; life: number; tickT: number;
  damage: number;
}

export interface Nova { x: number; y: number; z: number; r: number; maxR: number; speed: number; damage: number; duration: number; hits: Set<number> }

/** Yerde önceden işaretlenen, süresi dolunca patlayan tehlike */
export interface Hazard { owner: Enemy | null; x: number; y: number; z: number; r: number; t: number; delay: number; damage: number }

export type PickupKind = 'xp' | 'gold' | 'heal' | 'magnet' | 'chest';
export interface Pickup {
  kind: PickupKind;
  x: number; y: number; z: number;
  value: number;
  pulled: boolean;
  speed: number;
  age: number;
  dead: boolean;
}

export interface WeaponSlot { id: WeaponId; level: number; timer: number; total: number }

export type Reaction = 'shatter' | 'toxicBlast' | 'steam';
export type BlessingId = 'fury' | 'swiftness' | 'ward';

export type Choice =
  | { kind: 'weapon'; id: WeaponId; level: number; isNew: boolean }
  | { kind: 'stat'; id: StatId; level: number }
  | { kind: 'heal' }
  | { kind: 'gold'; amount: number };

export type GameEvent =
  | { t: 'damage'; x: number; y: number; z: number; amount: number; crit: boolean; element: Element }
  | { t: 'kill'; x: number; y: number; z: number; facing: number; type: EnemyId; elite: boolean }
  | { t: 'fire'; weapon: WeaponId; x: number; y: number; z: number }
  | { t: 'explosion'; x: number; y: number; z: number; r: number; element: Element }
  | { t: 'lightning'; points: { x: number; y: number; z: number }[] }
  | { t: 'swing'; x: number; y: number; z: number; angle: number; r: number }
  | { t: 'reaction'; kind: Reaction; x: number; y: number; z: number; r: number }
  | { t: 'enemyShot'; x: number; y: number; z: number }
  | { t: 'slam'; x: number; y: number; z: number; r: number }
  | { t: 'hurt'; amount: number }
  | { t: 'dash'; x: number; y: number; z: number }
  | { t: 'jump' }
  | { t: 'land' }
  | { t: 'pickup'; kind: PickupKind; x: number; y: number; z: number }
  | { t: 'levelUp' }
  | { t: 'elite' }
  | { t: 'boss' }
  | { t: 'bossPhase'; phase: number }
  | { t: 'blessing'; id: BlessingId }
  | { t: 'victory' }
  | { t: 'defeat' };
