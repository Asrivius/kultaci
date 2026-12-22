import { Rng } from '../core/rng.ts';

export const ARENA_RADIUS = 78;

const smooth = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Zemin yüksekliği. Oyun alanında yumuşak tepeler, sınırın dışında yükselen yamaçlar. */
export function heightAt(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const hills =
    Math.sin(x * 0.062 + 1.3) * Math.cos(z * 0.055 - 0.4) * 1.7 +
    Math.sin(x * 0.027 - z * 0.034) * 1.3 +
    Math.sin((x + z) * 0.13) * 0.3;
  const rim = smooth(ARENA_RADIUS - 4, ARENA_RADIUS + 45, r);
  const crag = 0.75 + 0.25 * Math.sin(Math.atan2(z, x) * 9 + 1) + 0.15 * Math.sin(Math.atan2(z, x) * 23);
  return hills * smooth(4, 20, r) + rim * 26 * crag;
}

export type ObstacleKind = 'pillar' | 'rock' | 'tree' | 'brazier' | 'wall';
export interface Obstacle { kind: ObstacleKind; x: number; z: number; r: number; scale: number; rot: number }
export interface Shrine { x: number; z: number; charge: number; cooldown: number }

export const SHRINE_RADIUS = 3.2;
export const SHRINE_CHARGE = 3;
export const SHRINE_COOLDOWN = 100;

const BASE_RADIUS: Record<ObstacleKind, number> = { pillar: 0.95, rock: 1.35, tree: 0.55, brazier: 0.7, wall: 1.3 };

export function buildMap(rng: Rng): { obstacles: Obstacle[]; shrines: Shrine[] } {
  const obstacles: Obstacle[] = [];
  const shrines: Shrine[] = [];
  const offset = rng.next() * Math.PI * 2;
  for (let i = 0; i < 4; i++) {
    const a = offset + (i * Math.PI) / 2 + rng.range(-0.3, 0.3);
    const d = rng.range(34, 56);
    shrines.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, charge: 0, cooldown: 0 });
  }
  const free = (x: number, z: number, r: number): boolean =>
    Math.hypot(x, z) > 9 &&
    shrines.every((s) => Math.hypot(s.x - x, s.z - z) > SHRINE_RADIUS + r + 2.5) &&
    obstacles.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + r + 2.4);
  const add = (kind: ObstacleKind, x: number, z: number, rot: number): void => {
    const scale = rng.range(0.85, 1.35);
    obstacles.push({ kind, x, z, r: BASE_RADIUS[kind] * scale, scale, rot });
  };

  // Yıkık kaleler: yarım daire duvar, sütunlar ve ortada bir ateşlik
  for (let i = 0; i < 5; i++) {
    const a = offset + 0.7 + (i / 5) * Math.PI * 2;
    const d = rng.range(24, 60);
    const cx = Math.cos(a) * d, cz = Math.sin(a) * d;
    if (!free(cx, cz, 7)) continue;
    const turn = rng.next() * Math.PI * 2;
    add('brazier', cx, cz, 0);
    for (let k = 0; k < 7; k++) {
      const wa = turn + (k / 7) * Math.PI * 1.35;
      if (rng.chance(0.2)) continue;
      add(k % 3 === 0 ? 'pillar' : 'wall', cx + Math.cos(wa) * 7.5, cz + Math.sin(wa) * 7.5, -wa + Math.PI / 2);
    }
  }
  const scatter = (kind: ObstacleKind, count: number): void => {
    for (let i = 0, tries = 0; i < count && tries < count * 12; tries++) {
      const a = rng.next() * Math.PI * 2;
      const d = Math.sqrt(rng.next()) * (ARENA_RADIUS - 5);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!free(x, z, BASE_RADIUS[kind])) continue;
      add(kind, x, z, rng.next() * Math.PI * 2);
      i++;
    }
  };
  scatter('tree', 34);
  scatter('rock', 24);
  scatter('pillar', 10);
  scatter('brazier', 7);
  return { obstacles, shrines };
}
