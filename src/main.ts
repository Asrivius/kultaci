import './ui/style.css';
import { World } from './sim/world.ts';
import { botInput } from './sim/bot.ts';
import type { GameEvent, PlayerInput } from './sim/types.ts';
import { WEAPONS } from './data/weapons.ts';
import type { WeaponId } from './data/weapons.ts';
import { META, metaCost } from './data/stats.ts';
import { View } from './view/view.ts';
import { Hud } from './ui/hud.ts';
import { Screens } from './ui/screens.ts';
import { Input } from './core/input.ts';
import { GamepadReader } from './core/gamepad.ts';
import type { PadFrame } from './core/gamepad.ts';
import { GameAudio } from './core/audio.ts';
import type { SfxId } from './core/audio.ts';
import { loadSave, writeSave } from './core/save.ts';
import { STRINGS } from './i18n/strings.ts';

type Mode = 'menu' | 'playing' | 'choice' | 'paused' | 'ending' | 'over';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('game');
const save = loadSave();
const strings = (): (typeof STRINGS)['tr'] => STRINGS[save.settings.lang];
const audio = new GameAudio();
const view = new View(canvas, $<HTMLCanvasElement>('overlay'));
const input = new Input(canvas);
const padReader = new GamepadReader();
let pad: PadFrame = padReader.read([]);
const hud = new Hud($('hud'), $('hurt'), strings());

let mode: Mode = 'menu';
let world = new World({ seed: 5, starter: 'handCrossbow' });
let endT = 0;
let banked = 0;
let winCounted = false;
let newRecord = false;
/** Ekran görüntüsü testleri için: adres sonuna #test eklenince oyun dışarıdan sürülebilir */
const test = location.hash.startsWith('#test');
let botPlays = false;

const WEAPON_SFX: Record<WeaponId, SfxId> = {
  fireball: 'fire', frostRing: 'ice', chainLightning: 'lightning', poisonCloud: 'poison', darkVortex: 'vortex',
  handCrossbow: 'shoot', scatterbow: 'shoot', repeater: 'arrow', longbow: 'arrow', powderKeg: 'throw',
  throwingKnife: 'throw', orbitSwords: 'swing', axe: 'throw', boomerang: 'throw', scythe: 'swing',
};

function setMode(next: Mode): void {
  mode = next;
  input.setEnabled(next === 'playing');
  if (next === 'playing') lockPointer();
  else if (document.pointerLockElement) document.exitPointerLock();
}

function lockPointer(): void {
  if (test) return;
  // Tarayıcı kilidi reddederse (Esc'den hemen sonra olur) oyun kilitsiz sürer, tıklayınca yeniden denenir
  try { void Promise.resolve(canvas.requestPointerLock()).catch(() => undefined); } catch { /* desteklenmiyor */ }
}

function applySettings(): void {
  const s = save.settings;
  audio.setVolumes(s.master, s.music, s.sfx);
  view.setQuality(s.quality);
  view.shakeScale = s.shake ? 1 : 0;
  view.showNumbers = s.numbers;
  hud.setStrings(strings());
  document.documentElement.lang = s.lang;
  document.title = strings().title;
}

function toMenu(): void {
  setMode('menu');
  world = new World({ seed: 5, starter: 'handCrossbow' });
  view.load(world);
  hud.show(false);
  $('hurt').style.opacity = '0';
  audio.music('menu');
  screens.home();
}

/** Altın ve rekoru yazar. Aynı oyun için yeniden çağrılırsa yalnızca aradaki farkı ekler. */
function bank(): boolean {
  const b = save.best, record = world.time > b.time;
  save.gold += world.gold - banked;
  banked = world.gold;
  b.time = Math.max(b.time, world.time);
  b.kills = Math.max(b.kills, world.kills);
  b.level = Math.max(b.level, world.level);
  if (world.status === 'victory' && !winCounted) { b.wins++; winCounted = true; }
  writeSave(save);
  return record;
}

const screens = new Screens($('screen'), {
  start(weapon) {
    world = new World({ seed: test ? 11 : (Math.random() * 2 ** 32) >>> 0, starter: weapon, meta: save.meta });
    banked = 0;
    winCounted = false;
    view.load(world);
    hud.reset();
    hud.show(true);
    screens.close();
    audio.music('battle');
    setMode('playing');
  },
  resume() { screens.close(); setMode('playing'); },
  abandon() { bank(); toMenu(); },
  menu: toMenu,
  buy(id) {
    const cost = metaCost(id, save.meta[id]);
    if (save.gold < cost || save.meta[id] >= META[id].maxLevel) return;
    save.gold -= cost;
    save.meta[id]++;
    writeSave(save);
    audio.play('gold');
  },
  settings(change) { Object.assign(save.settings, change); writeSave(save); applySettings(); },
  sound(kind) { audio.play(kind); },
}, () => save, strings);

function pause(): void { if (mode !== 'playing') return; setMode('paused'); screens.pause(world); }

/** Bekleyen sandık ya da seviye varsa kart ekranını açar; hepsi bitince oyuna döner */
function resolvePending(): void {
  if (world.pendingChests > 0) {
    setMode('choice');
    audio.play('chest');
    screens.chest(world.openChest(), resolvePending);
  } else if (world.pendingLevels > 0) {
    setMode('choice');
    world.pendingLevels--;
    screens.cards(world, world.rollCards(), (c) => { world.applyChoice(c); resolvePending(); });
  } else { screens.close(); setMode('playing'); }
}

function sound(ev: GameEvent): void {
  switch (ev.t) {
    case 'damage': audio.play(ev.crit ? 'crit' : 'hit', ev.crit ? 0.7 : 0.35); break;
    case 'kill': audio.play('kill', ev.elite ? 1 : 0.5); break;
    case 'fire': audio.play(WEAPON_SFX[ev.weapon], WEAPONS[ev.weapon].group === 'ranged' ? 0.5 : 0.7); break;
    case 'explosion': audio.play('explosion', Math.min(1, ev.r / 7)); break;
    case 'reaction': audio.play(ev.kind === 'shatter' ? 'shatter' : 'explosion', 0.8); break;
    case 'slam': audio.play('explosion', 0.8); break;
    case 'enemyShot': audio.play('enemyShot', 0.5); break;
    case 'hurt': audio.play('hurt'); break;
    case 'dash': audio.play('dash'); break;
    case 'jump': audio.play('jump', 0.6); break;
    case 'pickup': if (ev.kind !== 'chest') audio.play(ev.kind === 'magnet' ? 'chest' : ev.kind, 0.6); break;
    case 'levelUp': audio.play('levelUp'); break;
    case 'elite': audio.play('elite'); break;
    case 'boss': audio.play('bossHorn'); audio.music('boss'); break;
    case 'bossPhase': audio.play('bossHorn', 0.8); break;
    case 'blessing': audio.play('heal'); break;
    case 'victory': audio.music('none'); audio.play('victory'); break;
    case 'defeat': audio.music('none'); audio.play('defeat'); break;
    default: break;
  }
}

function announce(ev: GameEvent): void {
  const s = strings();
  if (ev.t === 'hurt') hud.hit();
  else if (ev.t === 'elite') hud.toast(s.elite);
  else if (ev.t === 'boss') hud.toast(s.bossWarn, '', true);
  else if (ev.t === 'blessing') hud.toast(s.blessing[ev.id][0], s.blessing[ev.id][1]);
}

function readInput(dt: number): PlayerInput {
  const look = input.takeLook(), k = 0.0023 * save.settings.sensitivity, turn = 3 * dt * save.settings.sensitivity;
  view.look(look.dx * k + pad.lookX * turn, look.dy * k + pad.lookY * turn * 0.6);
  const f = view.forward();
  if (botPlays) return botInput(world);
  const m = input.move(), mx = m.x + pad.moveX, my = m.y + pad.moveY;
  const jump = input.takeJump(), dash = input.takeDash();
  return { moveX: f.x * my - f.z * mx, moveZ: f.z * my + f.x * mx, aimX: f.x, aimZ: f.z, jump: jump || pad.jump, dash: dash || pad.dash };
}

function drainEvents(): void {
  for (const ev of world.events) { view.handle(ev, world); sound(ev); announce(ev); }
  world.events.length = 0;
}

let last = performance.now();
let slowT = 0;

/** Oyun kolu: savaşta duraklatır, menülerde düğmeler arasında gezer */
function pollPad(): void {
  pad = padReader.read(navigator.getGamepads?.() ?? []);
  if (!pad.active) return;
  if (mode === 'playing') { if (pad.pause) { pause(); pad = { ...pad, jump: false, dash: false }; } return; }
  if (mode === 'paused' && (pad.pause || pad.back)) screens.press('Escape');
  else screens.pad(pad);
  // Menüde basılan düğme oyuna dönünce zıplama ya da atılma saymasın
  pad = { ...pad, jump: false, dash: false };
}

function advance(dt: number): void {
  pollPad();
  if (mode === 'playing') {
    const cmd = readInput(dt);
    // Büyük kare atlamalarında simülasyon küçük adımlarla ilerler
    const n = Math.max(1, Math.ceil(dt * 55));
    for (let i = 0; i < n; i++) { world.step(dt / n, i === 0 ? cmd : { ...cmd, jump: false, dash: false }); }
    drainEvents();
    hud.update(world, dt);
    if (world.status !== 'playing') { endT = world.status === 'victory' ? 3 : 1.9; newRecord = bank(); setMode('ending'); }
    else if (world.pendingChests > 0 || world.pendingLevels > 0) resolvePending();
  } else if (mode === 'ending') {
    endT -= dt;
    hud.update(world, dt);
    if (endT <= 0) { setMode('over'); hud.show(false); screens.over(world, newRecord); }
  } else if (mode === 'menu') {
    view.yaw += dt * 0.035;
    view.pitch = 0.2;
  }
  // Kart ve duraklatma ekranında dünya donar
  if (mode === 'playing' || mode === 'ending' || mode === 'menu') view.update(world, mode === 'ending' ? dt * 0.55 : dt);
}

function frame(now: number): void {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000;
  last = now;
  if (test) return;
  const dt = Math.min(0.1, Math.max(0.0001, raw));
  advance(dt);
  view.render();
  // Zayıf bilgisayarda 4 saniye takılırsa kalite kendiliğinden düşer
  if (mode === 'playing' && save.settings.quality === 'high' && raw < 0.5) {
    slowT = raw > 0.03 ? slowT + raw : Math.max(0, slowT - raw * 2);
    if (slowT > 4) { slowT = 0; save.settings.quality = 'low'; writeSave(save); applySettings(); hud.toast(strings().lowQuality); }
  }
}

addEventListener('resize', () => view.resize());
addEventListener('pointerdown', () => { audio.unlock(); });
addEventListener('keydown', (e) => { audio.unlock(); if ((e.key === 'Escape' || e.key === 'p' || e.key === 'P') && mode === 'playing') { e.stopImmediatePropagation(); pause(); } }, true);
canvas.addEventListener('click', () => { if (mode === 'playing' && !document.pointerLockElement) lockPointer(); });
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement) pause();
  // Kilit geç gelip kart ekranına denk gelirse imleç kaybolmasın
  else if (mode !== 'playing') document.exitPointerLock();
});
// Oyun ortasında pencere kapanırsa toplanan altın kaybolmasın
addEventListener('pagehide', () => { if (mode === 'playing' || mode === 'choice' || mode === 'paused') bank(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); audio.suspend(); } else audio.resume(); });

applySettings();
toMenu();
requestAnimationFrame(frame);

if (test) {
  Object.assign(window, {
    __kt: {
      get world() { return world; }, get mode() { return mode; }, view, screens, save,
      bot(on: boolean) { botPlays = on; },
      /** Belirtilen süreyi sabit adımla ilerletir ve son kareyi çizer */
      run(seconds: number, step = 1 / 60) { for (let t = 0; t < seconds; t += step) advance(step); view.render(); },
      render() { view.render(); },
    },
  });
}
