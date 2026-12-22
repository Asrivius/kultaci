// Bütün oyunu tek bir HTML dosyasına paketler: çift tıklayınca internetsiz açılır.
import { build } from 'esbuild';
import { mkdir, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const out = await build({
  absWorkingDir: (await import('node:url')).fileURLToPath(root),
  entryPoints: ['src/main.ts'], bundle: true, minify: true, format: 'iife', target: 'es2022', charset: 'utf8',
  outdir: 'out', write: false, legalComments: 'inline',
});
const text = (ext) => out.outputFiles.find((f) => f.path.endsWith(ext)).text;
const js = text('.js').replaceAll('</script', '<\\/script');
const html = `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kül Tacı</title>
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M8 50V20l13 13L32 10l11 23 13-13v30z" fill="#e8b25a"/><path d="M8 50h48v6H8z" fill="#ff7a2f"/></svg>')}">
<style>${text('.css')}</style></head>
<body><canvas id="game"></canvas><canvas id="overlay"></canvas><div id="vignette"></div><div id="hurt"></div><div id="hud" hidden></div><main id="screen" hidden></main>
<script>${js}</script></body></html>`;
await mkdir(new URL('oyun/', root), { recursive: true });
await writeFile(new URL('oyun/KulTaci.html', root), html);
console.log(`oyun/KulTaci.html hazır (${(html.length / 1024).toFixed(0)} KB)`);
