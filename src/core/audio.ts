// WebAudio ile tamamen kodla üretilen ses efektleri ve müzik.
// Hiçbir genel metot istisna fırlatmaz: ses yoksa oyun sessizce devam eder.

export type SfxId =
  | 'shoot' | 'arrow' | 'throw' | 'fire' | 'explosion' | 'ice' | 'shatter' | 'lightning' | 'poison' | 'vortex'
  | 'swing' | 'hit' | 'crit' | 'kill' | 'hurt' | 'dash' | 'jump' | 'xp' | 'gold' | 'heal' | 'levelUp'
  | 'select' | 'hover' | 'chest' | 'elite' | 'bossHorn' | 'enemyShot' | 'victory' | 'defeat';
export type MusicId = 'menu' | 'battle' | 'boss' | 'none';

/** İki çalma arasındaki en kısa süre (ms) */
const MIN_GAP: Record<SfxId, number> = {
  shoot: 60, arrow: 55, throw: 70, fire: 90, explosion: 110, ice: 90, shatter: 80, lightning: 90, poison: 160, vortex: 350,
  swing: 90, hit: 75, crit: 70, kill: 70, hurt: 150, dash: 100, jump: 120, xp: 40, gold: 60, heal: 150, levelUp: 400,
  select: 50, hover: 40, chest: 300, elite: 500, bossHorn: 1500, enemyShot: 90, victory: 2000, defeat: 2000,
};

const MAX_VOICES = 28;
/** Sıradan efektlerin sınırı; kalan yer önemli seslere ayrılır */
const COMMON_VOICES = 22;
const PRIORITY: ReadonlySet<SfxId> = new Set<SfxId>(['hurt', 'levelUp', 'select', 'chest', 'elite', 'bossHorn', 'victory', 'defeat']);
/** Ezgisel seslerde rastgele perde değişimi yapılmaz */
const TUNED: ReadonlySet<SfxId> = new Set<SfxId>(['levelUp', 'bossHorn', 'victory', 'defeat', 'heal', 'xp']);

const XP_RESET_MS = 500;
const XP_MAX_STEP = 16;
const LOOKAHEAD = 0.25;
const TICK_MS = 50;

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
const midi = (n: number): number => 440 * 2 ** ((n - 69) / 12);
const rand = (min: number, max: number): number => min + Math.random() * (max - min);

interface Env {
  /** Başlangıç zamanı (AudioContext saniyesi) */
  at: number;
  dur: number;
  gain: number;
  attack?: number;
  filter?: BiquadFilterType;
  cutoff?: number;
  cutoffEnd?: number;
  q?: number;
}
interface ToneOpts extends Env {
  type?: OscillatorType;
  freq: number;
  freqEnd?: number;
  detune?: number;
}

/** Bir sesi oluşturan düğümler; hepsi bitince bağlantılar sökülür */
class Voice {
  private pending = 0;
  private readonly ctx: AudioContext;
  private readonly noiseBuffer: AudioBuffer;
  private readonly out: AudioNode;
  private readonly onEnd: (() => void) | undefined;

  constructor(ctx: AudioContext, noiseBuffer: AudioBuffer, out: AudioNode, onEnd?: () => void) {
    this.ctx = ctx;
    this.noiseBuffer = noiseBuffer;
    this.out = out;
    this.onEnd = onEnd;
  }

  tone(o: ToneOpts): void {
    const osc = this.ctx.createOscillator();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(o.freq, o.at);
    if (o.freqEnd !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.freqEnd), o.at + o.dur);
    if (o.detune) osc.detune.setValueAtTime(o.detune, o.at);
    this.run(osc, o, 0);
  }

  noise(o: Env): void {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    this.run(src, o, Math.random() * this.noiseBuffer.duration);
  }

  private run(src: OscillatorNode | AudioBufferSourceNode, o: Env, offset: number): void {
    const ctx = this.ctx;
    const amp = ctx.createGain();
    const attack = Math.min(o.attack ?? 0.004, o.dur * 0.8);
    const peak = Math.max(0.0002, o.gain);
    amp.gain.setValueAtTime(0.0001, o.at);
    amp.gain.linearRampToValueAtTime(peak, o.at + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, o.at + o.dur);
    const chain: AudioNode[] = [src];
    if (o.filter) {
      const flt = ctx.createBiquadFilter();
      flt.type = o.filter;
      flt.frequency.setValueAtTime(o.cutoff ?? 1000, o.at);
      if (o.cutoffEnd !== undefined) flt.frequency.exponentialRampToValueAtTime(o.cutoffEnd, o.at + o.dur);
      flt.Q.value = o.q ?? 0.8;
      chain.push(flt);
    }
    chain.push(amp);
    for (let i = 1; i < chain.length; i++) chain[i - 1]!.connect(chain[i]!);
    amp.connect(this.out);
    this.pending++;
    src.onended = () => {
      src.onended = null;
      for (const node of chain) node.disconnect();
      if (--this.pending === 0) this.onEnd?.();
    };
    if ('buffer' in src) src.start(o.at, offset);
    else src.start(o.at);
    src.stop(o.at + o.dur + 0.03);
  }
}

/** p: perde çarpanı, t: başlangıç zamanı, step: xp dizisindeki basamak */
type Recipe = (v: Voice, t: number, p: number, step: number) => void;

/** Art arda notalar */
const notes = (v: Voice, t: number, list: readonly number[], gap: number, dur: number, gain: number, type: OscillatorType, p = 1): void => {
  list.forEach((n, i) => v.tone({ at: t + i * gap, dur, gain, type, freq: midi(n) * p, attack: 0.012 }));
};

const SFX: Record<SfxId, Recipe> = {
  shoot: (v, t, p) => {
    v.tone({ at: t, dur: 0.16, gain: 0.15, type: 'triangle', freq: 260 * p, freqEnd: 130 * p });
    v.tone({ at: t, dur: 0.05, gain: 0.1, type: 'square', freq: 95 * p, filter: 'lowpass', cutoff: 600 });
    v.noise({ at: t, dur: 0.07, gain: 0.1, filter: 'bandpass', cutoff: 1800 * p, q: 1.2 });
  },
  arrow: (v, t, p) => {
    v.noise({ at: t, dur: 0.11, gain: 0.16, filter: 'highpass', cutoff: 3200 * p, cutoffEnd: 1500 });
    v.tone({ at: t, dur: 0.07, gain: 0.14, type: 'triangle', freq: 240 * p, freqEnd: 90 });
  },
  throw: (v, t, p) => {
    v.noise({ at: t, dur: 0.14, gain: 0.2, attack: 0.04, filter: 'bandpass', cutoff: 1100 * p, cutoffEnd: 3200 * p, q: 3 });
  },
  fire: (v, t, p) => {
    v.noise({ at: t, dur: 0.38, gain: 0.24, attack: 0.05, filter: 'lowpass', cutoff: 1400 * p, cutoffEnd: 320 });
    v.tone({ at: t, dur: 0.28, gain: 0.08, type: 'sawtooth', freq: 150 * p, freqEnd: 70, filter: 'lowpass', cutoff: 500 });
  },
  explosion: (v, t, p) => {
    v.noise({ at: t, dur: 0.75, gain: 0.4, filter: 'lowpass', cutoff: 1700 * p, cutoffEnd: 90 });
    v.tone({ at: t, dur: 0.6, gain: 0.45, freq: 115 * p, freqEnd: 32 });
    v.noise({ at: t, dur: 0.08, gain: 0.1, filter: 'highpass', cutoff: 1600 });
  },
  ice: (v, t, p) => {
    for (let i = 0; i < 4; i++) v.tone({ at: t + i * 0.035, dur: 0.22, gain: 0.055, freq: (1050 + i * 310 + rand(-50, 50)) * p });
    v.noise({ at: t, dur: 0.3, gain: 0.08, attack: 0.03, filter: 'bandpass', cutoff: 2600, q: 0.7 });
  },
  shatter: (v, t, p) => {
    v.noise({ at: t, dur: 0.22, gain: 0.24, filter: 'bandpass', cutoff: 2300 * p, q: 0.7 });
    for (let i = 0; i < 4; i++) v.tone({ at: t + rand(0, 0.08), dur: 0.09, gain: 0.06, type: 'triangle', freq: rand(1200, 2600) * p });
  },
  lightning: (v, t, p) => {
    v.noise({ at: t, dur: 0.09, gain: 0.34, filter: 'highpass', cutoff: 2400 * p });
    v.noise({ at: t + 0.05, dur: 0.24, gain: 0.2, filter: 'bandpass', cutoff: 3600 * p, cutoffEnd: 500, q: 1.5 });
    v.tone({ at: t, dur: 0.2, gain: 0.1, type: 'square', freq: 120 * p, freqEnd: 45, filter: 'lowpass', cutoff: 900 });
  },
  poison: (v, t, p) => {
    for (let i = 0; i < 4; i++) {
      const f = rand(110, 200) * p;
      v.tone({ at: t + i * 0.06 + rand(0, 0.02), dur: 0.09, gain: 0.12, freq: f, freqEnd: f * 1.3 });
    }
    v.noise({ at: t, dur: 0.38, gain: 0.16, attack: 0.08, filter: 'bandpass', cutoff: 1500, cutoffEnd: 500, q: 1.2 });
  },
  vortex: (v, t, p) => {
    v.tone({ at: t, dur: 0.75, gain: 0.14, attack: 0.3, type: 'sawtooth', freq: 55 * p, freqEnd: 130 * p, filter: 'lowpass', cutoff: 250, cutoffEnd: 900 });
    v.tone({ at: t, dur: 0.75, gain: 0.18, attack: 0.2, freq: 220 * p, freqEnd: 48 });
    v.noise({ at: t, dur: 0.75, gain: 0.14, attack: 0.4, filter: 'bandpass', cutoff: 1600, cutoffEnd: 200, q: 4 });
  },
  swing: (v, t, p) => {
    v.noise({ at: t, dur: 0.2, gain: 0.26, attack: 0.07, filter: 'bandpass', cutoff: 420 * p, cutoffEnd: 1900 * p, q: 2.5 });
  },
  hit: (v, t, p) => {
    v.noise({ at: t, dur: 0.06, gain: 0.17, filter: 'lowpass', cutoff: 1700 * p });
    v.tone({ at: t, dur: 0.06, gain: 0.09, type: 'square', freq: 170 * p, freqEnd: 70, filter: 'lowpass', cutoff: 800 });
  },
  crit: (v, t, p) => {
    v.noise({ at: t, dur: 0.08, gain: 0.24, filter: 'lowpass', cutoff: 2600 * p });
    v.tone({ at: t, dur: 0.18, gain: 0.08, type: 'triangle', freq: 740 * p });
    v.tone({ at: t, dur: 0.12, gain: 0.04, type: 'triangle', freq: 1110 * p });
    v.tone({ at: t, dur: 0.09, gain: 0.14, freq: 190 * p, freqEnd: 60 });
  },
  kill: (v, t, p) => {
    v.noise({ at: t, dur: 0.14, gain: 0.17, filter: 'lowpass', cutoff: 900 * p, cutoffEnd: 200 });
    v.tone({ at: t, dur: 0.12, gain: 0.16, freq: 160 * p, freqEnd: 45 });
  },
  hurt: (v, t, p) => {
    // Zırha inen tok darbe
    v.tone({ at: t, dur: 0.26, gain: 0.42, freq: 150 * p, freqEnd: 48 });
    v.noise({ at: t, dur: 0.16, gain: 0.34, filter: 'lowpass', cutoff: 900, cutoffEnd: 220 });
    v.noise({ at: t + 0.01, dur: 0.1, gain: 0.08, filter: 'bandpass', cutoff: 1900, q: 3 });
  },
  dash: (v, t, p) => {
    v.noise({ at: t, dur: 0.24, gain: 0.45, attack: 0.05, filter: 'bandpass', cutoff: 380 * p, cutoffEnd: 2800 * p, q: 1.6 });
  },
  jump: (v, t, p) => {
    // Pelerin hışırtısı
    v.noise({ at: t, dur: 0.2, gain: 0.24, attack: 0.05, filter: 'bandpass', cutoff: 500 * p, cutoffEnd: 1300 * p, q: 1 });
    v.tone({ at: t, dur: 0.07, gain: 0.12, freq: 110 * p, freqEnd: 60 });
  },
  xp: (v, t, _p, step) => {
    const f = midi(81 + step * 0.75);
    v.tone({ at: t, dur: 0.11, gain: 0.08, freq: f });
    v.tone({ at: t + 0.018, dur: 0.08, gain: 0.035, freq: f * 2 });
  },
  gold: (v, t, p) => {
    for (const [off, f] of [[0, 880], [0.055, 1175]] as const) {
      v.tone({ at: t + off, dur: 0.12, gain: 0.07, type: 'triangle', freq: f * p });
      v.noise({ at: t + off, dur: 0.05, gain: 0.09, filter: 'bandpass', cutoff: 2600 * p, q: 6 });
    }
  },
  heal: (v, t) => notes(v, t, [74, 78, 81], 0.08, 0.35, 0.09, 'sine'),
  levelUp: (v, t) => {
    notes(v, t, [62, 69, 74, 77, 81], 0.075, 0.5, 0.11, 'triangle');
    notes(v, t + 0.38, [62, 69, 78], 0, 0.8, 0.07, 'triangle');
    v.noise({ at: t + 0.3, dur: 0.7, gain: 0.04, attack: 0.25, filter: 'highpass', cutoff: 6000 });
  },
  select: (v, t, p) => {
    v.tone({ at: t, dur: 0.1, gain: 0.12, type: 'triangle', freq: 440 * p, freqEnd: 660 * p });
    v.noise({ at: t, dur: 0.03, gain: 0.08, filter: 'bandpass', cutoff: 2500 });
  },
  hover: (v, t, p) => {
    v.tone({ at: t, dur: 0.07, gain: 0.09, type: 'triangle', freq: 520 * p });
  },
  chest: (v, t, p) => {
    // Menteşe gıcırtısı, tahta kapak ve ardından kısa bir sikke şıkırtısı
    v.tone({ at: t, dur: 0.35, gain: 0.3, attack: 0.08, type: 'sawtooth', freq: 85 * p, freqEnd: 150 * p, filter: 'bandpass', cutoff: 900, q: 5 });
    v.noise({ at: t + 0.28, dur: 0.14, gain: 0.2, filter: 'lowpass', cutoff: 600 });
    v.tone({ at: t + 0.28, dur: 0.16, gain: 0.3, freq: 130 * p, freqEnd: 60 });
    for (let i = 0; i < 5; i++) v.noise({ at: t + 0.42 + i * 0.05 + rand(0, 0.02), dur: 0.06, gain: 0.1, filter: 'bandpass', cutoff: rand(2200, 3400) * p, q: 9 });
  },
  elite: (v, t, p) => {
    for (const d of [-18, 14]) {
      v.tone({ at: t, dur: 0.9, gain: 0.14, attack: 0.15, type: 'sawtooth', freq: 82 * p, freqEnd: 55, detune: d, filter: 'lowpass', cutoff: 550, q: 4 });
    }
    v.noise({ at: t, dur: 0.8, gain: 0.14, attack: 0.2, filter: 'bandpass', cutoff: 320, q: 2 });
  },
  bossHorn: (v, t) => {
    for (const [off, dur] of [[0, 0.7], [0.82, 1.6]] as const) {
      for (const [n, d] of [[38, -9], [38, 9], [45, 0], [50, -5]] as const) {
        v.tone({ at: t + off, dur, gain: 0.1, attack: 0.14, type: 'sawtooth', freq: midi(n), detune: d, filter: 'lowpass', cutoff: 280, cutoffEnd: 1100, q: 2 });
      }
    }
  },
  enemyShot: (v, t, p) => {
    // Yay kirişi ve kısa rüzgâr
    v.tone({ at: t, dur: 0.12, gain: 0.1, type: 'triangle', freq: 185 * p, freqEnd: 120 * p });
    v.noise({ at: t, dur: 0.18, gain: 0.14, attack: 0.04, filter: 'bandpass', cutoff: 1500 * p, cutoffEnd: 600, q: 2 });
  },
  victory: (v, t) => {
    notes(v, t, [62, 66, 69], 0.16, 0.4, 0.12, 'triangle');
    for (const n of [50, 62, 66, 69, 74]) {
      v.tone({ at: t + 0.5, dur: 1.9, gain: 0.07, attack: 0.08, type: 'sawtooth', freq: midi(n), filter: 'lowpass', cutoff: 1500 });
    }
    v.tone({ at: t + 0.5, dur: 0.5, gain: 0.35, freq: 90, freqEnd: 45 });
  },
  defeat: (v, t) => {
    notes(v, t, [62, 60, 58, 57], 0.42, 0.7, 0.11, 'triangle');
    for (const n of [38, 45, 50]) {
      v.tone({ at: t + 1.2, dur: 2.2, gain: 0.09, attack: 0.4, type: 'sawtooth', freq: midi(n), filter: 'lowpass', cutoff: 600, cutoffEnd: 180 });
    }
  },
};

// --- Müzik ---

type Track = Exclude<MusicId, 'none'>;

interface Song {
  bpm: number;
  /** Ölçü başına akor: kök (MIDI) ve üçlüsü minör mü */
  chords: readonly (readonly [root: number, minor: boolean])[];
}

const Dm = [38, true] as const, C = [36, false] as const, Bb = [34, false] as const;
const Am = [33, true] as const, Eb = [39, false] as const, Gm = [31, true] as const;

const SONGS: Record<Track, Song> = {
  menu: { bpm: 64, chords: [Dm, Dm, C, Dm, Bb, Gm, Am, Dm] },
  battle: { bpm: 104, chords: [Dm, Dm, C, Dm, Bb, C, Am, Dm] },
  boss: { bpm: 136, chords: [Dm, Dm, Eb, Dm, Gm, Eb, C, Dm] },
};

/** Bir 16'lık adımın seslerini zamanlar */
function scheduleStep(v: Voice, track: Track, step: number, t: number): void {
  const song = SONGS[track];
  const sec = 60 / song.bpm / 4;
  const bar = Math.floor(step / 16);
  const beat = step % 16;
  const [root, minor] = song.chords[bar % song.chords.length]!;
  const third = minor ? 3 : 4;

  if (beat === 0) {
    // Alçak drone: sabit re ile akorun kökü
    const len = sec * 18;
    v.tone({ at: t, dur: len, gain: 0.16, attack: sec * 3, freq: midi(root) });
    v.tone({ at: t, dur: len, gain: 0.05, attack: sec * 4, type: 'sawtooth', freq: midi(38), detune: -6, filter: 'lowpass', cutoff: 220 });
    // Uzak koro: iki hafif akortsuz ses, "a" formantı
    for (const n of [root + 24, root + 24 + third, root + 31]) {
      for (const d of [-8, 9]) {
        v.tone({
          at: t, dur: len, gain: track === 'menu' ? 0.075 : 0.05, attack: sec * 7, type: 'sawtooth',
          freq: midi(n), detune: d + rand(-3, 3), filter: 'bandpass', cutoff: 620, cutoffEnd: 850, q: 1.6,
        });
      }
    }
  }

  const drum = (gain: number, pitch = 92): void => {
    v.tone({ at: t, dur: 0.38, gain, freq: pitch, freqEnd: pitch * 0.45 });
    v.noise({ at: t, dur: 0.16, gain: gain * 0.55, filter: 'lowpass', cutoff: 420 });
  };
  const bow = (note: number, gain: number, len: number, cutoff: number): void => {
    for (const d of [-7, 7]) {
      v.tone({ at: t, dur: len, gain, attack: 0.02, type: 'sawtooth', freq: midi(note), detune: d, filter: 'lowpass', cutoff, q: 1.2 });
    }
  };

  if (track === 'menu') {
    // Seyrek, telli çalgı benzeri tekil notalar
    if ((beat === 4 || beat === 10) && Math.random() < 0.6) {
      const pool = [0, third, 7, 12, 14];
      const n = root + 36 + pool[Math.floor(Math.random() * pool.length)]!;
      v.tone({ at: t, dur: 1.6, gain: 0.07, type: 'triangle', freq: midi(n) });
      v.tone({ at: t, dur: 0.5, gain: 0.02, freq: midi(n + 12) });
    }
    if (beat === 0 && bar % 4 === 0) drum(0.22, 70);
    return;
  }

  if (track === 'battle') {
    if (beat === 0) drum(0.55, 84);
    else if (beat === 6 || beat === 8) drum(0.34, 92);
    else if (beat === 12) drum(0.42, 110);
    else if (bar % 4 === 3 && beat >= 13) drum(0.22 + (beat - 13) * 0.06, 130);
    if (step % 2 === 0) {
      const line = [0, 0, 7, 0, third, 0, 7, 5];
      bow(root + 12 + line[beat / 2]!, beat % 4 === 0 ? 0.075 : 0.05, sec * 1.7, 1300);
    }
    return;
  }

  // Boss: daha sık davul, 16'lık yaylılar ve bakır vurguları
  if (beat === 0 || beat === 8) drum(0.62, 86);
  else if (beat === 3 || beat === 6 || beat === 11) drum(0.34, 102);
  else if (beat === 12 || beat === 14) drum(0.4, 125);
  else if (bar % 2 === 1 && beat > 12) drum(0.24, 140);
  if (beat % 2 === 1) v.noise({ at: t, dur: 0.05, gain: 0.05, filter: 'highpass', cutoff: 4500 });
  const line = [0, 0, 12, 0, 1, 0, 12, 0, 0, 0, 12, 0, third, 1, 7, 1];
  bow(root + 12 + line[beat]!, beat % 4 === 0 ? 0.08 : 0.052, sec * 0.95, 2100);
  if (beat === 0 && bar % 2 === 0) {
    for (const n of [root + 12, root + 19, root + 24]) bow(n, 0.055, sec * 7, 900);
  }
}

export class GameAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private volumes = { master: 0.8, music: 0.6, sfx: 0.8 };
  private paused = false;
  private voices = 0;
  private lastPlayed = new Map<SfxId, number>();
  private xpStep = 0;
  private xpLast = -Infinity;
  private track: MusicId = 'none';
  private trackGain: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;
  private nextTime = 0;

  unlock(): void {
    try {
      if (!this.ctx) this.build();
      if (this.ctx && !this.paused && this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
      if (this.ctx && !this.trackGain) this.startTrack();
    } catch {
      // Ses açılamadıysa oyun sessiz devam eder
    }
  }

  setVolumes(master: number, music: number, sfx: number): void {
    this.volumes = { master: clamp01(master), music: clamp01(music), sfx: clamp01(sfx) };
    try {
      this.applyVolumes();
    } catch {
      // yok say
    }
  }

  play(id: SfxId, intensity = 1): void {
    try {
      const ctx = this.ctx;
      if (!ctx || !this.noiseBuffer || !this.sfxGain || this.paused) return;
      const now = ctx.currentTime;
      const ms = now * 1000;
      if (id === 'xp') {
        // Seri, susturulan çağrılarla da sürer
        this.xpStep = ms - this.xpLast > XP_RESET_MS ? 0 : Math.min(this.xpStep + 1, XP_MAX_STEP);
        this.xpLast = ms;
      }
      // Bağlam çalışmıyorken zamanlanan sesler birikip sonradan patlar
      if (ctx.state !== 'running') return;
      const level = clamp01(intensity);
      if (level === 0) return;
      if (ms - (this.lastPlayed.get(id) ?? -Infinity) < MIN_GAP[id]) return;
      if (this.voices >= (PRIORITY.has(id) ? MAX_VOICES : COMMON_VOICES)) return;
      this.lastPlayed.set(id, ms);

      const out = ctx.createGain();
      // Kalabalıkta sıradan efektler kısılır: müzik ve önemli sesler ezilmesin, kulak yorulmasın
      const crowd = PRIORITY.has(id) ? 1 : 1 / (1 + this.voices * 0.07);
      out.gain.value = (0.2 + 0.8 * level) * crowd;
      out.connect(this.sfxGain);
      const voice = new Voice(ctx, this.noiseBuffer, out, () => {
        out.disconnect();
        this.voices--;
      });
      this.voices++;
      SFX[id](voice, now + 0.005, TUNED.has(id) ? 1 : rand(0.94, 1.06), this.xpStep);
    } catch {
      // yok say
    }
  }

  music(id: MusicId): void {
    if (id === this.track) return;
    this.track = id;
    try {
      this.startTrack();
    } catch {
      // yok say
    }
  }

  suspend(): void {
    this.paused = true;
    try {
      void this.ctx?.suspend().catch(() => {});
    } catch {
      // yok say
    }
  }

  resume(): void {
    this.paused = false;
    try {
      void this.ctx?.resume().catch(() => {});
    } catch {
      // yok say
    }
  }

  private build(): void {
    const Ctor = globalThis.AudioContext
      ?? (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();

    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 18;
    comp.ratio.value = 6;
    comp.attack.value = 0.004;
    comp.release.value = 0.22;
    const master = ctx.createGain();
    comp.connect(master);
    master.connect(ctx.destination);
    const music = ctx.createGain();
    const sfx = ctx.createGain();
    music.connect(comp);
    sfx.connect(comp);

    this.ctx = ctx;
    this.noiseBuffer = noise;
    this.masterGain = master;
    this.musicGain = music;
    this.sfxGain = sfx;
    this.applyVolumes();
    if (this.paused) void ctx.suspend().catch(() => {});
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.masterGain?.gain.setTargetAtTime(this.volumes.master, t, 0.03);
    this.musicGain?.gain.setTargetAtTime(this.volumes.music * 0.65, t, 0.03);
    this.sfxGain?.gain.setTargetAtTime(this.volumes.sfx, t, 0.03);
  }

  /** Eski parçayı söndürür, istenen parçayı yumuşak girişle başlatır */
  private startTrack(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    const t = ctx.currentTime;
    const old = this.trackGain;
    if (old) {
      old.gain.cancelScheduledValues(t);
      old.gain.setValueAtTime(old.gain.value, t);
      old.gain.linearRampToValueAtTime(0, t + 1.5);
      setTimeout(() => old.disconnect(), 2000);
      this.trackGain = null;
    }
    if (this.track === 'none') {
      if (this.timer !== null) clearInterval(this.timer);
      this.timer = null;
      return;
    }
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(1, t + 1.5);
    gain.connect(this.musicGain);
    this.trackGain = gain;
    this.step = 0;
    this.nextTime = t + 0.08;
    this.timer ??= setInterval(() => this.tick(), TICK_MS);
  }

  private tick(): void {
    try {
      const ctx = this.ctx;
      if (!ctx || !this.noiseBuffer || !this.trackGain || this.track === 'none') return;
      if (this.paused || ctx.state !== 'running') return;
      // Sekme yavaşladıysa kaçan adımları çalma, şimdiden devam et
      if (this.nextTime < ctx.currentTime) this.nextTime = ctx.currentTime + 0.05;
      const sec = 60 / SONGS[this.track].bpm / 4;
      while (this.nextTime < ctx.currentTime + LOOKAHEAD) {
        scheduleStep(new Voice(ctx, this.noiseBuffer, this.trackGain), this.track, this.step, this.nextTime);
        this.step++;
        this.nextTime += sec;
      }
    } catch {
      // yok say
    }
  }
}
