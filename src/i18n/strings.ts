import type { WeaponGroup, WeaponId } from '../data/weapons.ts';
import type { MetaId, StatId } from '../data/stats.ts';
import type { BlessingId, Reaction } from '../sim/types.ts';

export type Lang = 'tr' | 'en';

export interface Strings {
  title: string; tagline: string;
  play: string; upgrades: string; settings: string; howTo: string; back: string; resume: string; quit: string; again: string; menu: string;
  chooseStart: string; chooseStartHint: string;
  levelUp: string; levelUpHint: string; reroll: string; newWeapon: string; level: string; maxed: string;
  chest: string; take: string;
  paused: string; victory: string; victoryText: string; defeat: string; defeatText: string;
  time: string; kills: string; gold: string; reached: string; best: string; damageByWeapon: string; weapons: string; traits: string;
  boss: string; bossWarn: string; elite: string; lowQuality: string;
  master: string; music: string; sfx: string; sensitivity: string; quality: string; high: string; low: string; shake: string; numbers: string; language: string; on: string; off: string;
  seconds: string; buy: string; full: string; upgradesHint: string;
  howToRows: [keys: string, text: string][];
  howToTips: string[];
  healCard: [string, string]; goldCard: [string, string];
  group: Record<WeaponGroup, string>;
  weapon: Record<WeaponId, [name: string, text: string]>;
  stat: Record<StatId, [name: string, text: string]>;
  meta: Record<MetaId, [name: string, text: string]>;
  blessing: Record<BlessingId, [name: string, text: string]>;
  reaction: Record<Reaction, string>;
  field: { damage: string; cooldown: string; count: string; area: string; pierce: string; duration: string };
}

const tr: Strings = {
  title: 'Kül Tacı', tagline: 'Şafağa on dakika var. Dayan, güçlen, tacı kır.',
  play: 'Oyuna başla', upgrades: 'Kalıcı güçler', settings: 'Ayarlar', howTo: 'Nasıl oynanır', back: 'Geri', resume: 'Devam et', quit: 'Oyunu bırak', again: 'Tekrar oyna', menu: 'Ana menü',
  chooseStart: 'İlk silahını seç', chooseStartHint: 'Diğer 14 silahı savaşırken bulacaksın.',
  levelUp: 'Seviye atladın', levelUpHint: 'Birini seç: 1, 2, 3', reroll: 'Kartları değiştir', newWeapon: 'Yeni silah', level: 'Seviye', maxed: 'Son seviye',
  chest: 'Ganimet sandığı', take: 'Al ve devam et',
  paused: 'Duraklatıldı', victory: 'Taç kırıldı', victoryText: 'Kül Kralı düştü. Şafak söküyor.', defeat: 'Karanlığa düştün', defeatText: 'Topladığın altın sende kaldı. Güçlen ve geri dön.',
  time: 'Süre', kills: 'Öldürülen', gold: 'Altın', reached: 'Seviye', best: 'Rekor', damageByWeapon: 'Silahların verdiği hasar', weapons: 'Silahlar', traits: 'Özellikler',
  boss: 'Kül Kralı', bossWarn: 'Kül Kralı geldi', elite: 'Güçlü bir düşman yaklaşıyor', lowQuality: 'Akıcılık için görüntü kalitesi düşürüldü',
  master: 'Ana ses', music: 'Müzik', sfx: 'Efektler', sensitivity: 'Fare hassasiyeti', quality: 'Görüntü kalitesi', high: 'Yüksek', low: 'Düşük', shake: 'Ekran sarsıntısı', numbers: 'Hasar sayıları', language: 'Dil', on: 'Açık', off: 'Kapalı',
  seconds: 'sn', buy: 'Satın al', full: 'Tamamlandı', upgradesHint: 'Bu güçler her oyunda seninle gelir.',
  howToRows: [['W A S D', 'Yürü'], ['Fare', 'Kamerayı çevir'], ['Shift / sağ tık', 'İleri atıl: o an hasar almazsın'], ['Boşluk', 'Zıpla: mermilerin üstünden geç'], ['1 2 3', 'Seviye kartı seç'], ['Esc', 'Duraklat'], ['Oyun kolu', 'Sol çubuk yürür, sağ çubuk bakar, A zıplar, B ya da RB atılır, Start duraklatır']],
  howToTips: ['Silahların kendiliğinden ateş eder, sen konumunu seç.', 'Her düşman XP kristali bırakır.', 'Altın ışıklı düşmanlar sandık düşürür.', 'Işık sütunu çıkan sunakta 3 saniye bekle, kısa süreli kutsama al.', 'Elementleri birleştir: soğuk + şimşek buz patlaması, zehir + ateş zehir patlaması, yanma + buz sersemleten buhar yapar.'],
  healCard: ['Şifa', 'Canının %40’ını geri verir.'], goldCard: ['Kese', 'altın kazandırır.'],
  group: { element: 'Element', ranged: 'Menzilli', blade: 'Bıçak' },
  weapon: {
    fireball: ['Ateş Topu', 'En yakındaki düşmana uçar, patlar ve yakar.'],
    frostRing: ['Buz Halkası', 'Çevrene yayılan soğuk dalga yavaşlatır, üst üste gelince dondurur.'],
    chainLightning: ['Zincir Şimşek', 'Düşmandan düşmana sıçrar.'],
    poisonCloud: ['Zehir Bulutu', 'Kalabalığın ortasına zehirli bir bulut bırakır.'],
    darkVortex: ['Karanlık Girdap', 'Düşmanları içine çeker, sonunda patlar.'],
    handCrossbow: ['El Arbaleti', 'Hızlı ve güvenilir tek atış.'],
    scatterbow: ['Yelpaze Arbalet', 'Yakındaki kalabalığa bir avuç ok saçar.'],
    repeater: ['Seri Arbalet', 'Durmadan ok yağdırır.'],
    longbow: ['Uzun Yay', 'En dayanıklı düşmanı seçer, önündekileri delip geçer.'],
    powderKeg: ['Barut Fıçısı', 'Fitili yanan fıçı fırlatır, büyük patlar.'],
    throwingKnife: ['Fırlatma Bıçağı', 'Yelpaze gibi bıçak fırlatır.'],
    orbitSwords: ['Dönen Kılıçlar', 'Çevrende dönen kılıçlar yaklaşanı biçer.'],
    axe: ['Savrulan Balta', 'Çevrende genişleyen bir sarmal çizer.'],
    boomerang: ['Bumerang Hançer', 'Gider, döner, iki kez keser.'],
    scythe: ['Tırpan', 'Önündeki yayı biçer ve vurdukça can verir.'],
  },
  stat: {
    maxHp: ['Can', 'En yüksek can +25'], armor: ['Zırh', 'Zırh +2, alınan hasar azalır'], power: ['Saldırı gücü', 'Bütün hasar +%12'], speed: ['Hareket hızı', 'Yürüme hızı +%8'],
    dash: ['Atılma', 'Bir atılma hakkı daha'], haste: ['Saldırı hızı', 'Silahlar %8 daha sık vurur'], magnet: ['Mıknatıs', 'Toplama mesafesi +%30'],
    crit: ['Kritik', 'İki kat hasar vurma şansı +%7'], regen: ['Yenilenme', 'Saniyede 0,6 can'], area: ['Etki alanı', 'Patlama ve alanlar +%10'],
  },
  meta: {
    maxHp: ['Demir Yürek', 'Can +10'], armor: ['Eski Zırh', 'Zırh +1'], power: ['Bilenmiş Çelik', 'Hasar +%5'], speed: ['Rüzgâr Çizmesi', 'Hız +%3'],
    magnet: ['Kuzgun Gözü', 'Toplama mesafesi +%15'], xp: ['Bilgelik', 'XP +%5'], gold: ['Tüccar Kanı', 'Altın +%10'], reroll: ['Kader Zarı', 'Oyun başına +1 kart değiştirme'],
  },
  blessing: { fury: ['Öfke kutsaması', 'Hasar +%50'], swiftness: ['Rüzgâr kutsaması', 'Hız +%30'], ward: ['Kalkan kutsaması', 'Zırh +8'] },
  reaction: { shatter: 'Buz patlaması', toxicBlast: 'Zehir patlaması', steam: 'Buhar' },
  field: { damage: 'Hasar', cooldown: 'Bekleme', count: 'Adet', area: 'Alan', pierce: 'Delme', duration: 'Süre' },
};

const en: Strings = {
  title: 'Crown of Ash', tagline: 'Ten minutes until dawn. Endure, grow, break the crown.',
  play: 'Start', upgrades: 'Lasting powers', settings: 'Settings', howTo: 'How to play', back: 'Back', resume: 'Resume', quit: 'Abandon run', again: 'Play again', menu: 'Main menu',
  chooseStart: 'Choose your first weapon', chooseStartHint: 'You will find the other 14 in battle.',
  levelUp: 'Level up', levelUpHint: 'Pick one: 1, 2, 3', reroll: 'Reroll cards', newWeapon: 'New weapon', level: 'Level', maxed: 'Max level',
  chest: 'Spoils', take: 'Take and continue',
  paused: 'Paused', victory: 'The crown is broken', victoryText: 'The Ash King has fallen. Dawn breaks.', defeat: 'You fell to the dark', defeatText: 'Your gold is kept. Grow stronger and return.',
  time: 'Time', kills: 'Kills', gold: 'Gold', reached: 'Level', best: 'Best', damageByWeapon: 'Damage by weapon', weapons: 'Weapons', traits: 'Traits',
  boss: 'The Ash King', bossWarn: 'The Ash King has come', elite: 'A powerful foe approaches', lowQuality: 'Graphics quality lowered for smoothness',
  master: 'Master volume', music: 'Music', sfx: 'Effects', sensitivity: 'Mouse sensitivity', quality: 'Graphics quality', high: 'High', low: 'Low', shake: 'Screen shake', numbers: 'Damage numbers', language: 'Language', on: 'On', off: 'Off',
  seconds: 's', buy: 'Buy', full: 'Complete', upgradesHint: 'These powers join you in every run.',
  howToRows: [['W A S D', 'Move'], ['Mouse', 'Turn the camera'], ['Shift / right click', 'Dash: no damage while dashing'], ['Space', 'Jump over projectiles'], ['1 2 3', 'Pick a level card'], ['Esc', 'Pause'], ['Gamepad', 'Left stick moves, right stick looks, A jumps, B or RB dashes, Start pauses']],
  howToTips: ['Weapons fire on their own, you choose where to stand.', 'Every enemy drops an XP crystal.', 'Golden foes drop chests.', 'Stand 3 seconds at a shrine with a light beam for a short blessing.', 'Combine elements: cold + lightning shatters, poison + fire explodes, burning + ice makes stunning steam.'],
  healCard: ['Healing', 'Restores 40% of your health.'], goldCard: ['Purse', 'gold gained.'],
  group: { element: 'Element', ranged: 'Ranged', blade: 'Blade' },
  weapon: {
    fireball: ['Fireball', 'Flies to the nearest foe, explodes and burns.'], frostRing: ['Frost Ring', 'A cold wave that slows, and freezes when stacked.'],
    chainLightning: ['Chain Lightning', 'Leaps from foe to foe.'], poisonCloud: ['Poison Cloud', 'Leaves a toxic cloud in the crowd.'], darkVortex: ['Dark Vortex', 'Pulls foes in, then bursts.'],
    handCrossbow: ['Hand Crossbow', 'A quick, reliable shot.'], scatterbow: ['Scatterbow', 'Sprays a handful of bolts up close.'], repeater: ['Repeater', 'A ceaseless rain of bolts.'],
    longbow: ['Longbow', 'Picks the toughest foe and pierces the rest.'], powderKeg: ['Powder Keg', 'Hurls a lit keg with a huge blast.'],
    throwingKnife: ['Throwing Knives', 'Throws a fan of knives.'], orbitSwords: ['Orbiting Swords', 'Swords circle you and cut what comes near.'], axe: ['Whirling Axe', 'Draws a widening spiral around you.'],
    boomerang: ['Boomerang Dagger', 'Out and back, cutting twice.'], scythe: ['Scythe', 'Reaps the arc ahead and heals on hit.'],
  },
  stat: {
    maxHp: ['Health', 'Max health +25'], armor: ['Armor', 'Armor +2, less damage taken'], power: ['Attack power', 'All damage +12%'], speed: ['Move speed', 'Move speed +8%'],
    dash: ['Dash', 'One more dash charge'], haste: ['Attack speed', 'Weapons strike 8% more often'], magnet: ['Magnet', 'Pickup range +30%'],
    crit: ['Critical', 'Chance to deal double damage +7%'], regen: ['Regeneration', '0.6 health per second'], area: ['Area', 'Blasts and areas +10%'],
  },
  meta: {
    maxHp: ['Iron Heart', 'Health +10'], armor: ['Old Armor', 'Armor +1'], power: ['Honed Steel', 'Damage +5%'], speed: ['Wind Boots', 'Speed +3%'],
    magnet: ['Raven Eye', 'Pickup range +15%'], xp: ['Wisdom', 'XP +5%'], gold: ['Merchant Blood', 'Gold +10%'], reroll: ['Die of Fate', '+1 reroll per run'],
  },
  blessing: { fury: ['Blessing of Fury', 'Damage +50%'], swiftness: ['Blessing of Wind', 'Speed +30%'], ward: ['Blessing of Warding', 'Armor +8'] },
  reaction: { shatter: 'Shatter', toxicBlast: 'Toxic blast', steam: 'Steam' },
  field: { damage: 'Damage', cooldown: 'Cooldown', count: 'Count', area: 'Area', pierce: 'Pierce', duration: 'Duration' },
};

export const STRINGS: Record<Lang, Strings> = { tr, en };
