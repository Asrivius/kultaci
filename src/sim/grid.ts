/** Uzaysal ızgara: yakındaki nesneleri bütün listeyi taramadan bulmayı sağlar. */
export class Grid<T extends { x: number; z: number }> {
  private readonly cell: number;
  private readonly half: number;
  private readonly size: number;
  private readonly buckets: T[][];

  constructor(cell: number, half: number) {
    this.cell = cell;
    this.half = half;
    this.size = Math.ceil((half * 2) / cell);
    this.buckets = Array.from({ length: this.size * this.size }, () => []);
  }
  private index(v: number): number {
    return Math.min(this.size - 1, Math.max(0, Math.floor((v + this.half) / this.cell)));
  }
  rebuild(items: readonly T[]): void {
    for (const b of this.buckets) b.length = 0;
    for (const it of items) this.buckets[this.index(it.z) * this.size + this.index(it.x)]!.push(it);
  }
  /** Kare içindeki adayları gezer; kesin mesafe kontrolü çağırana aittir. true dönerse durur. */
  query(x: number, z: number, r: number, visit: (item: T) => boolean | void): void {
    const x0 = this.index(x - r), x1 = this.index(x + r);
    const z0 = this.index(z - r), z1 = this.index(z + r);
    for (let j = z0; j <= z1; j++) {
      for (let i = x0; i <= x1; i++) {
        for (const it of this.buckets[j * this.size + i]!) if (visit(it) === true) return;
      }
    }
  }
}
