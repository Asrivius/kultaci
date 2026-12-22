// Duman testi: paketlenmiş oyunu gerçek tarayıcıda açar, botla oynatır, ekran görüntüsü alır, hata varsa düşer.
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
await mkdir(`${root}shots`, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const errors = [];
const game = pathToFileURL(`${root}oyun/KulTaci.html`).href;

async function open(size = { width: 1600, height: 900 }, hash = '#test') {
  const page = await browser.newPage({ viewport: size });
  page.on('pageerror', (e) => errors.push(`sayfa hatası: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /THREE|shader|WebGL/i.test(m.text()))) errors.push(`konsol: ${m.text().slice(0, 400)}`); });
  await page.goto(game + hash);
  return page;
}
const shot = (page, name) => page.screenshot({ path: `${root}shots/${name}.png` });
const check = (ok, text) => { if (!ok) errors.push(`beklenmedi: ${text}`); };

/** Botla ilerler; çıkan kart ve sandıkları seçer */
const play = (page, seconds) => page.evaluate((total) => {
  const g = window.__kt;
  g.bot(true);
  for (let t = 0; t < total; t += 0.25) {
    if (g.mode === 'choice') { (document.querySelector('.card:not(:disabled)') ?? document.querySelector('[data-act=done]')).click(); continue; }
    if (g.mode !== 'playing') break;
    g.run(0.25, 1 / 40);
  }
  g.render();
  return { mode: g.mode, time: g.world.time, level: g.world.level, kills: g.world.kills, enemies: g.world.enemies.length };
}, seconds);

async function menus() {
  const page = await open();
  await page.evaluate(() => window.__kt.run(0.5));
  await shot(page, '01-menu');
  for (const [act, name] of [['shop', '02-guc'], ['settings', '03-ayar'], ['how', '04-nasil']]) {
    await page.click(`[data-act=${act}]`);
    await shot(page, name);
    await page.click('[data-act=back]');
  }
  await page.click('[data-act=play]');
  await shot(page, '05-ilk-silah');
  await page.keyboard.press('1');
  check(await page.evaluate(() => window.__kt.mode) === 'playing', 'silah seçince oyun başlamalı');
  // Gerçek tuşlarla yürüme, zıplama ve atılma
  const moved = await page.evaluate(() => { const g = window.__kt; g.run(0.7); return [g.world.player.x, g.world.player.z]; });
  await page.keyboard.down('w');
  await page.evaluate(() => window.__kt.run(1));
  const walked = await page.evaluate(() => window.__kt.world.player.z);
  check(moved[1] - walked > 5, `W ile ileri yürümeli (${moved[1]} → ${walked})`);
  await page.keyboard.press('Shift');
  const dash = await page.evaluate(() => { const g = window.__kt; g.run(0.05); const c = g.world.player.dashCharges; g.run(0.1); return c; });
  check(dash === 0, 'Shift atılma hakkını harcamalı');
  await shot(page, '06-baslangic');
  // Kart ekranı açılıp kapansa da basılı tuş çalışmaya devam etmeli
  const kept = await page.evaluate(() => { const g = window.__kt; g.world.gainXp(g.world.xpNeed - g.world.xp); g.run(0.05); const open = g.mode === 'choice'; document.querySelector('.card').click(); const z = g.world.player.z; g.run(0.5); return open && z - g.world.player.z > 2; });
  check(kept, 'kart seçtikten sonra basılı W yürütmeye devam etmeli');
  await page.keyboard.up('w');
  await page.keyboard.press('Space');
  check(await page.evaluate(() => { window.__kt.run(0.15); return !window.__kt.world.player.grounded; }), 'Boşluk zıplatmalı');
  await page.keyboard.press('Escape');
  check(await page.evaluate(() => window.__kt.mode) === 'paused', 'Esc duraklatmalı');
  await shot(page, '07-duraklat');
  await page.keyboard.press('Escape');
  check(await page.evaluate(() => window.__kt.mode) === 'playing', 'Esc devam ettirmeli');
  await page.evaluate(() => { const g = window.__kt; g.world.gainXp(6 + g.world.xpNeed - g.world.xp); g.run(0.05); });
  await page.waitForTimeout(500);
  await shot(page, '08-seviye');
  await page.keyboard.press('2');
  await page.evaluate(() => { const g = window.__kt; while (g.mode === 'choice') document.querySelector('.card').click(); g.world.pendingChests++; g.run(0.05); });
  await page.waitForTimeout(500);
  await shot(page, '09-sandik');
  await page.evaluate(() => { const g = window.__kt; while (g.mode === 'choice') (document.querySelector('.card:not(:disabled)') ?? document.querySelector('[data-act=done]')).click(); });
  // Sahte oyun kolu: yürü, atıl, duraklat, kart seç
  const pad = await page.evaluate(() => {
    const g = window.__kt, w = g.world, p = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [p];
    const tap = (i) => { p.buttons[i] = { pressed: true, value: 1 }; g.run(0.02); p.buttons[i] = { pressed: false, value: 0 }; g.run(0.02); };
    g.run(0.02);
    w.enemies.length = 0; w.player.dashCharges = 1;
    const z = w.player.z, yaw = g.view.yaw, r = {};
    p.axes[1] = -1; g.run(0.6); r.walk = z - w.player.z > 3; p.axes[1] = 0;
    p.axes[2] = 1; g.run(0.3); r.look = g.view.yaw !== yaw; p.axes[2] = 0;
    w.player.dashCharges = 1; tap(1); r.dash = w.player.dashCharges === 0;
    tap(9); r.pause = g.mode === 'paused'; tap(9); r.resume = g.mode === 'playing';
    const level = w.weapons.length + Object.values(w.stats).reduce((a, b) => a + b, 0) + w.weapons.reduce((a, s) => a + s.level, 0);
    w.gainXp(w.xpNeed - w.xp); g.run(0.05); r.cards = g.mode === 'choice';
    tap(15); tap(0); r.pick = g.mode === 'playing' && w.player.grounded && level < w.weapons.length + Object.values(w.stats).reduce((a, b) => a + b, 0) + w.weapons.reduce((a, s) => a + s.level, 0);
    return r;
  });
  check(Object.values(pad).every(Boolean), `oyun kolu: ${JSON.stringify(pad)}`);
  await page.evaluate(() => { const g = window.__kt; if (g.mode === 'playing') { g.world.player.invulnT = 0; g.world.hurtPlayer(1e9); g.run(3); } });
  await page.click('[data-act=menu]');
  await page.click('[data-act=settings]');
  const set = await page.evaluate(() => {
    const g = window.__kt, p = navigator.getGamepads()[0], s = g.save.settings, before = { ...s };
    const tap = (i) => { p.buttons[i] = { pressed: true, value: 1 }; g.run(0.02); p.buttons[i] = { pressed: false, value: 0 }; g.run(0.02); };
    document.querySelector('[data-set=music]').focus(); tap(0);
    document.querySelector('[data-set=shake]').focus(); tap(0);
    return { music: g.save.settings.music !== before.music, shake: g.save.settings.shake !== before.shake };
  });
  check(set.music && set.shake, `kolla ayar değişmeli: ${JSON.stringify(set)}`);
  await page.close();
}

/** Test kancası olmadan, oyuncunun açtığı haliyle gerçek zamanda çalışıyor mu */
async function live() {
  const page = await open(undefined, '');
  await page.click('[data-act=play]');
  await page.click('.card');
  await page.waitForTimeout(2600);
  const clock = await page.textContent('.clock');
  check(/^0:0[1-3]$/.test(clock), `gerçek zamanda saat işlemeli (${clock})`);
  const locked = await page.evaluate(() => !!document.pointerLockElement);
  console.log(`canlı: saat ${clock}, fare kilidi ${locked}`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  check(await page.isVisible('[data-act=resume]'), 'canlı oyunda Esc duraklatmalı');
  await page.click('[data-act=resume]');
  await page.waitForTimeout(400);
  check(!(await page.isVisible('#screen')), 'devam edince ekran kapanmalı');
  await page.close();
}

async function battle(name, minute, weapons, extra) {
  const page = await open();
  await page.click('[data-act=play]');
  await page.click('.card');
  await page.evaluate(({ minute, weapons }) => {
    const w = window.__kt.world;
    w.weapons.length = 0;
    for (const id of weapons) for (let i = 0; i < 4; i++) w.addWeapon(id);
    w.time = minute * 60;
    w.nextElite = 8;
    w.stats.maxHp = 5; w.stats.regen = 5; w.stats.armor = 5; w.recompute();
  }, { minute, weapons });
  const r = await play(page, 9);
  await page.evaluate(() => { const g = window.__kt; while (g.mode === 'choice') (document.querySelector('.card:not(:disabled)') ?? document.querySelector('[data-act=done]')).click(); g.run(0.05); });
  if (extra) await page.evaluate(extra);
  await shot(page, name);
  console.log(name, JSON.stringify(r));
  check(r.kills > 5, `${name}: bot düşman öldürmeli`);
  await page.close();
}

/** Kare hızı: başka sayfa çalışmazken, en kalabalık anda ölçülür */
async function speed() {
  const page = await open();
  await page.click('[data-act=play]');
  await page.click('.card');
  await page.evaluate(() => { const w = window.__kt.world; w.time = 552; w.nextElite = 8; w.stats.maxHp = 5; w.stats.regen = 5; w.stats.armor = 5; w.recompute(); w.addWeapon('axe'); w.addWeapon('repeater'); });
  await play(page, 12);
  const crowd = await page.evaluate(() => window.__kt.world.enemies.length);
  const fps = await page.evaluate(() => {
    const g = window.__kt, gl = g.view.renderer.getContext(), px = new Uint8Array(4), t = performance.now();
    let n = 0;
    while (performance.now() - t < 1500 && (g.mode === 'playing' || n === 0)) { g.run(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); n++; if (g.mode === 'choice') document.querySelector('.card:not(:disabled)')?.click(); }
    return n / ((performance.now() - t) / 1000);
  });
  console.log(`en kalabalık an: saniyede ~${fps.toFixed(0)} kare, ${crowd} düşman`);
  check(fps > 60, `kare hızı düşük: ${fps.toFixed(0)}`);
  await page.close();
}

/** Uzun deneme: baştan sona bir oyun ve art arda yeniden başlatmada bellek. `npm run smoke -- soak` */
async function soak() {
  const page = await open();
  await page.click('[data-act=play]');
  await page.click('.card');
  let r;
  for (let i = 0; i < 110; i++) { await page.evaluate(() => { const w = window.__kt.world; w.player.hp = w.derived.maxHp; }); r = await play(page, 8); if (r.mode === 'ending' || r.mode === 'over') break; }
  console.log('tam oyun:', JSON.stringify(r));
  await page.evaluate(() => window.__kt.run(4));
  await shot(page, '30-tam-oyun');
  check(await page.evaluate(() => window.__kt.mode) === 'over', 'tam oyun sonuç ekranıyla bitmeli');
  const memory = [];
  for (let i = 0; i < 5; i++) {
    await page.click('[data-act=again]');
    await page.click('.card');
    await play(page, 3);
    memory.push(await page.evaluate(() => { const m = window.__kt.view.renderer.info; return [m.memory.geometries, m.memory.textures, m.programs.length]; }));
    await page.evaluate(() => { const g = window.__kt; while (g.mode === 'choice') (document.querySelector('.card:not(:disabled)') ?? document.querySelector('[data-act=done]')).click(); g.world.player.invulnT = 0; g.world.hurtPlayer(1e9); g.run(0.02); g.run(3); });
  }
  console.log('geometri/doku/program:', JSON.stringify(memory));
  check(memory[4][0] - memory[1][0] < 12 && memory[4][1] - memory[1][1] < 3 && memory[4][2] - memory[1][2] < 3, `yeniden başlatmada bellek büyüyor ${JSON.stringify(memory)}`);
  await page.close();
}

async function bossFight() {
  const page = await open();
  await page.click('[data-act=play]');
  await page.click('.card');
  await page.evaluate(() => {
    const w = window.__kt.world;
    for (const id of ['longbow', 'fireball', 'orbitSwords']) for (let i = 0; i < 5; i++) w.addWeapon(id);
    w.time = 599.9; w.nextElite = 8; w.stats.maxHp = 5; w.stats.armor = 5; w.recompute();
  });
  for (const [i, ratio] of [[1, 1], [2, 0.6], [3, 0.3]]) {
    await page.evaluate((k) => { const w = window.__kt.world; w.player.hp = w.derived.maxHp; if (w.boss) w.boss.hp = Math.min(w.boss.hp, w.boss.maxHp * k); }, ratio);
    await play(page, 6);
    await shot(page, `20-boss${i}`);
  }
  await page.evaluate(() => { const g = window.__kt, w = g.world; w.player.hp = w.derived.maxHp; if (w.boss) w.damageEnemy(w.boss, 1e9, 'physical', null); });
  await page.evaluate(() => { const g = window.__kt; for (let i = 0; i < 20 && g.mode !== 'over'; i++) { while (g.mode === 'choice') (document.querySelector('.card:not(:disabled)') ?? document.querySelector('[data-act=done]')).click(); g.run(0.5); } });
  check(await page.evaluate(() => window.__kt.mode === 'over' && window.__kt.world.status === 'victory'), 'boss ölünce zafer ekranı');
  await shot(page, '21-zafer');
  await page.reload();
  check(await page.evaluate(() => window.__kt.save.gold) > 0, 'altın kayıtta kalmalı');
  await page.close();
}

const only = process.argv[2];
const jobs = {
  menus, live,
  early: () => battle('10-savas-erken', 1.6, ['handCrossbow', 'fireball', 'orbitSwords']),
  mid: () => battle('11-savas-orta', 5.2, ['chainLightning', 'poisonCloud', 'frostRing', 'axe', 'scythe']),
  late: () => battle('12-savas-gec', 8.5, ['darkVortex', 'powderKeg', 'repeater', 'boomerang', 'throwingKnife']),
  boss: bossFight,
  speed,
  soak,
};
const wanted = only ? [only] : Object.keys(jobs).filter((k) => k !== 'soak');
const guard = (k) => jobs[k]().catch((e) => errors.push(`${k}: ${e.message}`));
await Promise.all(wanted.filter((k) => k !== 'speed').map(guard));
if (wanted.includes('speed')) await guard('speed');
await browser.close();
if (errors.length) { console.error(`\nHATA (${errors.length}):\n${[...new Set(errors)].slice(0, 15).join('\n')}`); process.exit(1); }
console.log('Duman testi geçti.');
