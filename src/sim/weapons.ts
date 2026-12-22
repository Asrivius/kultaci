import { WEAPONS } from '../data/weapons.ts';
import type { WeaponId, WeaponLevel } from '../data/weapons.ts';
import { heightAt } from './terrain.ts';
import type { World } from './world.ts';
import type { Enemy, Shot, ShotKind, WeaponSlot } from './types.ts';

const TAU = Math.PI * 2;

const targetable = (e: Enemy): boolean => !e.dead && e.spawnT <= 0.25;

function nearest(w: World, x: number, z: number, range: number, skip?: Set<number>): Enemy | null {
  let best: Enemy | null = null, bestD = range * range;
  w.enemyGrid.query(x, z, range, (e) => {
    if (!targetable(e) || skip?.has(e.id)) return;
    const d = (e.x - x) ** 2 + (e.z - z) ** 2;
    if (d < bestD) { bestD = d; best = e; }
  });
  return best;
}

/** Hedefin gideceği yeri hesaba katan açı */
function leadAngle(w: World, e: Enemy, speed: number): number {
  const p = w.player;
  const t = speed > 0 ? Math.min(0.8, Math.hypot(e.x - p.x, e.z - p.z) / speed) : 0;
  return Math.atan2(e.x + e.vx * t - p.x, e.z + e.vz * t - p.z);
}

function shoot(w: World, kind: ShotKind, weapon: WeaponId, level: number, lv: WeaponLevel, angle: number, extra?: Partial<Shot>): void {
  const p = w.player;
  const shot: Shot = {
    kind, weapon, level, x: p.x + Math.sin(angle) * 0.6, y: p.y + 1.1, z: p.z + Math.cos(angle) * 0.6,
    vx: Math.sin(angle) * lv.speed, vz: Math.cos(angle) * lv.speed,
    life: WEAPONS[weapon].range / Math.max(1, lv.speed) * 1.25, age: 0,
    damage: lv.damage, radius: 0.35, pierce: lv.pierce, area: lv.area * w.derived.area, duration: lv.duration,
    sx: p.x, sy: p.y + 1.2, sz: p.z, tx: 0, tz: 0, angle, dist: 0, returning: false, hits: new Map(), dead: false, ...extra,
  };
  w.shots.push(shot);
}

function lob(w: World, kind: ShotKind, weapon: WeaponId, level: number, lv: WeaponLevel, tx: number, tz: number): void {
  const d = Math.hypot(tx - w.player.x, tz - w.player.z);
  shoot(w, kind, weapon, level, lv, 0, { tx, tz, life: Math.max(0.35, d / lv.speed) });
}

/** Silahı ateşler. Hedef yoksa false döner ve silah hazır bekler. */
function fire(w: World, slot: WeaponSlot, lv: WeaponLevel): boolean {
  const p = w.player, id = slot.id, def = WEAPONS[id];
  const area = lv.area * w.derived.area;
  switch (id) {
    case 'fireball':
    case 'handCrossbow':
    case 'repeater': {
      const target = nearest(w, p.x, p.z, def.range);
      if (!target) return false;
      const kind: ShotKind = id === 'fireball' ? 'fireball' : id === 'repeater' ? 'dart' : 'bolt';
      const spread = id === 'fireball' ? 0.24 : id === 'repeater' ? 0 : 0.09;
      const jitter = id === 'repeater' ? w.rng.range(-0.07, 0.07) : 0;
      const base = leadAngle(w, target, lv.speed) + jitter;
      for (let i = 0; i < lv.count; i++) shoot(w, kind, id, slot.level, lv, base + (i - (lv.count - 1) / 2) * spread);
      return true;
    }
    case 'scatterbow': {
      const target = nearest(w, p.x, p.z, def.range);
      if (!target) return false;
      const base = leadAngle(w, target, lv.speed);
      for (let i = 0; i < lv.count; i++) shoot(w, 'bolt', id, slot.level, lv, base + (i - (lv.count - 1) / 2) * 0.105 + w.rng.range(-0.03, 0.03));
      return true;
    }
    case 'longbow': {
      // Uzun yay en dayanıklı düşmanı seçer
      const seen = w.enemies.filter((e) => targetable(e) && Math.hypot(e.x - p.x, e.z - p.z) < def.range).sort((a, b) => b.hp - a.hp);
      if (seen.length === 0) return false;
      for (let i = 0; i < lv.count; i++) shoot(w, 'arrow', id, slot.level, lv, leadAngle(w, seen[i % seen.length]!, lv.speed), { radius: lv.area });
      return true;
    }
    case 'throwingKnife': {
      const target = nearest(w, p.x, p.z, def.range);
      if (!target) return false;
      const base = leadAngle(w, target, lv.speed);
      for (let i = 0; i < lv.count; i++) shoot(w, 'knife', id, slot.level, lv, base + (i - (lv.count - 1) / 2) * 0.13);
      return true;
    }
    case 'frostRing': {
      if (!nearest(w, p.x, p.z, area + 1.5)) return false;
      w.novas.push({ x: p.x, y: p.y, z: p.z, r: 0.5, maxR: area, speed: lv.speed, damage: lv.damage, duration: lv.duration, hits: new Set() });
      return true;
    }
    case 'chainLightning': {
      let current = nearest(w, p.x, p.z, def.range);
      if (!current) return false;
      const seen = new Set<number>();
      const points = [{ x: p.x, y: p.y + 1.6, z: p.z }];
      let damage = lv.damage;
      for (let i = 0; i < lv.count && current; i++) {
        const e: Enemy = current;
        seen.add(e.id);
        points.push({ x: e.x, y: e.y + e.height * 0.6, z: e.z });
        current = nearest(w, e.x, e.z, area, seen);
        w.damageEnemy(e, damage, 'lightning', id);
        if (!e.dead && e.type !== 'boss') e.stunT = Math.max(e.stunT, 0.18);
        damage *= 0.93;
      }
      w.events.push({ t: 'lightning', points });
      return true;
    }
    case 'poisonCloud':
    case 'powderKeg':
    case 'darkVortex': {
      const pool: Enemy[] = [];
      w.enemyGrid.query(p.x, p.z, def.range, (e) => { if (targetable(e) && Math.hypot(e.x - p.x, e.z - p.z) < def.range) pool.push(e); });
      if (pool.length === 0) return false;
      const kind: ShotKind = id === 'poisonCloud' ? 'flask' : id === 'powderKeg' ? 'keg' : 'vortexOrb';
      for (let i = 0; i < lv.count; i++) {
        // Kalabalığın ortasını bulmak için birkaç aday arasından en çok komşusu olan seçilir
        let best = w.rng.pick(pool), score = -1;
        for (let k = 0; k < 5; k++) {
          const c = w.rng.pick(pool);
          let n = c.elite || c.type === 'boss' ? 5 : 0;
          w.enemyGrid.query(c.x, c.z, area, (o) => { if ((o.x - c.x) ** 2 + (o.z - c.z) ** 2 < area * area) n++; });
          if (n > score) { score = n; best = c; }
        }
        lob(w, kind, id, slot.level, lv, best.x + best.vx * 0.5, best.z + best.vz * 0.5);
      }
      return true;
    }
    case 'axe': {
      const start = w.rng.next() * TAU;
      if (!nearest(w, p.x, p.z, def.range)) return false;
      for (let i = 0; i < lv.count; i++) shoot(w, 'axe', id, slot.level, lv, start + (i / lv.count) * TAU, { life: lv.duration, radius: area, dist: 1.2 });
      return true;
    }
    case 'boomerang': {
      const target = nearest(w, p.x, p.z, def.range);
      if (!target) return false;
      const base = leadAngle(w, target, lv.speed);
      for (let i = 0; i < lv.count; i++) shoot(w, 'boomerang', id, slot.level, lv, base + (i - (lv.count - 1) / 2) * 0.5, { life: 6, radius: area });
      return true;
    }
    case 'scythe': {
      const target = nearest(w, p.x, p.z, area + 0.8);
      if (!target) return false;
      const base = Math.atan2(target.x - p.x, target.z - p.z);
      let healed = 0;
      for (let i = 0; i < lv.count; i++) {
        const angle = base + i * Math.PI;
        w.events.push({ t: 'swing', x: p.x, y: p.y, z: p.z, angle, r: area });
        w.enemyGrid.query(p.x, p.z, area + 2, (e) => {
          if (!targetable(e)) return;
          const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz);
          if (d > area + e.radius) return;
          const diff = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - angle), Math.cos(Math.atan2(dx, dz) - angle)));
          if (diff > 1.25) return;
          w.damageEnemy(e, lv.damage, 'physical', id, (dx / (d || 1)) * 7, (dz / (d || 1)) * 7);
          if (healed < 5) { healed++; w.heal(lv.duration * 0.4); }
        });
      }
      return true;
    }
    case 'orbitSwords': return true;
  }
}

function updateOrbit(w: World, slot: WeaponSlot, lv: WeaponLevel, dt: number): void {
  const p = w.player, r = lv.area * w.derived.area;
  w.orbitAngle = (w.orbitAngle + lv.speed * (1 + w.derived.haste) * dt) % TAU;
  for (let i = 0; i < lv.count; i++) {
    const a = w.orbitAngle + (i / lv.count) * TAU;
    const x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
    w.enemyGrid.query(x, z, 3, (e) => {
      if (e.dead || e.orbitT > 0 || (e.x - x) ** 2 + (e.z - z) ** 2 > (e.radius + 0.9) ** 2) return;
      e.orbitT = lv.cooldown / (1 + w.derived.haste);
      const d = Math.hypot(e.x - p.x, e.z - p.z) || 1;
      w.damageEnemy(e, lv.damage, 'physical', slot.id, ((e.x - p.x) / d) * 6, ((e.z - p.z) / d) * 6);
    });
  }
}

function landShot(w: World, s: Shot): void {
  s.dead = true;
  const y = heightAt(s.x, s.z);
  if (s.kind === 'keg') w.explode(s.x, s.z, s.area, s.damage, 'fire', s.weapon, 13, (e) => w.applyBurn(e, s.damage * 0.12, s.duration, s.weapon));
  else w.zones.push({ kind: s.kind === 'flask' ? 'poison' : 'vortex', x: s.x, y, z: s.z, r: s.area, t: 0, life: s.duration, tickT: 0, damage: s.damage });
}

const REHIT = 0.45;

function updateShots(w: World, dt: number): void {
  const p = w.player;
  for (const s of w.shots) {
    s.age += dt;
    if (s.kind === 'flask' || s.kind === 'keg' || s.kind === 'vortexOrb') {
      const t = Math.min(1, s.age / s.life);
      s.x = s.sx + (s.tx - s.sx) * t;
      s.z = s.sz + (s.tz - s.sz) * t;
      s.y = s.sy + (heightAt(s.tx, s.tz) - s.sy) * t + Math.sin(t * Math.PI) * 3.4;
      if (t >= 1) landShot(w, s);
      continue;
    }
    if (s.age > s.life) { s.dead = true; continue; }
    if (s.kind === 'axe') {
      const speed = Math.hypot(s.vx, s.vz) || 11;
      s.angle += (speed / Math.max(1.6, s.dist)) * dt;
      s.dist += speed * 0.27 * dt;
      s.x = p.x + Math.sin(s.angle) * s.dist;
      s.z = p.z + Math.cos(s.angle) * s.dist;
    } else if (s.kind === 'boomerang') {
      const speed = WEAPONS.boomerang.levels[s.level - 1]!.speed;
      if (!s.returning) {
        s.dist += speed * dt;
        if (s.dist > WEAPONS.boomerang.range) { s.returning = true; s.hits.clear(); }
      } else {
        const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz) || 1;
        if (d < 1.2) { s.dead = true; continue; }
        s.vx = (dx / d) * speed * 1.1;
        s.vz = (dz / d) * speed * 1.1;
      }
      s.x += s.vx * dt;
      s.z += s.vz * dt;
    } else {
      s.x += s.vx * dt;
      s.z += s.vz * dt;
    }
    s.y += (heightAt(s.x, s.z) + 1.05 - s.y) * Math.min(1, dt * 7);

    const speed = Math.hypot(s.vx, s.vz) || 1;
    // Hızlı mermiler kare arasında düşmanın içinden atlamasın diye adım boyu yarıçapa eklenir
    const reach = s.radius + Math.min(0.6, speed * dt * 0.5);
    w.enemyGrid.query(s.x, s.z, reach + 2.6, (e) => {
      if (e.dead || e.spawnT > 0.4) return;
      const rr = reach + e.radius;
      if ((e.x - s.x) ** 2 + (e.z - s.z) ** 2 > rr * rr) return;
      const last = s.hits.get(e.id);
      if (last !== undefined && (s.kind !== 'axe' || s.age - last < REHIT)) return;
      s.hits.set(e.id, s.age);
      if (s.kind === 'fireball') {
        s.dead = true;
        w.explode(s.x, s.z, s.area, s.damage, 'fire', s.weapon, 5, (o) => w.applyBurn(o, s.damage * 0.18, s.duration, s.weapon));
        return true;
      }
      const push = s.kind === 'arrow' ? 8 : s.kind === 'dart' ? 1.4 : 3.5;
      w.damageEnemy(e, s.damage, 'physical', s.weapon, (s.vx / speed) * push, (s.vz / speed) * push);
      if (s.pierce-- <= 0) { s.dead = true; return true; }
      return false;
    });
  }
}

function updateAreas(w: World, dt: number): void {
  for (let i = w.novas.length - 1; i >= 0; i--) {
    const n = w.novas[i]!;
    n.r += n.speed * dt;
    w.enemyGrid.query(n.x, n.z, n.r + 2, (e) => {
      if (e.dead || n.hits.has(e.id) || Math.hypot(e.x - n.x, e.z - n.z) > n.r + e.radius) return;
      n.hits.add(e.id);
      w.damageEnemy(e, n.damage, 'ice', 'frostRing');
      if (!e.dead) w.applyChill(e, n.duration);
    });
    if (n.r >= n.maxR) w.novas.splice(i, 1);
  }
  for (let i = w.zones.length - 1; i >= 0; i--) {
    const z = w.zones[i]!;
    z.t += dt;
    z.tickT -= dt;
    const tick = z.tickT <= 0;
    if (tick) z.tickT += 0.4;
    w.enemyGrid.query(z.x, z.z, z.r + 2, (e) => {
      const dx = z.x - e.x, dz = z.z - e.z, d = Math.hypot(dx, dz);
      if (e.dead || d > z.r + e.radius) return;
      if (z.kind === 'vortex') {
        if (e.type !== 'boss' && d > 0.4) {
          const pull = (e.elite ? 2.5 : 7.5) * dt;
          e.x += (dx / d) * Math.min(pull, d);
          e.z += (dz / d) * Math.min(pull, d);
        }
        if (tick) w.damageEnemy(e, z.damage, 'shadow', 'darkVortex');
      } else if (tick) {
        w.damageEnemy(e, z.damage, 'poison', 'poisonCloud');
        if (!e.dead) w.applyPoison(e, z.damage * 0.7, 2.5, 'poisonCloud');
      }
    });
    if (z.t >= z.life) {
      if (z.kind === 'vortex') w.explode(z.x, z.z, z.r * 0.7, z.damage * 2.5, 'shadow', 'darkVortex', 9);
      w.zones.splice(i, 1);
    }
  }
}

export function updateWeapons(w: World, dt: number): void {
  for (const slot of w.weapons) {
    const lv = WEAPONS[slot.id].levels[slot.level - 1]!;
    if (slot.id === 'orbitSwords') { updateOrbit(w, slot, lv, dt); continue; }
    slot.timer -= dt;
    if (slot.timer > 0) continue;
    if (fire(w, slot, lv)) {
      slot.timer = Math.max(slot.timer, -dt) + lv.cooldown / (1 + w.derived.haste);
      w.events.push({ t: 'fire', weapon: slot.id, x: w.player.x, y: w.player.y, z: w.player.z });
    } else slot.timer = 0.08;
  }
  updateShots(w, dt);
  updateAreas(w, dt);
}
