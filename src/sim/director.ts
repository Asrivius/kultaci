import { BOSS_CROWD, BOSS_TIME, ELITE_TIMES, PHASES } from '../data/enemies.ts';
import type { EnemyId, Phase } from '../data/enemies.ts';
import { ARENA_RADIUS } from './terrain.ts';
import type { World } from './world.ts';

const TAU = Math.PI * 2;

export const phaseAt = (time: number): Phase => {
  let current = PHASES[0]!;
  for (const ph of PHASES) if (time >= ph.from) current = ph;
  return current;
};

/** Oyuncunun çevresinde, alanın içinde bir doğma noktası bulur */
function spawnPoint(w: World, min: number, max: number): { x: number; z: number } {
  const p = w.player;
  for (let i = 0; i < 12; i++) {
    const a = w.rng.next() * TAU, d = w.rng.range(min, max);
    const x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d;
    if (Math.hypot(x, z) < ARENA_RADIUS - 2) return { x, z };
  }
  const r = Math.hypot(p.x, p.z) || 1;
  return { x: p.x - (p.x / r) * min, z: p.z - (p.z / r) * min };
}

export function updateDirector(w: World, dt: number): void {
  const phase = phaseAt(w.time);

  if (!w.bossSpawned && w.time >= BOSS_TIME) {
    w.bossSpawned = true;
    const at = spawnPoint(w, 18, 20);
    w.boss = w.spawnEnemy('boss', at.x, at.z);
    w.bossMove.t = 1.5;
    w.events.push({ t: 'boss' });
  }

  if (w.nextElite < ELITE_TIMES.length && w.time >= ELITE_TIMES[w.nextElite]!) {
    const order: EnemyId[] = ['orc', 'wolf', 'archer', 'orc', 'troll', 'wraith', 'orc', 'troll'];
    const at = spawnPoint(w, 20, 26);
    w.spawnEnemy(order[w.nextElite % order.length]!, at.x, at.z, true);
    w.nextElite++;
    w.events.push({ t: 'elite' });
  }

  const crowd = w.bossSpawned ? BOSS_CROWD : phase.crowd;
  const rate = w.bossSpawned ? 5 : phase.rate;
  w.spawnBudget = Math.min(rate, w.spawnBudget + rate * dt);
  const mix = Object.entries(phase.mix).map(([item, weight]) => ({ item: item as EnemyId, weight: weight! }));
  while (w.spawnBudget >= 1 && w.enemies.length < crowd) {
    w.spawnBudget--;
    const at = spawnPoint(w, 22, 31);
    w.spawnEnemy(w.rng.weighted(mix), at.x, at.z);
  }

  // Çok geride kalan düşman öne taşınır; oyuncu kaçarak bölümü boşaltamaz
  for (const e of w.enemies) {
    if (e.dead || e.spawnT > 0 || Math.hypot(e.x - w.player.x, e.z - w.player.z) < 46) continue;
    const at = spawnPoint(w, 24, 31);
    e.x = at.x; e.z = at.z; e.kx = 0; e.kz = 0; e.spawnT = 0.6;
  }
}
