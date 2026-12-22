// Kodla çizilen SVG ikonlar: gravür/arma havası, düz renkler, dış görsel yok.
// Gradient ve id kullanılmaz; aynı ikon sayfaya istenildiği kadar basılabilir.
import type { WeaponId } from '../data/weapons.ts';
import type { MetaId, StatId } from '../data/stats.ts';

export type IconId =
  | WeaponId | StatId | MetaId
  | 'gold' | 'xp' | 'kill' | 'clock' | 'chest' | 'skull' | 'crown' | 'heart' | 'shield' | 'pause' | 'reroll';

// Renk paleti: açık yüzey, koyu gölge, kenar ışığı
const INK = '#17120f';
const METAL = '#d9d3c4', METAL_D = '#7d7668', METAL_L = '#f7f3e8';
const WOOD = '#8a5a34', WOOD_D = '#5a3820', WOOD_L = '#bd8753';
const GOLD = '#e8b25a', GOLD_D = '#a3702b', GOLD_L = '#ffdc94';
const EMBER = '#ff7a2f', FLAME = '#ffc24a', FLAME_L = '#fff1bd';
const ICE = '#8fd8ff', ICE_D = '#3f8cc0', ICE_L = '#e6f8ff';
const BOLT = '#ffe37a', BOLT_D = '#d29526', BOLT_L = '#fffbe2';
const POISON = '#9bd64a', POISON_D = '#55852a', POISON_L = '#d8f590';
const DARK = '#9a6bff', DARK_D = '#5732a6', DARK_L = '#d6c4ff';
const BLOOD = '#c8372d', BLOOD_D = '#7e1f1b', BLOOD_L = '#f07560';

/** Koyu dış hatlı dolu şekil */
const p = (d: string, fill: string, width = 2): string =>
  `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${width}" stroke-linejoin="round"/>`;
/** Hatsız yüzey: ışık ve gölge parçaları */
const f = (d: string, fill: string): string => `<path d="${d}" fill="${fill}"/>`;
/** Çizgi */
const s = (d: string, color: string, width: number): string =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const c = (cx: number, cy: number, r: number, fill: string, width = 0): string =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"${width ? ` stroke="${INK}" stroke-width="${width}"` : ''}/>`;
const g = (transform: string, body: string): string => `<g transform="${transform}">${body}</g>`;
/** Aynı parçayı merkez çevresinde döndürerek çoğaltır */
const spin = (angles: readonly number[], body: string): string =>
  angles.map((a) => g(`rotate(${a} 32 32)`, body)).join('');

// Ortak parçalar (dikey çizilir, sonra döndürülür)
const knife =
  p('M32 2C37 9 39 18 37 36H27C25 18 27 9 32 2Z', METAL) +
  f('M32 4C36 10 38 18 36 35H32Z', METAL_D) +
  s('M29.5 14V32', METAL_L, 1.6) +
  p('M23 35H41V40H23Z', GOLD) +
  p('M28 40H36L35 54H29Z', WOOD) +
  s('M29 44L35 46M29 49L35 51', WOOD_D, 2) +
  c(32, 57, 4.5, GOLD, 2) + c(32, 57, 1.6, INK);

const sword =
  p('M32 2L37 11V40H27V11Z', METAL) +
  f('M32 4L36 11.5V39H32Z', METAL_D) +
  s('M29.5 12V37', METAL_L, 1.6) +
  p('M19 39Q32 45 45 39V45Q32 49 19 45Z', GOLD) +
  p('M29 46H35V56H29Z', WOOD) +
  c(32, 59, 4, GOLD, 2);

const heartShape = 'M32 58C18 48 4 36 4 22C4 12 11 6 19 6C25 6 30 10 32 15C34 10 39 6 45 6C53 6 60 12 60 22C60 36 46 48 32 58Z';
const heartBody =
  p(heartShape, BLOOD, 2.5) +
  f('M32 55C45 45 57 35 57 22C57 18 56 15 54 13C54 32 44 44 28 52Z', BLOOD_D) +
  s('M11 24C10 16 15 11 21 11', BLOOD_L, 4);

const star = (x: number, y: number, r: number, fill: string): string => {
  const k = r * 0.28;
  return p(`M${x} ${y - r}L${x + k} ${y - k}L${x + r} ${y}L${x + k} ${y + k}L${x} ${y + r}L${x - k} ${y + k}L${x - r} ${y}L${x - k} ${y - k}Z`, fill, 1.2);
};

const coin = (x: number, y: number): string =>
  c(x, y, 9, GOLD, 2) + c(x, y, 5.5, GOLD_D) + f(`M${x} ${y - 4}L${x + 3} ${y}L${x} ${y + 4}L${x - 3} ${y}Z`, GOLD_L);

const skullBody =
  p('M32 5C17 5 8 15 8 28C8 36 11 40 16 43L17 54Q18 57 21 57H43Q46 57 47 54L48 43C53 40 56 36 56 28C56 15 47 5 32 5Z', METAL, 2.5) +
  f('M40 8C50 12 54 19 54 28C54 35 51 39 46 42L45 54H40C42 40 50 36 49 24C49 17 45 11 40 8Z', METAL_D) +
  s('M15 24C16 16 21 11 28 10', METAL_L, 3) +
  p('M14 29Q20 24 28 31Q27 40 20 40Q13 38 14 29Z', INK, 1) +
  p('M50 29Q44 24 36 31Q37 40 44 40Q51 38 50 29Z', INK, 1) +
  f('M32 37L36 46H28Z', INK) +
  s('M25 50V56M32 50V56M39 50V56', INK, 2.4);

const ART: Record<IconId, string> = {
  // --- Element silahları ---
  fireball:
    p('M54 25C63 39 58 59 40 61C24 62 15 51 17 40C10 37 7 29 9 20C13 26 18 28 22 26C16 19 17 10 13 3C23 10 29 14 35 13C33 9 34 6 37 2C40 13 49 16 54 25Z', BLOOD, 2.5) +
    f('M52 31C58 43 52 56 40 57C28 58 21 50 22 41C22 36 25 33 22 27C29 31 30 27 28 21C36 25 40 24 39 16C43 24 49 25 52 31Z', EMBER) +
    c(39, 43, 11, FLAME) + c(37, 41, 5.5, FLAME_L) +
    s('M16 16L23 23M13 29L19 33', FLAME, 2.5),

  frostRing:
    `<circle cx="32" cy="32" r="19" fill="none" stroke="${ICE_D}" stroke-width="5"/>` +
    spin([45, 135, 225, 315], p('M32 7L37 14L32 21L27 14Z', ICE, 1.6) + f('M32 8.5L35.8 14L32 19.5Z', ICE_D)) +
    spin([0, 90, 180, 270], p('M32 1L39 13L32 27L25 13Z', ICE, 1.8) + f('M32 2.5L37.8 13L32 25Z', ICE_D) + s('M29 9L27.5 13L30 19', ICE_L, 1.8)) +
    star(32, 32, 6, ICE_L),

  chainLightning:
    p('M22 24L12 29L15 34L3 45L19 37L16 32L27 29Z', BOLT_D, 1.6) +
    p('M37 31L52 33L49 39L61 53L44 42L47 37L34 39Z', BOLT_D, 1.6) +
    p('M31 2H48L37 23H48L17 62L27 36H15Z', BOLT, 2.5) +
    f('M46 4L35 25H43L24 49L40 23H32L43 4Z', BOLT_D) +
    s('M31 6L20 32', BOLT_L, 3) +
    c(5, 45, 3.5, BOLT_L, 1.5) + c(59, 53, 3.5, BOLT_L, 1.5),

  poisonCloud:
    p('M16 44C7 45 3 38 5 32C6 26 12 24 15 25C13 15 21 9 29 12C32 4 46 3 49 15C56 14 62 21 59 28C63 33 61 43 51 43C49 49 39 51 34 46C29 51 18 51 16 44Z', POISON_D, 2.5) +
    f('M15 40C9 40 7 36 8 32C9 28 14 27 18 29C16 19 22 14 30 17C31 8 44 7 46 19C52 17 58 22 55 28C50 25 46 27 44 30C41 24 32 24 29 31C24 27 16 31 15 40Z', POISON) +
    c(37, 15, 4, POISON_L) + c(23, 21, 2.5, POISON_L) +
    c(24, 36, 5, INK) + c(41, 35, 5, INK) + c(24, 36, 1.8, POISON_L) + c(41, 35, 1.8, POISON_L) +
    p('M18 49C18 49 23 55 23 58C23 61 21 62 19 62C17 62 15 61 15 58C15 55 18 49 18 49Z', POISON, 1.5) +
    p('M36 51C36 51 40 56 40 58.5C40 61 38 62 36 62C34 62 32 61 32 58.5C32 56 36 51 36 51Z', POISON, 1.5) +
    c(52, 53, 4, POISON, 1.5),

  darkVortex:
    c(32, 32, 24, DARK_D) +
    spin([0, 90, 180, 270], p('M30 24C25 10 40 0 55 8C46 8 41 12 42 18C45 23 44 29 40 32Z', DARK, 1.6) + s('M31 15C34 8 41 5 48 6', DARK_L, 2)) +
    c(32, 32, 11, DARK_L, 2) + c(32, 32, 8, INK) +
    s('M28 33C27 28 33 26 36 29C38 32 35 36 32 35', DARK, 2),

  // --- Menzilli silahlar ---
  handCrossbow: g('rotate(45 32 32)',
    s('M9 29L32 39L55 29', METAL_L, 1.8) +
    p('M28 14H36V42L43 55L34 60L28 46Z', WOOD) +
    f('M32 16H35V42L41 54L36 57L32 46Z', WOOD_D) +
    p('M5 32C10 15 22 11 32 11C42 11 54 15 59 32L52 29C46 21 40 20 32 20C24 20 18 21 12 29Z', METAL) +
    s('M11 24C16 16 23 14 30 14', METAL_L, 1.8) +
    s('M32 37V8', INK, 6) + s('M32 37V8', WOOD_L, 2.6) +
    p('M32 0L38 11H26Z', METAL, 1.6) +
    p('M28 45C22 46 21 52 25 55L27 53C25 51 26 49 29 49Z', METAL_D, 1.4)),

  scatterbow:
    // Tek noktadan yelpaze gibi açılan 5 ok; dıştakiler taşmasın diye kısa
    ([[-38, 11], [-19, 5], [0, 2], [19, 5], [38, 11]] as const).map(([a, y]) => g(`rotate(${a} 32 57)`,
      s(`M32 ${y + 10}V50`, INK, 6) + s(`M32 ${y + 10}V50`, WOOD_L, 2.8) +
      p(`M32 ${y}L37.5 ${y + 13}H26.5Z`, METAL, 1.6))).join('') +
    s('M4 49L32 61L60 49', METAL_L, 2) +
    p('M2 50C10 30 23 31 32 37C41 31 54 30 62 50L55 50C49 39 41 41 32 47C23 41 15 39 9 50Z', WOOD, 2.2) +
    s('M9 41C15 35 22 36 28 39', WOOD_L, 2) +
    p('M26 36H38V50H26Z', GOLD, 1.8) + p('M28 50H36V62H28Z', WOOD_D, 1.8),

  repeater:
    // Üstten taşan oklar, şarjör kutusu ve kurma kolu
    [19, 28, 37].map((x) => s(`M${x} 14V7`, INK, 5) + s(`M${x} 14V7`, WOOD_L, 2) + p(`M${x} 0L${x + 4.5} 8H${x - 4.5}Z`, METAL, 1.4)).join('') +
    s('M15 22L6 17L4 34', INK, 7) + s('M15 22L6 17L4 34', METAL, 3.5) + c(4, 35, 4, GOLD, 1.8) +
    p('M13 14H43V37H13Z', WOOD_L, 2.5) +
    f('M36 16H41V35H36Z', WOOD) +
    p('M13 17H43V22H13ZM13 29H43V34H13Z', METAL_D, 1.4) +
    // Gövde, ön yay ve namludaki ok
    s('M50 39H61', INK, 6) + s('M50 39H61', METAL_L, 2.6) +
    p('M3 37H52V46H28L20 61H9L15 46H3Z', WOOD, 2.2) +
    f('M5 42H50V44H26L19 59H12L19 42Z', WOOD_D) +
    p('M43 22C55 25 60 32 60 42C60 52 54 59 44 62L43 56C50 54 53 49 53 42C53 35 50 30 42 28Z', METAL, 2) +
    s('M43 25L30 41L44 59', METAL_L, 1.6) +
    c(30, 41.5, 2.5, GOLD, 1.2),

  longbow: g('rotate(-35 32 32) translate(32 32) scale(.86) translate(-32 -32)',
    s('M15 3L4 32L15 61', METAL_L, 2.2) +
    p('M12 -2C38 3 53 16 53 32C53 48 38 61 12 66L12 58C32 53 42 44 42 32C42 20 32 11 12 6Z', WOOD, 2.5) +
    s('M19 4C38 10 48 20 48 31', WOOD_L, 3) +
    p('M40 24H55V40H40Z', BLOOD, 1.8) +
    s('M5 32H52', INK, 7) + s('M5 32H52', METAL, 3.4) +
    p('M66 32L50 23L53 32L50 41Z', METAL_L, 1.8) +
    p('M4 32L-1 25H10L15 32L10 39H-1Z', ICE, 1.6)),

  powderKeg:
    p('M13 22C7 33 7 49 13 59Q28 64 43 59C49 49 49 33 43 22Q28 17 13 22Z', WOOD, 2.5) +
    f('M37 21L43 22C49 33 49 49 43 59L37 60.5C42 49 42 33 37 21Z', WOOD_D) +
    s('M20 24C17 35 17 47 20 58M31 23V59', WOOD_D, 2) +
    s('M15 28C13 36 13 42 14 46', WOOD_L, 2.5) +
    p('M10.5 29Q28 34 45.5 29L47 35Q28 40 9 35Z', METAL_D, 1.6) +
    p('M9 47Q28 52 47 47L45.5 53Q28 58 10.5 53Z', METAL_D, 1.6) +
    p('M14 22Q28 15 42 22Q28 27 14 22Z', WOOD_L, 1.8) +
    s('M28 21C28 10 36 7 41 11C44 14 47 14 49 11', INK, 6) +
    s('M28 21C28 10 36 7 41 11C44 14 47 14 49 11', METAL, 2.6) +
    star(51, 11, 11, EMBER) + star(51, 11, 6, FLAME_L),

  // --- Bıçaklar ---
  throwingKnife:
    g('rotate(45 32 32)', g('translate(-11 3)', knife) + g('translate(12 -4)', knife)) +
    s('M4 46L13 37M15 61L27 49', METAL_D, 3),

  orbitSwords:
    `<circle cx="32" cy="32" r="20" fill="none" stroke="${GOLD}" stroke-width="3" stroke-dasharray="8 5"/>` +
    spin([0, 120, 240], g('translate(32 12) rotate(90) scale(.56 .48) translate(-32 -31)',
      p('M32 -4L42 11V41H22V11Z', METAL, 3.5) + f('M32 0L40 12V39H32Z', METAL_D) +
      p('M13 40H51V49H13Z', GOLD, 3.5) + p('M27 49H37V60H27Z', WOOD, 3.5) + c(32, 64, 6, GOLD, 3.5))) +
    c(32, 32, 6, GOLD_D, 2) + c(32, 32, 2.6, GOLD_L),

  axe: g('rotate(25 32 32)',
    p('M28.5 4H35.5L35 62H29Z', WOOD) +
    f('M32 5H34.8L34.3 61H32Z', WOOD_D) +
    p('M29 14C22 15 17 11 13 4C1 14 1 34 13 44C17 37 22 33 29 34Z', METAL, 2.2) +
    p('M35 14C42 15 47 11 51 4C63 14 63 34 51 44C47 37 42 33 35 34Z', METAL_D, 2.2) +
    s('M12 9C5 18 5 30 12 39', METAL_L, 3) +
    s('M52 9C59 18 59 30 52 39', METAL, 3) +
    p('M27 12H37V36H27Z', GOLD_D, 1.8) + c(32, 24, 3, GOLD_L, 1.2) +
    s('M29.5 46L34.5 49M29.5 52L34.5 55', METAL_D, 2.4) +
    p('M28 1H36L32 -4Z', METAL, 1.4)),

  boomerang:
    // Dönüş izi
    p('M46 56C24 66 3 52 4 32C5 14 20 3 38 5C22 9 13 19 13 32C13 47 27 56 46 56Z', GOLD_D, 1.6) +
    s('M9 31C10 20 17 12 27 8', GOLD_L, 2.5) +
    p('M36 0L51 6L37 15Z', GOLD, 1.6) +
    // Kavisli hançer
    g('translate(40 36) rotate(40) translate(-32 -30)',
      p('M28 34C25 20 29 9 45 1C40 12 39 22 38 34Z', METAL, 2.2) +
      f('M33 33C32 21 35 11 43 4C39 13 38 23 37 33Z', METAL_D) +
      s('M29.5 30C28 20 31 12 37 8', METAL_L, 1.8) +
      p('M23 33H43V39H23Z', GOLD) + p('M29 39H37L36 53H30Z', WOOD) + c(33, 56, 4.5, GOLD, 2)),

  scythe:
    p('M43 7L51 9L33 63L24 61Z', WOOD_L, 2.2) +
    f('M47.5 9L50 10L32 61L29 60Z', WOOD) +
    p('M30 39L20 34L18 39L29 44Z', WOOD_L, 1.8) +
    p('M52 12C38 -1 12 2 2 36C13 21 27 17 45 23Z', METAL, 2.5) +
    f('M46 21C30 16 15 19 6 30C16 15 32 8 48 14Z', METAL_D) +
    s('M9 23C16 11 28 6 40 8', METAL_L, 2.4) +
    p('M42 7L53 11L49 24L40 20Z', GOLD_D, 1.8),

  // --- Karakter özellikleri ---
  maxHp:
    heartBody +
    p('M27 16H37V25H46V35H37V44H27V35H18V25H27Z', METAL_L, 2),

  armor:
    // Omuzluklu göğüs zırhı
    p('M20 9Q32 19 44 9L49 17C45 26 46 34 50 43H14C18 34 19 26 15 17Z', METAL, 2.5) +
    f('M32 14Q39 13 43 11L47 17C44 26 44 34 48 41H32Z', METAL_D) +
    s('M32 17V41', METAL_L, 3) + s('M22 22Q27 29 30 24', METAL_D, 2) +
    p('M20 7Q32 17 44 7L43 13Q32 24 21 13Z', GOLD, 1.8) +
    p('M13 43H51V49H13Z', WOOD, 2) + p('M27 41H37V51H27Z', GOLD, 1.8) +
    p('M14 49H30L28 61L11 58Z', METAL, 2) + p('M34 49H50L53 58L36 61Z', METAL_D, 2) +
    p('M19 8C9 6 2 13 2 27Q9 23 13 26Q17 22 22 23C24 17 23 11 19 8Z', METAL, 2.2) +
    p('M45 8C55 6 62 13 62 27Q55 23 51 26Q47 22 42 23C40 17 41 11 45 8Z', METAL_D, 2.2) +
    s('M7 19C8 14 12 11 17 11', METAL_L, 2.5) +
    c(12, 19, 2.2, GOLD, 1) + c(52, 19, 2.2, GOLD, 1),

  power:
    g('translate(32 32) scale(1.3 1.02) translate(-32 -32)', sword) +
    p('M3 30L13 18L23 30H18L13 25L8 30Z', EMBER, 1.6) + p('M3 45L13 33L23 45H18L13 40L8 45Z', BLOOD, 1.6) +
    p('M41 30L51 18L61 30H56L51 25L46 30Z', EMBER, 1.6) + p('M41 45L51 33L61 45H56L51 40L46 45Z', BLOOD, 1.6),

  speed:
    p('M29 8H47L46 34C46 38 50 41 55 43C61 45 62 50 61 54H28L29 40Z', WOOD, 2.5) +
    f('M40 10H45L44 35C44 40 50 44 56 46C58 47 59 48 59 50H42Z', WOOD_D) +
    p('M28 53H61V59H49L47 56H42L40 59H28Z', METAL_D, 1.8) +
    p('M27 7H49V15H27Z', GOLD, 1.8) +
    s('M32 19V38', WOOD_L, 3) +
    p('M33 34C22 36 10 33 3 24C8 25 12 25 15 24C9 21 6 16 5 10C10 14 15 15 19 15C16 12 15 8 16 4C21 14 30 18 36 24Z', METAL_L, 2) +
    s('M15 24C21 27 27 28 32 29M19 15C23 20 28 22 33 25', METAL_D, 2),

  dash:
    p('M24 10H38L62 32L38 54H24L46 32Z', METAL, 2.5) +
    f('M46 32H60L38 52H27Z', METAL_D) +
    p('M8 16H18L34 32L18 48H8L23 32Z', ICE, 2.2) +
    f('M23 32H32L18 46H10Z', ICE_D) +
    s('M2 24H11M2 32H16M2 40H11', ICE_L, 3),

  haste:
    p('M16 10H48C48 22 40 27 36 32C40 37 48 42 48 54H16C16 42 24 37 28 32C24 27 16 22 16 10Z', ICE_L, 2.5) +
    f('M21 18H43C41 24 36 26 32 31C28 26 23 24 21 18Z', GOLD) +
    f('M20 52C21 44 28 42 32 39C36 42 43 44 44 52Z', GOLD) +
    s('M32 30V42', GOLD, 2.5) +
    p('M10 3H54V11H10Z', WOOD, 2.2) + p('M10 53H54V61H10Z', WOOD, 2.2) +
    s('M13 11V53M51 11V53', INK, 6) + s('M13 11V53M51 11V53', WOOD_L, 3) +
    s('M13 6H51M13 56H51', WOOD_L, 1.8),

  magnet:
    g('rotate(35 32 32)',
      p('M8 30C8 13 18 4 32 4C46 4 56 13 56 30V46H42V30C42 23 38 18 32 18C26 18 22 23 22 30V46H8Z', BLOOD, 2.5) +
      f('M43 8C51 12 54 20 54 30V44H48V30C48 20 46 13 43 8Z', BLOOD_D) +
      s('M13 29C13 18 19 11 27 9', BLOOD_L, 3) +
      p('M8 45H22V58H8Z', METAL, 2) + p('M42 45H56V58H42Z', METAL, 2) +
      f('M17 47H20V56H17ZM51 47H54V56H51Z', METAL_D)) +
    star(8, 54, 6, ICE_L) + star(21, 61, 3.5, ICE),

  crit:
    c(29, 35, 27, METAL, 2.5) + c(29, 35, 20, BLOOD) + c(29, 35, 13, METAL) + c(29, 35, 6.5, BLOOD) +
    s('M29 35L53 11', INK, 8) + s('M29 35L53 11', WOOD_L, 4) +
    p('M47 11L52 1L55 9L63 12L53 17Z', GOLD, 1.8) +
    p('M25 39L28 28L31 33L36 36Z', INK, 1),

  regen:
    p('M7 57C2 30 16 8 59 5C60 40 42 62 7 57Z', POISON, 2.5) +
    f('M9 55C30 53 52 40 57 9C58 40 41 59 9 55Z', POISON_D) +
    s('M9 55C20 39 33 26 50 14M22 40L20 27M32 30L45 31', POISON_L, 2.6) +
    p('M42 38H52V45H59V55H52V62H42V55H35V45H42Z', METAL_L, 2.2),

  area:
    `<circle cx="32" cy="32" r="21" fill="none" stroke="${GOLD_D}" stroke-width="4"/>` +
    `<circle cx="32" cy="32" r="11" fill="none" stroke="${GOLD}" stroke-width="4"/>` +
    c(32, 32, 4.5, GOLD_L, 1.5) +
    spin([45, 135, 225, 315], p('M32 -5L42 8H36V16H28V8H22Z', METAL, 1.8)),

  // --- Kalıcı geliştirmeler ve arayüz ---
  xp:
    p('M32 2L51 22L32 62L13 22Z', ICE, 2.5) +
    f('M32 3.5L49.5 22L32 25Z', ICE_D) +
    f('M32 25L49.5 22L32 60Z', '#2c6798') +
    f('M32 3.5L14.5 22L32 25Z', ICE_L) +
    s('M14 22L32 25L50 22M32 4V60', INK, 1.2) +
    star(52, 48, 8, ICE_L) + star(10, 46, 5, ICE_L),

  gold:
    p('M22 17C10 26 3 38 4 47C5 58 16 61 27 61C39 61 48 57 48 47C48 37 41 25 31 17Z', WOOD, 2.5) +
    f('M31 20C39 28 45 37 45 47C45 54 39 58 30 59C40 50 39 34 31 20Z', WOOD_D) +
    s('M11 46C11 39 15 32 20 27', WOOD_L, 3) +
    p('M19 4L27 9L35 4L32 17H22Z', WOOD_L, 2) +
    p('M19 15H35V21H19Z', GOLD, 1.8) +
    coin(49, 52) + coin(37, 46) + coin(52, 37),

  reroll:
    p('M32 3L58 17V47L32 61L6 47V17Z', METAL, 2.5) +
    f('M32 32L57 18V46L32 59.5Z', METAL_D) +
    f('M32 4.5L56 17L32 31L8 17Z', METAL_L) +
    s('M7 17L32 31L57 17M32 31V60', INK, 2) +
    `<ellipse cx="32" cy="17" rx="6" ry="3.8" fill="${BLOOD}"/>` +
    c(13, 29, 3.2, INK) + c(19, 40, 3.2, INK) + c(25, 51, 3.2, INK) +
    c(39, 48, 3.2, INK) + c(51, 30, 3.2, INK),

  kill:
    g('rotate(45 32 32)', sword) + g('rotate(-45 32 32)', sword),

  clock:
    p('M26 1H38V8H26Z', GOLD, 2) +
    c(32, 35, 27, GOLD, 2.5) + c(32, 35, 21, METAL_L, 2) +
    f('M46.8 20.2A21 21 0 0 1 32 56V35Z', METAL) +
    s('M32 17V20M32 50V53M14 35H17M47 35H50', INK, 3) +
    s('M32 35V22M32 35L42 41', INK, 4) +
    c(32, 35, 3.5, BLOOD, 1.5),

  chest:
    p('M5 29C5 15 14 9 32 9C50 9 59 15 59 29Z', WOOD_L, 2.5) +
    p('M5 29H59V56H5Z', WOOD, 2.5) +
    f('M7 46H57V54H7Z', WOOD_D) +
    s('M8 42H56', WOOD_D, 2) +
    p('M12 13H19V56H12Z', METAL_D, 1.8) + p('M45 13H52V56H45Z', METAL_D, 1.8) +
    p('M4 27H60V33H4Z', GOLD, 1.8) +
    p('M25 26H39V41L32 45L25 41Z', GOLD_L, 2) +
    c(32, 33, 2.8, INK) + f('M30.8 34H33.2L34 40H30Z', INK),

  skull: skullBody,

  crown:
    p('M7 49L3 15L19 29L32 7L45 29L61 15L57 49Z', GOLD, 2.5) +
    f('M32 10L44 31L59 19L55.5 47H32Z', GOLD_D) +
    s('M8 22L11 42M31 14L22 30', GOLD_L, 2.6) +
    p('M7 47H57V58H7Z', GOLD, 2.2) +
    c(3.5, 14, 3.5, GOLD_L, 1.8) + c(32, 6, 4, GOLD_L, 1.8) + c(60.5, 14, 3.5, GOLD_L, 1.8) +
    p('M32 30L38 39L32 47L26 39Z', BLOOD, 1.8) +
    c(16, 52.5, 3, ICE, 1.2) + c(32, 52.5, 3, BLOOD, 1.2) + c(48, 52.5, 3, ICE, 1.2),

  heart: heartBody,

  shield:
    p('M7 6H57V30C57 46 46 56 32 62C18 56 7 46 7 30Z', METAL, 2.5) +
    p('M13 12H51V30C51 42 43 50 32 55C21 50 13 42 13 30Z', BLOOD, 1.8) +
    f('M32 13H50V30C50 41 43 49 32 54Z', BLOOD_D) +
    p('M13 34L32 20L51 34L49 42L32 30L15 42Z', GOLD, 1.8) +
    c(10.5, 10, 1.8, INK) + c(53.5, 10, 1.8, INK) + c(32, 58, 1.8, INK),

  pause:
    p('M12 8H26V56H12Z', METAL, 2.5) + p('M38 8H52V56H38Z', METAL, 2.5) +
    f('M20 10H24V54H20ZM46 10H50V54H46Z', METAL_D) +
    s('M16 13V51M42 13V51', METAL_L, 2.5),
};

export function icon(id: IconId, size = 48): string {
  const px = Number.isFinite(size) && size > 0 ? size : 48;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${px}" height="${px}" aria-hidden="true" focusable="false">${ART[id]}</svg>`;
}
