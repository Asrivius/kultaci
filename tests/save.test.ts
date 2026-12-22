import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultSave, parseSave } from '../src/core/save.ts';
import { STRINGS } from '../src/i18n/strings.ts';

test('kayıt: gidiş dönüş aynı kalır', () => {
  const s = defaultSave();
  s.gold = 420; s.meta.power = 3; s.settings.lang = 'en'; s.settings.shake = false; s.best.time = 611;
  assert.deepEqual(parseSave(JSON.stringify(s)), s);
});

test('kayıt: bozuk veri varsayılana döner, sınır dışı değer kırpılır', () => {
  for (const bad of [null, '', '{', '[]', 'null', '5']) assert.deepEqual(parseSave(bad), defaultSave());
  const s = parseSave('{"gold":-5,"meta":{"power":99,"armor":"x"},"settings":{"master":7,"sensitivity":null}}');
  assert.equal(s.gold, 0);
  assert.equal(s.meta.power, 5);
  assert.equal(s.meta.armor, 0);
  assert.equal(s.settings.master, 1);
  assert.equal(s.settings.sensitivity, 1);
});

test('çeviri: Türkçe ve İngilizce aynı anahtarlara sahip, boş metin yok', () => {
  const walk = (v: unknown, path: string): string[] => {
    if (typeof v === 'string') { assert.ok(v.trim(), path); return [path]; }
    return Object.entries(v as object).flatMap(([k, x]) => walk(x, `${path}.${k}`));
  };
  assert.deepEqual(walk(STRINGS.tr, ''), walk(STRINGS.en, ''));
});
