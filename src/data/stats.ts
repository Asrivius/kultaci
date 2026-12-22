// Seviye atlayınca gelen karakter özellikleri ve oyunlar arası kalıcı geliştirmeler.
export const STAT_IDS = ['maxHp', 'armor', 'power', 'speed', 'dash', 'haste', 'magnet', 'crit', 'regen', 'area'] as const;
export type StatId = (typeof STAT_IDS)[number];

export interface StatDef {
  id: StatId;
  /** Her seviyede eklenen miktar; anlamı özelliğe göre değişir (oran ya da düz sayı) */
  perLevel: number;
  maxLevel: number;
  /** Kart çıkma ağırlığı */
  weight: number;
}

export const STATS: Record<StatId, StatDef> = {
  maxHp: { id: 'maxHp', perLevel: 25, maxLevel: 5, weight: 1 },
  armor: { id: 'armor', perLevel: 2, maxLevel: 5, weight: 1 },
  power: { id: 'power', perLevel: 0.12, maxLevel: 5, weight: 1.1 },
  speed: { id: 'speed', perLevel: 0.08, maxLevel: 5, weight: 1 },
  dash: { id: 'dash', perLevel: 1, maxLevel: 2, weight: 0.9 },
  haste: { id: 'haste', perLevel: 0.08, maxLevel: 5, weight: 1 },
  magnet: { id: 'magnet', perLevel: 0.3, maxLevel: 4, weight: 0.8 },
  crit: { id: 'crit', perLevel: 0.07, maxLevel: 5, weight: 0.9 },
  regen: { id: 'regen', perLevel: 0.6, maxLevel: 5, weight: 0.8 },
  area: { id: 'area', perLevel: 0.1, maxLevel: 5, weight: 0.8 },
};

export const PLAYER_BASE = {
  maxHp: 100,
  armor: 0,
  regen: 0.3,
  speed: 8.2,
  dashCharges: 1,
  dashRecharge: 3.2,
  dashSpeed: 34,
  dashTime: 0.2,
  /** Dash bittikten sonra da kısa bir süre hasar almaz */
  dashInvuln: 0.34,
  hitInvuln: 0.45,
  jump: 10.5,
  gravity: 26,
  magnet: 3.4,
  crit: 0.05,
  critDamage: 2,
  radius: 0.45,
  height: 1.8,
};

export const MAX_WEAPON_SLOTS = 5;

export const META_IDS = ['maxHp', 'armor', 'power', 'speed', 'magnet', 'xp', 'gold', 'reroll'] as const;
export type MetaId = (typeof META_IDS)[number];

export interface MetaDef {
  id: MetaId;
  perLevel: number;
  maxLevel: number;
  baseCost: number;
  costGrowth: number;
}

export const META: Record<MetaId, MetaDef> = {
  maxHp: { id: 'maxHp', perLevel: 10, maxLevel: 5, baseCost: 60, costGrowth: 1.7 },
  armor: { id: 'armor', perLevel: 1, maxLevel: 4, baseCost: 90, costGrowth: 1.8 },
  power: { id: 'power', perLevel: 0.05, maxLevel: 5, baseCost: 80, costGrowth: 1.8 },
  speed: { id: 'speed', perLevel: 0.03, maxLevel: 4, baseCost: 70, costGrowth: 1.7 },
  magnet: { id: 'magnet', perLevel: 0.15, maxLevel: 4, baseCost: 50, costGrowth: 1.6 },
  xp: { id: 'xp', perLevel: 0.05, maxLevel: 5, baseCost: 80, costGrowth: 1.7 },
  gold: { id: 'gold', perLevel: 0.1, maxLevel: 5, baseCost: 60, costGrowth: 1.6 },
  reroll: { id: 'reroll', perLevel: 1, maxLevel: 3, baseCost: 120, costGrowth: 2 },
};

export const metaCost = (id: MetaId, level: number): number =>
  Math.round((META[id].baseCost * META[id].costGrowth ** level) / 5) * 5;

export type MetaLevels = Record<MetaId, number>;
export const emptyMeta = (): MetaLevels =>
  ({ maxHp: 0, armor: 0, power: 0, speed: 0, magnet: 0, xp: 0, gold: 0, reroll: 0 });
