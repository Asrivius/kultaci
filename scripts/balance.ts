// Denge ölçümü: botla çok sayıda oyunu paralel oynatır. Kullanım: npm run balance -- <oyun sayısı> [acemi]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { World } from '../src/sim/world.ts';
import { botInput, botResolve } from '../src/sim/bot.ts';
import { STARTER_WEAPONS } from '../src/data/weapons.ts';
import type { WeaponId } from '../src/data/weapons.ts';

interface Result { i: number; line: string; win: boolean; time: number; bossTime: number; dps: [WeaponId, number][] }

/** Acemi: saniyede üç kez karar verir, dash atmaz, kartı rastgele seçer */
const novice = isMainThread ? process.argv[3] === 'acemi' : (workerData as { novice: boolean }).novice;

function play(i: number): Result {
  const w = new World({ seed: 1000 + i, starter: STARTER_WEAPONS[i % 3]! });
  const levels: number[] = [];
  const held = new Map<WeaponId, number>();
  let bossAt = 0, peak = 0;
  let cmd = botInput(w);
  for (let n = 0; w.status === 'playing' && w.time < 900; n++) {
    if (!novice) cmd = botInput(w);
    else if (n % 20 === 0) cmd = { ...botInput(w), dash: false };
    w.step(1 / 60, cmd);
    w.events.length = 0;
    botResolve(w, novice);
    for (const s of w.weapons) if (!held.has(s.id)) held.set(s.id, w.time);
    if (w.time >= levels.length * 120 + 120) levels.push(w.level);
    if (w.bossSpawned && !bossAt) bossAt = w.time;
    peak = Math.max(peak, w.bullets.length);
  }
  const bossTime = bossAt ? w.time - bossAt : 0;
  const line = `${w.status.padEnd(8)} t=${w.time.toFixed(0).padStart(3)} sv=${String(w.level).padStart(2)} [${levels.join(',')}] leş=${w.kills} altın=${w.gold} boss=${bossAt ? bossTime.toFixed(0) + 's' : '-'} mermi≤${peak}  ${w.weapons.map((s) => s.id + s.level).join(' ')}`;
  return { i, line, win: w.status === 'victory', time: w.time, bossTime, dps: w.weapons.map((s) => [s.id, s.total / Math.max(30, w.time - held.get(s.id)!)]) };
}

if (!isMainThread) {
  for (const i of (workerData as { jobs: number[] }).jobs) parentPort!.postMessage(play(i));
} else {
  const runs = Number(process.argv[2] ?? 24);
  const workers = Math.min(runs, Math.max(1, Math.floor(availableParallelism() / 2)));
  const results: Result[] = [];
  await Promise.all(Array.from({ length: workers }, (_, k) => new Promise<void>((resolve, reject) => {
    const jobs = Array.from({ length: runs }, (__, i) => i).filter((i) => i % workers === k);
    new Worker(new URL(import.meta.url), { workerData: { jobs, novice } })
      .on('message', (r: Result) => results.push(r)).on('error', reject).on('exit', () => resolve());
  })));
  results.sort((a, b) => a.i - b.i);
  for (const r of results) console.log(r.line);
  const share = new Map<WeaponId, number[]>();
  for (const r of results) for (const [id, dps] of r.dps) share.set(id, [...(share.get(id) ?? []), dps]);
  const avg = (l: number[]): number => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
  const wins = results.filter((r) => r.win);
  console.log(`\nKazanma: ${wins.length}/${runs}  ortalama süre: ${avg(results.map((r) => r.time)).toFixed(0)}s  süreler: ${results.map((r) => Math.round(r.time)).sort((a, b) => a - b).join(' ')}  boss süresi: ${avg(wins.map((r) => r.bossTime)).toFixed(0)}s\nSilah başına ortalama DPS:`);
  for (const [id, l] of [...share].sort((a, b) => avg(b[1]) - avg(a[1]))) console.log(`  ${id.padEnd(15)} ${avg(l).toFixed(0).padStart(5)}  (${l.length} oyun)`);
}
