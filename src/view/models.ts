import * as THREE from 'three';
import type { EnemyId } from '../data/enemies.ts';
import type { ShotKind } from '../sim/types.ts';
import type { ObstacleKind } from '../sim/terrain.ts';
import { C } from './palette.ts';
import { Sculpt, sculptMaterial } from './geometry.ts';

const PI = Math.PI;
/** İki yana simetrik parça ekler */
const both = (fn: (side: 1 | -1) => void): void => { fn(1); fn(-1); };

function goblin(): THREE.BufferGeometry {
  const s = new Sculpt(), skin = C.goblin;
  s.box(0.42, 0.42, 0.3, C.leather, { pos: [0, 0.6, 0], rot: [0.35, 0, 0] });
  s.box(0.46, 0.12, 0.34, C.woodDark, { pos: [0, 0.42, -0.04] });
  s.ball(0.24, 1, skin, { pos: [0, 0.95, 0.14], scale: [1.1, 0.95, 1] });
  s.cone(0.06, 0.24, 4, skin, { pos: [0, 0.92, 0.42], rot: [PI / 2, 0, 0] });
  both((k) => {
    s.cone(0.09, 0.42, 4, skin, { pos: [k * 0.36, 1.02, 0.08], rot: [0, 0, -k * 1.25] });
    s.ball(0.045, 0, 0xffd34a, { pos: [k * 0.1, 1, 0.34], glow: 2 });
    s.box(0.13, 0.42, 0.14, skin, { pos: [k * 0.13, 0.2, 0], limb: [0.42, 0.9, k > 0 ? 0 : PI] });
    s.box(0.1, 0.4, 0.11, skin, { pos: [k * 0.29, 0.58, 0.1], rot: [-0.5, 0, k * 0.2], limb: [0.78, 0.7, k > 0 ? PI : 0] });
  });
  s.box(0.05, 0.06, 0.44, C.steel, { pos: [0.33, 0.42, 0.42], limb: [0.78, 0.7, PI] });
  return s.build();
}

function orc(): THREE.BufferGeometry {
  const s = new Sculpt(), skin = C.orc;
  s.box(0.78, 0.66, 0.46, C.ironDark, { pos: [0, 1.12, 0], rot: [0.15, 0, 0] });
  s.box(0.7, 0.2, 0.44, C.leather, { pos: [0, 0.74, 0] });
  s.box(0.5, 0.3, 0.06, C.iron, { pos: [0, 1.2, 0.26], rot: [0.15, 0, 0] });
  s.ball(0.26, 1, skin, { pos: [0, 1.62, 0.14] });
  s.cone(0.33, 0.34, 6, C.iron, { pos: [0, 1.83, 0.1] });
  s.box(0.08, 0.3, 0.36, 0x6e1f1a, { pos: [0, 1.98, 0.02] });
  s.box(0.32, 0.1, 0.16, skin, { pos: [0, 1.48, 0.28] });
  both((k) => {
    s.cone(0.035, 0.14, 4, C.bone, { pos: [k * 0.1, 1.57, 0.36] });
    s.ball(0.04, 0, 0xff5a30, { pos: [k * 0.1, 1.66, 0.36], glow: 2 });
    s.cone(0.25, 0.28, 5, C.iron, { pos: [k * 0.52, 1.42, 0], rot: [0, 0, -k * 0.7] });
    s.box(0.24, 0.7, 0.26, C.leather, { pos: [k * 0.2, 0.34, 0], limb: [0.7, 0.75, k > 0 ? 0 : PI] });
    s.box(0.2, 0.62, 0.22, skin, { pos: [k * 0.52, 1.02, 0.1], rot: [-0.3, 0, k * 0.12], limb: [1.35, 0.55, k > 0 ? PI : 0] });
  });
  // Satır ve tahta kalkan
  s.box(0.07, 0.07, 0.62, C.wood, { pos: [0.57, 0.72, 0.4], limb: [1.35, 0.55, PI] });
  s.box(0.05, 0.34, 0.42, C.steel, { pos: [0.57, 0.78, 0.8], limb: [1.35, 0.55, PI] });
  s.cyl(0.38, 0.38, 0.08, 8, C.wood, { pos: [-0.66, 0.95, 0.28], rot: [PI / 2, 0, 0.3], limb: [1.35, 0.3, 0] });
  s.cone(0.12, 0.14, 6, C.iron, { pos: [-0.66, 0.95, 0.37], rot: [PI / 2, 0, 0], limb: [1.35, 0.3, 0] });
  return s.build();
}

function wolf(): THREE.BufferGeometry {
  const s = new Sculpt(), fur = C.wolf;
  s.box(0.5, 0.52, 0.95, fur, { pos: [0, 0.78, -0.1] });
  s.box(0.6, 0.62, 0.5, 0x3b332f, { pos: [0, 0.86, 0.36] });
  s.box(0.34, 0.34, 0.4, fur, { pos: [0, 1, 0.78] });
  s.box(0.2, 0.16, 0.36, 0x3b332f, { pos: [0, 0.98, 1.08] });
  s.box(0.17, 0.06, 0.3, 0x7a2a22, { pos: [0, 0.86, 1.04], rot: [0.25, 0, 0] });
  for (let i = 0; i < 5; i++) s.cone(0.13, 0.4, 4, 0x2b2523, { pos: [0, 1.22 - i * 0.05, 0.5 - i * 0.24], rot: [-0.7, 0, 0] });
  s.cone(0.12, 0.7, 5, fur, { pos: [0, 0.9, -0.88], rot: [-2, 0, 0], limb: [0.9, 0.25, 0] });
  both((k) => {
    s.cone(0.07, 0.24, 4, fur, { pos: [k * 0.13, 1.26, 0.7] });
    s.ball(0.045, 0, 0xffb02a, { pos: [k * 0.11, 1.07, 0.98], glow: 2.4 });
    s.cone(0.025, 0.1, 4, C.bone, { pos: [k * 0.07, 0.88, 1.2], rot: [PI, 0, 0] });
    s.box(0.16, 0.6, 0.18, fur, { pos: [k * 0.21, 0.3, 0.42], limb: [0.62, 0.85, k > 0 ? 0 : PI * 0.8] });
    s.box(0.16, 0.6, 0.18, fur, { pos: [k * 0.2, 0.3, -0.46], limb: [0.62, 0.85, k > 0 ? PI : PI * 1.8] });
  });
  return s.build();
}

function archer(): THREE.BufferGeometry {
  const s = new Sculpt(), b = C.bone;
  s.box(0.09, 0.62, 0.09, b, { pos: [0, 1.08, -0.02] });
  for (let i = 0; i < 4; i++) s.box(0.44 - i * 0.05, 0.05, 0.26, b, { pos: [0, 1.32 - i * 0.12, 0.02] });
  s.box(0.32, 0.12, 0.2, b, { pos: [0, 0.78, 0] });
  s.box(0.4, 0.34, 0.05, 0x4b2a24, { pos: [0, 0.62, 0.1], limb: [0.8, 0.2, 0] });
  s.ball(0.2, 1, b, { pos: [0, 1.62, 0.04], scale: [0.95, 1.05, 1] });
  s.box(0.2, 0.09, 0.16, b, { pos: [0, 1.46, 0.1] });
  s.cone(0.27, 0.32, 7, 0x3b2f2a, { pos: [0, 1.78, -0.04], rot: [-0.25, 0, 0] });
  s.cyl(0.09, 0.07, 0.5, 6, C.leather, { pos: [0.12, 1.2, -0.2], rot: [0, 0, 0.4] });
  both((k) => {
    s.ball(0.05, 0, 0x8fe0ff, { pos: [k * 0.075, 1.63, 0.2], glow: 2.4 });
    s.box(0.09, 0.74, 0.09, b, { pos: [k * 0.12, 0.37, 0], limb: [0.75, 0.7, k > 0 ? 0 : PI] });
    s.box(0.07, 0.08, 0.56, b, { pos: [k * 0.24, 1.26, 0.3], rot: [0, -k * 0.2, 0] });
  });
  // Yay
  s.add(new THREE.TorusGeometry(0.55, 0.035, 4, 10, PI * 0.9), C.wood, { pos: [-0.2, 1.26, 0.18], rot: [0, -PI / 2, PI * 0.05 - PI / 2 + 0.02] });
  s.box(0.03, 0.03, 0.7, C.steel, { pos: [-0.12, 1.26, 0.5] });
  return s.build();
}

function troll(): THREE.BufferGeometry {
  const s = new Sculpt(), skin = C.troll, dark = 0x4c5256;
  s.ball(0.95, 1, skin, { pos: [0, 1.9, -0.1], scale: [1.15, 1.05, 0.85] });
  s.ball(0.72, 1, 0x7f8587, { pos: [0, 1.6, 0.26], scale: [1, 0.95, 0.75] });
  s.box(1.25, 0.4, 0.95, C.leather, { pos: [0, 1.12, 0] });
  s.ball(0.42, 1, skin, { pos: [0, 2.66, 0.58], scale: [1, 0.9, 1] });
  s.box(0.5, 0.2, 0.3, dark, { pos: [0, 2.5, 0.8] });
  s.ball(0.12, 0, dark, { pos: [0, 2.68, 1] });
  // Sırtında taşlaşmış yosunlu plakalar
  for (let i = 0; i < 5; i++) s.cone(0.24, 0.5, 5, i % 2 ? C.moss : C.stoneDark, { pos: [(i - 2) * 0.34, 2.68 - Math.abs(i - 2) * 0.17, -0.5], rot: [-0.7, 0, -(i - 2) * 0.25] });
  both((k) => {
    s.ball(0.06, 0, 0xffa53a, { pos: [k * 0.17, 2.76, 0.94], glow: 2 });
    s.cone(0.06, 0.26, 4, C.bone, { pos: [k * 0.18, 2.66, 0.94] });
    s.box(0.46, 1.05, 0.5, skin, { pos: [k * 0.42, 0.52, 0], limb: [1.1, 0.5, k > 0 ? 0 : PI] });
    s.box(0.4, 1.5, 0.42, skin, { pos: [k * 1.15, 1.6, 0.25], rot: [-0.3, 0, k * 0.16], limb: [2.35, 0.4, k > 0 ? PI : 0] });
    s.box(0.46, 0.2, 0.46, C.iron, { pos: [k * 1.22, 1.15, 0.4], limb: [2.35, 0.4, k > 0 ? PI : 0] });
  });
  s.cyl(0.34, 0.14, 2.1, 7, C.wood, { pos: [1.28, 0.95, 1.2], rot: [1.25, 0, 0], limb: [2.35, 0.4, PI] });
  for (let i = 0; i < 5; i++) s.cone(0.08, 0.3, 4, C.iron, { pos: [1.28 + Math.sin(i * 1.26) * 0.34, 1.2 + Math.cos(i * 1.26) * 0.34, 1.95], rot: [0, 0, -i * 1.26], limb: [2.35, 0.4, PI] });
  return s.build();
}

function wraith(): THREE.BufferGeometry {
  const s = new Sculpt(), robe = C.wraith;
  s.cone(0.62, 1.7, 7, robe, { pos: [0, 1.05, 0] });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2;
    s.cone(0.16, 0.7, 4, 0x20202b, { pos: [Math.sin(a) * 0.45, 0.2, Math.cos(a) * 0.45], rot: [PI, a, 0], limb: [0.6, 0.35, i * 1.7] });
  }
  s.ball(0.3, 1, robe, { pos: [0, 1.86, 0], scale: [1, 1.15, 1.1] });
  s.cone(0.24, 0.42, 6, robe, { pos: [0, 2.16, -0.12], rot: [-0.6, 0, 0] });
  s.ball(0.2, 1, 0x050508, { pos: [0, 1.84, 0.17] });
  both((k) => {
    s.ball(0.045, 0, 0x7fe8ff, { pos: [k * 0.08, 1.88, 0.37], glow: 4 });
    s.cone(0.18, 0.8, 5, robe, { pos: [k * 0.42, 1.35, 0.3], rot: [-1.2, 0, k * 0.3], limb: [1.5, 0.15, k] });
  });
  s.box(0.05, 0.1, 1.15, 0x9fd8ea, { pos: [0.46, 1.2, 1.1], glow: 0.7, limb: [1.5, 0.15, 1] });
  s.box(0.3, 0.05, 0.06, C.ironDark, { pos: [0.46, 1.2, 0.55], limb: [1.5, 0.15, 1] });
  return s.build();
}

/** Kül Kralı: kömürleşmiş geyik boynuzlarından tacı ve zırhının çatlaklarında köz var */
function boss(): THREE.BufferGeometry {
  const s = new Sculpt(), plate = 0x25242b, edge = 0x4b4854, hot = C.ember;
  s.cyl(0.95, 0.68, 1.35, 8, plate, { pos: [0, 2.75, 0] });
  s.cyl(0.72, 0.95, 0.55, 8, edge, { pos: [0, 1.9, 0] });
  // Göğüs zırhında köz sızan çatlaklar
  s.box(0.09, 0.62, 0.1, hot, { pos: [-0.12, 3.02, 0.9], rot: [0.1, 0, 0.55], glow: 2.2 });
  s.box(0.08, 0.5, 0.1, hot, { pos: [-0.16, 2.56, 0.84], rot: [0.1, 0, -0.35], glow: 2 });
  s.box(0.06, 0.4, 0.1, hot, { pos: [0.3, 3.18, 0.88], rot: [0.1, 0, -0.9], glow: 1.8 });
  for (let i = 0; i < 9; i++) {
    const a = ((i - 4) / 4) * 1.5 + PI;
    s.cone(0.34, 2.9, 4, i % 2 ? 0x3a1614 : 0x2a1012, { pos: [Math.sin(a) * 0.95, 1.75, Math.cos(a) * 0.8], rot: [0.14, a, 0], limb: [3.2, 0.12, i] });
    s.cone(0.22, 0.9, 4, plate, { pos: [Math.sin(a) * 0.98, 1.1, Math.cos(a) * 0.98], rot: [PI, a, 0], limb: [2, 0.1, i] });
  }
  // Baş ve taç
  s.ball(0.42, 1, plate, { pos: [0, 3.95, 0.12], scale: [0.95, 1.15, 1] });
  s.box(0.52, 0.09, 0.2, hot, { pos: [0, 3.98, 0.47], glow: 3.4 });
  s.cone(0.16, 0.6, 4, edge, { pos: [0, 3.66, 0.45], rot: [PI, 0, 0] });
  s.cyl(0.47, 0.44, 0.16, 8, C.gold, { pos: [0, 4.32, 0.1], glow: 0.35 });
  both((k) => {
    const antler = (x: number, y: number, z: number, len: number, rx: number, rz: number, tip: boolean): void => {
      s.cone(0.1, len, 5, 0x3b2c26, { pos: [k * x, y, z], rot: [rx, 0, -k * rz] });
      if (tip) s.cone(0.06, len * 0.35, 5, hot, { pos: [k * (x + Math.sin(rz) * len * 0.36), y + Math.cos(rz) * len * 0.36, z + Math.sin(rx) * len * 0.36], rot: [rx, 0, -k * rz], glow: 3 });
    };
    antler(0.62, 4.75, 0.05, 1.15, -0.1, 0.75, false);
    antler(0.98, 5.35, -0.05, 1.0, -0.15, 0.1, true);
    antler(0.62, 5.2, 0.1, 0.8, 0.2, -0.15, true);
    antler(1.25, 4.95, 0, 0.75, 0, 1.15, true);
    s.cone(0.62, 0.8, 6, plate, { pos: [k * 1.12, 3.45, 0], rot: [0, 0, -k * 0.85] });
    s.cone(0.14, 0.7, 4, edge, { pos: [k * 1.4, 3.85, 0], rot: [0, 0, -k * 0.5] });
    s.box(0.1, 0.4, 0.5, hot, { pos: [k * 1.2, 3.3, 0.3], glow: 1.8 });
    s.box(0.5, 1.7, 0.56, plate, { pos: [k * 0.42, 0.85, 0], limb: [1.8, 0.4, k > 0 ? 0 : PI] });
    s.box(0.56, 0.5, 0.66, edge, { pos: [k * 0.42, 0.95, 0.08], limb: [1.8, 0.4, k > 0 ? 0 : PI] });
    s.box(0.42, 1.5, 0.46, plate, { pos: [k * 1.3, 2.55, 0.25], rot: [-0.35, 0, k * 0.1], limb: [3.3, 0.3, k > 0 ? PI : 0] });
  });
  // Büyük kılıç: kabzası karanlık, yüzünde köz damarı
  const arm: [number, number, number] = [3.3, 0.3, PI];
  s.box(0.12, 0.12, 0.9, C.woodDark, { pos: [1.36, 1.85, 0.75], limb: arm });
  s.box(0.95, 0.16, 0.18, C.gold, { pos: [1.36, 1.85, 1.2], limb: arm });
  s.box(0.38, 0.12, 2.6, C.ironDark, { pos: [1.36, 1.85, 2.5], limb: arm });
  s.box(0.1, 0.15, 2.4, hot, { pos: [1.36, 1.85, 2.45], glow: 2.6, limb: arm });
  s.cone(0.22, 0.6, 4, C.ironDark, { pos: [1.36, 1.85, 4.05], rot: [PI / 2, PI / 4, 0], limb: arm });
  return s.build();
}

export const ENEMY_MODELS: Record<EnemyId, () => THREE.BufferGeometry> = { goblin, orc, wolf, archer, troll, wraith, boss };

// ---------- Silah mermileri (ucu +z yönünde) ----------

export const SHOT_MODELS: Record<ShotKind, () => THREE.BufferGeometry> = {
  bolt: () => new Sculpt().box(0.07, 0.07, 0.7, C.wood).cone(0.1, 0.26, 4, C.steel, { pos: [0, 0, 0.45], rot: [PI / 2, 0, 0], glow: 0.9 })
    .box(0.22, 0.02, 0.18, C.gold, { pos: [0, 0, -0.3], glow: 0.6 }).build(),
  dart: () => new Sculpt().box(0.05, 0.05, 0.5, C.gold, { glow: 1.1 }).cone(0.07, 0.18, 4, C.steel, { pos: [0, 0, 0.32], rot: [PI / 2, 0, 0], glow: 0.9 }).build(),
  arrow: () => new Sculpt().box(0.09, 0.09, 1.7, C.wood, { glow: 0.3 }).cone(0.18, 0.5, 4, 0xfff0c8, { pos: [0, 0, 1.05], rot: [PI / 2, 0, 0], glow: 2 })
    .box(0.36, 0.03, 0.34, 0xfff0c8, { pos: [0, 0, -0.75], glow: 0.8 }).box(0.03, 0.36, 0.34, 0xfff0c8, { pos: [0, 0, -0.75], glow: 0.8 }).build(),
  fireball: () => new Sculpt().ball(0.42, 1, C.ember, { glow: 3 }).ball(0.26, 1, C.emberHot, { pos: [0, 0, 0.16], glow: 4 }).cone(0.36, 1.1, 6, C.ember, { pos: [0, 0, -0.6], rot: [-PI / 2, 0, 0], glow: 1.8 }).build(),
  knife: () => new Sculpt().cone(0.12, 0.62, 4, C.steel, { pos: [0, 0, 0.26], rot: [PI / 2, 0, 0], scale: [1, 0.35, 1], glow: 0.7 }).box(0.3, 0.05, 0.06, C.gold, { pos: [0, 0, -0.06], glow: 0.5 }).box(0.07, 0.06, 0.3, C.leather, { pos: [0, 0, -0.22] }).build(),
  axe: () => {
    const s = new Sculpt().cyl(0.05, 0.06, 1.3, 6, C.wood, { rot: [PI / 2, 0, 0] });
    both((k) => { s.add(new THREE.CylinderGeometry(0.46, 0.46, 0.08, 7, 1, false, -0.75, 1.5), C.steel, { pos: [k * 0.02, 0, 0.42], rot: [0, k > 0 ? PI / 2 : -PI / 2, 0], glow: 0.55 }); });
    return s.build();
  },
  boomerang: () => {
    const s = new Sculpt();
    both((k) => { s.cone(0.13, 0.85, 4, C.steel, { pos: [k * 0.3, 0, 0.12], rot: [PI / 2, 0, k * 1.05], scale: [1, 1, 0.35], glow: 0.7 }); });
    return s.box(0.18, 0.08, 0.18, C.gold, { pos: [0, 0, -0.1], glow: 0.6 }).build();
  },
  flask: () => new Sculpt().ball(0.26, 1, C.poison, { glow: 1.6 }).cyl(0.08, 0.1, 0.22, 6, 0x9fb7a0, { pos: [0, 0.3, 0] }).cyl(0.07, 0.07, 0.08, 6, C.wood, { pos: [0, 0.44, 0] }).build(),
  keg: () => new Sculpt().cyl(0.3, 0.3, 0.7, 9, C.wood).cyl(0.36, 0.36, 0.26, 9, 0x744a2b).cyl(0.34, 0.34, 0.06, 9, C.iron, { pos: [0, 0.22, 0] }).cyl(0.34, 0.34, 0.06, 9, C.iron, { pos: [0, -0.22, 0] })
    .ball(0.1, 0, C.emberHot, { pos: [0.08, 0.5, 0], glow: 4 }).cyl(0.02, 0.02, 0.2, 4, C.bone, { pos: [0.04, 0.42, 0], rot: [0, 0, -0.3] }).build(),
  vortexOrb: () => new Sculpt().ball(0.3, 1, 0x1a0f33).ball(0.4, 0, C.shadow, { scale: [1, 0.25, 1], glow: 2.4 }).build(),
};

export const orbitSword = (): THREE.BufferGeometry => new Sculpt()
  .box(0.16, 0.05, 1.25, C.steel, { pos: [0, 0, 0.5], glow: 0.55 }).cone(0.115, 0.3, 4, C.steel, { pos: [0, 0, 1.26], rot: [PI / 2, PI / 4, 0], scale: [1, 1, 0.4], glow: 0.55 })
  .box(0.5, 0.09, 0.1, C.gold, { pos: [0, 0, -0.14], glow: 0.4 }).box(0.08, 0.08, 0.34, C.leather, { pos: [0, 0, -0.34] }).ball(0.09, 0, C.gold, { pos: [0, 0, -0.54] }).build();

// ---------- Çevre ----------

export const OBSTACLE_MODELS: Record<ObstacleKind, () => THREE.BufferGeometry> = {
  pillar: () => {
    const s = new Sculpt();
    s.box(2.1, 0.5, 2.1, C.stoneDark, { pos: [0, 0.1, 0] }).cyl(0.72, 0.8, 3.6, 8, C.stone, { pos: [0, 2, 0] });
    s.cyl(0.95, 0.75, 0.4, 8, C.stoneDark, { pos: [0, 3.9, 0] }).box(1.1, 0.7, 1.2, C.stone, { pos: [0.15, 4.3, 0.1], rot: [0.12, 0.4, 0.18] });
    s.box(0.8, 0.5, 0.6, C.stone, { pos: [1.1, 0.2, 0.7], rot: [0.4, 0.8, 0.2] });
    return s.build();
  },
  wall: () => {
    const s = new Sculpt();
    for (let row = 0; row < 5; row++) {
      const n = row > 2 ? 2 : 3;
      for (let i = 0; i < n; i++) s.box(1.16, 0.62, 0.95 + ((i + row) % 2) * 0.12, (i + row) % 2 ? C.stone : C.stoneDark, { pos: [(i - 1) * 1.2 + (row % 2) * 0.34, 0.25 + row * 0.62, 0], rot: [0, ((i * 7 + row * 3) % 5 - 2) * 0.02, row === 4 ? 0.08 : 0] });
    }
    return s.box(0.9, 0.5, 0.7, C.stone, { pos: [1.2, 0.2, 1.1], rot: [0.3, 0.7, 0.1] }).build();
  },
  rock: () => new Sculpt().add(new THREE.DodecahedronGeometry(1.45, 0), C.stoneDark, { pos: [0, 0.55, 0], scale: [1.05, 0.95, 0.9], rot: [0.3, 0.2, 0.1] })
    .add(new THREE.DodecahedronGeometry(0.8, 0), C.stone, { pos: [0.95, 0.25, 0.6], rot: [0.8, 0.1, 0] }).add(new THREE.DodecahedronGeometry(0.9, 0), C.moss, { pos: [-0.2, 1.25, -0.1], scale: [1, 0.45, 0.9] }).build(),
  tree: () => {
    const s = new Sculpt(), bark = 0x2f2723;
    s.cyl(0.24, 0.5, 2.6, 6, bark, { pos: [0, 1.2, 0], rot: [0.05, 0, 0.08] }).cyl(0.12, 0.24, 2, 5, bark, { pos: [-0.35, 3.2, 0.1], rot: [0.1, 0, 0.32] });
    s.cyl(0.05, 0.16, 1.9, 5, bark, { pos: [0.65, 3, 0], rot: [0, 0, -0.85] }).cyl(0.04, 0.11, 1.5, 4, bark, { pos: [-1.2, 4.3, 0.2], rot: [0.2, 0, 0.95] });
    s.cyl(0.04, 0.1, 1.5, 4, bark, { pos: [-0.5, 4.6, -0.3], rot: [-0.5, 0, 0] }).cyl(0.03, 0.08, 1.1, 4, bark, { pos: [1.4, 3.9, 0.2], rot: [0.3, 0, -0.2] }).cyl(0.03, 0.08, 1.2, 4, bark, { pos: [0.1, 2.7, 0.7], rot: [1, 0, 0] });
    for (let i = 0; i < 4; i++) s.cone(0.16, 1, 4, bark, { pos: [Math.sin(i * 1.57) * 0.5, 0.1, Math.cos(i * 1.57) * 0.5], rot: [Math.cos(i * 1.57) * 1.2, 0, -Math.sin(i * 1.57) * 1.2] });
    return s.build();
  },
  brazier: () => {
    const s = new Sculpt();
    s.cyl(0.62, 0.8, 0.4, 8, C.stoneDark, { pos: [0, 0.15, 0] }).cyl(0.18, 0.26, 1, 6, C.ironDark, { pos: [0, 0.8, 0] }).cyl(0.72, 0.36, 0.5, 8, C.ironDark, { pos: [0, 1.5, 0] });
    for (let i = 0; i < 4; i++) s.cone(0.09, 0.45, 4, C.iron, { pos: [Math.sin(i * 1.57) * 0.66, 1.88, Math.cos(i * 1.57) * 0.66] });
    return s.cyl(0.6, 0.6, 0.08, 8, C.ember, { pos: [0, 1.73, 0], glow: 2.4 }).build();
  },
};

export const flameModel = (): THREE.BufferGeometry => new Sculpt()
  .cone(0.46, 1.5, 6, C.ember, { pos: [0, 0.65, 0], glow: 1.1 }).cone(0.34, 0.8, 5, C.emberHot, { pos: [0.16, 0.4, 0.2], rot: [0.12, 0, -0.18], glow: 1.3 }).cone(0.24, 0.9, 5, C.ember, { pos: [-0.28, 0.45, 0.1], rot: [0, 0, 0.22], glow: 0.9 }).build();

export const shrineModel = (): THREE.BufferGeometry => {
  const s = new Sculpt();
  s.cyl(1.05, 1.2, 0.3, 8, C.stoneDark, { pos: [0, 0.1, 0] }).cyl(0.3, 0.62, 3.1, 4, C.stone, { pos: [0, 1.75, 0] });
  s.cone(0.34, 0.6, 4, C.gold, { pos: [0, 3.55, 0], glow: 0.9 });
  for (let i = 0; i < 3; i++) s.box(0.3 - i * 0.05, 0.1, 0.06, C.gold, { pos: [0, 1.2 + i * 0.6, 0.4 - i * 0.075], glow: 1.6, rot: [-0.1, 0, i % 2 ? 0.5 : -0.5] });
  for (let i = 0; i < 6; i++) s.box(0.5, 0.6, 0.35, C.stoneDark, { pos: [Math.sin(i * 1.047) * 3.2, 0.15, Math.cos(i * 1.047) * 3.2], rot: [0.1 * (i % 3), i * 1.047, 0.12] });
  return s.build();
};

export const PICKUP_MODELS = {
  xp: (): THREE.BufferGeometry => new Sculpt().add(new THREE.OctahedronGeometry(0.24, 0), 0xffffff, { scale: [0.75, 1.25, 0.75], glow: 1.5 }).build(),
  gold: (): THREE.BufferGeometry => new Sculpt().cyl(0.25, 0.25, 0.08, 9, C.gold, { rot: [PI / 2, 0, 0], glow: 0.9 }).cyl(0.16, 0.16, 0.1, 6, 0xffd98a, { rot: [PI / 2, 0, 0], glow: 0.9 }).build(),
  heal: (): THREE.BufferGeometry => new Sculpt().ball(0.3, 1, C.heal, { glow: 1.3 }).cyl(0.1, 0.12, 0.24, 6, 0xe6d6d0, { pos: [0, 0.34, 0] }).cyl(0.09, 0.09, 0.1, 6, C.wood, { pos: [0, 0.5, 0] }).build(),
  magnet: (): THREE.BufferGeometry => new Sculpt().add(new THREE.TorusGeometry(0.32, 0.11, 6, 10, PI), 0xc8372d, { glow: 0.9 }).box(0.22, 0.2, 0.22, C.steel, { pos: [0.32, -0.1, 0], glow: 1 }).box(0.22, 0.2, 0.22, C.steel, { pos: [-0.32, -0.1, 0], glow: 1 }).build(),
  chest: (): THREE.BufferGeometry => new Sculpt().box(1.2, 0.6, 0.8, C.wood, { pos: [0, 0.35, 0] }).cyl(0.42, 0.42, 1.2, 8, 0x744a2b, { pos: [0, 0.65, 0], rot: [0, 0, PI / 2] })
    .box(0.14, 0.72, 0.86, C.gold, { pos: [0.42, 0.38, 0], glow: 0.5 }).box(0.14, 0.72, 0.86, C.gold, { pos: [-0.42, 0.38, 0], glow: 0.5 }).box(0.26, 0.3, 0.1, C.gold, { pos: [0, 0.6, 0.44], glow: 1.4 }).build(),
};

// ---------- Kahraman ----------

export interface Hero {
  root: THREE.Group;
  legs: [THREE.Object3D, THREE.Object3D];
  arms: [THREE.Object3D, THREE.Object3D];
  cape: THREE.Object3D;
  torso: THREE.Object3D;
}

export function buildHero(): Hero {
  const mat = sculptMaterial(false);
  const mesh = (s: Sculpt): THREE.Mesh => { const m = new THREE.Mesh(s.build(), mat); m.castShadow = true; return m; };
  const root = new THREE.Group(), torso = new THREE.Group();
  root.add(torso);
  const pivot = (parent: THREE.Object3D, x: number, y: number, s: Sculpt): THREE.Object3D => {
    const g = new THREE.Group();
    g.position.set(x, y, 0);
    g.add(mesh(s));
    parent.add(g);
    return g;
  };
  const body = new Sculpt();
  body.box(0.52, 0.62, 0.32, 0x574a38, { pos: [0, 1.16, 0] }).box(0.56, 0.12, 0.36, C.leather, { pos: [0, 0.88, 0] }).box(0.13, 0.13, 0.05, C.gold, { pos: [0, 0.88, 0.2], glow: 0.4 });
  body.box(0.08, 0.7, 0.04, C.leather, { pos: [0, 1.16, 0.18], rot: [0, 0, 0.6] }).box(0.54, 0.3, 0.3, 0x574a38, { pos: [0, 0.74, 0] });
  // Kukuleta, yüz ve omuz pelerini
  body.ball(0.19, 1, C.skin, { pos: [0, 1.66, 0.05] }).ball(0.27, 1, C.cloak, { pos: [0, 1.7, -0.05], scale: [1, 1.1, 1] }).cone(0.2, 0.42, 6, C.cloak, { pos: [0, 1.88, -0.22], rot: [-0.9, 0, 0] });
  body.ball(0.17, 1, 0x1a120e, { pos: [0, 1.67, 0.1] }).box(0.2, 0.09, 0.08, C.skin, { pos: [0, 1.6, 0.22] });
  body.cyl(0.26, 0.5, 0.34, 8, C.cloak, { pos: [0, 1.42, -0.02] }).ball(0.07, 0, C.ember, { pos: [0, 1.4, 0.36], glow: 2 });
  // Sırttaki kılıç
  body.box(0.09, 1, 0.05, C.leather, { pos: [-0.05, 1.12, -0.32], rot: [0, 0, 0.6] }).box(0.32, 0.06, 0.07, C.gold, { pos: [0.27, 1.6, -0.32], rot: [0, 0, 0.6], glow: 0.3 }).box(0.06, 0.26, 0.06, C.woodDark, { pos: [0.36, 1.72, -0.32], rot: [0, 0, 0.6] });
  torso.add(mesh(body));
  const leg = (): Sculpt => new Sculpt().box(0.2, 0.5, 0.22, 0x3e3529, { pos: [0, -0.24, 0] }).box(0.22, 0.36, 0.3, C.leather, { pos: [0, -0.56, 0.03] });
  const arm = (hand: boolean): Sculpt => {
    const s = new Sculpt().box(0.17, 0.42, 0.18, 0x6a5b45, { pos: [0, -0.18, 0] }).box(0.19, 0.24, 0.2, C.leather, { pos: [0, -0.46, 0] }).ball(0.09, 0, C.skin, { pos: [0, -0.62, 0] });
    if (hand) s.box(0.08, 0.1, 0.7, C.wood, { pos: [0, -0.64, 0.3] }).box(0.72, 0.05, 0.08, C.steel, { pos: [0, -0.62, 0.58] }).box(0.05, 0.05, 0.4, C.gold, { pos: [0, -0.57, 0.42], glow: 0.6 });
    return s;
  };
  const legs: Hero['legs'] = [pivot(root, 0.14, 0.74, leg()), pivot(root, -0.14, 0.74, leg())];
  const arms: Hero['arms'] = [pivot(torso, 0.36, 1.4, arm(true)), pivot(torso, -0.36, 1.4, arm(false))];
  const cape = pivot(torso, 0, 1.45, new Sculpt().add(new THREE.CylinderGeometry(0.24, 0.58, 1.18, 7, 1, true, PI * 0.55, PI * 0.9), C.cloak, { pos: [0, -0.58, 0] })
    .add(new THREE.CylinderGeometry(0.22, 0.55, 1.16, 7, 1, true, PI * 0.55, PI * 0.9), C.cloakDark, { pos: [0, -0.58, 0.02] }));
  cape.position.z = -0.08;
  mat.side = THREE.DoubleSide;
  return { root, legs, arms, cape, torso };
}
