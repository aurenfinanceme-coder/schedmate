import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DYNAMIC_CHARACTERS,
  normalizeHexColor,
} from '../src/lib/theme/themeConfig.ts';

test('DYNAMIC_CHARACTERS provides 10 male/female options across BSCS, BSEduc, BSBA, BSHM, Other', () => {
  assert.equal(DYNAMIC_CHARACTERS.length, 10);
  const depts = ['BSCS', 'BSEduc', 'BSBA', 'BSHM', 'Other'];
  for (const dept of depts) {
    const inDept = DYNAMIC_CHARACTERS.filter((c) => c.department === dept);
    assert.equal(inDept.length, 2);
    assert.equal(inDept.some((c) => c.gender === 'female'), true);
    assert.equal(inDept.some((c) => c.gender === 'male'), true);
  }
});

test('normalizeHexColor validates 6-digit HEX strings', () => {
  assert.equal(normalizeHexColor('2563eb'), '#2563EB');
  assert.equal(normalizeHexColor('#7C3AED'), '#7C3AED');
  assert.equal(normalizeHexColor('#123'), null);
  assert.equal(normalizeHexColor('invalid'), null);
});
