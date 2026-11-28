import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayPartOf, groupByDayPart } from '../js/shared/day-parts.js';

test('each time falls in one part of the day', () => {
  assert.equal(dayPartOf('12:00').key, 'lunch');
  assert.equal(dayPartOf('14:30').key, 'lunch');
  assert.equal(dayPartOf('15:00').key, 'afternoon');
  assert.equal(dayPartOf('17:00').key, 'evening');
  assert.equal(dayPartOf('19:30').key, 'evening');
  assert.equal(dayPartOf('20:00').key, 'late');
});

test('times are grouped in order, and empty parts are left out', () => {
  const groups = groupByDayPart(['17:00', '17:30', '20:00', '20:30']);
  assert.deepEqual(groups.map((group) => group.key), ['evening', 'late']);
  assert.deepEqual(groups[0].times, ['17:00', '17:30']);
  assert.deepEqual(groupByDayPart([]), []);
});
