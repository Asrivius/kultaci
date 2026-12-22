import type { World } from './world.ts';
import type { Enemy } from './types.ts';
import { fan, ring } from './enemies.ts';

const TAU = Math.PI * 2;
type MoveName = 'rings' | 'spiral' | 'fans' | 'slam' | 'rain' | 'summon' | 'bloom';

const MOVES: readonly (readonly MoveName[])[] = [
  ['rings', 'fans', 'slam', 'summon'],
  ['spiral', 'slam', 'fans', 'rain', 'rings'],
  ['bloom', 'rain', 'spiral', 'slam', 'fans', 'rings'],
];
const DURATION: Record<MoveName, number> = { rings: 2.6, spiral: 4, fans: 2.8, slam: 1.7, rain: 3.2, summon: 1.2, bloom: 3.6 };

/** Boss: canı azaldıkça üç evreden geçer, her evrede mermi desenleri sıklaşır. */
export function updateBoss(w: World, e: Enemy, dist: number, nx: number, nz: number, dt: number): { sx: number; sz: number } {
  const m = w.bossMove;
  const ratio = e.hp / e.maxHp;
  const phase = ratio > 0.66 ? 0 : ratio > 0.33 ? 1 : 2;
  if (phase !== w.bossPhase) {
    w.bossPhase = phase;
    w.events.push({ t: 'bossPhase', phase });
    m.name = 'idle';
    m.t = 1.2;
    ring(w, e.x, e.z, 30, 9, e.damage * 0.5, 0, true);
  }
  m.t -= dt;
  m.tick -= dt;
  const aim = Math.atan2(nx, nz);
  const dmg = e.damage * 0.6;
  const shot = (): void => { w.events.push({ t: 'enemyShot', x: e.x, y: e.y + 2, z: e.z }); };

  if (m.t <= 0) {
    if (m.name === 'idle') {
      const list = MOVES[phase]!;
      m.name = list[m.n++ % list.length]!;
      m.t = DURATION[m.name as MoveName];
      m.tick = 0.25;
      m.angle = aim;
      if (m.name === 'slam') w.addHazard(w.player.x, w.player.z, 5 + phase, 1.15, e.damage * 1.3);
      if (m.name === 'summon') {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU;
          w.spawnEnemy(i % 3 === 0 ? 'wolf' : 'orc', e.x + Math.sin(a) * 5, e.z + Math.cos(a) * 5);
        }
      }
    } else {
      m.name = 'idle';
      m.t = 1.5 - phase * 0.4;
    }
  }

  switch (m.name as MoveName | 'idle') {
    case 'rings':
      if (m.tick <= 0) { m.tick = 0.75 - phase * 0.12; m.angle += 0.13; ring(w, e.x, e.z, 20 + phase * 4, 8.5, dmg, m.angle); shot(); }
      return { sx: 0, sz: 0 };
    case 'spiral':
      if (m.tick <= 0) {
        m.tick = 0.1;
        m.angle += 0.21;
        const arms = 3 + phase;
        for (let i = 0; i < arms; i++) w.fireBullet(e.x, e.z, m.angle + (i / arms) * TAU, 8, dmg);
        shot();
      }
      return { sx: 0, sz: 0 };
    case 'fans':
      if (m.tick <= 0) { m.tick = 0.62 - phase * 0.08; fan(w, e.x, e.z, aim, 7 + phase * 2, 0.15, 12, dmg, true); shot(); }
      return { sx: nx * e.speed * 0.5, sz: nz * e.speed * 0.5 };
    case 'slam': {
      // Yere vurmadan önce hedefin üstüne atılır
      if (m.t < 0.55 && m.tick !== Infinity) { m.tick = Infinity; ring(w, e.x, e.z, 16 + phase * 4, 10, dmg, m.angle, true); shot(); }
      const k = m.t > 0.6 && dist > 3 ? 13 : 0;
      return { sx: nx * k, sz: nz * k };
    }
    case 'rain':
      if (m.tick <= 0) {
        m.tick = 0.26 - phase * 0.04;
        const a = w.rng.next() * TAU, d = Math.sqrt(w.rng.next()) * 9;
        const p = w.player;
        w.addHazard(p.x + p.vx * 0.5 + Math.sin(a) * d, p.z + p.vz * 0.5 + Math.cos(a) * d, 2.4, 1, e.damage);
      }
      return { sx: nx * e.speed * 0.4, sz: nz * e.speed * 0.4 };
    case 'bloom':
      // Birbirine ters dönen iki kavisli halka
      if (m.tick <= 0) { m.tick = 0.7; m.angle += 0.2; ring(w, e.x, e.z, 16, 7.5, dmg, m.angle, false, 0.45); ring(w, e.x, e.z, 16, 7.5, dmg, -m.angle, false, -0.45); shot(); }
      return { sx: 0, sz: 0 };
    default: return dist > 3 ? { sx: nx * e.speed, sz: nz * e.speed } : { sx: 0, sz: 0 };
  }
}
