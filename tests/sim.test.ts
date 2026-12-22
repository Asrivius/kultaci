import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.ts';
import { botInput, botResolve } from '../src/sim/bot.ts';
import { ARENA_RADIUS, heightAt } from '../src/sim/terrain.ts';
import { ELITE_TIMES, BOSS_TIME, ENEMY_IDS, xpForLevel } from '../src/data/enemies.ts';
import { MAX_WEAPON_LEVEL, WEAPONS, WEAPON_IDS } from '../src/data/weapons.ts';
import { MAX_WEAPON_SLOTS, META, META_IDS, PLAYER_BASE, STATS, metaCost } from '../src/data/stats.ts';
import type { PlayerInput } from '../src/sim/types.ts';

const DT = 1 / 60;
const idle: PlayerInput = { moveX: 0, moveZ: 0, aimX: 0, aimZ: 1, jump: false, dash: false };
/** Kendiliğinden düşman doğmayan, engelsiz deneme dünyası */
function arena(starter: (typeof WEAPON_IDS)[number] = 'handCrossbow', keepWeapons = false): World {
  const w = new World({ seed: 7, starter });
  w.obstacles.length = 0;
  w.obstacleGrid.rebuild([]);
  w.nextElite = ELITE_TIMES.length;
  if (!keepWeapons) w.weapons.length = 0;
  return w;
}
function run(w: World, seconds: number, input: PlayerInput = idle, quiet = true): void {
  for (let i = 0; i < seconds / DT; i++) { if (quiet) w.spawnBudget = -99; w.step(DT, input); }
}
const dummy = (w: World, x: number, z: number, hp = 1e6): ReturnType<World['spawnEnemy']> => {
  const e = w.spawnEnemy('orc', x, z);
  e.hp = e.maxHp = hp; e.speed = 0; e.spawnT = 0; e.damage = 0; e.weight = 1;
  return e;
};

test('15 silah var ve her birinin 5 seviyesi güçleniyor', () => {
  assert.equal(WEAPON_IDS.length, 15);
  for (const id of WEAPON_IDS) {
    const { levels } = WEAPONS[id];
    assert.equal(levels.length, MAX_WEAPON_LEVEL);
    for (let i = 1; i < levels.length; i++) assert.ok(levels[i]!.damage > levels[i - 1]!.damage, id);
  }
});

for (const id of WEAPON_IDS) {
  test(`silah hasar verir: ${id}`, () => {
    const w = arena(id, true);
    dummy(w, 0, 3.2);
    dummy(w, 1.5, 3.4);
    run(w, 8);
    assert.ok(w.weapons[0]!.total > 50, `toplam ${w.weapons[0]!.total}`);
  });
}

test('her düşman türü ölünce XP bırakır', () => {
  for (const type of ENEMY_IDS.filter((t) => t !== 'boss')) {
    const w = arena();
    w.damageEnemy(w.spawnEnemy(type, 20, 0), 1e9, 'physical', null);
    assert.equal(w.pickups.filter((p) => p.kind === 'xp' && p.value > 0).length, 1, type);
  }
});

test('XP toplanınca seviye atlanır, fazla XP taşınır', () => {
  const w = arena();
  w.gainXp(xpForLevel(1) + xpForLevel(2) + 1);
  assert.equal(w.level, 3);
  assert.equal(w.pendingLevels, 2);
  assert.equal(w.xp, 1);
});

test('boş yuva varken kartlardan en az biri yeni silah; kartlar farklı', () => {
  const w = arena('fireball', true);
  for (let i = 0; i < 200; i++) {
    const cards = w.rollCards();
    assert.equal(cards.length, 3);
    assert.ok(cards.some((c) => c.kind === 'weapon' && c.isNew));
    assert.equal(new Set(cards.map((c) => JSON.stringify(c))).size, 3);
  }
});

test('en fazla 5 silah; yuvalar dolunca yeni silah çıkmaz', () => {
  const w = arena();
  for (const id of WEAPON_IDS) w.addWeapon(id);
  assert.equal(w.weapons.length, MAX_WEAPON_SLOTS);
  for (let i = 0; i < 100; i++) assert.ok(!w.rollCards().some((c) => c.kind === 'weapon' && c.isNew));
});

test('her şey son seviyedeyken de 3 kart gelir', () => {
  const w = arena();
  for (const id of WEAPON_IDS.slice(0, 5)) for (let i = 0; i < 5; i++) w.addWeapon(id);
  for (const id of Object.keys(w.stats) as (keyof typeof STATS)[]) w.stats[id] = STATS[id].maxLevel;
  assert.deepEqual(w.rollCards().map((c) => c.kind).sort(), ['gold', 'heal']);
});

test('dash: başta 1 hak, kullanınca ileri atılır, sonra dolar', () => {
  const w = arena();
  assert.equal(w.player.dashCharges, 1);
  w.step(DT, { ...idle, dash: true });
  assert.equal(w.player.dashCharges, 0);
  run(w, PLAYER_BASE.dashTime);
  assert.ok(w.player.z > 5, `z=${w.player.z}`);
  const z = w.player.z;
  w.step(DT, { ...idle, dash: true });
  run(w, 0.3);
  assert.ok(w.player.z - z < 2, 'hak yokken atılmaz');
  run(w, PLAYER_BASE.dashRecharge);
  assert.equal(w.player.dashCharges, 1);
});

test('dash hakkı seviye kartıyla en fazla 3 olur', () => {
  const w = arena();
  for (let i = 0; i < 4; i++) w.applyChoice({ kind: 'stat', id: 'dash', level: i + 1 });
  assert.equal(w.derived.dashMax, 3);
  assert.equal(w.player.dashCharges, 3);
});

test('dash sırasında hasar alınmaz, zırh hasarı azaltır', () => {
  const w = arena();
  w.step(DT, { ...idle, dash: true });
  assert.equal(w.hurtPlayer(50), false);
  run(w, 1);
  const hp = w.player.hp;
  w.hurtPlayer(20);
  const plain = hp - w.player.hp;
  run(w, 1);
  w.stats.armor = 5;
  w.recompute();
  const hp2 = w.player.hp;
  w.hurtPlayer(20);
  assert.ok(hp2 - w.player.hp < plain);
});

test('özellik kartları karakteri gerçekten güçlendirir', () => {
  const w = arena();
  const before = { ...w.derived };
  for (const id of ['maxHp', 'armor', 'power', 'speed', 'haste', 'magnet', 'crit', 'regen', 'area'] as const) {
    w.applyChoice({ kind: 'stat', id, level: 1 });
    assert.ok(w.derived[id] > before[id], id);
  }
});

test('zıplayınca mermi alttan geçer, yerde vurur', () => {
  const shot = (y: number): number => {
    const w = arena();
    w.player.y = heightAt(0, 0) + y;
    w.player.grounded = y === 0;
    w.fireBullet(0, -0.3, 0, 2, 10);
    w.step(DT, idle);
    return w.derived.maxHp - w.player.hp;
  };
  assert.ok(shot(0) > 0);
  assert.equal(shot(1.6), 0);
});

test('element tepkileri: soğuk+şimşek, zehir+ateş, yanma+buz', () => {
  const kinds: string[] = [];
  for (const [prep, element] of [['chill', 'lightning'], ['poison', 'fire'], ['burn', 'ice']] as const) {
    const w = arena();
    const e = dummy(w, 5, 0);
    w.enemyGrid.rebuild(w.enemies);
    if (prep === 'chill') w.applyChill(e, 2); else if (prep === 'poison') w.applyPoison(e, 10, 3); else w.applyBurn(e, 10, 3);
    w.events.length = 0;
    w.damageEnemy(e, 10, element, null);
    for (const ev of w.events) if (ev.t === 'reaction') kinds.push(ev.kind);
  }
  assert.deepEqual(kinds, ['shatter', 'toxicBlast', 'steam']);
});

test('elit sandık bırakır, sandık geliştirme verir', () => {
  const w = arena('fireball', true);
  w.damageEnemy(w.spawnEnemy('orc', 0, 0, true), 1e9, 'physical', null);
  assert.ok(w.pickups.some((p) => p.kind === 'chest'));
  run(w, 1.5);
  assert.equal(w.pendingChests, 1);
  assert.ok(w.openChest().length >= 2);
  assert.equal(w.pendingChests, 0);
});

test('sunak kutsama verir ve süresi dolunca etki kalkar', () => {
  const w = arena();
  const s = w.shrines[0]!;
  w.player.x = s.x; w.player.z = s.z;
  run(w, 3.2);
  assert.equal(Object.values(w.blessings).filter((t) => t > 0).length, 1);
  assert.ok(s.cooldown > 0);
  run(w, 26);
  assert.equal(Object.values(w.blessings).filter((t) => t > 0).length, 0);
  assert.equal(w.derived.power, 1);
  assert.equal(w.derived.speed, PLAYER_BASE.speed);
});

test('boss zamanında gelir, üç evreden geçer, ölünce zafer', () => {
  const w = arena();
  w.time = BOSS_TIME - 0.01;
  run(w, 2);
  assert.ok(w.boss);
  const phases = new Set<number>();
  for (const ratio of [1, 0.6, 0.3]) {
    if (w.boss) w.boss.hp = w.boss.maxHp * ratio;
    w.player.hp = 1e9;
    run(w, 1);
    phases.add(w.bossPhase);
  }
  assert.equal(phases.size, 3);
  w.damageEnemy(w.boss!, 1e9, 'physical', null);
  assert.equal(w.status, 'victory');
});

test('yerde XP birikince kaybolmaz', () => {
  const w = arena();
  for (let i = 0; i < 900; i++) w.drop('xp', 30, 30, 1);
  const total = w.pickups.filter((p) => !p.dead).reduce((s, p) => s + p.value, 0);
  assert.equal(total, 900);
  assert.ok(w.pickups.filter((p) => !p.dead).length <= 261);
});

test('kalıcı geliştirme fiyatları artar ve etkisi oyuna yansır', () => {
  for (const id of META_IDS) for (let i = 1; i < META[id].maxLevel; i++) assert.ok(metaCost(id, i) > metaCost(id, i - 1));
  const w = new World({ seed: 1, starter: 'fireball', meta: { maxHp: 5, armor: 4, power: 5, speed: 4, magnet: 4, xp: 5, gold: 5, reroll: 3 } });
  assert.equal(w.derived.maxHp, 150);
  assert.equal(w.player.hp, 150);
  assert.equal(w.rerolls, 4);
});

test('bot uzun oyun: sayılar bozulmaz, kimse alandan çıkmaz, aynı tohum aynı sonucu verir', () => {
  const play = (): World => {
    const w = new World({ seed: 42, starter: 'handCrossbow' });
    for (let i = 0; i < 60 * 240 && w.status === 'playing'; i++) {
      w.step(DT, botInput(w));
      w.events.length = 0;
      botResolve(w);
      if (i % 600 === 0) {
        for (const o of [w.player, ...w.enemies]) {
          assert.ok(Number.isFinite(o.x + o.y + o.z + o.hp));
          assert.ok(Math.hypot(o.x, o.z) <= ARENA_RADIUS + 0.01);
        }
      }
    }
    return w;
  };
  const a = play(), b = play();
  assert.ok(a.kills > 50, `leş ${a.kills}`);
  assert.deepEqual([a.kills, a.level, a.time], [b.kills, b.level, b.time]);
});

test('boss yere vuruşta tek mermi halkası atar', () => {
  const w = arena();
  const boss = w.spawnEnemy('boss', 0, 25);
  boss.spawnT = 0;
  w.boss = boss;
  w.bossSpawned = true;
  w.bossMove = { name: 'slam', t: 1.7, tick: 0.25, angle: 0, n: 0 };
  run(w, 1.6);
  assert.equal(w.bullets.length, 16);
});

test('Buz Halkası ilk seviyede de üst üste gelince dondurur', () => {
  const w = arena('frostRing', true);
  w.stats.crit = 0;
  const e = dummy(w, 0, 3);
  let frozen = false;
  for (let i = 0; i < 10 / DT; i++) { w.spawnBudget = -99; w.step(DT, idle); frozen ||= e.frozenT > 0; }
  assert.ok(frozen);
});

test('saldırı hızı Dönen Kılıçlar’ın son seviyesinde de hasarı artırır', () => {
  const total = (haste: number): number => {
    const w = arena('orbitSwords', true);
    w.weapons[0]!.level = 5; w.stats.haste = haste; w.recompute();
    dummy(w, 0, 5.5);
    run(w, 20);
    return w.weapons[0]!.total;
  };
  assert.ok(total(5) > total(0) * 1.2, `${total(0)} → ${total(5)}`);
});

test('altın artışı küçük keselerde de birikir', () => {
  const w = new World({ seed: 1, starter: 'fireball', meta: { maxHp: 0, armor: 0, power: 0, speed: 0, magnet: 0, xp: 0, gold: 1, reroll: 0 } });
  for (let i = 0; i < 20; i++) w.gainGold(1);
  assert.equal(w.gold, 22);
});

test('oyuncu öldüyse aynı anda boss ölse bile zafer sayılmaz', () => {
  const w = arena();
  const boss = w.spawnEnemy('boss', 10, 0);
  w.player.invulnT = 0;
  w.hurtPlayer(1e9);
  w.damageEnemy(boss, 1e9, 'physical', null);
  assert.equal(w.status, 'defeat');
});

test('yanma hasarı silahın toplamına yazılır', () => {
  const w = arena('fireball', true);
  const e = dummy(w, 5, 0);
  w.applyBurn(e, 10, 2, 'fireball');
  w.weapons[0]!.timer = 99;
  run(w, 2.2);
  assert.ok(w.weapons[0]!.total >= 10, String(w.weapons[0]!.total));
});

test('hazırlık sırasında ölen trolün darbesi iptal olur', () => {
  const w = arena();
  const troll = w.spawnEnemy('troll', 0, 3);
  troll.spawnT = 0; troll.stateT = 0;
  run(w, 0.3);
  assert.equal(w.hazards.length, 1);
  w.damageEnemy(troll, 1e9, 'physical', null);
  run(w, 0.05);
  assert.equal(w.hazards.length, 0);
});
