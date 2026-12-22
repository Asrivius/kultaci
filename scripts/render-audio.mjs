// Oyunun sentez seslerini dinlenebilir WAV dosyalarına kaydeder.
// Kullanım: node scripts/render-audio.mjs [çıktı klasörü=shots/ses] [ses kaynağı=src/core/audio.ts] [yalnız kayıt adı, ör. efektler]
// efektler.json: her efektin kayıttaki gerçek başlangıcı (saniye)
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = resolve(root, process.argv[2] ?? 'shots/ses'), source = resolve(root, process.argv[3] ?? 'src/core/audio.ts'), only = process.argv[4];
await mkdir(out, { recursive: true });
const js = (await build({ absWorkingDir: root, entryPoints: [source], bundle: true, format: 'iife', globalName: 'A', write: false })).outputFiles[0].text;
const SFX = ['shoot', 'arrow', 'throw', 'fire', 'explosion', 'ice', 'shatter', 'lightning', 'poison', 'vortex', 'swing', 'hit', 'crit', 'kill', 'hurt', 'dash', 'jump', 'xp', 'gold', 'heal', 'levelUp', 'select', 'hover', 'chest', 'elite', 'bossHorn', 'enemyShot', 'victory', 'defeat'];
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] });

async function record(name, seconds, script) {
  const page = await browser.newPage();
  await page.addInitScript(() => {
    // Hoparlöre giden her şey aynı anda kaydediciye de gider
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (target, ...rest) {
      if (target === this.context.destination && !this.isTap) {
        const tap = this.context.createScriptProcessor(4096, 2, 2);
        tap.isTap = true;
        window.pcm = []; window.rate = this.context.sampleRate;
        tap.onaudioprocess = (e) => window.pcm.push([e.inputBuffer.getChannelData(0).slice(), e.inputBuffer.getChannelData(1).slice()]);
        connect.call(this, tap);
        connect.call(tap, target);
      }
      return connect.call(this, target, ...rest);
    };
  });
  await page.goto('about:blank');
  await page.evaluate(js + ';window.A=A;');
  const base64 = await page.evaluate(async ({ seconds, script, SFX }) => {
    const g = new window.A.GameAudio();
    g.setVolumes(0.9, 0.8, 0.9);
    g.unlock();
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    if (script === 'sfx') { window.starts = {}; await wait(300); for (const id of SFX) { window.starts[id] = window.pcm.length * 4096 / window.rate; g.play(id); await wait(1500); } }
    else if (script === 'mix') {
      g.music('battle');
      const end = performance.now() + seconds * 1000;
      while (performance.now() < end) { const pool = ['hit', 'hit', 'hit', 'shoot', 'arrow', 'kill', 'kill', 'xp', 'xp', 'fire', 'explosion', 'enemyShot']; g.play(pool[Math.floor(Math.random() * pool.length)], 0.5); await wait(45); }
    } else { g.music(script); await wait(seconds * 1000); }
    const n = window.pcm.length * 4096, out = new DataView(new ArrayBuffer(44 + n * 4));
    const text = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
    text(0, 'RIFF'); out.setUint32(4, 36 + n * 4, true); text(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true);
    out.setUint32(24, window.rate, true); out.setUint32(28, window.rate * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true); text(36, 'data'); out.setUint32(40, n * 4, true);
    let o = 44, peak = 0, sum = 0;
    for (const [l, r] of window.pcm) for (let i = 0; i < 4096; i++) for (const c of [l[i], r[i]]) { peak = Math.max(peak, Math.abs(c)); sum += c * c; out.setInt16(o, Math.max(-1, Math.min(1, c)) * 32767, true); o += 2; }
    window.stats = `tepe ${peak.toFixed(2)}, ortalama ${Math.sqrt(sum / (n * 2)).toFixed(3)}, ${(n / window.rate).toFixed(1)} sn`;
    const b = new Uint8Array(out.buffer); let s = '';
    for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
    return btoa(s);
  }, { seconds, script, SFX });
  await writeFile(`${out}/${name}.wav`, Buffer.from(base64, 'base64'));
  if (script === 'sfx') await writeFile(`${out}/${name}.json`, JSON.stringify(await page.evaluate(() => window.starts)));
  console.log(name, await page.evaluate(() => window.stats));
  await page.close();
}
// Kayıt gerçek zamanlıdır; sayfalar paralel çalışır
const all = [['efektler', 0, 'sfx'], ['muzik-menu', 24, 'menu'], ['muzik-savas', 24, 'battle'], ['muzik-boss', 24, 'boss'], ['savas-karisik', 15, 'mix']];
await Promise.all(all.filter(([name]) => !only || name === only).map((job) => record(...job)));
await browser.close();
console.log('Efekt sırası (1,5 saniyede bir):', SFX.join(', '));
