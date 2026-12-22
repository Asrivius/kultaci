import test from 'node:test';
import assert from 'node:assert/strict';
import { icon, type IconId } from '../src/ui/icons.ts';
import { WEAPON_IDS } from '../src/data/weapons.ts';
import { META_IDS, STAT_IDS } from '../src/data/stats.ts';

const EXTRA: IconId[] = ['gold', 'xp', 'kill', 'clock', 'chest', 'skull', 'crown', 'heart', 'shield', 'pause', 'reroll'];
const ALL: IconId[] = [...new Set<IconId>([...WEAPON_IDS, ...STAT_IDS, ...META_IDS, ...EXTRA])];

test('her kimlik geçerli bir SVG döndürür', () => {
  for (const id of ALL) {
    const svg = icon(id);
    assert.match(svg, /^<svg [^>]*viewBox="0 0 64 64"[^>]*>.+<\/svg>$/s, id);
    assert.match(svg, /aria-hidden="true"/, id);
    assert.match(svg, /width="48" height="48"/, id);
    assert.doesNotMatch(svg, /<image|href=|<text|NaN|undefined/, id);
    // Sayfada tekrar tekrar basılacağı için id bulunmamalı
    assert.doesNotMatch(svg, /\sid=/, id);
    assert.equal(svg.match(/<g[\s>]/g)?.length ?? 0, svg.match(/<\/g>/g)?.length ?? 0, id);
  }
});

test('ikonlar birbirinden farklıdır', () => {
  const bodies = ALL.map((id) => icon(id));
  assert.equal(new Set(bodies).size, ALL.length);
});

test('boyut parametresi uygulanır', () => {
  assert.match(icon('axe', 96), /width="96" height="96"/);
  assert.match(icon('axe', Number.NaN), /width="48" height="48"/);
});
