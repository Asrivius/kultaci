import type { World } from '../sim/world.ts';
import { MAX_WEAPON_SLOTS, PLAYER_BASE } from '../data/stats.ts';
import { MAX_WEAPON_LEVEL } from '../data/weapons.ts';
import type { Strings } from '../i18n/strings.ts';
import { icon } from './icons.ts';

export const clock = (t: number): string => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
export const pips = (level: number, max: number): string => `<div class="pips">${Array.from({ length: max }, (_, i) => `<i class="${i < level ? 'on' : ''}"></i>`).join('')}</div>`;

/** Oyun içi göstergeler. Yalnızca değişen parça yazılır, her karede sayfa yeniden kurulmaz. */
export class Hud {
  private readonly root: HTMLElement;
  private readonly hurt: HTMLElement;
  private s: Strings;
  private readonly el: Record<string, HTMLElement> = {};
  private readonly last = new Map<string, string>();
  private hurtLevel = 0;

  constructor(root: HTMLElement, hurt: HTMLElement, strings: Strings) {
    this.root = root;
    this.hurt = hurt;
    this.s = strings;
    root.innerHTML = `
      <div class="xpbar"><i data-k="xp"></i></div>
      <div class="lvl num"><small data-k="lvlLabel"></small><span data-k="lvl"></span></div>
      <div class="clock num" data-k="clock"></div>
      <div class="counts num"><div><span data-k="kills"></span>${icon('skull', 24)}</div><div><span data-k="gold"></span>${icon('gold', 24)}</div></div>
      <div class="bossbar" data-k="boss" hidden><span data-k="bossName"></span><div class="track"><b data-k="bossLag"></b><i data-k="bossHp"></i></div></div>
      <div class="vitals"><div class="bless" data-k="bless"></div><div class="track"><b data-k="hpLag"></b><i data-k="hp"></i><span class="num" data-k="hpText"></span></div><div class="dashes" data-k="dashes"></div></div>
      <div class="slots" data-k="slots"></div>
      <div class="toasts" data-k="toasts" role="status"></div>`;
    root.querySelectorAll<HTMLElement>('[data-k]').forEach((e) => { this.el[e.dataset['k']!] = e; });
  }
  setStrings(s: Strings): void { this.s = s; this.last.clear(); }
  show(on: boolean): void { this.root.hidden = !on; }
  reset(): void { this.last.clear(); this.el['toasts']!.innerHTML = ''; this.hurtLevel = 0; }

  private html(key: string, value: string): void { if (this.last.get(key) !== value) { this.last.set(key, value); this.el[key]!.innerHTML = value; } }
  private scale(key: string, ratio: number): void {
    const v = Math.max(0, Math.min(1, ratio)).toFixed(3);
    if (this.last.get(key) !== v) { this.last.set(key, v); this.el[key]!.style.transform = `scaleX(${v})`; }
  }
  toast(title: string, sub = '', danger = false): void {
    const t = document.createElement('div');
    t.className = `toast${danger ? ' danger' : ''}`;
    t.textContent = title;
    if (sub) { const s = document.createElement('small'); s.textContent = sub; t.append(s); }
    this.el['toasts']!.append(t);
    setTimeout(() => t.remove(), 3000);
  }
  hit(): void { this.hurtLevel = 1; }

  update(w: World, dt: number): void {
    const p = w.player, d = w.derived, hp = p.hp / d.maxHp;
    this.scale('xp', w.xp / w.xpNeed);
    this.html('lvlLabel', this.s.level);
    this.html('lvl', String(w.level));
    this.html('clock', clock(w.time));
    this.html('kills', String(w.kills));
    this.html('gold', String(w.gold));
    this.scale('hp', hp);
    this.scale('hpLag', hp);
    this.html('hpText', `${Math.ceil(p.hp)} / ${Math.round(d.maxHp)}`);
    const charge = p.dashRechargeT / PLAYER_BASE.dashRecharge;
    this.html('dashes', icon('dash', 24) + '<em><i></i></em>'.repeat(d.dashMax) + '<kbd>Shift</kbd>');
    const bars = this.el['dashes']!.getElementsByTagName('i');
    for (let i = 0; i < bars.length; i++) bars[i]!.style.transform = `scaleX(${i < p.dashCharges ? 1 : i === p.dashCharges ? charge.toFixed(2) : 0})`;
    const loadout = w.weapons.map((s) => s.id + s.level).join();
    if (this.last.get('loadout') !== loadout) this.last.set('loadout', loadout).delete('slots');
    if (!this.last.has('slots')) this.html('slots', Array.from({ length: MAX_WEAPON_SLOTS }, (_, i) => {
      const s = w.weapons[i];
      return s ? `<div class="slot on">${icon(s.id, 42)}${pips(s.level, MAX_WEAPON_LEVEL)}</div>` : '<div class="slot"></div>';
    }).join(''));
    this.html('bless', (['fury', 'swiftness', 'ward'] as const).filter((b) => w.blessings[b] > 0)
      .map((b) => `<span class="num">${this.s.blessing[b][0]}, ${this.s.blessing[b][1]} (${Math.ceil(w.blessings[b])})</span>`).join(''));
    const boss = w.boss;
    if (this.el['boss']!.hidden === !!boss) this.el['boss']!.hidden = !boss;
    if (boss) { this.html('bossName', this.s.boss); this.scale('bossHp', boss.hp / boss.maxHp); this.scale('bossLag', boss.hp / boss.maxHp); }
    this.hurtLevel = Math.max(0, this.hurtLevel - dt * 2.4);
    const low = hp < 0.3 ? 0.4 + Math.sin(performance.now() / 260) * 0.14 : 0;
    this.hurt.style.opacity = Math.max(this.hurtLevel, low).toFixed(2);
  }
}
