/** Klavye ve fare. Basılı tuşlar her zaman izlenir: kart seçerken W bırakılmadıysa oyun yürümeye devam eder. */
export class Input {
  enabled = false;
  private readonly held = new Set<string>();
  private dashQueued = false;
  private jumpQueued = false;
  private dx = 0;
  private dy = 0;

  constructor(target: HTMLElement) {
    addEventListener('keydown', (e) => {
      this.held.add(e.code);
      if (!this.enabled) return;
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      if (!e.repeat) {
        if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.dashQueued = true;
        if (e.code === 'Space') this.jumpQueued = true;
      }
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('blur', () => this.held.clear());
    addEventListener('mousemove', (e) => { if (this.enabled) { this.dx += e.movementX; this.dy += e.movementY; } });
    addEventListener('mousedown', (e) => { if (this.enabled && e.button === 2) this.dashQueued = true; });
    addEventListener('contextmenu', (e) => e.preventDefault());
    target.tabIndex = -1;
  }
  setEnabled(on: boolean): void { this.enabled = on; this.reset(); }
  private reset(): void { this.dashQueued = this.jumpQueued = false; this.dx = this.dy = 0; }
  private axis(neg: string[], pos: string[]): number {
    const has = (l: string[]): number => (l.some((k) => this.held.has(k)) ? 1 : 0);
    return has(pos) - has(neg);
  }
  move(): { x: number; y: number } { return { x: this.axis(['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']), y: this.axis(['KeyS', 'ArrowDown'], ['KeyW', 'ArrowUp']) }; }
  takeLook(): { dx: number; dy: number } { const r = { dx: this.dx, dy: this.dy }; this.dx = this.dy = 0; return r; }
  takeDash(): boolean { const d = this.dashQueued; this.dashQueued = false; return d; }
  /** Boşluk basılı tutulursa yere değince yeniden zıplar */
  takeJump(): boolean { const j = this.jumpQueued || this.held.has('Space'); this.jumpQueued = false; return j; }
}
