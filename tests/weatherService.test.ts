import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateMoonInfo, describeWeatherCode } from '../src/lib/weather/weatherService.ts';

test('calculateMoonInfo returns valid phase name and illumination percentage', () => {
  const info = calculateMoonInfo(new Date('2026-12-07T00:00:00Z'));
  assert.ok(info.phaseName.length > 0);
  assert.ok(info.illuminationPct >= 0 && info.illuminationPct <= 100);
});

test('describeWeatherCode maps daytime and nighttime conditions accurately', () => {
  assert.equal(describeWeatherCode(0, true), 'Clear sky');
  assert.equal(describeWeatherCode(0, false), 'Clear night');
  assert.equal(describeWeatherCode(63, true), 'Rain');
  assert.equal(describeWeatherCode(95, true), 'Thunderstorm');
});
