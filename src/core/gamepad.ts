/** Tarayıcı kolunun testte kullanılabilen alt kümesi. */
export interface PadLike { connected: boolean; mapping: string; axes: readonly number[]; buttons: readonly { pressed: boolean; value: number }[] }
export interface PadFrame {
  active: boolean;
  moveX: number; moveY: number;
  lookX: number; lookY: number;
  dash: boolean; jump: boolean; pause: boolean;
  left: boolean; right: boolean; confirm: boolean; back: boolean; reroll: boolean;
}

const EMPTY: PadFrame = { active: false, moveX: 0, moveY: 0, lookX: 0, lookY: 0, dash: false, jump: false, pause: false, left: false, right: false, confirm: false, back: false, reroll: false };

export class GamepadReader {
  private padIndex = -1;
  private held = new Set<number>();
  private leftLatched = false;
  private rightLatched = false;

  read(pads: readonly (PadLike | null)[]): PadFrame {
    let index = pads.findIndex((pad) => pad?.connected && pad.mapping === 'standard');
    if (index < 0) index = pads.findIndex((pad) => pad?.connected);
    if (index < 0) { this.padIndex = -1; this.held.clear(); this.leftLatched = this.rightLatched = false; return { ...EMPTY }; }
    const pad = pads[index]!;
    const changed = index !== this.padIndex;
    if (changed) { this.padIndex = index; this.held.clear(); this.leftLatched = this.rightLatched = false; }
    const pressed = (n: number): boolean => pad.buttons[n]?.pressed === true;
    const value = (n: number): number => { const v = pad.buttons[n]?.value; return typeof v === 'number' && Number.isFinite(v) ? v : 0; };
    const now = new Set<number>();
    pad.buttons.forEach((button, i) => { if (button?.pressed) now.add(i); });
    if (value(7) > 0.5) now.add(7);
    const edge = (n: number): boolean => !changed && pressed(n) && !this.held.has(n);
    const axis = (n: number): number => { const v = pad.axes[n]; return typeof v === 'number' && Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0; };
    const stick = (x: number, y: number, exponent = 1): [number, number] => {
      const rawX = axis(x), rawY = axis(y), length = Math.hypot(rawX, rawY);
      if (length <= 0.18) return [0, 0];
      const magnitude = Math.min(1, (length - 0.18) / 0.82) ** exponent;
      return [rawX / length * magnitude || 0, rawY / length * magnitude || 0];
    };
    const [moveX, rawMoveY] = stick(0, 1);
    const [lookX, lookY] = stick(2, 3, 1.6);
    const leftStick = moveX < -0.6 && !this.leftLatched;
    const rightStick = moveX > 0.6 && !this.rightLatched;
    if (moveX < -0.6) this.leftLatched = true; else if (moveX > -0.35) this.leftLatched = false;
    if (moveX > 0.6) this.rightLatched = true; else if (moveX < 0.35) this.rightLatched = false;
    const frame: PadFrame = {
      active: true, moveX, moveY: -rawMoveY || 0, lookX, lookY,
      dash: edge(1) || edge(5) || (value(7) > 0.5 && !this.held.has(7) && !changed),
      jump: edge(0), pause: edge(9), left: edge(14) || leftStick, right: edge(15) || rightStick,
      confirm: edge(0), back: edge(1), reroll: edge(3),
    };
    this.held = now;
    if (value(7) <= 0.5) this.held.delete(7);
    return frame;
  }
}
