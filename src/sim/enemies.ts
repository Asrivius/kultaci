import { PLAYER_BASE } from '../data/stats.ts';
import { heightAt } from './terrain.ts';
import { updateBoss } from './boss.ts';
import type { World } from './world.ts';
import type { Enemy } from './types.ts';

const TAU = Math.PI * 2;

export function ring(w: World, x: number, z: number, n: number, speed: number, damage: number, offset = 0, heavy = false, curve = 0): void {
  for (let i = 0; i < n; i++) w.fireBullet(x, z, offset + (i / n) * TAU, speed, damage, heavy, curve);
}

export function fan(w: World, x: number, z: number, angle: number, n: number, spread: number, speed: number, damage: number, heavy = false): void {
  for (let i = 0; i < n; i++) w.fireBullet(x, z, angle + (i - (n - 1) / 2) * spread, speed, damage, heavy);
}

const shotEvent = (w: World, e: Enemy): void => { w.events.push({ t: 'enemyShot', x: e.x, y: e.y + 1, z: e.z }); };

/** Türüne göre istenen hız (metre/saniye) ve yön çarpanını verir; saldırıları başlatır. */
function think(w: World, e: Enemy, dist: number, nx: number, nz: number, dt: number): { sx: number; sz: number } {
  const go = (k: number): { sx: number; sz: number } => ({ sx: nx * e.speed * k, sz: nz * e.speed * k });
  e.attackT -= dt;
  e.stateT -= dt;

  if (e.elite && e.type !== 'archer' && e.type !== 'wraith' && e.attackT <= 0 && dist < 26) {
    e.attackT = 3.4;
    ring(w, e.x, e.z, 14, 7.5, e.damage * 0.6, w.rng.next() * TAU, true);
    shotEvent(w, e);
  }

  switch (e.type) {
    case 'wolf': {
      if (e.state === 'walk' && dist < 8 && dist > 2.5 && e.stateT <= 0) { e.state = 'windup'; e.stateT = 0.5; }
      if (e.state === 'windup') {
        if (e.stateT > 0) return go(0);
        e.state = 'lunge'; e.stateT = 0.5; e.dirX = nx; e.dirZ = nz;
      }
      if (e.state === 'lunge') {
        if (e.stateT > 0) return { sx: e.dirX * 16, sz: e.dirZ * 16 };
        e.state = 'rest'; e.stateT = 0.6;
      }
      if (e.state === 'rest') {
        if (e.stateT > 0) return go(0.25);
        e.state = 'walk'; e.stateT = 1.2;
      }
      return go(1);
    }
    case 'archer': {
      if (e.state === 'windup') {
        if (e.stateT > 0) return go(0);
        e.state = 'walk';
        e.attackT = w.rng.range(2.4, 3.4);
        const n = e.elite ? 7 : w.time > 330 ? 3 : 1;
        fan(w, e.x, e.z, Math.atan2(nx, nz), n, 0.2, 12, e.damage);
        shotEvent(w, e);
      }
      if (e.attackT <= 0 && dist < 19) { e.state = 'windup'; e.stateT = 0.6; return go(0); }
      if (dist < 9) return go(-0.8);
      return dist > 14 ? go(1) : { sx: -nz * e.speed * 0.4, sz: nx * e.speed * 0.4 };
    }
    case 'wraith': {
      if (e.attackT <= 0 && dist < 20) {
        e.attackT = e.elite ? 2.6 : 4.2;
        ring(w, e.x, e.z, e.elite ? 18 : 9, 6.5, e.damage, w.rng.next() * TAU, false, e.elite ? 0.35 : 0);
        shotEvent(w, e);
      }
      if (dist < 7) return go(-0.4);
      return dist > 11 ? go(1) : { sx: nz * e.speed * 0.8, sz: -nx * e.speed * 0.8 };
    }
    case 'troll': {
      if (e.state === 'windup') {
        if (e.stateT > 0) return go(0);
        e.state = 'walk';
        e.stateT = 1.4;
      }
      if (e.stateT <= 0 && dist < 4.6) {
        e.state = 'windup';
        e.stateT = 0.95;
        w.addHazard(e.x + nx * 2.4, e.z + nz * 2.4, e.elite ? 5 : 3.6, 0.9, e.damage * 1.2, e);
        return go(0);
      }
      return go(1);
    }
    default: return go(1);
  }
}

export function updateEnemies(w: World, dt: number): void {
  const p = w.player;
  for (const e of w.enemies) {
    if (e.dead) continue;
    if (e.spawnT > 0) { e.spawnT -= dt; continue; }
    const dx = p.x - e.x, dz = p.z - e.z, dist = Math.hypot(dx, dz) || 0.001;
    const nx = dx / dist, nz = dz / dist;
    let sx = 0, sz = 0;
    if (e.type === 'boss') ({ sx, sz } = updateBoss(w, e, dist, nx, nz, dt));
    else if (e.frozenT <= 0 && e.stunT <= 0) ({ sx, sz } = think(w, e, dist, nx, nz, dt));
    const slow = e.chillT > 0 ? (e.type === 'boss' ? 0.85 : 0.55) : 1;
    const k = 1 - Math.exp(-9 * dt);
    e.vx += (sx * slow - e.vx) * k;
    e.vz += (sz * slow - e.vz) * k;

    // Kalabalıkta üst üste binmesinler
    w.enemyGrid.query(e.x, e.z, e.radius + 1.4, (o) => {
      if (o === e || o.dead) return;
      const ox = e.x - o.x, oz = e.z - o.z, min = e.radius + o.radius, d2 = ox * ox + oz * oz;
      if (d2 >= min * min || d2 === 0) return;
      const d = Math.sqrt(d2), share = o.radius / (o.radius + e.radius);
      const f = (min - d) * share * Math.min(1, dt * 12);
      e.x += (ox / d) * f;
      e.z += (oz / d) * f;
    });

    e.x += (e.vx + e.kx) * dt;
    e.z += (e.vz + e.kz) * dt;
    const drag = Math.exp(-8 * dt);
    e.kx *= drag;
    e.kz *= drag;
    w.collideStatic(e, e.radius * 0.8);
    e.y = heightAt(e.x, e.z);
    const speed = Math.hypot(e.vx, e.vz);
    e.anim += dt * (1.5 + speed * 1.7);
    if (e.frozenT <= 0) {
      const want = e.type === 'wolf' && e.state === 'lunge' ? Math.atan2(e.dirX, e.dirZ) : Math.atan2(nx, nz);
      e.facing += Math.atan2(Math.sin(want - e.facing), Math.cos(want - e.facing)) * Math.min(1, dt * 9);
    }

    if (e.frozenT <= 0 && dist < e.radius + PLAYER_BASE.radius && p.y < e.y + e.height * 0.8) w.hurtPlayer(e.damage);
  }
}
