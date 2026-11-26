import assert from 'node:assert/strict';
import { test } from 'node:test';
import { currentMoment } from '../js/shared/clock.js';

test('currentMoment gives the date and time as plain text', () => {
  assert.deepEqual(currentMoment(new Date(2026, 11, 4, 18, 30)), { date: '2026-12-04', time: '18:30' });
});

test('currentMoment pads single digits with a zero', () => {
  assert.deepEqual(currentMoment(new Date(2026, 0, 5, 7, 5)), { date: '2026-01-05', time: '07:05' });
});
