export const ENEMY_IDS = ['goblin', 'orc', 'wolf', 'archer', 'troll', 'wraith', 'boss'] as const;
export type EnemyId = (typeof ENEMY_IDS)[number];

export interface EnemyDef {
  id: EnemyId;
  hp: number;
  speed: number;
  damage: number;
  radius: number;
  height: number;
  xp: number;
  /** İtilmeye direnç: 0 tam itilir, 1 hiç itilmez */
  weight: number;
}

export const ENEMIES: Record<EnemyId, EnemyDef> = {
  goblin: { id: 'goblin', hp: 16, speed: 5, damage: 7, radius: 0.45, height: 1.2, xp: 1, weight: 0 },
  orc: { id: 'orc', hp: 40, speed: 3.7, damage: 12, radius: 0.6, height: 1.9, xp: 2, weight: 0.3 },
  wolf: { id: 'wolf', hp: 30, speed: 6, damage: 11, radius: 0.65, height: 1.1, xp: 2, weight: 0.2 },
  archer: { id: 'archer', hp: 28, speed: 3.6, damage: 10, radius: 0.5, height: 1.8, xp: 3, weight: 0.1 },
  troll: { id: 'troll', hp: 260, speed: 2.7, damage: 24, radius: 1.2, height: 3.4, xp: 12, weight: 0.85 },
  wraith: { id: 'wraith', hp: 75, speed: 3.9, damage: 12, radius: 0.6, height: 2.1, xp: 5, weight: 0.4 },
  boss: { id: 'boss', hp: 16000, speed: 3.6, damage: 30, radius: 1.7, height: 5, xp: 0, weight: 1 },
};

export const ELITE = { hp: 9, damage: 1.4, scale: 1.55, speed: 0.95, xp: 12 };

/** Bölüm akışı: her satır, o saniyeden itibaren geçerli olan kalabalık ve düşman karışımı */
export interface Phase {
  from: number;
  /** Sahnede tutulmak istenen düşman sayısı */
  crowd: number;
  /** Saniyede en fazla doğan düşman */
  rate: number;
  mix: Partial<Record<EnemyId, number>>;
}

export const PHASES: readonly Phase[] = [
  { from: 0, crowd: 14, rate: 2, mix: { goblin: 1 } },
  { from: 40, crowd: 28, rate: 3.5, mix: { goblin: 4, orc: 1 } },
  { from: 90, crowd: 42, rate: 5, mix: { goblin: 4, orc: 2, wolf: 1 } },
  { from: 150, crowd: 58, rate: 6.5, mix: { goblin: 3, orc: 3, wolf: 1.5, archer: 1 } },
  { from: 225, crowd: 78, rate: 9, mix: { goblin: 3, orc: 3, wolf: 2, archer: 1.2, troll: 0.15 } },
  { from: 300, crowd: 100, rate: 12, mix: { goblin: 3, orc: 4, wolf: 2, archer: 1.3, troll: 0.25, wraith: 0.6 } },
  { from: 390, crowd: 130, rate: 16, mix: { goblin: 3, orc: 4, wolf: 3, archer: 1.4, troll: 0.4, wraith: 1 } },
  { from: 480, crowd: 165, rate: 21, mix: { goblin: 3, orc: 5, wolf: 3, archer: 1.5, troll: 0.6, wraith: 1.4 } },
  { from: 550, crowd: 200, rate: 26, mix: { goblin: 3, orc: 5, wolf: 4, archer: 1.6, troll: 0.8, wraith: 1.6 } },
];

export const ELITE_TIMES: readonly number[] = [75, 150, 225, 300, 360, 420, 480, 540];
export const BOSS_TIME = 600;
/** Boss savaşında yanında tutulan küçük kalabalık */
export const BOSS_CROWD = 34;

/** Düşman canı geçen zamanla artar */
export const hpScale = (time: number): number => 1 + time / 170 + (time / 330) ** 2;
export const damageScale = (time: number): number => 1 + time / 620;

export const xpForLevel = (level: number): number => Math.round(5 + level * 4 + level ** 1.75);
