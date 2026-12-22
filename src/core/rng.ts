/** Tohumlu rastgele sayı üreteci: aynı tohum aynı oyunu verir, testler tekrarlanabilir olur. */
export class Rng {
  private state: number;
  constructor(seed: number) { this.state = seed >>> 0; }

  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(min: number, max: number): number { return min + this.next() * (max - min); }
  int(maxExclusive: number): number { return Math.floor(this.next() * maxExclusive); }
  chance(p: number): boolean { return this.next() < p; }
  pick<T>(list: readonly T[]): T { return list[this.int(list.length)]!; }

  weighted<T>(items: readonly { item: T; weight: number }[]): T {
    let total = 0;
    for (const i of items) total += i.weight;
    let roll = this.next() * total;
    for (const i of items) { roll -= i.weight; if (roll < 0) return i.item; }
    return items[items.length - 1]!.item;
  }
}
