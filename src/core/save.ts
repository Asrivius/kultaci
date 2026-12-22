import { META, META_IDS, emptyMeta } from '../data/stats.ts';
import type { MetaLevels } from '../data/stats.ts';
import type { Lang } from '../i18n/strings.ts';

export interface Settings {
  lang: Lang; master: number; music: number; sfx: number; sensitivity: number;
  quality: 'high' | 'low'; shake: boolean; numbers: boolean;
}
export interface SaveData {
  gold: number;
  meta: MetaLevels;
  best: { time: number; kills: number; level: number; wins: number };
  settings: Settings;
}

const KEY = 'kultaci-save-v1';

export const defaultSave = (): SaveData => ({
  gold: 0, meta: emptyMeta(), best: { time: 0, kills: 0, level: 0, wins: 0 },
  settings: { lang: 'tr', master: 0.7, music: 0.5, sfx: 0.8, sensitivity: 1, quality: 'high', shake: true, numbers: true },
});

const num = (v: unknown, fallback: number, min: number, max: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
const obj = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {});

/** Bozuk ya da eski kayıt oyunu açılmaz hale getirmesin: her alan tek tek denetlenir. */
export function parseSave(text: string | null): SaveData {
  const d = defaultSave();
  let raw: Record<string, unknown>;
  try { raw = obj(JSON.parse(text ?? '{}')); } catch { return d; }
  d.gold = Math.floor(num(raw['gold'], 0, 0, 1e9));
  const meta = obj(raw['meta']), best = obj(raw['best']), s = obj(raw['settings']);
  for (const id of META_IDS) d.meta[id] = Math.floor(num(meta[id], 0, 0, META[id].maxLevel));
  for (const k of ['time', 'kills', 'level', 'wins'] as const) d.best[k] = num(best[k], 0, 0, 1e9);
  for (const k of ['master', 'music', 'sfx'] as const) d.settings[k] = num(s[k], d.settings[k], 0, 1);
  d.settings.sensitivity = num(s['sensitivity'], 1, 0.2, 3);
  if (s['lang'] === 'en') d.settings.lang = 'en';
  if (s['quality'] === 'low') d.settings.quality = 'low';
  if (s['shake'] === false) d.settings.shake = false;
  if (s['numbers'] === false) d.settings.numbers = false;
  return d;
}

export function loadSave(): SaveData { try { return parseSave(localStorage.getItem(KEY)); } catch { return defaultSave(); } }
export function writeSave(data: SaveData): void { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* gizli pencerede kayıt kapalı olabilir */ } }
