// Silah verisi: yeni silah eklemek için buraya kayıt, sim/weapons.ts içine davranış eklenir.
export type Element = 'physical' | 'fire' | 'ice' | 'lightning' | 'poison' | 'shadow';
export type WeaponGroup = 'element' | 'ranged' | 'blade';

export const WEAPON_IDS = [
  'fireball', 'frostRing', 'chainLightning', 'poisonCloud', 'darkVortex',
  'handCrossbow', 'scatterbow', 'repeater', 'longbow', 'powderKeg',
  'throwingKnife', 'orbitSwords', 'axe', 'boomerang', 'scythe',
] as const;
export type WeaponId = (typeof WEAPON_IDS)[number];

export interface WeaponLevel {
  damage: number;
  /** Atışlar arası saniye */
  cooldown: number;
  /** Mermi, sekme ya da kılıç sayısı */
  count: number;
  /** Etki yarıçapı ya da menzil çarpanı (metre) */
  area: number;
  speed: number;
  pierce: number;
  /** Kalıcı etkilerin süresi (saniye) */
  duration: number;
}

export interface WeaponDef {
  id: WeaponId;
  group: WeaponGroup;
  element: Element;
  range: number;
  levels: readonly WeaponLevel[];
}

export const MAX_WEAPON_LEVEL = 5;

type Row = [damage: number, cooldown: number, count: number, area: number, speed: number, pierce: number, duration: number];
const rows = (...list: Row[]): WeaponLevel[] =>
  list.map(([damage, cooldown, count, area, speed, pierce, duration]) => ({ damage, cooldown, count, area, speed, pierce, duration }));

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  // Element
  fireball: {
    id: 'fireball', group: 'element', element: 'fire', range: 26,
    levels: rows([22, 1.5, 1, 2.8, 20, 0, 3], [30, 1.4, 1, 3.2, 20, 0, 3], [34, 1.3, 2, 3.4, 22, 0, 3], [44, 1.2, 2, 3.8, 22, 0, 4], [54, 1.05, 3, 4.4, 24, 0, 4]),
  },
  frostRing: {
    id: 'frostRing', group: 'element', element: 'ice', range: 9,
    levels: rows([24, 2.5, 1, 6.4, 16, 0, 2], [34, 2.3, 1, 7.2, 16, 0, 2.2], [46, 2.1, 1, 8, 17, 0, 2.5], [62, 1.9, 1, 9, 18, 0, 2.8], [84, 1.6, 1, 10.4, 20, 0, 3.2]),
  },
  chainLightning: {
    id: 'chainLightning', group: 'element', element: 'lightning', range: 20,
    levels: rows([20, 1.6, 4, 7.5, 0, 0, 0], [26, 1.5, 5, 8, 0, 0, 0], [33, 1.4, 6, 8.5, 0, 0, 0], [41, 1.25, 8, 9, 0, 0, 0], [52, 1.05, 11, 10, 0, 0, 0]),
  },
  poisonCloud: {
    id: 'poisonCloud', group: 'element', element: 'poison', range: 18,
    levels: rows([8, 3.4, 1, 3.2, 14, 0, 4], [10, 3.2, 1, 3.6, 14, 0, 4.5], [11, 3, 2, 3.8, 14, 0, 4.5], [14, 2.9, 2, 4.2, 14, 0, 5], [16, 2.7, 3, 4.5, 14, 0, 5]),
  },
  darkVortex: {
    id: 'darkVortex', group: 'element', element: 'shadow', range: 18,
    levels: rows([12, 5.5, 1, 5, 12, 0, 2.6], [16, 5.2, 1, 5.6, 12, 0, 2.9], [21, 4.8, 1, 6.3, 12, 0, 3.2], [27, 4.4, 1, 7, 12, 0, 3.6], [32, 4, 2, 7.6, 12, 0, 4]),
  },
  // Menzilli
  handCrossbow: {
    id: 'handCrossbow', group: 'ranged', element: 'physical', range: 26,
    levels: rows([16, 0.62, 1, 0.4, 38, 0, 0], [21, 0.56, 1, 0.4, 40, 1, 0], [25, 0.52, 2, 0.4, 40, 1, 0], [32, 0.47, 2, 0.4, 42, 1, 0], [38, 0.4, 3, 0.4, 44, 2, 0]),
  },
  scatterbow: {
    id: 'scatterbow', group: 'ranged', element: 'physical', range: 13,
    levels: rows([12, 1.3, 6, 0.4, 32, 0, 0], [15, 1.25, 7, 0.4, 32, 0, 0], [19, 1.15, 8, 0.4, 34, 1, 0], [24, 1.05, 9, 0.4, 34, 1, 0], [30, 0.9, 11, 0.4, 36, 2, 0]),
  },
  repeater: {
    id: 'repeater', group: 'ranged', element: 'physical', range: 22,
    levels: rows([8, 0.2, 1, 0.35, 40, 0, 0], [10, 0.18, 1, 0.35, 40, 0, 0], [13, 0.16, 1, 0.35, 42, 1, 0], [16, 0.14, 1, 0.35, 44, 1, 0], [20, 0.11, 1, 0.35, 46, 2, 0]),
  },
  longbow: {
    id: 'longbow', group: 'ranged', element: 'physical', range: 45,
    levels: rows([60, 1.9, 1, 0.6, 62, 5, 0], [82, 1.8, 1, 0.6, 64, 6, 0], [108, 1.65, 1, 0.7, 66, 8, 0], [142, 1.5, 1, 0.7, 68, 10, 0], [160, 1.3, 2, 0.8, 72, 14, 0]),
  },
  powderKeg: {
    id: 'powderKeg', group: 'ranged', element: 'fire', range: 24,
    levels: rows([44, 2.6, 1, 4.2, 15, 0, 2], [60, 2.5, 1, 4.7, 15, 0, 2], [80, 2.3, 1, 5.2, 16, 0, 2], [92, 2.1, 2, 5.6, 16, 0, 3], [120, 1.9, 2, 6.4, 17, 0, 3]),
  },
  // Bıçak
  throwingKnife: {
    id: 'throwingKnife', group: 'blade', element: 'physical', range: 22,
    levels: rows([13, 0.85, 2, 0.4, 34, 1, 0], [16, 0.8, 3, 0.4, 34, 1, 0], [20, 0.72, 4, 0.4, 36, 1, 0], [25, 0.66, 5, 0.4, 36, 2, 0], [31, 0.56, 6, 0.4, 38, 3, 0]),
  },
  orbitSwords: {
    id: 'orbitSwords', group: 'blade', element: 'physical', range: 4,
    levels: rows([24, 0.36, 2, 3.6, 3.4, 0, 0], [32, 0.34, 3, 4, 3.6, 0, 0], [42, 0.32, 4, 4.4, 3.8, 0, 0], [54, 0.3, 5, 4.9, 4, 0, 0], [72, 0.26, 6, 5.5, 4.4, 0, 0]),
  },
  axe: {
    id: 'axe', group: 'blade', element: 'physical', range: 12,
    levels: rows([30, 1.9, 1, 1.1, 11, 99, 2.4], [38, 1.8, 2, 1.1, 11, 99, 2.4], [48, 1.7, 2, 1.3, 12, 99, 2.6], [58, 1.6, 3, 1.4, 12, 99, 2.8], [74, 1.4, 4, 1.6, 13, 99, 3]),
  },
  boomerang: {
    id: 'boomerang', group: 'blade', element: 'physical', range: 15,
    levels: rows([24, 1.4, 1, 0.9, 24, 99, 0], [32, 1.3, 1, 1, 25, 99, 0], [38, 1.2, 2, 1, 26, 99, 0], [48, 1.1, 2, 1.1, 27, 99, 0], [60, 0.95, 3, 1.2, 28, 99, 0]),
  },
  scythe: {
    id: 'scythe', group: 'blade', element: 'physical', range: 5.5,
    levels: rows([42, 1.3, 1, 5, 0, 0, 1], [56, 1.25, 1, 5.5, 0, 0, 1.2], [74, 1.15, 1, 6, 0, 0, 1.4], [98, 1.05, 1, 6.6, 0, 0, 1.7], [130, 0.9, 2, 7.5, 0, 0, 2]),
  },
};

export const STARTER_WEAPONS: readonly WeaponId[] = ['handCrossbow', 'throwingKnife', 'fireball'];
