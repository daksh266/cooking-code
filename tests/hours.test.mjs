import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fitsOpeningHours, openingFor } from '../js/features/booking/rules/hours.js';
import { HOURS } from './fixtures.mjs';

const FRIDAY = '2026-12-04'; // open 12:00-23:00
const MONDAY = '2026-12-07'; // closed
const TUESDAY = '2026-12-01'; // open 17:00-22:00

test('openingFor gives the opening and closing time in minutes', () => {
  assert.deepEqual(openingFor(HOURS, FRIDAY), { opens: 720, closes: 1380 });
});

test('openingFor gives null on a closed day', () => {
  assert.equal(openingFor(HOURS, MONDAY), null);
});

test('a booking inside opening hours fits', () => {
  assert.equal(fitsOpeningHours(HOURS, TUESDAY, '18:00', 90), true);
  assert.equal(fitsOpeningHours(HOURS, TUESDAY, '17:00', 90), true); // right at opening
});

test('a booking that ends exactly at closing time fits', () => {
  assert.equal(fitsOpeningHours(HOURS, TUESDAY, '20:30', 90), true); // ends at 22:00
});

test('a booking that would run past closing time does not fit', () => {
  assert.equal(fitsOpeningHours(HOURS, TUESDAY, '20:31', 90), false);
  assert.equal(fitsOpeningHours(HOURS, TUESDAY, '21:30', 90), false);
});

test('a booking before opening time does not fit', () => {
  assert.equal(fitsOpeningHours(HOURS, TUESDAY, '16:30', 90), false);
});

test('nothing fits on a closed day', () => {
  assert.equal(fitsOpeningHours(HOURS, MONDAY, '18:00', 90), false);
});
