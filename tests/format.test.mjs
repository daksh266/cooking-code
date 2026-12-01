import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayName, formatDate, formatDateWithYear, formatLongDate, formatTimeRange, plural } from '../js/shared/format.js';

test('formatDate gives a short day, date, and month', () => {
  assert.equal(formatDate('2026-12-04'), 'Fri 4 Dec');
  assert.equal(formatDate('2027-01-01'), 'Fri 1 Jan');
});

test('dayName gives the full name of the day', () => {
  assert.equal(dayName('2026-12-07'), 'Monday');
});

test('formatTimeRange shows when a booking starts and ends', () => {
  assert.equal(formatTimeRange('18:00', 90), '18:00 to 19:30');
  assert.equal(formatTimeRange('20:30', 90), '20:30 to 22:00');
});

test('plural adds an s unless there is exactly one', () => {
  assert.equal(plural(1, 'guest'), '1 guest');
  assert.equal(plural(0, 'guest'), '0 guests');
  assert.equal(plural(4, 'booking'), '4 bookings');
});

test('formatLongDate spells out the day and the month', () => {
  assert.equal(formatLongDate('2026-12-04'), 'Friday 4 December');
});

test('formatDateWithYear adds the year, for a ticket a guest keeps', () => {
  assert.equal(formatDateWithYear('2026-12-04'), 'Fri 4 Dec 2026');
});
