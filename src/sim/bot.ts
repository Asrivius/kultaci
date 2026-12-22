import type { World } from './world.ts';
import type { Choice, PlayerInput } from './types.ts';
import { ARENA_RADIUS } from './terrain.ts';

const DIRS = 16;

/** Orta seviye bir oyuncu gibi davranan bot: denge ölçümü ve duman testi için. */
export function botInput(w: World): PlayerInput {
  const p = w.player;
  let best = -Infinity, bx = 0, bz = 0, threat = 0;
  let gx = 0, gz = 0;
  let gemD = 26 * 26;
  for (const k of w.pickups) {
    const d = (k.x - p.x) ** 2 + (k.z - p.z) ** 2;
    const score = k.kind === 'chest' || (k.kind === 'heal' && p.hp < w.derived.maxHp * 0.6) ? d * 0.15 : d;
    if (!k.pulled && score < gemD) { gemD = score; gx = k.x - p.x; gz = k.z - p.z; }
  }
  const gl = Math.hypot(gx, gz) || 1;
  for (let i = 0; i < DIRS; i++) {
    const a = (i / DIRS) * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a);
    const x = p.x + dx * 3, z = p.z + dz * 3;
    let score = ((dx * gx + dz * gz) / gl) * 1.1;
    const r = Math.hypot(x, z);
    if (r > ARENA_RADIUS - 14) score -= (r - ARENA_RADIUS + 14) * 0.7;
    let danger = 0;
    w.enemyGrid.query(x, z, 7, (e) => {
      const d = Math.hypot(e.x - x, e.z - z) - e.radius;
      if (!e.dead && d < 6) danger += (6 - d) * 0.22;
    });
    for (const b of w.bullets) {
      const bxr = b.x + b.vx * 0.3 - x, bzr = b.z + b.vz * 0.3 - z, d = bxr * bxr + bzr * bzr;
      if (d < 9) danger += (3 - Math.sqrt(d)) * 0.9;
    }
    for (const h of w.hazards) if (Math.hypot(h.x - x, h.z - z) < h.r + 1) danger += 4;
    score -= danger;
    threat = Math.max(threat, danger);
    if (score > best) { best = score; bx = dx; bz = dz; }
  }
  return { moveX: bx, moveZ: bz, aimX: bx, aimZ: bz, jump: false, dash: threat > 7 && best < -1.5 && p.invulnT <= 0 };
}

export function botPick(w: World, cards: readonly Choice[]): Choice {
  const value = (c: Choice): number => {
    if (c.kind === 'weapon') return c.isNew ? 4 : 3 + c.level * 0.3;
    if (c.kind === 'stat') return { maxHp: 2.6, armor: 2.6, power: 3.6, speed: 2.4, dash: 2.2, haste: 3.4, magnet: 2.5, crit: 2.6, regen: 2.4, area: 2.6 }[c.id];
    return 1;
  };
  return [...cards].sort((a, b) => value(b) - value(a) + (w.rng.next() - 0.5) * 1.5)[0]!;
}

/** Bekleyen sandık ve seviye kartlarını botun kararıyla tüketir */
export function botResolve(w: World, randomPick = false): void {
  while (w.pendingChests > 0) w.openChest();
  while (w.pendingLevels > 0) { w.pendingLevels--; const cards = w.rollCards(); w.applyChoice(randomPick ? w.rng.pick(cards) : botPick(w, cards)); }
}
