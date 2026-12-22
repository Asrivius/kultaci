import type { World } from '../sim/world.ts';
import type { Choice } from '../sim/types.ts';
import { MAX_WEAPON_LEVEL, STARTER_WEAPONS, WEAPONS } from '../data/weapons.ts';
import type { WeaponId, WeaponLevel } from '../data/weapons.ts';
import { META, META_IDS, PLAYER_BASE, STATS, STAT_IDS, metaCost } from '../data/stats.ts';
import type { MetaId, StatId } from '../data/stats.ts';
import type { SaveData, Settings } from '../core/save.ts';
import type { PadFrame } from '../core/gamepad.ts';
import type { Strings } from '../i18n/strings.ts';
import { icon } from './icons.ts';
import { clock, pips } from './hud.ts';

export interface ScreenActions {
  start(weapon: WeaponId): void;
  resume(): void;
  abandon(): void;
  menu(): void;
  buy(id: MetaId): void;
  settings(change: Partial<Settings>): void;
  sound(kind: 'select' | 'hover'): void;
}

interface CardView { cls: string; tag: string; iconHtml: string; name: string; text: string; gains: string[] }

/** Menü, kart ve sonuç ekranları */
export class Screens {
  private readonly root: HTMLElement;
  private readonly act: ScreenActions;
  private readonly save: () => SaveData;
  private readonly strings: () => Strings;
  private keys: ((key: string) => void) | null = null;
  current = 'none';

  constructor(root: HTMLElement, act: ScreenActions, save: () => SaveData, strings: () => Strings) {
    this.root = root;
    this.act = act;
    this.save = save;
    this.strings = strings;
    root.addEventListener('pointerover', (e) => { if ((e.target as HTMLElement).closest('button')) act.sound('hover'); });
    addEventListener('keydown', (e) => { if (!root.hidden && !e.repeat) this.keys?.(e.key); });
  }

  private open(name: string, cls: string, html: string, handlers: Record<string, (el: HTMLElement) => void>, keys: ((key: string) => void) | null = null): void {
    this.current = name;
    this.keys = keys;
    const padUsed = this.root.classList.contains('pad');
    this.root.className = cls + (padUsed ? ' pad' : '');
    this.root.innerHTML = html;
    this.root.hidden = false;
    this.root.scrollTop = 0;
    this.root.querySelectorAll<HTMLElement>('[data-act]').forEach((b) => b.addEventListener('click', () => { this.act.sound('select'); handlers[b.dataset['act']!]?.(b); }));
    // Klavyeyle de kullanılabilsin; kart ekranında yanlışlıkla Boşluk basılıp seçilmesin diye odak verilmez
    if (name !== 'cards' && name !== 'chest') this.root.querySelector<HTMLElement>('button.primary, button')?.focus();
  }
  press(key: string): void { this.keys?.(key); }

  /** Oyun koluyla menü: sol/sağ gezer, A seçer, B geri, Y kartları değiştirir */
  pad(p: PadFrame): void {
    if (this.root.hidden) return;
    const items = [...this.root.querySelectorAll<HTMLElement>('button:not(:disabled), select, input')];
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (p.left || p.right) {
      this.root.classList.add('pad');
      const next = at < 0 ? 0 : (at + (p.right ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
      this.act.sound('hover');
    } else if (p.confirm) this.padConfirm(items[at]);
    else if (p.back) this.press('Escape');
    else if (p.reroll) this.press('r');
  }

  /** Ayar kutuları tıklamayla değişmez: A seçimi sıradakine, çubuğu bir adım ileri alır; sondan başa döner */
  private padConfirm(el: HTMLElement | undefined): void {
    if (el instanceof HTMLSelectElement) el.selectedIndex = (el.selectedIndex + 1) % el.options.length;
    else if (el instanceof HTMLInputElement) {
      const min = Number(el.min), max = Number(el.max), value = Number(el.value);
      el.value = String(value >= max ? min : Math.min(max, value + (max - min) / 10));
    } else { el?.click(); return; }
    this.act.sound('select');
    el.dispatchEvent(new Event('input'));
  }

  close(): void { this.root.hidden = true; this.root.innerHTML = ''; this.keys = null; this.current = 'none'; }

  home(): void {
    const s = this.strings(), d = this.save();
    this.open('home', 'menu', `
      <div class="home"><h1>${s.title}</h1><p>${s.tagline}</p>
      <nav><button class="primary" data-act="play">${s.play}</button><button data-act="shop">${s.upgrades}</button><button data-act="settings">${s.settings}</button><button data-act="how">${s.howTo}</button></nav>
      <div class="meta-line num"><span>${icon('gold', 24)}${d.gold}</span>${d.best.time > 0 ? `<span>${icon('crown', 24)}${s.best} ${clock(d.best.time)}</span>` : ''}</div></div>`, {
      play: () => this.starters(), shop: () => this.shop(), settings: () => this.settings(() => this.home()), how: () => this.howTo(),
    });
  }

  private card(v: CardView, i: number): string {
    return `<button class="card ${v.cls}" data-act="pick" data-i="${i}"><span class="tag">${v.tag}</span>${v.iconHtml}<h3>${v.name}</h3><div class="text">${v.text}${v.gains.length ? `<ul>${v.gains.map((g) => `<li>${g}</li>`).join('')}</ul>` : ''}</div><kbd>${i + 1}</kbd></button>`;
  }

  private starters(): void {
    const s = this.strings();
    const pick = (i: number): void => { const id = STARTER_WEAPONS[i]; if (id) this.act.start(id); };
    this.open('starters', 'dim', `<div class="stack"><div class="center"><h2>${s.chooseStart}</h2><p class="muted">${s.chooseStartHint}</p></div>
      <div class="cards">${STARTER_WEAPONS.map((id, i) => this.card({ cls: 'new', tag: s.group[WEAPONS[id].group], iconHtml: icon(id, 84), name: s.weapon[id][0], text: s.weapon[id][1], gains: this.gains(id, 1) }, i)).join('')}</div>
      <button data-act="back">${s.back}</button></div>`, { pick: (el) => pick(Number(el.dataset['i'])), back: () => this.home() },
    (k) => { if (k === 'Escape') this.home(); else pick(Number(k) - 1); });
  }

  /** Silah kartında eski ve yeni değerin farkını gösterir */
  private gains(id: WeaponId, level: number): string[] {
    const s = this.strings(), now = WEAPONS[id].levels[level - 1]!, old = WEAPONS[id].levels[level - 2];
    if (!old) return [`${s.field.damage} ${this.n(now.damage)}`, `${s.field.cooldown} ${this.n(now.cooldown)} ${s.seconds}`];
    const list: string[] = [];
    const fields: (keyof Strings['field'] & keyof WeaponLevel)[] = ['damage', 'count', 'cooldown', 'area', 'pierce', 'duration'];
    for (const f of fields) if (now[f] !== old[f]) list.push(`${s.field[f]} ${this.n(old[f])} → ${this.n(now[f])}`);
    return list.slice(0, 3);
  }
  private n(v: number): string { return v.toLocaleString(this.save().settings.lang, { maximumFractionDigits: 2 }); }

  private view(c: Choice): CardView {
    const s = this.strings();
    switch (c.kind) {
      case 'weapon': return { cls: c.isNew ? 'new' : '', tag: c.isNew ? `${s.newWeapon}, ${s.group[WEAPONS[c.id].group]}` : `${s.level} ${c.level}`, iconHtml: icon(c.id, 84), name: s.weapon[c.id][0], text: c.isNew ? s.weapon[c.id][1] : '', gains: this.gains(c.id, c.level) };
      case 'stat': return { cls: '', tag: `${s.level} ${c.level} / ${STATS[c.id].maxLevel}`, iconHtml: icon(c.id, 84), name: s.stat[c.id][0], text: s.stat[c.id][1], gains: [] };
      case 'heal': return { cls: '', tag: '', iconHtml: icon('heart', 84), name: s.healCard[0], text: s.healCard[1], gains: [] };
      case 'gold': return { cls: '', tag: '', iconHtml: icon('gold', 84), name: s.goldCard[0], text: `${c.amount} ${s.goldCard[1]}`, gains: [] };
    }
  }

  cards(world: World, choices: Choice[], onPick: (c: Choice) => void): void {
    const s = this.strings();
    const pick = (i: number): void => { const c = choices[i]; if (c) onPick(c); };
    const reroll = (): void => { if (world.rerolls <= 0) return; world.rerolls--; this.cards(world, world.rollCards(), onPick); };
    this.open('cards', 'dim', `<div class="stack"><div class="center"><h2>${s.levelUp}</h2><p class="muted">${s.levelUpHint}</p></div>
      <div class="cards">${choices.map((c, i) => this.card(this.view(c), i)).join('')}</div>
      <button data-act="reroll" ${world.rerolls > 0 ? '' : 'disabled'}><span class="row">${icon('reroll', 24)}${s.reroll} (${world.rerolls}) <kbd>R</kbd></span></button></div>`,
    { pick: (el) => pick(Number(el.dataset['i'])), reroll }, (k) => { if (k === 'r' || k === 'R') { this.act.sound('select'); reroll(); } else if ('123'.includes(k)) { this.act.sound('select'); pick(Number(k) - 1); } });
  }

  chest(items: Choice[], onDone: () => void): void {
    const s = this.strings();
    this.open('chest', 'dim', `<div class="stack">${icon('chest', 96)}<h2>${s.chest}</h2>
      <div class="cards">${items.map((c, i) => this.card(this.view(c), i).replace('data-act="pick"', 'disabled style="opacity:1"').replace(/<kbd>.*?<\/kbd>/, '')).join('')}</div>
      <button class="primary" data-act="done">${s.take}</button></div>`, { done: onDone }, (k) => { if (k === 'Enter' || k === '1') onDone(); });
  }

  private loadout(w: World): string {
    const s = this.strings();
    const weapons = w.weapons.map((x) => `<li>${icon(x.id, 30)}<span>${s.weapon[x.id][0]}</span>${pips(x.level, MAX_WEAPON_LEVEL)}</li>`).join('');
    const d = w.derived, pct = (v: number): string => (this.save().settings.lang === 'tr' ? `%${Math.round(v * 100)}` : `${Math.round(v * 100)}%`);
    const value: Record<StatId, string> = {
      maxHp: this.n(d.maxHp), armor: this.n(d.armor), power: pct(d.power), speed: pct(d.speed / PLAYER_BASE.speed), dash: String(d.dashMax),
      haste: pct(1 + d.haste), magnet: pct(d.magnet / PLAYER_BASE.magnet), crit: pct(d.crit), regen: this.n(d.regen), area: pct(d.area),
    };
    const stats = STAT_IDS.map((id) => `<li>${icon(id, 26)}<span>${s.stat[id][0]}</span><b class="num">${value[id]}</b></li>`).join('');
    return `<div class="loadout"><div><h3>${s.weapons}</h3><ul>${weapons}</ul></div><div><h3>${s.traits}</h3><ul>${stats}</ul></div></div>`;
  }

  pause(w: World): void {
    const s = this.strings();
    this.open('pause', 'dim', `<div class="panel"><h2>${s.paused}</h2>${this.loadout(w)}
      <div class="row"><button class="primary" data-act="resume">${s.resume}</button><button data-act="settings">${s.settings}</button><button data-act="quit">${s.quit}</button></div></div>`,
    { resume: () => this.act.resume(), settings: () => this.settings(() => this.pause(w)), quit: () => this.act.abandon() }, (k) => { if (k === 'Escape' || k === 'p' || k === 'P') this.act.resume(); });
  }

  over(w: World, record: boolean): void {
    const s = this.strings(), win = w.status === 'victory', top = Math.max(1, ...w.weapons.map((x) => x.total));
    const bars = [...w.weapons].sort((a, b) => b.total - a.total).map((x) => `<div>${icon(x.id, 32)}<span>${s.weapon[x.id][0]}</span><span class="bar"><i style="width:${((x.total / top) * 100).toFixed(1)}%"></i></span><span class="num">${this.n(Math.round(x.total))}</span></div>`).join('');
    this.open('over', 'dim', `<div class="panel"><div class="center"><h2 style="color:${win ? 'var(--gold)' : 'var(--text)'}">${win ? s.victory : s.defeat}</h2><p class="muted">${win ? s.victoryText : s.defeatText}</p></div>
      <div class="facts num"><div><b>${clock(w.time)}</b><span>${record ? s.best : s.time}</span></div><div><b>${w.level}</b><span>${s.reached}</span></div><div><b>${this.n(w.kills)}</b><span>${s.kills}</span></div><div><b>${this.n(w.gold)}</b><span>${s.gold}</span></div></div>
      <div><h3 style="margin-bottom:10px">${s.damageByWeapon}</h3><div class="bars">${bars}</div></div>
      <div class="row"><button class="primary" data-act="again">${s.again}</button><button data-act="shop">${s.upgrades}</button><button data-act="menu">${s.menu}</button></div></div>`,
    { again: () => { this.act.menu(); this.starters(); }, shop: () => { this.act.menu(); this.shop(); }, menu: () => this.act.menu() });
  }

  shop(): void {
    const s = this.strings(), d = this.save();
    const rows = META_IDS.map((id) => {
      const lv = d.meta[id], full = lv >= META[id].maxLevel, cost = metaCost(id, lv);
      return `<div>${icon(id, 44)}<div><h3>${s.meta[id][0]}</h3><span class="muted">${s.meta[id][1]}</span>${pips(lv, META[id].maxLevel)}</div>
        ${full ? `<span class="muted">${s.full}</span>` : `<button data-act="buy" data-id="${id}" aria-label="${s.buy}: ${s.meta[id][0]}, ${cost}" ${d.gold < cost ? 'disabled' : ''}>${icon('gold', 20)}${cost}</button>`}</div>`;
    }).join('');
    this.open('shop', 'dim', `<div class="panel wide"><div class="head"><div><h2>${s.upgrades}</h2><p class="muted">${s.upgradesHint}</p></div><div class="purse num">${icon('gold', 34)}${d.gold}</div></div>
      <div class="shop">${rows}</div><div class="row"><button data-act="back">${s.back}</button></div></div>`,
    { back: () => this.home(), buy: (el) => { this.act.buy(el.dataset['id'] as MetaId); this.shop(); } }, (k) => { if (k === 'Escape') this.home(); });
  }

  settings(back: () => void): void {
    const s = this.strings(), v = this.save().settings;
    const range = (key: 'master' | 'music' | 'sfx' | 'sensitivity', label: string, min: number, max: number): string =>
      `<label>${label}<input type="range" data-set="${key}" min="${min}" max="${max}" step="0.05" value="${v[key]}"><output class="num">${Math.round(v[key] * 100)}%</output></label>`;
    const choice = (key: string, label: string, options: [string, string][], value: string): string =>
      `<label>${label}<select data-set="${key}">${options.map(([o, t]) => `<option value="${o}" ${o === value ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
    const onOff: [string, string][] = [['true', s.on], ['false', s.off]];
    this.open('settings', 'dim', `<div class="panel"><h2>${s.settings}</h2><div class="settings">
      ${range('master', s.master, 0, 1)}${range('music', s.music, 0, 1)}${range('sfx', s.sfx, 0, 1)}${range('sensitivity', s.sensitivity, 0.2, 3)}
      ${choice('quality', s.quality, [['high', s.high], ['low', s.low]], v.quality)}${choice('shake', s.shake, onOff, String(v.shake))}${choice('numbers', s.numbers, onOff, String(v.numbers))}${choice('lang', s.language, [['tr', 'Türkçe'], ['en', 'English']], v.lang)}
      </div><div class="row"><button class="primary" data-act="back">${s.back}</button></div></div>`, { back }, (k) => { if (k === 'Escape') back(); });
    this.root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-set]').forEach((el) => el.addEventListener('input', () => {
      const key = el.dataset['set'] as keyof Settings;
      const value = el instanceof HTMLInputElement ? Number(el.value) : el.value === 'true' ? true : el.value === 'false' ? false : el.value;
      if (el instanceof HTMLInputElement) (el.nextElementSibling as HTMLOutputElement).value = `${Math.round(Number(el.value) * 100)}%`;
      this.act.settings({ [key]: value } as Partial<Settings>);
      if (key === 'lang') this.settings(back);
    }));
  }

  private howTo(): void {
    const s = this.strings();
    this.open('how', 'dim', `<div class="panel"><h2>${s.howTo}</h2><div class="keys">${s.howToRows.map(([k, t]) => `<kbd>${k}</kbd><span>${t}</span>`).join('')}</div>
      <ul class="tips">${s.howToTips.map((t) => `<li>${t}</li>`).join('')}</ul><div class="row"><button class="primary" data-act="back">${s.back}</button></div></div>`, { back: () => this.home() }, (k) => { if (k === 'Escape') this.home(); });
  }
}
