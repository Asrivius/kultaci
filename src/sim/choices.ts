import { MAX_WEAPON_LEVEL, WEAPON_IDS } from '../data/weapons.ts';
import { MAX_WEAPON_SLOTS, STATS, STAT_IDS } from '../data/stats.ts';
import type { StatId } from '../data/stats.ts';
import type { Rng } from '../core/rng.ts';
import type { Choice, WeaponSlot } from './types.ts';

type StatLevels = Record<StatId, number>;

const keyOf = (c: Choice): string => (c.kind === 'weapon' || c.kind === 'stat' ? `${c.kind}:${c.id}` : c.kind);

export function availableChoices(weapons: readonly WeaponSlot[], stats: StatLevels, allowNew: boolean): { item: Choice; weight: number }[] {
  const list: { item: Choice; weight: number }[] = [];
  for (const slot of weapons) {
    if (slot.level < MAX_WEAPON_LEVEL) list.push({ item: { kind: 'weapon', id: slot.id, level: slot.level + 1, isNew: false }, weight: 2.4 });
  }
  if (allowNew && weapons.length < MAX_WEAPON_SLOTS) {
    for (const id of WEAPON_IDS) {
      if (!weapons.some((w) => w.id === id)) list.push({ item: { kind: 'weapon', id, level: 1, isNew: true }, weight: 0.55 });
    }
  }
  for (const id of STAT_IDS) {
    if (stats[id] < STATS[id].maxLevel) list.push({ item: { kind: 'stat', id, level: stats[id] + 1 }, weight: STATS[id].weight });
  }
  return list;
}

/** Seviye atlama kartları. Boş silah yuvası varken en az bir kart mutlaka yeni silahtır. */
export function rollChoices(rng: Rng, weapons: readonly WeaponSlot[], stats: StatLevels, count = 3): Choice[] {
  let pool = availableChoices(weapons, stats, true);
  const picked: Choice[] = [];
  const take = (from: { item: Choice; weight: number }[]): void => {
    const choice = rng.weighted(from);
    picked.push(choice);
    pool = pool.filter((p) => keyOf(p.item) !== keyOf(choice));
  };
  const fresh = pool.filter((p) => p.item.kind === 'weapon' && p.item.isNew);
  if (fresh.length > 0) take(fresh);
  while (picked.length < count && pool.length > 0) take(pool);
  if (picked.length < count) picked.push({ kind: 'gold', amount: 40 });
  if (picked.length < count) picked.push({ kind: 'heal' });
  // Garantili kart hep aynı yerde durmasın
  for (let i = picked.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [picked[i], picked[j]] = [picked[j]!, picked[i]!];
  }
  return picked;
}
