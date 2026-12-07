import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayName, formatDate, formatDateWithYear, formatLongDate, formatTime, formatTimeRange, plural } from '../js/shared/format.js';

test('formatDate gives a short day, date, and month', () => {
  assert.equal(formatDate('2026-12-04'), 'Fri 4 Dec');
  assert.equal(formatDate('2027-01-01'), 'Fri 1 Jan');
});

test('dayName gives the full name of the day', () => {
  assert.equal(dayName('2026-12-07'), 'Monday');
});

test('formatTimeRange shows when a booking starts and ends', () => {
  assert.equal(formatTimeRange('18:00', 90), '6:00 pm to 7:30 pm');
  assert.equal(formatTimeRange('20:30', 90), '8:30 pm to 10:00 pm');
});

test('formatTime shows a time on the 12-hour clock', () => {
  assert.equal(formatTime('18:30'), '6:30 pm');
  assert.equal(formatTime('09:05'), '9:05 am');
  assert.equal(formatTime('23:00'), '11:00 pm');
});

test('formatTime shows noon and midnight as 12', () => {
  assert.equal(formatTime('12:00'), '12:00 pm');
  assert.equal(formatTime('12:30'), '12:30 pm');
  assert.equal(formatTime('00:00'), '12:00 am');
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
