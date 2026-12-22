import test from 'node:test';
import assert from 'node:assert/strict';
import { GamepadReader, type PadLike } from '../src/core/gamepad.ts';

function pad(options: Partial<PadLike> = {}): PadLike {
  return { connected: true, mapping: 'standard', axes: [], buttons: [], ...options };
}
function buttons(...ids: number[]): PadLike['buttons'] {
  const result = Array.from({ length: Math.max(16, ...ids.map((n) => n + 1)) }, () => ({ pressed: false, value: 0 }));
  for (const id of ids) result[id] = { pressed: true, value: 1 };
  return result;
}

test('selects standard pad first, otherwise first connected; empty is inactive', () => {
  const r = new GamepadReader();
  assert.equal(r.read([pad({ connected: false })]).active, false);
  const expected = (0.8 - 0.18) / 0.82;
  assert.ok(Math.abs(r.read([pad({ mapping: 'other', axes: [0.2, 0, 0, 0] }), pad({ mapping: 'standard', axes: [0.8, 0, 0, 0] })]).moveX - expected) < 1e-10);
  assert.ok(Math.abs(r.read([pad({ mapping: 'other', axes: [0.2, 0, 0, 0] }), pad({ mapping: 'standard', axes: [0.8, 0, 0, 0] })]).moveX - expected) < 1e-10);
});
test('dead zone rescales, movement reverses vertical sign and clamps length', () => {
  const r = new GamepadReader();
  assert.deepEqual([r.read([pad({ axes: [0.1, 0.1] })]).moveX, r.read([pad({ axes: [0.1, 0.1] })]).moveY], [0, 0]);
  const f = r.read([pad({ axes: [0.6, -0.8] })]);
  assert.ok(Math.abs(Math.hypot(f.moveX, f.moveY) - 1) < 1e-10);
  assert.ok(f.moveY > 0);
});
test('look has powered response and preserves sign', () => {
  const f = new GamepadReader().read([pad({ axes: [0, 0, 0.5, -0.5] })]);
  assert.ok(f.lookX > 0 && f.lookY < 0);
  assert.ok(Math.abs(Math.hypot(f.lookX, f.lookY) - ((Math.hypot(.5, .5) - .18) / .82) ** 1.6) < 1e-10);
});
test('button mapping emits one-frame edges, per physical button', () => {
  const r = new GamepadReader();
  assert.equal(r.read([pad({ buttons: buttons(0, 1, 3, 5, 9, 14) })]).jump, false); // bağlantıda basılı
  r.read([pad()]);
  const f = r.read([pad({ buttons: buttons(0, 1, 3, 5, 9, 14) })]);
  assert.deepEqual([f.jump, f.confirm, f.dash, f.back, f.reroll, f.pause, f.left], [true, true, true, true, true, true, true]);
  assert.equal(r.read([pad({ buttons: buttons(0, 1, 3, 5, 9, 14) })]).dash, false);
  r.read([pad()]);
  assert.equal(r.read([pad({ buttons: buttons(5) })]).dash, true);
});
test('trigger threshold is an edge and dpad right maps correctly', () => {
  const r = new GamepadReader(); r.read([pad()]);
  assert.equal(r.read([pad({ buttons: [{ pressed: false, value: 0 }, { pressed: false, value: 0 }, { pressed: false, value: 0 }, { pressed: false, value: 0 }, { pressed: false, value: 0 }, { pressed: false, value: 0 }, { pressed: false, value: 0 }, { pressed: false, value: .6 }, ...buttons().slice(8) ] })]).dash, true);
  assert.equal(r.read([pad({ buttons: buttons(15) })]).right, true);
});
test('stick menu directions latch until recentered and button sources remain independent', () => {
  const r = new GamepadReader(); r.read([pad()]);
  assert.equal(r.read([pad({ axes: [-.8, 0] })]).left, true);
  assert.equal(r.read([pad({ axes: [-.8, 0] })]).left, false);
  assert.equal(r.read([pad({ axes: [-.2, 0] })]).left, false);
  assert.equal(r.read([pad({ axes: [-.8, 0] })]).left, true);
});
test('pad switch and reconnect suppress held buttons; malformed axes and buttons are safe', () => {
  const r = new GamepadReader();
  r.read([pad()]);
  assert.equal(r.read([pad({ connected: false }), pad({ buttons: buttons(0) })]).jump, false);
  assert.equal(r.read([pad({ buttons: buttons(0) })]).jump, false);
  r.read([pad({ connected: false })]);
  assert.equal(r.read([pad({ buttons: buttons(0) })]).jump, false);
  const f = new GamepadReader().read([pad({ axes: [NaN, undefined as unknown as number, Infinity], buttons: [] })]);
  assert.deepEqual([f.moveX, f.moveY, f.lookX, f.lookY, f.jump, f.dash], [0, 0, 0, 0, false, false]);
});
